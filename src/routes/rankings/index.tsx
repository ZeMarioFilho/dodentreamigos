import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { zodValidator, fallback } from "@tanstack/zod-adapter";
import { z } from "zod";
import { RankingGrid, SectionHeader } from "@/components/stats/RankingCards";
import { rankingsOf } from "@/lib/dea/rankings.rules";

const TITLE = "Rankings Geral | DEA — DOD Entre Amigos";
const DESC = "Os melhores do DEA: pontos, vitórias, bandeiras, K/D, humilhações, Líder da Noite e destaques recentes.";

export const Route = createFileRoute("/rankings/")({
  validateSearch: zodValidator(z.object({ periodo: fallback(z.string(), "").default("") })),
  component: Page,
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

function Page() {
  const { periodo } = Route.useSearch();
  const navigate = useNavigate({ from: "/rankings/" });
  return (
    <>
      <SectionHeader title="Geral" subtitle="Totais oficiais do período escolhido." />
      <RankingGrid
        defs={rankingsOf("geral")}
        period={periodo}
        onPeriodChange={(value) => navigate({ search: { periodo: value } })}
      />
    </>
  );
}
