import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { zodValidator, fallback } from "@tanstack/zod-adapter";
import { z } from "zod";
import { RankingGrid, SectionHeader } from "@/components/stats/RankingCards";
import { rankingsOf } from "@/lib/dea/rankings.rules";

const TITLE = "Rankings Por Mapa | DEA — DOD Entre Amigos";
const DESC = "Médias por mapa jogado no DEA: vitórias, derrotas, bandeiras, bloqueios, K/D, humilhações e pontos por noite.";

export const Route = createFileRoute("/rankings/por-mapa")({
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
  const navigate = useNavigate({ from: "/rankings/por-mapa" });
  return (
    <>
      <SectionHeader title="Por Mapa" subtitle="Médias pelo número de mapas efetivamente jogados no período escolhido." />
      <RankingGrid
        defs={rankingsOf("mapa")}
        period={periodo}
        onPeriodChange={(value) => navigate({ search: { periodo: value } })}
      />
    </>
  );
}
