/** DEA — Leitura do Hall da História (somente leitura, agregados prontos do banco). */
import { supabase } from "@/integrations/supabase/client";
import type { HallData } from "@/lib/dea/hall.rules";

export async function fetchHall(): Promise<HallData> {
  const { data, error } = await (supabase as any).rpc("dea_hall_da_historia");
  if (error) throw new Error(error.message);
  return data as HallData;
}
