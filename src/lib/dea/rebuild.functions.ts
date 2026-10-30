import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { assertAdmin } from "@/lib/admin/auth.functions";

/**
 * ETAPA 3C — Rebuild administrativo por game_session.
 *
 * O motor de reconstrução NÃO é reimplementado aqui: esta camada apenas
 * resolve o escopo (uma única game_session), valida pré-condições e delega
 * cada map_session para `rebuildMapSession` (reconstruct.server.ts), que é a
 * implementação já validada no DEA Importador.
 *
 * Não existe rebuild global: o escopo é sempre um id de game_session
 * existente, resolvido e validado no servidor.
 */

type AdminClient = any;

async function countBy(
  supabaseAdmin: AdminClient,
  table: string,
  column: string,
  values: string[],
): Promise<number> {
  if (values.length === 0) return 0;
  let total = 0;
  for (let i = 0; i < values.length; i += 100) {
    const { count, error } = await supabaseAdmin
      .from(table)
      .select("id", { count: "exact", head: true })
      .in(column, values.slice(i, i + 100));
    if (error) throw new Error(`Falha ao contar ${table}: ${error.message}`);
    total += count ?? 0;
  }
  return total;
}

async function collectScope(supabaseAdmin: AdminClient, gameSessionId: string) {
  const { data: session, error: sessionErr } = await supabaseAdmin
    .from("game_sessions")
    .select("id, game_date")
    .eq("id", gameSessionId)
    .maybeSingle();
  if (sessionErr) throw new Error(`Falha ao ler a sessão: ${sessionErr.message}`);
  if (!session) throw new Error("Sessão inexistente.");

  const { data: mapSessions, error: msErr } = await supabaseAdmin
    .from("map_sessions")
    .select("id, sequence_number, map_id, maps(code, name)")
    .eq("game_session_id", gameSessionId)
    .order("sequence_number", { ascending: true });
  if (msErr) throw new Error(`Falha ao ler map_sessions: ${msErr.message}`);

  const mapSessionIds = (mapSessions || []).map((m: any) => m.id);

  const { data: files, error: filesErr } = await supabaseAdmin
    .from("source_files")
    .select("id, map_session_id")
    .in("map_session_id", mapSessionIds.length ? mapSessionIds : ["00000000-0000-0000-0000-000000000000"]);
  if (filesErr) throw new Error(`Falha ao ler source_files: ${filesErr.message}`);

  const fileIds = (files || []).map((f: any) => f.id);

  const eventCount = await countBy(supabaseAdmin, "round_events", "source_file_id", fileIds);
  const roundCount = await countBy(supabaseAdmin, "rounds", "map_session_id", mapSessionIds);

  return {
    session,
    mapSessions: mapSessions || [],
    mapSessionIds,
    fileIds,
    eventCount,
    roundCount,
  };
}

/** Lista as game_sessions com os dados necessários para escolher o alvo. */
export const listRebuildSessions = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const { data: sessions, error } = await supabaseAdmin
      .from("game_sessions")
      .select("id, game_date")
      .order("game_date", { ascending: false })
      .limit(100);
    if (error) throw new Error(`Falha ao listar sessões: ${error.message}`);

    const out: {
      id: string;
      game_date: string;
      maps: string[];
      mapSessionCount: number;
      fileCount: number;
      eventCount: number;
      roundCount: number;
    }[] = [];

    for (const s of sessions || []) {
      const scope = await collectScope(supabaseAdmin, s.id);
      out.push({
        id: s.id,
        game_date: s.game_date,
        maps: scope.mapSessions.map((m: any) => m.maps?.code ?? m.map_id),
        mapSessionCount: scope.mapSessionIds.length,
        fileCount: scope.fileIds.length,
        eventCount: scope.eventCount,
        roundCount: scope.roundCount,
      });
    }

    return out;
  });

/** Reconstrói os dados derivados de UMA game_session existente. */
export const rebuildGameSession = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) =>
    z
      .object({
        gameSessionId: z.string().uuid(),
        confirm: z.literal(true),
      })
      .parse(data),
  )
  .handler(async ({ data, context }) => {
    const actorId = await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const t0 = Date.now();

    // Validação pré-rebuild — nenhuma execução fora do escopo validado.
    let scope;
    try {
      scope = await collectScope(supabaseAdmin, data.gameSessionId);
    } catch (err: any) {
      return { status: "error" as const, error: err?.message || "Sessão inválida.", durationMs: Date.now() - t0 };
    }
    if (scope.mapSessionIds.length === 0)
      return { status: "error" as const, error: "A sessão não possui map_sessions.", durationMs: Date.now() - t0 };
    if (scope.fileIds.length === 0)
      return { status: "error" as const, error: "A sessão não possui source_files.", durationMs: Date.now() - t0 };
    if (scope.eventCount === 0)
      return { status: "error" as const, error: "A sessão não possui round_events.", durationMs: Date.now() - t0 };

    const { beginNightOperation, finishNightOperation } = await import("./integrity.server");
    const operationId = await beginNightOperation(supabaseAdmin, data.gameSessionId, actorId, "rebuild");
    let succeeded = false;
    try {
    const before = {
      mapSessions: scope.mapSessionIds.length,
      files: scope.fileIds.length,
      events: scope.eventCount,
      rounds: scope.roundCount,
      participations: await countBy(supabaseAdmin, "round_player_participation", "round_id", await roundIds(supabaseAdmin, scope.mapSessionIds)),
      conquerors: await countBy(supabaseAdmin, "map_round_conquerors", "round_id", await roundIds(supabaseAdmin, scope.mapSessionIds)),
    };

    const { rebuildMapSession } = await import("./reconstruct.server");

    const reports: any[] = [];
    for (const mapSessionId of scope.mapSessionIds) {
      try {
        reports.push(await rebuildMapSession(mapSessionId));
      } catch (err: any) {
        return {
          status: "error" as const,
          error: `Falha ao reconstruir map_session ${mapSessionId}: ${err?.message || "erro desconhecido"}`,
          gameSessionId: data.gameSessionId,
          gameDate: scope.session.game_date,
          before,
          processedMapSessions: reports.length,
          durationMs: Date.now() - t0,
        };
      }
    }

    const afterScope = await collectScope(supabaseAdmin, data.gameSessionId);
    const afterRoundIds = await roundIds(supabaseAdmin, afterScope.mapSessionIds);
    const after = {
      mapSessions: afterScope.mapSessionIds.length,
      files: afterScope.fileIds.length,
      events: afterScope.eventCount,
      rounds: afterScope.roundCount,
      participations: await countBy(supabaseAdmin, "round_player_participation", "round_id", afterRoundIds),
      conquerors: await countBy(supabaseAdmin, "map_round_conquerors", "round_id", afterRoundIds),
    };

    succeeded = true;
    return {
      status: "success" as const,
      gameSessionId: data.gameSessionId,
      gameDate: scope.session.game_date,
      mapSessionsProcessed: reports.length,
      roundsRebuilt: reports.reduce((n, r) => n + r.rounds.length, 0),
      participations: reports.reduce((n, r) => n + r.participationCount, 0),
      conquerors: reports.reduce((n, r) => n + r.conquerorsCreated, 0),
      eventsLinked: reports.reduce((n, r) => n + r.eventCount, 0),
      warnings: reports.flatMap((r) => r.warnings),
      before,
      after,
      durationMs: Date.now() - t0,
    };
    } finally { await finishNightOperation(supabaseAdmin, operationId, succeeded); }
  });

async function roundIds(supabaseAdmin: AdminClient, mapSessionIds: string[]): Promise<string[]> {
  if (mapSessionIds.length === 0) return [];
  const { data, error } = await supabaseAdmin
    .from("rounds")
    .select("id")
    .in("map_session_id", mapSessionIds);
  if (error) throw new Error(`Falha ao ler rounds: ${error.message}`);
  return (data || []).map((r: any) => r.id);
}
