import { createFileRoute } from "@tanstack/react-router";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { Trophy, Lock } from "lucide-react";

export const Route = createFileRoute("/conquistas/")({
  component: Conquistas,
  head: () => ({
    meta: [
      { title: "Conquistas | DEA — DOD Entre Amigos" },
      { name: "description", content: "Sala de troféus e conquistas da comunidade DEA." },
      { property: "og:title", content: "Conquistas | DEA — DOD Entre Amigos" },
      { property: "og:description", content: "Sala de troféus e conquistas da comunidade DEA." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
});

function ConquistaCard({ nome, desc, conquistada }: { nome: string; desc: string; conquistada: boolean }) {
  return (
    <div
      className={`bg-card border p-6 rounded-sm transition-all relative ${conquistada ? "border-military-green" : "border-border opacity-60 grayscale"}`}
    >
      <div
        className={`w-12 h-12 rounded-full flex items-center justify-center mb-4 ${conquistada ? "bg-military-green/20 text-sand" : "bg-border text-muted-foreground"}`}
      >
        {conquistada ? <Trophy className="w-6 h-6" /> : <Lock className="w-6 h-6" />}
      </div>
      <h3 className={`text-lg font-display mb-2 ${conquistada ? "text-off-white" : "text-muted-foreground"}`}>
        {nome}
      </h3>
      <p className="text-xs text-muted-foreground leading-relaxed">{desc}</p>
      {conquistada && <div className="absolute top-2 right-2 text-burnt-red text-[10px] font-mono">CONQUISTADO</div>}
    </div>
  );
}

function Conquistas() {
  const conquistas = [
    { nome: "1.000 Inimigos Eliminados", desc: "Exemplo conceitual de conquista.", conquistada: true },
    { nome: "500 Bandeiras Capturadas", desc: "Exemplo conceitual de conquista.", conquistada: false },
    { nome: "150 Partidas Jogadas", desc: "Exemplo conceitual de conquista.", conquistada: false },
  ];

  return (
    <div className="min-h-screen bg-coal flex flex-col">
      <Navbar />

      <main className="flex-grow pt-32 pb-24 px-4">
        <div className="max-w-7xl mx-auto">
          <div className="mb-12">
            <h1 className="text-5xl md:text-6xl mb-4">Conquistas [Página em Construção]</h1>
            <p className="text-sand text-lg italic">"Sala de troféus e conquistas do DEA."</p>
            <div className="w-24 h-1 bg-burnt-red mt-6"></div>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {conquistas.map((c, i) => (
              <ConquistaCard key={i} nome={c.nome} desc={c.desc} conquistada={c.conquistada} />
            ))}
          </div>

          <div className="mt-20 p-8 border border-border bg-card/50 text-center">
            <h3 className="text-2xl mb-4 italic">Hall de Conquistas em Desenvolvimento</h3>
            <p className="text-muted-foreground max-w-2xl mx-auto text-sm leading-relaxed">
              Estamos implementando nosso sistema de troféus baseado nas estatísticas reais das partidas. Em breve, esta
              sala será preenchida com as conquistas coletivas e individuais alcançadas pela nossa comunidade.
            </p>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
