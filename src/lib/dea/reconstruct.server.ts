import { isTechnicalPlayerName } from "./technical-players";
/**
 * DEA — FASE 2A.2
 * Persistência da reconstrução (server-only).
 *
 * Reprocessa os eventos JÁ persistidos de uma map_session a partir de raw_line,
 * corrigindo rounds, jogadores, vínculo evento→round e participação.
 * É idempotente: preserva IDs existentes e não duplica registros.
 */

import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { parseLogLine, isPersistableEvent, applyTeamScoresPairing } from "./parser";
import { reconstruct } from "./reconstruct";
import { playerKey } from "./normalize";
import type { ParsedEvent } from "./types";

export interface RebuildReport {
  mapSessionId: string;
  fileCount: number;
  fileNames: string[];
  eventCount: number;
  technicalEventCount: number;
  unknownEventCount: number;
  rounds: {
    round_id: string;
    round_number: number;
    started_at: string;
    ended_at: string | null;
    duration_seconds: number | null;
    winner_team: string | null;
    status: string;
    end_reason: string | null;
    participations: { nickname: string; steam_id: string | null; team: string; result: string }[];
    conqueror_determined: boolean;
    warnings: string[];
  }[];
  participationCount: number;
  playerCount: number;
  conquerorsCreated: number;
  warnings: string[];
}

export async function rebuildMapSession(mapSessionId: string): Promise<RebuildReport> {
  // 1. Sessão / arquivos de origem
  const { data: mapSession, error: msErr } = await supabaseAdmin
    .from("map_sessions")
    .select("id, game_session_id")
    .eq("id", mapSessionId)
    .single();
  if (msErr || !mapSession) throw new Error(`map_session não encontrada: ${msErr?.message}`);

  const { assertNightMutable } = await import("./integrity.server");
  await assertNightMutable(supabaseAdmin, mapSession.game_session_id);

  // Arquivos na ordem explícita do par: file_number ASC (fallback: created_at, id)
  const { data: files, error: filesErr } = await supabaseAdmin
    .from("source_files")
    .select("id, file_name, file_number, created_at")
    .eq("map_session_id", mapSessionId)
    .order("file_number", { ascending: true, nullsFirst: false })
    .order("created_at", { ascending: true })
    .order("id", { ascending: true });

  if (filesErr) throw new Error(`Falha ao ler source_files: ${filesErr.message}`);
  const fileIds = (files || []).map((f) => f.id);
  if (fileIds.length === 0) throw new Error("Nenhum source_file vinculado à map_session.");

  // 2. Eventos persistidos — ordem física: sequência dos arquivos + source_line_number ASC
  const rows: {
    id: number;
    raw_line: string;
    source_line_number: number | null;
    source_file_id: string | null;
  }[] = [];
  const PAGE = 1000;
  for (const fileId of fileIds) {
    for (let offset = 0; ; offset += PAGE) {
      const { data, error } = await supabaseAdmin
        .from("round_events")
        .select("id, raw_line, source_line_number, source_file_id")
        .eq("source_file_id", fileId)
        .order("source_line_number", { ascending: true })
        .order("id", { ascending: true })
        .range(offset, offset + PAGE - 1);
      if (error) throw new Error(`Falha ao ler round_events: ${error.message}`);
      if (!data || data.length === 0) break;
      rows.push(...data);
      if (data.length < PAGE) break;
    }
  }

  const parsed: ParsedEvent[] = [];
  const rowIds: number[] = [];
  const staleEventIds: number[] = [];
  const unknownRows: {
    source_file_id: string | null;
    source_line_number: number | null;
    event_time: string;
    raw_line: string;
    reason: string;
  }[] = [];
  let technicalEventCount = 0;

  for (const row of rows) {
    const event = parseLogLine(row.raw_line, row.source_line_number ?? undefined);
    if (!event) continue;
    if (!isPersistableEvent(event.type)) {
      // Linhas técnicas conhecidas e padrões desconhecidos não pertencem a round_events.
      staleEventIds.push(row.id);
      if (event.type === "Technical") technicalEventCount++;
      else
        unknownRows.push({
          source_file_id: row.source_file_id,
          source_line_number: row.source_line_number,
          event_time: event.timestamp,
          raw_line: row.raw_line,
          reason: "padrao_nao_reconhecido",
        });
      continue;
    }
    parsed.push(event);
    rowIds.push(row.id);
  }

  applyTeamScoresPairing(parsed);

  if (unknownRows.length > 0) {
    const { error } = await supabaseAdmin
      .from("unrecognized_events")
      .upsert(unknownRows, { onConflict: "source_file_id,source_line_number" });
    if (error) throw new Error(`Falha ao auditar eventos desconhecidos: ${error.message}`);
  }
  if (staleEventIds.length > 0) {
    for (let i = 0; i < staleEventIds.length; i += 500) {
      const { error } = await supabaseAdmin
        .from("round_events")
        .delete()
        .in("id", staleEventIds.slice(i, i + 500));
      if (error) throw new Error(`Falha ao remover eventos não persistíveis: ${error.message}`);
    }
  }

  const result = reconstruct(parsed);

  // 3. Jogadores — nickname limpo, SteamID preservado, sem duplicação
  const playerIdByKey = new Map<string, string>();
  for (const [key, info] of result.players.entries()) {
    // Espectador técnico de gravação: nunca vira jogador nem recebe estatísticas.
    if (isTechnicalPlayerName(info.nickname)) continue;
    if (info.steam_id) {
      const { data: existing } = await supabaseAdmin
        .from("players")
        .select("id")
        .eq("steam_id", info.steam_id)
        .maybeSingle();
      if (existing) {
        await supabaseAdmin
          .from("players")
          .update({ nickname: info.nickname, display_name: info.nickname })
          .eq("id", existing.id);
        playerIdByKey.set(key, existing.id);
        continue;
      }
    }
    const { data: byName } = await supabaseAdmin
      .from("players")
      .select("id")
      .eq("nickname", info.nickname)
      .maybeSingle();
    if (byName) {
      playerIdByKey.set(key, byName.id);
      continue;
    }
    const { data: created, error: createErr } = await supabaseAdmin
      .from("players")
      .insert({ nickname: info.nickname, display_name: info.nickname, steam_id: info.steam_id })
      .select("id")
      .single();
    if (createErr || !created) throw new Error(`Falha ao criar jogador ${info.nickname}: ${createErr?.message}`);
    playerIdByKey.set(key, created.id);
  }

  // 4. Rounds — atualizar existentes (preservando IDs), criar apenas os faltantes
  const { data: existingRounds, error: roundsErr } = await supabaseAdmin
    .from("rounds")
    .select("id, round_number")
    .eq("map_session_id", mapSessionId);
  if (roundsErr) throw new Error(`Falha ao ler rounds: ${roundsErr.message}`);
  const roundIdByNumber = new Map<number, string>();
  for (const r of existingRounds || []) roundIdByNumber.set(r.round_number, r.id);

  for (const round of result.rounds) {
    const payload = {
      map_session_id: mapSessionId,
      round_number: round.round_number,
      started_at: round.started_at,
      ended_at: round.ended_at,
      duration_seconds: round.duration_seconds,
      status: round.status as "completed" | "time_limit" | "unknown",
      winner_team: round.winner_team as "allies" | "axis" | "draw" | null,
      allies_tickpoints: round.allies_tickpoints,
      axis_tickpoints: round.axis_tickpoints,
      conqueror_determined: round.conqueror_determined,
      allies_at_win: round.allies_at_win,
      axis_at_win: round.axis_at_win,
    };
    const existingId = roundIdByNumber.get(round.round_number);
    if (existingId) {
      const { error } = await supabaseAdmin.from("rounds").update(payload).eq("id", existingId);
      if (error) throw new Error(`Falha ao atualizar round ${round.round_number}: ${error.message}`);
    } else {
      const { data, error } = await supabaseAdmin.from("rounds").insert(payload).select("id").single();
      if (error || !data) throw new Error(`Falha ao criar round ${round.round_number}: ${error?.message}`);
      roundIdByNumber.set(round.round_number, data.id);
    }
  }

  // 4b. Rounds obsoletos (número acima do reconstruído) — derivados, removidos com segurança
  const validNumbers = new Set(result.rounds.map((r) => r.round_number));
  const staleIds = Array.from(roundIdByNumber.entries())
    .filter(([n]) => !validNumbers.has(n))
    .map(([, id]) => id);
  if (staleIds.length > 0) {
    await supabaseAdmin.from("map_round_conquerors").delete().in("round_id", staleIds);
    await supabaseAdmin.from("round_player_participation").delete().in("round_id", staleIds);
    await supabaseAdmin.from("round_events").update({ round_id: null }).in("round_id", staleIds);
    const { error } = await supabaseAdmin.from("rounds").delete().in("id", staleIds);
    if (error) throw new Error(`Falha ao remover rounds obsoletos: ${error.message}`);
    for (const [n] of Array.from(roundIdByNumber.entries())) if (!validNumbers.has(n)) roundIdByNumber.delete(n);
  }

  // 5. Vínculo evento → round + identidade normalizada do evento
  const roundIdByNumberSafe = (n: number | null) => (n ? roundIdByNumber.get(n) ?? null : null);
  for (let i = 0; i < parsed.length; i++) {
    const event = parsed[i]!;
    const rowId = rowIds[i]!;
    const pKey = event.player ? playerKey(event.player) : null;
    const tKey = event.target ? playerKey(event.target) : null;
    const { error } = await supabaseAdmin
      .from("round_events")
      .update({
        round_id: roundIdByNumberSafe(result.eventRoundNumbers[i] ?? null),
        event_type: event.type,
        player_id: pKey ? playerIdByKey.get(pKey) ?? null : null,
        target_player_id: tKey ? playerIdByKey.get(tKey) ?? null : null,
        player_name_raw: event.player?.nickname ?? null,
        target_name_raw: event.target?.nickname ?? null,
        team: (event.team ?? null) as any,
        flag_name: event.flag_name ?? null,
        flag_index: (event.metadata as any)?.flag_index ?? null,
        value: event.value ?? null,
        total_value: event.total_value ?? null,
        metadata: event.metadata ?? null,
      })
      .eq("id", rowId);
    if (error) throw new Error(`Falha ao atualizar evento ${rowId}: ${error.message}`);
  }

  // 6. Participação — substituição controlada, sem duplicidade
  const roundIds = Array.from(roundIdByNumber.values());
  if (roundIds.length > 0) {
    await supabaseAdmin.from("round_player_participation").delete().in("round_id", roundIds);
    await supabaseAdmin.from("map_round_conquerors").delete().in("round_id", roundIds);
  }

  let participationCount = 0;
  let conquerorsCreated = 0;
  const reportRounds: RebuildReport["rounds"] = [];

  for (const round of result.rounds) {
    const roundId = roundIdByNumber.get(round.round_number)!;
    const payload = round.participations
      .map((p) => {
        const playerId = playerIdByKey.get(p.key);
        if (!playerId) return null;
        return {
          round_id: roundId,
          player_id: playerId,
          team: p.team as "allies" | "axis",
          team_at_end: (p.team_at_end === "spectator" || p.team_at_end === "unknown" ? p.team_at_end : p.team_at_end) as any,
          joined_at: p.joined_at,
          left_at: p.left_at,
          participated: true,
          result: p.result as "win" | "loss" | "draw" | "not_applicable",
          team_at_win: (p.team_at_win ?? null) as any,
          victory: p.victory,
          victory_bonus: p.victory_bonus,
          victory_points: p.victory ? 1 : 0,
          defeat_points: 0,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);

    if (payload.length > 0) {
      const { error } = await supabaseAdmin
        .from("round_player_participation")
        .upsert(payload, { onConflict: "round_id,player_id" });
      if (error) throw new Error(`Falha ao gravar participação do round ${round.round_number}: ${error.message}`);
      participationCount += payload.length;
    }

    if (round.conqueror_determined && round.conqueror_keys.length > 0) {
      const conquerors = round.conqueror_keys
        .map((key, idx) => {
          const playerId = playerIdByKey.get(key);
          if (!playerId) return null;
          return { round_id: roundId, player_id: playerId, sequence: idx + 1, is_primary: idx === 0 };
        })
        .filter((x): x is NonNullable<typeof x> => x !== null);
      if (conquerors.length > 0) {
        const { error } = await supabaseAdmin.from("map_round_conquerors").insert(conquerors);
        if (error) throw new Error(`Falha ao gravar conquistador: ${error.message}`);
        conquerorsCreated += conquerors.length;
      }
    }

    reportRounds.push({
      round_id: roundId,
      round_number: round.round_number,
      started_at: round.started_at,
      ended_at: round.ended_at,
      duration_seconds: round.duration_seconds,
      winner_team: round.winner_team,
      status: round.status,
      end_reason: round.end_reason,
      participations: round.participations.map((p) => ({
        nickname: p.nickname,
        steam_id: p.steam_id,
        team: p.team,
        result: p.result,
      })),
      conqueror_determined: round.conqueror_determined,
      warnings: round.warnings,
    });
  }

  return {
    mapSessionId,
    fileCount: fileIds.length,
    fileNames: (files || []).map((f) => f.file_name),
    eventCount: parsed.length,
    technicalEventCount,
    unknownEventCount: unknownRows.length,
    rounds: reportRounds,
    participationCount,
    playerCount: playerIdByKey.size,
    conquerorsCreated,
    warnings: result.warnings,
  };
}
