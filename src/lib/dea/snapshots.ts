/**
 * DEA — Camada de SNAPSHOTS ESTATÍSTICOS (motor puro).
 *
 * Consolida os dados já reconstruídos (rounds, participações, eventos,
 * conquistadores) nos seis níveis de snapshot:
 *
 *   ROUND  → round_player_stats      / round_team_stats
 *   MAP    → map_session_player_stats / map_session_team_stats
 *   DAY    → game_session_player_stats / game_session_team_stats
 *
 * Nenhuma função aqui acessa o banco. Nenhuma regra estatística vive fora
 * deste arquivo. A execução é determinística: as mesmas entradas produzem
 * exatamente as mesmas saídas (idempotência).
 *
 * Regras oficiais aplicadas:
 *  - Participação: existe linha de round apenas para quem participou.
 *  - Army considerado no round: team_at_end (troca de lado atribui o
 *    desempenho ao Army final).
 *  - Resultado: win/loss pelo round_win; round encerrado por tempo → draw
 *    (victory = 0, victory_bonus = 0).
 *  - Vitória bônus: vencedores > 0, perdedores > 0 e vencedores < perdedores.
 *  - Tick Score: valor INTEGRAL do Army atribuído a cada jogador do Army.
 *  - Kill contra adversário → kills; mesmo Army → team_kills (nunca kills);
 *    toda morte válida → deaths. Suicide não entra no snapshot.
 *  - Capture credita todos os capture_players; Conquest vem de
 *    map_round_conquerors; Capblock credita o autor do evento.
 *  - Score = ((victory + victory_bonus) * 1000) + captures + capblocks.
 *  - K/D = kills / deaths (deaths = 0 → kills). Nos níveis MAP e DAY o K/D é
 *    SEMPRE recalculado a partir dos totais, nunca pela média dos K/Ds.
 *  - Ranking (apenas DAY, linha team = 'total'): Score DESC → Capturas DESC →
 *    K/D DESC; empate real compartilha posição e pontos.
 */

import {
  buildPlayerIndex,
  computeKD,
  identityKey,
  rankingPoints,
  type StatsConquerorRow,
  type StatsEventRow,
  type StatsGameSessionRow,
  type StatsMapSessionRow,
  type StatsPlayerRow,
} from "./stats";

/** Versão centralizada das regras de consolidação. */
export const STATS_VERSION = "DEA-STATS-1.0";

export type Team = "allies" | "axis";
export type TeamScope = Team | "total";
export type ResultKind = "win" | "loss" | "draw";

// ---------------------------------------------------------------------------
// Entrada
// ---------------------------------------------------------------------------

export interface SnapRoundRow {
  id: string;
  map_session_id: string;
  round_number: number;
  winner_team: "allies" | "axis" | "draw" | null;
  allies_tickpoints: number | null;
  axis_tickpoints: number | null;
}

export interface SnapParticipationRow {
  round_id: string;
  player_id: string;
  /** Army de referência do início do round. */
  team: string | null;
  /** Army no encerramento do round (fonte oficial de atribuição). */
  team_at_end: string | null;
  /** Army no momento do round_win, definido pela reconstrução. */
  team_at_win?: string | null;
  /** Horário da desconexão durante o round, quando houve. */
  left_at?: string | null;
  participated?: boolean | null;
  /** Vitória / Vitória Bônus já determinadas pela reconstrução (quando disponíveis). */
  victory?: boolean | null;
  victory_bonus?: boolean | null;
}

export interface SnapshotInput {
  gameSessions: StatsGameSessionRow[];
  mapSessions: StatsMapSessionRow[];
  rounds: SnapRoundRow[];
  participations: SnapParticipationRow[];
  events: StatsEventRow[];
  conquerors: StatsConquerorRow[];
  players: StatsPlayerRow[];
}

// ---------------------------------------------------------------------------
// Saída
// ---------------------------------------------------------------------------

export interface RoundPlayerStatsRow {
  round_id: string;
  map_session_id: string;
  game_session_id: string;
  player_id: string;
  team_at_start: Team | null;
  team_at_end: Team | null;
  result: ResultKind;
  kills: number;
  deaths: number;
  team_kills: number;
  kd: number;
  captures: number;
  capblocks: number;
  conquests: number;
  victory: number;
  victory_bonus: number;
  tick_score: number;
  score: number;
  stats_version: string;
}

export interface RoundTeamStatsRow {
  round_id: string;
  map_session_id: string;
  game_session_id: string;
  team: Team;
  result: ResultKind;
  players: number;
  tick_score: number;
  stats_version: string;
}

export interface MapPlayerStatsRow {
  map_session_id: string;
  game_session_id: string;
  player_id: string;
  team: TeamScope;
  rounds_played: number;
  rounds_won: number;
  rounds_lost: number;
  rounds_draw: number;
  victory: number;
  victory_bonus: number;
  kills: number;
  deaths: number;
  team_kills: number;
  tick_score: number;
  captures: number;
  capblocks: number;
  conquests: number;
  kd: number;
  score: number;
  stats_version: string;
}

export interface MapTeamStatsRow {
  map_session_id: string;
  game_session_id: string;
  team: Team;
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
  stats_version: string;
}

export interface GamePlayerStatsRow {
  game_session_id: string;
  player_id: string;
  team: TeamScope;
  rounds_played: number;
  rounds_won: number;
  rounds_lost: number;
  rounds_draw: number;
  maps_played: number;
  victory: number;
  victory_bonus: number;
  kills: number;
  deaths: number;
  team_kills: number;
  tick_score: number;
  captures: number;
  capblocks: number;
  conquests: number;
  kd: number;
  score: number;
  ranking_position: number | null;
  ranking_points: number | null;
  stats_version: string;
}

export interface GameTeamStatsRow {
  game_session_id: string;
  team: Team;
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
  stats_version: string;
}

export interface SnapshotResult {
  roundPlayer: RoundPlayerStatsRow[];
  roundTeam: RoundTeamStatsRow[];
  mapPlayer: MapPlayerStatsRow[];
  mapTeam: MapTeamStatsRow[];
  gamePlayer: GamePlayerStatsRow[];
  gameTeam: GameTeamStatsRow[];
  diagnostics: SnapshotDiagnostic[];
}

export type ConsolidationStatus = "complete" | "partial" | "inconclusive";
export interface SnapshotDiagnostic {
  scope: "round" | "map" | "game";
  scopeId: string;
  game_session_id: string;
  map_session_id: string | null;
  status: ConsolidationStatus;
  reason: string;
  stats_version: string;
}

/**
 * O jogador terminou o round sem equipe por um motivo registrado no log:
 * foi para o espectador ou desconectou. Nada ficou por apurar nesse caso.
 * Mesma regra de public.dea_daily_diagnostics no banco.
 */
export function leftRoundEarly(p: SnapParticipationRow): boolean {
  const end = p.team_at_win ?? p.team_at_end;
  return end === "spectator" || (end === "unknown" && p.left_at != null);
}

/** Completeness is independent of record validity and never creates statistical rows. */
export function buildSnapshotDiagnostics(input: SnapshotInput, result: Pick<SnapshotResult, "roundPlayer" | "roundTeam" | "mapTeam" | "gameTeam">, version = STATS_VERSION): SnapshotDiagnostic[] {
  const diagnostics: SnapshotDiagnostic[] = [];
  const early = new Set(input.participations.filter(leftRoundEarly).map((p) => `${p.round_id}|${p.player_id}`));
  for (const map of [...input.mapSessions].sort((a, b) => a.id.localeCompare(b.id))) {
    const rounds = input.rounds.filter((r) => r.map_session_id === map.id).sort((a, b) => a.id.localeCompare(b.id));
    const children: SnapshotDiagnostic[] = [];
    for (const round of rounds) {
      const players = result.roundPlayer.filter((p) => p.round_id === round.id);
      const teams = result.roundTeam.filter((t) => t.round_id === round.id);
      const noTeam = players.filter((p) => p.team_at_end === null);
      const unexplained = noTeam.some((p) => !early.has(`${p.round_id}|${p.player_id}`));
      const status: ConsolidationStatus = teams.length === 0 ? "inconclusive" : players.length === 0 || unexplained ? "partial" : "complete";
      const reason = teams.length === 0 ? "Nenhuma equipe identificável." : players.length === 0 ? "Vencedor identificado sem registros de jogadores; participação não apurada." : unexplained ? "Participação sem equipe final identificável." : noTeam.length > 0 ? "Equipes identificadas e consolidadas; houve saída de jogador antes do fim da rodada." : "Equipes identificadas e consolidadas.";
      children.push({ scope: "round", scopeId: round.id, game_session_id: map.game_session_id, map_session_id: map.id, status, reason, stats_version: version });
    }
    diagnostics.push(...children);
    const identified = result.mapTeam.some((t) => t.map_session_id === map.id);
    const status: ConsolidationStatus = !identified ? "inconclusive" : children.some((d) => d.status !== "complete") ? "partial" : "complete";
    diagnostics.push({ scope: "map", scopeId: map.id, game_session_id: map.game_session_id, map_session_id: map.id, status, reason: !identified ? "Nenhuma equipe identificável no mapa." : status === "partial" ? "Uma ou mais rodadas não foram apuradas integralmente." : "Todas as rodadas consolidadas.", stats_version: version });
  }
  for (const game of [...input.gameSessions].sort((a, b) => a.id.localeCompare(b.id))) {
    const maps = diagnostics.filter((d) => d.scope === "map" && d.game_session_id === game.id);
    const identified = result.gameTeam.some((t) => t.game_session_id === game.id);
    const status: ConsolidationStatus = !identified ? "inconclusive" : maps.some((d) => d.status !== "complete") ? "partial" : "complete";
    diagnostics.push({ scope: "game", scopeId: game.id, game_session_id: game.id, map_session_id: null, status, reason: !identified ? "Nenhuma equipe identificável na sessão." : status === "partial" ? "Uma ou mais partes da sessão não foram apuradas integralmente." : "Todos os mapas consolidados.", stats_version: version });
  }
  return diagnostics;
}

/** Reject mismatched team contributions without imposing an artificial two-team minimum. */
export function validateTeamSnapshots(result: Pick<SnapshotResult, "roundPlayer" | "roundTeam" | "mapTeam" | "gameTeam">, version = STATS_VERSION): void {
  const keys = new Set<string>();
  for (const t of result.roundTeam) {
    const key = `${t.round_id}|${t.team}`;
    const players = result.roundPlayer.filter((p) => p.round_id === t.round_id && p.team_at_end === t.team);
    if (keys.has(key) || asTeam(t.team) === null || t.stats_version !== version || t.players !== players.length || players.some((p) => p.map_session_id !== t.map_session_id || p.game_session_id !== t.game_session_id)) throw new Error("Estatísticas de equipe da rodada incoerentes.");
    keys.add(key);
  }
  for (const p of result.roundPlayer) {
    if (p.team_at_end !== null && (asTeam(p.team_at_end) === null || !keys.has(`${p.round_id}|${p.team_at_end}`))) throw new Error("Participação sem estatística de equipe correspondente.");
  }
  const expectedMap = aggregateMapTeamStats(result.roundPlayer, result.roundTeam, version);
  const expectedGame = aggregateGameTeamStats(expectedMap, version);
  const canonical = (rows: (MapTeamStatsRow | GameTeamStatsRow)[]) => rows.map((row) => Object.entries(row).sort(([a], [b]) => a.localeCompare(b))).map((row) => JSON.stringify(row)).sort();
  if (JSON.stringify(canonical(expectedMap)) !== JSON.stringify(canonical(result.mapTeam)) || JSON.stringify(canonical(expectedGame)) !== JSON.stringify(canonical(result.gameTeam))) throw new Error("Consolidação de equipes de mapa ou sessão incoerente.");
}

// ---------------------------------------------------------------------------
// Auxiliares
// ---------------------------------------------------------------------------

function asTeam(value: string | null | undefined): Team | null {
  return value === "allies" || value === "axis" ? value : null;
}

/**
 * Army efetivo no encerramento do round, segundo a reconstrução.
 * Prioridade: team_at_win → team_at_end. Um valor explícito que não seja
 * allies/axis ("spectator", "unknown"…) significa "sem equipe" e NUNCA
 * volta para o time inicial. `team` só é usado quando a reconstrução não
 * informou nenhum estado final (linhas legadas com ambos nulos).
 */
export function effectiveEndTeam(p: SnapParticipationRow): Team | null {
  if (p.team_at_win != null) return asTeam(p.team_at_win);
  if (p.team_at_end != null) return asTeam(p.team_at_end);
  return asTeam(p.team);
}

interface CombatTotals {
  kills: number;
  deaths: number;
  team_kills: number;
  captures: number;
  capblocks: number;
}

function emptyCombat(): CombatTotals {
  return { kills: 0, deaths: 0, team_kills: 0, captures: 0, capblocks: 0 };
}

function capturePlayersOf(metadata: unknown): { nickname?: string | null; steam_id?: string | null }[] {
  if (!metadata || typeof metadata !== "object") return [];
  const list = (metadata as { capture_players?: unknown }).capture_players;
  return Array.isArray(list) ? (list as { nickname?: string | null; steam_id?: string | null }[]) : [];
}

/** Score oficial do escopo. */
export function snapshotScore(victory: number, victoryBonus: number, captures: number, capblocks: number): number {
  return (victory + victoryBonus) * 1000 + captures + capblocks;
}

// ---------------------------------------------------------------------------
// Nível ROUND
// ---------------------------------------------------------------------------

export interface RoundSnapshots {
  players: RoundPlayerStatsRow[];
  teams: RoundTeamStatsRow[];
}

/**
 * Consolida UM round. Função pura.
 * `participations` e `events` já devem estar filtrados para o round.
 */
export function buildRoundSnapshot(args: {
  round: SnapRoundRow;
  gameSessionId: string;
  participations: SnapParticipationRow[];
  events: StatsEventRow[];
  conquerorPlayerIds: Set<string>;
  playerIndex: Map<string, string>;
  version?: string;
}): RoundSnapshots {
  const version = args.version ?? STATS_VERSION;
  const { round, gameSessionId } = args;

  // --- participação e Army -------------------------------------------------
  const active = args.participations.filter((p) => p.participated !== false);
  const teamAtEnd = new Map<string, Team | null>();
  const teamAtStart = new Map<string, Team | null>();
  const reconstructed = new Map<string, SnapParticipationRow>();
  for (const p of active) {
    teamAtEnd.set(p.player_id, effectiveEndTeam(p));
    teamAtStart.set(p.player_id, asTeam(p.team));
    reconstructed.set(p.player_id, p);
  }

  // --- resultado -----------------------------------------------------------
  const winner = round.winner_team === "allies" || round.winner_team === "axis" ? round.winner_team : null;
  const winners: string[] = [];
  const losers: string[] = [];
  if (winner) {
    for (const [playerId, team] of teamAtEnd) {
      if (team === winner) winners.push(playerId);
      else if (team) losers.push(playerId);
    }
  }
  const bonus = winner !== null && winners.length > 0 && losers.length > 0 && winners.length < losers.length;

  const resultOf = (team: Team | null): ResultKind => {
    if (!winner || !team) return "draw";
    return team === winner ? "win" : "loss";
  };

  // --- combate, capturas e bloqueios --------------------------------------
  const combat = new Map<string, CombatTotals>();
  const get = (playerId: string): CombatTotals => {
    let c = combat.get(playerId);
    if (!c) {
      c = emptyCombat();
      combat.set(playerId, c);
    }
    return c;
  };

  for (const e of args.events) {
    switch (e.event_type) {
      case "Capture": {
        for (const cp of capturePlayersOf(e.metadata)) {
          const key = identityKey(cp.steam_id ?? null, cp.nickname ?? null);
          const playerId = key ? args.playerIndex.get(key) : undefined;
          if (playerId) get(playerId).captures += 1;
        }
        break;
      }
      case "Capblock": {
        if (e.player_id) get(e.player_id).capblocks += 1;
        break;
      }
      case "Kill": {
        const killer = e.player_id;
        const victim = e.target_player_id;
        if (victim) get(victim).deaths += 1;
        if (killer) {
          const killerTeam = teamAtEnd.has(killer) ? teamAtEnd.get(killer) ?? null : asTeam(e.team);
          const victimTeam = victim ? teamAtEnd.get(victim) ?? null : null;
          const sameTeam = killerTeam !== null && victimTeam !== null && killerTeam === victimTeam;
          if (sameTeam) get(killer).team_kills += 1;
          else get(killer).kills += 1;
        }
        break;
      }
      // Suicide (e demais eventos) não geram crédito no snapshot.
      default:
        break;
    }
  }

  // --- linhas de jogador ---------------------------------------------------
  const players: RoundPlayerStatsRow[] = [];
  const playerIds = [...new Set(active.map((p) => p.player_id))].sort();
  for (const playerId of playerIds) {
    const end = teamAtEnd.get(playerId) ?? null;
    const result = resultOf(end);
    // Vitória / Bônus: respeita a reconstrução quando ela informou os valores.
    const rec = reconstructed.get(playerId);
    const victory =
      rec?.victory != null ? (rec.victory && end !== null ? 1 : 0) : result === "win" ? 1 : 0;
    const victoryBonus =
      rec?.victory_bonus != null
        ? victory === 1 && rec.victory_bonus ? 1 : 0
        : victory === 1 && bonus ? 1 : 0;
    const c = combat.get(playerId) ?? emptyCombat();
    const conquests = args.conquerorPlayerIds.has(playerId) ? 1 : 0;
    const tick =
      end === "allies" ? round.allies_tickpoints ?? 0 : end === "axis" ? round.axis_tickpoints ?? 0 : 0;

    players.push({
      round_id: round.id,
      map_session_id: round.map_session_id,
      game_session_id: gameSessionId,
      player_id: playerId,
      team_at_start: teamAtStart.get(playerId) ?? null,
      team_at_end: end,
      result,
      kills: c.kills,
      deaths: c.deaths,
      team_kills: c.team_kills,
      kd: computeKD(c.kills, c.deaths),
      captures: c.captures,
      capblocks: c.capblocks,
      conquests,
      victory,
      victory_bonus: victoryBonus,
      tick_score: tick,
      score: snapshotScore(victory, victoryBonus, c.captures, c.capblocks),
      stats_version: version,
    });
  }

  // --- linhas de Army ------------------------------------------------------
  const teams: RoundTeamStatsRow[] = [];
  for (const team of ["allies", "axis"] as Team[]) {
    const count = players.filter((p) => p.team_at_end === team).length;
    if (count === 0 && winner !== team) continue;
    teams.push({
      round_id: round.id,
      map_session_id: round.map_session_id,
      game_session_id: gameSessionId,
      team,
      result: resultOf(team),
      players: count,
      tick_score: (team === "allies" ? round.allies_tickpoints : round.axis_tickpoints) ?? 0,
      stats_version: version,
    });
  }

  return { players, teams };
}

// ---------------------------------------------------------------------------
// Agregações MAP e DAY
// ---------------------------------------------------------------------------

interface Accum {
  rounds: Set<string>;
  mapSessions: Set<string>;
  rounds_won: number;
  rounds_lost: number;
  rounds_draw: number;
  victory: number;
  victory_bonus: number;
  kills: number;
  deaths: number;
  team_kills: number;
  tick_score: number;
  captures: number;
  capblocks: number;
  conquests: number;
  score: number;
}

function newAccum(): Accum {
  return {
    rounds: new Set(),
    mapSessions: new Set(),
    rounds_won: 0,
    rounds_lost: 0,
    rounds_draw: 0,
    victory: 0,
    victory_bonus: 0,
    kills: 0,
    deaths: 0,
    team_kills: 0,
    tick_score: 0,
    captures: 0,
    capblocks: 0,
    conquests: 0,
    score: 0,
  };
}

function addRound(acc: Accum, r: RoundPlayerStatsRow): void {
  acc.rounds.add(r.round_id);
  acc.mapSessions.add(r.map_session_id);
  if (r.result === "win") acc.rounds_won += 1;
  else if (r.result === "loss") acc.rounds_lost += 1;
  else acc.rounds_draw += 1;
  acc.victory += r.victory;
  acc.victory_bonus += r.victory_bonus;
  acc.kills += r.kills;
  acc.deaths += r.deaths;
  acc.team_kills += r.team_kills;
  acc.tick_score += r.tick_score;
  acc.captures += r.captures;
  acc.capblocks += r.capblocks;
  acc.conquests += r.conquests;
  acc.score += r.score;
}

/** Escopos de Army de uma linha de round: o próprio Army e o total. */
function scopesOf(row: RoundPlayerStatsRow): TeamScope[] {
  return row.team_at_end ? [row.team_at_end, "total"] : ["total"];
}

/** Consolida round → map (jogador). */
export function aggregateMapPlayerStats(
  roundPlayer: RoundPlayerStatsRow[],
  version = STATS_VERSION,
): MapPlayerStatsRow[] {
  const byKey = new Map<string, { row: RoundPlayerStatsRow; scope: TeamScope; acc: Accum }>();
  for (const r of roundPlayer) {
    for (const scope of scopesOf(r)) {
      const key = `${r.map_session_id}|${r.player_id}|${scope}`;
      let entry = byKey.get(key);
      if (!entry) {
        entry = { row: r, scope, acc: newAccum() };
        byKey.set(key, entry);
      }
      addRound(entry.acc, r);
    }
  }

  return [...byKey.values()]
    .map(({ row, scope, acc }) => ({
      map_session_id: row.map_session_id,
      game_session_id: row.game_session_id,
      player_id: row.player_id,
      team: scope,
      rounds_played: acc.rounds.size,
      rounds_won: acc.rounds_won,
      rounds_lost: acc.rounds_lost,
      rounds_draw: acc.rounds_draw,
      victory: acc.victory,
      victory_bonus: acc.victory_bonus,
      kills: acc.kills,
      deaths: acc.deaths,
      team_kills: acc.team_kills,
      tick_score: acc.tick_score,
      captures: acc.captures,
      capblocks: acc.capblocks,
      conquests: acc.conquests,
      kd: computeKD(acc.kills, acc.deaths),
      score: acc.score,
      stats_version: version,
    }))
    .sort((a, b) =>
      `${a.map_session_id}|${a.player_id}|${a.team}`.localeCompare(
        `${b.map_session_id}|${b.player_id}|${b.team}`,
      ),
    );
}

/** Consolida round → day session (jogador), sem ranking. */
export function aggregateGamePlayerStats(
  roundPlayer: RoundPlayerStatsRow[],
  version = STATS_VERSION,
): GamePlayerStatsRow[] {
  const byKey = new Map<string, { row: RoundPlayerStatsRow; scope: TeamScope; acc: Accum }>();
  for (const r of roundPlayer) {
    for (const scope of scopesOf(r)) {
      const key = `${r.game_session_id}|${r.player_id}|${scope}`;
      let entry = byKey.get(key);
      if (!entry) {
        entry = { row: r, scope, acc: newAccum() };
        byKey.set(key, entry);
      }
      addRound(entry.acc, r);
    }
  }

  return [...byKey.values()]
    .map(({ row, scope, acc }) => ({
      game_session_id: row.game_session_id,
      player_id: row.player_id,
      team: scope,
      rounds_played: acc.rounds.size,
      rounds_won: acc.rounds_won,
      rounds_lost: acc.rounds_lost,
      rounds_draw: acc.rounds_draw,
      maps_played: acc.mapSessions.size,
      victory: acc.victory,
      victory_bonus: acc.victory_bonus,
      kills: acc.kills,
      deaths: acc.deaths,
      team_kills: acc.team_kills,
      tick_score: acc.tick_score,
      captures: acc.captures,
      capblocks: acc.capblocks,
      conquests: acc.conquests,
      kd: computeKD(acc.kills, acc.deaths),
      score: acc.score,
      ranking_position: null as number | null,
      ranking_points: null as number | null,
      stats_version: version,
    }))
    .sort((a, b) =>
      `${a.game_session_id}|${a.player_id}|${a.team}`.localeCompare(
        `${b.game_session_id}|${b.player_id}|${b.team}`,
      ),
    );
}

/**
 * Aplica o ranking diário às linhas team = 'total' de cada game session.
 * Empate real (Score, Capturas e K/D iguais) compartilha posição e pontos.
 */
export function applyDailyRanking(rows: GamePlayerStatsRow[]): GamePlayerStatsRow[] {
  const bySession = new Map<string, GamePlayerStatsRow[]>();
  for (const r of rows) {
    if (r.team !== "total") continue;
    const list = bySession.get(r.game_session_id) ?? [];
    list.push(r);
    bySession.set(r.game_session_id, list);
  }

  for (const list of bySession.values()) {
    const sorted = [...list].sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      if (b.captures !== a.captures) return b.captures - a.captures;
      if (b.kd !== a.kd) return b.kd - a.kd;
      return a.player_id.localeCompare(b.player_id);
    });
    let i = 0;
    while (i < sorted.length) {
      let end = i + 1;
      const head = sorted[i];
      if (!head) break;
      while (
        end < sorted.length &&
        sorted[end]?.score === head.score &&
        sorted[end]?.captures === head.captures &&
        sorted[end]?.kd === head.kd
      )
        end += 1;
      const position = i + 1;
      for (const row of sorted.slice(i, end)) {
        row.ranking_position = position;
        row.ranking_points = rankingPoints(position);
      }
      i = end;
    }
  }

  return rows;
}

/** Consolida round → map (Army). */
export function aggregateMapTeamStats(
  roundPlayer: RoundPlayerStatsRow[],
  roundTeam: RoundTeamStatsRow[],
  version = STATS_VERSION,
): MapTeamStatsRow[] {
  const byKey = new Map<string, MapTeamStatsRow>();
  const ensure = (mapSessionId: string, gameSessionId: string, team: Team): MapTeamStatsRow => {
    const key = `${mapSessionId}|${team}`;
    let row = byKey.get(key);
    if (!row) {
      row = {
        map_session_id: mapSessionId,
        game_session_id: gameSessionId,
        team,
        rounds: 0,
        rounds_won: 0,
        rounds_lost: 0,
        rounds_draw: 0,
        kills: 0,
        deaths: 0,
        team_kills: 0,
        captures: 0,
        capblocks: 0,
        conquests: 0,
        tick_score: 0,
        stats_version: version,
      };
      byKey.set(key, row);
    }
    return row;
  };

  for (const t of roundTeam) {
    const row = ensure(t.map_session_id, t.game_session_id, t.team);
    row.rounds += 1;
    if (t.result === "win") row.rounds_won += 1;
    else if (t.result === "loss") row.rounds_lost += 1;
    else row.rounds_draw += 1;
    row.tick_score += t.tick_score;
  }

  for (const p of roundPlayer) {
    if (!p.team_at_end) continue;
    const row = ensure(p.map_session_id, p.game_session_id, p.team_at_end);
    row.kills += p.kills;
    row.deaths += p.deaths;
    row.team_kills += p.team_kills;
    row.captures += p.captures;
    row.capblocks += p.capblocks;
    row.conquests += p.conquests;
  }

  return [...byKey.values()].sort((a, b) =>
    `${a.map_session_id}|${a.team}`.localeCompare(`${b.map_session_id}|${b.team}`),
  );
}

/** Consolida map → day session (Army). */
export function aggregateGameTeamStats(
  mapTeam: MapTeamStatsRow[],
  version = STATS_VERSION,
): GameTeamStatsRow[] {
  const byKey = new Map<string, GameTeamStatsRow>();
  for (const m of mapTeam) {
    const key = `${m.game_session_id}|${m.team}`;
    let row = byKey.get(key);
    if (!row) {
      row = {
        game_session_id: m.game_session_id,
        team: m.team,
        rounds: 0,
        rounds_won: 0,
        rounds_lost: 0,
        rounds_draw: 0,
        kills: 0,
        deaths: 0,
        team_kills: 0,
        captures: 0,
        capblocks: 0,
        conquests: 0,
        tick_score: 0,
        stats_version: version,
      };
      byKey.set(key, row);
    }
    row.rounds += m.rounds;
    row.rounds_won += m.rounds_won;
    row.rounds_lost += m.rounds_lost;
    row.rounds_draw += m.rounds_draw;
    row.kills += m.kills;
    row.deaths += m.deaths;
    row.team_kills += m.team_kills;
    row.captures += m.captures;
    row.capblocks += m.capblocks;
    row.conquests += m.conquests;
    row.tick_score += m.tick_score;
  }
  return [...byKey.values()].sort((a, b) =>
    `${a.game_session_id}|${a.team}`.localeCompare(`${b.game_session_id}|${b.team}`),
  );
}

// ---------------------------------------------------------------------------
// Motor completo
// ---------------------------------------------------------------------------

/** Gera os seis conjuntos de snapshot a partir dos dados reconstruídos. */
export function buildSnapshots(input: SnapshotInput, version = STATS_VERSION): SnapshotResult {
  const sessionIds = new Set(input.gameSessions.map((s) => s.id));
  if (input.mapSessions.some((m) => !sessionIds.has(m.game_session_id))) throw new Error("Mapa fora do escopo da sessão.");
  const gameSessionByMapSession = new Map(input.mapSessions.map((m) => [m.id, m.game_session_id]));
  const playerIndex = buildPlayerIndex(input.players);

  const participationsByRound = new Map<string, SnapParticipationRow[]>();
  for (const p of input.participations) {
    const list = participationsByRound.get(p.round_id) ?? [];
    list.push(p);
    participationsByRound.set(p.round_id, list);
  }

  const eventsByRound = new Map<string, StatsEventRow[]>();
  for (const e of input.events) {
    if (!e.round_id) continue;
    const list = eventsByRound.get(e.round_id) ?? [];
    list.push(e);
    eventsByRound.set(e.round_id, list);
  }

  const conquerorsByRound = new Map<string, Set<string>>();
  for (const c of input.conquerors) {
    const set = conquerorsByRound.get(c.round_id) ?? new Set<string>();
    set.add(c.player_id);
    conquerorsByRound.set(c.round_id, set);
  }

  const roundPlayer: RoundPlayerStatsRow[] = [];
  const roundTeam: RoundTeamStatsRow[] = [];

  const rounds = [...input.rounds].sort((a, b) => a.id.localeCompare(b.id));
  for (const round of rounds) {
    const gameSessionId = gameSessionByMapSession.get(round.map_session_id);
    if (!gameSessionId) throw new Error("Rodada fora do escopo dos mapas.");
    const snap = buildRoundSnapshot({
      round,
      gameSessionId,
      participations: participationsByRound.get(round.id) ?? [],
      events: eventsByRound.get(round.id) ?? [],
      conquerorPlayerIds: conquerorsByRound.get(round.id) ?? new Set<string>(),
      playerIndex,
      version,
    });
    roundPlayer.push(...snap.players);
    roundTeam.push(...snap.teams);
  }

  const mapPlayer = aggregateMapPlayerStats(roundPlayer, version);
  const mapTeam = aggregateMapTeamStats(roundPlayer, roundTeam, version);
  const gamePlayer = applyDailyRanking(aggregateGamePlayerStats(roundPlayer, version));
  const gameTeam = aggregateGameTeamStats(mapTeam, version);

  const result = { roundPlayer, roundTeam, mapPlayer, mapTeam, gamePlayer, gameTeam };
  validateTeamSnapshots(result, version);
  return { ...result, diagnostics: buildSnapshotDiagnostics(input, result, version) };
}

/** Totais agregados úteis para validação/consistência. */
export function summarizeSnapshots(result: SnapshotResult) {
  const sum = (key: keyof RoundPlayerStatsRow) =>
    result.roundPlayer.reduce((acc, r) => acc + (r[key] as number), 0);
  return {
    round_player_rows: result.roundPlayer.length,
    round_team_rows: result.roundTeam.length,
    map_player_rows: result.mapPlayer.length,
    map_team_rows: result.mapTeam.length,
    game_player_rows: result.gamePlayer.length,
    game_team_rows: result.gameTeam.length,
    consolidation: Object.fromEntries((["round", "map", "game"] as const).map((scope) => [scope, Object.fromEntries((["complete", "partial", "inconclusive"] as const).map((status) => [status, result.diagnostics.filter((d) => d.scope === scope && d.status === status).length]))])),
    kills: sum("kills"),
    deaths: sum("deaths"),
    team_kills: sum("team_kills"),
    captures: sum("captures"),
    capblocks: sum("capblocks"),
    conquests: sum("conquests"),
    victory: sum("victory"),
    victory_bonus: sum("victory_bonus"),
    tick_score: sum("tick_score"),
  };
}
