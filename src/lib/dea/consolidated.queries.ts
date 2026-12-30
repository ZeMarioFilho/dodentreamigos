/**
 * DEA — Noites consolidadas: única leitura de "quais noites têm snapshot".
 * Uma noite é consolidada quando tem ao menos uma linha team = 'total' em
 * game_session_player_stats. São várias linhas por noite, então a tabela passa
 * do limite de linhas por resposta da API: ler sempre página a página.
 */
import { supabase } from "@/integrations/supabase/client";

const PAGE = 1000;

export async function fetchConsolidatedSessionIds(client: any = supabase): Promise<Set<string>> {
  const ids = new Set<string>();
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await client
      .from("game_session_player_stats")
      .select("game_session_id")
      .eq("team", "total")
      .order("id")
      .range(from, from + PAGE - 1);
    if (error) throw new Error(error.message);
    const page = (data ?? []) as { game_session_id: string }[];
    for (const row of page) ids.add(row.game_session_id);
    if (page.length < PAGE) break;
  }
  return ids;
}
