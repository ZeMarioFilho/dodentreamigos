import { createFileRoute } from "@tanstack/react-router";
import { RankingGrid, SectionHeader } from "@/components/stats/RankingCards";
import { rankingsOf } from "@/lib/dea/rankings.rules";

const TITLE = "Rankings Por Mapa | DEA — DOD Entre Amigos";
const DESC = "Médias por mapa jogado no DEA: vitórias, derrotas, bandeiras, bloqueios, K/D, humilhações e pontos por noite.";

export const Route = createFileRoute("/rankings/por-mapa")({
  component: () => (
    <>
      <SectionHeader title="Por Mapa" subtitle="Médias pelo número de mapas efetivamente jogados (histórico completo)." />
      <RankingGrid defs={rankingsOf("mapa")} />
    </>
  ),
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
