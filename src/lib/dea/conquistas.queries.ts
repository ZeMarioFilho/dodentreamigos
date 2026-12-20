/**
 * DEA — Leitura das conquistas (somente leitura).
 *
 * Os números vêm prontos de public.dea_conquistas (agregados por jogador, sem linhas
 * brutas de log). Níveis, patentes e cartas saem de conquistas.rules.ts.
 */
import { supabase } from "@/integrations/supabase/client";
import { withTenure, type PlayerAchievements } from "@/lib/dea/conquistas.rules";

export async function fetchConquistas(): Promise<PlayerAchievements[]> {
  const { data, error } = await (supabase as any).rpc("dea_conquistas");
  if (error) throw new Error(error.message);
  const year = Number(new Date().toLocaleString("en-US", { timeZone: "America/Sao_Paulo", year: "numeric" }));
  return ((data ?? []) as any[]).map((p) => withTenure({
    player_id: String(p.player_id),
    start_year: p.start_year == null ? null : Number(p.start_year),
    first_night: p.first_night ?? null,
    metrics: Object.fromEntries(Object.entries(p.metrics ?? {}).map(([k, v]) => [k, Number(v) || 0])) as PlayerAchievements["metrics"],
    year_medals: Array.isArray(p.year_medals) ? p.year_medals.map((m: any) => ({ year: Number(m.year), position: Number(m.position) })) : [],
  }, year));
}
