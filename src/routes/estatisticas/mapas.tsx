import { createFileRoute } from "@tanstack/react-router";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { Map, TrendingUp, Trophy, Info } from "lucide-react";

export const Route = createFileRoute("/estatisticas/mapas")({
  component: Mapas,
  head: () => ({
    title: "Mapas | DEA — DOD Entre Amigos",
    meta: [
      { name: "description", content: "Estatísticas dos mapas jogados no servidor DEA." },
    ],
  }),
});

function MapCard({ name, type = "Oficial" }: { name: string, type?: string }) {
  return (
    <div className="bg-card border border-border rounded-sm overflow-hidden hover:border-sand transition-all group">
      <div className="h-32 bg-military-green/10 flex items-center justify-center relative overflow-hidden military-grid">
        <Map className="w-12 h-12 text-military-green opacity-20 group-hover:scale-110 transition-transform duration-500" />
        <div className="absolute top-2 right-2 px-2 py-0.5 bg-coal/80 border border-border rounded-sm text-[8px] font-mono text-muted-foreground uppercase">
          {type}
        </div>
      </div>
      <div className="p-4">
        <h3 className="text-lg text-off-white mb-4 font-mono group-hover:text-sand transition-colors">{name}</h3>
        <div className="grid grid-cols-2 gap-2 text-[10px] font-mono uppercase text-muted-foreground">
          <div className="flex justify-between border-b border-border/50 pb-1">
            <span>Rounds:</span>
            <span className="text-sand">--</span>
          </div>
          <div className="flex justify-between border-b border-border/50 pb-1">
            <span>Vitórias:</span>
            <span className="text-sand">--</span>
          </div>
        </div>
      </div>
    </div>
  );
}

function Mapas() {
  const maps = [
    { name: "dod_donner" },
    { name: "dod_avalanche" },
    { name: "dod_flash" },
    { name: "dod_anzio" },
    { name: "dod_charlie" },
    { name: "dod_jagd" },
  ];

  return (
    <div className="min-h-screen bg-coal flex flex-col">
      <Navbar />
      
      <main className="flex-grow pt-32 pb-24 px-4">
        <div className="max-w-7xl mx-auto">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
            <div>
              <div className="flex items-center gap-2 mb-2">
                <Map className="w-4 h-4 text-burnt-red" />
                <span className="text-xs font-mono text-burnt-red uppercase tracking-widest">Theater of Operations</span>
              </div>
              <h1 className="text-5xl md:text-6xl">Mapas</h1>
            </div>
            <div className="bg-sand/10 border border-sand/20 px-4 py-2 rounded-sm flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-sand" />
              <span className="text-xs font-mono text-sand uppercase">Sprint 1 // Visual Draft</span>
            </div>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6 mb-16">
            {maps.map((m) => (
              <MapCard key={m.name} name={m.name} />
            ))}
          </div>

          <div className="bg-card border border-border p-8 rounded-sm relative">
            <div className="flex items-start gap-4">
              <div className="p-3 bg-burnt-red/10 border border-burnt-red/30 rounded-sm">
                <Info className="w-6 h-6 text-burnt-red" />
              </div>
              <div>
                <h3 className="text-2xl mb-4">Critérios de Vitória</h3>
                <p className="text-muted-foreground text-sm leading-relaxed mb-4 max-w-3xl">
                  Futuramente, distinguiremos visualmente entre <span className="text-off-white font-bold uppercase">Vitória de Round</span> e <span className="text-off-white font-bold uppercase">Vitória de Mapa/Partida</span>. 
                </p>
                <p className="text-muted-foreground text-sm leading-relaxed max-w-3xl">
                  A regra definitiva para o cálculo de aproveitamento por mapa será implementada somente após a análise técnica dos logs, garantindo que o ranking reflita a realidade competitiva do grupo.
                </p>
              </div>
            </div>
            <div className="absolute -bottom-2 -right-2 p-4">
              <Trophy className="w-20 h-20 text-off-white/[0.02]" />
            </div>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
