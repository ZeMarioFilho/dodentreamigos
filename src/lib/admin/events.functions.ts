import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { assertAdmin } from "@/lib/admin/auth.functions";

/**
 * DEA Admin — Consultas de auditoria de eventos (somente leitura).
 *
 * Nenhum evento é alterado, corrigido ou apagado aqui. As consultas são
 * sempre limitadas: nunca carregamos a tabela inteira para montar a tela.
 */

const limitSchema = z.object({
  limit: z.union([z.literal(50), z.literal(100), z.literal(200)]).default(100),
});

/** Últimos eventos importados, na ordem física de ingestão (id decrescente). */
export const listRecentEvents = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => limitSchema.parse(data ?? {}))
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const { data: rows, error } = await supabaseAdmin
      .from("round_events")
      .select(
        "id, event_type, event_time, team, player_name_raw, target_name_raw, raw_line, source_line_number, metadata, source_files(file_name)",
      )
      .order("id", { ascending: false })
      .limit(data.limit);
    if (error) throw new Error(`Falha ao ler eventos: ${error.message}`);

    return (rows || []).map((r: any) => {
      const meta = (r.metadata ?? {}) as any;
      // Capture é um evento físico único com múltiplos jogadores em capture_players.
      // Aqui apenas exibimos os participantes; o modelo físico não é alterado.
      const capturePlayers: string[] = Array.isArray(meta.capture_players)
        ? meta.capture_players
            .map((p: any) => (typeof p === "string" ? p : p?.nickname))
            .filter((n: any): n is string => typeof n === "string" && n.length > 0)
        : [];

      return {
        id: String(r.id),
        event_type: r.event_type,
        event_time: r.event_time,
        team: r.team ?? null,
        player: r.player_name_raw ?? null,
        target: r.target_name_raw ?? null,
        weapon: typeof meta.weapon === "string" && meta.weapon ? meta.weapon : null,
        capture_players: capturePlayers,
        raw_line: r.raw_line,
        line: r.source_line_number ?? null,
        file_name: r.source_files?.file_name ?? null,
      };
    });
  });

/** Eventos não reconhecidos pelo parser — auditoria, somente leitura. */
export const listUnrecognizedEvents = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) =>
    z
      .object({
        limit: z.number().int().min(1).max(500).default(200),
        sourceFileIds: z.array(z.string().uuid()).optional(),
      })
      .parse(data ?? {}),
  )
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    let query = supabaseAdmin
      .from("unrecognized_events")
      .select(
        "id, event_time, raw_line, reason, source_line_number, created_at, source_files(file_name)",
      )
      .order("created_at", { ascending: false })
      .order("source_line_number", { ascending: true })
      .limit(data.limit);

    if (data.sourceFileIds && data.sourceFileIds.length > 0) {
      query = query.in("source_file_id", data.sourceFileIds);
    }

    const { data: rows, error } = await query;
    if (error) throw new Error(`Falha ao ler eventos desconhecidos: ${error.message}`);

    return (rows || []).map((r: any) => ({
      id: r.id,
      event_time: r.event_time ?? r.created_at,
      file_name: r.source_files?.file_name ?? null,
      line: r.source_line_number ?? null,
      type: "UNKNOWN_EVENT",
      raw_line: r.raw_line,
      reason: r.reason ?? null,
    }));
  });
