/**
 * Cadastros DEA — helpers puros (sem acesso a banco).
 * Nunca alteram nomes técnicos: apenas resolvem o nome de apresentação.
 */

export const AVATAR_CATEGORIES = ["Militar", "Gamer", "Personagem", "Diversos"] as const;
export const WEAPON_CATEGORIES = ["Arma de fogo", "Faca", "Pá", "Soco", "Granada", "Outros"] as const;
export const WEAPON_ARMIES = ["Allies", "Axis", "Ambos"] as const;
export type WeaponArmy = (typeof WEAPON_ARMIES)[number];
/** Seis classes de combate do Day of Defeat. */
export const COMBAT_CLASSES = ["Rifleman", "Assault", "Support", "Sniper", "Machine Gunner", "Rocket"] as const;
export type CombatClass = (typeof COMBAT_CLASSES)[number];
/** Exércitos válidos para avatares militares. */
export const MILITARY_ARMIES = ["Allies", "Axis"] as const;
/** Avatares que podem ser escolhidos agora: ativos, mais o já vinculado (mesmo inativo). */
export function selectableMilitaryAvatars<T extends { id: string; is_active: boolean }>(
  all: T[],
  currentId: string | null | undefined,
): T[] {
  return all.filter((a) => a.is_active || a.id === currentId);
}
export const MAP_IMAGE_TYPES = ["dod", "ww2", "current"] as const;

export type WeaponLite = { dod_name: string; dea_name: string; is_active: boolean };

/** Nome amigável da arma; sem cadastro ativo, devolve o valor técnico original. */
export function resolveWeaponName(dodName: string | null | undefined, weapons: WeaponLite[]): string {
  if (!dodName) return "";
  const key = dodName.trim().toLowerCase();
  const w = weapons.find((x) => x.is_active && x.dod_name.trim().toLowerCase() === key);
  return w?.dea_name?.trim() || dodName;
}

/** Nome de exibição do jogador: nome DEA editorial, senão o nome técnico. */
export function resolvePlayerName(p: {
  dea_name?: string | null;
  display_name?: string | null;
  nickname: string;
}): string {
  return p.dea_name?.trim() || p.display_name?.trim() || p.nickname;
}

/** Nome de exibição do mapa: nome DEA editorial, senão nome/código técnico. */
export function resolveMapName(m: { dea_name?: string | null; name?: string | null; code: string }): string {
  return m.dea_name?.trim() || m.name?.trim() || m.code;
}

/** Normaliza o nome técnico DOD para gravação (sem alterar maiúsculas originais). */
export function normalizeDodName(v: string): string {
  return v.trim();
}

/** Texto opcional: string vazia vira null. */
export function emptyToNull(v: string | null | undefined): string | null {
  const t = (v ?? "").trim();
  return t.length ? t : null;
}

// ---------- Identidade pública (camada de apresentação) ----------

export type PlayerIdentitySource = {
  nickname?: string | null;
  display_name?: string | null;
  dea_name?: string | null;
  dea_start_year?: number | null;
  avatar_url?: string | null;
  player_avatars?: { image_url?: string | null } | null;
};

export type PlayerIdentityView = {
  name: string;
  /** Nickname técnico, só quando difere do nome principal. */
  secondary: string | null;
  avatarUrl: string | null;
  since: string | null;
};

/** "Desde 2006" quando o ano existe; caso contrário null. */
export function formatSinceYear(year: number | null | undefined): string | null {
  return typeof year === "number" && Number.isFinite(year) ? `Desde ${year}` : null;
}

export function resolvePlayerIdentity(p: PlayerIdentitySource | null | undefined): PlayerIdentityView {
  const nickname = p?.nickname?.trim() || p?.display_name?.trim() || "Desconhecido";
  const dea = p?.dea_name?.trim() || "";
  const name = dea || nickname;
  return {
    name,
    secondary: dea && dea !== nickname ? `Nick: ${nickname}` : null,
    avatarUrl: p?.player_avatars?.image_url?.trim() || p?.avatar_url?.trim() || null,
    since: formatSinceYear(p?.dea_start_year),
  };
}

export type MapImageLite = { image_url: string; is_primary: boolean; is_active: boolean };
export type MapIdentitySource = {
  code?: string | null;
  name?: string | null;
  dea_name?: string | null;
  dod_image_url?: string | null;
  current_image_url?: string | null;
  historical_image_url?: string | null;
  map_images?: MapImageLite[] | null;
};
export type MapIdentityView = { name: string; secondary: string | null; code: string; imageUrl: string | null };

export function resolveMapIdentity(m: MapIdentitySource | null | undefined): MapIdentityView {
  const technical = m?.name?.trim() || m?.code?.trim() || "Mapa";
  const dea = m?.dea_name?.trim() || "";
  const primary = (m?.map_images ?? []).find((i) => i.is_active && i.is_primary && i.image_url);
  return {
    name: dea || technical,
    // Informação secundária pública = código técnico real do mapa (ex.: 415vire_b6).
    secondary: m?.code?.trim() && m.code.trim() !== (dea || technical) ? m.code.trim() : null,
    code: m?.code ?? "",
    imageUrl: primary?.image_url ?? null,
  };
}
