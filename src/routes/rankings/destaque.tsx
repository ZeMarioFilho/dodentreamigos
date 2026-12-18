import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, ChevronDown, ChevronUp } from "lucide-react";
import { RankingList } from "@/components/stats/RankingList";
import { MONTH_STATUS_LABEL, RankingStatus, useMonthlyChampions } from "@/components/stats/RankingCards";
import { yearMonths, type MonthChampions } from "@/lib/dea/rankings.rules";
import { formatMonthKey } from "@/lib/dea/temporal";

const TITLE = "Campeões mês a mês | Rankings DEA";
const DESC = "Pódio de cada mês do ano no DEA, pela classificação oficial de Resultados por Mês.";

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
  const months = yearMonths();
  const { loading, failed, data } = useMonthlyChampions(months);
  return (
    <div className="max-w-3xl space-y-6">
      <Link to="/rankings" className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-widest text-sand hover:text-off-white">
        <ArrowLeft className="w-4 h-4" /> Voltar aos Rankings
      </Link>
      <div>
        <h1 className="text-4xl text-off-white">Campeões mês a mês</h1>
        <p className="text-sm font-mono uppercase tracking-widest text-muted-foreground mt-1">
          {formatMonthKey(months[months.length - 1]!)} a {formatMonthKey(months[0]!)} · Pódio de cada mês, clique para ver a classificação completa
        </p>
      </div>
      {data.map((m) => (
        <section key={m.month} className="bg-card border border-border rounded-sm overflow-hidden">
          <div className="p-4 bg-military-green/10 border-b border-border flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg text-off-white">{formatMonthKey(m.month)} · {MONTH_STATUS_LABEL[m.status]}</h2>
            {m.status !== "nodata" && (
              <Link to="/estatisticas/mes" search={{ mes: m.month }} className="text-xs font-mono uppercase tracking-widest text-sand hover:text-off-white">
                Ver Resultados por Mês →
              </Link>
            )}
          </div>
          {loading || failed ? (
            <RankingStatus loading={loading} failed={failed} empty={false} />
          ) : m.status === "nodata" ? (
            <p className="p-4 font-mono text-xs text-muted-foreground">Sem dados disponíveis.</p>
          ) : (
            <MonthRanking month={m} />
          )}
        </section>
      ))}
    </div>
  );
}

/** Mostra o pódio (posições 1 a 3, com empates) e abre a classificação completa ao clicar. */
function MonthRanking({ month }: { month: MonthChampions }) {
  const [open, setOpen] = useState(false);
  const podium = month.ranking.filter((e) => e.position <= 3);
  const hasMore = month.ranking.length > podium.length;
  return (
    <>
      <RankingList entries={open ? month.ranking : podium} format="int" unit="Pontos" />
      {hasMore && (
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          className="w-full flex items-center justify-center gap-2 px-4 py-2.5 border-t border-border text-xs font-mono uppercase tracking-widest text-sand hover:text-off-white hover:bg-military-green/10"
        >
          {open ? (
            <>Mostrar só o pódio <ChevronUp className="w-4 h-4" /></>
          ) : (
            <>Ver classificação completa ({month.ranking.length} jogadores) <ChevronDown className="w-4 h-4" /></>
          )}
        </button>
      )}
    </>
  );
}
