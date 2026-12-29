/** DEA — Leitura da retrospectiva do ano (somente leitura, agregados prontos do banco). */
import { supabase } from "@/integrations/supabase/client";
import type { RetroGroup, RetroPlayer } from "@/lib/dea/retrospectiva.rules";

export async function fetchRetroGroup(year: number): Promise<RetroGroup> {
  const { data, error } = await (supabase as any).rpc("dea_retrospectiva_grupo", { p_year: year });
  if (error) throw new Error(error.message);
  return data as RetroGroup;
}

export async function fetchRetroPlayer(id: string, year: number): Promise<RetroPlayer> {
  const { data, error } = await (supabase as any).rpc("dea_retrospectiva_jogador", {
    p_player: id,
    p_year: year,
  });
  if (error) throw new Error(error.message);
  return data as RetroPlayer;
}

const KEY = "dea-quem-sou";

/** Jogador escolhido neste aparelho (só uma preferência; não é login). */
export function rememberedPlayer(): string | null {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

export function rememberPlayer(id: string | null) {
  try {
    if (id) localStorage.setItem(KEY, id);
    else localStorage.removeItem(KEY);
  } catch {
    /* sem armazenamento, a pessoa só escolhe de novo */
  }
}
