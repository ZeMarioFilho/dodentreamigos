/**
 * DEA — Normalização de identidade de jogador.
 *
 * Um token de jogador no log do DoD tem a forma:
 *   "Cap Bigode<3><[U:1:1570465679]><Allies>"
 *
 * O nickname NUNCA deve conter slot, SteamID ou equipe.
 */

export type NormalizedTeam = "allies" | "axis" | "spectator" | "unknown";

export interface NormalizedPlayer {
  nickname: string;
  slot: number | null;
  steam_id: string | null;
  team: NormalizedTeam;
  raw_token: string;
}

const PLAYER_TOKEN = /^(.*)<(\d+)><([^>]*)><([^>]*)>$/;

export function normalizeTeam(value: string | null | undefined): NormalizedTeam {
  const v = (value || "").trim().toLowerCase();
  if (v === "allies") return "allies";
  if (v === "axis") return "axis";
  if (v === "spectator" || v === "spectators") return "spectator";
  return "unknown";
}

/**
 * Normaliza um token de jogador. Retorna null quando o texto não é um token válido.
 */
export function normalizePlayerToken(token: string): NormalizedPlayer | null {
  const cleaned = token.trim();
  const match = cleaned.match(PLAYER_TOKEN);
  if (!match) return null;

  const nickname = (match[1] || "").trim();
  const slotRaw = match[2] || "";
  const steamRaw = (match[3] || "").trim();

  if (!nickname) return null;

  return {
    nickname,
    slot: slotRaw ? parseInt(slotRaw, 10) : null,
    steam_id: steamRaw && steamRaw !== "BOT" && steamRaw !== "" ? steamRaw : null,
    team: normalizeTeam(match[4]),
    raw_token: cleaned,
  };
}

/** Chave estável de identidade: SteamID quando existir, senão o nickname. */
export function playerKey(p: NormalizedPlayer): string {
  return p.steam_id ? `steam:${p.steam_id}` : `nick:${p.nickname}`;
}
