import { createFileRoute } from "@tanstack/react-router";
import { RankingGrid, SectionHeader } from "@/components/stats/RankingCards";
import { rankingsOf } from "@/lib/dea/rankings.rules";

const TITLE = "Rankings Geral | DEA — DOD Entre Amigos";
const DESC = "Os melhores do DEA: pontos, vitórias, bandeiras, K/D, humilhações, Líder da Noite e destaques recentes.";

export const Route = createFileRoute("/rankings/")({
  component: () => (
    <>
      <SectionHeader title="Geral" subtitle="Totais oficiais do ano e do histórico completo." />
      <RankingGrid defs={rankingsOf("geral")} />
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
