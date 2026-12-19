/**
 * DEA — Ficha do jogador (somente leitura).
 *
 * Os números vêm prontos das funções public.dea_jogador e public.dea_jogadores_resumo
 * (agregados, sem linhas brutas de log). Aqui ficam só os tipos, a leitura e pequenas
 * contas de apresentação (ordenar parceiros, mapas e armas).
 */
import { supabase } from "@/integrations/supabase/client";
import type { WeaponInfo } from "@/lib/dea/confronto.queries";

export interface PlayerTotals {
  nights: number;
  maps: number;
  rounds: number;
  rounds_won: number;
  rounds_lost: number;
  rounds_draw: number;
  victory: number;
  victory_bonus: number;
  kills: number;
  deaths: number;
  team_kills: number;
  captures: number;
  capblocks: number;
  conquests: number;
  points: number;
  nights_won: number;
  podiums: number;
  avg_position: number | null;
  first_night: string | null;
  last_night: string | null;
}

/** Posição do jogador entre todos os jogadores ativos, em cada critério (1 = melhor). */
export interface PlayerRanks {
  points: number;
  kills: number;
  vict: number;
  captures: number;
  capblocks: number;
  nights_won: number;
  nights: number;
  win_rate: number;
  kd: number;
  total_players: number;
}

export interface DatedValue {
  v: number;
  date: string;
}

export interface PlayerRecords {
  best_kills_night: DatedValue | null;
  best_points_night: DatedValue | null;
  best_captures_night: DatedValue | null;
  best_kd_night: (DatedValue & { kills: number; deaths: number }) | null;
  best_round: { kills: number; deaths: number; game_date: string; code: string; name: string | null; dea_name: string | null } | null;
  kill_streak: number;
  podium_streak: number;
}

export interface PlayerEvents {
  kills_logged: number;
  deaths_logged: number;
  dominations: number;
  dominated: number;
  revenges: number;
  suicides: number;
}

export interface PlayerWeapon {
  weapon: string;
  kills: number;
  deaths: number;
}

export interface PlayerCountRow {
  player_id: string;
  n: number;
}

export interface PlayerMate {
  pid: string;
  together: number;
  together_won: number;
  together_lost: number;
  together_kills: number;
  together_deaths: number;
  opposed: number;
  opposed_won: number;
  opposed_lost: number;
}

export interface PlayerSide {
  side: "allies" | "axis";
  nights: number;
  rounds: number;
  rounds_won: number;
  rounds_lost: number;
  kills: number;
  deaths: number;
  captures: number;
  capblocks: number;
}

export interface PlayerMap {
  map_id: string;
  code: string;
  name: string | null;
  dea_name: string | null;
  dod_image_url: string | null;
  played: number;
  rounds: number;
  rounds_won: number;
  rounds_lost: number;
  kills: number;
  deaths: number;
  captures: number;
  capblocks: number;
  conquests: number;
  vict: number;
}

export interface PlayerMonth {
  month: string;
  nights: number;
  points: number;
  kills: number;
  deaths: number;
  rounds: number;
  rounds_won: number;
  vict: number;
  captures: number;
  avg_position: number | null;
  nights_won: number;
}

export interface PlayerNight {
  game_session_id: string;
  game_date: string;
  pos: number | null;
  players: number;
  points: number;
  kills: number;
  deaths: number;
  rounds: number;
  rounds_won: number;
  vict: number;
  captures: number;
  maps: number;
}

export interface PlayerProfile {
  player_id: string;
  totals: PlayerTotals;
  ranks: PlayerRanks | null;
  positions: { pos: number; n: number }[];
  records: PlayerRecords;
  events: PlayerEvents;
  weapons: PlayerWeapon[];
  victims: PlayerCountRow[];
  nemeses: PlayerCountRow[];
  dominated_most: PlayerCountRow[];
  mates: PlayerMate[];
  sides: PlayerSide[];
  maps: PlayerMap[];
  months: PlayerMonth[];
  nights: PlayerNight[];
  log_since: string | null;
}

export interface PlayerSummary {
  player_id: string;
  nights: number;
  kills: number;
  deaths: number;
  vict: number;
  points: number;
  rounds: number;
  rounds_won: number;
  nights_won: number;
  podiums: number;
  last_night: string | null;
}

export async function fetchPlayerProfile(id: string): Promise<PlayerProfile> {
  const { data, error } = await (supabase as any).rpc("dea_jogador", { p_player: id });
  if (error) throw new Error(error.message);
  return data as PlayerProfile;
}

export async function fetchPlayersSummary(): Promise<Map<string, PlayerSummary>> {
  const { data, error } = await (supabase as any).rpc("dea_jogadores_resumo");
  if (error) throw new Error(error.message);
  return new Map(((data ?? []) as PlayerSummary[]).map((s) => [s.player_id, s]));
}

/** Razão segura (0 quando o divisor é zero). */
export function ratio(part: number, total: number): number {
  return total > 0 ? part / total : 0;
}

/** Mínimo de rounds para um parceiro, rival ou mapa entrar nos "melhores": 2% dos rounds, no mínimo 20. */
export function minSample(totalRounds: number): number {
  return Math.max(20, Math.round(totalRounds * 0.02));
}

export interface RankedMate extends PlayerMate {
  winRate: number;
  kd: number;
}

/** Melhores parceiros: maior % de rounds vencidos no mesmo time, com amostra mínima. */
export function bestPartners(mates: PlayerMate[], min: number, n = 5, worst = false): RankedMate[] {
  const rows = mates
    .filter((m) => m.together >= min)
    .map((m) => ({ ...m, winRate: ratio(m.together_won, m.together), kd: m.together_deaths > 0 ? m.together_kills / m.together_deaths : m.together_kills }));
  rows.sort((x, y) => (worst ? x.winRate - y.winRate : y.winRate - x.winRate) || y.together - x.together);
  return rows.slice(0, n);
}

export interface RankedRival extends PlayerMate {
  winRate: number;
}

/** Rivais: % de rounds vencidos contra cada um (times opostos), com amostra mínima. */
export function rivals(mates: PlayerMate[], min: number, n = 5, toughest = false): RankedRival[] {
  const rows = mates.filter((m) => m.opposed >= min).map((m) => ({ ...m, winRate: ratio(m.opposed_won, m.opposed) }));
  rows.sort((x, y) => (toughest ? x.winRate - y.winRate : y.winRate - x.winRate) || y.opposed - x.opposed);
  return rows.slice(0, n);
}

export interface RankedMap extends PlayerMap {
  winRate: number;
  kd: number;
  killsPerRound: number;
}

/** Mapas com indicadores; ordena pelo % de rounds vencidos (desempate: K/D), com amostra mínima. */
export function rankMaps(maps: PlayerMap[], min: number, worst = false): RankedMap[] {
  const rows = maps
    .filter((m) => m.rounds >= min)
    .map((m) => ({
      ...m,
      winRate: ratio(m.rounds_won, m.rounds),
      kd: m.deaths > 0 ? m.kills / m.deaths : m.kills,
      killsPerRound: ratio(m.kills, m.rounds),
    }));
  rows.sort((x, y) => (worst ? x.winRate - y.winRate || x.kd - y.kd : y.winRate - x.winRate || y.kd - x.kd));
  return rows;
}

/**
 * Divide uma lista já ordenada do melhor para o pior em "topo" e "fundo" sem repetir ninguém:
 * o topo fica com a metade de cima (até n) e o fundo com a de baixo, do pior para o melhor (até n).
 */
export function splitTopBottom<T>(rows: T[], n: number): { top: T[]; bottom: T[] } {
  const half = Math.min(n, Math.ceil(rows.length / 2));
  return { top: rows.slice(0, half), bottom: rows.slice(half).reverse().slice(0, n) };
}

/** Soma kills e mortes das armas por categoria do cadastro (Arma de fogo, Granada, Faca...). */
export function weaponsByCategory(weapons: PlayerWeapon[], catalog?: Map<string, WeaponInfo>): { category: string; kills: number; deaths: number }[] {
  const acc = new Map<string, { category: string; kills: number; deaths: number }>();
  for (const w of weapons) {
    const category = catalog?.get(w.weapon)?.category?.trim() || "Outras";
    const cur = acc.get(category) ?? { category, kills: 0, deaths: 0 };
    cur.kills += w.kills;
    cur.deaths += w.deaths;
    acc.set(category, cur);
  }
  return [...acc.values()].sort((x, y) => y.kills - x.kills || x.category.localeCompare(y.category));
}

/** Nome do mês curto em português (YYYY-MM → "jan/26"). */
export function monthLabel(ym: string): string {
  const names = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
  const [y, m] = ym.split("-");
  const i = Number(m) - 1;
  return names[i] && y ? `${names[i]}/${y.slice(2)}` : ym;
}
