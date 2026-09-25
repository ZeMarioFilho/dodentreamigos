/**
 * DEA — Leitura pública (somente SELECT) dos dados consolidados de UMA noite.
 *
 * Nenhuma regra estatística é recalculada aqui: todos os números exibidos vêm
 * dos snapshots oficiais (game_session_* / map_session_* / round_player_stats).
 * A única derivação é a matriz de humilhações, que não existe nos snapshots e
 * é montada por leitura direta dos eventos Kill corpo a corpo da sessão.
 */

import { supabase } from "@/integrations/supabase/client";
import { resolveMapIdentity, resolvePlayerIdentity, type PlayerIdentityView } from "@/lib/admin/cadastros";

export const MELEE_WEAPONS = ["punch", "spade", "shovel", "amerknife", "knife", "gerknife"] as const;

export interface DaySessionRef {
  id: string;
  game_date: string;
  started_at: string | null;
  ended_at: string | null;
  has_snapshot: boolean;
}

export interface DayPlayerRow {
  player_id: string;
  /** Nome de apresentação (DEA ou nickname técnico). */
  nickname: string;
  avatar_url: string | null;
  identity: PlayerIdentityView;
  ranking_position: number | null;
  ranking_points: number | null;
  score: number;
  victory: number;
  victory_bonus: number;
  captures: number;
  capblocks: number;
  conquests: number;
  kills: number;
  deaths: number;
  team_kills: number;
  kd: number;
  maps_played: number;
  rounds_played: number;
}

export interface DayTeamRow {
  team: "allies" | "axis";
  rounds: number;
  rounds_won: number;
  rounds_lost: number;
  rounds_draw: number;
  kills: number;
  deaths: number;
  team_kills: number;
  captures: number;
  capblocks: number;
  conquests: number;
  tick_score: number;
}

export interface DayMapRow {
  map_session_id: string;
  sequence_number: number;
  name: string;
  technical_name: string | null;
  code: string;
  image_url: string | null;
  rounds: number;
  allies_wins: number;
  axis_wins: number;
  draws: number;
}

export interface ConquestPoint {
  round: number;
  [player: string]: number;
}

export interface DayData {
  session: DaySessionRef;
  players: DayPlayerRow[];
  teams: DayTeamRow[];
  maps: DayMapRow[];
  totals: {
    maps: number;
    rounds: number;
    kills: number;
    deaths: number;
    team_kills: number;
    captures: number;
    capblocks: number;
    conquests: number;
  };
  conquestSeries: ConquestPoint[];
  conquestPlayers: string[];
  /** Evolução acumulada de rounds vencidos por jogador (snapshot round_player_stats.victory). */
  winSeries: ConquestPoint[];
  winPlayers: string[];
  conquerors: { nickname: string; qty: number }[];
  humiliations: {
    attackers: string[];
    victims: string[];
    matrix: Record<string, Record<string, number>>;
    totalsByAttacker: Record<string, number>;
    totalsByVictim: Record<string, number>;
    total: number;
  };
}

function chunk<T>(v: T[], size = 100): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < v.length; i += size) out.push(v.slice(i, i + size));
  return out;
}

export async function fetchDaySessions(): Promise<DaySessionRef[]> {
  const [{ data: sessions, error }, { data: snaps }] = await Promise.all([
    supabase
      .from("game_sessions")
      .select("id, game_date, started_at, ended_at")
      .order("game_date", { ascending: false }),
    supabase.from("game_session_player_stats").select("game_session_id").eq("team", "total"),
  ]);
  if (error) throw new Error(error.message);
  const withSnapshot = new Set((snaps ?? []).map((s: { game_session_id: string }) => s.game_session_id));
  return (sessions ?? []).map((s: any) => ({
    id: s.id,
    game_date: s.game_date,
    started_at: s.started_at ?? null,
    ended_at: s.ended_at ?? null,
    has_snapshot: withSnapshot.has(s.id),
  }));
}

export async function fetchDayData(session: DaySessionRef): Promise<DayData> {
  const id = session.id;

  const [playersRes, teamsRes, mapSessionsRes, mapTeamsRes, roundPlayerRes] = await Promise.all([
    supabase
      .from("game_session_player_stats")
      .select("*, players(nickname, display_name, avatar_url, dea_name, dea_start_year, player_avatars(image_url))")
      .eq("game_session_id", id)
      .eq("team", "total"),
    supabase.from("game_session_team_stats").select("*").eq("game_session_id", id),
    supabase
      .from("map_sessions")
      .select("id, sequence_number, map_id, maps(name, code, dea_name, current_image_url, dod_image_url, historical_image_url, map_images(image_url, is_primary, is_active))")
      .eq("game_session_id", id)
      .order("sequence_number", { ascending: true }),
    supabase.from("map_session_team_stats").select("*").eq("game_session_id", id),
    supabase
      .from("round_player_stats")
      .select("round_id, player_id, conquests, victory")
      .eq("game_session_id", id),
  ]);

  for (const r of [playersRes, teamsRes, mapSessionsRes, mapTeamsRes, roundPlayerRes]) {
    if (r.error) throw new Error(r.error.message);
  }

  const players: DayPlayerRow[] = ((playersRes.data ?? []) as any[])
    .map((p) => {
      const identity = resolvePlayerIdentity(p.players);
      return {
      player_id: p.player_id,
      nickname: identity.name,
      avatar_url: identity.avatarUrl,
      identity,
      ranking_position: p.ranking_position ?? null,
      ranking_points: p.ranking_points ?? null,
      score: p.score,
      victory: p.victory,
      victory_bonus: p.victory_bonus,
      captures: p.captures,
      capblocks: p.capblocks,
      conquests: p.conquests,
      kills: p.kills,
      deaths: p.deaths,
      team_kills: p.team_kills,
      kd: Number(p.kd),
      maps_played: p.maps_played,
      rounds_played: p.rounds_played,
    };
    })
    .sort((a, b) => (a.ranking_position ?? 999) - (b.ranking_position ?? 999) || b.score - a.score);

  const teams: DayTeamRow[] = ((teamsRes.data ?? []) as any[]).map((t) => ({ ...t })) as DayTeamRow[];

  const mapTeamByMapSession = new Map<string, any[]>();
  for (const row of (mapTeamsRes.data ?? []) as any[]) {
    const list = mapTeamByMapSession.get(row.map_session_id) ?? [];
    list.push(row);
    mapTeamByMapSession.set(row.map_session_id, list);
  }

  const mapSessions = (mapSessionsRes.data ?? []) as any[];
  const maps: DayMapRow[] = mapSessions.map((ms) => {
    const rows = mapTeamByMapSession.get(ms.id) ?? [];
    const allies = rows.find((r) => r.team === "allies");
    const axis = rows.find((r) => r.team === "axis");
    const rounds = Math.max(allies?.rounds ?? 0, axis?.rounds ?? 0);
    const mi = resolveMapIdentity(ms.maps);
    return {
      map_session_id: ms.id,
      sequence_number: ms.sequence_number,
      name: mi.name,
      technical_name: mi.secondary,
      code: mi.code,
      image_url: mi.imageUrl,
      rounds,
      allies_wins: allies?.rounds_won ?? 0,
      axis_wins: axis?.rounds_won ?? 0,
      draws: Math.max(allies?.rounds_draw ?? 0, axis?.rounds_draw ?? 0),
    };
  });

  const roundPlayer = (roundPlayerRes.data ?? []) as {
    round_id: string;
    player_id: string;
    conquests: number;
    victory: number;
  }[];
  const roundIds = Array.from(new Set(roundPlayer.map((r) => r.round_id)));

  // Ordem cronológica dos rounds da noite (mapa -> round).
  const roundsRes = await supabase
    .from("rounds")
    .select("id, round_number, map_session_id")
    .in("map_session_id", mapSessions.map((m) => m.id));
  if (roundsRes.error) throw new Error(roundsRes.error.message);
  const seqByMapSession = new Map(mapSessions.map((m) => [m.id, m.sequence_number as number]));
  const orderedRounds = ((roundsRes.data ?? []) as any[]).sort(
    (a, b) =>
      (seqByMapSession.get(a.map_session_id) ?? 0) - (seqByMapSession.get(b.map_session_id) ?? 0) ||
      a.round_number - b.round_number,
  );
  const roundIndex = new Map<string, number>();
  orderedRounds.forEach((r, i) => roundIndex.set(r.id, i + 1));

  const nickById = new Map(players.map((p) => [p.player_id, p.nickname]));

  // Evolução acumulada das conquistas (snapshot de round, sem recálculo de regra).
  const conquestPlayers = players.filter((p) => p.conquests > 0).map((p) => p.nickname);
  const running: Record<string, number> = Object.fromEntries(conquestPlayers.map((n) => [n, 0]));
  const byRound = new Map<number, { nickname: string; conquests: number }[]>();
  for (const rp of roundPlayer) {
    if (rp.conquests <= 0) continue;
    const idx = roundIndex.get(rp.round_id);
    const nickname = nickById.get(rp.player_id);
    if (!idx || !nickname) continue;
    const list = byRound.get(idx) ?? [];
    list.push({ nickname, conquests: rp.conquests });
    byRound.set(idx, list);
  }
  const conquestSeries: ConquestPoint[] = [];
  for (let i = 1; i <= orderedRounds.length; i++) {
    for (const c of byRound.get(i) ?? []) running[c.nickname] = (running[c.nickname] ?? 0) + c.conquests;
    conquestSeries.push({ round: i, ...running } as ConquestPoint);
  }

  // Evolução acumulada dos rounds vencidos (snapshot round_player_stats.victory).
  const winTotals = new Map<string, number>();
  for (const rp of roundPlayer) {
    if ((rp.victory ?? 0) <= 0) continue;
    const nickname = nickById.get(rp.player_id);
    if (!nickname) continue;
    winTotals.set(nickname, (winTotals.get(nickname) ?? 0) + rp.victory);
  }
  const winPlayers = Array.from(winTotals.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([n]) => n);
  const runningWins: Record<string, number> = Object.fromEntries(winPlayers.map((n) => [n, 0]));
  const winsByRound = new Map<number, { nickname: string; victory: number }[]>();
  for (const rp of roundPlayer) {
    if ((rp.victory ?? 0) <= 0) continue;
    const idx = roundIndex.get(rp.round_id);
    const nickname = nickById.get(rp.player_id);
    if (!idx || !nickname) continue;
    const list = winsByRound.get(idx) ?? [];
    list.push({ nickname, victory: rp.victory });
    winsByRound.set(idx, list);
  }
  const winSeries: ConquestPoint[] = [];
  for (let i = 1; i <= orderedRounds.length; i++) {
    for (const w of winsByRound.get(i) ?? [])
      runningWins[w.nickname] = (runningWins[w.nickname] ?? 0) + w.victory;
    winSeries.push({ round: i, ...runningWins } as ConquestPoint);
  }

  const conquerors = players
    .filter((p) => p.conquests > 0)
    .map((p) => ({ nickname: p.nickname, qty: p.conquests }))
    .sort((a, b) => b.qty - a.qty);

  // Humilhações: leitura direta dos eventos Kill corpo a corpo desta noite.
  const meleeRows: { player_id: string | null; target_player_id: string | null }[] = [];
  for (const part of chunk(roundIds)) {
    const { data, error } = await supabase
      .from("round_events")
      .select("player_id, target_player_id")
      .eq("event_type", "Kill")
      .in("round_id", part)
      .in("metadata->>weapon", MELEE_WEAPONS as unknown as string[]);
    if (error) throw new Error(error.message);
    meleeRows.push(...((data ?? []) as any[]));
  }

  const matrix: Record<string, Record<string, number>> = {};
  const totalsByAttacker: Record<string, number> = {};
  const totalsByVictim: Record<string, number> = {};
  let total = 0;
  for (const row of meleeRows) {
    const a = row.player_id ? nickById.get(row.player_id) : undefined;
    const v = row.target_player_id ? nickById.get(row.target_player_id) : undefined;
    if (!a || !v || a === v) continue;
    matrix[a] ??= {};
    matrix[a][v] = (matrix[a][v] ?? 0) + 1;
    totalsByAttacker[a] = (totalsByAttacker[a] ?? 0) + 1;
    totalsByVictim[v] = (totalsByVictim[v] ?? 0) + 1;
    total += 1;
  }

  const totals = {
    maps: maps.length,
    rounds: orderedRounds.length,
    kills: teams.reduce((s, t) => s + t.kills, 0),
    deaths: teams.reduce((s, t) => s + t.deaths, 0),
    team_kills: teams.reduce((s, t) => s + t.team_kills, 0),
    captures: teams.reduce((s, t) => s + t.captures, 0),
    capblocks: teams.reduce((s, t) => s + t.capblocks, 0),
    conquests: teams.reduce((s, t) => s + t.conquests, 0),
  };

  return {
    session,
    players,
    teams,
    maps,
    totals,
    conquestSeries,
    conquestPlayers,
    winSeries,
    winPlayers,
    conquerors,
    humiliations: {
      attackers: Object.keys(totalsByAttacker).sort((a, b) => totalsByAttacker[b]! - totalsByAttacker[a]!),
      victims: Object.keys(totalsByVictim).sort((a, b) => totalsByVictim[b]! - totalsByVictim[a]!),
      matrix,
      totalsByAttacker,
      totalsByVictim,
      total,
    },
  };
}
