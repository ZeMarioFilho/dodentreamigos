/**
 * DEA — Partidas (rounds) de uma sessão de mapa: composição histórica e resultado.
 * Somente leitura: usa rounds, round_player_participation (team_at_win, gravado
 * pela reconstrução) e o snapshot round_player_stats (team_at_end, victory_bonus).
 * Nada é recalculado: vencedor e Vitória Bônus vêm exclusivamente do histórico.
 */
import { supabase } from "@/integrations/supabase/client";
import { resolvePlayerIdentity, type PlayerIdentityView } from "@/lib/admin/cadastros";

export type Side = "allies" | "axis";
export type MatchOutcome =
  | { kind: "win"; team: Side; bonus: boolean }
  | { kind: "timeout" }
  | { kind: "draw" }
  | { kind: "unknown" };

export interface MatchPlayer {
  player_id: string;
  identity: PlayerIdentityView;
}
export interface MapMatch {
  round_id: string;
  number: number;
  time: string | null;
  outcome: MatchOutcome;
  allies: MatchPlayer[];
  axis: MatchPlayer[];
}

export interface RawRound {
  id: string;
  round_number: number;
  started_at: string | null;
  ended_at: string | null;
  status: string | null;
  winner_team: string | null;
}
export interface RawRoundPlayer {
  round_id: string;
  player_id: string;
  /** team_at_win da reconstrução (round_player_participation), quando houver. */
  team_at_win?: string | null;
  /** team_at_end do snapshot round_player_stats (null = sem equipe / spectator). */
  team_at_end?: string | null;
  victory_bonus?: number | null;
  identity: PlayerIdentityView;
}

const isSide = (t: unknown): t is Side => t === "allies" || t === "axis";

/** Equipe histórica do jogador no encerramento: team_at_win prevalece; spectator/unknown = sem equipe. */
export function historicTeam(p: RawRoundPlayer): Side | null {
  if (p.team_at_win != null) return isSide(p.team_at_win) ? p.team_at_win : null;
  return isSide(p.team_at_end) ? p.team_at_end : null;
}

export function formatMatchTime(iso: string | null): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: "America/Recife" });
}

/** Função pura: monta os cards na ordem física (round_number) da sessão de mapa. */
export function buildMapMatches(rounds: RawRound[], players: RawRoundPlayer[]): MapMatch[] {
  const byRound = new Map<string, RawRoundPlayer[]>();
  for (const p of players) {
    const list = byRound.get(p.round_id) ?? [];
    if (!list.some((x) => x.player_id === p.player_id)) list.push(p);
    byRound.set(p.round_id, list);
  }
  return [...rounds]
    .sort((a, b) => a.round_number - b.round_number)
    .map((r, i) => {
      const list = byRound.get(r.id) ?? [];
      const allies: MatchPlayer[] = [];
      const axis: MatchPlayer[] = [];
      for (const p of list) {
        const t = historicTeam(p);
        if (t === "allies") allies.push({ player_id: p.player_id, identity: p.identity });
        else if (t === "axis") axis.push({ player_id: p.player_id, identity: p.identity });
      }
      let outcome: MatchOutcome;
      if (isSide(r.winner_team)) {
        const team = r.winner_team;
        const bonus = list.some((p) => historicTeam(p) === team && (Number(p.victory_bonus) || 0) > 0);
        outcome = { kind: "win", team, bonus };
      } else if (r.winner_team === "draw") outcome = { kind: "draw" };
      else if (r.status === "time_limit") outcome = { kind: "timeout" };
      else outcome = { kind: "unknown" };
      return { round_id: r.id, number: i + 1, time: formatMatchTime(r.started_at ?? r.ended_at), outcome, allies, axis };
    });
}

export async function fetchMapMatches(mapSessionId: string): Promise<MapMatch[]> {
  const { data: rounds, error } = await supabase
    .from("rounds")
    .select("id, round_number, started_at, ended_at, status, winner_team")
    .eq("map_session_id", mapSessionId)
    .order("round_number");
  if (error) throw new Error(error.message);
  const ids = (rounds ?? []).map((r) => r.id);
  if (ids.length === 0) return [];
  const sel = "players(nickname, display_name, avatar_url, dea_name, dea_start_year, player_avatars(image_url))";
  const [stats, part] = await Promise.all([
    supabase.from("round_player_stats").select(`round_id, player_id, team_at_end, victory_bonus, ${sel}`).in("round_id", ids).range(0, 9999),
    supabase.from("round_player_participation").select("round_id, player_id, team_at_win").in("round_id", ids).range(0, 9999),
  ]);
  if (stats.error) throw new Error(stats.error.message);
  if (part.error) throw new Error(part.error.message);
  const win = new Map((part.data ?? []).map((p) => [`${p.round_id}:${p.player_id}`, p.team_at_win as string | null]));
  const players: RawRoundPlayer[] = (stats.data ?? []).map((s: any) => ({
    round_id: s.round_id,
    player_id: s.player_id,
    team_at_end: s.team_at_end,
    team_at_win: win.get(`${s.round_id}:${s.player_id}`) ?? null,
    victory_bonus: s.victory_bonus,
    identity: resolvePlayerIdentity(s.players),
  }));
  return buildMapMatches(rounds as RawRound[], players);
}
