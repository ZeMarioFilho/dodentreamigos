import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { zodValidator, fallback } from "@tanstack/zod-adapter";
import { z } from "zod";
import { PeriodDashboard } from "@/components/stats/PeriodDashboard";

const searchSchema = z.object({ mes: fallback(z.string(), "").default("") });

export const Route = createFileRoute("/estatisticas/mes")({
  validateSearch: zodValidator(searchSchema),
  component: MonthlyStatistics,
  head: () => ({ meta: [
    { title: "Resultados por Mês | DEA — DOD Entre Amigos" },
    { name: "description", content: "Ranking, totais, equipes, mapas e evolução mensal do DEA." },
    { property: "og:title", content: "Resultados por Mês | DEA — DOD Entre Amigos" },
    { property: "og:description", content: "O arquivo mensal das noites de jogo do DEA." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
});

function MonthlyStatistics() {
  const { mes } = Route.useSearch();
  const navigate = useNavigate({ from: "/estatisticas/mes" });
  return <PeriodDashboard kind="month" requestedPeriod={mes} onPeriodChange={(value) => navigate({ search: { mes: value } })} />;
}