/**
 * DEA — Leitura pública da Resenha da Noite.
 *
 * A RLS da tabela `game_session_recaps` só libera a leitura de resenhas de
 * noites já fechadas, portanto o público nunca vê rascunhos.
 */

import { supabase } from "@/integrations/supabase/client";

export interface DayRecap {
  content: string;
  generated_at: string;
  stats_version: string;
  recap_version: number;
}

export async function fetchDayRecap(gameSessionId: string): Promise<DayRecap | null> {
  const { data, error } = await supabase
    .from("game_session_recaps")
    .select("content, generated_at, stats_version, recap_version")
    .eq("game_session_id", gameSessionId)
    .maybeSingle();
  if (error) return null;
  return (data as DayRecap | null) ?? null;
}
