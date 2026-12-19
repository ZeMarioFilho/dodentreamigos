/**
 * DEA — Rankings públicos. Regras puras de APRESENTAÇÃO sobre snapshots oficiais.
 * Nenhuma regra oficial é recalculada: Ranking Geral usa a ordem de fetchPeriodData("year").
 */
import { periodKd, pointsPerNight } from "./period.rules";
import type { PlayerIdentityView } from "@/lib/admin/cadastros";

export type RankingScope = "year" | "history" | "recent";
export type RankingFormat = "int" | "kd" | "avg";
export type RankingSection = "geral" | "mapa" | "mes";

export interface RankingDef {
  slug: string;
  title: string;
  scope: RankingScope;
  section: RankingSection;
  unit: string;
  format: RankingFormat;
}

export const RANKING_SECTIONS: { key: RankingSection; label: string; to: "/rankings" | "/rankings/por-mapa" | "/rankings/por-mes" }[] = [
  { key: "geral", label: "Geral", to: "/rankings" },
  { key: "mapa", label: "Por Mapa", to: "/rankings/por-mapa" },
  { key: "mes", label: "Por Mês", to: "/rankings/por-mes" },
];

/** Seção ativa a partir do endereço (classificações completas herdam a seção do ranking). */
export function sectionFromPath(pathname: string): RankingSection {
  const p = pathname.replace(/\/+$/, "");
  if (p === "/rankings/por-mapa") return "mapa";
  if (p === "/rankings/por-mes") return "mes";
  const slug = p.startsWith("/rankings/") ? p.slice("/rankings/".length) : "";
  return rankingBySlug(slug)?.section ?? "geral";
}

const G = (slug: string, title: string, scope: RankingScope, unit: string, format: RankingFormat = "int"): RankingDef => ({ slug, title, scope, section: "geral", unit, format });
const M = (slug: string, title: string, unit: string, format: RankingFormat = "avg"): RankingDef => ({ slug, title, scope: "history", section: "mapa", unit, format });

export const RANKINGS: RankingDef[] = [
  G("geral", "Ranking Geral", "year", "Pontos"),
  G("venceu", "Quem mais venceu", "year", "Vitórias"),
  G("perdeu", "Quem mais perdeu", "history", "Derrotas"),
  G("bandeiras", "Quem mais pegou bandeira", "year", "Bandeiras"),
  G("bloqueios", "Quem mais bloqueou", "year", "Bloqueios"),
  G("kd", "Melhor K/D geral", "history", "K/D", "kd"),
  G("matou", "Quem mais matou", "year", "Matou"),
  G("morreu", "Quem mais morreu", "year", "Morreu"),
  G("matou-amigo", "Quem mais matou amigo", "year", "Matou Amigo"),
  G("conquistou", "Quem mais conquistou", "year", "Conquistas"),
  G("humilhou", "Quem mais humilhou", "history", "Humilhações"),
  G("humilhado", "Quem mais foi humilhado", "history", "Vezes humilhado"),
  G("lider-da-noite", "Mais vezes Líder da Noite", "history", "Noites"),
  G("partidas", "Quem jogou mais partidas", "history", "Partidas"),
  G("destaque", "Campeões dos últimos meses", "recent", "Pontos"),
  M("pontos-por-noite", "Média de pontos por noite", "Pontos/noite"),
  M("vitorias-por-mapa", "Quem mais venceu por mapa", "Vitórias/mapa"),
  M("derrotas-por-mapa", "Quem mais perdeu por mapa", "Derrotas/mapa"),
  M("bandeiras-por-mapa", "Quem mais pegou bandeira por mapa", "Bandeiras/mapa"),
  M("bloqueios-por-mapa", "Quem mais bloqueou por mapa", "Bloqueios/mapa"),
  M("kd-por-mapa", "Melhores K/D por Mapa", "K/D", "kd"),
  M("matou-por-mapa", "Quem mais matou por mapa", "Matou/mapa"),
  M("morreu-por-mapa", "Quem mais morreu por mapa", "Morreu/mapa"),
  M("matou-amigo-por-mapa", "Quem mais matou amigo por mapa", "Matou Amigo/mapa"),
  M("conquistou-por-mapa", "Quem mais conquistou por mapa", "Conquistas/mapa"),
  M("humilhou-por-mapa", "Quem mais humilhou por mapa", "Humilhações/mapa"),
  M("humilhado-por-mapa", "Quem mais foi humilhado por mapa", "Humilhado/mapa"),
];

export const rankingsOf = (section: RankingSection) => RANKINGS.filter((r) => r.section === section);
/** Rankings que precisam dos eventos corpo a corpo oficiais. */
export const needsHumiliations = (slug: string) => slug.startsWith("humilh");

export const rankingBySlug = (slug: string) => RANKINGS.find((r) => r.slug === slug);

export interface RankingEntry {
  player_id: string;
  name: string;
  identity: PlayerIdentityView;
  value: number;
  position: number;
  /** Chave única da linha (ocorrências podem repetir o jogador). */
  key?: string;
  /** Informação secundária abaixo do valor (ex.: "Mapa · 12/09/2026"). */
  detail?: string;
}

/** Ocorrência de um jogador em um mapa de uma noite (snapshot map_session_player_stats, team='total'). */
export interface MapKdRow {
  map_session_id: string;
  player_id: string;
  identity: PlayerIdentityView;
  kills: number;
  deaths: number;
  map_name: string;
  /** YYYY-MM-DD */
  game_date: string;
}

export const formatGameDate = (d: string) => (d.length >= 10 ? `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}` : d);

/**
 * Melhores K/D por Mapa: cada ocorrência jogador×mapa×noite é independente (sem agrupar por jogador).
 * K/D = periodKd (zero mortes → K/D = eliminações, regra oficial). Empate = mesma posição;
 * ordem de apresentação entre empatados: nome, data, mapa.
 */
export function buildMapKdRanking(rows: MapKdRow[]): RankingEntry[] {
  const items = rows
    .filter((r) => r.kills + r.deaths > 0)
    .map((r) => ({
      player_id: r.player_id,
      name: r.identity.name,
      identity: r.identity,
      value: periodKd(r.kills, r.deaths),
      key: `${r.map_session_id}:${r.player_id}`,
      detail: `${r.map_name} · ${formatGameDate(r.game_date)}`,
      date: r.game_date,
      map: r.map_name,
    }))
    .filter((i) => i.value > 0)
    .sort((a, b) => b.value - a.value || a.name.localeCompare(b.name) || a.date.localeCompare(b.date) || a.map.localeCompare(b.map) || a.key.localeCompare(b.key));
  let pos = 0;
  return items.map(({ date: _d, map: _m, ...it }, i) => {
    if (i === 0 || it.value !== items[i - 1]!.value) pos = i + 1;
    return { ...it, position: pos };
  });
}

/** Linha anual (subconjunto de PeriodPlayerRow, já na ordem oficial do Por Ano). */
export interface YearRow {
  player_id: string;
  nickname: string;
  identity: PlayerIdentityView;
  /** Posição oficial do Por Ano (empatados dividem a posição). */
  position: number;
  ranking_points: number;
  captures: number;
  capblocks: number;
  kills: number;
  deaths: number;
  team_kills: number;
  victory: number;
  victory_bonus: number;
  conquests: number;
}

/** Linha de uma noite (snapshot team='total'). */
export interface NightRow {
  game_session_id: string;
  player_id: string;
  identity: PlayerIdentityView;
  kills: number;
  deaths: number;
  victory: number;
  maps_played: number;
  ranking_position: number | null;
  rounds_played: number;
  rounds_lost: number;
  captures: number;
  capblocks: number;
  team_kills: number;
  conquests: number;
  ranking_points: number | null;
  /** Data da noite (YYYY-MM-DD). */
  game_date: string;
}

/** Abate corpo a corpo oficial (mesma definição das Humilhações). */
export interface HumRow {
  player_id: string | null;
  target_player_id: string | null;
  /** Noite do abate (para o filtro por ano); ausente = sem noite identificada. */
  game_session_id?: string | null;
}

/**
 * Período único da página de Rankings: um ano ("2026") ou todo o histórico.
 * Vale para todos os cards, exceto "Campeões dos últimos meses".
 */
export const ALL_TIME = "historico";
export type RankingPeriod = typeof ALL_TIME | string;

export function rankingPeriodLabel(period: RankingPeriod): string {
  return period === ALL_TIME ? "Histórico completo" : `Ano ${period}`;
}

/** Filtra as linhas de noite e as humilhações pelo período escolhido. */
export function filterByPeriod(period: RankingPeriod, nights: NightRow[], hum: HumRow[] = []): { nights: NightRow[]; hum: HumRow[] } {
  if (period === ALL_TIME) return { nights, hum };
  const inYear = nights.filter((r) => r.game_date.startsWith(`${period}-`));
  const sessions = new Set(inYear.map((r) => r.game_session_id));
  return { nights: inYear, hum: hum.filter((h) => !!h.game_session_id && sessions.has(h.game_session_id)) };
}

export function filterMapKdByPeriod(period: RankingPeriod, rows: MapKdRow[]): MapKdRow[] {
  return period === ALL_TIME ? rows : rows.filter((r) => r.game_date.startsWith(`${period}-`));
}

/** Mesma posição para mesmo valor; ordem entre empatados pelo nome. Remove valores <= 0. */
export function rankByValue(items: Omit<RankingEntry, "position">[]): RankingEntry[] {
  const sorted = items.filter((i) => i.value > 0).sort((a, b) => b.value - a.value || a.name.localeCompare(b.name));
  let pos = 0;
  return sorted.map((it, i) => {
    if (i === 0 || it.value !== sorted[i - 1]!.value) pos = i + 1;
    return { ...it, position: pos };
  });
}

const YEAR_VALUE: Record<string, (r: YearRow) => number> = {
  bandeiras: (r) => r.captures,
  bloqueios: (r) => r.capblocks,
  matou: (r) => r.kills,
  morreu: (r) => r.deaths,
  "matou-amigo": (r) => r.team_kills,
  venceu: (r) => r.victory + r.victory_bonus,
  conquistou: (r) => r.conquests,
};

export function buildYearRanking(slug: string, rows: YearRow[]): RankingEntry[] {
  if (slug === "geral") {
    // Mesma ordem e mesmas posições (com empates) da tela Por Ano.
    return rows.map((r) => ({ player_id: r.player_id, name: r.nickname, identity: r.identity, value: r.ranking_points, position: r.position }));
  }
  const get = YEAR_VALUE[slug];
  if (!get) return [];
  return rankByValue(rows.map((r) => ({ player_id: r.player_id, name: r.nickname, identity: r.identity, value: get(r) })));
}

type Acc = {
  identity: PlayerIdentityView; nights: Set<string>; kills: number; deaths: number; victory: number; maps: number; leads: Set<string>;
  rounds: number; lost: number; captures: number; capblocks: number; tk: number; conquests: number; points: number; hum: number; humBy: number;
};

const PER_MAP: Record<string, (a: Acc) => number> = {
  "vitorias-por-mapa": (a) => a.victory, // sem Vitórias Bônus (regra aprovada)
  "derrotas-por-mapa": (a) => a.lost,
  "bandeiras-por-mapa": (a) => a.captures,
  "bloqueios-por-mapa": (a) => a.capblocks,
  "matou-por-mapa": (a) => a.kills,
  "morreu-por-mapa": (a) => a.deaths,
  "matou-amigo-por-mapa": (a) => a.tk,
  "conquistou-por-mapa": (a) => a.conquests,
  "humilhou-por-mapa": (a) => a.hum,
  "humilhado-por-mapa": (a) => a.humBy,
};

const TOTAL: Record<string, (a: Acc) => number> = {
  perdeu: (a) => a.lost,
  partidas: (a) => a.rounds,
  humilhou: (a) => a.hum,
  humilhado: (a) => a.humBy,
  "lider-da-noite": (a) => a.leads.size,
};

export function buildHistoryRanking(slug: string, rows: NightRow[], hum: HumRow[] = []): RankingEntry[] {
  const acc = new Map<string, Acc>();
  for (const r of rows) {
    const a = acc.get(r.player_id) ?? {
      identity: r.identity, nights: new Set<string>(), kills: 0, deaths: 0, victory: 0, maps: 0, leads: new Set<string>(),
      rounds: 0, lost: 0, captures: 0, capblocks: 0, tk: 0, conquests: 0, points: 0, hum: 0, humBy: 0,
    };
    a.nights.add(r.game_session_id);
    a.kills += r.kills;
    a.deaths += r.deaths;
    a.victory += r.victory;
    a.maps += r.maps_played;
    a.rounds += r.rounds_played ?? 0;
    a.lost += r.rounds_lost ?? 0;
    a.captures += r.captures ?? 0;
    a.capblocks += r.capblocks ?? 0;
    a.tk += r.team_kills ?? 0;
    a.conquests += r.conquests ?? 0;
    a.points += r.ranking_points ?? 0;
    if (r.ranking_position === 1) a.leads.add(r.game_session_id);
    acc.set(r.player_id, a);
  }
  for (const h of hum) {
    if (!h.player_id || !h.target_player_id || h.player_id === h.target_player_id) continue;
    const at = acc.get(h.player_id);
    const vi = acc.get(h.target_player_id);
    if (at) at.hum += 1;
    if (vi) vi.humBy += 1;
  }
  const list = [...acc].map(([player_id, a]) => {
    let value = 0;
    if (slug === "kd" || slug === "kd-por-mapa") value = a.kills + a.deaths > 0 ? periodKd(a.kills, a.deaths) : 0;
    else if (slug === "pontos-por-noite") value = pointsPerNight(a.points, a.nights.size);
    else if (PER_MAP[slug]) value = a.maps > 0 ? PER_MAP[slug]!(a) / a.maps : 0;
    else if (TOTAL[slug]) value = TOTAL[slug]!(a);
    return { player_id, name: a.identity.name, identity: a.identity, value };
  });
  return rankByValue(list);
}

/** Cinco meses de calendário: mês atual (parcial) + quatro anteriores, do mais recente ao mais antigo. */
export function recentMonths(now: Date = new Date(), count = 5): string[] {
  const out: string[] = [];
  for (let i = 0; i < count; i++) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    out.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`);
  }
  return out;
}

/** Meses do ano corrente, do mês atual (parcial) até janeiro, do mais recente ao mais antigo. */
export function yearMonths(now: Date = new Date()): string[] {
  return recentMonths(now, now.getMonth() + 1);
}

/**
 * Meses da página de campeões para o período escolhido, do mais recente ao mais antigo.
 * Ano atual: janeiro até o mês atual. Ano passado: os 12 meses. Histórico: só meses com dados.
 */
export function championMonths(period: RankingPeriod, available: string[], now: Date = new Date()): string[] {
  const current = recentMonths(now, 1)[0]!;
  if (period === ALL_TIME) return [...new Set(available)].filter((m) => m <= current).sort().reverse();
  if (Number(period) === now.getFullYear()) return yearMonths(now);
  return Array.from({ length: 12 }, (_, i) => `${period}-${String(12 - i).padStart(2, "0")}`);
}

/** Anos com dados, do mais recente ao mais antigo. */
export function championYears(available: string[]): string[] {
  return [...new Set(available.map((m) => m.slice(0, 4)))].sort().reverse();
}

/** Noites em 1º lugar oficial (ranking_position = 1), uma por noite, nos meses indicados. */
export function buildLeadersRanking(rows: NightRow[], months: string[]): RankingEntry[] {
  const set = new Set(months);
  const acc = new Map<string, { identity: PlayerIdentityView; leads: Set<string> }>();
  for (const r of rows) {
    if (r.ranking_position !== 1 || !set.has(r.game_date.slice(0, 7))) continue;
    const a = acc.get(r.player_id) ?? { identity: r.identity, leads: new Set<string>() };
    a.leads.add(r.game_session_id);
    acc.set(r.player_id, a);
  }
  return rankByValue([...acc].map(([player_id, a]) => ({ player_id, name: a.identity.name, identity: a.identity, value: a.leads.size })));
}

export type MonthStatus = "current" | "closed" | "nodata";
export interface MonthChampions {
  month: string;
  status: MonthStatus;
  /** Campeão = 1ª posição da classificação oficial de Resultados por Mês (mesma ordem e desempates). */
  champion: RankingEntry | null;
  ranking: RankingEntry[];
}

/**
 * Campeões mensais a partir da classificação oficial já ordenada por fetchPeriodData("month").
 * Nenhum cálculo novo: a 1ª linha da tela mensal é o campeão. Mês sem classificação = sem dados.
 */
export function buildMonthlyChampions(
  months: string[],
  official: Record<string, YearRow[] | null | undefined>,
  currentMonth: string | undefined = months[0],
): MonthChampions[] {
  return months.map((month) => {
    const rows = official[month] ?? [];
    const ranking = buildYearRanking("geral", rows);
    const status: MonthStatus = ranking.length === 0 ? "nodata" : month === currentMonth ? "current" : "closed";
    return { month, status, champion: ranking[0] ?? null, ranking };
  });
}

export function formatRankingValue(v: number, f: RankingFormat): string {
  // Toda média/taxa usa 3 casas decimais.
  const digits = f === "int" ? 0 : 3;
  return v.toLocaleString("pt-BR", { minimumFractionDigits: digits, maximumFractionDigits: digits });
}
