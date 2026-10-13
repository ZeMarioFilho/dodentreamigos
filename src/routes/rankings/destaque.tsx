import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { RankingList } from "@/components/stats/RankingList";
import { RankingStatus } from "@/components/stats/RankingCards";
import { fetchHistoryRows } from "@/lib/dea/rankings.queries";
import { buildLeadersRanking, recentMonths } from "@/lib/dea/rankings.rules";
import { formatMonthKey } from "@/lib/dea/temporal";

const TITLE = "Destaque dos últimos meses | Rankings DEA";
const DESC = "Noites em 1º lugar oficial no DEA em cada um dos últimos cinco meses.";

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
  const total = q.data ? buildLeadersRanking(q.data, months) : [];
  return (
    <div className="max-w-3xl space-y-6">
      <Link to="/rankings" className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-widest text-sand hover:text-off-white">
        <ArrowLeft className="w-4 h-4" /> Voltar aos Rankings
      </Link>
      <div>
        <h1 className="text-4xl text-off-white">Destaque dos últimos meses</h1>
        <p className="text-sm font-mono uppercase tracking-widest text-muted-foreground mt-1">
          {formatMonthKey(months[4]!)} a {formatMonthKey(months[0]!)} · Noites em 1º lugar oficial
        </p>
      </div>
      <Block title="Total dos 5 meses" loading={q.isLoading} failed={q.isError} entries={total} />
      {months.map((m, i) => (
        <Block key={m} title={`${formatMonthKey(m)}${i === 0 ? " (parcial)" : ""}`} loading={q.isLoading} failed={q.isError}
          entries={q.data ? buildLeadersRanking(q.data, [m]) : []} />
      ))}
    </div>
  );
}

function Block({ title, loading, failed, entries }: { title: string; loading: boolean; failed: boolean; entries: ReturnType<typeof buildLeadersRanking> }) {
  return (
    <section className="bg-card border border-border rounded-sm overflow-hidden">
      <h2 className="p-4 bg-military-green/10 border-b border-border text-lg text-off-white">{title}</h2>
      {loading || failed || entries.length === 0 ? (
        <RankingStatus loading={loading} failed={failed} empty={entries.length === 0} />
      ) : (
        <RankingList entries={entries} format="int" unit="Noites em 1º" />
      )}
    </section>
  );
}
