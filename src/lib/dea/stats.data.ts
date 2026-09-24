/**
 * DEA — ETAPA 3D (camada de dados)
 *
 * Carrega do Supabase apenas o necessário para montar um `StatsInput` e
 * entregá-lo ao motor puro `stats.ts`. Nenhuma regra estatística vive aqui.
 *
 * SOMENTE LEITURA: nenhuma operação de escrita é executada nesta camada.
 * O cliente Supabase é recebido por parâmetro (nunca importado aqui), para
 * que o chamador decida entre cliente autenticado ou administrativo
 * server-side — o service role jamais chega ao browser.
 */
import type {
  StatsConquerorRow,
  StatsEventRow,
  StatsGameSessionRow,
  StatsInput,
  StatsMapSessionRow,
  StatsParticipationRow,
  StatsPlayerRow,
  StatsRoundRow,
} from "./stats";

type Client = any;

const PAGE = 1000;
const CHUNK = 100;

function chunk<T>(values: T[], size = CHUNK): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < values.length; i += size) out.push(values.slice(i, i + size));
  return out;
}

/** Lê todas as páginas de uma consulta filtrada por `column IN (values)`. */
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

export interface LoadedStatsScope {
  input: StatsInput;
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

/** Carrega o StatsInput completo de uma ou mais game_sessions. */
export async function loadStatsInput(
  supabase: Client,
  gameSessionIds: string[],
): Promise<LoadedStatsScope> {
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

  const rounds = await selectIn<StatsRoundRow>(
    supabase,
    "rounds",
    "id, map_session_id, round_number, winner_team",
    "map_session_id",
    mapSessions.map((m) => m.id),
  );

  const roundIds = rounds.map((r) => r.id);

  const participations = await selectIn<StatsParticipationRow>(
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

  const input: StatsInput = {
    gameSessions,
    mapSessions,
    rounds,
    participations,
    events,
    conquerors,
    players,
  };

  return {
    input,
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

/** Resolve game_sessions por data (YYYY-MM-DD), sem assumir id fixo. */
export async function findGameSessionsByDate(supabase: Client, gameDate: string): Promise<string[]> {
  const { data, error } = await supabase
    .from("game_sessions")
    .select("id")
    .eq("game_date", gameDate);
  if (error) throw new Error(`Falha ao localizar a sessão: ${error.message}`);
  return (data ?? []).map((r: { id: string }) => r.id);
}
