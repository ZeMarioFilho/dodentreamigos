import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Users, ArrowRight, Shield, Target } from "lucide-react";
import { PlayerIdentity } from "@/components/stats/PlayerIdentity";
import { fmtDec, fmtInt } from "@/components/stats/StatsBlocks";
import { fetchPublicPlayers, type PublicPlayer } from "@/lib/dea/players.queries";
import { fetchPlayersSummary, type PlayerSummary } from "@/lib/dea/jogador.queries";
import { periodKd } from "@/lib/dea/period.rules";

export const Route = createFileRoute("/estatisticas/jogadores/")({
  component: Jogadores,
  head: () => ({
    meta: [
      { title: "Jogadores | DEA — DOD Entre Amigos" },
      { name: "description", content: "Lista de membros da comunidade DEA." },
      { property: "og:title", content: "Jogadores | DEA — DOD Entre Amigos" },
      { property: "og:description", content: "Lista de membros da comunidade DEA." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
});

function PlayerCard({ player, summary }: { player: PublicPlayer; summary?: PlayerSummary | undefined }) {
  const kd = summary ? fmtDec(periodKd(summary.kills, summary.deaths)) : "--";
  const vict = summary ? fmtInt(summary.vict) : "--";
  return (
    <Link
      to="/estatisticas/jogadores/$id"
      params={{ id: player.id }}
      data-player-id={player.id}
      className="block bg-card border border-border p-6 rounded-sm hover:border-sand transition-all group relative overflow-hidden"
    >
      <div className="mb-6">
        <PlayerIdentity identity={player.identity} size="lg" showSince />
      </div>

      <div className="grid grid-cols-2 gap-4 mb-6">
        <div className="bg-coal/50 p-3 border border-border/50 rounded-sm">
          <span className="text-[8px] font-mono text-muted-foreground block uppercase mb-1">K/D Ratio</span>
          <span className="text-lg font-mono text-sand">{kd}</span>
        </div>
        <div className="bg-coal/50 p-3 border border-border/50 rounded-sm">
          <span className="text-[8px] font-mono text-muted-foreground block uppercase mb-1">Vitórias</span>
          <span className="text-lg font-mono text-sand">{vict}</span>
        </div>
      </div>

      <span className="w-full py-2 border border-border group-hover:bg-military-green/10 group-hover:text-sand text-xs font-mono uppercase tracking-widest flex items-center justify-center gap-2 transition-colors">
        Ver Ficha Completa <ArrowRight className="w-3 h-3" />
      </span>

      {/* Background insignia watermark */}
      <Shield className="absolute -bottom-4 -right-4 w-20 h-20 text-off-white/[0.02] pointer-events-none" />
    </Link>
  );
}

function Jogadores() {
  const { data, isLoading, error } = useQuery({ queryKey: ["public-players"], queryFn: fetchPublicPlayers });
  const summary = useQuery({ queryKey: ["players-summary"], queryFn: fetchPlayersSummary, staleTime: 300_000 });
  const members = data ?? [];

  return (
    <div className="min-w-0">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
        <div>
          <div className="flex items-center gap-2 mb-2">
            <Users className="w-4 h-4 text-heat-bad" />
            <span className="text-xs font-mono text-heat-bad uppercase tracking-widest">Integrantes Ativos</span>
          </div>
          <h1 className="text-5xl md:text-6xl">Jogadores</h1>
        </div>
        <div className="text-muted-foreground text-sm font-mono uppercase">
          Total: {isLoading ? "…" : members.length}
        </div>
      </div>

      {error && <p className="mb-6 text-sm text-heat-bad">Não foi possível carregar os jogadores.</p>}
      {isLoading && <p className="mb-6 text-sm font-mono text-muted-foreground">Carregando jogadores…</p>}

      <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
        {members.map((member) => (
          <PlayerCard key={member.id} player={member} summary={summary.data?.get(member.id)} />
        ))}

        {/* Empty placeholder for future additions */}
        <div className="border border-dashed border-border p-6 rounded-sm flex flex-col items-center justify-center text-center opacity-50 grayscale hover:grayscale-0 transition-all cursor-pointer group">
          <div className="w-12 h-12 rounded-full border border-dashed border-border flex items-center justify-center mb-4 group-hover:border-sand transition-colors">
            <span className="text-2xl text-muted-foreground group-hover:text-sand">+</span>
          </div>
          <span className="text-xs font-mono uppercase tracking-widest text-muted-foreground group-hover:text-sand">
            Aguardando Convocação
          </span>
        </div>
      </div>

      <div className="mt-20 p-8 border border-border bg-card/50 text-center relative overflow-hidden">
        <Target className="w-10 h-10 text-heat-bad mx-auto mb-4 opacity-50" />
        <h3 className="text-2xl mb-2 italic">Registros Individuais</h3>
        <p className="text-muted-foreground max-w-2xl mx-auto text-sm leading-relaxed">
          Clique em um jogador para abrir a ficha completa: desempenho por arma, melhores mapas, parceiros que mais rendem,
          rivais, recordes e a evolução mês a mês.
        </p>
        <div className="absolute bottom-0 right-0 p-2 font-mono text-[8px] text-muted-foreground/20">
          CLASSIFIED // EYES ONLY
        </div>
      </div>
    </div>
  );
}
