import { createFileRoute } from "@tanstack/react-router";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { Medal, Star, Flame, History, Award } from "lucide-react";

export const Route = createFileRoute("/hall-da-historia/")({
  component: HallDaHistoria,
  head: () => ({
    meta: [
      { title: "Hall da História | DEA — DOD Entre Amigos" },
      { name: "description", content: "Recordes e momentos memoráveis da comunidade DEA." },
      { property: "og:title", content: "Hall da História | DEA — DOD Entre Amigos" },
      { property: "og:description", content: "Recordes e momentos memoráveis da comunidade DEA." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
});

function RecordCard({
  title,
  category,
  description,
  icon: Icon,
  variant = "default",
}: {
  title: string;
  category: string;
  description: string;
  icon: any;
  variant?: "default" | "gold";
}) {
  return (
    <div
      className={`bg-card border p-8 rounded-sm hover:translate-y-[-4px] transition-all duration-300 relative group ${variant === "gold" ? "border-sand/50 bg-sand/5" : "border-border"}`}
    >
      <div
        className={`w-12 h-12 flex items-center justify-center rounded-sm mb-6 border ${variant === "gold" ? "bg-sand text-coal border-sand" : "bg-military-green/20 text-military-green border-military-green/30"}`}
      >
        <Icon className="w-6 h-6" />
      </div>
      <span className="text-[10px] font-mono text-burnt-red uppercase tracking-widest block mb-2">{category}</span>
      <h3 className="text-2xl mb-4 group-hover:text-sand transition-colors">{title}</h3>
      <p className="text-sm text-muted-foreground leading-relaxed">{description}</p>

      {/* Decorative corner element */}
      <div
        className={`absolute top-0 right-0 w-8 h-8 border-t-2 border-r-2 opacity-20 ${variant === "gold" ? "border-sand" : "border-military-green"}`}
      ></div>
    </div>
  );
}

function HallDaHistoria() {
  return (
    <div className="min-h-screen bg-coal flex flex-col">
      <Navbar />

      <main className="flex-grow pt-32 pb-24 px-4">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-16">
            <h1 className="text-5xl md:text-6xl mb-4">Hall da História [Página em Construção]</h1>
            <p className="text-xl text-sand italic">"Registrando lendas, mapa após mapa."</p>
            <div className="w-24 h-1 bg-burnt-red mx-auto mt-6"></div>
          </div>

          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8 mb-16">
            <RecordCard
              category="Recorde"
              title="--"
              description="Aguardando logs para registrar o primeiro recorde histórico oficial."
              icon={Flame}
              variant="gold"
            />
            <RecordCard
              category="Amizade"
              title="DESDE 2006"
              description="Homenagem aos integrantes que jogam juntos desde o início da nossa jornada no Day of Defeat."
              icon={History}
            />
            <RecordCard
              category="Habilidade"
              title="--"
              description="Aguardando registros de precisão e desempenho tático."
              icon={Star}
            />
            <RecordCard
              category="Equipe"
              title="--"
              description="Aguardando registros de cooperação e objetivos conquistados."
              icon={Award}
            />
            <RecordCard
              category="Momentos"
              title="--"
              description="Espaço reservado para as partidas inesquecíveis da nossa comunidade."
              icon={Medal}
            />
            <RecordCard
              category="Destaque"
              title="--"
              description="Reservado para feitos excepcionais registrados nos logs."
              icon={Award}
            />
          </div>

          <div className="bg-coal/50 border border-border p-12 text-center scanline relative">
            <h2 className="text-3xl mb-6">Seu nome aqui?</h2>
            <p className="text-muted-foreground max-w-2xl mx-auto mb-8">
              O Hall da História é um espaço vivo. Novos recordes são registrados a cada sessão. Continue jogando,
              continue criando memórias.
            </p>
            <div className="inline-block px-6 py-2 border border-military-green text-military-green font-mono text-xs uppercase tracking-[0.2em]">
              Arquivo Ativo // Aguardando Próximo Mapa
            </div>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
