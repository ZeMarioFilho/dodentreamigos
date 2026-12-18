/** Client-safe rules shared by operational validation and tests. */
export const OPERATIONAL_TIME_ZONE = "America/Sao_Paulo";

export function operationalDate(timestamp: string): string {
  const date = new Date(timestamp);
  if (!Number.isFinite(date.getTime())) throw new Error("Horário inválido no arquivo.");
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: OPERATIONAL_TIME_ZONE, year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(date);
  const value = (type: string) => parts.find((part) => part.type === type)?.value ?? "";
  return `${value("year")}-${value("month")}-${value("day")}`;
}

/**
 * Data da noite (game_sessions.game_date) na importação. A data escolhida pelo
 * admin prevalece; sem ela, vale a data local do primeiro registro do
 * Arquivo A (o log já traz o horário do servidor com offset -03:00).
 */
export function resolveNightDate(chosen: string | null | undefined, firstTimestamp: string | null | undefined): string {
  if (chosen) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(chosen) || Number.isNaN(Date.parse(`${chosen}T12:00:00Z`))) {
      throw new Error("Data da noite inválida.");
    }
    return chosen;
  }
  const detected = firstTimestamp?.split("T")[0];
  if (!detected) throw new Error("O Arquivo A não tem horário. Informe a data da noite.");
  return detected;
}

/**
 * Map Session de um par A+B. Cada par é uma partida: um par novo sempre cria
 * uma Map Session nova, mesmo que o mapa já tenha sido jogado na noite.
 * Só reaproveita a Map Session quando um dos arquivos do par já foi registrado
 * nesta noite (reimportação ou reprocessamento do mesmo par).
 */
export function pickPairMapSession(
  known: { game_session_id: string | null; map_session_id: string | null }[],
  gameSessionId: string,
): string | null {
  const linked = known.filter((row) => row.map_session_id);
  if (linked.some((row) => row.game_session_id !== gameSessionId))
    throw new Error("Este par já foi importado em outra noite. Confira a data da noite.");
  const ids = new Set(linked.map((row) => row.map_session_id as string));
  if (ids.size > 1) throw new Error("Os arquivos A e B já pertencem a partidas diferentes. Verifique o par.");
  return ids.size === 1 ? [...ids][0]! : null;
}

export function requireClosedNight(status: string | null | undefined): void {
  if (status !== "closed") throw new Error("Esta noite não está fechada.");
}

export function publicChampionPeriod(key: string): boolean {
  return key !== "2025-02";
}

export interface MonthlyNightValidation {
  id: string;
  date: string;
  rounds: number;
  closed: boolean;
  complete: boolean;
  versions: string[];
  running: boolean;
  humiliationFacts: boolean;
}

export function monthlyPending(nights: MonthlyNightValidation[], version: string) {
  return nights.filter((night) => night.rounds > 0).flatMap((night) => {
    const issues: string[] = [];
    if (!night.closed) issues.push("Noite não fechada");
    if (!night.complete) issues.push("Estatísticas incompletas ou desatualizadas");
    if (night.versions.length !== 1 || night.versions[0] !== version) issues.push("Versão estatística incompatível");
    if (night.running) issues.push("Operação administrativa em andamento");
    if (!night.humiliationFacts) issues.push("Fatos diários de humilhações aguardam captura aprovada");
    return issues.length ? [{ id: night.id, date: night.date, issues }] : [];
  });
}