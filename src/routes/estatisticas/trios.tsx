import { createFileRoute } from "@tanstack/react-router";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { Users, Shield, Info, Activity } from "lucide-react";

export const Route = createFileRoute("/estatisticas/trios")({
  component: Trios,
  head: () => ({
    title: "Trios | DEA — DOD Entre Amigos",
    meta: [
      { name: "description", content: "Estatísticas de trios do servidor DEA." },
    ],
  }),
});

function TrioCard({ players }: { players: string[] }) {
  return (
    <div className="bg-card border border-border p-8 rounded-sm hover:border-burnt-red transition-all group relative overflow-hidden">
      <div className="flex items-center justify-center gap-2 mb-8">
        {players.map((p, i) => (
          <div key={i} className="flex flex-col items-center">
            <div className="w-14 h-14 bg-military-green/20 border border-military-green/30 rounded-full flex items-center justify-center mb-2">
              <Users className="w-6 h-6 text-military-green opacity-50" />
            </div>
            <span className="text-[10px] font-mono text-off-white">{p}</span>
          </div>
        ))}
      </div>

      <div className="bg-coal border border-border rounded-sm p-4 text-center">
        <span className="text-[8px] font-mono text-muted-foreground block uppercase mb-2">Combined Efficiency</span>
        <div className="flex items-center gap-4">
          <div className="h-1 bg-border flex-grow rounded-full overflow-hidden">
            <div className="h-full bg-burnt-red w-0 group-hover:w-1/2 transition-all duration-1000"></div>
          </div>
          <span className="text-xs font-mono text-sand">--%</span>
        </div>
      </div>

      <div className="absolute top-0 right-0 p-4 opacity-5 group-hover:opacity-20 transition-opacity">
        <Shield className="w-20 h-20 text-off-white" />
      </div>
    </div>
  );
}

function Trios() {
  const trios = [
    { players: ["Soldado I.", "Capitão A.", "Sargento S."] },
    { players: ["Recruta Z.", "Major K.", "Corredor X."] },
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
                <span className="text-xs font-mono text-burnt-red uppercase tracking-widest">Squad Formations</span>
              </div>
              <h1 className="text-5xl md:text-6xl">Trios</h1>
            </div>
            <div className="bg-burnt-red/5 border border-burnt-red/20 px-4 py-2 rounded-sm flex items-center gap-2">
              <Activity className="w-4 h-4 text-burnt-red" />
              <span className="text-xs font-mono text-burnt-red uppercase tracking-widest">Sprint 1 // Squad View</span>
            </div>
          </div>

          <div className="grid md:grid-cols-2 gap-8 mb-16">
            {trios.map((t, i) => (
              <TrioCard key={i} players={t.players} />
            ))}
          </div>

          <div className="bg-card border border-border p-8 rounded-sm relative overflow-hidden military-grid">
            <div className="flex items-start gap-6 relative z-10">
              <div className="p-3 bg-military-green/10 border border-military-green/30 rounded-sm">
                <Info className="w-6 h-6 text-military-green" />
              </div>
              <div>
                <h3 className="text-2xl mb-4 italic">Operações em Esquadrão</h3>
                <p className="text-muted-foreground text-sm leading-relaxed max-w-3xl">
                  Trios representam formações táticas mais complexas. A análise dos logs permitirá identificar quais combinações de três jogadores apresentam o maior aproveitamento em rounds disputados no servidor privado, levando em conta o trabalho em equipe e a dominância territorial nos mapas.
                </p>
              </div>
            </div>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
