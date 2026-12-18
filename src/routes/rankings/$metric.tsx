import { createFileRoute, Link, notFound, useNavigate } from "@tanstack/react-router";
import { zodValidator, fallback } from "@tanstack/zod-adapter";
import { z } from "zod";
import { ArrowLeft } from "lucide-react";
import { RankingList } from "@/components/stats/RankingList";
import { RankingPeriodSelect, RankingStatus, periodLabel, useRankingSources } from "@/components/stats/RankingCards";
import { rankingBySlug } from "@/lib/dea/rankings.rules";

const searchSchema = z.object({ periodo: fallback(z.string(), "").optional() });

export const Route = createFileRoute("/rankings/$metric")({
  validateSearch: zodValidator(searchSchema),
  beforeLoad: ({ params }) => {
    const def = rankingBySlug(params.metric);
    if (!def || def.scope === "recent") throw notFound();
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
  const { periodo } = Route.useSearch();
  const navigate = useNavigate({ from: "/rankings/$metric" });
  const def = rankingBySlug(metric)!;
  const src = useRankingSources([def], periodo);
  const { loading, failed, noData, entries } = src.state(def);
  const back = def.section === "mapa" ? "/rankings/por-mapa" : def.section === "mes" ? "/rankings/por-mes" : "/rankings";
  // Melhores K/D por Mapa: classificação completa limitada às 20 melhores ocorrências
  // (limite aplicado após a ordenação; empates preservam a posição já calculada).
  const limit = def.slug === "kd-por-mapa" ? 20 : Infinity;
  const shown = entries.slice(0, limit);

  return (
    <div className="max-w-3xl space-y-6">
      <Link to={back} className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-widest text-sand hover:text-off-white">
        <ArrowLeft className="w-4 h-4" /> Voltar aos Rankings
      </Link>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-4xl text-off-white">{def.title}</h1>
          <p className="text-sm font-mono uppercase tracking-widest text-muted-foreground mt-1">
            {periodLabel(def, src.period)} · {def.unit}
          </p>
        </div>
        <RankingPeriodSelect value={src.period} years={src.keys} onSelect={(v) => navigate({ search: { periodo: v } })} />
      </div>
      <div className="bg-card border border-border rounded-sm overflow-hidden">
        {loading || failed || noData || shown.length === 0 ? (
          <RankingStatus loading={loading} failed={failed} empty />
        ) : (
          <RankingList entries={shown} format={def.format} unit={def.unit} />
        )}
      </div>
    </div>
  );
}
