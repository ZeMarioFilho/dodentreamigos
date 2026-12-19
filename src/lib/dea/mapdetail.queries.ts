/**
 * DEA — Estatísticas de UM mapa dentro de um recorte (noite, mês ou ano).
 * Leitura direta dos snapshots map_session_player_stats das sessões de mapa
 * informadas; nenhuma regra é recalculada, apenas somada.
 */
import { supabase } from "@/integrations/supabase/client";
import { resolvePlayerIdentity, type PlayerIdentityView } from "@/lib/admin/cadastros";
import { periodKd } from "./period.rules";

export interface MapDetailRow {
  player_id: string;
  identity: PlayerIdentityView;
  rounds_played: number;
  victory: number;
  victory_bonus: number;
  captures: number;
  capblocks: number;
  kills: number;
  deaths: number;
  team_kills: number;
  kd: number;
}

const FIELDS = ["rounds_played", "victory", "victory_bonus", "captures", "capblocks", "kills", "deaths", "team_kills"] as const;

/** Linhas brutas de map_session_player_stats (com jogador) das sessões de mapa informadas. */
export async function fetchMapDetailRaw(mapSessionIds: string[], client: any = supabase): Promise<any[]> {
  const raw: any[] = [];
  const uniqueIds = [...new Set(mapSessionIds)];
  for (let i = 0; i < uniqueIds.length; i += 100) {
    for (let from = 0; ; from += 1000) {
    const { data, error } = await client
      .from("map_session_player_stats")
      .select(
        "map_session_id, player_id, team, rounds_played, victory, victory_bonus, captures, capblocks, kills, deaths, team_kills, players(nickname, display_name, avatar_url, dea_name, dea_start_year, player_avatars(image_url))",
      )
      .in("map_session_id", uniqueIds.slice(i, i + 100))
      .order("id").range(from, from + 999);
    if (error) throw new Error(error.message);
    raw.push(...(data ?? []));
    if ((data ?? []).length < 1000) break;
    }
  }
  return raw;
}

/** Usa a linha "total" da sessão de mapa; se não existir, mantém as linhas por equipe (que serão somadas). */
export function pickMapDetailRows(raw: any[]): any[] {
  const withTotal = new Set(raw.filter((r) => r.team === "total").map((r) => `${r.map_session_id}:${r.player_id}`));
  return raw.filter((r) => {
    const k = `${r.map_session_id}:${r.player_id}`;
    return withTotal.has(k) ? r.team === "total" : r.team !== "total";
  });
}

export async function fetchMapDetail(mapSessionIds: string[], client: any = supabase): Promise<MapDetailRow[]> {
  return aggregateMapDetail(await fetchMapDetailRaw(mapSessionIds, client));
}

export function aggregateMapDetail(raw: any[]): MapDetailRow[] {
  const out = new Map<string, MapDetailRow>();
  for (const r of pickMapDetailRows(raw)) {
    const cur =
      out.get(r.player_id) ??
      ({ player_id: r.player_id, identity: resolvePlayerIdentity(r.players), kd: 0, ...Object.fromEntries(FIELDS.map((f) => [f, 0])) } as MapDetailRow);
    for (const f of FIELDS) cur[f] += Number(r[f]) || 0;
    out.set(r.player_id, cur);
  }
  return [...out.values()]
    .map((r) => ({ ...r, kd: periodKd(r.kills, r.deaths) }))
    .sort((a, b) => b.victory + b.victory_bonus - (a.victory + a.victory_bonus) || b.captures - a.captures || b.kills - a.kills);
}
