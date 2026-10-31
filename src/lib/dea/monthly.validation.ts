/**
 * DEA — Etapa 2.1 (correção da auditoria, Frente A): validação de integridade
 * dos conjuntos relacionais de um snapshot mensal fechado.
 *
 * Regras aprovadas:
 * - Jogadores e equipes são conjuntos OBRIGATÓRIOS (não vazios).
 * - Humilhações e conquistadores podem estar legitimamente vazios.
 * - A validação cobre integridade referencial header × conjuntos, quantidades
 *   esperadas, identidades e posições, vínculos e consistência dos dados
 *   obrigatórios.
 * - Qualquer falha em mês fechado BLOQUEIA a apresentação do resultado
 *   oficial. Nunca ocorre fallback dinâmico.
 *
 * Função pura: retorna a lista de falhas encontradas (vazia = íntegro).
 */

export interface MonthlySnapshotSets {
  header: Record<string, any>;
  players: any[];
  teams: any[];
  maps: any[];
  occurrences: any[];
  evolution: any[];
  trend: any[];
  humiliations: any[];
  conquerors: any[];
}

const isNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const isNonEmpty = (v: unknown): v is string => typeof v === "string" && v.trim().length > 0;
const isPosInt = (v: unknown): v is number => Number.isInteger(v) && (v as number) > 0;

const HEADER_TOTALS = [
  "total_nights",
  "total_maps",
  "total_rounds",
  "total_players",
  "total_kills",
  "total_team_kills",
  "total_captures",
  "total_capblocks",
  "total_conquests",
] as const;

export function validateMonthlySnapshotIntegrity(sets: MonthlySnapshotSets): string[] {
  const failures: string[] = [];
  const { header, players, teams, maps, occurrences, evolution, trend, humiliations, conquerors } = sets;

  // Header: totais numéricos e versão.
  for (const key of HEADER_TOTALS) {
    if (!isNum(header[key]) || header[key] < 0) failures.push(`header.${key} ausente ou inválido`);
  }
  if (!isPosInt(header["total_nights"])) failures.push("header["total_nights"] deve ser maior que zero");
  if (!isNum(header["version"])) failures.push("header["version"] ausente ou inválido");
  if (!isNonEmpty(header["period_label"])) failures.push("header["period_label"] ausente");

  // Jogadores (obrigatório): quantidade, posições 1..N, identidades.
  if (players.length === 0) {
    failures.push("conjunto de jogadores vazio em snapshot fechado");
  } else {
    if (isNum(header["total_players"]) && players.length !== header["total_players"])
      failures.push(`jogadores (${players.length}) divergem de header["total_players"] (${header["total_players"]})`);
    const positions = players.map((r) => r.position);
    if (!positions.every(isPosInt) || new Set(positions).size !== positions.length)
      failures.push("posições de jogadores inválidas ou duplicadas");
    else if (Math.min(...positions) !== 1 || Math.max(...positions) !== players.length)
      failures.push("posições de jogadores não formam a sequência 1..N");
    for (const r of players) {
      if (!isNonEmpty(r.player_id)) failures.push("jogador sem player_id");
      if (!isNonEmpty(r.nickname)) failures.push(`jogador ${r.player_id ?? "?"} sem nickname`);
    }
    if (isNum(header["total_kills"])) {
      const kills = players.reduce((sum, r) => sum + (isNum(r.kills) ? r.kills : 0), 0);
      if (kills !== header["total_kills"])
        failures.push(`soma de kills dos jogadores (${kills}) diverge de header["total_kills"] (${header["total_kills"]})`);
    }
  }

  // Equipes (obrigatório): exatamente allies + axis, rounds consistentes.
  const teamNames = teams.map((r) => r.team).sort();
  if (teams.length !== 2 || teamNames[0] !== "allies" || teamNames[1] !== "axis") {
    failures.push("conjunto de equipes deve conter exatamente allies e axis");
  } else {
    for (const t of teams) {
      if (isNum(t.rounds) && isNum(t.rounds_won) && isNum(t.rounds_lost) && isNum(t.rounds_draw)) {
        if (t.rounds !== t.rounds_won + t.rounds_lost + t.rounds_draw)
          failures.push(`rounds da equipe ${t.team} não batem com vitórias+derrotas+empates`);
      } else {
        failures.push(`equipe ${t.team} com contadores de rounds inválidos`);
      }
    }
    const allies = teams.find((t) => t.team === "allies");
    if (allies && isNum(header["total_rounds"]) && isNum(allies.rounds) && allies.rounds !== header["total_rounds"])
      failures.push(`rounds de allies (${allies.rounds}) divergem de header["total_rounds"] (${header["total_rounds"]})`);
  }

  // Mapas e vínculos das ocorrências (map_sessions).
  const mapIds = new Set(maps.map((m) => m.map_id));
  if (mapIds.size !== maps.length) failures.push("map_id duplicado no conjunto de mapas");
  for (const m of maps) {
    if (!isNonEmpty(m.map_id) || !isNonEmpty(m.name)) failures.push("mapa sem identificador ou nome");
    const occ = occurrences.filter((o) => o.map_id === m.map_id).length;
    if (isNum(m.sessions) && occ !== m.sessions)
      failures.push(`mapa ${m.name ?? m.map_id}: ${occ} ocorrências para ${m.sessions} sessões declaradas`);
    if (isNum(m.rounds) && isNum(m.allies_wins) && isNum(m.axis_wins) && isNum(m.draws)) {
      if (m.rounds !== m.allies_wins + m.axis_wins + m.draws)
        failures.push(`mapa ${m.name ?? m.map_id}: rounds não batem com vitórias+empates`);
    }
  }
  const occurrenceIds = new Set(occurrences.map((o) => o.map_session_id));
  if (occurrenceIds.size !== occurrences.length) failures.push("map_session_id duplicado nas ocorrências");
  for (const o of occurrences) {
    if (!isNonEmpty(o.map_session_id)) failures.push("ocorrência sem map_session_id");
    if (!mapIds.has(o.map_id)) failures.push(`ocorrência vinculada a mapa inexistente (${o.map_id ?? "?"})`);
  }
  if (isNum(header["total_maps"]) && occurrences.length !== header["total_maps"])
    failures.push(`ocorrências de mapa (${occurrences.length}) divergem de header["total_maps"] (${header["total_maps"]})`);

  // Evolução: vínculo de identidade com os jogadores do snapshot.
  const nicknames = new Set(players.map((p) => p.nickname));
  for (const e of evolution) {
    if (!isPosInt(e.position)) failures.push("evolução com posição inválida");
    if (!isNonEmpty(e.player_name) || !nicknames.has(e.player_name))
      failures.push(`evolução vinculada a jogador inexistente (${e.player_name ?? "?"})`);
    if (!isNum(e.points)) failures.push("evolução com pontos inválidos");
  }

  // Tendência: chaves e contadores válidos.
  for (const t of trend) {
    if (!isNonEmpty(t.period_key)) failures.push("tendência sem period_key");
    for (const k of ["sessions", "rounds", "kills", "captures"] as const) {
      if (!isNum(t[k]) || t[k] < 0) failures.push(`tendência com ${k} inválido`);
    }
  }

  // Humilhações (podem estar vazias): quando presentes, vínculos válidos.
  for (const h of humiliations) {
    if (!isNonEmpty(h.attacker_name) || !isNonEmpty(h.victim_name)) failures.push("humilhação sem autor ou vítima");
    else if (h.attacker_name === h.victim_name) failures.push("humilhação com autor igual à vítima");
    if (!isPosInt(h.quantity)) failures.push("humilhação com quantidade inválida");
  }

  // Conquistadores (podem estar vazios): quando presentes, vínculo com jogadores.
  for (const c of conquerors) {
    if (!isNonEmpty(c.nickname) || !nicknames.has(c.nickname))
      failures.push(`conquistador inexistente no snapshot (${c.nickname ?? "?"})`);
    if (!isPosInt(c.quantity)) failures.push("conquistador com quantidade inválida");
  }

  return [...new Set(failures)];
}
