import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { assertAdmin } from "@/lib/admin/auth.functions";
import { loadStatsInput, findGameSessionsByDate } from "./stats.data";
import { computePlayerStats, rankPlayers, comparePlayerStats } from "./stats";

/**
 * ETAPA 3D — Diagnóstico administrativo de estatísticas.
 *
 * SOMENTE LEITURA: nenhum INSERT/UPDATE/DELETE, nenhum snapshot, nenhuma
 * persistência. Apenas carrega o escopo de UMA game_session e aplica o motor
 * puro `stats.ts`.
 */

const inputSchema = z
  .object({
    gameSessionId: z.string().uuid().optional(),
    gameDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  })
  .refine((v) => Boolean(v.gameSessionId || v.gameDate), {
    message: "Informe gameSessionId ou gameDate.",
  });

export const diagnoseSessionStats = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => inputSchema.parse(data))
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    let sessionIds: string[] = [];
    if (data.gameSessionId) {
      sessionIds = [data.gameSessionId];
    } else if (data.gameDate) {
      sessionIds = await findGameSessionsByDate(supabaseAdmin, data.gameDate);
    }
    if (sessionIds.length === 0) throw new Error("Nenhuma game_session encontrada para o escopo.");

    const { input, counts } = await loadStatsInput(supabaseAdmin, sessionIds);
    if (input.gameSessions.length === 0) throw new Error("Sessão inexistente.");

    // ETAPA 3D.1 — detalhamento por mapa (escopo MAP SESSION), apenas para
    // deixar explícito na resposta o que pertence a cada mapa vs. ao total da
    // GAME SESSION. Nenhuma regra estatística é alterada: os totais abaixo são
    // derivados das mesmas linhas já carregadas em `input`.
    const mapIds = [...new Set(input.mapSessions.map((m) => m.map_id))];
    const mapNames = new Map<string, string>();
    if (mapIds.length > 0) {
      const { data: mapsData, error: mapsErr } = await supabaseAdmin
        .from("maps")
        .select("id, name")
        .in("id", mapIds);
      if (mapsErr) throw new Error(`Falha ao ler maps: ${mapsErr.message}`);
      for (const m of mapsData ?? []) {
        if (typeof m.name === "string") mapNames.set(m.id, m.name);
      }
    }
    const maps = input.mapSessions.map((ms) => {
      const msRounds = input.rounds.filter((r) => r.map_session_id === ms.id);
      const roundIds = new Set(msRounds.map((r) => r.id));
      return {
        map_session_id: ms.id,
        map_id: ms.map_id,
        map_name: mapNames.get(ms.map_id) ?? null,
        rounds: msRounds.length,
        events: input.events.filter((e) => e.round_id != null && roundIds.has(e.round_id)).length,
        participations: input.participations.filter(
          (p) => p.round_id != null && roundIds.has(p.round_id),
        ).length,
        conquerors: input.conquerors.filter(
          (c) => c.round_id != null && roundIds.has(c.round_id),
        ).length,
      };
    });

    const stats = computePlayerStats(input).sort(comparePlayerStats);
    const ranking = rankPlayers(stats);

    return {
      scope: "game_session" as const,
      sessions: input.gameSessions,
      maps,
      counts: {
        players: stats.length,
        rounds: counts.rounds,
        events: counts.events,
        mapSessions: counts.mapSessions,
        participations: counts.participations,
        conquerors: counts.conquerors,
      },
      stats,
      ranking: ranking.entries.map((e) => ({
        position: e.position,
        tied: e.tied,
        ranking_points: e.ranking_points,
        player_id: e.stats.player_id,
        nickname: e.stats.nickname,
      })),
      unresolvedTies: ranking.unresolvedTies,
    };
  });
