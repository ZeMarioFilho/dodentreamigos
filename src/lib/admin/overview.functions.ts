import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { assertAdmin } from "@/lib/admin/auth.functions";

/**
 * DEA Admin — Visão operacional do Painel (somente leitura).
 *
 * Todos os números vêm do banco. Nada é estimado ou inventado: quando um dado
 * não existe, o retorno é null e a interface mostra "—".
 */

export const getAdminOverview = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const headCount = async (table: string) => {
      const { count } = await (supabaseAdmin as any)
        .from(table)
        .select("id", { count: "exact", head: true });
      return count ?? 0;
    };

    const [files, sessions, unknownEvents] = await Promise.all([
      headCount("source_files"),
      headCount("game_sessions"),
      headCount("unrecognized_events"),
    ]);

    const { data: sessionRows } = await supabaseAdmin
      .from("game_sessions")
      .select("id, game_date")
      .order("game_date", { ascending: false });

    const { data: closures } = await supabaseAdmin
      .from("game_session_closures")
      .select("game_session_id, status, closed_at, reopened_at");
    const closureBy = new Map<string, any>(
      (closures || []).map((c: any) => [c.game_session_id, c]),
    );

    const closed = (closures || []).filter((c: any) => c.status === "closed");
    const reopened = (closures || []).filter((c: any) => c.status === "reopened");
    const awaiting = (sessionRows || []).filter(
      (s: any) => closureBy.get(s.id)?.status !== "closed",
    );

    const lastClosed = closed
      .map((c: any) => c.closed_at)
      .filter(Boolean)
      .sort()
      .at(-1) as string | undefined;

    const lastClosedSession = (sessionRows || []).find(
      (s: any) => closureBy.get(s.id)?.closed_at === lastClosed,
    );

    const { data: lastImport } = await supabaseAdmin
      .from("source_files")
      .select("file_name, imported_at, created_at")
      .order("created_at", { ascending: false })
      .limit(1);

    const { data: lastRound } = await supabaseAdmin
      .from("rounds")
      .select("created_at")
      .order("created_at", { ascending: false })
      .limit(1);

    const { data: lastSnapshot } = await supabaseAdmin
      .from("game_session_player_stats")
      .select("calculated_at, stats_version, game_session_id")
      .order("calculated_at", { ascending: false })
      .limit(1);

    const lastSnapshotSession = (sessionRows || []).find(
      (s: any) => s.id === lastSnapshot?.[0]?.game_session_id,
    );

    const { data: unknownRecent } = await supabaseAdmin
      .from("unrecognized_events")
      .select("created_at")
      .order("created_at", { ascending: false })
      .limit(1);

    return {
      counts: {
        files,
        sessions,
        closedNights: closed.length,
        reopenedNights: reopened.length,
        awaitingClosure: awaiting.length,
        unknownEvents,
      },
      last: {
        import: lastImport?.[0]
          ? {
              file_name: lastImport[0].file_name as string,
              at: (lastImport[0].imported_at ?? lastImport[0].created_at) as string | null,
            }
          : null,
        rebuild: (lastRound?.[0]?.created_at as string | null) ?? null,
        consolidation: lastSnapshot?.[0]
          ? {
              at: lastSnapshot[0].calculated_at as string,
              stats_version: lastSnapshot[0].stats_version as string,
              game_date: (lastSnapshotSession?.game_date as string | undefined) ?? null,
            }
          : null,
        closure: lastClosed
          ? { at: lastClosed, game_date: (lastClosedSession?.game_date as string | undefined) ?? null }
          : null,
        unknownEvent: (unknownRecent?.[0]?.created_at as string | null) ?? null,
      },
      awaiting: awaiting.slice(0, 5).map((s: any) => ({
        id: s.id as string,
        game_date: s.game_date as string,
        status: (closureBy.get(s.id)?.status ?? null) as string | null,
      })),
    };
  });
