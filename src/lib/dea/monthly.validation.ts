import { STATS_VERSION } from "./snapshots";

/** Dez conjuntos relacionais que formam uma versão mensal oficial (SQL v6). */
export interface MonthlySnapshotSets {
  header: Record<string, any>;
  sessions: any[];
  players: any[];
  teams: any[];
  maps: any[];
  occurrences: any[];
  mapPlayers: any[];
  evolution: any[];
  trend: any[];
  humiliations: any[];
  conquerors: any[];
}

export interface MonthlySnapshotControl {
  periodMonth: string;
  status: string;
  currentVersion: number;
}

const COUNT_FIELDS = ["nights", "maps_played", "rounds_played", "victory", "victory_bonus", "captures", "capblocks", "conquests", "kills", "deaths", "team_kills", "score"] as const;
const PLAYER_FIELDS = [...COUNT_FIELDS, "ranking_points", "kd", "period_score", "points_avg"] as const;
const TEAM_FIELDS = ["rounds", "rounds_won", "rounds_lost", "rounds_draw", "kills", "deaths", "team_kills", "captures", "capblocks", "conquests"] as const;
const MAP_FIELDS = ["sessions", "rounds", "allies_wins", "axis_wins", "draws"] as const;
const MAP_PLAYER_FIELDS = ["rounds_played", "victory", "victory_bonus", "captures", "capblocks", "kills", "deaths", "team_kills", "kd"] as const;
const HEADER_TOTALS = ["total_nights", "total_maps", "total_rounds", "total_players", "total_kills", "total_team_kills", "total_captures", "total_capblocks", "total_conquests"] as const;
const ADDITIVE_TOTALS = { kills: "total_kills", team_kills: "total_team_kills", captures: "total_captures", capblocks: "total_capblocks", conquests: "total_conquests" } as const;

const isNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const isNonNegative = (v: unknown) => isNum(v) && v >= 0;
const isCount = (v: unknown) => Number.isInteger(v) && (v as number) >= 0;
const isPosInt = (v: unknown): v is number => Number.isInteger(v) && (v as number) > 0;
const isText = (v: unknown): v is string => typeof v === "string" && v.trim().length > 0;
const isDate = (v: unknown): v is string => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) && Number.isFinite(Date.parse(`${v}T00:00:00Z`));
const keyOf = (row: any, fields: readonly string[]) => fields.map((field) => String(row?.[field])).join("\u0000");

/** Valida somente coerência interna dos resultados aprovados; nunca reordena ou recalcula o ranking. */
export function validateMonthlySnapshotIntegrity(input: MonthlySnapshotSets, control: MonthlySnapshotControl): string[] {
  const failures: string[] = [];
  const fail = (message: string) => failures.push(message);
  const header = input?.header;
  if (!header || typeof header !== "object" || Array.isArray(header)) return ["header ausente ou inválido"];

  const names = ["sessions", "players", "teams", "maps", "occurrences", "mapPlayers", "evolution", "trend", "humiliations", "conquerors"] as const;
  for (const name of names) if (!Array.isArray(input?.[name])) fail(`conjunto ${name} ausente ou inválido`);
  if (failures.length) return failures;
  const { sessions, players, teams, maps, occurrences, mapPlayers, evolution, trend, humiliations, conquerors } = input;

  if (!isText(header.id)) fail("header.id ausente");
  if (header.period_month !== `${control.periodMonth}-01`) fail("header.period_month diverge do controle público");
  if (control.status !== "closed") fail("controle público não está fechado");
  if (!isPosInt(header.version) || header.version !== control.currentVersion) fail("header.version diverge do controle público");
  if (header.stats_version !== STATS_VERSION) fail("header.stats_version incompatível");
  if (!isText(header.period_label)) fail("header.period_label ausente");
  for (const key of HEADER_TOTALS) if (!isCount(header[key])) fail(`header.${key} ausente ou inválido`);
  if (!isPosInt(header.total_nights)) fail("header.total_nights deve ser maior que zero");

  const snapshotId = header.id;
  const checkSnapshotIds = (rows: any[], label: string) => {
    for (const row of rows) if (row?.snapshot_id !== snapshotId) fail(`${label} contém registro de outro snapshot`);
  };
  const checkUnique = (rows: any[], fields: readonly string[], label: string) => {
    const keys = rows.map((row) => keyOf(row, fields));
    if (new Set(keys).size !== keys.length) fail(`${label} contém registros duplicados`);
  };
  const checkPositions = (rows: any[], label: string) => {
    if (rows.length === 0) return;
    const positions = rows.map((row) => row?.position);
    if (!positions.every(isPosInt) || new Set(positions).size !== positions.length || positions.some((p) => p > rows.length) || Math.min(...positions) !== 1)
      fail(`${label} não forma a sequência 1..N`);
  };
  const checkNumbers = (rows: any[], fields: readonly string[], label: string, integer = false) => {
    for (const row of rows) for (const field of fields) if (!(integer ? isCount(row?.[field]) : isNonNegative(row?.[field]))) fail(`${label} com ${field} ausente ou inválido`);
  };

  // Noites oficiais: cobertura, ordem canônica e vínculo com o mês.
  checkSnapshotIds(sessions, "noites");
  checkUnique(sessions, ["game_session_id"], "noites");
  checkPositions(sessions, "posições das noites");
  if (sessions.length !== header.total_nights) fail("cobertura de noites diverge de header.total_nights");
  const orderedSessions = [...sessions].sort((a, b) => a.position - b.position);
  for (let i = 0; i < orderedSessions.length; i++) {
    const row = orderedSessions[i];
    if (!isText(row.game_session_id) || !isDate(row.game_date) || !row.game_date.startsWith(`${control.periodMonth}-`)) fail("noite com identificador ou data inválida");
    if (!isCount(row.source_revision)) fail("noite com source_revision ausente ou inválida");
    const previous = orderedSessions[i - 1];
    if (previous && (previous.game_date > row.game_date || (previous.game_date === row.game_date && String(previous.game_session_id).localeCompare(String(row.game_session_id)) > 0))) fail("noites fora da ordem oficial por data e identificador");
  }

  // Jogadores: posições e valores já publicados, sem aplicar comparador.
  checkSnapshotIds(players, "jogadores");
  checkUnique(players, ["player_id"], "jogadores");
  checkPositions(players, "posições de jogadores");
  if (!players.length) fail("conjunto de jogadores vazio em snapshot fechado");
  if (players.length !== header.total_players) fail("jogadores divergem de header.total_players");
  checkNumbers(players, COUNT_FIELDS, "jogador", true);
  checkNumbers(players, ["ranking_points", "kd", "period_score", "points_avg"], "jogador");
  checkUnique(players, ["nickname"], "nomes de jogadores");
  for (const row of players) if (!isText(row.player_id) || !isText(row.nickname) || !isText(row.name)) fail("jogador sem identidade completa");
  const playerById = new Map(players.map((row) => [row.player_id, row]));
  for (const [field, total] of Object.entries(ADDITIVE_TOTALS)) {
    const sum = players.reduce((acc, row) => acc + (isNum(row[field]) ? row[field] : 0), 0);
    if (sum !== header[total]) fail(`soma de ${field} dos jogadores diverge de header.${total}`);
  }

  // Exércitos e totais gerais.
  checkSnapshotIds(teams, "equipes");
  checkUnique(teams, ["team"], "equipes");
  checkPositions(teams, "posições das equipes");
  checkNumbers(teams, TEAM_FIELDS, "equipe", true);
  if (teams.length !== 2 || !teams.some((row) => row.team === "allies") || !teams.some((row) => row.team === "axis")) fail("conjunto de equipes deve conter exatamente allies e axis");
  for (const team of teams) {
    if (isNum(team.rounds) && team.rounds !== team.rounds_won + team.rounds_lost + team.rounds_draw) fail(`rounds da equipe ${team.team} não batem com vitórias+derrotas+empates`);
    if (team.rounds !== header.total_rounds) fail(`rounds da equipe ${team.team} divergem de header.total_rounds`);
  }
  const allies = teams.find((row) => row.team === "allies");
  const axis = teams.find((row) => row.team === "axis");
  if (allies && axis && (allies.rounds_won !== axis.rounds_lost || allies.rounds_lost !== axis.rounds_won || allies.rounds_draw !== axis.rounds_draw)) fail("vitórias, derrotas e empates não são simétricos entre equipes");
  for (const [field, total] of Object.entries(ADDITIVE_TOTALS)) {
    const sum = teams.reduce((acc, row) => acc + (isNum(row[field]) ? row[field] : 0), 0);
    if (sum !== header[total]) fail(`soma de ${field} das equipes diverge de header.${total}`);
  }

  // Mapas, ocorrências e detalhes por jogador/mapa.
  checkSnapshotIds(maps, "mapas");
  checkSnapshotIds(occurrences, "ocorrências de mapa");
  checkSnapshotIds(mapPlayers, "detalhes de mapa");
  checkUnique(maps, ["map_id"], "mapas");
  checkUnique(occurrences, ["map_session_id"], "ocorrências de mapa");
  checkUnique(mapPlayers, ["map_id", "player_id"], "detalhes de mapa");
  checkPositions(maps, "posições dos mapas");
  checkNumbers(maps, MAP_FIELDS, "mapa", true);
  checkNumbers(mapPlayers, MAP_PLAYER_FIELDS, "detalhe de mapa");
  if (!maps.length || !occurrences.length) fail("mapas ou ocorrências vazios em snapshot fechado");
  if (occurrences.length !== header.total_maps) fail("ocorrências de mapa divergem de header.total_maps");
  const mapById = new Map(maps.map((row) => [row.map_id, row]));
  for (const map of maps) {
    if (!isText(map.map_id) || !isText(map.name) || !isText(map.code)) fail("mapa sem identidade completa");
    if (map.rounds !== map.allies_wins + map.axis_wins + map.draws) fail(`mapa ${map.map_id}: rounds não batem com vitórias+derrotas+empates`);
    const mapOccurrences = occurrences.filter((row) => row.map_id === map.map_id);
    if (mapOccurrences.length !== map.sessions) fail(`mapa ${map.map_id}: ocorrências divergem de sessions`);
    checkPositions(mapOccurrences, `posições das ocorrências do mapa ${map.map_id}`);
    const details = mapPlayers.filter((row) => row.map_id === map.map_id);
    if (!details.length) fail(`mapa ${map.map_id}: detalhe de jogadores ausente`);
    checkPositions(details, `posições do detalhe do mapa ${map.map_id}`);
  }
  for (const occurrence of occurrences) {
    if (!isText(occurrence.map_session_id) || !mapById.has(occurrence.map_id)) fail("ocorrência órfã ou sem identificador");
  }
  for (const detail of mapPlayers) {
    if (!mapById.has(detail.map_id) || !playerById.has(detail.player_id)) fail("detalhe de mapa órfão");
    const player = playerById.get(detail.player_id);
    if (!isText(detail.name) || (player && detail.name !== player.name)) fail("detalhe de mapa com identidade divergente");
  }
  for (const field of ["rounds_played", "victory", "victory_bonus", "captures", "capblocks", "kills", "deaths", "team_kills"] as const) {
    const detailSum = mapPlayers.reduce((acc, row) => acc + (isNum(row[field]) ? row[field] : 0), 0);
    const playerSum = players.reduce((acc, row) => acc + (isNum(row[field]) ? row[field] : 0), 0);
    if (detailSum !== playerSum) fail(`soma de ${field} dos mapas diverge dos jogadores`);
  }
  const mapRounds = maps.reduce((acc, row) => acc + (isNum(row.rounds) ? row.rounds : 0), 0);
  if (mapRounds !== header.total_rounds) fail("soma de rounds dos mapas diverge do header");

  // Grade completa de evolução e tendência por data oficial (noites na mesma data compartilham o ponto).
  const dates = [...new Set(sessions.map((row) => row.game_date))].sort();
  if (trend.length !== dates.length) fail("tendência incompleta para as noites oficiais");
  checkSnapshotIds(trend, "tendência");
  checkUnique(trend, ["position"], "tendência");
  checkUnique(trend, ["period_key"], "tendência");
  checkPositions(trend, "posições da tendência");
  checkNumbers(trend, ["sessions", "rounds", "kills", "captures"], "tendência", true);
  for (const point of trend) {
    const index = point.position - 1;
    const date = dates[index];
    if (!date || point.period_key !== date || point.label !== date.slice(8, 10)) fail("tendência com posição, data ou rótulo divergente");
    if (point.sessions !== sessions.filter((row) => row.game_date === point.period_key).length) fail("tendência com cobertura de noites divergente");
  }
  for (const [field, total] of [["rounds", "total_rounds"], ["kills", "total_kills"], ["captures", "total_captures"]] as const) {
    if (trend.reduce((acc, row) => acc + (isNum(row[field]) ? row[field] : 0), 0) !== header[total]) fail(`soma de ${field} da tendência diverge do header`);
  }
  checkSnapshotIds(evolution, "evolução");
  checkUnique(evolution, ["position", "player_id"], "evolução");
  checkNumbers(evolution, ["points"], "evolução");
  if (evolution.length !== dates.length * players.length) fail("evolução incompleta: esperada grade data × jogador");
  for (const row of evolution) {
    const date = dates[row.position - 1];
    const player = playerById.get(row.player_id);
    if (!isPosInt(row.position) || !date || row.label !== `${date.slice(8, 10)}/${date.slice(5, 7)}`) fail("evolução com posição ou rótulo divergente");
    if (!player || row.player_name !== player.nickname) fail("evolução vinculada a jogador inexistente ou nome divergente");
  }
  for (const player of players) {
    const last = evolution.find((row) => row.player_id === player.player_id && row.position === dates.length);
    if (last && last.points !== player.ranking_points) fail(`evolução final diverge dos pontos publicados de ${player.player_id}`);
  }

  // Pares e conquistadores: vínculos, nomes e quantidades publicadas.
  checkSnapshotIds(humiliations, "humilhações");
  checkUnique(humiliations, ["victim_player_id", "attacker_player_id"], "humilhações");
  for (const row of humiliations) {
    const victim = playerById.get(row.victim_player_id);
    const attacker = playerById.get(row.attacker_player_id);
    if (!victim || !attacker || victim.player_id === attacker.player_id) fail("humilhação órfã ou com autor igual à vítima");
    if (victim && row.victim_name !== victim.nickname) fail("humilhação com nome da vítima divergente");
    if (attacker && row.attacker_name !== attacker.nickname) fail("humilhação com nome do autor divergente");
    if (!isPosInt(row.quantity)) fail("humilhação com quantidade inválida");
  }
  checkSnapshotIds(conquerors, "conquistadores");
  checkUnique(conquerors, ["player_id"], "conquistadores");
  checkPositions(conquerors, "posições dos conquistadores");
  const expectedConquerors = players.filter((row) => row.conquests > 0);
  if (conquerors.length !== expectedConquerors.length) fail("conquistadores divergem das conquistas dos jogadores");
  for (const row of conquerors) {
    const player = playerById.get(row.player_id);
    if (!player || row.nickname !== player.nickname || row.quantity !== player.conquests || !isPosInt(row.quantity)) fail("conquistador inexistente ou quantidade divergente");
  }
  const orderedConquerors = [...conquerors].sort((a, b) => a.position - b.position);
  for (let i = 1; i < orderedConquerors.length; i++) if (orderedConquerors[i - 1].quantity < orderedConquerors[i].quantity) fail("conquistadores fora da ordem publicada");

  return [...new Set(failures)];
}
