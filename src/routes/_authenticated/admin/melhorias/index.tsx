import { useRef, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { GripVertical, Loader2, Paperclip, Plus } from "lucide-react";
import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import { AdminMetric } from "@/components/admin/AdminCard";
import { AdminModal } from "@/components/admin/AdminModal";
import { Button } from "@/components/ui/button";
import { formatDateBR } from "@/components/admin/AdminTable";
import { listImprovementBoard, setImprovementStatus } from "@/lib/admin/improvements.functions";
import { IMPROVEMENT_STATUSES, boardMetrics, isOverdue, planDrop, statusLabel } from "@/lib/admin/improvements";
import {
  ImprovementDetailModal,
  ImprovementFormModal,
  PriorityBadge,
  invalidateImprovements,
  useResponsibles,
} from "@/components/admin/improvements/ImprovementUI";

export const Route = createFileRoute("/_authenticated/admin/melhorias/")({
  head: () => ({ meta: [
    { title: "Painel de melhorias — DEA Admin" }, { name: "description", content: "Acompanhamento administrativo das solicitações de melhoria do DEA." },
    { property: "og:title", content: "Painel de melhorias — DEA Admin" }, { property: "og:description", content: "Acompanhamento administrativo das solicitações de melhoria do DEA." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }),
  component: ImprovementsBoard,
});

function today() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

type Pending = { id: string; code: string; from: string; to: string; storedSummary: string | null };

function ImprovementsBoard() {
  const qc = useQueryClient();
  const fn = useServerFn(listImprovementBoard);
  const statusFn = useServerFn(setImprovementStatus);
  const q = useQuery({ queryKey: ["improvements", "board"], queryFn: () => fn() });
  const { label } = useResponsibles();
  const [creating, setCreating] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const [dragId, setDragId] = useState<string | null>(null);
  const [overCol, setOverCol] = useState<string | null>(null);
  const [busy, setBusy] = useState<Set<string>>(new Set());
  const busyRef = useRef<Set<string>>(new Set());
  const [error, setError] = useState<string | null>(null);
  const [dialog, setDialog] = useState<Pending | null>(null);
  const [summary, setSummary] = useState("");
  const t = today();
  const items = q.data ?? [];
  const m = boardMetrics(items, t);

  async function move(p: Pending, implementation_summary: string | null) {
    if (busyRef.current.has(p.id)) return;
    busyRef.current.add(p.id);
    setBusy(new Set(busyRef.current));
    setError(null);
    try {
      await statusFn({ data: { id: p.id, status: p.to as any, implementation_summary } });
      setDialog(null);
      setSummary("");
      await qc.invalidateQueries({ queryKey: ["improvements"] });
    } catch (e) {
      setError(`${p.code}: não foi possível mover para “${statusLabel(p.to)}”. ${e instanceof Error ? e.message : String(e)}`);
      invalidateImprovements(qc);
    } finally {
      busyRef.current.delete(p.id);
      setBusy(new Set(busyRef.current));
    }
  }

  function onDrop(to: string) {
    const id = dragId;
    setDragId(null);
    setOverCol(null);
    const r = items.find((i) => i.id === id);
    if (!r || busyRef.current.has(r.id)) return;
    const p: Pending = { id: r.id, code: r.code, from: r.status, to, storedSummary: r.implementation_summary ?? null };
    const action = planDrop(r.status, to);
    if (action === "none") return;
    if (action === "direct") void move(p, null);
    else {
      setSummary("");
      setDialog(p);
    }
  }

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Painel de Melhorias"
        description="Quadro com todas as solicitações de melhorias, correções e novas funcionalidades do DEA, organizadas por status. Arraste um cartão para outra coluna para mudar o status, ou clique nele para ver detalhes, anexar arquivos e consultar o histórico."
        complement="Ativas são as solicitações que não estão concluídas nem canceladas. Atrasadas são as ativas cuja previsão já passou. Concluir exige o resumo da implementação; cancelar pede confirmação. No celular, mude o status pelos detalhes do cartão."
        actions={
          <div className="flex gap-2">
            <Link to="/admin/melhorias/lista" className="rounded-md border border-slate-700 px-3 py-2 text-sm text-slate-200 hover:bg-slate-800">
              Ver lista
            </Link>
            <Button onClick={() => setCreating(true)}>
              <Plus className="mr-1 size-4" /> Nova Solicitação
            </Button>
          </div>
        }
      />

      {q.isPending && <p className="text-sm text-slate-400">Carregando solicitações…</p>}
      {q.isError && <p className="text-sm text-red-300">{(q.error as Error).message}</p>}
      {error && (
        <div role="alert" className="flex items-start justify-between gap-3 rounded border border-red-800 bg-red-950/50 p-3 text-sm text-red-200">
          <span>{error}</span>
          <button type="button" className="text-xs underline" onClick={() => setError(null)}>Fechar</button>
        </div>
      )}

      {q.data && (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            <AdminMetric label="Ativas" value={m.active} />
            <AdminMetric label="Em andamento" value={m.inProgress} />
            <AdminMetric label="Concluídas" value={m.completed} />
            <AdminMetric label="Suspensas" value={m.suspended} />
            <AdminMetric label="Atrasadas" value={m.overdue} />
          </div>

          {items.length === 0 && (
            <p className="rounded border border-slate-800 bg-slate-900 p-4 text-sm text-slate-400">
              Nenhuma solicitação registrada ainda. Use “Nova Solicitação” para criar a primeira.
            </p>
          )}

          <div className="-mx-4 overflow-x-auto px-4 pb-2">
            <div className="grid min-w-[1100px] grid-cols-6 gap-3">
              {IMPROVEMENT_STATUSES.map((s) => {
                const col = items.filter((i) => i.status === s.value);
                const dragging = items.find((i) => i.id === dragId);
                const canDrop = !!dragging && dragging.status !== s.value;
                return (
                  <section
                    key={s.value}
                    onDragOver={(e) => {
                      if (!canDrop) return;
                      e.preventDefault();
                      e.dataTransfer.dropEffect = "move";
                      if (overCol !== s.value) setOverCol(s.value);
                    }}
                    onDragLeave={(e) => {
                      if (!e.currentTarget.contains(e.relatedTarget as Node)) setOverCol((c) => (c === s.value ? null : c));
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      onDrop(s.value);
                    }}
                    className={`flex flex-col rounded-md border bg-slate-900/60 transition-colors ${
                      overCol === s.value ? "border-emerald-500 bg-emerald-950/30" : canDrop ? "border-dashed border-slate-600" : "border-slate-800"
                    }`}
                  >
                    <header className="flex items-center justify-between border-b border-slate-800 px-3 py-2">
                      <h2 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-300">{s.label}</h2>
                      <span className="rounded bg-slate-800 px-1.5 text-xs text-slate-300">{col.length}</span>
                    </header>
                    <div className="min-h-24 flex-1 space-y-2 p-2">
                      {col.map((r) => {
                        const isBusy = busy.has(r.id);
                        return (
                          <button
                            key={r.id}
                            type="button"
                            draggable={!isBusy}
                            aria-busy={isBusy}
                            onDragStart={(e) => {
                              e.dataTransfer.effectAllowed = "move";
                              e.dataTransfer.setData("text/plain", r.id);
                              setDragId(r.id);
                            }}
                            onDragEnd={() => {
                              setDragId(null);
                              setOverCol(null);
                            }}
                            onClick={() => setOpenId(r.id)}
                            className={`w-full space-y-1.5 rounded border bg-slate-950 p-2.5 text-left hover:border-slate-600 ${
                              isBusy ? "cursor-wait opacity-60" : "cursor-grab active:cursor-grabbing"
                            } ${dragId === r.id ? "border-emerald-500 opacity-50" : "border-slate-800"}`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="inline-flex items-center gap-1 font-mono text-xs font-bold text-emerald-300">
                                {isBusy ? <Loader2 className="size-3 animate-spin" /> : <GripVertical className="size-3 text-slate-600" />}
                                {r.code}
                              </span>
                              <PriorityBadge value={r.priority} />
                            </div>
                            <div className="line-clamp-3 text-sm text-slate-100">{r.title}</div>
                            <div className="text-[11px] text-slate-500">{r.category}</div>
                            <div className="flex flex-wrap items-center gap-x-2 text-[11px] text-slate-400">
                              <span>{formatDateBR(r.created_at.slice(0, 10))}</span>
                              {r.due_date && (
                                <span className={isOverdue(r, t) ? "text-red-300" : ""}>Prev. {formatDateBR(r.due_date)}</span>
                              )}
                              {r.attachments > 0 && (
                                <span className="inline-flex items-center gap-0.5"><Paperclip className="size-3" />{r.attachments}</span>
                              )}
                            </div>
                            {label(r.responsible_user_id) && (
                              <div className="truncate text-[11px] text-slate-400">{label(r.responsible_user_id)}</div>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </section>
                );
              })}
            </div>
          </div>
        </>
      )}

      {dialog && (
        <AdminModal title={`${dialog.code} — ${dialog.to === "cancelado" ? "Cancelar solicitação" : "Concluir solicitação"}`} onClose={() => !busy.has(dialog.id) && setDialog(null)}>
          <div className="space-y-3">
            <p className="text-sm text-slate-200">
              Confirmar mudança de <b>{statusLabel(dialog.from)}</b> para <b>{statusLabel(dialog.to)}</b>?
            </p>
            {dialog.to === "concluido" && (
              <label className="block space-y-1">
                <span className="text-xs text-slate-400">
                  {dialog.storedSummary ? "Resumo da implementação (já registrado — opcional complementar)" : "Resumo da implementação (obrigatório)"}
                </span>
                <textarea
                  className="min-h-24 w-full rounded-md border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100"
                  value={summary}
                  onChange={(e) => setSummary(e.target.value)}
                  placeholder={dialog.storedSummary ?? "O que foi implementado, áreas afetadas, testes, validação…"}
                />
              </label>
            )}
            <div className="flex gap-2">
              <Button
                size="sm"
                disabled={busy.has(dialog.id) || (dialog.to === "concluido" && !summary.trim() && !dialog.storedSummary)}
                onClick={() => move(dialog, dialog.to === "concluido" && summary.trim() ? summary : null)}
              >
                {busy.has(dialog.id) && <Loader2 className="mr-2 size-4 animate-spin" />}Confirmar
              </Button>
              <Button size="sm" variant="ghost" disabled={busy.has(dialog.id)} onClick={() => setDialog(null)}>Voltar</Button>
            </div>
          </div>
        </AdminModal>
      )}

      {creating && (
        <ImprovementFormModal
          onClose={() => setCreating(false)}
          onSaved={(id) => {
            setCreating(false);
            setOpenId(id);
          }}
        />
      )}
      {openId && <ImprovementDetailModal id={openId} onClose={() => setOpenId(null)} />}
    </div>
  );
}
