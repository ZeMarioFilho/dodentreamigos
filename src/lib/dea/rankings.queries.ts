/** DEA — Leitura pública (somente leitura, RLS atual) para a página de Rankings. */
import { supabase } from "@/integrations/supabase/client";
import { fetchPeriodData } from "./period.queries";
import { resolvePlayerIdentity, type PlayerIdentitySource } from "@/lib/admin/cadastros";
import type { NightRow, YearRow } from "./rankings.rules";

export async function fetchYearRows(year: string): Promise<YearRow[]> {
  const data = await fetchPeriodData("year", year);
  return data?.players ?? [];
}

type Raw = Omit<NightRow, "identity"> & { players: PlayerIdentitySource | null };

export async function fetchHistoryRows(): Promise<NightRow[]> {
  const out: NightRow[] = [];
  const page = 1000;
  for (let from = 0; ; from += page) {
    const { data, error } = await supabase
      .from("game_session_player_stats")
      .select("game_session_id, player_id, kills, deaths, victory, maps_played, ranking_position, players(nickname, display_name, avatar_url, dea_name, dea_start_year, player_avatars(image_url))")
      .eq("team", "total")
      .order("id")
      .range(from, from + page - 1);
    if (error) throw new Error(error.message);
    const rows = (data ?? []) as unknown as Raw[];
    for (const { players, ...r } of rows) out.push({ ...r, identity: resolvePlayerIdentity(players) });
    if (rows.length < page) break;
  }
  return out;
}
