import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Award, Ban, Crown, Flag, Medal, Percent, ShieldAlert, Skull, Star, Target, Trophy, type LucideIcon } from "lucide-react";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { RankingList } from "@/components/stats/RankingList";
import { fetchPeriodRefs } from "@/lib/dea/period.queries";
import { fetchHistoryRows, fetchYearRows } from "@/lib/dea/rankings.queries";
import { RANKINGS, buildHistoryRanking, buildYearRanking, type RankingDef } from "@/lib/dea/rankings.rules";

const TITLE = "Rankings | DEA — DOD Entre Amigos";
const DESC = "Os melhores do DEA: pontuação, bandeiras, bloqueios, K/D, vitórias, conquistas e Líder da Noite.";

export const Route = createFileRoute("/rankings/")({
  component: Rankings,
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

export const RANKING_ICONS: Record<string, LucideIcon> = {
  geral: Award, bandeiras: Flag, bloqueios: Ban, matou: Target, morreu: Skull, "matou-amigo": ShieldAlert,
  kd: Percent, "vitorias-por-mapa": Star, "lider-da-noite": Medal, venceu: Trophy, conquistou: Crown,
};

function Rankings() {
  const refs = useQuery({ queryKey: ["dea", "periods", "year"], queryFn: () => fetchPeriodRefs("year") });
  const year = refs.data?.[0]?.key;
  const yearQ = useQuery({ queryKey: ["dea", "rankings", "year", year], queryFn: () => fetchYearRows(year!), enabled: !!year });
  const histQ = useQuery({ queryKey: ["dea", "rankings", "history"], queryFn: fetchHistoryRows });

  return (
    <div className="min-h-screen bg-coal flex flex-col">
      <Navbar />
      <main className="flex-grow pt-32 pb-24 px-4">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-16">
            <h1 className="text-5xl md:text-6xl mb-4 flex items-center justify-center gap-4">
              <Trophy className="w-12 h-12 text-sand" />
              RANKINGS
            </h1>
            <p className="text-xl text-sand italic">"A excelência no campo de batalha."</p>
            <div className="w-24 h-1 bg-burnt-red mx-auto mt-6"></div>
          </div>
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {RANKINGS.map((def) => {
              const isYear = def.scope === "year";
              const q = isYear ? yearQ : histQ;
              const loading = isYear ? refs.isLoading || (!!year && yearQ.isLoading) : histQ.isLoading;
              const failed = isYear ? refs.isError || yearQ.isError : histQ.isError;
              const entries = q.data
                ? isYear ? buildYearRanking(def.slug, q.data as any) : buildHistoryRanking(def.slug, q.data as any)
                : [];
              return (
                <RankingCard key={def.slug} def={def} year={year} loading={loading} failed={failed} noYear={isYear && refs.isSuccess && !year} entries={entries.slice(0, 5)} />
              );
            })}
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}

function RankingCard({ def, year, loading, failed, noYear, entries }: {
  def: RankingDef; year: string | undefined; loading: boolean; failed: boolean; noYear: boolean; entries: ReturnType<typeof buildYearRanking>;
}) {
  const Icon = RANKING_ICONS[def.slug] ?? Award;
  const period = def.scope === "year" ? (year ? `Ano ${year}` : "Ano atual") : "Histórico completo";
  return (
    <div className="bg-card border border-border rounded-sm overflow-hidden flex flex-col min-w-0">
      <div className="p-4 bg-military-green/10 border-b border-border flex items-center gap-3">
        <Icon className="w-5 h-5 text-sand shrink-0" />
        <div className="min-w-0">
          <h3 className="text-lg text-off-white leading-tight">{def.title}</h3>
          <p className="text-[10px] font-mono uppercase tracking-widest text-muted-foreground">{period} · {def.unit}</p>
        </div>
      </div>
      <div className="flex-1">
        {loading ? (
          <p className="p-4 font-mono text-xs text-muted-foreground">Carregando…</p>
        ) : failed ? (
          <p className="p-4 font-mono text-xs text-burnt-red">Não foi possível carregar este ranking.</p>
        ) : noYear || entries.length === 0 ? (
          <p className="p-4 font-mono text-xs text-muted-foreground">Ainda não há dados para este ranking.</p>
        ) : (
          <RankingList entries={entries} format={def.format} unit={def.unit} />
        )}
      </div>
      <div className="border-t border-border p-3 text-right">
        {def.slug === "geral" ? (
          <Link to="/estatisticas/ano" search={{ ano: year ? Number(year) : undefined }} className="text-xs font-mono uppercase tracking-widest text-sand hover:text-off-white">
            Ver classificação completa →
          </Link>
        ) : (
          <Link to="/rankings/$metric" params={{ metric: def.slug }} search={def.scope === "year" && year ? { ano: Number(year) } : {}} className="text-xs font-mono uppercase tracking-widest text-sand hover:text-off-white">
            Ver classificação completa →
          </Link>
        )}
      </div>
    </div>
  );
}
