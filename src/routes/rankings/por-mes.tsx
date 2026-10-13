import { createFileRoute } from "@tanstack/react-router";
import { CalendarRange } from "lucide-react";
import { RankingGrid, SectionHeader } from "@/components/stats/RankingCards";
import { rankingsOf } from "@/lib/dea/rankings.rules";

const TITLE = "Rankings Por Mês | DEA — DOD Entre Amigos";
const DESC = "Rankings mensais do DEA — DOD Entre Amigos.";

export const Route = createFileRoute("/rankings/por-mes")({ component: PorMes,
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

function PorMes() {
  const defs = rankingsOf("mes");
  return (
    <>
      <SectionHeader title="Por Mês" subtitle="Rankings calculados mês a mês." />
      {defs.length > 0 ? (
        <RankingGrid defs={defs} />
      ) : (
        <div className="bg-card border border-border rounded-sm p-8 text-center">
          <CalendarRange className="w-8 h-8 text-sand mx-auto mb-3" />
          <p className="text-off-white">Ainda não há rankings mensais definidos.</p>
          <p className="text-xs font-mono uppercase tracking-widest text-muted-foreground mt-2">Novos rankings aparecerão aqui.</p>
        </div>
      )}
    </>
  );
}
