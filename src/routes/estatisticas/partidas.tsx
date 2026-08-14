import { createFileRoute } from "@tanstack/react-router";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { Sword, Clock, Users, ChevronRight, Activity } from "lucide-react";

export const Route = createFileRoute("/estatisticas/partidas")({
  component: Partidas,
  head: () => ({
    title: "Partidas | DEA — DOD Entre Amigos",
    meta: [
      { name: "description", content: "Histórico de partidas do servidor DEA." },
    ],
  }),
});

function MatchRow({ id, map, date, time, result }: { id: string, map: string, date: string, time: string, result: string }) {
  return (
    <div className="group flex flex-col md:flex-row items-center justify-between p-4 bg-card border border-border hover:border-military-green transition-all cursor-pointer rounded-sm mb-4">
      <div className="flex items-center gap-6 w-full md:w-auto mb-4 md:mb-0">
        <div className="w-12 h-12 bg-coal border border-border flex items-center justify-center font-mono text-xs text-muted-foreground group-hover:text-sand transition-colors">
          #{id}
        </div>
        <div>
          <h4 className="text-lg text-off-white font-mono">{map}</h4>
          <div className="flex items-center gap-4 text-[10px] font-mono text-muted-foreground uppercase mt-1">
            <span className="flex items-center gap-1"><Clock className="w-3 h-3" /> {date} {time}</span>
            <span className="flex items-center gap-1"><Users className="w-3 h-3" /> -- Jogadores</span>
          </div>
        </div>
      </div>
      
      <div className="flex items-center gap-8 w-full md:w-auto justify-between md:justify-end">
        <div className="flex flex-col items-end">
          <span className="text-[10px] font-mono text-muted-foreground uppercase tracking-widest mb-1">Resultado</span>
          <span className={`text-sm font-bold uppercase tracking-widest ${result.includes('Allies') ? 'text-sand' : 'text-burnt-red'}`}>{result}</span>
        </div>
        <div className="p-2 border border-border group-hover:border-sand transition-colors">
          <ChevronRight className="w-5 h-5 text-muted-foreground group-hover:text-sand transition-colors" />
        </div>
      </div>
    </div>
  );
}

function Partidas() {
  const matches = [
    { id: "1024", map: "dod_donner", date: "14/08/2026", time: "22:15", result: "Vitória Allies" },
    { id: "1023", map: "dod_avalanche", date: "14/08/2026", time: "22:00", result: "Vitória Axis" },
    { id: "1022", map: "dod_flash", date: "14/08/2026", time: "21:45", result: "Empate" },
    { id: "1021", map: "dod_anzio", date: "14/08/2026", time: "21:30", result: "Vitória Allies" },
    { id: "1020", map: "dod_donner", date: "14/08/2026", time: "21:15", result: "Vitória Axis" },
  ];

  return (
    <div className="min-h-screen bg-coal flex flex-col">
      <Navbar />
      
      <main className="flex-grow pt-32 pb-24 px-4">
        <div className="max-w-7xl mx-auto">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
            <div>
              <div className="flex items-center gap-2 mb-2">
                <Sword className="w-4 h-4 text-burnt-red" />
                <span className="text-xs font-mono text-burnt-red uppercase tracking-widest">Registros de Partidas</span>
              </div>
              <h1 className="text-5xl md:text-6xl">Partidas</h1>
            </div>
            <div className="text-xs font-mono text-muted-foreground uppercase flex items-center gap-4">
              <span className="flex items-center gap-2"><div className="w-2 h-2 bg-sand"></div> Allies</span>
              <span className="flex items-center gap-2"><div className="w-2 h-2 bg-burnt-red"></div> Axis</span>
            </div>
          </div>

          <div className="space-y-2">
            {matches.map((m) => (
              <MatchRow key={m.id} {...m} />
            ))}
          </div>

          <div className="mt-16 bg-card border border-border p-8 rounded-sm military-grid relative overflow-hidden">
            <div className="relative z-10 flex flex-col md:flex-row items-center gap-8">
              <div className="w-16 h-16 bg-burnt-red/10 border border-burnt-red/30 rounded-full flex items-center justify-center flex-shrink-0 animate-pulse">
                <Activity className="w-8 h-8 text-burnt-red" />
              </div>
              <div>
                <h3 className="text-xl mb-2 italic">Análise de Campo</h3>
                <p className="text-muted-foreground text-sm max-w-2xl">
                  Cada partida listada representa um mapa com aproximadamente 15 minutos de duração. Futuramente, ao clicar em uma partida, será possível visualizar o placar detalhado, equipes e todos os eventos registrados no log.
                </p>
              </div>
            </div>
            {/* Decorative faded text */}
            <div className="absolute -bottom-6 -right-6 text-[8rem] font-display text-off-white/[0.01] select-none pointer-events-none">
              MATCH LOGS
            </div>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
