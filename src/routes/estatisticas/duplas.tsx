import { createFileRoute } from "@tanstack/react-router";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { Users, UserPlus, Info, TrendingUp } from "lucide-react";

export const Route = createFileRoute("/estatisticas/duplas")({
  component: Duplas,
  head: () => ({
    title: "Duplas | DEA — DOD Entre Amigos",
    meta: [
      { name: "description", content: "Estatísticas de duplas do servidor DEA." },
    ],
  }),
});

function DuoCard({ p1, p2 }: { p1: string, p2: string }) {
  return (
    <div className="bg-card border border-border p-8 rounded-sm hover:border-sand transition-all group relative overflow-hidden">
      <div className="flex items-center justify-center gap-4 mb-8">
        <div className="flex flex-col items-center">
          <div className="w-16 h-16 bg-military-green/20 border border-military-green/30 rounded-full flex items-center justify-center mb-2">
            <Users className="w-8 h-8 text-military-green opacity-50" />
          </div>
          <span className="text-xs font-mono text-off-white">{p1}</span>
        </div>
        <div className="flex items-center pt-2">
          <div className="w-8 h-0.5 bg-border"></div>
          <div className="w-4 h-4 bg-burnt-red/20 border border-burnt-red/30 rounded-full flex items-center justify-center">
            <span className="text-[8px] text-burnt-red">+</span>
          </div>
          <div className="w-8 h-0.5 bg-border"></div>
        </div>
        <div className="flex flex-col items-center">
          <div className="w-16 h-16 bg-military-green/20 border border-military-green/30 rounded-full flex items-center justify-center mb-2">
            <Users className="w-8 h-8 text-military-green opacity-50" />
          </div>
          <span className="text-xs font-mono text-off-white">{p2}</span>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="text-center p-3 bg-coal border border-border rounded-sm">
          <span className="text-[8px] font-mono text-muted-foreground block uppercase mb-1">Win Rate</span>
          <span className="text-lg font-mono text-sand">--</span>
        </div>
        <div className="text-center p-3 bg-coal border border-border rounded-sm">
          <span className="text-[8px] font-mono text-muted-foreground block uppercase mb-1">Partidas</span>
          <span className="text-lg font-mono text-sand">--</span>
        </div>
      </div>

      <div className="absolute top-2 right-2 p-1 opacity-20 group-hover:opacity-100 transition-opacity">
        <UserPlus className="w-4 h-4 text-sand" />
      </div>
    </div>
  );
}

function Duplas() {
  const duos = [
    { p1: "Soldado I.", p2: "Capitão A." },
    { p1: "Sargento S.", p2: "Recruta Z." },
    { p1: "Major K.", p2: "Corredor X." },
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
                <span className="text-xs font-mono text-burnt-red uppercase tracking-widest">Tactical Partnerships</span>
              </div>
              <h1 className="text-5xl md:text-6xl">Duplas</h1>
            </div>
            <div className="flex items-center gap-2 text-sand italic text-sm">
              <TrendingUp className="w-4 h-4" />
              <span>Sprint 1 // Partnership View</span>
            </div>
          </div>

          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8 mb-16">
            {duos.map((d, i) => (
              <DuoCard key={i} {...d} />
            ))}
          </div>

          <div className="bg-card border border-border p-8 rounded-sm relative military-grid overflow-hidden">
            <div className="flex items-start gap-6 relative z-10">
              <div className="p-3 bg-sand/10 border border-sand/30 rounded-sm">
                <Info className="w-6 h-6 text-sand" />
              </div>
              <div>
                <h3 className="text-2xl mb-4 italic">Cálculo de Sinergia</h3>
                <p className="text-muted-foreground text-sm leading-relaxed max-w-3xl">
                  A regra definitiva para o cálculo de desempenho das duplas será definida após a análise dos logs. Consideraremos partidas jogadas no mesmo time, vitórias conjuntas e eficiência tática no cumprimento de objetivos.
                </p>
              </div>
            </div>
            <div className="absolute -bottom-8 -right-8 text-[10rem] font-display text-off-white/[0.01] select-none pointer-events-none">
              DUOS
            </div>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
