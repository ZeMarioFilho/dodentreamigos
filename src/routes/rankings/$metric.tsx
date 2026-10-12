import { createFileRoute, Link, notFound, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { zodValidator, fallback } from "@tanstack/zod-adapter";
import { z } from "zod";
import { ArrowLeft } from "lucide-react";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { RankingList } from "@/components/stats/RankingList";
import { YearPickerSelect } from "@/components/stats/TemporalNav";
import { fetchPeriodRefs } from "@/lib/dea/period.queries";
import { fetchHistoryRows, fetchYearRows } from "@/lib/dea/rankings.queries";
import { buildHistoryRanking, buildYearRanking, rankingBySlug } from "@/lib/dea/rankings.rules";
import { yearSearchValue } from "@/lib/dea/temporal";

const searchSchema = z.object({ ano: fallback(z.union([z.number(), z.string()]), "").optional() });

export const Route = createFileRoute("/rankings/$metric")({
  validateSearch: zodValidator(searchSchema),
  beforeLoad: ({ params }) => {
    const def = rankingBySlug(params.metric);
    if (!def || def.slug === "geral") throw notFound();
  },
  component: FullRanking,
  head: ({ params }) => {
    const def = rankingBySlug(params.metric);
    const title = `${def?.title ?? "Ranking"} | Rankings DEA`;
    const desc = `Classificação completa: ${def?.title ?? "ranking"} do DEA — DOD Entre Amigos.`;
    return {
      meta: [
        { title },
        { name: "description", content: desc },
        { property: "og:title", content: title },
        { property: "og:description", content: desc },
        { property: "og:type", content: "website" },
        { name: "twitter:card", content: "summary_large_image" },
      ],
    };
  },
});

function FullRanking() {
  const { metric } = Route.useParams();
  const { ano } = Route.useSearch();
  const navigate = useNavigate({ from: "/rankings/$metric" });
  const def = rankingBySlug(metric)!;
  const isYear = def.scope === "year";
  const refs = useQuery({ queryKey: ["dea", "periods", "year"], queryFn: () => fetchPeriodRefs("year"), enabled: isYear });
  const keys = (refs.data ?? []).map((r) => r.key);
  const requested = ano === undefined ? "" : String(ano).replace(/"/g, "");
  const year = isYear ? (keys.includes(requested) ? requested : keys[0]) : undefined;
  const yearQ = useQuery({ queryKey: ["dea", "rankings", "year", year], queryFn: () => fetchYearRows(year!), enabled: isYear && !!year });
  const histQ = useQuery({ queryKey: ["dea", "rankings", "history"], queryFn: fetchHistoryRows, enabled: !isYear });
  const q = isYear ? yearQ : histQ;
  const loading = isYear ? refs.isLoading || (!!year && yearQ.isLoading) : histQ.isLoading;
  const failed = isYear ? refs.isError || yearQ.isError : histQ.isError;
  const entries = q.data ? (isYear ? buildYearRanking(def.slug, q.data as any) : buildHistoryRanking(def.slug, q.data as any)) : [];

  return (
    <div className="min-h-screen bg-coal flex flex-col">
      <Navbar />
      <main className="flex-grow pt-32 pb-24 px-4">
        <div className="max-w-3xl mx-auto space-y-6">
          <Link to="/rankings" className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-widest text-sand hover:text-off-white">
            <ArrowLeft className="w-4 h-4" /> Voltar aos Rankings
          </Link>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h1 className="text-4xl text-off-white">{def.title}</h1>
              <p className="text-sm font-mono uppercase tracking-widest text-muted-foreground mt-1">
                {isYear ? (year ? `Ano ${year}` : "Ano") : "Histórico completo"} · {def.unit}
              </p>
            </div>
            {isYear && year && (
              <YearPickerSelect value={year} availableKeys={keys} onSelect={(v) => navigate({ search: { ano: yearSearchValue(v) } })} />
            )}
          </div>
          <div className="bg-card border border-border rounded-sm overflow-hidden">
            {loading ? (
              <p className="p-4 font-mono text-xs text-muted-foreground">Carregando…</p>
            ) : failed ? (
              <p className="p-4 font-mono text-xs text-burnt-red">Não foi possível carregar este ranking.</p>
            ) : entries.length === 0 ? (
              <p className="p-4 font-mono text-xs text-muted-foreground">Ainda não há dados para este ranking.</p>
            ) : (
              <RankingList entries={entries} format={def.format} unit={def.unit} />
            )}
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
