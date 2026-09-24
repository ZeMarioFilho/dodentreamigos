/**
 * DEA — ETAPA 3D
 * Motor central de estatísticas (funções PURAS, sem acesso ao banco).
 *
 * Fonte única da lógica de cálculo estatístico do DEA. Nenhuma tela, rota ou
 * componente deve reimplementar estas regras.
 *
 * Regras oficiais implementadas aqui:
 *  - Vitória / Vitória Bônus: lidas da reconstrução persistida
 *    (round_player_participation.victory / victory_bonus). NÃO recalculadas.
 *  - Captura: +1 para CADA jogador em metadata.capture_players de CADA evento
 *    Capture válido do round. Sem capture_players, ninguém é creditado
 *    (mesmo comportamento do sistema validado: player_identified = false).
 *  - Conquistador: derivado exclusivamente de map_round_conquerors.
 *  - Bloqueio: eventos Capblock, creditados ao player_id do evento.
 *  - Kill / Morte / Team Kill: eventos Kill, classificados pela equipe do
 *    round (participação reconstruída); Suicide não gera crédito algum.
 *  - K/D: kills / mortes; mortes = 0 → K/D = kills. Sempre a partir de totais.
 *  - Score: ((vitórias + vitória bônus) * 1000) + capturas + bloqueios.
 *  - Ranking diário: Score DESC → Capturas DESC → K/D DESC.
 *  - Pontos: 1→11, 2→9, 3→7, 4→5, 5→4, 6→3, 7→2, 8+→1.
 */

// ---------------------------------------------------------------------------
// Tipos de entrada (linhas já carregadas do banco pela camada de dados)
// ---------------------------------------------------------------------------

export type TeamSide = "allies" | "axis";

/** Um dia de jogo. */
export interface StatsGameSessionRow {
  id: string;
  game_date: string;
}

/** Um mapa jogado dentro de um dia. */
export interface StatsMapSessionRow {
  id: string;
  game_session_id: string;
  map_id: string;
}

/** Round reconstruído. */
export interface StatsRoundRow {
  id: string;
  map_session_id: string;
  round_number: number;
  winner_team: "allies" | "axis" | "draw" | null;
}

/** Participação reconstruída (fonte oficial de vitória / vitória bônus). */
export interface StatsParticipationRow {
  round_id: string;
  player_id: string;
  team: string | null;
  /** Estado final reconstruído; quando informado, prevalece sobre `team`. */
  team_at_end?: string | null;
  team_at_win?: string | null;
  participated?: boolean | null;
  victory: boolean;
  victory_bonus: boolean;
}

/** Evento persistido, já vinculado a um round pela reconstrução. */
export interface StatsEventRow {
  id: number;
  round_id: string | null;
  event_type: string;
  player_id: string | null;
  target_player_id: string | null;
  team: string | null;
  metadata: unknown;
}

/** Conquistador derivado oficialmente pela reconstrução. */
export interface StatsConquerorRow {
  round_id: string;
  player_id: string;
}

/** Identidade do jogador. */
export interface StatsPlayerRow {
  id: string;
  nickname: string;
  steam_id: string | null;
}

/** Entrada completa do motor. */
export interface StatsInput {
  gameSessions: StatsGameSessionRow[];
  mapSessions: StatsMapSessionRow[];
  rounds: StatsRoundRow[];
  participations: StatsParticipationRow[];
  events: StatsEventRow[];
  conquerors: StatsConquerorRow[];
  players: StatsPlayerRow[];
}

// ---------------------------------------------------------------------------
// Tipos de saída
// ---------------------------------------------------------------------------

export interface PlayerStats {
  player_id: string;
  nickname: string;
  steam_id: string | null;
  /** +1 por round vencido (composição congelada no round_win). */
  victories: number;
  /** Vitórias em que a equipe vencedora era menor que a perdedora. */
  victory_bonus: number;
  /** Cada evento Capture credita todos os capture_players. */
  captures: number;
  /** Eventos Capblock. */
  capblocks: number;
  /** map_round_conquerors (último Capture antes do round_win). */
  conquerors: number;
  /** Kills contra adversários (team kills NÃO entram aqui). */
  kills: number;
  /** Mortes por Kill adversário ou por team kill. Suicide não conta. */
  deaths: number;
  /** Kills contra a própria equipe. */
  team_kills: number;
  /** kills / deaths; deaths = 0 → kills. Valor real, sem arredondamento. */
  kd: number;
  /** Mapas distintos (map_id) em que houve participação. */
  maps_played: number;
  /** Rounds em que houve participação reconstruída. */
  round_participations: number;
  /** ((victories + victory_bonus) * 1000) + captures + capblocks */
  score: number;
}

export interface RankingEntry {
  stats: PlayerStats;
  /** Posição oficial (1-based). Empates compartilham a mesma posição. */
  position: number;
  /** true quando outro jogador empata em Score, Capturas e K/D. */
  tied: boolean;
  /** Pontos do ranking diário derivados da posição. */
  ranking_points: number;
}

export interface RankingResult {
  entries: RankingEntry[];
  /** Grupos de empate absoluto (Score + Capturas + K/D) para futura regra. */
  unresolvedTies: string[][];
}

// ---------------------------------------------------------------------------
// Escopo
// ---------------------------------------------------------------------------

/** Normaliza o escopo de sessões: remove duplicatas e ordena por data/id. */
export function normalizeSessions(sessions: StatsGameSessionRow[]): StatsGameSessionRow[] {
  const byId = new Map<string, StatsGameSessionRow>();
  for (const s of sessions) if (!byId.has(s.id)) byId.set(s.id, s);
  return Array.from(byId.values()).sort((a, b) =>
    a.game_date === b.game_date ? a.id.localeCompare(b.id) : a.game_date.localeCompare(b.game_date),
  );
}

export interface RoundScope {
  sessionIds: Set<string>;
  mapSessionIds: Set<string>;
  roundIds: Set<string>;
  /** round_id → map_id (para Mapas Jogados). */
  mapIdByRound: Map<string, string>;
  rounds: StatsRoundRow[];
}

/**
 * Determina quais rounds pertencem ao escopo informado.
 * Não consulta o banco: opera apenas sobre os dados recebidos.
 */
export function resolveRoundScope(
  sessions: StatsGameSessionRow[],
  mapSessions: StatsMapSessionRow[],
  rounds: StatsRoundRow[],
): RoundScope {
  const sessionIds = new Set(normalizeSessions(sessions).map((s) => s.id));
  const mapIdByMapSession = new Map<string, string>();
  const mapSessionIds = new Set<string>();
  for (const ms of mapSessions) {
    if (!sessionIds.has(ms.game_session_id)) continue;
    mapSessionIds.add(ms.id);
    mapIdByMapSession.set(ms.id, ms.map_id);
  }

  const roundIds = new Set<string>();
  const mapIdByRound = new Map<string, string>();
  const scopedRounds: StatsRoundRow[] = [];
  for (const r of rounds) {
    if (!mapSessionIds.has(r.map_session_id)) continue;
    roundIds.add(r.id);
    scopedRounds.push(r);
    const mapId = mapIdByMapSession.get(r.map_session_id);
    if (mapId) mapIdByRound.set(r.id, mapId);
  }

  return { sessionIds, mapSessionIds, roundIds, mapIdByRound, rounds: scopedRounds };
}

// ---------------------------------------------------------------------------
// Agregações
// ---------------------------------------------------------------------------

export interface ParticipationAggregate {
  participations: number;
  victories: number;
  victoryBonus: number;
  mapIds: Set<string>;
}

/** Equipe de cada jogador em cada round (base para classificar Team Kill). */
export type RoundTeams = Map<string, Map<string, string>>;

export interface ParticipationAggregation {
  byPlayer: Map<string, ParticipationAggregate>;
  roundTeams: RoundTeams;
}

/** Agrega round_player_participation: participações, vitórias e mapas jogados. */
export function aggregateParticipation(
  participations: StatsParticipationRow[],
  scope: RoundScope,
): ParticipationAggregation {
  const byPlayer = new Map<string, ParticipationAggregate>();
  const roundTeams: RoundTeams = new Map();

  for (const p of participations) {
    if (!scope.roundIds.has(p.round_id)) continue;

    // Army efetivo no encerramento: spectator/unknown explícitos = sem equipe.
    const effTeam =
      p.team_at_win != null ? p.team_at_win : p.team_at_end != null ? p.team_at_end : p.team;
    if (effTeam === "allies" || effTeam === "axis") {
      let teams = roundTeams.get(p.round_id);
      if (!teams) {
        teams = new Map();
        roundTeams.set(p.round_id, teams);
      }
      teams.set(p.player_id, effTeam);
    }

    if (p.participated === false) continue;

    let agg = byPlayer.get(p.player_id);
    if (!agg) {
      agg = { participations: 0, victories: 0, victoryBonus: 0, mapIds: new Set() };
      byPlayer.set(p.player_id, agg);
    }
    agg.participations += 1;
    if (p.victory) agg.victories += 1;
    if (p.victory_bonus) agg.victoryBonus += 1;
    const mapId = scope.mapIdByRound.get(p.round_id);
    if (mapId) agg.mapIds.add(mapId);
  }

  return { byPlayer, roundTeams };
}

export interface EventAggregate {
  captures: number;
  capblocks: number;
  kills: number;
  deaths: number;
  teamKills: number;
}

function emptyEventAggregate(): EventAggregate {
  return { captures: 0, capblocks: 0, kills: 0, deaths: 0, teamKills: 0 };
}

interface CapturePlayerMeta {
  nickname?: string | null;
  steam_id?: string | null;
}

/** Chave estável de identidade usada pelo parser/reconstruct. */
export function identityKey(steamId: string | null | undefined, nickname: string | null | undefined): string | null {
  if (steamId) return `steam:${steamId}`;
  if (nickname) return `nick:${nickname}`;
  return null;
}

/** Índice identidade → player_id, construído a partir da tabela players. */
export function buildPlayerIndex(players: StatsPlayerRow[]): Map<string, string> {
  const index = new Map<string, string>();
  for (const p of players) {
    if (p.steam_id) index.set(`steam:${p.steam_id}`, p.id);
    index.set(`nick:${p.nickname}`, p.id);
  }
  return index;
}

function capturePlayersOf(metadata: unknown): CapturePlayerMeta[] {
  if (!metadata || typeof metadata !== "object") return [];
  const list = (metadata as { capture_players?: unknown }).capture_players;
  return Array.isArray(list) ? (list as CapturePlayerMeta[]) : [];
}

/**
 * Agrega round_events: Capturas, Bloqueios, Kills, Mortes e Team Kills.
 * Suicide é ignorado por regra oficial. A associação evento→round usa o
 * round_id persistido pela reconstrução.
 */
export function aggregateEvents(
  events: StatsEventRow[],
  scope: RoundScope,
  roundTeams: RoundTeams,
  playerIndex: Map<string, string>,
): Map<string, EventAggregate> {
  const byPlayer = new Map<string, EventAggregate>();
  const get = (playerId: string): EventAggregate => {
    let agg = byPlayer.get(playerId);
    if (!agg) {
      agg = emptyEventAggregate();
      byPlayer.set(playerId, agg);
    }
    return agg;
  };

  for (const e of events) {
    if (!e.round_id || !scope.roundIds.has(e.round_id)) continue;
    const teams = roundTeams.get(e.round_id);

    switch (e.event_type) {
      case "Capture": {
        // Todo Capture válido credita TODOS os capture_players.
        for (const cp of capturePlayersOf(e.metadata)) {
          const key = identityKey(cp.steam_id ?? null, cp.nickname ?? null);
          const playerId = key ? playerIndex.get(key) : undefined;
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
          const killerTeam = (killer && teams?.get(killer)) || e.team || null;
          const victimTeam = victim ? teams?.get(victim) ?? null : null;
          const sameTeam =
            killerTeam !== null &&
            victimTeam !== null &&
            killerTeam === victimTeam &&
            (killerTeam === "allies" || killerTeam === "axis");
          if (sameTeam) get(killer).teamKills += 1;
          else get(killer).kills += 1;
        }
        break;
      }
      // Suicide: reconhecido, mas sem crédito estatístico algum.
      default:
        break;
    }
  }

  return byPlayer;
}

/** Agrega map_round_conquerors por jogador dentro do escopo. */
export function countConquerors(
  conquerors: StatsConquerorRow[],
  scope: RoundScope,
): Map<string, number> {
  const byPlayer = new Map<string, number>();
  for (const c of conquerors) {
    if (!scope.roundIds.has(c.round_id)) continue;
    byPlayer.set(c.player_id, (byPlayer.get(c.player_id) ?? 0) + 1);
  }
  return byPlayer;
}

// ---------------------------------------------------------------------------
// Fórmulas
// ---------------------------------------------------------------------------

/** Score = ((vitórias + vitória bônus) * 1000) + capturas + bloqueios. */
export function computeScore(input: {
  victories: number;
  victoryBonus: number;
  captures: number;
  capblocks: number;
}): number {
  return (input.victories + input.victoryBonus) * 1000 + input.captures + input.capblocks;
}

/** K/D a partir de totais. Sem divisão por zero; sem arredondamento. */
export function computeKD(kills: number, deaths: number): number {
  return deaths === 0 ? kills : kills / deaths;
}

/** Pontos do ranking diário por posição. */
export function rankingPoints(position: number): number {
  switch (position) {
    case 1:
      return 11;
    case 2:
      return 9;
    case 3:
      return 7;
    case 4:
      return 5;
    case 5:
      return 4;
    case 6:
      return 3;
    case 7:
      return 2;
    default:
      return position >= 8 ? 1 : 0;
  }
}

// ---------------------------------------------------------------------------
// Motor central
// ---------------------------------------------------------------------------

/**
 * Combina participação, eventos, conquistadores, vitórias, score e K/D.
 * Função pura: não acessa Supabase, recebe todos os dados já carregados.
 */
export function computePlayerStats(input: StatsInput): PlayerStats[] {
  const scope = resolveRoundScope(input.gameSessions, input.mapSessions, input.rounds);
  const { byPlayer: participation, roundTeams } = aggregateParticipation(input.participations, scope);
  const playerIndex = buildPlayerIndex(input.players);
  const events = aggregateEvents(input.events, scope, roundTeams, playerIndex);
  const conquerors = countConquerors(input.conquerors, scope);

  const playerById = new Map(input.players.map((p) => [p.id, p]));
  const ids = new Set<string>([...participation.keys(), ...events.keys(), ...conquerors.keys()]);

  const out: PlayerStats[] = [];
  for (const id of ids) {
    const part = participation.get(id);
    const ev = events.get(id) ?? emptyEventAggregate();
    const info = playerById.get(id);
    const victories = part?.victories ?? 0;
    const victoryBonus = part?.victoryBonus ?? 0;

    out.push({
      player_id: id,
      nickname: info?.nickname ?? id,
      steam_id: info?.steam_id ?? null,
      victories,
      victory_bonus: victoryBonus,
      captures: ev.captures,
      capblocks: ev.capblocks,
      conquerors: conquerors.get(id) ?? 0,
      kills: ev.kills,
      deaths: ev.deaths,
      team_kills: ev.teamKills,
      kd: computeKD(ev.kills, ev.deaths),
      maps_played: part?.mapIds.size ?? 0,
      round_participations: part?.participations ?? 0,
      score: computeScore({
        victories,
        victoryBonus,
        captures: ev.captures,
        capblocks: ev.capblocks,
      }),
    });
  }

  return out;
}

// ---------------------------------------------------------------------------
// Ordenação e ranking
// ---------------------------------------------------------------------------

/**
 * Comparador oficial: Score DESC → Capturas DESC → K/D DESC.
 * Retorna 0 em empate absoluto (nenhum quarto critério de negócio).
 */
export function comparePlayerStats(a: PlayerStats, b: PlayerStats): number {
  if (b.score !== a.score) return b.score - a.score;
  if (b.captures !== a.captures) return b.captures - a.captures;
  if (b.kd !== a.kd) return b.kd - a.kd;
  return 0;
}

/**
 * Ordena e atribui posições/pontos.
 *
 * Empate absoluto (Score, Capturas e K/D iguais) compartilha a MESMA posição
 * e os MESMOS pontos — nenhum jogador recebe vantagem arbitrária. A ordem de
 * exibição dentro do grupo empatado é estabilizada por player_id apenas para
 * tornar a função determinística; isso não é um critério de negócio. Os grupos
 * ficam listados em `unresolvedTies` para uma futura regra adicional.
 */
export function rankPlayers(stats: PlayerStats[]): RankingResult {
  const sorted = [...stats].sort((a, b) => {
    const byRule = comparePlayerStats(a, b);
    if (byRule !== 0) return byRule;
    return a.player_id.localeCompare(b.player_id); // apenas determinismo
  });

  const entries: RankingEntry[] = [];
  const unresolvedTies: string[][] = [];
  let index = 0;

  while (index < sorted.length) {
    let end = index + 1;
    while (end < sorted.length && comparePlayerStats(sorted[index]!, sorted[end]!) === 0) end++;
    const position = index + 1;
    const group = sorted.slice(index, end);
    const tied = group.length > 1;
    if (tied) unresolvedTies.push(group.map((g) => g.player_id));
    for (const s of group) {
      entries.push({ stats: s, position, tied, ranking_points: rankingPoints(position) });
    }
    index = end;
  }

  return { entries, unresolvedTies };
}

/** Ranking diário de uma sessão/dia a partir dos dados já carregados. */
export function computeSessionRanking(input: StatsInput): RankingResult {
  return rankPlayers(computePlayerStats(input));
}
