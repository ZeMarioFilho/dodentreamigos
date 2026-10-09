import { useRef, useState, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Paperclip, Loader2, Trash2, Eye, Download, Upload } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { AdminModal, Field, inputCls } from "@/components/admin/AdminModal";
import { StatusBadge, type AdminTone } from "@/components/admin/StatusBadge";
import { Button } from "@/components/ui/button";
import { formatDateBR, formatDateTimeBR } from "@/components/admin/AdminTable";
import {
  ATTACHMENT_ACCEPT,
  FIELD_LABELS,
  IMPROVEMENT_BUCKET,
  IMPROVEMENT_CATEGORIES,
  IMPROVEMENT_PRIORITIES,
  IMPROVEMENT_STATUSES,
  priorityLabel,
  statusLabel,
  validateAttachment,
} from "@/lib/admin/improvements";
import {
  confirmAttachmentUpload,
  createAttachmentUpload,
  createImprovement,
  getAttachmentUrl,
  getImprovement,
  listImprovementResponsibles,
  removeAttachment,
  setImprovementStatus,
  updateImprovement,
} from "@/lib/admin/improvements.functions";

export const PRIORITY_TONE: Record<string, AdminTone> = { critica: "error", alta: "pending", media: "warning", baixa: "neutral" };
export const STATUS_TONE: Record<string, AdminTone> = {
  em_discussao: "info",
  nao_iniciado: "neutral",
  em_andamento: "warning",
  suspenso: "pending",
  concluido: "success",
  cancelado: "error",
};

export function PriorityBadge({ value }: { value: string }) {
  return <StatusBadge tone={PRIORITY_TONE[value] ?? "neutral"}>{priorityLabel(value)}</StatusBadge>;
}
export function ImprovementStatusBadge({ value }: { value: string }) {
  return <StatusBadge tone={STATUS_TONE[value] ?? "neutral"}>{statusLabel(value)}</StatusBadge>;
}

export function useResponsibles() {
  const fn = useServerFn(listImprovementResponsibles);
  const q = useQuery({ queryKey: ["improvement-responsibles"], queryFn: () => fn(), staleTime: 300_000 });
  const list = q.data ?? [];
  const label = (id: string | null | undefined) => (id ? list.find((r) => r.id === id)?.label ?? "Administrador" : null);
  return { list, label };
}

export function invalidateImprovements(qc: ReturnType<typeof useQueryClient>) {
  qc.invalidateQueries({ queryKey: ["improvements"] });
}

function errMsg(e: unknown) {
  return (e as Error)?.message || "Falha inesperada.";
}

// ---------- Formulário ----------
type FormState = {
  title: string;
  description: string;
  category: string;
  priority: string;
  responsible_user_id: string;
  due_date: string;
  acceptance_criteria: string;
  observations: string;
  implementation_summary: string;
};

export function ImprovementFormModal({
  initial,
  onClose,
  onSaved,
}: {
  initial?: (Partial<FormState> & { id: string; code: string }) | null;
  onClose: () => void;
  onSaved: (id: string) => void;
}) {
  const qc = useQueryClient();
  const { list } = useResponsibles();
  const createFn = useServerFn(createImprovement);
  const updateFn = useServerFn(updateImprovement);
  const [f, setF] = useState<FormState>({
    title: initial?.title ?? "",
    description: initial?.description ?? "",
    category: initial?.category ?? "",
    priority: initial?.priority ?? "media",
    responsible_user_id: initial?.responsible_user_id ?? "",
    due_date: initial?.due_date ?? "",
    acceptance_criteria: initial?.acceptance_criteria ?? "",
    observations: initial?.observations ?? "",
    implementation_summary: initial?.implementation_summary ?? "",
  });
  const set = (k: keyof FormState) => (e: { target: { value: string } }) => setF((p) => ({ ...p, [k]: e.target.value }));

  const save = useMutation({
    mutationFn: async () => {
      const payload: any = { ...f, responsible_user_id: f.responsible_user_id || null, due_date: f.due_date || null };
      if (initial) {
        await updateFn({ data: { ...payload, id: initial.id } });
        return initial.id;
      }
      const r = await createFn({ data: payload });
      return r.id;
    },
    onSuccess: (id) => {
      invalidateImprovements(qc);
      onSaved(id);
    },
  });

  const valid = f.title.trim() && f.description.trim() && f.category && f.priority;

  return (
    <AdminModal title={initial ? `Editar ${initial.code}` : "Nova solicitação"} onClose={onClose} wide>
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          if (valid) save.mutate();
        }}
      >
        {!initial && (
          <p className="text-[11px] text-slate-500">
            O código será gerado automaticamente. Toda nova solicitação começa em “Em discussão”.
          </p>
        )}
        <Field label="Título *">
          <input className={inputCls} value={f.title} onChange={set("title")} maxLength={200} required />
        </Field>
        <Field label="Descrição *" hint="Problema ou oportunidade, comportamento atual, comportamento esperado e contexto.">
          <textarea className={`${inputCls} min-h-32`} value={f.description} onChange={set("description")} required />
        </Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Categoria *">
            <select className={inputCls} value={f.category} onChange={set("category")} required>
              <option value="">Selecione…</option>
              {IMPROVEMENT_CATEGORIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </Field>
          <Field label="Prioridade *">
            <select className={inputCls} value={f.priority} onChange={set("priority")}>
              {IMPROVEMENT_PRIORITIES.map((p) => (
                <option key={p.value} value={p.value}>{p.label}</option>
              ))}
            </select>
          </Field>
          <Field label="Responsável">
            <select className={inputCls} value={f.responsible_user_id} onChange={set("responsible_user_id")}>
              <option value="">Sem responsável</option>
              {list.map((r) => (
                <option key={r.id} value={r.id}>{r.label}</option>
              ))}
            </select>
          </Field>
          <Field label="Previsão" hint="Estimativa, não prazo obrigatório.">
            <input type="date" className={inputCls} value={f.due_date} onChange={set("due_date")} />
          </Field>
        </div>
        <Field label="Critérios de aceite">
          <textarea className={`${inputCls} min-h-20`} value={f.acceptance_criteria} onChange={set("acceptance_criteria")} />
        </Field>
        <Field label="Observações">
          <textarea className={`${inputCls} min-h-16`} value={f.observations} onChange={set("observations")} />
        </Field>
        {initial && (
          <Field label="Resumo da implementação">
            <textarea className={`${inputCls} min-h-16`} value={f.implementation_summary} onChange={set("implementation_summary")} />
          </Field>
        )}
        {save.isError && <p className="text-sm text-red-300">{errMsg(save.error)}</p>}
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="ghost" onClick={onClose}>Cancelar</Button>
          <Button type="submit" disabled={!valid || save.isPending}>
            {save.isPending && <Loader2 className="mr-2 size-4 animate-spin" />}
            {initial ? "Salvar" : "Criar solicitação"}
          </Button>
        </div>
      </form>
    </AdminModal>
  );
}

// ---------- Detalhes ----------
function Block({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <div className="text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">{label}</div>
      <div className="mt-1 whitespace-pre-wrap text-sm text-slate-200">{children}</div>
    </div>
  );
}

function historyText(h: any, resp: (id: string) => string | null): string {
  const val = (field: string, v: string | null) => {
    if (v == null || v === "") return "—";
    if (field === "status") return statusLabel(v);
    if (field === "priority") return priorityLabel(v);
    if (field === "responsible_user_id") return resp(v) ?? "Administrador";
    if (field === "due_date") return formatDateBR(v);
    return v.length > 140 ? v.slice(0, 140) + "…" : v;
  };
  switch (h.event_type) {
    case "created": return `Solicitação criada (${h.new_value})`;
    case "completed": return `Concluída (antes: ${val("status", h.old_value)})`;
    case "cancelled": return `Cancelada (antes: ${val("status", h.old_value)})`;
    case "reopened": return `Reaberta: ${val("status", h.old_value)} → ${val("status", h.new_value)}`;
    case "status_changed": return `Status: ${val("status", h.old_value)} → ${val("status", h.new_value)}`;
    case "attachment_added": return `Anexo adicionado: ${h.new_value}`;
    case "attachment_removed": return `Anexo removido: ${h.old_value}`;
    default: return `${FIELD_LABELS[h.field_name] ?? h.field_name}: ${val(h.field_name, h.old_value)} → ${val(h.field_name, h.new_value)}`;
  }
}

export function ImprovementDetailModal({ id, onClose }: { id: string; onClose: () => void }) {
  const qc = useQueryClient();
  const { label: respLabel } = useResponsibles();
  const getFn = useServerFn(getImprovement);
  const statusFn = useServerFn(setImprovementStatus);
  const upFn = useServerFn(createAttachmentUpload);
  const confirmFn = useServerFn(confirmAttachmentUpload);
  const urlFn = useServerFn(getAttachmentUrl);
  const rmFn = useServerFn(removeAttachment);
  const [editing, setEditing] = useState(false);
  const [pendingStatus, setPendingStatus] = useState<string | null>(null);
  const [summary, setSummary] = useState("");
  const [uploadErr, setUploadErr] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const q = useQuery({ queryKey: ["improvements", "detail", id], queryFn: () => getFn({ data: { id } }) });
  const refresh = () => invalidateImprovements(qc);

  const changeStatus = useMutation({
    mutationFn: (s: string) => statusFn({ data: { id, status: s as any, implementation_summary: s === "concluido" ? summary : null } }),
    onSuccess: () => {
      setPendingStatus(null);
      setSummary("");
      refresh();
    },
  });

  const remove = useMutation({
    mutationFn: (attId: string) => rmFn({ data: { id: attId, confirm: true } }),
    onSuccess: refresh,
  });

  async function handleFiles(files: FileList | null) {
    if (!files?.length) return;
    setUploadErr(null);
    setUploading(true);
    try {
      for (const file of Array.from(files)) {
        const mime = file.type || (file.name.toLowerCase().endsWith(".md") ? "text/markdown" : "");
        const err = validateAttachment(file.name, mime, file.size);
        if (err) throw new Error(`${file.name}: ${err}`);
        const meta = { requestId: id, fileName: file.name, mimeType: mime, size: file.size };
        const { path, token } = await upFn({ data: meta });
        const up = await supabase.storage.from(IMPROVEMENT_BUCKET).uploadToSignedUrl(path, token, file, { contentType: mime });
        if (up.error) throw new Error(`${file.name}: falha no envio.`);
        await confirmFn({ data: { ...meta, path } });
      }
    } catch (e) {
      setUploadErr(errMsg(e));
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
      refresh();
    }
  }

  async function openAttachment(attId: string, download: boolean) {
    const w = download ? null : window.open("", "_blank");
    try {
      const { url } = await urlFn({ data: { id: attId, download } });
      if (w) w.location.href = url;
      else window.location.href = url;
    } catch (e) {
      w?.close();
      setUploadErr(errMsg(e));
    }
  }

  const r: any = q.data?.request;

  if (editing && r)
    return (
      <ImprovementFormModal
        initial={r}
        onClose={() => setEditing(false)}
        onSaved={() => setEditing(false)}
      />
    );

  return (
    <AdminModal title={r ? `${r.code} — Detalhes` : "Solicitação"} onClose={onClose} wide>
      {q.isPending && <p className="text-sm text-slate-400">Carregando…</p>}
      {q.isError && <p className="text-sm text-red-300">{errMsg(q.error)}</p>}
      {r && q.data && (
        <div className="space-y-5">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-sm font-bold text-emerald-300">{r.code}</span>
              <ImprovementStatusBadge value={r.status} />
              <PriorityBadge value={r.priority} />
            </div>
            <h3 className="text-base font-semibold text-slate-100">{r.title}</h3>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="outline" onClick={() => setEditing(true)}>Editar</Button>
            <select
              aria-label="Alterar status"
              className={`${inputCls} w-auto`}
              value=""
              onChange={(e) => e.target.value && setPendingStatus(e.target.value)}
            >
              <option value="">Alterar status…</option>
              {IMPROVEMENT_STATUSES.filter((s) => s.value !== r.status).map((s) => (
                <option key={s.value} value={s.value}>
                  {r.status === "concluido" || r.status === "cancelado" ? `Reabrir como ${s.label}` : s.label}
                </option>
              ))}
            </select>
          </div>

          {pendingStatus && (
            <div className="space-y-2 rounded border border-slate-700 bg-slate-950 p-3">
              <p className="text-sm text-slate-200">
                Confirmar mudança de <b>{statusLabel(r.status)}</b> para <b>{statusLabel(pendingStatus)}</b>?
              </p>
              {pendingStatus === "concluido" && (
                <Field label={r.implementation_summary ? "Resumo da implementação (já registrado — opcional complementar)" : "Resumo da implementação (obrigatório)"}>
                  <textarea
                    className={`${inputCls} min-h-20`}
                    value={summary}
                    onChange={(e) => setSummary(e.target.value)}
                    placeholder="O que foi implementado, áreas afetadas, testes, validação…"
                  />
                </Field>
              )}
              {changeStatus.isError && <p className="text-sm text-red-300">{errMsg(changeStatus.error)}</p>}
              <div className="flex gap-2">
                <Button size="sm" onClick={() => changeStatus.mutate(pendingStatus)} disabled={changeStatus.isPending || (pendingStatus === "concluido" && !summary.trim() && !r.implementation_summary)}>
                  {changeStatus.isPending && <Loader2 className="mr-2 size-4 animate-spin" />}Confirmar
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setPendingStatus(null)}>Voltar</Button>
              </div>
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-3">
            <Block label="Categoria">{r.category}</Block>
            <Block label="Responsável">{respLabel(r.responsible_user_id) ?? "—"}</Block>
            <Block label="Previsão">{r.due_date ? formatDateBR(r.due_date) : "—"}</Block>
            <Block label="Criada em">{formatDateTimeBR(r.created_at)}</Block>
            <Block label="Atualizada em">{formatDateTimeBR(r.updated_at)}</Block>
            <Block label="Concluída em">{r.completed_at ? formatDateTimeBR(r.completed_at) : "—"}</Block>
            {r.cancelled_at && <Block label="Cancelada em">{formatDateTimeBR(r.cancelled_at)}</Block>}
          </div>

          <Block label="Descrição">{r.description}</Block>
          {r.acceptance_criteria && <Block label="Critérios de aceite">{r.acceptance_criteria}</Block>}
          {r.observations && <Block label="Observações">{r.observations}</Block>}
          {r.implementation_summary && <Block label="Resumo da implementação">{r.implementation_summary}</Block>}

          <section className="space-y-2">
            <div className="flex items-center justify-between">
              <div className="text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">
                Anexos ({q.data.attachments.length})
              </div>
              <input ref={fileRef} type="file" multiple accept={ATTACHMENT_ACCEPT} className="hidden" onChange={(e) => handleFiles(e.target.files)} />
              <Button size="sm" variant="outline" disabled={uploading} onClick={() => fileRef.current?.click()}>
                {uploading ? <Loader2 className="mr-2 size-4 animate-spin" /> : <Upload className="mr-2 size-4" />}
                Anexar
              </Button>
            </div>
            <p className="text-[11px] text-slate-500">PNG, JPG, WebP, GIF, PDF, TXT, MD, DOCX ou XLSX — até 10 MB.</p>
            {uploadErr && <p className="text-sm text-red-300">{uploadErr}</p>}
            {remove.isError && <p className="text-sm text-red-300">{errMsg(remove.error)}</p>}
            <ul className="divide-y divide-slate-800 rounded border border-slate-800">
              {q.data.attachments.length === 0 && <li className="p-2 text-xs text-slate-500">Nenhum anexo.</li>}
              {q.data.attachments.map((a: any) => (
                <li key={a.id} className="flex flex-wrap items-center gap-2 p-2 text-xs">
                  <Paperclip className="size-3.5 text-slate-400" />
                  <span className="min-w-0 flex-1 truncate text-slate-200">{a.file_name}</span>
                  <span className="text-slate-500">{(a.file_size / 1024).toFixed(0)} KB · {formatDateTimeBR(a.created_at)}</span>
                  <button className="rounded p-1 hover:bg-slate-800" aria-label="Visualizar" onClick={() => openAttachment(a.id, false)}>
                    <Eye className="size-4" />
                  </button>
                  <button className="rounded p-1 hover:bg-slate-800" aria-label="Baixar" onClick={() => openAttachment(a.id, true)}>
                    <Download className="size-4" />
                  </button>
                  <button
                    className="rounded p-1 text-red-300 hover:bg-slate-800"
                    aria-label="Remover anexo"
                    onClick={() => window.confirm(`Remover o anexo "${a.file_name}"?`) && remove.mutate(a.id)}
                  >
                    <Trash2 className="size-4" />
                  </button>
                </li>
              ))}
            </ul>
          </section>

          <section className="space-y-2">
            <div className="text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">Histórico</div>
            <ol className="space-y-2 border-l border-slate-800 pl-3">
              {q.data.history.map((h: any) => (
                <li key={h.id} className="text-xs">
                  <div className="text-slate-200">{historyText(h, (x) => respLabel(x))}</div>
                  <div className="text-slate-500">
                    {formatDateTimeBR(h.created_at)} · {respLabel(h.actor_user_id) ?? "Administrador"}
                  </div>
                </li>
              ))}
            </ol>
          </section>
        </div>
      )}
    </AdminModal>
  );
}
