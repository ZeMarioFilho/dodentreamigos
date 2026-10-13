import { createFileRoute, Link, notFound, useNavigate } from "@tanstack/react-router";
import { zodValidator, fallback } from "@tanstack/zod-adapter";
import { z } from "zod";
import { ArrowLeft } from "lucide-react";
import { RankingList } from "@/components/stats/RankingList";
import { YearPickerSelect } from "@/components/stats/TemporalNav";
import { RankingStatus, periodLabel, useRankingSources } from "@/components/stats/RankingCards";
import { rankingBySlug } from "@/lib/dea/rankings.rules";
import { yearSearchValue } from "@/lib/dea/temporal";

const searchSchema = z.object({ ano: fallback(z.union([z.number(), z.string()]), "").optional() });

export const Route = createFileRoute("/rankings/$metric")({
  validateSearch: zodValidator(searchSchema),
  beforeLoad: ({ params }) => {
    const def = rankingBySlug(params.metric);
    if (!def || def.slug === "geral" || def.scope === "recent") throw notFound();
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
  const requested = ano === undefined ? "" : String(ano).replace(/"/g, "");
  const src = useRankingSources([def], requested);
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
            {periodLabel(def, src.year)} · {def.unit}
          </p>
        </div>
        {isYear && src.year && (
          <YearPickerSelect value={src.year} availableKeys={src.keys} onSelect={(v) => navigate({ search: { ano: yearSearchValue(v) } })} />
        )}
      </div>
      <div className="bg-card border border-border rounded-sm overflow-hidden">
        {loading || failed || noData || entries.length === 0 ? (
          <RankingStatus loading={loading} failed={failed} empty />
        ) : (
          <RankingList entries={entries} format={def.format} unit={def.unit} />
        )}
      </div>
    </div>
  );
}
