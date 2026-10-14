import { createFileRoute } from "@tanstack/react-router";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { Map as MapIcon, Target } from "lucide-react";

export const Route = createFileRoute("/mapas/")({
  component: Mapas,
  head: () => ({
    meta: [
      { title: "Mapas | DEA — DOD Entre Amigos" },
      { name: "description", content: "Biblioteca histórica dos mapas do DEA." },
      { property: "og:title", content: "Mapas | DEA — DOD Entre Amigos" },
      { property: "og:description", content: "Biblioteca histórica dos mapas do DEA." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
});

function MapaCard({ nome }: { nome: string }) {
  return (
    <div className="bg-card border border-border p-6 rounded-sm hover:border-sand transition-all group relative overflow-hidden">
      <div className="h-40 bg-military-green/10 border border-military-green/20 rounded-sm mb-6 flex items-center justify-center">
        <MapIcon className="w-12 h-12 text-military-green opacity-30" />
      </div>
      <h3 className="text-xl text-off-white group-hover:text-sand transition-colors mb-2">{nome}</h3>
      <div className="text-xs font-mono text-muted-foreground uppercase tracking-widest mb-4">Histórico: --</div>
      <div className="w-full h-1 bg-border group-hover:bg-sand transition-colors" />
    </div>
  );
}

function Mapas() {
  const mapas = [{ nome: "Mapa Placeholder 01" }, { nome: "Mapa Placeholder 02" }, { nome: "Mapa Placeholder 03" }];

  return (
    <div className="min-h-screen bg-coal flex flex-col">
      <Navbar />

      <main className="flex-grow pt-32 pb-24 px-4">
        <div className="max-w-7xl mx-auto">
          <div className="mb-12">
            <h1 className="text-5xl md:text-6xl mb-4">Mapas [Página em Construção]</h1>
            <p className="text-sand text-lg italic">"MAPAS QUE JÁ FIZERAM PARTE DA NOSSA HISTÓRIA."</p>
            <div className="w-24 h-1 bg-burnt-red mt-6"></div>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {mapas.map((mapa, i) => (
              <MapaCard key={i} nome={mapa.nome} />
            ))}
          </div>

          <div className="mt-20 p-8 border border-border bg-card/50 text-center">
            <h3 className="text-2xl mb-4 italic">Biblioteca em Construção</h3>
            <p className="text-muted-foreground max-w-2xl mx-auto text-sm leading-relaxed">
              Esta área será uma biblioteca histórica dos mapas que fazem parte da nossa trajetória no Day of Defeat.
              Estamos preparando a estrutura para receber informações detalhadas, fotografias e contextos históricos.
            </p>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
