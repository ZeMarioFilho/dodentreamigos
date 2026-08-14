import { createFileRoute } from "@tanstack/react-router";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { Trophy, Award, Star, ShieldCheck, Target } from "lucide-react";

export const Route = createFileRoute("/rankings/")({
  component: Rankings,
  head: () => ({
    title: "Rankings | DEA — DOD Entre Amigos",
    meta: [
      { name: "description", content: "Rankings oficiais da comunidade DEA." },
    ],
  }),
});

function RankingTable({ title, icon: Icon, items }: { title: string, icon: any, items: { name: string, score: string, trend?: 'up' | 'down' | 'stable' }[] }) {
  return (
    <div className="bg-card border border-border rounded-sm overflow-hidden">
      <div className="p-4 bg-military-green/10 border-b border-border flex items-center gap-3">
        <Icon className="w-5 h-5 text-sand" />
        <h3 className="text-xl text-off-white">{title}</h3>
      </div>
      <table className="w-full text-left border-collapse">
        <thead>
          <tr className="border-b border-border bg-coal/50">
            <th className="p-4 text-[10px] font-mono text-muted-foreground uppercase tracking-widest w-16">Pos</th>
            <th className="p-4 text-[10px] font-mono text-muted-foreground uppercase tracking-widest">Jogador</th>
            <th className="p-4 text-[10px] font-mono text-muted-foreground uppercase tracking-widest text-right">Score</th>
          </tr>
        </thead>
        <tbody>
          {items.map((item, index) => (
            <tr key={item.name} className="border-b border-border/50 hover:bg-military-green/5 transition-colors group">
              <td className="p-4 font-mono text-sm">
                <div className={`w-6 h-6 flex items-center justify-center rounded-sm ${index === 0 ? 'bg-sand text-coal' : index === 1 ? 'bg-off-white/20 text-off-white' : index === 2 ? 'bg-burnt-red/20 text-burnt-red' : 'text-muted-foreground'}`}>
                  {index + 1}
                </div>
              </td>
              <td className="p-4 font-medium group-hover:text-sand transition-colors">{item.name}</td>
              <td className="p-4 text-right font-mono text-sand">{item.score}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Rankings() {
  const generalRank = [
    { name: "Soldado Invernado", score: "2,450" },
    { name: "Capitão Almoço", score: "2,210" },
    { name: "Sargento Stress", score: "1,980" },
    { name: "Recruta Zero", score: "1,750" },
    { name: "Tenente Brasil", score: "1,620" }
  ];

  const killRank = [
    { name: "Soldado Invernado", score: "420" },
    { name: "Sargento Stress", score: "385" },
    { name: "Capitão Almoço", score: "350" },
    { name: "Major Kills", score: "310" },
    { name: "Cabo Headshot", score: "295" }
  ];

  const flagRank = [
    { name: "Corredor X", score: "84" },
    { name: "Papa Bandeira", score: "76" },
    { name: "Soldado Invernado", score: "62" },
    { name: "Capitão Almoço", score: "58" },
    { name: "Infiltrado", score: "45" }
  ];

  return (
    <div className="min-h-screen bg-coal flex flex-col">
      <Navbar />
      
      <main className="flex-grow pt-32 pb-24 px-4">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-16">
            <h1 className="text-5xl md:text-6xl mb-4 flex items-center justify-center gap-4">
              <Trophy className="w-12 h-12 text-sand" />
              Rankings
            </h1>
            <p className="text-xl text-sand italic">"A excelência no campo de batalha."</p>
            <div className="w-24 h-1 bg-burnt-red mx-auto mt-6"></div>
          </div>

          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
            <RankingTable title="Ranking Geral" icon={Award} items={generalRank} />
            <RankingTable title="Mestre das Kills" icon={Target} items={killRank} />
            <RankingTable title="Capturadores de Bandeira" icon={Star} items={flagRank} />
          </div>

          <div className="mt-16 bg-card border border-border p-8 text-center relative overflow-hidden military-grid">
            <ShieldCheck className="w-12 h-12 text-military-green mx-auto mb-4 opacity-50" />
            <h3 className="text-2xl mb-2 italic">Aguardando a Grande Batalha</h3>
            <p className="text-muted-foreground max-w-2xl mx-auto text-sm">
              Os rankings acima utilizam nomes e dados fictícios para esta sprint. As posições oficiais serão determinadas após a análise detalhada dos logs do servidor privado.
            </p>
            <div className="absolute top-0 right-0 p-4 font-mono text-[10px] text-muted-foreground/20 uppercase">
              Classified // DEA Priority
            </div>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
