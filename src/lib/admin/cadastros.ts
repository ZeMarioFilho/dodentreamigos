/**
 * Cadastros DEA — helpers puros (sem acesso a banco).
 * Nunca alteram nomes técnicos: apenas resolvem o nome de apresentação.
 */

export const AVATAR_CATEGORIES = ["Militar", "Gamer", "Personagem", "Diversos"] as const;
export const WEAPON_CATEGORIES = ["Arma de fogo", "Faca", "Pá", "Soco", "Granada", "Outros"] as const;
export const MAP_IMAGE_TYPES = ["dod", "ww2", "current"] as const;

export type WeaponLite = { dod_name: string; dea_name: string; is_active: boolean };

/** Nome amigável da arma; sem cadastro ativo, devolve o valor técnico original. */
export function resolveWeaponName(
  dodName: string | null | undefined,
  weapons: WeaponLite[],
): string {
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
