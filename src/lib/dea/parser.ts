import type { EventType, ParsedEvent } from './types';
import { normalizePlayerToken, normalizeTeam } from './normalize';

const TIMESTAMP_REGEX = /^L (\d{2}\/\d{2}\/\d{4}) - (\d{2}:\d{2}:\d{2}): (.*)$/;

type EventExtra = { [K in keyof ParsedEvent]?: ParsedEvent[K] | undefined };

function build(
  timestamp: string,
  source_line_number: number,
  type: EventType,
  raw_line: string,
  extra: EventExtra = {},
): ParsedEvent {
  const out: any = { timestamp, type, raw_line, source_line_number };
  for (const [k, v] of Object.entries(extra)) {
    if (v !== undefined) out[k] = v;
  }
  return out as ParsedEvent;
}

export function parseLogLine(line: string, sourceLineNumber?: number): ParsedEvent | null {
  const match = line.match(TIMESTAMP_REGEX);
  if (!match || !match[1] || !match[2] || !match[3]) return null;

  const dateStr = match[1];
  const timeStr = match[2];
  const content = match[3];

  // Aviso administrativo do servidor: descartado antes de qualquer normalização.
  if (isServerRestartNotice(content)) return null;

  const [m, d, y] = dateStr.split('/');
  // Horário local do servidor de jogo (UTC-3): armazenar com offset -03:00, não UTC (Z).
  const timestamp = `${y}-${m}-${d}T${timeStr}-03:00`;
  const ln = sourceLineNumber ?? 0;

  // ---- Map ----------------------------------------------------------------
  const mapMatch = content.match(/^(?:Started|Loading) map "([^"]+)"/);
  if (mapMatch && mapMatch[1]) {
    return build(timestamp, ln, 'Map_Load', line, { metadata: { map: mapMatch[1] } });
  }

  // ---- Round lifecycle ----------------------------------------------------
  if (content.includes('World triggered "Round_Start"')) {
    return build(timestamp, ln, 'Round_Start', line);
  }

  const winMatch = content.match(/Team "(Allies|Axis)" triggered "round_win"/);
  if (winMatch && winMatch[1]) {
    return build(timestamp, ln, 'round_win', line, { team: normalizeTeam(winMatch[1]) });
  }

  const gameOver = content.match(/World triggered "Game_Over" reason "([^"]*)"/);
  if (gameOver) {
    const reason = gameOver[1] || '';
    const type: EventType = /time limit/i.test(reason) ? 'Reached_Time_Limit' : 'Game_Over';
    return build(timestamp, ln, type, line, { metadata: { reason } });
  }

  // ---- Team score events --------------------------------------------------
  // tick_score: qualquer equipe, inclusive "Unassigned"; totalscore/numplayers opcionais.
  const tick = content.match(
    /Team "([^"]+)" triggered "tick_score"(?: \(score "(-?\d+)"\))?(?: \(totalscore "(-?\d+)"\))?(?: \(numplayers "(\d+)"\))?/,
  );
  if (tick && tick[1]) {
    return build(timestamp, ln, 'Tick_Score', line, {
      team: normalizeTeam(tick[1]),
      value: tick[2] !== undefined ? parseInt(tick[2], 10) : undefined,
      total_value: tick[3] !== undefined ? parseInt(tick[3], 10) : undefined,
      metadata: {
        team_raw: tick[1],
        numplayers: tick[4] !== undefined ? parseInt(tick[4], 10) : null,
      },
    });
  }

  const scores = content.match(/Team "(Allies|Axis)" triggered "team_scores" \(roundswon "(-?\d+)"\) \(tickpoints "(-?\d+)"\)(?: \(numplayers "(\d+)"\))?/);
  if (scores && scores[1]) {
    return build(timestamp, ln, 'Team_Scores', line, {
      team: normalizeTeam(scores[1]),
      value: parseInt(scores[2] || '0', 10),
      total_value: parseInt(scores[3] || '0', 10),
      metadata: { numplayers: scores[4] ? parseInt(scores[4], 10) : null },
    });
  }

  // ---- Capture (team-level; extrai todos os jogadores dos tokens (player "..."))
  const capMatch = content.match(/^Team "(Allies|Axis)" triggered "captured_loc" \(flagindex "(\d+)"\) \(flagname "([^"]*)"\)/);
  if (capMatch && capMatch[1]) {
    const numPlayersMatch = content.match(/\(numplayers "(\d+)"\)/);
    const numplayers = numPlayersMatch ? parseInt(numPlayersMatch[1] || '0', 10) : null;

    const playerTokens: string[] = [];
    const playerRegex = /\(player "([^"]*)"\)/g;
    let pm: RegExpExecArray | null;
    while ((pm = playerRegex.exec(content)) !== null) {
      if (pm[1]) playerTokens.push(pm[1]);
    }

    const capturePlayers = playerTokens
      .map((t) => normalizePlayerToken(t))
      .filter((p): p is import('./normalize').NormalizedPlayer => p !== null);

    return build(timestamp, ln, 'Capture', line, {
      team: normalizeTeam(capMatch[1]),
      flag_name: capMatch[3] || undefined,
      metadata: {
        flag_index: parseInt(capMatch[2] || '0', 10),
        player_identified: capturePlayers.length > 0,
        numplayers,
        capture_players: capturePlayers.map((p) => ({
          nickname: p.nickname,
          steam_id: p.steam_id,
          team: p.team,
          slot: p.slot,
          raw_token: p.raw_token,
        })),
      },
    });
  }

  // ---- Player-scoped events ----------------------------------------------
  const killMatch = content.match(/^"(.+?<\d+><[^>]*><[^>]*>)" killed "(.+?<\d+><[^>]*><[^>]*>)" with "([^"]*)"/);
  if (killMatch) {
    const player = normalizePlayerToken(killMatch[1] || '');
    const target = normalizePlayerToken(killMatch[2] || '');
    return build(timestamp, ln, 'Kill', line, {
      player: player || undefined,
      player_name: player?.nickname,
      team: player?.team,
      target: target || undefined,
      target_name: target?.nickname,
      metadata: { weapon: killMatch[3] },
    });
  }

  // ---- Suicide: jogador se mata (killer NULL, jogador é a vítima) ---------
  const suicide = content.match(/^"(.+?<\d+><[^>]*><[^>]*>)" committed suicide with "([^"]*)"/);
  if (suicide) {
    const victim = normalizePlayerToken(suicide[1] || '');
    return build(timestamp, ln, 'Suicide', line, {
      target: victim || undefined,
      target_name: victim?.nickname,
      team: victim?.team,
      metadata: { weapon: suicide[2], killer: null },
    });
  }

  const triggeredAgainst = content.match(/^"(.+?<\d+><[^>]*><[^>]*>)" triggered "(domination|revenge)" against "(.+?<\d+><[^>]*><[^>]*>)"/);
  if (triggeredAgainst) {
    const player = normalizePlayerToken(triggeredAgainst[1] || '');
    const target = normalizePlayerToken(triggeredAgainst[3] || '');
    const type: EventType = triggeredAgainst[2] === 'domination' ? 'Domination' : 'Revenge';
    return build(timestamp, ln, type, line, {
      player: player || undefined,
      player_name: player?.nickname,
      team: player?.team,
      target: target || undefined,
      target_name: target?.nickname,
      metadata: { sub: triggeredAgainst[2] },
    });
  }

  const joinTeam = content.match(/^"(.+?<\d+><[^>]*><[^>]*>)" joined team "([^"]*)"/);
  if (joinTeam) {
    const player = normalizePlayerToken(joinTeam[1] || '');
    return build(timestamp, ln, 'Player_JoinTeam', line, {
      player: player || undefined,
      player_name: player?.nickname,
      team: normalizeTeam(joinTeam[2]),
      metadata: { from_team: player?.team, to_team: joinTeam[2] },
    });
  }

  const changedRole = content.match(/^"(.+?<\d+><[^>]*><[^>]*>)" changed role to "([^"]*)"/);
  if (changedRole) {
    const player = normalizePlayerToken(changedRole[1] || '');
    return build(timestamp, ln, 'Player_ChangeRole', line, {
      player: player || undefined,
      player_name: player?.nickname,
      team: player?.team,
      metadata: { role: changedRole[2] },
    });
  }

  // ---- Capblock: jogador bloqueia captura inimiga --------------------------
  const capblock = content.match(/^"(.+?<\d+><[^>]*><[^>]*>)" triggered "capblock" \(flagindex "(\d+)"\) \(flagname "([^"]*)"\)/);
  if (capblock) {
    const player = normalizePlayerToken(capblock[1] || '');
    return build(timestamp, ln, 'Capblock', line, {
      player: player || undefined,
      player_name: player?.nickname,
      team: player?.team,
      flag_name: capblock[3] || undefined,
      metadata: { flag_index: parseInt(capblock[2] || '0', 10) },
    });
  }

  // ---- Mapas de bomba ------------------------------------------------------
  // Reconhecidos e preservados em round_events, na ordem física do log.
  // NÃO geram kills, capturas, bloqueios nem qualquer outra estatística.
  const BOMB_EVENTS: { trigger: string; type: EventType }[] = [
    { trigger: 'bomb_plant', type: 'Bomb_Plant' },
    { trigger: 'bomb_defuse', type: 'Bomb_Defuse' },
    { trigger: 'captured_loc', type: 'Captured_Loc' },
    { trigger: 'kill_planter', type: 'Kill_Planter' },
    { trigger: 'kill_defuser', type: 'Kill_Defuser' },
  ];
  for (const bomb of BOMB_EVENTS) {
    const re = new RegExp(
      `^"(.+?<\\d+><[^>]*><[^>]*>)" triggered "${bomb.trigger}"` +
        `(?: against "(.+?<\\d+><[^>]*><[^>]*>)")?` +
        `(?: \\(flagindex "(\\d+)"\\))?(?: \\(flagname "([^"]*)"\\))?`,
    );
    const m = content.match(re);
    if (!m) continue;
    const player = normalizePlayerToken(m[1] || '');
    const target = m[2] ? normalizePlayerToken(m[2]) : null;
    return build(timestamp, ln, bomb.type, line, {
      player: player || undefined,
      player_name: player?.nickname,
      team: player?.team,
      target: target || undefined,
      target_name: target?.nickname,
      flag_name: m[4] || undefined,
      metadata: {
        trigger: bomb.trigger,
        flag_index: m[3] !== undefined ? parseInt(m[3], 10) : null,
        statistical_impact: false,
      },
    });
  }

  // ---- Chat (geral / equipe) ----------------------------------------------
  const sayTeam = content.match(/^"(.+?<\d+><[^>]*><[^>]*>)" say_team "([^"]*)"/);
  if (sayTeam) {
    const player = normalizePlayerToken(sayTeam[1] || '');
    return build(timestamp, ln, 'Chat_Team', line, {
      player: player || undefined,
      player_name: player?.nickname,
      team: player?.team,
      metadata: { message: sayTeam[2], scope: 'team' },
    });
  }

  const say = content.match(/^"(.+?<\d+><[^>]*><[^>]*>)" say "([^"]*)"/);
  if (say) {
    const player = normalizePlayerToken(say[1] || '');
    return build(timestamp, ln, 'Chat', line, {
      player: player || undefined,
      player_name: player?.nickname,
      team: player?.team,
      metadata: { message: say[2], scope: 'all' },
    });
  }

  const entered = content.match(/^"(.+?<\d+><[^>]*><[^>]*>)" entered the game/);
  if (entered) {
    const player = normalizePlayerToken(entered[1] || '');
    return build(timestamp, ln, 'Player_Entered', line, {
      player: player || undefined,
      player_name: player?.nickname,
      team: player?.team,
    });
  }

  const connected = content.match(/^"(.+?<\d+><[^>]*><[^>]*>)" connected/);
  if (connected) {
    const player = normalizePlayerToken(connected[1] || '');
    return build(timestamp, ln, 'Player_Connect', line, {
      player: player || undefined,
      player_name: player?.nickname,
      team: player?.team,
    });
  }

  const disconnected = content.match(/^"(.+?<\d+><[^>]*><[^>]*>)" disconnected/);
  if (disconnected) {
    const player = normalizePlayerToken(disconnected[1] || '');
    return build(timestamp, ln, 'Player_Disconnect', line, {
      player: player || undefined,
      player_name: player?.nickname,
      team: player?.team,
    });
  }

  // ---- Falha de conexão com a Steam (técnico, sem impacto estatístico) -----
  const steamError = content.match(
    /^Could not establish connection to Steam servers\.?(?: \(Result = (-?\d+)\))?/i,
  );
  if (steamError) {
    return build(timestamp, ln, 'Steam_Connection_Error', line, {
      metadata: {
        reason: 'steam_connection_error',
        result: steamError[1] !== undefined ? parseInt(steamError[1], 10) : null,
        statistical_impact: false,
        content,
      },
    });
  }

  const technical = technicalReason(content);
  if (technical) {
    return build(timestamp, ln, 'Technical', line, { metadata: { reason: technical, content } });
  }

  return build(timestamp, ln, 'UNKNOWN_EVENT', line, { metadata: { content } });
}

/**
 * Aviso de atualização/reinicialização do servidor. Não é ação de jogo:
 * a linha é ignorada por inteiro (sem evento normalizado, técnico ou desconhecido).
 * Só a mensagem exata é aceita; espaços nas pontas são tolerados.
 */
const SERVER_RESTART_NOTICE =
  'Your server needs to be restarted in order to receive the latest update.';

export function isServerRestartNotice(content: string): boolean {
  return content.trim() === SERVER_RESTART_NOTICE;
}

/** Linhas técnicas conhecidas do servidor — reconhecidas, mas fora de round_events. */
const TECHNICAL_PATTERNS: { reason: string; test: RegExp }[] = [
  { reason: 'server_cvar', test: /^server_cvar:/i },
  { reason: 'server_cvar', test: /^"[^"]*" = "[^"]*"$/ },
  { reason: 'server_cvars_block', test: /^server cvars (start|end)/i },
  { reason: 'log_file', test: /^Log file (started|closed)/i },
  { reason: 'steam_validation', test: /STEAM USERID validated/i },
  { reason: 'steam', test: /^(Connection to Steam servers|Assigned anonymous gameserver Steam ID|VAC secure mode|Public IP to Steam)/i },
  { reason: 'steam', test: /Public IP to Steam is/i },
  { reason: 'plugins', test: /^\[META\]/ },
  { reason: 'vscript', test: /VSCRIPT|^Script not found/i },
  { reason: 'server_config', test: /^Executing dedicated server config/i },
  { reason: 'rcon', test: /^rcon from/i },
  { reason: 'server_message', test: /^(Server say|Server cvar|Started map|Loading map)/i },
];

export function technicalReason(content: string): string | null {
  const c = content.trim();
  for (const p of TECHNICAL_PATTERNS) if (p.test.test(c)) return p.reason;
  return null;
}

/** Tipos preservados em round_events (gameplay/estruturais). */
export function isPersistableEvent(type: ParsedEvent['type']): boolean {
  return type !== 'Technical' && type !== 'UNKNOWN_EVENT';
}

/**
 * Team_Scores: o log rotula ambos os registros do par como Team "Allies".
 * A equipe é determinada pela POSIÇÃO dentro do par, na ordem física:
 * 1º = allies, 2º = axis. Aplicado sobre a lista já ordenada fisicamente.
 */
export function applyTeamScoresPairing(events: ParsedEvent[]): ParsedEvent[] {
  let position = 0;
  for (const event of events) {
    if (event.type === 'Team_Scores') {
      event.team = position % 2 === 0 ? 'allies' : 'axis';
      position++;
    } else if (event.type !== 'Technical' && event.type !== 'UNKNOWN_EVENT') {
      position = 0;
    }
  }
  return events;
}

export function parseLogContent(content: string): ParsedEvent[] {
  const events = content
    .split(/\r?\n/)
    .map((line, idx) => parseLogLine(line, idx + 1))
    .filter((e): e is ParsedEvent => e !== null);
  return applyTeamScoresPairing(events);
}
