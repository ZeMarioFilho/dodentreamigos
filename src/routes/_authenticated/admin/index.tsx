import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { AlertTriangle, CheckCircle2 } from "lucide-react";
import { getAdminOverview } from "@/lib/admin/overview.functions";
import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import { AdminCard, AdminMetric } from "@/components/admin/AdminCard";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { formatDateBR, formatDateTimeBR } from "@/components/admin/AdminTable";

export const Route = createFileRoute("/_authenticated/admin/")({
  head: () => ({ meta: [
    { title: "Painel operacional — DEA Admin" }, { name: "description", content: "Acompanhamento administrativo das noites, arquivos e pendências do DEA." },
    { property: "og:title", content: "Painel operacional — DEA Admin" }, { property: "og:description", content: "Acompanhamento administrativo das noites, arquivos e pendências do DEA." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }),
  component: AdminHome,
});

function AdminHome() {
  const fetchOverview = useServerFn(getAdminOverview);
  const { data, isPending, isError, error } = useQuery({
    queryKey: ["admin-overview"],
    queryFn: () => fetchOverview({}),
    retry: false,
  });

  const alerts: { tone: "warning" | "pending"; text: string }[] = [];
  if (data) {
    if (data.counts.unknownEvents > 0)
      alerts.push({
        tone: "warning",
        text: `${data.counts.unknownEvents} evento(s) desconhecido(s) aguardando análise`,
      });
    if (data.counts.awaitingClosure > 0)
      alerts.push({
        tone: "pending",
        text: `${data.counts.awaitingClosure} noite(s) aguardando fechamento`,
      });
    if (data.counts.reopenedNights > 0)
      alerts.push({
        tone: "pending",
        text: `${data.counts.reopenedNights} noite(s) reaberta(s)`,
      });
  }

  return (
    <div className="max-w-5xl space-y-6">
      <AdminPageHeader
        title="Painel Administrativo DEA"
        description="Visão geral do estado operacional do DEA. Aqui você acompanha as noites registradas, importações recentes, pendências e situações que precisam da atenção do administrador."
      />

      <div className="flex flex-wrap items-center gap-2 text-[10px] font-mono uppercase tracking-widest text-slate-500">
        <span>Importação</span>
        <span>→</span>
        <span>Rebuild</span>
        <span>→</span>
        <span>Consolidação</span>
        <span>→</span>
        <span>Revisão</span>
        <span>→</span>
        <span>Fechamento</span>
      </div>

      {isPending && <p className="text-sm text-slate-400">Carregando indicadores...</p>}
      {isError && (
        <div className="rounded border border-red-800 bg-red-950/50 p-3 text-sm text-red-300">
          {(error as Error)?.message || "Falha ao carregar os indicadores."}
        </div>
      )}

      {data && (
        <>
          {alerts.length > 0 && (
            <AdminCard title="Atenção" className="border-amber-800/70">
              <ul className="space-y-2">
                {alerts.map((a) => (
                  <li key={a.text} className="flex items-center gap-2 text-sm text-slate-200">
                    <AlertTriangle className="size-4 shrink-0 text-amber-400" />
                    {a.text}
                  </li>
                ))}
              </ul>
              {data.awaiting.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-2">
                  {data.awaiting.map((s) => (
                    <Link
                      key={s.id}
                      to="/admin/fechamento"
                      className="rounded border border-slate-700 px-2 py-1 text-xs text-slate-200 hover:bg-slate-800"
                    >
                      Revisar {formatDateBR(s.game_date)}
                    </Link>
                  ))}
                </div>
              )}
            </AdminCard>
          )}

          <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
            <AdminMetric label="Arquivos importados" value={data.counts.files} />
            <AdminMetric label="Noites registradas" value={data.counts.sessions} />
            <AdminMetric label="Noites fechadas" value={data.counts.closedNights} />
            <AdminMetric label="Aguardando fechamento" value={data.counts.awaitingClosure} />
            <AdminMetric label="Noites reabertas" value={data.counts.reopenedNights} />
            <AdminMetric label="Eventos desconhecidos" value={data.counts.unknownEvents} />
          </div>

          <AdminCard title="Última atividade">
            <dl className="grid gap-3 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-xs text-slate-500">Última importação</dt>
                <dd className="text-slate-200">
                  {data.last.import ? (
                    <>
                      {formatDateTimeBR(data.last.import.at)}{" "}
                      <span className="text-slate-500">· {data.last.import.file_name}</span>
                    </>
                  ) : (
                    "—"
                  )}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Última reconstrução</dt>
                <dd className="text-slate-200">{formatDateTimeBR(data.last.rebuild)}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Última consolidação</dt>
                <dd className="text-slate-200">
                  {data.last.consolidation ? (
                    <>
                      {formatDateTimeBR(data.last.consolidation.at)}{" "}
                      <span className="text-slate-500">
                        · {formatDateBR(data.last.consolidation.game_date)} ·{" "}
                        {data.last.consolidation.stats_version}
                      </span>
                    </>
                  ) : (
                    "—"
                  )}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Última noite fechada</dt>
                <dd className="text-slate-200">
                  {data.last.closure ? (
                    <>
                      {formatDateBR(data.last.closure.game_date)}{" "}
                      <span className="text-slate-500">
                        · {formatDateTimeBR(data.last.closure.at)}
                      </span>
                    </>
                  ) : (
                    "—"
                  )}
                </dd>
              </div>
            </dl>
          </AdminCard>

          {alerts.length === 0 && (
            <div className="flex items-center gap-2 text-sm text-emerald-300">
              <CheckCircle2 className="size-4" />
              Nenhuma pendência operacional.
              <StatusBadge tone="success">Em dia</StatusBadge>
            </div>
          )}
        </>
      )}
    </div>
  );
}
