/**
 * DEA — FASE 2A.2
 * Motor puro de reconstrução de rounds, composição de equipes e participação.
 *
 * Regras (não alterar sem revisão):
 *  - Todo Round_Start inicia um round e abre a janela de associação de eventos.
 *  - round_win define winner_team = allies|axis e status = completed, mas NÃO
 *    encerra a janela: eventos posteriores (Kill, Suicide, etc.) continuam
 *    pertencendo ao round até o próximo Round_Start, Reached_Time_Limit ou Game_Over.
 *  - Reached_Time_Limit encerra a janela; sem round_win, winner_team = draw.
 *  - Game_Over encerra a sessão/mapa e a janela do último round.
 *  - draw é resultado válido.

 *  - duration_seconds = ended_at - started_at.
 *  - Participação é reconstruída pelos eventos: quem estava em allies/axis
 *    no início do round OU entrou em allies/axis durante o round.
 *  - Conquistador: TODOS os jogadores de metadata.capture_players da última
 *    captura anterior ao round_win (ordem de log, não de event_time).
 *  - Round encerrado por "Reached Time Limit" não possui Conquistador.
 */

import type { ParsedEvent } from "./types";
import { normalizeTeam, playerKey, type NormalizedPlayer, type NormalizedTeam } from "./normalize";

interface CapturePlayerMeta {
  nickname: string;
  steam_id: string | null;
  team?: string;
  slot?: number | null;
  raw_token?: string;
}

export type WinnerTeam = "allies" | "axis" | "draw";
export type RoundResult = "win" | "loss" | "draw" | "not_applicable";
export type RoundStatus = "completed" | "time_limit" | "unknown";

export interface ReconstructedParticipation {
  key: string;
  steam_id: string | null;
  nickname: string;
  team: Exclude<NormalizedTeam, "spectator" | "unknown">;
  team_at_end: NormalizedTeam;
  /** Equipe congelada no instante do round_win (snapshot). */
  team_at_win: NormalizedTeam | null;
  joined_at: string | null;
  left_at: string | null;
  result: RoundResult;
  /** +1 Vitória (equipe vencedora no snapshot do round_win). */
  victory: boolean;
  /** +1 Vitória Bônus (equipe vencedora era MENOR no snapshot do round_win). */
  victory_bonus: boolean;
}

export interface ReconstructedRound {
  round_number: number;
  started_at: string;
  ended_at: string | null;
  duration_seconds: number | null;
  status: RoundStatus;
  winner_team: WinnerTeam | null;
  end_reason: string | null;
  allies_tickpoints: number;
  axis_tickpoints: number;
  /** Composição congelada no instante do round_win. */
  allies_at_win: number | null;
  axis_at_win: number | null;
  participations: ReconstructedParticipation[];
  conqueror_determined: boolean;
  conqueror_keys: string[];
  decisive_capture_raw_line: string | null;
  warnings: string[];
}


export interface ReconstructionResult {
  rounds: ReconstructedRound[];
  players: Map<string, { steam_id: string | null; nickname: string }>;
  /** índice do evento -> número do round (1-based) ou null */
  eventRoundNumbers: (number | null)[];
  warnings: string[];
}

interface RoundBuild extends ReconstructedRound {
  parts: Map<string, ReconstructedParticipation>;
  lastCapture: ParsedEvent | null;
  /** janela de associação de eventos aberta */
  open: boolean;
  /** resultado (vencedor/status) já registrado */
  resolved: boolean;
}


function seconds(from: string, to: string): number {
  return Math.round((new Date(to).getTime() - new Date(from).getTime()) / 1000);
}

export function reconstruct(events: ParsedEvent[]): ReconstructionResult {
  const players = new Map<string, { steam_id: string | null; nickname: string }>();
  const teamState = new Map<string, NormalizedTeam>();
  const eventRoundNumbers: (number | null)[] = [];
  const warnings: string[] = [];
  const rounds: RoundBuild[] = [];
  let current: RoundBuild | null = null;

  const seePlayer = (p: NormalizedPlayer) => {
    const key = playerKey(p);
    players.set(key, { steam_id: p.steam_id, nickname: p.nickname });
    return key;
  };

  const ensureParticipation = (
    round: RoundBuild,
    key: string,
    team: NormalizedTeam,
    at: string | null,
  ) => {
    if (team !== "allies" && team !== "axis") return;
    const info = players.get(key);
    if (!info) return;
    const existing = round.parts.get(key);
    if (existing) {
      existing.team = team;
      existing.nickname = info.nickname;
      return;
    }
    round.parts.set(key, {
      key,
      steam_id: info.steam_id,
      nickname: info.nickname,
      team,
      team_at_end: team,
      team_at_win: null,
      joined_at: at,
      left_at: null,
      result: "not_applicable",
      victory: false,
      victory_bonus: false,
    });
  };

  /**
   * Registra o RESULTADO do round (vencedor/status). NÃO fecha a janela de
   * associação de eventos — round_win apenas define o vencedor.
   *
   * A composição das equipes é CONGELADA neste instante (snapshot) e usada
   * exclusivamente para Vitória / Vitória Bônus. Eventos posteriores continuam
   * associados à rodada, mas não alteram este snapshot.
   */
  const recordResult = (
    round: RoundBuild,
    endedAt: string,
    winner: WinnerTeam,
    status: RoundStatus,
    reason: string,
  ) => {
    round.ended_at = endedAt;
    round.duration_seconds = seconds(round.started_at, endedAt);
    round.winner_team = winner;
    round.status = status;
    round.end_reason = reason;
    round.resolved = true;

    // Snapshot das equipes no instante do encerramento/round_win.
    let alliesAtWin = 0;
    let axisAtWin = 0;
    for (const part of round.parts.values()) {
      const live = teamState.get(part.key);
      const effective: NormalizedTeam = live ?? (part.left_at ? "unknown" : part.team);
      part.team_at_win = effective;
      part.team_at_end = live ?? part.team;
      if (effective === "allies") alliesAtWin++;
      if (effective === "axis") axisAtWin++;
    }
    round.allies_at_win = alliesAtWin;
    round.axis_at_win = axisAtWin;

    const winnerCount = winner === "allies" ? alliesAtWin : winner === "axis" ? axisAtWin : 0;
    const loserCount = winner === "allies" ? axisAtWin : winner === "axis" ? alliesAtWin : 0;
    const bonusRound = winner !== "draw" && winnerCount > 0 && loserCount > 0 && winnerCount < loserCount;

    for (const part of round.parts.values()) {
      if (winner === "draw") {
        part.result = "draw";
        part.victory = false;
        part.victory_bonus = false;
        continue;
      }
      const isWinner = part.team_at_win === winner;
      part.result = isWinner ? "win" : "loss";
      part.victory = isWinner;
      part.victory_bonus = isWinner && bonusRound;
    }
  };


  /** Fecha a janela de associação de eventos do round. */
  const closeWindow = (round: RoundBuild) => {
    round.open = false;
  };


  events.forEach((event, index) => {
    // Estado de equipe é atualizado ANTES de resolver participação do evento.
    if (event.player) {
      const key = seePlayer(event.player);
      if (event.type === "Player_JoinTeam") {
        teamState.set(key, event.team ?? "unknown");
      } else if (event.type === "Player_Disconnect") {
        if (current?.open) {
          const part = current.parts.get(key);
          if (part) part.left_at = event.timestamp;
        }
        teamState.delete(key);
      } else if (event.player.team === "allies" || event.player.team === "axis") {
        teamState.set(key, event.player.team);
      }
    }

    if (event.type === "Round_Start") {
      if (current?.open) {
        if (!current.resolved) {
          warnings.push(
            `Round ${current.round_number} não possui encerramento explícito; resultado definido no Round_Start seguinte (${event.timestamp}).`,
          );
          recordResult(current, event.timestamp, "draw", "unknown", "round_start_sem_encerramento");
        }
        // round_win não encerra a janela: ela fecha somente aqui.
        closeWindow(current);
      }
      const round: RoundBuild = {
        round_number: rounds.length + 1,
        started_at: event.timestamp,
        ended_at: null,
        duration_seconds: null,
        status: "unknown",
        winner_team: null,
        end_reason: null,
        allies_tickpoints: 0,
        axis_tickpoints: 0,
        allies_at_win: null,
        axis_at_win: null,
        participations: [],
        conqueror_determined: false,
        conqueror_keys: [],
        decisive_capture_raw_line: null,
        warnings: [],
        parts: new Map(),
        lastCapture: null,
        open: true,
        resolved: false,
      };

      rounds.push(round);
      current = round;
      // Snapshot da composição no início do round.
      for (const [key, team] of teamState.entries()) {
        ensureParticipation(round, key, team, event.timestamp);
      }
      eventRoundNumbers[index] = round.round_number;
      return;
    }

    const round: RoundBuild | null = current && current.open ? current : null;
    eventRoundNumbers[index] = round ? round.round_number : null;
    if (!round) return;

    if (event.player) {
      const key = playerKey(event.player);
      const team = teamState.get(key) ?? event.player.team;
      ensureParticipation(round, key, team, event.timestamp);
    }
    if (event.target) {
      const key = seePlayer(event.target);
      const team = teamState.get(key) ?? event.target.team;
      ensureParticipation(round, key, team, event.timestamp);
    }

    switch (event.type) {
      case "Tick_Score": {
        if (event.team === "allies") round.allies_tickpoints = event.total_value ?? round.allies_tickpoints;
        if (event.team === "axis") round.axis_tickpoints = event.total_value ?? round.axis_tickpoints;
        break;
      }
      case "Capture": {
        round.lastCapture = event;
        break;
      }
      case "round_win": {
        const winner: WinnerTeam = event.team === "axis" ? "axis" : "allies";
        // Conquistador: última captura antes do round_win (em ordem de log, não de
        // event_time — Capture e round_win podem ocorrer no mesmo segundo). TODOS os
        // jogadores de metadata.capture_players são Conquistadores.
        const capture = round.lastCapture;
        const capturePlayers: CapturePlayerMeta[] = Array.isArray(capture?.metadata?.capture_players)
          ? capture!.metadata.capture_players
          : [];
        const conquerorKeys: string[] = [];
        for (const cp of capturePlayers) {
          if (!cp || !cp.nickname) continue;
          const normalized: NormalizedPlayer = {
            nickname: cp.nickname,
            slot: cp.slot ?? null,
            steam_id: cp.steam_id ?? null,
            team: normalizeTeam(cp.team),
            raw_token: cp.raw_token ?? cp.nickname,
          };
          const key = playerKey(normalized);
          // Registra no mapa de jogadores para resolução por steam_id na persistência.
          players.set(key, { steam_id: normalized.steam_id, nickname: normalized.nickname });
          if (!conquerorKeys.includes(key)) conquerorKeys.push(key);
        }
        if (capture && conquerorKeys.length > 0) {
          round.conqueror_determined = true;
          round.conqueror_keys = conquerorKeys;
          round.decisive_capture_raw_line = capture.raw_line;
        } else {
          round.conqueror_determined = false;
          round.decisive_capture_raw_line = capture?.raw_line ?? null;
          round.warnings.push(
            capture
              ? "Captura decisiva encontrada, mas sem capture_players válidos — Conquistador não determinado."
              : "Nenhuma captura registrada antes do round_win — Conquistador não determinado.",
          );
        }
        // round_win define o vencedor mas MANTÉM a janela de associação aberta.
        recordResult(round, event.timestamp, winner, "completed", "round_win");
        break;
      }
      case "Reached_Time_Limit": {
        const reason = event.metadata?.reason || "Reached Time Limit";
        if (!round.resolved) recordResult(round, event.timestamp, "draw", "time_limit", reason);
        // Reached_Time_Limit encerra a janela de associação.
        closeWindow(round);
        break;
      }
      case "Game_Over": {
        const reason = event.metadata?.reason || "Game_Over";
        if (!round.resolved) recordResult(round, event.timestamp, "draw", "unknown", reason);
        // Game_Over encerra a sessão/mapa (e, portanto, a janela do último round).
        closeWindow(round);
        break;
      }
    }
  });

  if (current && !(current as RoundBuild).resolved) {
    warnings.push(`Round ${(current as RoundBuild).round_number} permanece sem resultado: o log não contém encerramento.`);
  }



  return {
    rounds: rounds.map((r) => ({
      round_number: r.round_number,
      started_at: r.started_at,
      ended_at: r.ended_at,
      duration_seconds: r.duration_seconds,
      status: r.status,
      winner_team: r.winner_team,
      end_reason: r.end_reason,
      allies_tickpoints: r.allies_tickpoints,
      axis_tickpoints: r.axis_tickpoints,
      allies_at_win: r.allies_at_win,
      axis_at_win: r.axis_at_win,
      participations: Array.from(r.parts.values()),
      conqueror_determined: r.conqueror_determined,
      conqueror_keys: r.conqueror_keys,
      decisive_capture_raw_line: r.decisive_capture_raw_line,
      warnings: r.warnings,
    })),
    players,
    eventRoundNumbers,
    warnings,
  };
}
