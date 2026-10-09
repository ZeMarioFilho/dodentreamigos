import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { assertAdmin } from "@/lib/admin/auth.functions";
import {
  CATEGORY_VALUES,
  IMPROVEMENT_BUCKET,
  PRIORITY_VALUES,
  SORT_VALUES,
  STATUS_VALUES,
  attachmentPath,
  hasCompletionSummary,
  isPathOfRequest,
  sanitizeSearch,
  validateAttachment,
} from "./improvements";

/**
 * Central de Melhorias — operações de servidor.
 * Toda operação exige sessão válida (requireSupabaseAuth) e administrador (assertAdmin).
 * O autor vem sempre de context.userId; nada de autoria é aceito do navegador.
 * Histórico, código e datas de ciclo de vida são gerados pelo banco (gatilhos).
 */

async function admin(context: { supabase: any; userId: string }) {
  await assertAdmin(context);
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as any;
}

function check<T>(res: { data: T; error: any }, msg: string): T {
  if (res.error) {
    console.error(`[melhorias] ${msg}:`, res.error.message);
    throw new Error(msg);
  }
  return res.data;
}

const optText = (max: number) =>
  z
    .string()
    .max(max)
    .nullable()
    .optional()
    .transform((v) => (v == null || v.trim() === "" ? null : v));

const editable = z.object({
  title: z.string().trim().min(1, "Título obrigatório").max(200),
  description: z.string().trim().min(1, "Descrição obrigatória").max(20000),
  category: z.enum(CATEGORY_VALUES),
  priority: z.enum(PRIORITY_VALUES),
  responsible_user_id: z.string().uuid().nullable().optional().transform((v) => v ?? null),
  due_date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .nullable()
    .optional()
    .or(z.literal("").transform(() => null))
    .transform((v) => v || null),
  acceptance_criteria: optText(20000),
  observations: optText(20000),
  implementation_summary: optText(20000),
});

async function assertResponsibleIsAdmin(db: any, userId: string | null) {
  if (!userId) return;
  const { data } = await db.from("user_roles").select("user_id").eq("user_id", userId).eq("role", "admin").maybeSingle();
  if (!data) throw new Error("Responsável inválido: precisa ser um administrador.");
}

const REQ_COLS =
  "id, code, code_number, title, category, priority, status, responsible_user_id, due_date, implementation_summary, created_at, updated_at, completed_at, cancelled_at";

// ---------- Leitura ----------
export const listImprovementBoard = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const db = await admin(context);
    const rows = check(
      await db.from("improvement_requests").select(REQ_COLS).is("deleted_at", null).order("code_number", { ascending: false }).limit(1000),
      "Falha ao carregar solicitações",
    ) as any[];
    const ids = rows.map((r) => r.id);
    const counts = new Map<string, number>();
    if (ids.length) {
      const att = check(
        await db.from("improvement_attachments").select("request_id").is("deleted_at", null).in("request_id", ids),
        "Falha ao carregar anexos",
      ) as any[];
      for (const a of att) counts.set(a.request_id, (counts.get(a.request_id) ?? 0) + 1);
    }
    return rows.map((r) => ({ ...r, attachments: counts.get(r.id) ?? 0 }));
  });

export const listImprovements = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .object({
        search: z.string().max(200).optional().default(""),
        status: z.enum(STATUS_VALUES).nullable().optional(),
        priority: z.enum(PRIORITY_VALUES).nullable().optional(),
        category: z.enum(CATEGORY_VALUES).nullable().optional(),
        responsible: z.string().uuid().nullable().optional(),
        sort: z.enum(SORT_VALUES).default("code_desc"),
        page: z.number().int().min(1).max(10000).default(1),
        pageSize: z.number().int().min(5).max(100).default(20),
      })
      .parse(d ?? {}),
  )
  .handler(async ({ context, data }) => {
    const db = await admin(context);
    let q = db.from("improvement_requests").select(REQ_COLS, { count: "exact" }).is("deleted_at", null);
    const s = sanitizeSearch(data.search);
    if (s) {
      const num = s.toUpperCase().match(/^(?:DEA-?)?0*(\d{1,6})$/);
      q = num ? q.or(`title.ilike.*${s}*,code_number.eq.${Number(num[1])}`) : q.ilike("title", `%${s}%`);
    }
    if (data.status) q = q.eq("status", data.status);
    if (data.priority) q = q.eq("priority", data.priority);
    if (data.category) q = q.eq("category", data.category);
    if (data.responsible) q = q.eq("responsible_user_id", data.responsible);
    switch (data.sort) {
      case "code_asc": q = q.order("code_number", { ascending: true }); break;
      case "created_desc": q = q.order("created_at", { ascending: false }); break;
      case "updated_desc": q = q.order("updated_at", { ascending: false }); break;
      case "priority": q = q.order("priority", { ascending: true }).order("code_number", { ascending: false }); break;
      case "due_asc": q = q.order("due_date", { ascending: true, nullsFirst: false }).order("code_number", { ascending: false }); break;
      default: q = q.order("code_number", { ascending: false });
    }
    const from = (data.page - 1) * data.pageSize;
    const res = await q.range(from, from + data.pageSize - 1);
    const rows = check(res, "Falha ao pesquisar solicitações") as any[];
    return { rows, total: res.count ?? 0, page: data.page, pageSize: data.pageSize };
  });

export const listImprovementResponsibles = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const db = await admin(context);
    const roles = check(await db.from("user_roles").select("user_id").eq("role", "admin"), "Falha ao listar administradores") as any[];
    const out: { id: string; label: string }[] = [];
    for (const r of roles) {
      const { data } = await db.auth.admin.getUserById(r.user_id);
      out.push({ id: r.user_id, label: data?.user?.email ?? `Administrador ${String(r.user_id).slice(0, 8)}` });
    }
    return out.sort((a, b) => a.label.localeCompare(b.label));
  });

async function cleanupOrphans(db: any, requestId: string) {
  // Remove arquivos enviados há mais de 1h que nunca foram registrados (falha entre envio e registro).
  const { data: objs } = await db.storage.from(IMPROVEMENT_BUCKET).list(`requests/${requestId}`, { limit: 1000 });
  if (!objs?.length) return 0;
  const { data: rows } = await db.from("improvement_attachments").select("storage_path").eq("request_id", requestId);
  const known = new Set((rows || []).map((r: any) => r.storage_path));
  const cutoff = Date.now() - 60 * 60 * 1000;
  const orphans = objs
    .filter((o: any) => o.id && !known.has(`requests/${requestId}/${o.name}`) && new Date(o.created_at).getTime() < cutoff)
    .map((o: any) => `requests/${requestId}/${o.name}`);
  if (orphans.length) await db.storage.from(IMPROVEMENT_BUCKET).remove(orphans);
  return orphans.length;
}

export const getImprovement = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ context, data }) => {
    const db = await admin(context);
    const request = check(
      await db.from("improvement_requests").select("*").eq("id", data.id).is("deleted_at", null).maybeSingle(),
      "Falha ao carregar a solicitação",
    );
    if (!request) throw new Error("Solicitação não encontrada.");
    const attachments = check(
      await db
        .from("improvement_attachments")
        .select("id, file_name, mime_type, file_size, uploaded_by, created_at")
        .eq("request_id", data.id)
        .is("deleted_at", null)
        .order("created_at"),
      "Falha ao carregar anexos",
    );
    const history = check(
      await db
        .from("improvement_history")
        .select("id, event_type, field_name, old_value, new_value, description, actor_user_id, created_at")
        .eq("request_id", data.id)
        .order("created_at")
        .order("id"),
      "Falha ao carregar histórico",
    );
    try {
      await cleanupOrphans(db, data.id);
    } catch (e: any) {
      console.error("[melhorias] limpeza de órfãos falhou:", e?.message);
    }
    return { request: request as any, attachments: (attachments ?? []) as any[], history: (history ?? []) as any[] };
  });

// ---------- Escrita ----------
export const createImprovement = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => editable.parse(d))
  .handler(async ({ context, data }) => {
    const db = await admin(context);
    await assertResponsibleIsAdmin(db, data.responsible_user_id);
    const row = check(
      await db
        .from("improvement_requests")
        .insert({ ...data, created_by: context.userId, updated_by: context.userId })
        .select("id, code")
        .single(),
      "Falha ao criar solicitação",
    ) as any;
    return { id: row.id as string, code: row.code as string };
  });

export const updateImprovement = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => editable.extend({ id: z.string().uuid() }).parse(d))
  .handler(async ({ context, data }) => {
    const db = await admin(context);
    await assertResponsibleIsAdmin(db, data.responsible_user_id);
    const { id, ...fields } = data;
    const row = check(
      await db
        .from("improvement_requests")
        .update({ ...fields, updated_by: context.userId })
        .eq("id", id)
        .is("deleted_at", null)
        .select("id")
        .maybeSingle(),
      "Falha ao salvar solicitação",
    );
    if (!row) throw new Error("Solicitação não encontrada.");
    return { ok: true };
  });

export const setImprovementStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .object({
        id: z.string().uuid(),
        status: z.enum(STATUS_VALUES),
        implementation_summary: optText(20000),
      })
      .parse(d),
  )
  .handler(async ({ context, data }) => {
    const db = await admin(context);
    if (data.status === "concluido") {
      const cur = check(
        await db.from("improvement_requests").select("implementation_summary").eq("id", data.id).is("deleted_at", null).maybeSingle(),
        "Falha ao validar a solicitação",
      ) as any;
      if (!cur) throw new Error("Solicitação não encontrada.");
      if (!hasCompletionSummary(data.implementation_summary, cur.implementation_summary))
        throw new Error("Informe o resumo da implementação para concluir.");
    }
    const patch: Record<string, unknown> = { status: data.status, updated_by: context.userId };
    if (data.status === "concluido" && data.implementation_summary) patch["implementation_summary"] = data.implementation_summary;
    const row = check(
      await db
        .from("improvement_requests")
        .update(patch)
        .eq("id", data.id)
        .is("deleted_at", null)
        .select("id, status, completed_at, cancelled_at")
        .maybeSingle(),
      "Falha ao alterar status",
    );
    if (!row) throw new Error("Solicitação não encontrada.");
    return row as { id: string; status: string; completed_at: string | null; cancelled_at: string | null };
  });

// ---------- Anexos ----------
const fileMeta = z.object({
  requestId: z.string().uuid(),
  fileName: z.string().trim().min(1).max(255),
  mimeType: z.string().min(1).max(200),
  size: z.number().int().positive(),
});

export const createAttachmentUpload = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => fileMeta.parse(d))
  .handler(async ({ context, data }) => {
    const db = await admin(context);
    const err = validateAttachment(data.fileName, data.mimeType, data.size);
    if (err) throw new Error(err);
    const req = check(
      await db.from("improvement_requests").select("id").eq("id", data.requestId).is("deleted_at", null).maybeSingle(),
      "Falha ao validar a solicitação",
    );
    if (!req) throw new Error("Solicitação não encontrada.");
    const path = attachmentPath(data.requestId, crypto.randomUUID(), data.fileName);
    const signed = check(
      await db.storage.from(IMPROVEMENT_BUCKET).createSignedUploadUrl(path),
      "Falha ao preparar o envio",
    ) as any;
    return { path, token: signed.token as string };
  });

export const confirmAttachmentUpload = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => fileMeta.extend({ path: z.string().max(300) }).parse(d))
  .handler(async ({ context, data }) => {
    const db = await admin(context);
    if (!isPathOfRequest(data.path, data.requestId)) throw new Error("Caminho de anexo inválido.");
    const err = validateAttachment(data.fileName, data.mimeType, data.size);
    if (err) throw new Error(err);

    const folder = `requests/${data.requestId}`;
    const name = data.path.slice(folder.length + 1);
    const { data: objs, error: listErr } = await db.storage.from(IMPROVEMENT_BUCKET).list(folder, { search: name, limit: 5 });
    if (listErr) throw new Error("Falha ao verificar o arquivo enviado.");
    const obj = (objs || []).find((o: any) => o.name === name);
    if (!obj) throw new Error("Arquivo não encontrado no armazenamento. Envie novamente.");

    const realSize = Number(obj.metadata?.size ?? 0);
    const realMime = String(obj.metadata?.mimetype ?? "");
    const realErr = validateAttachment(data.fileName, realMime, realSize);
    if (realErr) {
      await db.storage.from(IMPROVEMENT_BUCKET).remove([data.path]);
      throw new Error(realErr);
    }

    // Repetição segura: se já registrado, devolve o registro existente.
    const existing = (await db.from("improvement_attachments").select("id").eq("storage_path", data.path).maybeSingle()).data;
    if (existing) return { id: existing.id as string };

    const ins = await db
      .from("improvement_attachments")
      .insert({
        request_id: data.requestId,
        file_name: data.fileName,
        storage_path: data.path,
        mime_type: realMime,
        file_size: realSize,
        uploaded_by: context.userId,
      })
      .select("id")
      .single();
    if (ins.error) {
      await db.storage.from(IMPROVEMENT_BUCKET).remove([data.path]);
      console.error("[melhorias] registro do anexo falhou:", ins.error.message);
      throw new Error("Falha ao registrar o anexo. O arquivo foi descartado; tente novamente.");
    }
    return { id: ins.data.id as string };
  });

export const getAttachmentUrl = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid(), download: z.boolean().optional() }).parse(d))
  .handler(async ({ context, data }) => {
    const db = await admin(context);
    const att = check(
      await db.from("improvement_attachments").select("storage_path, file_name").eq("id", data.id).is("deleted_at", null).maybeSingle(),
      "Falha ao localizar anexo",
    ) as any;
    if (!att) throw new Error("Anexo não encontrado.");
    const signed = check(
      await db.storage
        .from(IMPROVEMENT_BUCKET)
        .createSignedUrl(att.storage_path, 300, data.download ? { download: att.file_name } : undefined),
      "Falha ao gerar link do anexo",
    ) as any;
    return { url: signed.signedUrl as string };
  });

export const removeAttachment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid(), confirm: z.literal(true) }).parse(d))
  .handler(async ({ context, data }) => {
    const db = await admin(context);
    const att = check(
      await db.from("improvement_attachments").select("id, storage_path, deleted_at").eq("id", data.id).maybeSingle(),
      "Falha ao localizar anexo",
    ) as any;
    if (!att) throw new Error("Anexo não encontrado.");
    if (att.deleted_at) return { ok: true, alreadyRemoved: true };
    // 1) arquivo; remover arquivo inexistente não é erro (repetição segura)
    const rm = await db.storage.from(IMPROVEMENT_BUCKET).remove([att.storage_path]);
    if (rm.error) throw new Error("Falha ao remover o arquivo. Nada foi alterado; tente novamente.");
    // 2) remoção lógica → histórico pelo gatilho
    check(
      await db
        .from("improvement_attachments")
        .update({ deleted_at: new Date().toISOString(), deleted_by: context.userId })
        .eq("id", att.id)
        .is("deleted_at", null),
      "Arquivo removido, mas falhou o registro. Tente remover novamente",
    );
    return { ok: true, alreadyRemoved: false };
  });
