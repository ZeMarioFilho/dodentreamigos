import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { assertAdmin } from "@/lib/admin/auth.functions";
import {
  assertRecalculable,
  findGameSessionIdsByDate,
  loadSnapshotInput,
  persistSnapshots,
  loadSnapshotSessions,
} from "./snapshots.data";
import { STATS_VERSION, buildSnapshots, summarizeSnapshots } from "./snapshots";

/**
 * DEA — Operações administrativas dos SNAPSHOTS ESTATÍSTICOS.
 *
 * Autorização server-side obrigatória: sessão autenticada (requireSupabaseAuth)
 * + papel de admin (assertAdmin). O cliente de service role é carregado apenas
 * dentro do handler, nunca no bundle do navegador.
 *
 * Os dados brutos (source_files, round_events, unrecognized_events) não são
 * tocados: os snapshots são derivados, apagados e recalculados por escopo.
 */

const scopeSchema = z
  .object({
    gameSessionId: z.string().uuid().optional(),
    gameDate: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .optional(),
  })
  .refine((v) => Boolean(v.gameSessionId || v.gameDate), {
    message: "Informe gameSessionId ou gameDate.",
  });

async function resolveScope(supabase: any, data: z.infer<typeof scopeSchema>): Promise<string[]> {
  if (data.gameSessionId) return [data.gameSessionId];
  if (!data.gameDate) throw new Error("Data obrigatória.");
  const ids = await findGameSessionIdsByDate(supabase, data.gameDate);
  return ids;
}

/** Reconstrói (apaga e regera) os snapshots de UMA day session. Idempotente. */
export const rebuildSessionSnapshots = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => scopeSchema.parse(data))
  .handler(async ({ data, context }) => {
    const actorId = await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const sessionIds = await resolveScope(supabaseAdmin, data);
    if (sessionIds.length === 0) throw new Error("Nenhuma game_session encontrada para o escopo.");

    const { assertNightMutable, sourceRevision } = await import("./integrity.server");
    for (const id of sessionIds) await assertNightMutable(supabaseAdmin, id);
    await assertRecalculable(supabaseAdmin, sessionIds);
    const revisions = await sourceRevision(supabaseAdmin, sessionIds);

    const { input, counts } = await loadSnapshotInput(supabaseAdmin, sessionIds);
    if (input.gameSessions.length === 0) throw new Error("Sessão inexistente.");

    const result = buildSnapshots(input, STATS_VERSION);
    const persisted = await persistSnapshots(supabaseAdmin, sessionIds, result, revisions, actorId);

    return {
      stats_version: STATS_VERSION,
      sessions: input.gameSessions,
      source_counts: counts,
      persisted,
      totals: summarizeSnapshots(result),
      diagnostics: result.diagnostics,
    };
  });

/** Lista as day sessions disponíveis com o estado atual dos snapshots. */
export const listSnapshotSessions = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    return loadSnapshotSessions(supabaseAdmin);
  });
