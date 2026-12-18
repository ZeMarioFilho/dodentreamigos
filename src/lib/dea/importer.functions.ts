import { isTechnicalPlayerName } from "./technical-players";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { parseLogContent, isPersistableEvent } from "./parser";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { assertAdmin } from "@/lib/admin/auth.functions";
import { createHash } from "crypto";
import type { ParsedEvent } from "./types";
import { pickPairMapSession, resolveNightDate } from "./integrity";

/**
 * Importação A+B transportada do DEA Importador (Etapa 3B).
 * Regras de parsing, idempotência, Storage e auditoria preservadas.
 * O cliente service role é carregado apenas dentro do handler (servidor).
 */

type AdminClient = any;

const fileInput = z.object({
  filename: z.string(),
  content: z.string(),
  fileHash: z.string(),
  fileSize: z.number(),
});
type FileInput = z.infer<typeof fileInput>;

interface FileResult {
  role: 'A' | 'B';
  fileNumber: 1 | 2;
  fileName: string;
  fileHash: string;
  status: 'imported' | 'duplicate' | 'error';
  sourceFileId: string | null;
  lineCount: number;
  eventCount?: number;
  unknownEventCount?: number;
  technicalEventCount?: number;
  playerCount?: number;
  reprocessed?: boolean;
  error?: string;
  timings?: Record<string, number>;
  /** Registro de source_files criado nesta importação (não existia antes). */
  createdNow?: boolean;
  /** Log enviado ao Storage nesta importação. */
  storagePath?: string | null;
}

/** Resolve a noite e o mapa a partir do Arquivo A (sem criar a Map Session). */
async function resolveNightAndMap(supabaseAdmin: AdminClient, parsedA: ParsedEvent[], chosenDate?: string) {
  const firstTimestamp = parsedA.find((e) => e.timestamp)?.timestamp;
  const sessionDate = resolveNightDate(chosenDate, firstTimestamp);

  const mapEvent = parsedA.find(
    (e) => e.type === 'Map_Load' && typeof (e.metadata as any)?.map === 'string'
  );
  const mapCode: string | null = mapEvent ? String((mapEvent.metadata as any).map) : null;
  if (!mapCode) {
    throw new Error(
      'Mapa não identificado no Arquivo A (nenhum "Loading map"/"Started map"). ' +
      'O par não foi importado.'
    );
  }

  const { data: session, error: sessionErr } = await supabaseAdmin
    .from('game_sessions')
    .upsert({ game_date: sessionDate }, { onConflict: 'game_date' })
    .select()
    .single();
  if (sessionErr) throw new Error(`Falha ao criar game session: ${sessionErr.message}`);

  const mapName = mapCode
    .replace(/^dod_/, '')
    .replace(/[_-]+/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());

  const { data: map, error: mapErr } = await supabaseAdmin
    .from('maps')
    .upsert({ code: mapCode, name: mapName }, { onConflict: 'code' })
    .select()
    .single();
  if (mapErr) throw new Error(`Falha ao garantir o mapa: ${mapErr.message}`);

  return { mapCode, mapName, mapId: map.id as string, gameSessionId: session.id as string, sessionDate, firstTimestamp };
}

/**
 * Map Session do par. Cada par A+B é uma partida: um par novo ganha sempre a
 * próxima Map Session da noite, mesmo que o mapa já tenha sido jogado antes.
 * Só reaproveita quando o próprio par já foi registrado (reimportação).
 */
async function resolvePairMapSession(
  supabaseAdmin: AdminClient,
  night: { gameSessionId: string; mapId: string; firstTimestamp?: string | undefined },
  hashes: string[],
) {
  const { data: known, error: knownErr } = await supabaseAdmin
    .from('source_files')
    .select('game_session_id, map_session_id')
    .in('file_hash', hashes);
  if (knownErr) throw new Error(`Falha ao consultar arquivos já importados: ${knownErr.message}`);
  const reused = pickPairMapSession(known ?? [], night.gameSessionId);
  if (reused) return { mapSessionId: reused, mapSessionCreated: false };

  const { data: seqRow } = await supabaseAdmin
    .from('map_sessions')
    .select('sequence_number')
    .eq('game_session_id', night.gameSessionId)
    .order('sequence_number', { ascending: false })
    .limit(1)
    .maybeSingle();
  const nextSeq = (seqRow?.sequence_number ?? 0) + 1;

  const { data: mapSession, error: mapSessionErr } = await supabaseAdmin
    .from('map_sessions')
    .insert({
      game_session_id: night.gameSessionId,
      map_id: night.mapId,
      sequence_number: nextSeq,
      started_at: night.firstTimestamp || null,
    })
    .select()
    .single();
  if (mapSessionErr) throw new Error(`Falha ao criar map session: ${mapSessionErr.message}`);
  return { mapSessionId: mapSession.id as string, mapSessionCreated: true };
}

/**
 * Desfaz o que este par gravou quando a ingestão falha, para que a noite
 * nunca fique com só metade do par. Arquivos que já existiam antes (par
 * duplicado) não são tocados; um arquivo reprocessado fica marcado com erro
 * e sem eventos.
 */
async function rollbackPair(
  supabaseAdmin: AdminClient,
  results: FileResult[],
  mapSession: { mapSessionId: string; mapSessionCreated: boolean } | null,
): Promise<string | null> {
  const problems: string[] = [];
  const check = (label: string, error: { message: string } | null) => { if (error) problems.push(`${label}: ${error.message}`); };
  for (const r of results) {
    if (!r.sourceFileId || r.status === 'duplicate') continue;
    const { error: evErr } = await supabaseAdmin.from('round_events').delete().eq('source_file_id', r.sourceFileId);
    check('eventos', evErr);
    const { error: unkErr } = await supabaseAdmin.from('unrecognized_events').delete().eq('source_file_id', r.sourceFileId);
    check('auditoria', unkErr);
    if (r.createdNow) {
      if (r.storagePath) {
        const { error: stErr } = await supabaseAdmin.storage.from('dea-logs').remove([r.storagePath]);
        check('storage', stErr);
      }
      const { error: sfErr } = await supabaseAdmin.from('source_files').delete().eq('id', r.sourceFileId);
      check('arquivo', sfErr);
    } else {
      const { error: sfErr } = await supabaseAdmin
        .from('source_files')
        .update({ import_status: 'error', error_message: r.error ?? 'Par desfeito por falha no outro arquivo.', imported_at: null })
        .eq('id', r.sourceFileId);
      check('arquivo', sfErr);
    }
  }
  if (mapSession?.mapSessionCreated) {
    const { count } = await supabaseAdmin
      .from('source_files')
      .select('id', { count: 'exact', head: true })
      .eq('map_session_id', mapSession.mapSessionId);
    if ((count ?? 0) === 0) {
      const { error: msErr } = await supabaseAdmin.from('map_sessions').delete().eq('id', mapSession.mapSessionId);
      check('partida', msErr);
    }
  }
  return problems.length ? problems.join('; ') : null;
}

/** Ingere um arquivo individual dentro de uma Map Session já resolvida. */
async function ingestFile(
  supabaseAdmin: AdminClient,
  file: FileInput,
  ctx: { gameSessionId: string; mapSessionId: string; fileNumber: 1 | 2; role: 'A' | 'B' }
): Promise<FileResult> {
  const timings: Record<string, number> = {};
  let mark = Date.now();
  const lap = (name: string) => { timings[name] = Date.now() - mark; mark = Date.now(); };

  const lineCount = file.content.split(/\r?\n/).filter((l) => l.trim().length > 0).length;
  let sourceFileId: string | null = null;
  let createdNow = false;
  let storagePath: string | null = null;
  const base = {
    role: ctx.role,
    fileNumber: ctx.fileNumber,
    fileName: file.filename,
    fileHash: file.fileHash,
  } as const;

  try {
    const { data: existing } = await supabaseAdmin
      .from('source_files')
      .select('id, import_status, storage_path')
      .eq('file_hash', file.fileHash)
      .maybeSingle();
    lap('hash');

    if (existing && existing.import_status === 'imported') {
      // Idempotência por arquivo: não reprocessa, apenas garante o vínculo/ordem.
      await supabaseAdmin
        .from('source_files')
        .update({
          game_session_id: ctx.gameSessionId,
          map_session_id: ctx.mapSessionId,
          file_number: ctx.fileNumber,
        })
        .eq('id', existing.id);
      return { ...base, status: 'duplicate', sourceFileId: existing.id, lineCount, timings };
    }

    const parsed = parseLogContent(file.content);
    lap('parsing');

    let reprocessed = false;
    if (existing) {
      // Reprocessamento seguro de arquivo em estado error/importing.
      reprocessed = true;
      sourceFileId = existing.id;
      await supabaseAdmin
        .from('source_files')
        .update({
          import_status: 'importing',
          error_message: null,
          imported_at: null,
          game_session_id: ctx.gameSessionId,
          map_session_id: ctx.mapSessionId,
          file_number: ctx.fileNumber,
          file_name: file.filename,
          file_size: file.fileSize,
        })
        .eq('id', sourceFileId);

      // Limpeza restrita a ESTE source_file (evita conflito de event_hash).
      const { error: delEvErr } = await supabaseAdmin
        .from('round_events')
        .delete()
        .eq('source_file_id', sourceFileId);
      if (delEvErr) throw new Error(`Falha ao limpar eventos anteriores: ${delEvErr.message}`);
      const { error: delUnkErr } = await supabaseAdmin
        .from('unrecognized_events')
        .delete()
        .eq('source_file_id', sourceFileId);
      if (delUnkErr) throw new Error(`Falha ao limpar auditoria anterior: ${delUnkErr.message}`);
    } else {
      const { data: sourceFile, error: fileErr } = await supabaseAdmin
        .from('source_files')
        .insert({
          game_session_id: ctx.gameSessionId,
          map_session_id: ctx.mapSessionId,
          file_number: ctx.fileNumber,
          file_name: file.filename,
          file_size: file.fileSize,
          file_hash: file.fileHash,
          import_status: 'importing',
        })
        .select()
        .single();
      if (fileErr) throw new Error(`Falha ao registrar source file: ${fileErr.message}`);
      sourceFileId = sourceFile.id;
      createdNow = true;
    }
    lap('registro');

    // Storage: upload individual, apenas se ainda não houver raw log preservado.
    if (!existing?.storage_path) {
      const path = `logs/${Date.now()}_${file.filename}`;
      const { error: uploadError } = await supabaseAdmin.storage
        .from('dea-logs')
        .upload(path, file.content, { contentType: 'text/plain', upsert: false });
      if (uploadError) throw new Error(`Erro no upload do log: ${uploadError.message}`);
      storagePath = path;
      await supabaseAdmin.from('source_files').update({ storage_path: path }).eq('id', sourceFileId);
    }
    lap('storage');

    // Auditoria de padrões desconhecidos
    const unknownRows = parsed
      .filter((e) => e.type === 'UNKNOWN_EVENT')
      .map((e) => ({
        source_file_id: sourceFileId,
        source_line_number: e.source_line_number ?? null,
        event_time: e.timestamp,
        raw_line: e.raw_line,
        reason: 'padrao_nao_reconhecido',
      }));
    const technicalEventCount = parsed.filter((e) => e.type === 'Technical').length;
    if (unknownRows.length > 0) {
      const { error: unkErr } = await supabaseAdmin
        .from('unrecognized_events')
        .upsert(unknownRows, { onConflict: 'source_file_id,source_line_number' });
      if (unkErr) throw new Error(`Falha ao auditar eventos desconhecidos: ${unkErr.message}`);
    }

    const persistableEvents = parsed.filter((e) => isPersistableEvent(e.type));
    const playerCache = new Map<string, string>();
    const BATCH_SIZE = 500;

    for (let i = 0; i < persistableEvents.length; i += BATCH_SIZE) {
      const batch = persistableEvents.slice(i, i + BATCH_SIZE);
      const eventsToInsert: any[] = [];

      for (const event of batch) {
        let playerId: string | null = null;
        if (event.player_name && !isTechnicalPlayerName(event.player_name)) {
          if (playerCache.has(event.player_name)) {
            playerId = playerCache.get(event.player_name) || null;
          } else {
            const steamIdMatch = event.raw_line.match(/<(?<steamid>\[U:1:\d+\])>/);
            const steamId = steamIdMatch?.groups?.['steamid'] || null;
            const { data: player, error: playerErr } = await supabaseAdmin
              .from('players')
              .upsert({
                display_name: event.player_name,
                nickname: event.player_name,
                steam_id: steamId,
              }, { onConflict: 'steam_id' })
              .select()
              .single();
            if (!playerErr && player) {
              playerId = player.id;
              playerCache.set(event.player_name, player.id);
            }
          }
        }

        const eventHash = createHash('sha256')
          .update(`${sourceFileId}|${event.source_line_number}|${event.timestamp}|${event.type}|${event.raw_line}`)
          .digest('hex');

        eventsToInsert.push({
          round_id: null,
          source_file_id: sourceFileId,
          event_type: event.type,
          event_time: event.timestamp,
          player_id: playerId,
          player_name_raw: event.player_name || null,
          team: event.team || null,
          flag_name: event.flag_name || null,
          flag_index: (event.metadata as any)?.flag_index ?? null,
          raw_line: event.raw_line,
          source_line_number: event.source_line_number ?? null,
          metadata: event.metadata || null,
          event_hash: eventHash,
        });
      }

      const { error: batchErr } = await supabaseAdmin.from('round_events').insert(eventsToInsert);
      if (batchErr) throw new Error(`Falha na carga de eventos: ${batchErr.message}`);
    }
    lap('carga_eventos');

    // Só marca imported depois de TODO o processamento do arquivo.
    await supabaseAdmin
      .from('source_files')
      .update({ import_status: 'imported', imported_at: new Date().toISOString(), error_message: null })
      .eq('id', sourceFileId);

    return {
      ...base,
      status: 'imported',
      sourceFileId,
      lineCount,
      eventCount: persistableEvents.length,
      unknownEventCount: unknownRows.length,
      technicalEventCount,
      playerCount: playerCache.size,
      reprocessed,
      timings,
      createdNow,
      storagePath,
    };
  } catch (err: any) {
    if (sourceFileId) {
      await supabaseAdmin
        .from('source_files')
        .update({ import_status: 'error', error_message: err?.message || 'Erro desconhecido' })
        .eq('id', sourceFileId);
    }
    return {
      ...base,
      status: 'error',
      sourceFileId,
      lineCount,
      error: err?.message || 'Erro desconhecido',
      timings,
      createdNow,
      storagePath,
    };
  }
}

/**
 * Importação por PAR de arquivos:
 *   Arquivo A (file_number = 1) → identifica mapa/session/map_session
 *   Arquivo B (file_number = 2) → herda a Map Session de A
 * A chamada de rebuild usa apenas a interface já existente (Etapa 2);
 * a implementação de rebuild permanece fora do escopo desta etapa (Etapa 3C).
 */
export const importLogPair = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({
    fileA: fileInput,
    fileB: fileInput,
    /** Data da noite escolhida pelo admin (YYYY-MM-DD); vazia = data do Arquivo A. */
    gameDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  }).parse(data))
  .handler(async ({ data, context }) => {
    const actorId = await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const t0 = Date.now();
    const steps: { step: string; status: string; detail?: string | undefined }[] = [];

    if (data.fileA.fileHash === data.fileB.fileHash) {
      return {
        status: 'error' as const,
        error: 'Arquivo A e Arquivo B são o mesmo arquivo (hash idêntico).',
        steps,
        totalMs: Date.now() - t0,
      };
    }

    // 1. Resolver a noite e o mapa a partir do Arquivo A (uma única vez).
    let night;
    try {
      const parsedA = parseLogContent(data.fileA.content);
      night = await resolveNightAndMap(supabaseAdmin, parsedA, data.gameDate);
    } catch (err: any) {
      steps.push({ step: 'resolucao_map_session', status: 'error', detail: err?.message });
      return {
        status: 'error' as const,
        error: err?.message || 'Falha ao resolver a noite pelo Arquivo A.',
        steps,
        totalMs: Date.now() - t0,
      };
    }

    const { beginNightOperation, finishNightOperation } = await import("./integrity.server");
    const operationId = await beginNightOperation(supabaseAdmin, night.gameSessionId, actorId, "import");
    let succeeded = false;
    try {
    // 2. Map Session do par: nova partida, ou a mesma se o par já foi registrado.
    let resolved;
    try {
      const ms = await resolvePairMapSession(supabaseAdmin, night, [data.fileA.fileHash, data.fileB.fileHash]);
      resolved = { ...night, ...ms };
      steps.push({
        step: 'resolucao_map_session',
        status: 'ok',
        detail: `${resolved.mapCode} → ${resolved.mapSessionId}${resolved.mapSessionCreated ? ' (criada)' : ' (reutilizada)'}`,
      });
    } catch (err: any) {
      steps.push({ step: 'resolucao_map_session', status: 'error', detail: err?.message });
      return {
        status: 'error' as const,
        error: err?.message || 'Falha ao resolver a Map Session pelo Arquivo A.',
        steps,
        totalMs: Date.now() - t0,
      };
    }

    const ctxBase = { gameSessionId: resolved.gameSessionId, mapSessionId: resolved.mapSessionId };

    // 3. Ingestão A → B. Se qualquer um falhar, o par inteiro é desfeito.
    const resultA = await ingestFile(supabaseAdmin, data.fileA, { ...ctxBase, fileNumber: 1, role: 'A' });
    steps.push({ step: 'ingestao_A', status: resultA.status, detail: resultA.error });

    const resultB = resultA.status === 'error'
      ? null
      : await ingestFile(supabaseAdmin, data.fileB, { ...ctxBase, fileNumber: 2, role: 'B' });
    if (resultB) steps.push({ step: 'ingestao_B', status: resultB.status, detail: resultB.error });
    else steps.push({ step: 'ingestao_B', status: 'skipped', detail: 'Arquivo A falhou' });

    const failed = resultA.status === 'error' || resultB?.status === 'error';
    if (failed) {
      const rollbackError = await rollbackPair(supabaseAdmin, resultB ? [resultA, resultB] : [resultA], resolved);
      steps.push({
        step: 'desfazer_par',
        status: rollbackError ? 'error' : 'ok',
        detail: rollbackError ?? 'nada deste par ficou gravado',
      });
      const cause = resultA.error || resultB?.error || 'Falha na importação do par.';
      return {
        status: 'error' as const,
        error: rollbackError
          ? `${cause} Não foi possível desfazer tudo (${rollbackError}); use o Reprocessamento desta noite.`
          : `${cause} Nada deste par foi gravado; corrija e importe de novo.`,
        mapCode: resolved.mapCode,
        mapName: resolved.mapName,
        sessionDate: resolved.sessionDate,
        fileA: resultA,
        fileB: resultB,
        steps,
        totalMs: Date.now() - t0,
      };
    }
    const okB = resultB as FileResult;

    // 4. Rebuild único.
    const anyImported = resultA.status === 'imported' || okB.status === 'imported';
    let rebuild: any = null;
    let rebuildError: string | null = null;

    if (anyImported) {
      try {
        const { rebuildMapSession } = await import('./reconstruct.server');
        rebuild = await rebuildMapSession(resolved.mapSessionId);
        steps.push({ step: 'rebuild', status: 'ok', detail: `${rebuild.rounds.length} rounds` });
      } catch (err: any) {
        rebuildError = err?.message || 'Erro desconhecido no rebuild';
        steps.push({ step: 'rebuild', status: 'error', detail: rebuildError ?? undefined });
      }
    } else {
      steps.push({ step: 'rebuild', status: 'skipped', detail: 'nenhum arquivo novo (par duplicado)' });
    }

    // Arquivos gravados mas reconstrução falhou: o par fica completo e pode ser
    // reconstruído depois (Rebuild/Reprocessamento), por isso é "partial".
    const pairStatus: 'success' | 'partial' | 'duplicate' =
      rebuildError ? 'partial' : anyImported ? 'success' : 'duplicate';

    succeeded = pairStatus === "success" || pairStatus === "duplicate";
    return {
      status: pairStatus,
      mapCode: resolved.mapCode,
      mapName: resolved.mapName,
      mapSessionId: resolved.mapSessionId,
      mapSessionCreated: resolved.mapSessionCreated,
      sessionDate: resolved.sessionDate,
      fileA: resultA,
      fileB: okB,
      rebuild,
      rebuildError,
      rebuildFileNames: rebuild?.fileNames ?? null,
      roundCountRebuilt: rebuild?.rounds.length ?? null,
      participationCount: rebuild?.participationCount ?? null,
      conquerorsCreated: rebuild?.conquerorsCreated ?? null,
      steps,
      totalMs: Date.now() - t0,
    };
    } finally { await finishNightOperation(supabaseAdmin, operationId, succeeded); }
  });

/**
 * Importação em Lote — consulta somente leitura: quais hashes já constam em
 * source_files. Mesma verificação administrativa do importador.
 */
export const checkImportedHashes = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({
    hashes: z.array(z.string().regex(/^[a-f0-9]{64}$/)).max(500),
  }).parse(data))
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    if (data.hashes.length === 0) return { imported: [] as string[] };
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: rows, error } = await supabaseAdmin
      .from('source_files')
      .select('file_hash')
      .eq('import_status', 'imported')
      .in('file_hash', data.hashes);
    if (error) throw new Error(error.message);
    return { imported: (rows ?? []).map((r: any) => r.file_hash as string) };
  });
