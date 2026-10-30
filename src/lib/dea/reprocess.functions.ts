import { isTechnicalPlayerName } from "./technical-players";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { assertAdmin } from "@/lib/admin/auth.functions";
import { parseLogContent } from "./parser";
import { buildReprocessRows } from "./reprocess";

/**
 * Reprocessamento administrativo POR ARQUIVO.
 *
 * Relê o objeto original preservado no Storage, aplica o parser ATUAL e
 * substitui SOMENTE os dados derivados daquele source_file:
 *   - round_events do arquivo
 *   - unrecognized_events do arquivo
 *
 * NÃO cria novo source_file, NÃO altera o objeto no Storage, NÃO toca em
 * outros arquivos, rounds, snapshots, ranking ou regras estatísticas.
 * O Rebuild da game_session é executado depois, pelo fluxo já validado.
 */

type AdminClient = any;

const BATCH = 500;

async function fetchAllRows(supabaseAdmin: AdminClient, table: string, sourceFileId: string) {
  const out: any[] = [];
  let from = 0;
  for (;;) {
    const { data, error } = await supabaseAdmin
      .from(table)
      .select("*")
      .eq("source_file_id", sourceFileId)
      .order("id", { ascending: true })
      .range(from, from + 999);
    if (error) throw new Error(`Falha ao ler ${table}: ${error.message}`);
    const rows = data || [];
    out.push(...rows);
    if (rows.length < 1000) break;
    from += 1000;
  }
  return out;
}

async function insertInBatches(supabaseAdmin: AdminClient, table: string, rows: any[]) {
  for (let i = 0; i < rows.length; i += BATCH) {
    const { error } = await supabaseAdmin.from(table).insert(rows.slice(i, i + BATCH));
    if (error) throw new Error(`Falha ao gravar ${table}: ${error.message}`);
  }
}

/** Lista os arquivos já importados que podem ser reprocessados. */
export const listReprocessableFiles = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const { data: files, error } = await supabaseAdmin
      .from("source_files")
      .select(
        "id, file_name, file_hash, file_size, storage_path, import_status, imported_at, game_session_id, map_session_id, game_sessions(game_date)",
      )
      .order("imported_at", { ascending: false, nullsFirst: false })
      .limit(300);
    if (error) throw new Error(`Falha ao listar arquivos: ${error.message}`);

    const out: any[] = [];
    for (const f of files || []) {
      const [{ count: eventCount }, { count: unknownCount }] = await Promise.all([
        supabaseAdmin.from("round_events").select("id", { count: "exact", head: true }).eq("source_file_id", f.id),
        supabaseAdmin
          .from("unrecognized_events")
          .select("id", { count: "exact", head: true })
          .eq("source_file_id", f.id),
      ]);
      out.push({
        id: f.id,
        fileName: f.file_name,
        fileHash: f.file_hash,
        fileSize: f.file_size,
        storagePath: f.storage_path,
        importStatus: f.import_status,
        importedAt: f.imported_at,
        gameSessionId: f.game_session_id,
        gameDate: (f as any).game_sessions?.game_date ?? null,
        eventCount: eventCount ?? 0,
        unknownCount: unknownCount ?? 0,
        canReprocess: Boolean(f.storage_path),
      });
    }
    return out;
  });

/** Reprocessa UM source_file a partir do log original e reconstrói a noite. */
export const reprocessSourceFile = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) =>
    z.object({ sourceFileId: z.string().uuid(), confirm: z.literal(true) }).parse(data),
  )
  .handler(async ({ data, context }) => {
    const actorId = await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const t0 = Date.now();
    const finishedAt = () => new Date().toISOString();

    const { data: file, error: fileErr } = await supabaseAdmin
      .from("source_files")
      .select("id, file_name, storage_path, game_session_id, map_session_id, import_status")
      .eq("id", data.sourceFileId)
      .maybeSingle();
    if (fileErr) return { status: "error" as const, error: `Falha ao ler o arquivo: ${fileErr.message}`, finishedAt: finishedAt() };
    if (!file) return { status: "error" as const, error: "Arquivo inexistente.", finishedAt: finishedAt() };
    if (!file.storage_path)
      return { status: "error" as const, error: "Arquivo sem log original preservado no Storage.", finishedAt: finishedAt() };

    if (!file.game_session_id) throw new Error("Arquivo sem noite associada.");
    const { beginNightOperation, finishNightOperation } = await import("./integrity.server");
    const operationId = await beginNightOperation(supabaseAdmin, file.game_session_id, actorId, "reprocess");
    let succeeded = false;
    try {
    // 1. Ler o objeto original (somente leitura, sem alterar o Storage).
    let content: string;
    try {
      const { data: blob, error: dlErr } = await supabaseAdmin.storage.from("dea-logs").download(file.storage_path);
      if (dlErr || !blob) throw new Error(dlErr?.message || "objeto não encontrado");
      content = await blob.text();
    } catch (err: any) {
      return { status: "error" as const, error: `Falha ao ler o log original: ${err?.message}`, finishedAt: finishedAt() };
    }

    const lineCount = content.split(/\r?\n/).filter((l) => l.trim().length > 0).length;

    // 2. Parser atual.
    const parsed = parseLogContent(content);

    // 3. Jogadores (upsert idempotente, igual à importação).
    const playerIdByName = new Map<string, string>();
    for (const event of parsed) {
      const name = event.player_name;
      if (!name || playerIdByName.has(name) || isTechnicalPlayerName(name)) continue;
      const steamId = event.raw_line.match(/<(?<steamid>\[U:1:\d+\])>/)?.groups?.["steamid"] || null;
      const { data: player } = await supabaseAdmin
        .from("players")
        .upsert({ display_name: name, nickname: name, steam_id: steamId }, { onConflict: "steam_id" })
        .select()
        .single();
      if (player) playerIdByName.set(name, player.id);
    }

    const { eventRows, unknownRows, technicalEventCount } = buildReprocessRows(
      parsed,
      file.id,
      playerIdByName,
    );

    // 4. Backup em memória antes de remover (restauração em caso de falha).
    let previousEvents: any[] = [];
    let previousUnknowns: any[] = [];
    try {
      previousEvents = await fetchAllRows(supabaseAdmin, "round_events", file.id);
      previousUnknowns = await fetchAllRows(supabaseAdmin, "unrecognized_events", file.id);
    } catch (err: any) {
      return { status: "error" as const, error: err?.message, finishedAt: finishedAt() };
    }

    await supabaseAdmin
      .from("source_files")
      .update({ import_status: "importing", error_message: null })
      .eq("id", file.id);

    try {
      const { error: delEv } = await supabaseAdmin.from("round_events").delete().eq("source_file_id", file.id);
      if (delEv) throw new Error(`Falha ao remover eventos anteriores: ${delEv.message}`);
      const { error: delUnk } = await supabaseAdmin
        .from("unrecognized_events")
        .delete()
        .eq("source_file_id", file.id);
      if (delUnk) throw new Error(`Falha ao remover auditoria anterior: ${delUnk.message}`);

      await insertInBatches(supabaseAdmin, "round_events", eventRows);
      await insertInBatches(supabaseAdmin, "unrecognized_events", unknownRows);
    } catch (err: any) {
      // Rollback manual: restaura exatamente o que existia antes.
      let restored = false;
      let restoreError: string | null = null;
      try {
        await supabaseAdmin.from("round_events").delete().eq("source_file_id", file.id);
        await supabaseAdmin.from("unrecognized_events").delete().eq("source_file_id", file.id);
        await insertInBatches(supabaseAdmin, "round_events", previousEvents);
        await insertInBatches(supabaseAdmin, "unrecognized_events", previousUnknowns);
        restored = true;
      } catch (restoreErr: any) {
        restoreError = restoreErr?.message || "falha ao restaurar";
      }
      await supabaseAdmin
        .from("source_files")
        .update({ import_status: "error", error_message: err?.message || "Erro no reprocessamento" })
        .eq("id", file.id);
      return {
        status: "error" as const,
        sourceFileId: file.id,
        fileName: file.file_name,
        error: err?.message || "Erro no reprocessamento",
        restored,
        restoreError,
        finishedAt: finishedAt(),
        durationMs: Date.now() - t0,
      };
    }

    await supabaseAdmin
      .from("source_files")
      .update({ import_status: "imported", imported_at: new Date().toISOString(), error_message: null })
      .eq("id", file.id);

    // 5. Rebuild da game_session pelo fluxo já validado (sem tocar em snapshots).
    let rebuild: any = null;
    let rebuildError: string | null = null;
    if (file.game_session_id) {
      try {
        const { data: mapSessions, error: msErr } = await supabaseAdmin
          .from("map_sessions")
          .select("id")
          .eq("game_session_id", file.game_session_id)
          .order("sequence_number", { ascending: true });
        if (msErr) throw new Error(msErr.message);
        const { rebuildMapSession } = await import("./reconstruct.server");
        const reports: any[] = [];
        for (const ms of mapSessions || []) reports.push(await rebuildMapSession(ms.id));
        rebuild = {
          mapSessionsProcessed: reports.length,
          rounds: reports.reduce((n, r) => n + r.rounds.length, 0),
          participations: reports.reduce((n, r) => n + r.participationCount, 0),
          conquerors: reports.reduce((n, r) => n + r.conquerorsCreated, 0),
        };
      } catch (err: any) {
        rebuildError = err?.message || "Erro no rebuild";
      }
    }

    succeeded = !rebuildError;
    return {
      status: (rebuildError ? "partial" : "success") as "partial" | "success",
      sourceFileId: file.id,
      fileName: file.file_name,
      gameSessionId: file.game_session_id,
      lineCount,
      recognizedEvents: eventRows.length,
      unknownEvents: unknownRows.length,
      technicalEvents: technicalEventCount,
      previousEvents: previousEvents.length,
      previousUnknowns: previousUnknowns.length,
      rebuild,
      rebuildError,
      finishedAt: finishedAt(),
      durationMs: Date.now() - t0,
    };
    } finally { await finishNightOperation(supabaseAdmin, operationId, succeeded); }
  });
