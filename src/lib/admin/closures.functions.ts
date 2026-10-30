import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { assertAdmin } from "@/lib/admin/auth.functions";
import { STATS_VERSION } from "@/lib/dea/snapshots";
import { requireClosedNight } from "@/lib/dea/integrity";

/**
 * DEA Admin — Fechamento das noites.
 *
 * Camada puramente operacional: apenas leitura dos dados já consolidados e
 * escrita na tabela isolada `game_session_closures`. Nada aqui recalcula
 * estatísticas nem toca em parser, importer, rebuild, reconstruct, stats ou
 * nas seis tabelas de snapshots.
 */

type AdminClient = any;

export type ClosureStatus = "closed" | "reopened" | "pending" | "review";

async function countIn(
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

async function sessionScope(supabaseAdmin: AdminClient, gameSessionId: string) {
  const { data: mapSessions } = await supabaseAdmin
    .from("map_sessions")
    .select("id, sequence_number, map_id, maps(code, name)")
    .eq("game_session_id", gameSessionId)
    .order("sequence_number", { ascending: true });

  const mapSessionIds = (mapSessions || []).map((m: any) => m.id);

  const { data: files } = await supabaseAdmin
    .from("source_files")
    .select("id")
    .eq("game_session_id", gameSessionId);
  const fileIds = (files || []).map((f: any) => f.id);

  const rounds = await countIn(supabaseAdmin, "rounds", "map_session_id", mapSessionIds);
  const events = await countIn(supabaseAdmin, "round_events", "source_file_id", fileIds);
  const unknown = await countIn(supabaseAdmin, "unrecognized_events", "source_file_id", fileIds);

  return {
    mapSessions: mapSessions || [],
    mapSessionIds,
    fileIds,
    rounds,
    events,
    unknown,
  };
}

function uiStatus(row: any | null | undefined, hasSnapshots: boolean): ClosureStatus {
  if (row?.status === "closed") return "closed";
  if (row?.status === "reopened") return "reopened";
  return hasSnapshots ? "pending" : "review";
}

/** Lista as noites com o estado de fechamento e os números consolidados. */
export const listClosureSessions = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const { data: sessions, error } = await supabaseAdmin
      .from("game_sessions")
      .select("id, game_date, map_count")
      .order("game_date", { ascending: false });
    if (error) throw new Error(`Falha ao listar sessões: ${error.message}`);

    const { data: closures } = await supabaseAdmin
      .from("game_session_closures")
      .select("*");
    const closureBy = new Map<string, any>(
      (closures || []).map((c: any) => [c.game_session_id, c]),
    );

    const out = [] as {
      id: string;
      game_date: string;
      maps: number;
      rounds: number;
      players: number;
      events: number;
      snapshots: boolean;
      status: ClosureStatus;
      closed_at: string | null;
      reopened_at: string | null;
      stats_version: string | null;
    }[];

    for (const s of sessions || []) {
      const scope = await sessionScope(supabaseAdmin, s.id);
      const { count: players } = await supabaseAdmin
        .from("game_session_player_stats")
        .select("id", { count: "exact", head: true })
        .eq("game_session_id", s.id)
        .eq("team", "total");
      const closure = closureBy.get(s.id) ?? null;
      const snapshots = (players ?? 0) > 0;
      out.push({
        id: s.id,
        game_date: s.game_date,
        maps: scope.mapSessionIds.length || (s.map_count ?? 0),
        rounds: scope.rounds,
        players: players ?? 0,
        events: scope.events,
        snapshots,
        status: uiStatus(closure, snapshots),
        closed_at: closure?.closed_at ?? null,
        reopened_at: closure?.reopened_at ?? null,
        stats_version: closure?.stats_version ?? null,
      });
    }

    return out;
  });

/** Resumo de conferência de uma noite, a partir dos dados já consolidados. */
export const getClosureSummary = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ gameSessionId: z.string().uuid() }).parse(data))
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const { data: session, error } = await supabaseAdmin
      .from("game_sessions")
      .select("id, game_date")
      .eq("id", data.gameSessionId)
      .maybeSingle();
    if (error || !session) throw new Error("Sessão inexistente.");

    const scope = await sessionScope(supabaseAdmin, session.id);

    const { data: playerRows } = await supabaseAdmin
      .from("game_session_player_stats")
      .select(
        "player_id, team, kills, deaths, team_kills, captures, capblocks, conquests, ranking_points, calculated_at, stats_version",
      )
      .eq("game_session_id", session.id)
      .eq("team", "total");

    const totals = (playerRows || []).reduce(
      (acc: any, r: any) => {
        acc.kills += r.kills;
        acc.deaths += r.deaths;
        acc.team_kills += r.team_kills;
        acc.captures += r.captures;
        acc.capblocks += r.capblocks;
        acc.conquests += r.conquests;
        return acc;
      },
      { kills: 0, deaths: 0, team_kills: 0, captures: 0, capblocks: 0, conquests: 0 },
    );

    const { data: teamRows } = await supabaseAdmin
      .from("game_session_team_stats")
      .select("team, rounds, rounds_won, rounds_lost, rounds_draw")
      .eq("game_session_id", session.id);

    const roundSnapshots = await countIn(
      supabaseAdmin,
      "round_player_stats",
      "game_session_id",
      [session.id],
    );
    const mapSnapshots = await countIn(
      supabaseAdmin,
      "map_session_player_stats",
      "game_session_id",
      [session.id],
    );

    const { data: closure } = await supabaseAdmin
      .from("game_session_closures")
      .select("*")
      .eq("game_session_id", session.id)
      .maybeSingle();

    const players = playerRows || [];
    const snapshots = players.length > 0;

    return {
      gameSessionId: session.id,
      game_date: session.game_date,
      maps: scope.mapSessions.map((m: any) => m.maps?.code ?? m.map_id),
      counts: {
        maps: scope.mapSessionIds.length,
        rounds: scope.rounds,
        players: players.length,
        events: scope.events,
        unknownEvents: scope.unknown,
        ...totals,
      },
      teams: (teamRows || []).map((t: any) => ({
        team: t.team,
        rounds: t.rounds,
        rounds_won: t.rounds_won,
        rounds_lost: t.rounds_lost,
        rounds_draw: t.rounds_draw,
      })),
      snapshots: {
        round: roundSnapshots,
        map: mapSnapshots,
        game: players.length,
        ranking: players.some((p: any) => p.ranking_points != null),
        calculated_at: players[0]?.calculated_at ?? null,
        stats_version: players[0]?.stats_version ?? null,
      },
      closure: closure ?? null,
      status: uiStatus(closure, snapshots),
      current_stats_version: STATS_VERSION,
    };
  });

/** Fecha (ou fecha novamente) uma noite. Um único registro por sessão. */
export const closeGameSession = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) =>
    z.object({ gameSessionId: z.string().uuid(), confirm: z.literal(true) }).parse(data),
  )
  .handler(async ({ data, context }) => {
    const adminId = await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const { count } = await supabaseAdmin
      .from("game_session_player_stats")
      .select("id", { count: "exact", head: true })
      .eq("game_session_id", data.gameSessionId);
    if ((count ?? 0) === 0)
      throw new Error("A noite ainda não possui estatísticas consolidadas.");

    // A resenha oficial da noite precisa existir e corresponder à consolidação atual.
    const { data: recap } = await supabaseAdmin
      .from("game_session_recaps")
      .select("id, stats_version")
      .eq("game_session_id", data.gameSessionId)
      .maybeSingle();
    if (!recap)
      throw new Error("Gere a Resenha da Noite antes de fechar esta noite.");
    if (recap.stats_version !== STATS_VERSION)
      throw new Error(
        "A resenha foi gerada em outra versão das estatísticas. Gere a resenha novamente antes de fechar a noite.",
      );


    const now = new Date().toISOString();
    const { data: row, error } = await supabaseAdmin
      .from("game_session_closures")
      .upsert(
        {
          game_session_id: data.gameSessionId,
          status: "closed",
          closed_at: now,
          closed_by: adminId,
          stats_version: STATS_VERSION,
        },
        { onConflict: "game_session_id" },
      )
      .select()
      .maybeSingle();
    if (error) throw new Error(`Falha ao fechar a noite: ${error.message}`);

    return row;
  });

/** Reabre uma noite fechada. O registro é preservado, apenas atualizado. */
export const reopenGameSession = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) =>
    z.object({ gameSessionId: z.string().uuid(), confirm: z.literal(true), reason: z.string().trim().min(1).max(2000) }).parse(data),
  )
  .handler(async ({ data, context }) => {
    const adminId = await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const { data: existing } = await supabaseAdmin
      .from("game_session_closures")
      .select("id, status")
      .eq("game_session_id", data.gameSessionId)
      .maybeSingle();
    requireClosedNight(existing?.status);

    const { data: row, error } = await supabaseAdmin
      .from("game_session_closures")
      .update({
        status: "reopened",
        reopened_at: new Date().toISOString(),
        reopened_by: adminId,
        reopen_reason: data.reason,
      })
      .eq("game_session_id", data.gameSessionId)
      .eq("status", "closed")
      .select()
      .maybeSingle();
    if (error) throw new Error(`Falha ao reabrir a noite: ${error.message}`);

    return row;
  });
