/**
 * DEA — Leitura pública (somente SELECT) dos mapas: cadastro editorial
 * (public.maps + public.map_images) e totais reais de map_session_team_stats.
 * Não calcula regras novas; apenas soma snapshots já consolidados.
 */
import { supabase } from "@/integrations/supabase/client";
import {
  resolveMapDetails,
  resolveMapIdentity,
  type MapDetailsSource,
  type MapDetailsView,
  type MapIdentitySource,
  type MapIdentityView,
} from "@/lib/admin/cadastros";

export interface PublicMap {
  id: string;
  identity: MapIdentityView;
  details: MapDetailsView;
  /** Imagens ativas cadastradas (para indicar "+N" no card). */
  imageCount: number;
  sessions: number;
  rounds: number;
  allies_wins: number;
  axis_wins: number;
}

export type MapTeamStatRow = {
  map_session_id: string;
  team: string;
  rounds: number;
  rounds_won: number;
  map_sessions: { map_id: string } | null;
};

/** Agrega snapshots por mapa: rounds = maior contagem entre as equipes por sessão de mapa. */
export function aggregateMapStats(rows: MapTeamStatRow[]) {
  const bySession = new Map<string, { map_id: string; rounds: number; allies: number; axis: number }>();
  for (const r of rows) {
    const mapId = r.map_sessions?.map_id;
    if (!mapId) continue;
    const s = bySession.get(r.map_session_id) ?? { map_id: mapId, rounds: 0, allies: 0, axis: 0 };
    s.rounds = Math.max(s.rounds, r.rounds ?? 0);
    if (r.team === "allies") s.allies += r.rounds_won ?? 0;
    if (r.team === "axis") s.axis += r.rounds_won ?? 0;
    bySession.set(r.map_session_id, s);
  }
  const byMap = new Map<string, { sessions: number; rounds: number; allies_wins: number; axis_wins: number }>();
  for (const s of bySession.values()) {
    const m = byMap.get(s.map_id) ?? { sessions: 0, rounds: 0, allies_wins: 0, axis_wins: 0 };
    m.sessions += 1;
    m.rounds += s.rounds;
    m.allies_wins += s.allies;
    m.axis_wins += s.axis;
    byMap.set(s.map_id, m);
  }
  return byMap;
}

export function buildPublicMaps(maps: (MapIdentitySource & MapDetailsSource & { id: string })[], stats: MapTeamStatRow[]): PublicMap[] {
  const agg = aggregateMapStats(stats);
  return maps
    .map((m) => {
      const a = agg.get(m.id);
      return {
        id: m.id,
        identity: resolveMapIdentity(m),
        details: resolveMapDetails(m),
        imageCount: (m.map_images ?? []).filter((i) => i.is_active && i.image_url).length,
        sessions: a?.sessions ?? 0,
        rounds: a?.rounds ?? 0,
        allies_wins: a?.allies_wins ?? 0,
        axis_wins: a?.axis_wins ?? 0,
      };
    })
    .sort((x, y) => y.rounds - x.rounds || x.identity.name.localeCompare(y.identity.name, "pt-BR"));
}

export async function fetchPublicMaps(): Promise<PublicMap[]> {
  const db = supabase as any;
  const { data: maps, error } = await db
    .from("maps")
    // "*" mantém a leitura funcionando mesmo antes das colunas de detalhes existirem no banco.
    .select("*, map_images(image_url, is_primary, is_active)")
    .or("is_active.is.null,is_active.eq.true");
  if (error) throw new Error(error.message);
  const stats: MapTeamStatRow[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error: e } = await db
      .from("map_session_team_stats")
      .select("map_session_id, team, rounds, rounds_won, map_sessions(map_id)")
      .order("id")
      .range(from, from + 999);
    if (e) throw new Error(e.message);
    stats.push(...((data ?? []) as MapTeamStatRow[]));
    if (!data || data.length < 1000) break;
  }
  return buildPublicMaps(maps ?? [], stats);
}
