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