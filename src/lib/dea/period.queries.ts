/**
 * DEA — Agregação pública e somente leitura de snapshots oficiais por período.
 * Pontos são somados das classificações já fechadas de cada noite.
 */
import { supabase } from "@/integrations/supabase/client";
import { compareOfficialRanking, cumulativePoints, findAbsoluteTies, periodKd, periodScore, pointsPerNight, yearAxis, type HumiliationMatrix } from "./period.rules";
import type { MonthlyDeploymentMode } from "./monthly.deployment.server";
import { fetchHumiliations } from "./humiliations.queries";
import { resolveMapIdentity, resolvePlayerIdentity, type MapIdentitySource, type PlayerIdentitySource, type PlayerIdentityView } from "@/lib/admin/cadastros";

export type PeriodKind = "month" | "year";

export interface PeriodRef {
  key: string;
  label: string;
  sessions: number;
}

export interface PeriodPlayerRow {
  player_id: string;
  nickname: string;
  avatar_url: string | null;
  identity: PlayerIdentityView;
  ranking_points: number;
  nights: number;
  maps_played: number;
  rounds_played: number;
  victory: number;
  victory_bonus: number;
  captures: number;
  capblocks: number;
  conquests: number;
  kills: number;
  deaths: number;
  team_kills: number;
  kd: number;
  score: number;
  /** Pontuação Mês/Ano = (Pontos × 100000) + ((V + VB) × 1000) + Bandeiras + Bloqueios. */
  period_score: number;
  /** Média de Pontos por Noite = Pontos ÷ Noites. */
  points_avg: number;
}

export interface PeriodTeamRow {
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
}

export interface PeriodMapRow {
  map_id: string;
  name: string;
  technical_name: string | null;
  code: string;
  image_url: string | null;
  map_session_ids: string[];
  sessions: number;
  rounds: number;
  allies_wins: number;
  axis_wins: number;
  draws: number;
}

export interface PeriodTrendPoint {
  key: string;
  label: string;
  sessions: number;
  rounds: number;
  kills: number;
  captures: number;
}

/**
 * Origem do resultado do período (Etapa 2.1 — correção da auditoria):
 * - official: snapshot mensal publicado, com identificação e versão.
 * - provisional: cálculo dinâmico, com motivo explícito. Ano é sempre
 *   provisório ("dynamic-year"): não existe snapshot anual.
 */
export type PeriodSource =
  | { type: "official"; version: number }
  | { type: "provisional"; reason: "legacy" | "open" | "reopened" | "dynamic-year" };

export interface PeriodData {
  source: PeriodSource;
  /** IDs dos jogadores em empate absoluto, identificados no servidor. */
  absoluteTiePlayerIds: string[];
  kind: PeriodKind;
  period: PeriodRef;
  players: PeriodPlayerRow[];
  teams: PeriodTeamRow[];
  maps: PeriodMapRow[];
  trend: PeriodTrendPoint[];
  /** Evolução acumulada dos PONTOS oficiais (não Pontuação). */
  pointsSeries: Array<{ label: string } & Record<string, number | string>>;
  seriesPlayers: string[];
  humiliations: HumiliationMatrix;
  conquerors: { nickname: string; qty: number }[];
  totals: {
    nights: number;
    maps: number;
    rounds: number;
    players: number;
    kills: number;
    team_kills: number;
    captures: number;
    capblocks: number;
    conquests: number;
  };
}

const MONTH_NAMES = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];
const PAGE = 1000;
const CHUNK = 100;

function periodKey(date: string, kind: PeriodKind) {
  return kind === "month" ? date.slice(0, 7) : date.slice(0, 4);
}

function periodLabel(key: string, kind: PeriodKind) {
  if (kind === "year") return key;
  const [year, month] = key.split("-").map(Number);
  return `${MONTH_NAMES[(month ?? 1) - 1] ?? key} de ${year}`;
}

function chunks<T>(values: T[], size = CHUNK) {
  const result: T[][] = [];
  for (let index = 0; index < values.length; index += size) result.push(values.slice(index, index + size));
  return result;
}

async function selectIn<T>(client: any, table: string, columns: string, column: string, values: string[]): Promise<T[]> {
  if (values.length === 0) return [];
  const rows: T[] = [];
  for (const part of chunks([...new Set(values)])) {
    let from = 0;
    for (;;) {
      const { data, error } = await client.from(table as any).select(columns).in(column, part).order("id").range(from, from + PAGE - 1);
      if (error) throw new Error(error.message);
      const page = (data ?? []) as T[];
      rows.push(...page);
      if (page.length < PAGE) break;
      from += PAGE;
    }
  }
  return rows;
}

export async function fetchPeriodRefs(kind: PeriodKind, client: any = supabase): Promise<PeriodRef[]> {
  const [{ data: sessions, error }, { data: snapshots, error: snapshotError }] = await Promise.all([
    client.from("game_sessions").select("id, game_date").order("game_date", { ascending: false }),
    client.from("game_session_player_stats").select("game_session_id").eq("team", "total"),
  ]);
  if (error) throw new Error(error.message);
  if (snapshotError) throw new Error(snapshotError.message);

  const consolidated = new Set((snapshots ?? []).map((row: { game_session_id: string }) => row.game_session_id));
  const counts = new Map<string, number>();
  for (const session of (sessions ?? []) as SessionRow[]) {
    if (!consolidated.has(session.id)) continue;
    const key = periodKey(session.game_date, kind);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return Array.from(counts, ([key, count]) => ({ key, label: periodLabel(key, kind), sessions: count }))
    .sort((a, b) => b.key.localeCompare(a.key));
}

type SessionRow = { id: string; game_date: string };
type PlayerSnapshot = {
  game_session_id: string; player_id: string; team: "allies" | "axis" | "total"; ranking_points: number | null; maps_played: number; rounds_played: number;
  victory: number; victory_bonus: number; captures: number; capblocks: number; conquests: number; kills: number;
  deaths: number; team_kills: number; score: number; players: PlayerIdentitySource | null;
};
type TeamSnapshot = Omit<PeriodTeamRow, "team"> & { game_session_id: string; team: "allies" | "axis" };
type MapSession = { id: string; map_id: string; game_session_id: string; maps: MapIdentitySource | null };
type MapTeamSnapshot = { map_session_id: string; team: "allies" | "axis"; rounds: number; rounds_won: number; rounds_draw: number };

export async function fetchPeriodData(
  kind: PeriodKind,
  key: string,
  client: any = supabase,
  mode: MonthlyDeploymentMode = "v6-required",
): Promise<PeriodData | null> {
  if (kind === "month") {
    const { readMonthlySnapshot } = await import("./monthly.queries");
    const read = await readMonthlySnapshot(client, key, mode);
    if ("data" in read) return { ...read.data, source: { type: "official", version: read.source.version } };
    // Provisório: o motivo (legacy/open/reopened) vem do controle mensal real,
    // nunca de erros de leitura nem da posição do mês no calendário.
    const dynamic = await fetchDynamicPeriodData(kind, key, client);
    return dynamic ? { ...dynamic, source: read.source } : null;
  }
  const dynamic = await fetchDynamicPeriodData(kind, key, client);
  return dynamic ? { ...dynamic, source: { type: "provisional", reason: "dynamic-year" } } : null;
}

export async function fetchDynamicPeriodData(kind: PeriodKind, key: string, client: any = supabase, monthlyFacts?: (ids: string[], names: Map<string, string>) => Promise<HumiliationMatrix>): Promise<Omit<PeriodData, "source"> | null> {
  const start = kind === "month" ? `${key}-01` : `${key}-01-01`;
  const [year, month = 1] = key.split("-").map(Number);
  if (!year) return null;
  const end = kind === "month"
    ? new Date(Date.UTC(year, month, 1)).toISOString().slice(0, 10)
    : `${year + 1}-01-01`;
  const { data: sessionData, error: sessionError } = await client
    .from("game_sessions").select("id, game_date").gte("game_date", start).lt("game_date", end).order("game_date").order("id");
  if (sessionError) throw new Error(sessionError.message);
  const candidateSessions = (sessionData ?? []) as SessionRow[];
  if (candidateSessions.length === 0) return null;

  const candidateIds = candidateSessions.map((session) => session.id);
  const playerRows = await selectIn<PlayerSnapshot>(
    client,    "game_session_player_stats",
    "game_session_id, player_id, team, ranking_points, maps_played, rounds_played, victory, victory_bonus, captures, capblocks, conquests, kills, deaths, team_kills, score, players(nickname, display_name, avatar_url, dea_name, dea_start_year, player_avatars(image_url))",
    "game_session_id",
    candidateIds,
  );
  const totalPlayerRows = playerRows.filter((row) => row.team === "total");
  const consolidatedIds = new Set(totalPlayerRows.map((row) => row.game_session_id));
  const sessions = candidateSessions.filter((session) => consolidatedIds.has(session.id));
  const sessionIds = sessions.map((session) => session.id);
  if (sessionIds.length === 0) return null;

  const [teamRows, mapSessions] = await Promise.all([
    selectIn<TeamSnapshot>(client, "game_session_team_stats", "game_session_id, team, rounds, rounds_won, rounds_lost, rounds_draw, kills, deaths, team_kills, captures, capblocks, conquests", "game_session_id", sessionIds),
    selectIn<MapSession>(client, "map_sessions", "id, map_id, game_session_id, maps(name, code, dea_name, current_image_url, dod_image_url, historical_image_url, map_images(image_url, is_primary, is_active))", "game_session_id", sessionIds),
  ]);
  const mapTeamRows = await selectIn<MapTeamSnapshot>(client, "map_session_team_stats", "map_session_id, team, rounds, rounds_won, rounds_draw", "map_session_id", mapSessions.map((map) => map.id));

  const playerMap = new Map<string, PeriodPlayerRow>();
  for (const row of totalPlayerRows) {
    if (!sessionIds.includes(row.game_session_id)) continue;
    const identity = resolvePlayerIdentity(row.players);
    const current = playerMap.get(row.player_id) ?? {
      player_id: row.player_id,
      nickname: identity.name,
      avatar_url: identity.avatarUrl,
      identity,
      ranking_points: 0, nights: 0, maps_played: 0, rounds_played: 0, victory: 0, victory_bonus: 0,
      captures: 0, capblocks: 0, conquests: 0, kills: 0, deaths: 0, team_kills: 0, kd: 0, score: 0, period_score: 0, points_avg: 0,
    };
    current.ranking_points += row.ranking_points ?? 0;
    current.nights += 1;
    current.maps_played += row.maps_played;
    current.rounds_played += row.rounds_played;
    current.victory += row.victory;
    current.victory_bonus += row.victory_bonus;
    current.captures += row.captures;
    current.capblocks += row.capblocks;
    current.conquests += row.conquests;
    current.kills += row.kills;
    current.deaths += row.deaths;
    current.team_kills += row.team_kills;
    current.score += row.score;
    playerMap.set(row.player_id, current);
  }
  const players = Array.from(playerMap.values()).map((player) => ({
    ...player,
    kd: periodKd(player.kills, player.deaths),
    period_score: periodScore(player),
    points_avg: pointsPerNight(player.ranking_points, player.nights),
  })).sort(compareOfficialRanking);

  const emptyTeam = (team: "allies" | "axis"): PeriodTeamRow => ({ team, rounds: 0, rounds_won: 0, rounds_lost: 0, rounds_draw: 0, kills: 0, deaths: 0, team_kills: 0, captures: 0, capblocks: 0, conquests: 0 });
  const teamMap = new Map<"allies" | "axis", PeriodTeamRow>([["allies", emptyTeam("allies")], ["axis", emptyTeam("axis")]]);
  for (const row of teamRows) {
    const current = teamMap.get(row.team);
    if (!current) continue;
    for (const field of ["rounds", "rounds_won", "rounds_lost", "rounds_draw", "kills", "deaths", "team_kills", "captures", "capblocks", "conquests"] as const) current[field] += row[field];
  }

  const mapTeams = new Map<string, MapTeamSnapshot[]>();
  for (const row of mapTeamRows) mapTeams.set(row.map_session_id, [...(mapTeams.get(row.map_session_id) ?? []), row]);
  const mapMap = new Map<string, PeriodMapRow>();
  for (const mapSession of mapSessions) {
    const mi = resolveMapIdentity(mapSession.maps);
    const current = mapMap.get(mapSession.map_id) ?? {
      map_id: mapSession.map_id, name: mi.name, technical_name: mi.secondary, code: mi.code,
      image_url: mi.imageUrl, map_session_ids: [],
      sessions: 0, rounds: 0, allies_wins: 0, axis_wins: 0, draws: 0,
    };
    const rows = mapTeams.get(mapSession.id) ?? [];
    const allies = rows.find((row) => row.team === "allies");
    const axis = rows.find((row) => row.team === "axis");
    current.sessions += 1;
    current.map_session_ids.push(mapSession.id);
    current.rounds += Math.max(allies?.rounds ?? 0, axis?.rounds ?? 0);
    current.allies_wins += allies?.rounds_won ?? 0;
    current.axis_wins += axis?.rounds_won ?? 0;
    current.draws += Math.max(allies?.rounds_draw ?? 0, axis?.rounds_draw ?? 0);
    mapMap.set(mapSession.map_id, current);
  }
  const maps = Array.from(mapMap.values()).sort((a, b) => b.sessions - a.sessions || b.rounds - a.rounds || a.name.localeCompare(b.name));

  const sessionById = new Map(sessions.map((session) => [session.id, session]));
  const trendMap = new Map<string, PeriodTrendPoint>();
  for (const row of totalPlayerRows) {
    const session = sessionById.get(row.game_session_id);
    if (!session) continue;
    const trendKey = kind === "month" ? session.game_date : session.game_date.slice(0, 7);
    const monthLabel = MONTH_NAMES[Number(trendKey.slice(5, 7)) - 1] ?? trendKey;
    const label = kind === "month" ? session.game_date.slice(8, 10) : monthLabel.slice(0, 3).toUpperCase();
    const point = trendMap.get(trendKey) ?? { key: trendKey, label, sessions: 0, rounds: 0, kills: 0, captures: 0 };
    point.kills += row.kills;
    point.captures += row.captures;
    trendMap.set(trendKey, point);
  }
  for (const session of sessions) {
    const trendKey = kind === "month" ? session.game_date : session.game_date.slice(0, 7);
    const point = trendMap.get(trendKey);
    if (point) point.sessions += 1;
  }
  for (const row of teamRows.filter((team) => team.team === "allies")) {
    const session = sessionById.get(row.game_session_id);
    if (!session) continue;
    const point = trendMap.get(kind === "month" ? session.game_date : session.game_date.slice(0, 7));
    if (point) point.rounds += row.rounds;
  }

  // Evolução acumulada de PONTOS oficiais: mês → noites do mês; ano → JAN..DEZ.
  const nameById = new Map(players.map((p) => [p.player_id, p.nickname]));
  const axis = kind === "month"
    ? sessions.map((s) => ({ key: s.game_date, label: `${s.game_date.slice(8, 10)}/${s.game_date.slice(5, 7)}` }))
    : yearAxis(key);
  const seriesPlayers = players.map((p) => p.nickname);
  const pointsSeries = cumulativePoints(
    Array.from(new Map(axis.map((a) => [a.key, a])).values()),
    totalPlayerRows
      .filter((row) => sessionById.has(row.game_session_id))
      .map((row) => {
        const date = sessionById.get(row.game_session_id)?.game_date ?? "";
        return { key: kind === "month" ? date : date.slice(0, 7), player: nameById.get(row.player_id) ?? "", points: row.ranking_points ?? 0 };
      }),
    seriesPlayers,
  );

  const humiliations = monthlyFacts
    ? await monthlyFacts(sessionIds, nameById)
    : await fetchHumiliations((await selectIn<{ id: string }>(client, "rounds", "id", "map_session_id", mapSessions.map((m) => m.id))).map((r) => r.id), nameById);
  const conquerors = players
    .filter((p) => p.conquests > 0)
    .map((p) => ({ nickname: p.nickname, qty: p.conquests }))
    .sort((a, b) => b.qty - a.qty || a.nickname.localeCompare(b.nickname));

  const teams = Array.from(teamMap.values());
  return {
    pointsSeries,
    seriesPlayers,
    humiliations,
    conquerors,
    // Empates absolutos identificados aqui, no mesmo runtime que ordena.
    absoluteTiePlayerIds: [...findAbsoluteTies(players)],
    kind,
    period: { key, label: periodLabel(key, kind), sessions: sessions.length },
    players,
    teams,
    maps,
    trend: Array.from(trendMap.values()).sort((a, b) => a.key.localeCompare(b.key)),
    totals: {
      nights: sessions.length,
      maps: mapSessions.length,
      rounds: teams.find((team) => team.team === "allies")?.rounds ?? 0,
      players: players.length,
      kills: players.reduce((sum, player) => sum + player.kills, 0),
      team_kills: players.reduce((sum, player) => sum + player.team_kills, 0),
      captures: players.reduce((sum, player) => sum + player.captures, 0),
      capblocks: players.reduce((sum, player) => sum + player.capblocks, 0),
      conquests: players.reduce((sum, player) => sum + player.conquests, 0),
    },
  };
}