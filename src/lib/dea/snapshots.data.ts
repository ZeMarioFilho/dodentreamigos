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
import type { SnapParticipationRow, SnapRoundRow, SnapshotDiagnostic, SnapshotInput, SnapshotResult } from "./snapshots";
import { snapshotDisplayStatus, snapshotMapCount, type SnapshotDisplayStatus } from "./snapshots.status";

type Client = any;

/** Tabela de diagnósticos ainda não instalada no banco. */
const isMissingDiagnosticsTable = (error: any) => ["42P01", "PGRST205"].includes(error?.code);

export async function readSnapshotDiagnostics(supabase: Client, sessionId: string) {
  const { data, error } = await supabase.from("daily_snapshot_diagnostics").select("diagnostics, source_revision, stats_version, calculated_at").eq("game_session_id", sessionId).maybeSingle();
  if (error) {
    if (isMissingDiagnosticsTable(error)) return { available: false, record: null };
    throw new Error(`Falha ao ler diagnósticos: ${error.message}`);
  }
  return { available: true, record: data ?? null };
}

export interface SnapshotSessionRow {
  id: string;
  game_date: string;
  status: string | null;
  map_count: number | null;
  snapshot_players: number;
  snapshot_calculated_at: string | null;
  stats_version: string | null;
  diagnostics: SnapshotDiagnostic[];
  consolidation_status: SnapshotDisplayStatus;
  diagnostics_available: boolean;
  map_labels: Record<string, string>;
}

/**
 * Lista todas as noites com o estado dos snapshots em DUAS leituras paralelas,
 * qualquer que seja o número de noites. Nunca consultar noite a noite aqui:
 * com centenas de noites, cada ida ao banco a mais por noite trava a tela.
 */
export async function loadSnapshotSessions(supabase: Client): Promise<SnapshotSessionRow[]> {
  const [sessions, diagnosticRows] = await Promise.all([
    supabase
      .from("game_sessions")
      .select(
        "id, game_date, status, map_count, source_revision, snapshot_source_revision, " +
          "map_sessions!map_sessions_game_session_id_fkey(id, maps!map_sessions_map_id_fkey(name)), " +
          "game_session_player_stats!game_session_player_stats_game_session_id_fkey(calculated_at, stats_version)",
      )
      .order("game_date", { ascending: false }),
    supabase.from("daily_snapshot_diagnostics").select("game_session_id, diagnostics, source_revision"),
  ]);
  if (sessions.error) throw new Error(`Falha ao listar sessões: ${sessions.error.message}`);
  const available = !isMissingDiagnosticsTable(diagnosticRows.error);
  if (available && diagnosticRows.error) throw new Error(`Falha ao ler diagnósticos: ${diagnosticRows.error.message}`);

  const recordBySession = new Map<string, any>(
    (diagnosticRows.data ?? []).map((d: any) => [d.game_session_id, d]),
  );

  return (sessions.data ?? []).map((s: any) => {
    const record = recordBySession.get(s.id) ?? null;
    const maps = s.map_sessions ?? [];
    const stats = s.game_session_player_stats ?? [];
    const diagnostics = (record?.diagnostics ?? []) as SnapshotDiagnostic[];
    const current =
      record !== null &&
      String(record.source_revision) === String(s.source_revision) &&
      String(s.source_revision) === String(s.snapshot_source_revision);
    return {
      id: s.id,
      game_date: s.game_date,
      status: s.status ?? null,
      map_count: snapshotMapCount(maps.length, s.map_count),
      snapshot_players: stats.length,
      snapshot_calculated_at: stats[0]?.calculated_at ?? null,
      stats_version: stats[0]?.stats_version ?? null,
      diagnostics: current ? diagnostics : [],
      consolidation_status: snapshotDisplayStatus({ diagnosticsAvailable: available, current, diagnostics, snapshotRows: stats.length }),
      diagnostics_available: available,
      map_labels: Object.fromEntries(maps.map((m: any) => [m.id, m.maps?.name ?? m.id])),
    };
  });
}

const PAGE = 1000;
const CHUNK = 100;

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

/** Unique-ID cursor pagination also tolerates an API cap below PAGE. */
export async function loadSnapshotPlayers(supabase: Client): Promise<StatsPlayerRow[]> {
  const rows = new Map<string, StatsPlayerRow>();
  let cursor: string | undefined;
  for (;;) {
    let query = supabase.from("players").select("id, nickname, steam_id").order("id", { ascending: true });
    if (cursor !== undefined) query = query.gt("id", cursor);
    const { data, error } = await query.range(0, PAGE - 1);
    if (error) throw new Error(`Falha ao ler players: ${error.message}`);
    const page = (data ?? []) as StatsPlayerRow[];
    if (page.length === 0) return [...rows.values()];
    let last = cursor;
    for (const row of page) {
      if (!row.id || (last !== undefined && row.id < last)) throw new Error("Paginação de players sem ordenação estável");
      rows.set(row.id, row);
      last = row.id;
    }
    if (last === undefined || last === cursor) throw new Error("Paginação de players sem avanço");
    cursor = last;
  }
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
    "round_id, player_id, team, team_at_end, team_at_win, left_at, participated, victory, victory_bonus",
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

  const players = await loadSnapshotPlayers(supabase);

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

/**
 * Noites importadas do Power BI têm só os números prontos, sem participações.
 * Recalcular a partir da origem vazia apagaria esses números.
 */
export async function assertRecalculable(supabase: Client, gameSessionIds: string[]): Promise<void> {
  for (const id of gameSessionIds) {
    const { count: source, error: sourceError } = await supabase
      .from("round_player_participation")
      .select("id, rounds!inner(map_sessions!inner(game_session_id))", { count: "exact", head: true })
      .eq("rounds.map_sessions.game_session_id", id);
    if (sourceError) throw new Error(`Falha ao verificar a origem da noite: ${sourceError.message}`);
    if (source) continue;
    const { count: stored, error: storedError } = await supabase
      .from("round_player_stats")
      .select("id", { count: "exact", head: true })
      .eq("game_session_id", id);
    if (storedError) throw new Error(`Falha ao verificar a origem da noite: ${storedError.message}`);
    if (stored) throw new Error("Esta noite foi importada com os números prontos, sem os logs. Recalcular apagaria as estatísticas; nada foi alterado.");
  }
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
  revisions: Record<string, number>,
  actorId: string,
): Promise<PersistedCounts> {
  // Never publish corrected payloads through the old, incompatible RPC.
  for (const id of gameSessionIds) {
    const diagnostics = await readSnapshotDiagnostics(supabase, id);
    if (!diagnostics.available) throw new Error("Correção da consolidação pendente de revisão e instalação no banco. Nenhum snapshot foi alterado.");
  }
  const { error } = await supabase.rpc("dea_replace_daily_snapshots", {
    p_sessions: gameSessionIds, p_payload: result, p_revisions: revisions, p_actor: actorId,
  });
  if (error) throw new Error(`Falha ao publicar snapshots atomicamente: ${error.message}`);

  return {
    round_player_stats: result.roundPlayer.length,
    round_team_stats: result.roundTeam.length,
    map_session_player_stats: result.mapPlayer.length,
    map_session_team_stats: result.mapTeam.length,
    game_session_player_stats: result.gamePlayer.length,
    game_session_team_stats: result.gameTeam.length,
  };
}
