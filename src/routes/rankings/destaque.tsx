import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { RankingList } from "@/components/stats/RankingList";
import { MONTH_STATUS_LABEL, RankingStatus, useMonthlyChampions } from "@/components/stats/RankingCards";
import { recentMonths } from "@/lib/dea/rankings.rules";
import { formatMonthKey } from "@/lib/dea/temporal";

const TITLE = "Campeões dos últimos meses | Rankings DEA";
const DESC = "Campeões de cada um dos últimos cinco meses no DEA, pela classificação oficial de Resultados por Mês.";

export const Route = createFileRoute("/rankings/destaque")({ component: Destaque,
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESC },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESC },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
});

function Destaque() {
  const months = recentMonths();
  const { loading, failed, data } = useMonthlyChampions();
  return (
    <div className="max-w-3xl space-y-6">
      <Link to="/rankings" className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-widest text-sand hover:text-off-white">
        <ArrowLeft className="w-4 h-4" /> Voltar aos Rankings
      </Link>
      <div>
        <h1 className="text-4xl text-off-white">Campeões dos últimos meses</h1>
        <p className="text-sm font-mono uppercase tracking-widest text-muted-foreground mt-1">
          {formatMonthKey(months[4]!)} a {formatMonthKey(months[0]!)} · Classificação oficial de Resultados por Mês
        </p>
      </div>
      {data.map((m) => (
        <section key={m.month} className="bg-card border border-border rounded-sm overflow-hidden">
          <div className="p-4 bg-military-green/10 border-b border-border flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg text-off-white">{formatMonthKey(m.month)} · {MONTH_STATUS_LABEL[m.status]}</h2>
            {m.status !== "nodata" && (
              <Link to="/estatisticas/mes" search={{ mes: m.month } as any} className="text-xs font-mono uppercase tracking-widest text-sand hover:text-off-white">
                Ver Resultados por Mês →
              </Link>
            )}
          </div>
          {loading || failed ? (
            <RankingStatus loading={loading} failed={failed} empty={false} />
          ) : m.status === "nodata" ? (
            <p className="p-4 font-mono text-xs text-muted-foreground">Sem dados disponíveis.</p>
          ) : (
            <RankingList entries={m.ranking} format="int" unit="Pontos" />
          )}
        </section>
      ))}
    </div>
  );
}
