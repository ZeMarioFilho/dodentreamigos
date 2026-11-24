import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Plus } from "lucide-react";
import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import { AdminTable, Td, Th, Tr, formatDateBR, formatDateTimeBR } from "@/components/admin/AdminTable";
import { inputCls } from "@/components/admin/AdminModal";
import { Button } from "@/components/ui/button";
import { listImprovements } from "@/lib/admin/improvements.functions";
import {
  IMPROVEMENT_CATEGORIES,
  IMPROVEMENT_PRIORITIES,
  IMPROVEMENT_STATUSES,
  SORT_OPTIONS,
  type SortOption,
} from "@/lib/admin/improvements";
import {
  ImprovementDetailModal,
  ImprovementFormModal,
  ImprovementStatusBadge,
  PriorityBadge,
  useResponsibles,
} from "@/components/admin/improvements/ImprovementUI";

export const Route = createFileRoute("/_authenticated/admin/melhorias/lista")({
  head: () => ({ meta: [
    { title: "Lista de melhorias — DEA Admin" }, { name: "description", content: "Consulta administrativa das solicitações de melhoria do DEA." },
    { property: "og:title", content: "Lista de melhorias — DEA Admin" }, { property: "og:description", content: "Consulta administrativa das solicitações de melhoria do DEA." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }),
  component: ImprovementsList,
});

const PAGE_SIZE = 20;

function ImprovementsList() {
  const fn = useServerFn(listImprovements);
  const { list: responsibles, label } = useResponsibles();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [priority, setPriority] = useState("");
  const [category, setCategory] = useState("");
  const [responsible, setResponsible] = useState("");
  const [sort, setSort] = useState<SortOption>("code_desc");
  const [page, setPage] = useState(1);
  const [creating, setCreating] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);

  const params = {
    search,
    status: (status || null) as any,
    priority: (priority || null) as any,
    category: (category || null) as any,
    responsible: responsible || null,
    sort,
    page,
    pageSize: PAGE_SIZE,
  };
  const q = useQuery({
    queryKey: ["improvements", "list", params],
    queryFn: () => fn({ data: params }),
    placeholderData: keepPreviousData,
  });
  const reset = <T,>(setter: (v: T) => void) => (v: T) => {
    setter(v);
    setPage(1);
  };
  const totalPages = q.data ? Math.max(1, Math.ceil(q.data.total / PAGE_SIZE)) : 1;

  return (
    <div className="space-y-5">
      <AdminPageHeader
        title="Todas as Solicitações"
        description="Lista completa das solicitações da Central de Melhorias, incluindo concluídas e canceladas. Pesquise por código ou título, filtre, ordene e abra qualquer linha para ver os detalhes."
        actions={
          <Button onClick={() => setCreating(true)}>
            <Plus className="mr-1 size-4" /> Nova Solicitação
          </Button>
        }
      />

      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-6">
        <input
          className={`${inputCls} lg:col-span-2`}
          placeholder="Pesquisar código (DEA-021) ou título"
          value={search}
          onChange={(e) => reset(setSearch)(e.target.value)}
        />
        <select aria-label="Status" className={inputCls} value={status} onChange={(e) => reset(setStatus)(e.target.value)}>
          <option value="">Todos os status</option>
          {IMPROVEMENT_STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
        </select>
        <select aria-label="Prioridade" className={inputCls} value={priority} onChange={(e) => reset(setPriority)(e.target.value)}>
          <option value="">Todas as prioridades</option>
          {IMPROVEMENT_PRIORITIES.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
        </select>
        <select aria-label="Categoria" className={inputCls} value={category} onChange={(e) => reset(setCategory)(e.target.value)}>
          <option value="">Todas as categorias</option>
          {IMPROVEMENT_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        {responsibles.length > 0 ? (
          <select aria-label="Responsável" className={inputCls} value={responsible} onChange={(e) => reset(setResponsible)(e.target.value)}>
            <option value="">Todos os responsáveis</option>
            {responsibles.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}
          </select>
        ) : <span />}
        <select aria-label="Ordenação" className={`${inputCls} lg:col-span-2`} value={sort} onChange={(e) => reset(setSort)(e.target.value as SortOption)}>
          {SORT_OPTIONS.map((s) => <option key={s.value} value={s.value}>Ordenar: {s.label}</option>)}
        </select>
      </div>

      {q.isPending && <p className="text-sm text-slate-400">Carregando…</p>}
      {q.isError && <p className="text-sm text-red-300">{(q.error as Error).message}</p>}

      {q.data && (
        <>
          {q.data.rows.length === 0 ? (
            <p className="rounded border border-slate-800 bg-slate-900 p-4 text-sm text-slate-400">Nenhuma solicitação encontrada.</p>
          ) : (
            <>
              {/* Mobile: cartões */}
              <div className="space-y-2 md:hidden">
                {q.data.rows.map((r: any) => (
                  <button key={r.id} type="button" onClick={() => setOpenId(r.id)} className="w-full space-y-1 rounded border border-slate-800 bg-slate-900 p-3 text-left">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-bold text-emerald-300">{r.code}</span>
                      <ImprovementStatusBadge value={r.status} />
                    </div>
                    <div className="text-sm text-slate-100">{r.title}</div>
                    <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
                      <PriorityBadge value={r.priority} />
                      <span>{r.category}</span>
                      {r.due_date && <span>Prev. {formatDateBR(r.due_date)}</span>}
                    </div>
                  </button>
                ))}
              </div>
              {/* Desktop: tabela */}
              <div className="hidden md:block">
                <AdminTable
                  head={
                    <tr>
                      <Th>Código</Th><Th>Título</Th><Th>Categoria</Th><Th>Prioridade</Th><Th>Status</Th>
                      <Th>Responsável</Th><Th>Previsão</Th><Th>Atualização</Th>
                    </tr>
                  }
                >
                  {q.data.rows.map((r: any) => (
                    <Tr key={r.id} onClick={() => setOpenId(r.id)}>
                      <Td className="font-mono font-bold text-emerald-300">{r.code}</Td>
                      <Td className="max-w-xs text-slate-100">{r.title}</Td>
                      <Td className="text-slate-400">{r.category}</Td>
                      <Td><PriorityBadge value={r.priority} /></Td>
                      <Td><ImprovementStatusBadge value={r.status} /></Td>
                      <Td className="text-slate-400">{label(r.responsible_user_id) ?? "—"}</Td>
                      <Td className="text-slate-400">{r.due_date ? formatDateBR(r.due_date) : "—"}</Td>
                      <Td className="whitespace-nowrap text-slate-400">{formatDateTimeBR(r.updated_at)}</Td>
                    </Tr>
                  ))}
                </AdminTable>
              </div>
            </>
          )}
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>{q.data.total} solicitação(ões)</span>
            <div className="flex items-center gap-2">
              <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Anterior</Button>
              <span>Página {page} de {totalPages}</span>
              <Button size="sm" variant="outline" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>Próxima</Button>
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
