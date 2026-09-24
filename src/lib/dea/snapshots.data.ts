/**
 * DEA — Camada de dados dos SNAPSHOTS ESTATÍSTICOS.
 *
 * Responsável apenas por LER os dados reconstruídos e por PERSISTIR os
 * snapshots derivados. Nenhuma regra estatística vive aqui.
 *
 * O cliente Supabase é recebido por parâmetro (nunca importado neste
 * arquivo): a escrita só acontece pelo fluxo administrativo server-side,
 * com o cliente de service role, já que as tabelas de snapshot não aceitam
 * escrita por usuários do site.
 *
 * Dados brutos (source_files, round_events, unrecognized_events) nunca são
 * alterados por esta camada.
 */

import type {
  StatsConquerorRow,
  StatsEventRow,
  StatsGameSessionRow,
  StatsMapSessionRow,
  StatsPlayerRow,
} from "./stats";
import type { SnapParticipationRow, SnapRoundRow, SnapshotInput, SnapshotResult } from "./snapshots";

type Client = any;

const PAGE = 1000;
const CHUNK = 100;
const INSERT_CHUNK = 500;

function chunk<T>(values: T[], size = CHUNK): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < values.length; i += size) out.push(values.slice(i, i + size));
  return out;
}

async function selectIn<T>(
  supabase: Client,
  table: string,
  columns: string,
  column: string,
  values: string[],
): Promise<T[]> {
  if (values.length === 0) return [];
  const rows: T[] = [];
  for (const part of chunk(values)) {
    let from = 0;
    for (;;) {
      const { data, error } = await supabase
        .from(table)
        .select(columns)
        .in(column, part)
        .order("id", { ascending: true })
        .range(from, from + PAGE - 1);
      if (error) throw new Error(`Falha ao ler ${table}: ${error.message}`);
      const page = (data ?? []) as T[];
      rows.push(...page);
      if (page.length < PAGE) break;
      from += PAGE;
    }
  }
  return rows;
}

export interface LoadedSnapshotScope {
  input: SnapshotInput;
  counts: {
    gameSessions: number;
    mapSessions: number;
    rounds: number;
    participations: number;
    events: number;
    conquerors: number;
    players: number;
  };
}

/** Carrega tudo o que o motor de snapshot precisa para uma ou mais day sessions. */
export async function loadSnapshotInput(
  supabase: Client,
  gameSessionIds: string[],
): Promise<LoadedSnapshotScope> {
  const gameSessions = await selectIn<StatsGameSessionRow>(
    supabase,
    "game_sessions",
    "id, game_date",
    "id",
    gameSessionIds,
  );

  const mapSessions = await selectIn<StatsMapSessionRow>(
    supabase,
    "map_sessions",
    "id, game_session_id, map_id",
    "game_session_id",
    gameSessions.map((s) => s.id),
  );

  const rounds = await selectIn<SnapRoundRow>(
    supabase,
    "rounds",
    "id, map_session_id, round_number, winner_team, allies_tickpoints, axis_tickpoints",
    "map_session_id",
    mapSessions.map((m) => m.id),
  );

  const roundIds = rounds.map((r) => r.id);

  const participations = await selectIn<SnapParticipationRow>(
    supabase,
    "round_player_participation",
    "round_id, player_id, team, team_at_end, team_at_win, participated, victory, victory_bonus",
    "round_id",
    roundIds,
  );

  const events = await selectIn<StatsEventRow>(
    supabase,
    "round_events",
    "id, round_id, event_type, player_id, target_player_id, team, metadata",
    "round_id",
    roundIds,
  );

  const conquerors = await selectIn<StatsConquerorRow>(
    supabase,
    "map_round_conquerors",
    "round_id, player_id",
    "round_id",
    roundIds,
  );

  const { data: playersData, error: playersErr } = await supabase
    .from("players")
    .select("id, nickname, steam_id");
  if (playersErr) throw new Error(`Falha ao ler players: ${playersErr.message}`);
  const players = (playersData ?? []) as StatsPlayerRow[];

  return {
    input: { gameSessions, mapSessions, rounds, participations, events, conquerors, players },
    counts: {
      gameSessions: gameSessions.length,
      mapSessions: mapSessions.length,
      rounds: rounds.length,
      participations: participations.length,
      events: events.length,
      conquerors: conquerors.length,
      players: players.length,
    },
  };
}

/** Resolve game_sessions por data (YYYY-MM-DD). */
export async function findGameSessionIdsByDate(supabase: Client, gameDate: string): Promise<string[]> {
  const { data, error } = await supabase.from("game_sessions").select("id").eq("game_date", gameDate);
  if (error) throw new Error(`Falha ao localizar a sessão: ${error.message}`);
  return (data ?? []).map((r: { id: string }) => r.id);
}

const SNAPSHOT_TABLES = [
  "round_player_stats",
  "round_team_stats",
  "map_session_player_stats",
  "map_session_team_stats",
  "game_session_player_stats",
  "game_session_team_stats",
] as const;

/** Apaga os snapshots das day sessions informadas (escopo completo). */
export async function deleteSnapshots(supabase: Client, gameSessionIds: string[]): Promise<void> {
  if (gameSessionIds.length === 0) return;
  for (const table of SNAPSHOT_TABLES) {
    for (const part of chunk(gameSessionIds)) {
      const { error } = await supabase.from(table).delete().in("game_session_id", part);
      if (error) throw new Error(`Falha ao limpar ${table}: ${error.message}`);
    }
  }
}

async function insertRows(supabase: Client, table: string, rows: unknown[], calculatedAt: string) {
  for (const part of chunk(rows, INSERT_CHUNK)) {
    const payload = part.map((r) => ({ ...(r as object), calculated_at: calculatedAt }));
    const { error } = await supabase.from(table).insert(payload);
    if (error) throw new Error(`Falha ao gravar ${table}: ${error.message}`);
  }
}

export interface PersistedCounts {
  round_player_stats: number;
  round_team_stats: number;
  map_session_player_stats: number;
  map_session_team_stats: number;
  game_session_player_stats: number;
  game_session_team_stats: number;
}

/**
 * Persiste os snapshots de forma idempotente: apaga o escopo e regrava.
 * Executar duas vezes com os mesmos dados produz exatamente o mesmo estado.
 */
export async function persistSnapshots(
  supabase: Client,
  gameSessionIds: string[],
  result: SnapshotResult,
  calculatedAt = new Date().toISOString(),
): Promise<PersistedCounts> {
  await deleteSnapshots(supabase, gameSessionIds);

  await insertRows(supabase, "round_player_stats", result.roundPlayer, calculatedAt);
  await insertRows(supabase, "round_team_stats", result.roundTeam, calculatedAt);
  await insertRows(supabase, "map_session_player_stats", result.mapPlayer, calculatedAt);
  await insertRows(supabase, "map_session_team_stats", result.mapTeam, calculatedAt);
  await insertRows(supabase, "game_session_player_stats", result.gamePlayer, calculatedAt);
  await insertRows(supabase, "game_session_team_stats", result.gameTeam, calculatedAt);

  return {
    round_player_stats: result.roundPlayer.length,
    round_team_stats: result.roundTeam.length,
    map_session_player_stats: result.mapPlayer.length,
    map_session_team_stats: result.mapTeam.length,
    game_session_player_stats: result.gamePlayer.length,
    game_session_team_stats: result.gameTeam.length,
  };
}
