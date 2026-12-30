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

/** Resenha de um mês ("2026-05") ou ano ("2026") fechado; null quando não há. */
export async function fetchPeriodRecap(key: string): Promise<string | null> {
  const { data, error } = await supabase
    .from("dea_period_closures")
    .select("recap")
    .eq("period_key", key)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data?.recap ?? null;
}
