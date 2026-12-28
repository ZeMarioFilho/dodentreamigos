import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { assertAdmin } from "@/lib/admin/auth.functions";
import {
  assertRecalculable,
  findGameSessionIdsByDate,
  loadSnapshotInput,
  persistSnapshots,
  readSnapshotDiagnostics,
} from "./snapshots.data";
import { STATS_VERSION, buildSnapshots, summarizeSnapshots } from "./snapshots";
import { snapshotDisplayStatus, snapshotMapCount } from "./snapshots.status";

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

    const { data: sessions, error } = await supabaseAdmin
      .from("game_sessions")
      .select("id, game_date, status, map_count")
      .order("game_date", { ascending: false });
    if (error) throw new Error(`Falha ao listar sessões: ${error.message}`);

    const out: {
      id: string;
      game_date: string;
      status: string | null;
      map_count: number | null;
      snapshot_players: number;
      snapshot_calculated_at: string | null;
      stats_version: string | null;
      diagnostics: import("./snapshots").SnapshotDiagnostic[];
      consolidation_status: import("./snapshots.status").SnapshotDisplayStatus;
      diagnostics_available: boolean;
      map_labels: Record<string, string>;
    }[] = [];

    for (const s of sessions ?? []) {
      const diagnosticRead = await readSnapshotDiagnostics(supabaseAdmin, s.id);
      const diagnostics = (diagnosticRead.record?.diagnostics ?? []) as import("./snapshots").SnapshotDiagnostic[];
      const { data: revision, error: revisionError } = await supabaseAdmin.from("game_sessions").select("source_revision, snapshot_source_revision").eq("id", s.id).single();
      if (revisionError) throw new Error(revisionError.message);
      const current = diagnosticRead.record && String(diagnosticRead.record.source_revision) === String(revision?.source_revision) && String(revision?.source_revision) === String(revision?.snapshot_source_revision);
      const { data: mapRows, error: mapError } = await supabaseAdmin.from("map_sessions").select("id, maps(name)").eq("game_session_id", s.id);
      if (mapError) throw new Error(mapError.message);
      const { count } = await supabaseAdmin
        .from("game_session_player_stats")
        .select("id", { count: "exact", head: true })
        .eq("game_session_id", s.id);
      const { data: one } = await supabaseAdmin
        .from("game_session_player_stats")
        .select("calculated_at, stats_version")
        .eq("game_session_id", s.id)
        .limit(1);
      out.push({
        id: s.id,
        game_date: s.game_date,
        status: s.status ?? null,
        map_count: snapshotMapCount((mapRows ?? []).length, s.map_count),
        snapshot_players: count ?? 0,
        snapshot_calculated_at: one?.[0]?.calculated_at ?? null,
        stats_version: one?.[0]?.stats_version ?? null,
        diagnostics: current ? diagnostics : [],
        consolidation_status: snapshotDisplayStatus({ diagnosticsAvailable: diagnosticRead.available, current: Boolean(current), diagnostics, snapshotRows: count ?? 0 }),
        diagnostics_available: diagnosticRead.available,
        map_labels: Object.fromEntries((mapRows ?? []).map((m: any) => [m.id, m.maps?.name ?? m.id])),
      });
    }

    return out;
  });
