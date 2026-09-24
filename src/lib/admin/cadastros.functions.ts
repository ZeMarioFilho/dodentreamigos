import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { assertAdmin } from "@/lib/admin/auth.functions";
import { AVATAR_CATEGORIES, WEAPON_CATEGORIES, MAP_IMAGE_TYPES, emptyToNull } from "./cadastros";

/**
 * Cadastros DEA — somente campos editoriais. Toda operação verifica administrador
 * no servidor. Nunca altera id, steam_id, nickname, display_name, code/name
 * técnicos, eventos ou estatísticas.
 */

async function admin(context: { supabase: any; userId: string }) {
  await assertAdmin(context);
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as any;
}

function check<T>(res: { data: T; error: any }, msg: string): T {
  if (res.error) throw new Error(`${msg}: ${res.error.message}`);
  return res.data;
}

const url = z.string().trim().url().max(1000);
const optText = z.string().max(4000).nullable().optional();

// ---------- Jogadores ----------
export const listPlayers = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const db = await admin(context);
    const players = check(
      await db
        .from("players")
        .select("id, steam_id, nickname, display_name, dea_name, bio, is_active, avatar_url, avatar_id, player_avatars(image_url, name)")
        .order("nickname"),
      "Falha ao listar jogadores",
    ) as any[];
    const { data: last } = await db
      .from("game_session_player_stats")
      .select("player_id, game_sessions(game_date)")
      .eq("team", "total");
    const lastBy = new Map<string, string>();
    for (const r of (last || []) as any[]) {
      const d = r.game_sessions?.game_date;
      if (d && (!lastBy.get(r.player_id) || d > lastBy.get(r.player_id)!)) lastBy.set(r.player_id, d);
    }
    return players.map((p) => ({ ...p, last_game: lastBy.get(p.id) ?? null }));
  });

export const updatePlayerProfile = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .object({
        id: z.string().uuid(),
        dea_name: z.string().max(80).nullable(),
        bio: optText,
        is_active: z.boolean(),
        avatar_id: z.string().uuid().nullable(),
      })
      .parse(d),
  )
  .handler(async ({ context, data }) => {
    const db = await admin(context);
    check(
      await db
        .from("players")
        .update({
          dea_name: emptyToNull(data.dea_name),
          bio: emptyToNull(data.bio),
          is_active: data.is_active,
          avatar_id: data.avatar_id,
        })
        .eq("id", data.id),
      "Falha ao salvar jogador",
    );
    return { ok: true };
  });

// ---------- Avatares ----------
export const listAvatars = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const db = await admin(context);
    return check(
      await db.from("player_avatars").select("*").order("sort_order").order("name"),
      "Falha ao listar avatares",
    ) as any[];
  });

export const saveAvatar = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .object({
        id: z.string().uuid().optional(),
        name: z.string().trim().min(1).max(80),
        image_url: url,
        category: z.enum(AVATAR_CATEGORIES),
        is_active: z.boolean(),
        sort_order: z.number().int(),
      })
      .parse(d),
  )
  .handler(async ({ context, data }) => {
    const db = await admin(context);
    const { id, ...row } = data;
    check(
      id ? await db.from("player_avatars").update(row).eq("id", id) : await db.from("player_avatars").insert(row),
      "Falha ao salvar avatar",
    );
    return { ok: true };
  });

// ---------- Armas ----------
export const listWeapons = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const db = await admin(context);
    return check(
      await db.from("weapons").select("*").order("sort_order").order("dod_name"),
      "Falha ao listar armas",
    ) as any[];
  });

export const saveWeapon = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .object({
        id: z.string().uuid().optional(),
        dod_name: z.string().trim().min(1).max(80),
        dea_name: z.string().trim().min(1).max(80),
        image_url: url.nullable(),
        category: z.enum(WEAPON_CATEGORIES),
        is_active: z.boolean(),
        sort_order: z.number().int(),
      })
      .parse(d),
  )
  .handler(async ({ context, data }) => {
    const db = await admin(context);
    const { id, ...row } = data;
    check(
      id ? await db.from("weapons").update(row).eq("id", id) : await db.from("weapons").insert(row),
      "Falha ao salvar arma",
    );
    return { ok: true };
  });

// ---------- Mapas ----------
export const listMapsAdmin = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const db = await admin(context);
    return check(
      await db
        .from("maps")
        .select("id, code, name, dea_name, description, is_active, map_images(id)")
        .order("name"),
      "Falha ao listar mapas",
    ) as any[];
  });

export const updateMapEditorial = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .object({
        id: z.string().uuid(),
        dea_name: z.string().max(80).nullable(),
        description: optText,
        is_active: z.boolean(),
      })
      .parse(d),
  )
  .handler(async ({ context, data }) => {
    const db = await admin(context);
    check(
      await db
        .from("maps")
        .update({
          dea_name: emptyToNull(data.dea_name),
          description: emptyToNull(data.description),
          is_active: data.is_active,
        })
        .eq("id", data.id),
      "Falha ao salvar mapa",
    );
    return { ok: true };
  });

export const listMapImages = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ mapId: z.string().uuid() }).parse(d))
  .handler(async ({ context, data }) => {
    const db = await admin(context);
    return check(
      await db.from("map_images").select("*").eq("map_id", data.mapId).order("sort_order"),
      "Falha ao listar imagens",
    ) as any[];
  });

export const saveMapImage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .object({
        id: z.string().uuid().optional(),
        map_id: z.string().uuid(),
        image_type: z.enum(MAP_IMAGE_TYPES),
        image_url: url,
        title: z.string().max(160).nullable(),
        description: optText,
        sort_order: z.number().int(),
        is_primary: z.boolean(),
        is_active: z.boolean(),
      })
      .parse(d),
  )
  .handler(async ({ context, data }) => {
    const db = await admin(context);
    const { id, ...row } = data;
    const payload = { ...row, title: emptyToNull(row.title), description: emptyToNull(row.description) };
    if (payload.is_primary) {
      // Apenas uma imagem principal por mapa.
      check(await db.from("map_images").update({ is_primary: false }).eq("map_id", row.map_id), "Falha");
    }
    check(
      id ? await db.from("map_images").update(payload).eq("id", id) : await db.from("map_images").insert(payload),
      "Falha ao salvar imagem",
    );
    return { ok: true };
  });

export const deleteMapImage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ context, data }) => {
    const db = await admin(context);
    check(await db.from("map_images").delete().eq("id", data.id), "Falha ao remover imagem");
    return { ok: true };
  });
