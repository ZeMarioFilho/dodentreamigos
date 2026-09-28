import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { zodValidator, fallback } from "@tanstack/zod-adapter";
import { z } from "zod";
import { PeriodDashboard } from "@/components/stats/PeriodDashboard";
import { yearSearchValue } from "@/lib/dea/temporal";

const searchSchema = z.object({ ano: fallback(z.union([z.number(), z.string()]), "").optional() });

export const Route = createFileRoute("/estatisticas/ano")({
  validateSearch: zodValidator(searchSchema),
  component: AnnualStatistics,
  head: () => ({ meta: [
    { title: "Resultados por Ano | DEA — DOD Entre Amigos" },
    { name: "description", content: "Ranking, totais, equipes, mapas e evolução anual do DEA." },
    { property: "og:title", content: "Resultados por Ano | DEA — DOD Entre Amigos" },
    { property: "og:description", content: "O arquivo anual das noites de jogo do DEA." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
});

function AnnualStatistics() {
  const { ano } = Route.useSearch();
  const navigate = useNavigate({ from: "/estatisticas/ano" });
  return <PeriodDashboard kind="year" requestedPeriod={ano === undefined ? "" : String(ano).replace(/"/g, "")} onPeriodChange={(value) => navigate({ search: { ano: yearSearchValue(value) } })} />;
}