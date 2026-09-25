/**
 * DEA — Leitura pública (somente SELECT) dos jogadores e seus dados editoriais.
 * Não altera nada; não filtra por cadastro editorial (é opcional).
 */
import { supabase } from "@/integrations/supabase/client";
import { resolvePlayerIdentity, type PlayerIdentityView } from "@/lib/admin/cadastros";

export interface PublicPlayer {
  id: string;
  nickname: string;
  bio: string | null;
  identity: PlayerIdentityView;
}

export async function fetchPublicPlayers(): Promise<PublicPlayer[]> {
  const { data, error } = await (supabase as any)
    .from("players")
    .select(
      "id, nickname, display_name, dea_name, dea_start_year, avatar_id, avatar_url, bio, is_active, player_avatars(id, name, image_url, category)",
    )
    .or("is_active.is.null,is_active.eq.true")
    .order("nickname");
  if (error) throw new Error(error.message);
  return ((data || []) as any[])
    .map((p) => ({ id: p.id, nickname: p.nickname, bio: p.bio ?? null, identity: resolvePlayerIdentity(p) }))
    .sort((a, b) => a.identity.name.localeCompare(b.identity.name, "pt-BR"));
}
