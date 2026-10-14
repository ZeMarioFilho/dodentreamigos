/**
 * Navegação temporal (apresentação) — helpers puros compartilhados por
 * Resultados por Dia, Mês e Ano. Não alteram nenhuma regra estatística.
 */

export const NO_MATCHES_MESSAGE = "Nenhuma partida registrada neste período.";

export const MONTH_NAMES_PT = [
  "Janeiro",
  "Fevereiro",
  "Março",
  "Abril",
  "Maio",
  "Junho",
  "Julho",
  "Agosto",
  "Setembro",
  "Outubro",
  "Novembro",
  "Dezembro",
];

export type PeriodKindNav = "day" | "month" | "year";

/** Chaves ordenadas do mais recente para o mais antigo. */
export function neighbors(keys: string[], key: string) {
  const index = keys.indexOf(key);
  if (index >= 0) {
    return {
      newer: index > 0 ? keys[index - 1] : undefined,
      older: index < keys.length - 1 ? keys[index + 1] : undefined,
    };
  }
  // Período selecionado sem partidas: vizinhos pelo valor da chave.
  const newer = [...keys].reverse().find((k) => k > key);
  const older = keys.find((k) => k < key);
  return { newer, older };
}

/** Sessão de um dia (YYYY-MM-DD) ou undefined quando não houve partidas. */
export function findByDate<T extends { game_date: string }>(sessions: T[], date: string): T | undefined {
  return sessions.find((s) => s.game_date === date);
}

export function toIsoDate(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function fromIsoDate(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y!, (m ?? 1) - 1, d ?? 1);
}

export function formatDayBR(iso: string) {
  const [y, m, d] = iso.split("-");
  return `${d}/${m}/${y}`;
}

export function monthKey(year: number, month: number) {
  return `${year}-${String(month).padStart(2, "0")}`;
}

export function formatMonthKey(key: string) {
  const [y, m] = key.split("-").map(Number);
  return `${MONTH_NAMES_PT[(m ?? 1) - 1] ?? key}/${y}`;
}

/** Anos selecionáveis: do mais antigo com partidas até o ano atual desde a fundação do DEA (2006). */
export const DEA_FOUNDED_YEAR = 2006;

export function yearOptions(keys: string[], currentYear = new Date().getFullYear()) {
  const years = keys.map((k) => Number(k.slice(0, 4))).filter(Number.isFinite);
  const min = Math.min(DEA_FOUNDED_YEAR, currentYear, ...years);
  const max = Math.max(currentYear, ...years);
  const out: number[] = [];
  for (let y = max; y >= min; y--) out.push(y);
  return out;
}

/** Validação de chaves vindas da URL. */
export function isValidKey(kind: PeriodKindNav, key: string) {
  if (kind === "day") return /^\d{4}-\d{2}-\d{2}$/.test(key);
  if (kind === "month") return /^\d{4}-(0[1-9]|1[0-2])$/.test(key);
  return /^\d{4}$/.test(key);
}

/** Rótulos públicos padronizados (somente apresentação). */
export const PUBLIC_LABELS = {
  round: "Partida",
  rounds: "Partidas",
  roundsWon: "Partidas Vencidas",
  kills: "Matou",
  deaths: "Morreu",
  teamKills: "M.Amigo",
  teamKillsTip: "M.Amigo = quantidade de jogadores do próprio time mortos pelo jogador.",
  score: "Pontuação",
  mapCode: "Código",
} as const;

/** Seletor "Por Ano": somente anos com dados reais, do mais recente para o mais antigo. */
export function yearsWithData(keys: string[]): string[] {
  const set = new Set(keys.map((k) => k.slice(0, 4)).filter((y) => /^\d{4}$/.test(y)));
  return [...set].sort((a, b) => b.localeCompare(a));
}

/** Valor do parâmetro ?ano= como número (serializado sem aspas pela URL). */
export function yearSearchValue(value: string): number | undefined {
  return /^\d{4}$/.test(value) ? Number(value) : undefined;
}
