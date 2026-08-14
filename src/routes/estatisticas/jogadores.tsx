import { createFileRoute } from "@tanstack/react-router";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { Users, User, ArrowRight, Shield, Target } from "lucide-react";

export const Route = createFileRoute("/estatisticas/jogadores")({
  component: Jogadores,
  head: () => ({
    title: "Jogadores | DEA — DOD Entre Amigos",
    meta: [
      { name: "description", content: "Lista de membros da comunidade DEA." },
    ],
  }),
});

function PlayerCard({ name, rank, status = "online" }: { name: string, rank: string, status?: "online" | "offline" }) {
  return (
    <div className="bg-card border border-border p-6 rounded-sm hover:border-sand transition-all group relative overflow-hidden">
      <div className="flex items-center gap-4 mb-6">
        <div className="w-16 h-16 bg-military-green/20 border border-military-green/30 rounded-sm flex items-center justify-center relative overflow-hidden">
          <User className="w-10 h-10 text-military-green opacity-40" />
          {/* Status indicator */}
          <div className={`absolute bottom-0 right-0 w-3 h-3 border-2 border-card rounded-full ${status === 'online' ? 'bg-military-green' : 'bg-muted-foreground'}`}></div>
        </div>
        <div>
          <h3 className="text-xl text-off-white group-hover:text-sand transition-colors">{name}</h3>
          <span className="text-[10px] font-mono text-muted-foreground uppercase tracking-widest">{rank}</span>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 mb-6">
        <div className="bg-coal/50 p-3 border border-border/50 rounded-sm">
          <span className="text-[8px] font-mono text-muted-foreground block uppercase mb-1">K/D Ratio</span>
          <span className="text-lg font-mono text-sand">--</span>
        </div>
        <div className="bg-coal/50 p-3 border border-border/50 rounded-sm">
          <span className="text-[8px] font-mono text-muted-foreground block uppercase mb-1">Vitórias</span>
          <span className="text-lg font-mono text-sand">--</span>
        </div>
      </div>

      <button className="w-full py-2 border border-border hover:bg-military-green/10 text-xs font-mono uppercase tracking-widest flex items-center justify-center gap-2 transition-colors">
        Ver Ficha Completa <ArrowRight className="w-3 h-3" />
      </button>

      {/* Background insignia watermark */}
      <Shield className="absolute -bottom-4 -right-4 w-20 h-20 text-off-white/[0.02] pointer-events-none" />
    </div>
  );
}

function Jogadores() {
  const members = [
    { name: "Soldado Invernado", rank: "Veteran", status: "online" as const },
    { name: "Capitão Almoço", rank: "Founder", status: "online" as const },
    { name: "Sargento Stress", rank: "Veteran", status: "offline" as const },
    { name: "Recruta Zero", rank: "Recruit", status: "offline" as const },
    { name: "Major Kills", rank: "Officer", status: "online" as const },
    { name: "Corredor X", rank: "Scout", status: "offline" as const },
  ];

  return (
    <div className="min-h-screen bg-coal flex flex-col">
      <Navbar />
      
      <main className="flex-grow pt-32 pb-24 px-4">
        <div className="max-w-7xl mx-auto">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
            <div>
              <div className="flex items-center gap-2 mb-2">
                <Users className="w-4 h-4 text-burnt-red" />
                <span className="text-xs font-mono text-burnt-red uppercase tracking-widest">Active Personnel</span>
              </div>
              <h1 className="text-5xl md:text-6xl">Jogadores</h1>
            </div>
            <div className="text-muted-foreground text-sm font-mono uppercase">
              Total Efetivo: {members.length} / --
            </div>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {members.map((member) => (
              <PlayerCard 
                key={member.name}
                name={member.name}
                rank={member.rank}
                status={member.status}
              />
            ))}
            
            {/* Empty placeholder for future additions */}
            <div className="border border-dashed border-border p-6 rounded-sm flex flex-col items-center justify-center text-center opacity-50 grayscale hover:grayscale-0 transition-all cursor-pointer group">
              <div className="w-12 h-12 rounded-full border border-dashed border-border flex items-center justify-center mb-4 group-hover:border-sand transition-colors">
                <span className="text-2xl text-muted-foreground group-hover:text-sand">+</span>
              </div>
              <span className="text-xs font-mono uppercase tracking-widest text-muted-foreground group-hover:text-sand">Aguardando Convocação</span>
            </div>
          </div>

          <div className="mt-20 p-8 border border-border bg-card/50 text-center relative overflow-hidden">
            <Target className="w-10 h-10 text-burnt-red mx-auto mb-4 opacity-50" />
            <h3 className="text-2xl mb-2 italic">Inteligência Individual</h3>
            <p className="text-muted-foreground max-w-2xl mx-auto text-sm leading-relaxed">
              As fichas individuais de cada jogador serão populadas com estatísticas detalhadas (SteamID, mapas, armas favoritas, etc.) na próxima sprint, após a extração de dados dos logs.
            </p>
            <div className="absolute bottom-0 right-0 p-2 font-mono text-[8px] text-muted-foreground/20">
              CLASSIFIED // EYES ONLY
            </div>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
