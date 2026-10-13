import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { RankingList } from "@/components/stats/RankingList";
import { MONTH_STATUS_LABEL, RankingStatus } from "@/components/stats/RankingCards";
import { fetchHistoryRows } from "@/lib/dea/rankings.queries";
import { buildLeadersRanking, buildMonthlyChampions, recentMonths } from "@/lib/dea/rankings.rules";
import { formatMonthKey } from "@/lib/dea/temporal";

const TITLE = "Campeões dos últimos meses | Rankings DEA";
const DESC = "Campeões de cada um dos últimos cinco meses no DEA, pelas noites em 1º lugar oficial.";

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
  const q = useQuery({ queryKey: ["dea", "rankings", "history"], queryFn: fetchHistoryRows });
  const months = recentMonths();
  const data = q.data ? buildMonthlyChampions(q.data, months) : months.map((month) => ({ month, status: "nodata" as const, ranking: [] }));
  return (
    <div className="max-w-3xl space-y-6">
      <Link to="/rankings" className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-widest text-sand hover:text-off-white">
        <ArrowLeft className="w-4 h-4" /> Voltar aos Rankings
      </Link>
      <div>
        <h1 className="text-4xl text-off-white">Campeões dos últimos meses</h1>
        <p className="text-sm font-mono uppercase tracking-widest text-muted-foreground mt-1">
          {formatMonthKey(months[4]!)} a {formatMonthKey(months[0]!)} · Noites em 1º lugar oficial
        </p>
      </div>
      {data.map((m) => (
        <Block key={m.month} title={`${formatMonthKey(m.month)} · ${MONTH_STATUS_LABEL[m.status]}`} loading={q.isLoading} failed={q.isError}
          nodata={m.status === "nodata"} entries={m.ranking} />
      ))}
    </div>
  );
}

function Block({ title, loading, failed, nodata, entries }: { title: string; loading: boolean; failed: boolean; nodata: boolean; entries: ReturnType<typeof buildLeadersRanking> }) {
  return (
    <section className="bg-card border border-border rounded-sm overflow-hidden">
      <h2 className="p-4 bg-military-green/10 border-b border-border text-lg text-off-white">{title}</h2>
      {!loading && !failed && nodata ? (
        <p className="p-4 font-mono text-xs text-muted-foreground">Sem dados disponíveis.</p>
      ) : loading || failed || entries.length === 0 ? (
        <RankingStatus loading={loading} failed={failed} empty={entries.length === 0} />
      ) : (
        <RankingList entries={entries} format="int" unit="Noites em 1º" />
      )}
    </section>
  );
}
