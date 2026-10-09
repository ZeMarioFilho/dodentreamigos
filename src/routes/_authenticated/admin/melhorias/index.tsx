import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Paperclip, Plus } from "lucide-react";
import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import { AdminMetric } from "@/components/admin/AdminCard";
import { Button } from "@/components/ui/button";
import { formatDateBR } from "@/components/admin/AdminTable";
import { listImprovementBoard } from "@/lib/admin/improvements.functions";
import { IMPROVEMENT_STATUSES, boardMetrics, isOverdue } from "@/lib/admin/improvements";
import {
  ImprovementDetailModal,
  ImprovementFormModal,
  PriorityBadge,
  useResponsibles,
} from "@/components/admin/improvements/ImprovementUI";

export const Route = createFileRoute("/_authenticated/admin/melhorias/")({
  component: ImprovementsBoard,
});

function today() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function ImprovementsBoard() {
  const fn = useServerFn(listImprovementBoard);
  const q = useQuery({ queryKey: ["improvements", "board"], queryFn: () => fn() });
  const { label } = useResponsibles();
  const [creating, setCreating] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const t = today();
  const items = q.data ?? [];
  const m = boardMetrics(items, t);

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Painel de Melhorias"
        description="Quadro com todas as solicitações de melhorias, correções e novas funcionalidades do DEA, organizadas por status. Clique num cartão para ver detalhes, alterar o status, anexar arquivos e consultar o histórico."
        complement="Ativas são as solicitações que não estão concluídas nem canceladas. Atrasadas são as ativas cuja previsão já passou."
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
                return (
                  <section key={s.value} className="flex flex-col rounded-md border border-slate-800 bg-slate-900/60">
                    <header className="flex items-center justify-between border-b border-slate-800 px-3 py-2">
                      <h2 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-300">{s.label}</h2>
                      <span className="rounded bg-slate-800 px-1.5 text-xs text-slate-300">{col.length}</span>
                    </header>
                    <div className="space-y-2 p-2">
                      {col.map((r) => (
                        <button
                          key={r.id}
                          type="button"
                          onClick={() => setOpenId(r.id)}
                          className="w-full space-y-1.5 rounded border border-slate-800 bg-slate-950 p-2.5 text-left hover:border-slate-600"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-xs font-bold text-emerald-300">{r.code}</span>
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
                      ))}
                    </div>
                  </section>
                );
              })}
            </div>
          </div>
        </>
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
