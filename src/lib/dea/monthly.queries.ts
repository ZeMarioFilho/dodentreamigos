import type { PeriodData } from "./period.queries";
import type { MapDetailRow } from "./mapdetail.queries";
import { buildHumiliationMatrix, findAbsoluteTies } from "./period.rules";
import { orderMonthlyQuery } from "./monthly.pagination";
import { validateMonthlySnapshotIntegrity, type MonthlySnapshotSets } from "./monthly.validation";
import type { MonthlyDeploymentMode } from "./monthly.deployment.server";

type Client = any;

export type MonthlyProvisionalReason = "legacy" | "open" | "reopened";
export type MonthlyOfficialSource = { type: "official"; snapshotId: string; version: number };
export type MonthlyRead =
  | { source: MonthlyOfficialSource; data: Omit<PeriodData, "source">; mapPlayers: any[] }
  | { source: { type: "provisional"; reason: MonthlyProvisionalReason } };

/** Projeções mínimas: fingerprints, hashes, aprovações, autoria e timestamps administrativos nunca entram no contrato público. */
const PROJECTIONS: Record<string, string> = {
  monthly_snapshot_sessions: "snapshot_id,game_session_id,game_date,source_revision,position",
  monthly_snapshot_players: "snapshot_id,player_id,position,nickname,name,secondary,avatar_url,since_label,ranking_points,nights,maps_played,rounds_played,victory,victory_bonus,captures,capblocks,conquests,kills,deaths,team_kills,kd,score,period_score,points_avg",
  monthly_snapshot_teams: "snapshot_id,team,position,rounds,rounds_won,rounds_lost,rounds_draw,kills,deaths,team_kills,captures,capblocks,conquests",
  monthly_snapshot_maps: "snapshot_id,map_id,position,name,technical_name,code,image_url,sessions,rounds,allies_wins,axis_wins,draws",
  monthly_snapshot_map_sessions: "snapshot_id,map_id,map_session_id,position",
  monthly_snapshot_map_players: "snapshot_id,map_id,player_id,position,name,secondary,avatar_url,since_label,rounds_played,victory,victory_bonus,captures,capblocks,kills,deaths,team_kills,kd",
  monthly_snapshot_evolution: "snapshot_id,position,label,player_id,player_name,points",
  monthly_snapshot_trend: "snapshot_id,position,period_key,label,sessions,rounds,kills,captures",
  monthly_snapshot_humiliations: "snapshot_id,victim_player_id,attacker_player_id,victim_name,attacker_name,quantity",
  monthly_snapshot_conquerors: "snapshot_id,position,player_id,nickname,quantity",
};
const HEADER_PROJECTION = "id,period_month,version,stats_version,period_label,total_nights,total_maps,total_rounds,total_players,total_kills,total_team_kills,total_captures,total_capblocks,total_conquests";
const CONTROL_PROJECTION = "period_month,status,current_version,closed_at";

export async function monthlyRows(client: Client, table: string, snapshotId: string) {
  const projection = PROJECTIONS[table];
  if (!projection) throw new Error(`Projeção pública mensal não revisada: ${table}`);
  const rows: any[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await orderMonthlyQuery(client.from(table).select(projection).eq("snapshot_id", snapshotId), table).range(from, from + 999);
    if (error) throw new Error(error.message);
    if (!Array.isArray(data)) throw new Error(`Conjunto mensal ${table} ausente ou inválido.`);
    rows.push(...data);
    if (data.length < 1000) return rows;
  }
}

const identity = (row: any) => ({ name: row.name, secondary: row.secondary, avatarUrl: row.avatar_url, since: row.since_label });
const publicPlayer = (row: any) => ({
  player_id: row.player_id, nickname: row.nickname, avatar_url: row.avatar_url, identity: identity(row),
  ranking_points: row.ranking_points, nights: row.nights, maps_played: row.maps_played, rounds_played: row.rounds_played,
  victory: row.victory, victory_bonus: row.victory_bonus, captures: row.captures, capblocks: row.capblocks,
  conquests: row.conquests, kills: row.kills, deaths: row.deaths, team_kills: row.team_kills, kd: row.kd,
  score: row.score, period_score: row.period_score, points_avg: row.points_avg,
});
const publicTeam = (row: any) => ({
  team: row.team, rounds: row.rounds, rounds_won: row.rounds_won, rounds_lost: row.rounds_lost, rounds_draw: row.rounds_draw,
  kills: row.kills, deaths: row.deaths, team_kills: row.team_kills, captures: row.captures, capblocks: row.capblocks, conquests: row.conquests,
});
const publicMap = (row: any, occurrences: any[]) => ({
  map_id: row.map_id, name: row.name, technical_name: row.technical_name, code: row.code, image_url: row.image_url,
  sessions: row.sessions, rounds: row.rounds, allies_wins: row.allies_wins, axis_wins: row.axis_wins, draws: row.draws,
  map_session_ids: orderedRows(occurrences.filter((item) => item.map_id === row.map_id)).map((item) => item.map_session_id),
});
const orderedRows = (rows: any[]) => [...rows].sort((a, b) => a.position - b.position);

async function readPublicControl(client: Client, key: string, mode: MonthlyDeploymentMode) {
  const { data: control, error } = await client.from("monthly_public_status").select(CONTROL_PROJECTION).eq("period_month", `${key}-01`).maybeSingle();
  if (error) {
    const schemaMissing = error.code === "PGRST205" || String(error.message).includes("schema cache");
    if (mode === "legacy-pre-v6" && schemaMissing) return null;
    throw new Error(`Falha ao ler o controle mensal de ${key}: ${error.message}`);
  }
  if (!control) {
    if (mode === "legacy-pre-v6") return null;
    throw new Error(`Estado mensal desconhecido para ${key}: controle ausente em ambiente com SQL v6 obrigatória.`);
  }
  return control;
}

export async function readMonthlySnapshot(client: Client, key: string, mode: MonthlyDeploymentMode): Promise<MonthlyRead> {
  const provisional = (reason: MonthlyProvisionalReason): MonthlyRead => ({ source: { type: "provisional", reason } });
  const control = await readPublicControl(client, key, mode);
  if (!control) return provisional("legacy");
  if (control.status === "open" || control.status === "reopened") return provisional(control.status);
  if (control.status !== "closed") throw new Error(`Estado mensal desconhecido para ${key}: ${String(control.status)}`);
  if (!Number.isInteger(control.current_version) || control.current_version <= 0) throw new Error(`Mês ${key} fechado sem versão oficial vigente.`);

  // A view pública é a única fonte do estado. A versão vigente, nunca MAX(version), escolhe o header.
  const { data: header, error: headerError } = await client.from("monthly_snapshots").select(HEADER_PROJECTION)
    .eq("period_month", `${key}-01`).eq("version", control.current_version).maybeSingle();
  if (headerError) throw new Error(`Falha ao ler o snapshot oficial de ${key}: ${headerError.message}`);
  if (!header?.id) throw new Error(`Mês ${key} fechado sem o snapshot da versão vigente ${control.current_version}.`);
  const id = String(header.id);

  const tableNames = ["sessions", "players", "teams", "maps", "map_sessions", "map_players", "evolution", "trend", "humiliations", "conquerors"] as const;
  const [sessions, players, teams, maps, occurrences, mapPlayers, evolution, trend, humiliations, conquerors] = await Promise.all(
    tableNames.map((table) => monthlyRows(client, `monthly_snapshot_${table}`, id)),
  ) as [any[], any[], any[], any[], any[], any[], any[], any[], any[], any[]];
  const sets: MonthlySnapshotSets = { header, sessions, players, teams, maps, occurrences, mapPlayers, evolution, trend, humiliations, conquerors };
  const failures = validateMonthlySnapshotIntegrity(sets, { periodMonth: key, status: control.status, currentVersion: control.current_version });
  if (failures.length) throw new Error(`Snapshot mensal ${id} (${key}) incompleto ou inconsistente: ${failures.join("; ")}`);

  // Reabertura/republicação concorrente invalida toda esta leitura; nunca apresenta uma versão antiga como vigente.
  const after = await readPublicControl(client, key, mode);
  if (!after || after.status !== "closed" || after.current_version !== control.current_version || after.period_month !== `${key}-01`)
    throw new Error(`O estado oficial de ${key} mudou durante a leitura. Consulte novamente.`);

  const ordered = orderedRows;
  const playerRows = ordered(players).map(publicPlayer);
  const nameById = new Map<string, string>();
  const pairRows: { player_id: string; target_player_id: string; quantity: number }[] = [];
  for (const row of humiliations) {
    nameById.set(row.attacker_name, row.attacker_name);
    nameById.set(row.victim_name, row.victim_name);
    pairRows.push({ player_id: row.attacker_name, target_player_id: row.victim_name, quantity: row.quantity });
  }
  const points = new Map<number, { label: string } & Record<string, number | string>>();
  for (const row of ordered(evolution)) {
    const point: { label: string } & Record<string, number | string> = points.get(row.position) ?? { label: String(row.label) };
    point[String(row.player_name)] = row.points;
    points.set(row.position, point);
  }
  return {
    source: { type: "official", snapshotId: id, version: header.version },
    mapPlayers,
    data: {
      kind: "month",
      period: { key, label: header.period_label, sessions: header.total_nights },
      players: playerRows,
      absoluteTiePlayerIds: [...findAbsoluteTies(playerRows)],
      teams: ordered(teams).map(publicTeam),
      maps: ordered(maps).map((row) => publicMap(row, occurrences)),
      trend: ordered(trend).map((row) => ({ key: row.period_key, label: row.label, sessions: row.sessions, rounds: row.rounds, kills: row.kills, captures: row.captures })), 
      pointsSeries: [...points.values()],
      seriesPlayers: playerRows.map((row) => row.nickname),
      humiliations: buildHumiliationMatrix(pairRows, nameById),
      conquerors: ordered(conquerors).map((row) => ({ nickname: row.nickname, qty: row.quantity })),
      totals: Object.fromEntries(["nights", "maps", "rounds", "players", "kills", "team_kills", "captures", "capblocks", "conquests"].map((field) => [field, header[`total_${field}`]])) as PeriodData["totals"],
    },
  };
}

export type MonthlyMapDetailRead = { source: MonthlyOfficialSource | { type: "provisional"; reason: MonthlyProvisionalReason }; rows: MapDetailRow[] };

/** Detalhe sob demanda: oficial usa somente o snapshot validado; aberto/reaberto mantém o montador dinâmico existente. */
export async function readMonthlyMapDetail(client: Client, key: string, mapId: string, mode: MonthlyDeploymentMode): Promise<MonthlyMapDetailRead> {
  const read = await readMonthlySnapshot(client, key, mode);
  if ("data" in read) {
    if (!read.data.maps.some((map) => map.map_id === mapId)) throw new Error("Mapa inexistente no snapshot oficial vigente.");
    const rows = read.mapPlayers.filter((row) => row.map_id === mapId).sort((a, b) => a.position - b.position)
      .map((row) => ({ player_id: row.player_id, rounds_played: row.rounds_played, victory: row.victory, victory_bonus: row.victory_bonus, captures: row.captures, capblocks: row.capblocks, kills: row.kills, deaths: row.deaths, team_kills: row.team_kills, kd: row.kd, identity: identity(row) }));
    return { source: read.source, rows };
  }
  const { fetchDynamicPeriodData } = await import("./period.queries");
  const { fetchMapDetail } = await import("./mapdetail.queries");
  const dynamic = await fetchDynamicPeriodData("month", key, client);
  const map = dynamic?.maps.find((item) => item.map_id === mapId);
  if (!map) throw new Error("Mapa inexistente neste mês provisório.");
  return { source: read.source, rows: await fetchMapDetail(map.map_session_ids, client) };
}
