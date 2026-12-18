/** DEA — Leitura pública (somente leitura, RLS atual) para a página de Rankings. */
import { supabase } from "@/integrations/supabase/client";
import { getPublicAllTimeRanking, getPublicPeriodData } from "./period.functions";
import { resolveMapName, resolvePlayerIdentity, type PlayerIdentitySource } from "@/lib/admin/cadastros";
import { MELEE_WEAPONS } from "./humiliations.queries";
import type { HumRow, MapKdRow, NightRow, YearRow } from "./rankings.rules";

/** Classificação anual oficial, produzida no servidor pela Server Function centralizada (Etapa 2.1). */
export async function fetchYearRows(year: string): Promise<YearRow[]> {
  const data = await getPublicPeriodData({ data: { kind: "year", key: year } });
  return data?.players ?? [];
}

/** Classificação oficial de todo o histórico, produzida no servidor. */
export async function fetchAllTimeRows(): Promise<YearRow[]> {
  return getPublicAllTimeRanking();
}

type Raw = Omit<NightRow, "identity" | "game_date"> & { players: PlayerIdentitySource | null; game_sessions: { game_date: string } | null };

export async function fetchHistoryRows(): Promise<NightRow[]> {
  const out: NightRow[] = [];
  const page = 1000;
  for (let from = 0; ; from += page) {
    const { data, error } = await supabase
      .from("game_session_player_stats")
      .select("game_session_id, player_id, kills, deaths, victory, maps_played, ranking_position, rounds_played, rounds_lost, captures, capblocks, team_kills, conquests, ranking_points, game_sessions(game_date), players(nickname, display_name, avatar_url, dea_name, dea_start_year, player_avatars(image_url))")
      .eq("team", "total")
      .order("id")
      .range(from, from + page - 1);
    if (error) throw new Error(error.message);
    const rows = (data ?? []) as unknown as Raw[];
    for (const { players, game_sessions, ...r } of rows) out.push({ ...r, game_date: game_sessions?.game_date ?? "", identity: resolvePlayerIdentity(players) });
    if (rows.length < page) break;
  }
  return out;
}

/** Lê todas as linhas de uma tabela pública, página a página. */
async function readAll<T>(table: string, columns: string, filter?: (q: any) => any): Promise<T[]> {
  const out: T[] = [];
  for (let from = 0; ; from += 1000) {
    let q: any = (supabase as any).from(table).select(columns);
    if (filter) q = filter(q);
    const { data, error } = await q.order("id").range(from, from + 999);
    if (error) throw new Error(error.message);
    out.push(...((data ?? []) as T[]));
    if ((data ?? []).length < 1000) break;
  }
  return out;
}

/**
 * Todos os abates corpo a corpo oficiais (mesma definição de Humilhações),
 * com a noite de cada um para permitir o filtro por ano.
 */
export async function fetchAllHumiliations(): Promise<HumRow[]> {
  const [kills, rounds, mapSessions] = await Promise.all([
    readAll<{ player_id: string | null; target_player_id: string | null; round_id: string | null }>(
      "round_events",
      "player_id, target_player_id, round_id",
      (q) => q.eq("event_type", "Kill").in("metadata->>weapon", MELEE_WEAPONS as unknown as string[]),
    ),
    readAll<{ id: string; map_session_id: string }>("rounds", "id, map_session_id"),
    readAll<{ id: string; game_session_id: string }>("map_sessions", "id, game_session_id"),
  ]);
  const sessionByMap = new Map(mapSessions.map((m) => [m.id, m.game_session_id]));
  const sessionByRound = new Map(rounds.map((r) => [r.id, sessionByMap.get(r.map_session_id) ?? null]));
  return kills.map((k) => ({
    player_id: k.player_id,
    target_player_id: k.target_player_id,
    game_session_id: k.round_id ? (sessionByRound.get(k.round_id) ?? null) : null,
  }));
}

type RawMapKd = {
  map_session_id: string; player_id: string; kills: number; deaths: number;
  players: PlayerIdentitySource | null;
  game_sessions: { game_date: string } | null;
  map_sessions: { maps: { name: string | null; code: string; dea_name: string | null } | null } | null;
};

/** Ocorrências oficiais jogador×mapa (map_session_player_stats, team='total'), histórico completo. */
export async function fetchMapKdRows(): Promise<MapKdRow[]> {
  const out: MapKdRow[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase
      .from("map_session_player_stats")
      .select("map_session_id, player_id, kills, deaths, game_sessions(game_date), map_sessions(maps(name, code, dea_name)), players(nickname, display_name, avatar_url, dea_name, dea_start_year, player_avatars(image_url))")
      .eq("team", "total")
      .order("id")
      .range(from, from + 999);
    if (error) throw new Error(error.message);
    const rows = (data ?? []) as unknown as RawMapKd[];
    for (const r of rows) {
      const m = r.map_sessions?.maps;
      out.push({
        map_session_id: r.map_session_id, player_id: r.player_id, kills: r.kills, deaths: r.deaths,
        identity: resolvePlayerIdentity(r.players),
        map_name: m ? resolveMapName(m) : "Mapa",
        game_date: r.game_sessions?.game_date ?? "",
      });
    }
    if (rows.length < 1000) break;
  }
  return out;
}
