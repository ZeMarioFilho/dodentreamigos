/**
 * DEA — Página de um mapa: cadastro editorial, galeria, noites jogadas, jogadores e recordes.
 * Somente leitura sobre snapshots já consolidados (map_session_team_stats e
 * map_session_player_stats); nada é recalculado além de somas e máximos.
 */
import { supabase } from "@/integrations/supabase/client";
import {
  resolveMapDetails,
  resolveMapIdentity,
  resolvePlayerIdentity,
  type MapDetailsView,
  type MapIdentityView,
  type PlayerIdentityView,
} from "@/lib/admin/cadastros";
import {
  aggregateMapDetail,
  fetchMapDetailRaw,
  pickMapDetailRows,
  type MapDetailRow,
} from "./mapdetail.queries";

export interface MapImage {
  id: string;
  url: string;
  title: string | null;
  description: string | null;
  type: string;
}

export interface MapNight {
  map_session_id: string;
  date: string | null;
  /** Ordem do mapa dentro da noite (map_sessions.sequence_number). */
  sequence: number | null;
  rounds: number;
  allies_wins: number;
  axis_wins: number;
}

export interface MapRecord {
  key: string;
  label: string;
  value: number;
  format?: "int" | "dec";
  identity: PlayerIdentityView;
  /** Data da noite, para recordes de uma única noite. */
  date?: string | null;
}

/** Catálogo do mapa (página /mapas/:código): cadastro editorial e galeria. */
export interface MapInfo {
  id: string;
  identity: MapIdentityView;
  details: MapDetailsView;
  description: string | null;
  images: MapImage[];
}

/** Estatísticas do mapa (página /estatisticas/mapas/:código). */
export interface MapProfile extends MapInfo {
  nights: MapNight[];
  totals: {
    nights: number;
    rounds: number;
    allies_wins: number;
    axis_wins: number;
    players: number;
  };
  players: MapDetailRow[];
  leaders: MapRecord[];
  nightRecords: MapRecord[];
}

/** Mínimo de partidas para o recorde de K/D não premiar quem jogou pouco. */
export const KD_MIN_ROUNDS = 20;

export function sortMapImages(rows: any[]): MapImage[] {
  return rows
    .filter((i) => i.is_active !== false && i.image_url)
    .sort(
      (a, b) =>
        Number(!!b.is_primary) - Number(!!a.is_primary) ||
        (a.sort_order ?? 0) - (b.sort_order ?? 0),
    )
    .map((i) => ({
      id: i.id,
      url: i.image_url,
      title: i.title ?? null,
      description: i.description ?? null,
      type: i.image_type ?? "dod",
    }));
}

export function buildMapNights(teamRows: any[]): MapNight[] {
  const by = new Map<string, MapNight>();
  for (const r of teamRows) {
    const n =
      by.get(r.map_session_id) ??
      ({
        map_session_id: r.map_session_id,
        date: r.map_sessions?.game_sessions?.game_date ?? null,
        sequence: r.map_sessions?.sequence_number ?? null,
        rounds: 0,
        allies_wins: 0,
        axis_wins: 0,
      } as MapNight);
    n.rounds = Math.max(n.rounds, r.rounds ?? 0);
    if (r.team === "allies") n.allies_wins += r.rounds_won ?? 0;
    if (r.team === "axis") n.axis_wins += r.rounds_won ?? 0;
    by.set(r.map_session_id, n);
  }
  return [...by.values()].sort(
    (a, b) => (b.date ?? "").localeCompare(a.date ?? "") || (b.sequence ?? 0) - (a.sequence ?? 0),
  );
}

function leader(
  rows: MapDetailRow[],
  key: string,
  label: string,
  value: (r: MapDetailRow) => number,
  format?: "dec",
) {
  let best: MapDetailRow | null = null;
  for (const r of rows) if (value(r) > 0 && (!best || value(r) > value(best))) best = r;
  return best
    ? ({ key, label, value: value(best), format, identity: best.identity } as MapRecord)
    : null;
}

export function buildMapLeaders(players: MapDetailRow[]): MapRecord[] {
  return [
    leader(players, "rounds", "Mais partidas", (r) => r.rounds_played),
    leader(players, "victory", "Mais vitórias", (r) => r.victory + r.victory_bonus),
    leader(players, "captures", "Mais bandeiras", (r) => r.captures),
    leader(players, "capblocks", "Mais bloqueios", (r) => r.capblocks),
    leader(players, "kills", "Quem mais matou", (r) => r.kills),
    leader(
      players.filter((r) => r.rounds_played >= KD_MIN_ROUNDS),
      "kd",
      `Melhor K/D (mín. ${KD_MIN_ROUNDS} partidas)`,
      (r) => r.kd,
      "dec",
    ),
  ].filter((r): r is MapRecord => r !== null);
}

/** Recordes de uma única noite no mapa (soma por jogador dentro de cada sessão de mapa). */
export function buildNightRecords(
  raw: any[],
  dateBySession: Map<string, string | null>,
): MapRecord[] {
  const per = new Map<
    string,
    { session: string; players: any; kills: number; captures: number; capblocks: number }
  >();
  for (const r of pickMapDetailRows(raw)) {
    const k = `${r.map_session_id}:${r.player_id}`;
    const cur = per.get(k) ?? {
      session: r.map_session_id,
      players: r.players,
      kills: 0,
      captures: 0,
      capblocks: 0,
    };
    cur.kills += Number(r.kills) || 0;
    cur.captures += Number(r.captures) || 0;
    cur.capblocks += Number(r.capblocks) || 0;
    per.set(k, cur);
  }
  const rows = [...per.values()];
  const best = (key: "kills" | "captures" | "capblocks", label: string): MapRecord | null => {
    let b: (typeof rows)[number] | null = null;
    for (const r of rows) if (r[key] > 0 && (!b || r[key] > b[key])) b = r;
    return b
      ? {
          key,
          label,
          value: b[key],
          identity: resolvePlayerIdentity(b.players),
          date: dateBySession.get(b.session) ?? null,
        }
      : null;
  };
  return [
    best("kills", "Quem mais matou em uma noite"),
    best("captures", "Mais bandeiras em uma noite"),
    best("capblocks", "Mais bloqueios em uma noite"),
  ].filter((r): r is MapRecord => r !== null);
}

export async function fetchMapInfo(code: string): Promise<MapInfo | null> {
  const db = supabase as any;
  const { data: map, error } = await db
    .from("maps")
    .select("*, map_images(*)")
    .eq("code", code)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!map || map.is_active === false) return null;
  return {
    id: map.id,
    identity: resolveMapIdentity(map),
    details: resolveMapDetails(map),
    description: map.description ?? null,
    images: sortMapImages(map.map_images ?? []),
  };
}

export async function fetchMapProfile(code: string): Promise<MapProfile | null> {
  const db = supabase as any;
  const map = await fetchMapInfo(code);
  if (!map) return null;

  const teamRows: any[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error: e } = await db
      .from("map_session_team_stats")
      .select(
        "id, map_session_id, team, rounds, rounds_won, map_sessions!inner(map_id, sequence_number, game_sessions(game_date))",
      )
      .eq("map_sessions.map_id", map.id)
      .order("id")
      .range(from, from + 999);
    if (e) throw new Error(e.message);
    teamRows.push(...(data ?? []));
    if (!data || data.length < 1000) break;
  }
  const nights = buildMapNights(teamRows);
  const raw = nights.length ? await fetchMapDetailRaw(nights.map((n) => n.map_session_id)) : [];
  const players = aggregateMapDetail(raw);
  const dateBySession = new Map(nights.map((n) => [n.map_session_id, n.date]));

  return {
    ...map,
    nights,
    totals: {
      nights: nights.length,
      rounds: nights.reduce((s, n) => s + n.rounds, 0),
      allies_wins: nights.reduce((s, n) => s + n.allies_wins, 0),
      axis_wins: nights.reduce((s, n) => s + n.axis_wins, 0),
      players: players.length,
    },
    players: [...players].sort((a, b) => b.rounds_played - a.rounds_played || b.kills - a.kills),
    leaders: buildMapLeaders(players),
    nightRecords: buildNightRecords(raw, dateBySession),
  };
}
