/**
 * DEA — Confronto Jogador x Jogador (somente leitura).
 *
 * Os números vêm prontos da função public.dea_confronto (agregados, sem linhas
 * brutas de log). Aqui ficam só os tipos, a leitura e pequenas contas de
 * apresentação, sem regra estatística nova.
 */
import { supabase } from "@/integrations/supabase/client";

export interface WeaponCount {
  weapon: string;
  kills: number;
}

export interface PlayerCount {
  player_id: string;
  n: number;
}

export interface ConfrontoTotals {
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
  best_kills_night: number;
  best_points_night: number;
  first_night: string | null;
  last_night: string | null;
}

export interface ConfrontoPlayer {
  player_id: string;
  totals: ConfrontoTotals;
  events: { dominations: number; dominated: number; revenges: number; suicides: number };
  weapons: WeaponCount[];
  victims: PlayerCount[];
  nemeses: PlayerCount[];
}

export interface ConfrontoDuel {
  rounds_together: number;
  rounds_together_won: number;
  rounds_together_lost: number;
  rounds_opposed: number;
  a_round_wins: number;
  b_round_wins: number;
  round_draws: number;
  a_kills_b: number;
  b_kills_a: number;
  a_tk_b: number;
  b_tk_a: number;
  a_dom_b: number;
  b_dom_a: number;
  a_rev_b: number;
  b_rev_a: number;
  a_streak: number;
  b_streak: number;
  a_weapons: WeaponCount[];
  b_weapons: WeaponCount[];
  log_since: string | null;
}

export interface ConfrontoNight {
  game_session_id: string;
  game_date: string;
  a_pos: number | null;
  b_pos: number | null;
  a_points: number;
  b_points: number;
  a_kills: number;
  b_kills: number;
  a_deaths: number;
  b_deaths: number;
  a_vict: number;
  b_vict: number;
  opposed: number;
  together: number;
  a_wins: number;
  b_wins: number;
  a_kills_b: number;
  b_kills_a: number;
  a_dom: number;
  b_dom: number;
}

export interface ConfrontoMap {
  map_id: string;
  code: string;
  name: string | null;
  dea_name: string | null;
  dod_image_url: string | null;
  opposed: number;
  together: number;
  a_wins: number;
  b_wins: number;
  together_wins: number;
  a_kills_b: number;
  b_kills_a: number;
}

export interface Confronto {
  a: ConfrontoPlayer;
  b: ConfrontoPlayer;
  duel: ConfrontoDuel;
  nights: ConfrontoNight[];
  maps: ConfrontoMap[];
}

export interface WeaponInfo {
  dod_name: string;
  dea_name: string | null;
  image_url: string | null;
  category: string | null;
}

export async function fetchConfronto(a: string, b: string): Promise<Confronto> {
  const { data, error } = await (supabase as any).rpc("dea_confronto", { p_a: a, p_b: b });
  if (error) throw new Error(error.message);
  return data as Confronto;
}

export async function fetchWeaponCatalog(): Promise<Map<string, WeaponInfo>> {
  const { data, error } = await (supabase as any).from("weapons").select("dod_name, dea_name, image_url, category");
  if (error) throw new Error(error.message);
  return new Map(((data ?? []) as WeaponInfo[]).map((w) => [w.dod_name, w]));
}

/** Nome amigável de uma arma do log (cadastro do admin; senão o nome técnico). */
export function weaponLabel(code: string, catalog?: Map<string, WeaponInfo>): string {
  if (code === "desconhecida") return "Arma desconhecida";
  return catalog?.get(code)?.dea_name?.trim() || code;
}

/** Percentual inteiro seguro (0 quando o total é zero). */
export function pct(part: number, total: number): number {
  return total > 0 ? Math.round((part / total) * 100) : 0;
}

/** Noites em comum em que cada um terminou à frente do outro no ranking da noite. */
export function nightsAhead(nights: ConfrontoNight[]): { a: number; b: number; tie: number } {
  let a = 0;
  let b = 0;
  let tie = 0;
  for (const n of nights) {
    if (n.a_pos == null || n.b_pos == null) continue;
    if (n.a_pos < n.b_pos) a++;
    else if (n.b_pos < n.a_pos) b++;
    else tie++;
  }
  return { a, b, tie };
}

/** Soma de um campo nas noites em comum. */
export function sumNights(nights: ConfrontoNight[], key: keyof ConfrontoNight): number {
  return nights.reduce((s, n) => s + (Number(n[key]) || 0), 0);
}

/** Evolução acumulada do duelo, da noite mais antiga para a mais recente. */
export function duelTimeline(nights: ConfrontoNight[]): { date: string; a: number; b: number }[] {
  const ordered = [...nights].sort((x, y) => x.game_date.localeCompare(y.game_date));
  let a = 0;
  let b = 0;
  return ordered
    .filter((n) => n.opposed > 0)
    .map((n) => {
      a += n.a_wins;
      b += n.b_wins;
      return { date: n.game_date, a, b };
    });
}

/** Junta as armas dos dois lados numa tabela única, ordenada pelo total. */
export function mergeWeapons(a: WeaponCount[], b: WeaponCount[]): { weapon: string; a: number; b: number }[] {
  const rows = new Map<string, { weapon: string; a: number; b: number }>();
  for (const w of a) rows.set(w.weapon, { weapon: w.weapon, a: w.kills, b: 0 });
  for (const w of b) {
    const cur = rows.get(w.weapon) ?? { weapon: w.weapon, a: 0, b: 0 };
    cur.b = w.kills;
    rows.set(w.weapon, cur);
  }
  return [...rows.values()].sort((x, y) => y.a + y.b - (x.a + x.b) || x.weapon.localeCompare(y.weapon));
}
