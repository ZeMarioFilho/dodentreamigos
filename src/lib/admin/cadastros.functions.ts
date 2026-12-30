import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { assertAdmin } from "@/lib/admin/auth.functions";
import { AVATAR_CATEGORIES, WEAPON_CATEGORIES, WEAPON_ARMIES, MAP_IMAGE_TYPES, COMBAT_CLASSES, MILITARY_ARMIES, emptyToNull } from "./cadastros";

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
        .select("id, steam_id, nickname, display_name, dea_name, dea_start_year, bio, is_active, avatar_url, avatar_id, military_avatar_id, player_avatars(image_url, name)")
        .order("nickname"),
      "Falha ao listar jogadores",
    ) as any[];
    const lastBy = new Map<string, string>();
    const PAGE = 1000;
    for (let from = 0; ; from += PAGE) {
      const last = check(
        await db
          .from("game_session_player_stats")
          .select("player_id, game_sessions(game_date)")
          .eq("team", "total")
          .order("id")
          .range(from, from + PAGE - 1),
        "Falha ao ler a última noite dos jogadores",
      ) as any[] | null;
      for (const r of last ?? []) {
        const d = r.game_sessions?.game_date;
        if (d && (!lastBy.get(r.player_id) || d > lastBy.get(r.player_id)!)) lastBy.set(r.player_id, d);
      }
      if (!last || last.length < PAGE) break;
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
        dea_start_year: z.number().int().min(1999).max(2100).nullable(),
        is_active: z.boolean(),
        avatar_id: z.string().uuid().nullable(),
        military_avatar_id: z.string().uuid().nullable(),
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
          dea_start_year: data.dea_start_year,
          is_active: data.is_active,
          avatar_id: data.avatar_id,
          military_avatar_id: data.military_avatar_id,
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
        army: z.enum(WEAPON_ARMIES).nullable(),
        combat_class: z.enum(COMBAT_CLASSES).nullable(),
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

/**
 * Diagnóstico somente leitura: nomes técnicos de arma exatamente como aparecem
 * nos logs (round_events.metadata->>weapon), com número de ocorrências.
 * Equivalente a GROUP BY weapon ORDER BY COUNT(*) DESC, weapon. Não cadastra nada.
 */
export const listWeaponUsage = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const db = await admin(context);
    const counts = new Map<string, number>();
    const PAGE = 1000;
    for (let from = 0; ; from += PAGE) {
      const { data, error } = await db
        .from("round_events")
        .select("id, weapon:metadata->>weapon")
        .not("metadata->>weapon", "is", null)
        .order("id")
        .range(from, from + PAGE - 1);
      if (error) throw new Error(`Falha ao ler armas dos logs: ${error.message}`);
      for (const r of (data || []) as { weapon: string | null }[]) {
        if (!r.weapon || !r.weapon.trim()) continue;
        counts.set(r.weapon, (counts.get(r.weapon) ?? 0) + 1);
      }
      if (!data || data.length < PAGE) break;
    }
    return Array.from(counts, ([nome_no_log, ocorrencias]) => ({ nome_no_log, ocorrencias })).sort(
      (a, b) => b.ocorrencias - a.ocorrencias || a.nome_no_log.localeCompare(b.nome_no_log),
    );
  });

// ---------- Mapas ----------
const flagCount = z.number().int().min(0).max(20).nullable();
export const listMapsAdmin = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const db = await admin(context);
    return check(
      await db
        .from("maps")
        .select("*, map_images(id)")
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
        flags_1: flagCount,
        flags_2: flagCount,
        flags_3: flagCount,
        flags_4: flagCount,
        is_tnt: z.boolean(),
        is_night: z.boolean(),
        size: z.union([z.literal(1), z.literal(2), z.literal(3)]).nullable(),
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
          flags_1: data.flags_1,
          flags_2: data.flags_2,
          flags_3: data.flags_3,
          flags_4: data.flags_4,
          is_tnt: data.is_tnt,
          is_night: data.is_night,
          size: data.size,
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

// ---------- Avatares Militares ----------
export const listMilitaryAvatars = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const db = await admin(context);
    return check(
      await db.from("military_avatars").select("*").order("sort_order").order("name"),
      "Falha ao listar avatares militares",
    ) as any[];
  });

export const saveMilitaryAvatar = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .object({
        id: z.string().uuid().optional(),
        name: z.string().trim().min(1).max(80),
        image_url: url,
        army: z.enum(MILITARY_ARMIES),
        combat_class: z.enum(COMBAT_CLASSES),
        is_active: z.boolean(),
        sort_order: z.number().int(),
      })
      .parse(d),
  )
  .handler(async ({ context, data }) => {
    const db = await admin(context);
    const { id, ...row } = data;
    check(
      id ? await db.from("military_avatars").update(row).eq("id", id) : await db.from("military_avatars").insert(row),
      "Falha ao salvar avatar militar",
    );
    return { ok: true };
  });
