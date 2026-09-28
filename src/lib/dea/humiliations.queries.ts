/**
 * DEA — Humilhações (somente leitura). Mesma definição oficial de corpo a corpo
 * já usada na noite: eventos Kill com arma pá/faca/soco.
 */
import { supabase } from "@/integrations/supabase/client";
import { buildHumiliationMatrix, type HumiliationMatrix } from "./period.rules";

export const MELEE_WEAPONS = ["punch", "spade", "shovel", "amerknife", "knife", "gerknife"] as const;

export async function fetchHumiliations(roundIds: string[], nameById: Map<string, string>): Promise<HumiliationMatrix> {
  const rows: { player_id: string | null; target_player_id: string | null }[] = [];
  for (let i = 0; i < roundIds.length; i += 100) {
    const part = roundIds.slice(i, i + 100);
    let from = 0;
    for (;;) {
      const { data, error } = await supabase
        .from("round_events")
        .select("player_id, target_player_id")
        .eq("event_type", "Kill")
        .in("round_id", part)
        .in("metadata->>weapon", MELEE_WEAPONS as unknown as string[])
        .range(from, from + 999);
      if (error) throw new Error(error.message);
      rows.push(...((data ?? []) as any[]));
      if ((data ?? []).length < 1000) break;
      from += 1000;
    }
  }
  return buildHumiliationMatrix(rows, nameById);
}
