/**
 * DEA — Visão Geral: leitura pública (somente SELECT) reaproveitando as consultas
 * existentes (Dia, Mapas, Período) e os snapshots game_session_player_stats.
 */
import { supabase } from "@/integrations/supabase/client";
import { resolvePlayerIdentity, type PlayerIdentityView } from "@/lib/admin/cadastros";
import { fetchDayData, fetchDaySessions, type DayData } from "./day.queries";
import { fetchPublicMaps, type PublicMap } from "./maps.queries";
import { latestConsolidated, sumByPlayer, type HistoricRow } from "./overview";

export interface OverviewPlayer extends HistoricRow {
  identity: PlayerIdentityView;
}

export interface OverviewData {
  totals: { players: number; nights: number; rounds: number; maps: number; kills: number };
  lastNight: DayData | null;
  historic: OverviewPlayer[];
  maps: PublicMap[];
}

export async function fetchOverview(): Promise<OverviewData> {
  const [sessions, maps, rows] = await Promise.all([fetchDaySessions(), fetchPublicMaps(), fetchHistoricRows()]);
  const last = latestConsolidated(sessions);
  const lastNight = last ? await fetchDayData(last) : null;
  const summed = sumByPlayer(rows);
  const identities = new Map(rows.map((r) => [r.player_id, r.identity]));
  const historic = summed.map((r) => ({ ...r, identity: identities.get(r.player_id)! }));
  const played = maps.filter((m) => m.rounds > 0);
  return {
    totals: {
      players: historic.length,
      nights: sessions.filter((s) => s.has_snapshot).length,
      rounds: played.reduce((a, m) => a + m.rounds, 0),
      maps: played.length,
      kills: historic.reduce((a, p) => a + p.kills, 0),
    },
    lastNight,
    historic,
    maps: played,
  };
}

async function fetchHistoricRows(): Promise<(HistoricRow & { identity: PlayerIdentityView })[]> {
  const out: (HistoricRow & { identity: PlayerIdentityView })[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await (supabase as any)
      .from("game_session_player_stats")
      .select("id, player_id, victory, kills, captures, conquests, players(nickname, display_name, avatar_url, dea_name, dea_start_year, player_avatars(image_url))")
      .eq("team", "total")
      .order("id")
      .range(from, from + 999);
    if (error) throw new Error(error.message);
    for (const r of (data ?? []) as any[]) {
      out.push({ player_id: r.player_id, victory: r.victory ?? 0, kills: r.kills ?? 0, captures: r.captures ?? 0, conquests: r.conquests ?? 0, identity: resolvePlayerIdentity(r.players) });
    }
    if (!data || data.length < 1000) break;
  }
  return out;
}
