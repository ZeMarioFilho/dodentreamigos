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

    const stats = computePlayerStats(input).sort(comparePlayerStats);
    const ranking = rankPlayers(stats);

    return {
      sessions: input.gameSessions,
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
