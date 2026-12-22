/**
 * DEA — Estatísticas de duplas (somente leitura).
 *
 * Os números vêm prontos da função public.dea_duplas (agregados por dupla, sem linhas brutas
 * de log). A ordem e a amostra mínima dos rankings ficam em duplas.rules.ts.
 */
import { supabase } from "@/integrations/supabase/client";
import type { DuoPlayerTotals, DuoRow, DuoTotals } from "@/lib/dea/duplas.rules";

export interface DuoMap {
  map_id: string;
  code: string;
  name: string | null;
  dea_name: string | null;
  dod_image_url: string | null;
  rounds: number;
  rows: DuoRow[];
}

export interface DuoRecords {
  streak: { id: number; n: number; d1: string; d2: string } | null;
  night_wins: { id: number; game_session_id: string; game_date: string; n: number; w: number } | null;
  night_kills: { id: number; game_session_id: string; game_date: string; n: number; k: number } | null;
  round_kills: {
    id: number;
    k: number;
    d: number;
    game_session_id: string;
    game_date: string;
    code: string;
    name: string | null;
    dea_name: string | null;
  } | null;
}

export interface DuosData {
  pairs: DuoTotals[];
  players: DuoPlayerTotals[];
  years: { year: string; rows: DuoRow[] }[];
  months: { month: string; rows: DuoRow[] }[];
  maps: DuoMap[];
  /** Em cada arma, as linhas contam só rounds em que os dois mataram com ela. */
  weapons: { weapon: string; rows: DuoRow[] }[];
  records: DuoRecords;
  total_rounds: number;
  first_night: string | null;
  last_night: string | null;
}

export async function fetchDuos(): Promise<DuosData> {
  const { data, error } = await (supabase as any).rpc("dea_duplas");
  if (error) throw new Error(error.message);
  return data as DuosData;
}
