import { createFileRoute } from "@tanstack/react-router";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { Sword, Target, Shield, Info } from "lucide-react";

export const Route = createFileRoute("/estatisticas/armas")({
  component: Armas,
  head: () => ({
    title: "Armas | DEA — DOD Entre Amigos",
    meta: [
      { name: "description", content: "Estatísticas de armas do servidor DEA." },
    ],
  }),
});

function WeaponCard({ name, side, type }: { name: string, side: "Allies" | "Axis", type: string }) {
  return (
    <div className="bg-card border border-border p-6 rounded-sm hover:border-sand transition-all group relative overflow-hidden">
      <div className="flex justify-between items-start mb-6">
        <div>
          <span className="text-[10px] font-mono text-muted-foreground uppercase tracking-widest block mb-1">{type}</span>
          <h3 className="text-xl text-off-white group-hover:text-sand transition-colors">{name}</h3>
        </div>
        <div className={`px-2 py-0.5 border text-[8px] font-mono uppercase ${side === 'Allies' ? 'border-sand text-sand' : 'border-burnt-red text-burnt-red'}`}>
          {side}
        </div>
      </div>
      
      <div className="space-y-3">
        <div className="flex justify-between text-[10px] font-mono uppercase">
          <span className="text-muted-foreground">Kills:</span>
          <span className="text-off-white font-bold">--</span>
        </div>
        <div className="flex justify-between text-[10px] font-mono uppercase">
          <span className="text-muted-foreground">Precisão:</span>
          <span className="text-off-white font-bold">--</span>
        </div>
        <div className="w-full h-1 bg-coal overflow-hidden mt-1">
          <div className="h-full bg-military-green/30 w-0"></div>
        </div>
      </div>

      <Shield className={`absolute -bottom-4 -right-4 w-16 h-16 opacity-[0.03] ${side === 'Allies' ? 'text-sand' : 'text-burnt-red'}`} />
    </div>
  );
}

function Armas() {
  const weapons = [
    { name: "M1 Garand", side: "Allies" as const, type: "Rifle" },
    { name: "Kar98k", side: "Axis" as const, type: "Rifle" },
    { name: "Thompson", side: "Allies" as const, type: "SMG" },
    { name: "MP40", side: "Axis" as const, type: "SMG" },
    { name: "Springfield", side: "Allies" as const, type: "Sniper" },
    { name: "Kar98k Sniper", side: "Axis" as const, type: "Sniper" },
    { name: "BAR", side: "Allies" as const, type: "Support" },
    { name: "STG44", side: "Axis" as const, type: "Support" },
  ];

  return (
    <div className="min-h-screen bg-coal flex flex-col">
      <Navbar />
      
      <main className="flex-grow pt-32 pb-24 px-4">
        <div className="max-w-7xl mx-auto">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
            <div>
              <div className="flex items-center gap-2 mb-2">
                <Target className="w-4 h-4 text-burnt-red" />
                <span className="text-xs font-mono text-burnt-red uppercase tracking-widest">Estatísticas de Equipamento</span>
              </div>
              <h1 className="text-5xl md:text-6xl">Armas</h1>
            </div>
            <div className="flex items-center gap-4 bg-military-green/5 border border-border px-4 py-2 rounded-sm">
              <Sword className="w-4 h-4 text-military-green" />
              <span className="text-xs font-mono text-muted-foreground uppercase">Sprint 1 // Armory Draft</span>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {weapons.map((w) => (
              <WeaponCard key={w.name} {...w} />
            ))}
          </div>

          <div className="mt-16 bg-card border border-border p-8 rounded-sm relative overflow-hidden scanline">
            <div className="flex items-start gap-4">
              <Info className="w-6 h-6 text-sand mt-1" />
              <div>
                <h3 className="text-xl mb-4 italic">Dados Balísticos</h3>
                <p className="text-muted-foreground text-sm max-w-3xl leading-relaxed">
                  As estatísticas de armas incluirão futuramente: total de baixas, precisão (hits/shots), distância média de combate e headshots. Estes dados são fundamentais para entender o estilo de jogo de cada integrante da comunidade DEA.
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
