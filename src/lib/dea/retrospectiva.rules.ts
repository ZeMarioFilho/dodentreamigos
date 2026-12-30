/**
 * DEA — Regras da retrospectiva do ano (puras, sem leitura de banco).
 *
 * Os números vêm de public.dea_retrospectiva_grupo e public.dea_retrospectiva_jogador.
 * Aqui ficam o perfil, as posições por critério, a dupla do ano e os links.
 */

/** Ano em destaque na página principal e em /retrospectiva. */
export const RETRO_YEAR = 2026;
/** Último dia (horário de Brasília) em que o convite aparece na página principal. */
export const RETRO_BANNER_UNTIL = "2027-01-31";
/** Primeiro ano com noites completas no site. */
export const RETRO_FIRST_YEAR = 2025;
/** Noites no ano para entrar nas posições por critério. */
export const MIN_NIGHTS = 5;
export const GROUP_SLUG = "grupo";

export interface RetroBoardRow {
  player_id: string;
  nights: number;
  maps: number;
  rounds: number;
  rounds_won: number;
  kills: number;
  deaths: number;
  captures: number;
  capblocks: number;
  points: number;
  nights_won: number;
  podiums: number;
  /** Posição oficial do ano, calculada no banco. */
  position: number;
}

export interface RetroMonth {
  month: number;
  nights: number;
  kills: number;
}

export interface RetroClass {
  class: string;
  kills: number;
}

export interface RetroMap {
  code: string;
  name: string | null;
  dea_name: string | null;
  played: number;
}

export interface RetroChampion {
  month: number;
  player_id: string;
  points: number;
}

export interface RetroGroup {
  year: number;
  /** Ano encerrado: pelo calendário ou fechado antes (dea_period_closed). */
  closed: boolean;
  last_night: string | null;
  nights: number;
  maps: number;
  kills: number;
  captures: number;
  months: RetroMonth[];
  top_maps: RetroMap[];
  classes: RetroClass[];
  best_nights: { player_id: string; date: string; kills: number }[];
  /** Campeões dos meses já encerrados (mais de um só em empate total). */
  champions: RetroChampion[];
  /** Três primeiros do mês em andamento; vazio quando não há mês aberto. */
  open_month: (RetroChampion & { position: number })[];
  players: RetroBoardRow[];
}

export interface RetroDuel {
  player_id: string;
  killed: number;
  died: number;
}

export interface RetroMate {
  player_id: string;
  rounds: number;
  won: number;
}

export interface RetroPlayer {
  player_id: string;
  year: number;
  months: RetroMonth[];
  best_night: {
    date: string;
    kills: number;
    maps: number;
    position: number | null;
    players: number;
  } | null;
  best_round: number;
  kill_streak: number;
  dominations: number;
  classes: RetroClass[];
  weapons: { weapon: string; name: string | null; class: string | null; kills: number }[];
  duels: RetroDuel[];
  mates: RetroMate[];
  top_map: RetroMap | null;
}

// ---------- Perfil ----------
/** Nome do perfil por classe: os mesmos nomes das conquistas de arma. */
export const PROFILE_NAME: Record<string, string> = {
  Rifleman: "Fuzileiro",
  Assault: "Linha de Frente",
  Support: "Apoio de Fogo",
  Sniper: "Olho de Águia",
  "Machine Gunner": "Ninho de Aço",
  Rocket: "Caça-Blindados",
};

export interface RetroProfile {
  class: string;
  name: string;
  /** Parte de todas as kills do jogador feita com armas dessa classe. */
  share: number;
  /** A mesma parte, somando o grupo inteiro. */
  groupShare: number;
}

const PROFILE_MIN_KILLS = 20;
const PROFILE_MIN_SHARE = 0.25;

/**
 * Perfil = a classe que mais diferencia o jogador do grupo, entre as que somam pelo menos
 * 25% das kills dele. Sem 20 kills no ano, não há perfil. Os totais incluem granadas e corpo a
 * corpo, que não pertencem a nenhuma classe.
 */
export function retroProfile(
  classes: RetroClass[],
  total: number,
  group: RetroClass[],
  groupTotal: number,
): RetroProfile | null {
  if (total < PROFILE_MIN_KILLS || groupTotal === 0) return null;
  const rows = classes
    .filter((c) => PROFILE_NAME[c.class] && c.kills / total >= PROFILE_MIN_SHARE)
    .map((c) => ({
      class: c.class,
      name: PROFILE_NAME[c.class]!,
      share: c.kills / total,
      groupShare: (group.find((g) => g.class === c.class)?.kills ?? 0) / groupTotal,
    }))
    .sort(
      (a, b) => b.share / (b.groupShare || 1) - a.share / (a.groupShare || 1) || b.share - a.share,
    );
  return rows[0] ?? null;
}

// ---------- Posições ----------
export type CriterionKey =
  "kd" | "kills" | "captures" | "nights_won" | "win_rate" | "capblocks" | "nights";

export interface Criterion {
  key: CriterionKey;
  label: string;
  /** Título da tela quando o jogador é o 1º nesse critério. */
  best: string;
  value: (r: RetroBoardRow) => number;
  format: (v: number) => string;
}

export const int = (v: number) => Math.round(v).toLocaleString("pt-BR");
export const kdText = (v: number) =>
  v.toLocaleString("pt-BR", { minimumFractionDigits: 3, maximumFractionDigits: 3 });
export const pctText = (v: number) =>
  `${(v * 100).toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`;
export const count = (n: number, one: string, many: string) => `${int(n)} ${n === 1 ? one : many}`;
export const rowKd = (r: Pick<RetroBoardRow, "kills" | "deaths">) =>
  r.deaths > 0 ? r.kills / r.deaths : r.kills;

/** Na ordem de destaque: entre posições iguais, vale o primeiro da lista. */
export const CRITERIA: Criterion[] = [
  { key: "kd", label: "K/D", best: "Ninguém teve K/D melhor", value: rowKd, format: kdText },
  {
    key: "kills",
    label: "Kills",
    best: "Ninguém matou mais",
    value: (r) => r.kills,
    format: (v) => count(v, "kill", "kills"),
  },
  {
    key: "captures",
    label: "Bandeiras",
    best: "Ninguém capturou mais bandeiras",
    value: (r) => r.captures,
    format: (v) => count(v, "captura", "capturas"),
  },
  {
    key: "nights_won",
    label: "Noites vencidas",
    best: "Ninguém venceu mais noites",
    value: (r) => r.nights_won,
    format: (v) => count(v, "noite", "noites"),
  },
  {
    key: "win_rate",
    label: "Rounds vencidos",
    best: "Ninguém venceu mais rounds",
    value: (r) => (r.rounds > 0 ? r.rounds_won / r.rounds : 0),
    format: pctText,
  },
  {
    key: "capblocks",
    label: "Bloqueios",
    best: "Ninguém bloqueou mais",
    value: (r) => r.capblocks,
    format: (v) => count(v, "bloqueio", "bloqueios"),
  },
  {
    key: "nights",
    label: "Presença",
    best: "Ninguém apareceu mais",
    value: (r) => r.nights,
    format: (v) => count(v, "noite", "noites"),
  },
];

export interface Standing {
  criterion: Criterion;
  rank: number;
  value: number;
}

export const eligible = (board: RetroBoardRow[]) => board.filter((r) => r.nights >= MIN_NIGHTS);

/** Posição do jogador em cada critério, da melhor para a pior. Vazio com menos de 5 noites no ano. */
export function standings(board: RetroBoardRow[], playerId: string): Standing[] {
  const rows = eligible(board);
  const me = rows.find((r) => r.player_id === playerId);
  if (!me) return [];
  return CRITERIA.map((criterion) => {
    const value = criterion.value(me);
    return { criterion, value, rank: 1 + rows.filter((r) => criterion.value(r) > value).length };
  })
    .filter((s) => s.value > 0)
    .sort((a, b) => a.rank - b.rank);
}

/** Quem lidera um critério (mais de um em caso de empate). */
export function leaders(
  board: RetroBoardRow[],
  key: CriterionKey,
): { rows: RetroBoardRow[]; value: number } {
  const criterion = CRITERIA.find((c) => c.key === key)!;
  const rows = eligible(board);
  const value = Math.max(0, ...rows.map(criterion.value));
  return { rows: value > 0 ? rows.filter((r) => criterion.value(r) === value) : [], value };
}

// ---------- Títulos do mês ----------
/** Nome da sequência de títulos seguidos: 5 → "penta". */
const STREAK_NAME = [
  "",
  "",
  "bi",
  "tri",
  "tetra",
  "penta",
  "hexa",
  "hepta",
  "octa",
  "enea",
  "deca",
  "undeca",
  "dodeca",
];
export const streakName = (n: number) => STREAK_NAME[n] ?? "";

export interface TitleRun {
  from: number;
  to: number;
  length: number;
}

export interface RetroTitles {
  months: number[];
  /** Maior sequência de meses seguidos como campeão; entre iguais, a mais recente. */
  best: TitleRun;
  /** Situação no mês em andamento, quando o jogador está entre os três primeiros. */
  open: {
    month: number;
    position: number;
    gap: number;
    rivalId: string | null;
    wouldBe: number;
  } | null;
}

/** Títulos de campeão do mês do jogador no ano; null para quem não venceu nenhum mês encerrado. */
export function retroTitles(
  group: Pick<RetroGroup, "champions" | "open_month">,
  playerId: string,
): RetroTitles | null {
  const months = group.champions.filter((c) => c.player_id === playerId).map((c) => c.month);
  if (months.length === 0) return null;
  const runs: TitleRun[] = [];
  for (const m of months) {
    const last = runs[runs.length - 1];
    if (last && last.to === m - 1) {
      last.to = m;
      last.length++;
    } else runs.push({ from: m, to: m, length: 1 });
  }
  const best = runs.reduce((a, b) => (b.length >= a.length ? b : a));
  const mine = group.open_month.find((r) => r.player_id === playerId);
  if (!mine) return { months, best, open: null };
  // Quem lidera se compara com o segundo; os demais, com o líder.
  const rival = group.open_month.find((r) => r.player_id !== playerId);
  const run = runs.find((r) => r.to === mine.month - 1);
  return {
    months,
    best,
    open: {
      month: mine.month,
      position: mine.position,
      gap: rival ? Math.abs(rival.points - mine.points) : 0,
      rivalId: rival?.player_id ?? null,
      wouldBe: (run?.length ?? 0) + 1,
    },
  };
}

// ---------- Rivais e dupla ----------
/** Quem mais matou o jogador e quem ele mais matou. */
export function retroRivals(duels: RetroDuel[]): {
  nemesis: RetroDuel | null;
  victim: RetroDuel | null;
} {
  const top = (key: "died" | "killed") =>
    duels.reduce<RetroDuel | null>(
      (best, d) => (d[key] > 0 && (!best || d[key] > best[key]) ? d : best),
      null,
    );
  return { nemesis: top("died"), victim: top("killed") };
}

/** Parceiros com amostra mínima, do maior para o menor % de rounds vencidos juntos (só quem venceu algum). */
export function retroPartners(
  mates: RetroMate[],
  minRounds: number,
): (RetroMate & { rate: number })[] {
  return mates
    .filter((m) => m.rounds >= minRounds && m.won > 0)
    .map((m) => ({ ...m, rate: m.won / m.rounds }))
    .sort((a, b) => b.rate - a.rate || b.rounds - a.rounds);
}

// ---------- Meses e datas ----------
const MONTHS = [
  "janeiro",
  "fevereiro",
  "março",
  "abril",
  "maio",
  "junho",
  "julho",
  "agosto",
  "setembro",
  "outubro",
  "novembro",
  "dezembro",
];
export const monthName = (m: number) => MONTHS[m - 1] ?? "";
export const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** "2026-05-12" → "12 de maio" (1º no primeiro dia do mês). */
export function dayText(iso: string): string {
  const [, m, d] = iso.split("-").map(Number);
  return `${d === 1 ? "1º" : d} de ${monthName(m ?? 0)}`;
}

/** Kills dos 12 meses, com zero onde não houve jogo. */
export function monthSeries(months: RetroMonth[]): number[] {
  return MONTHS.map((_, i) => months.find((m) => m.month === i + 1)?.kills ?? 0);
}

export function topMonth(months: RetroMonth[]): RetroMonth | null {
  return months.reduce<RetroMonth | null>(
    (best, m) => (m.kills > 0 && (!best || m.kills > best.kills) ? m : best),
    null,
  );
}

/** Frase sobre os meses em que houve noite do DEA e o jogador não apareceu. */
export function absenceText(player: RetroMonth[], group: RetroMonth[]): string {
  const missing = group.filter((g) => !player.some((p) => p.month === g.month));
  if (missing.length === 0) return "Você apareceu em todos os meses do ano.";
  if (missing.length === 1) return `Em ${monthName(missing[0]!.month)} você não apareceu.`;
  return `Você jogou em ${count(player.length, "mês", "meses")} do ano.`;
}

export const saoPauloDate = (now: Date) =>
  now.toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });
export const bannerVisible = (now: Date) => saoPauloDate(now) <= RETRO_BANNER_UNTIL;

/** Enquanto o ano não termina, os números são parciais: "Números até 27/12". */
export function partialNote(
  group: Pick<RetroGroup, "year" | "last_night" | "closed">,
  now: Date,
): string | null {
  if (!group.last_night || group.closed || Number(saoPauloDate(now).slice(0, 4)) > group.year) return null;
  const [, m, d] = group.last_night.split("-");
  return `Números até ${d}/${m}`;
}

// ---------- Links ----------
export function slugify(name: string): string {
  return name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export interface RetroPerson {
  id: string;
  name: string;
}

/** Endereço do jogador; usa o id quando o nome não serve ou se repete. */
export function playerSlug(player: RetroPerson, all: RetroPerson[]): string {
  const slug = slugify(player.name);
  const unique =
    slug !== "" &&
    slug !== GROUP_SLUG &&
    !all.some((p) => p.id !== player.id && slugify(p.name) === slug);
  return unique ? slug : player.id;
}

export function findBySlug<T extends RetroPerson>(slug: string, all: T[]): T | undefined {
  return all.find((p) => p.id === slug) ?? all.find((p) => playerSlug(p, all) === slug);
}

export function validYear(text: string): number | null {
  const y = /^\d{4}$/.test(text) ? Number(text) : NaN;
  return y >= RETRO_FIRST_YEAR && y <= RETRO_YEAR ? y : null;
}
