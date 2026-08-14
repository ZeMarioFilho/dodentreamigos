import { createFileRoute } from "@tanstack/react-router";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";

export const Route = createFileRoute("/historia/")({
  component: Historia,
  head: () => ({
    title: "Nossa História | DEA — DOD Entre Amigos",
    meta: [
      { name: "description", content: "A jornada do grupo DEA desde 2005 até os dias de hoje." },
    ],
  }),
});

function TimelineItem({ year, title, description, side = "left" }: { year: string, title: string, description: string, side?: "left" | "right" }) {
  return (
    <div className={`mb-16 flex justify-between items-center w-full ${side === "right" ? "flex-row-reverse" : ""}`}>
      <div className="hidden md:block w-5/12"></div>
      <div className="z-20 flex items-center order-1 bg-burnt-red shadow-xl w-10 h-10 rounded-full border-4 border-coal">
        <h1 className="mx-auto font-semibold text-lg text-off-white"></h1>
      </div>
      <div className={`order-1 bg-card border border-border rounded-sm w-full md:w-5/12 px-6 py-6 hover:border-military-green transition-colors group`}>
        <span className="mb-3 font-mono text-burnt-red text-sm tracking-widest block">{year}</span>
        <h3 className="mb-3 text-2xl text-off-white group-hover:text-sand transition-colors">{title}</h3>
        <p className="text-sm leading-relaxed text-muted-foreground">{description}</p>
      </div>
    </div>
  );
}

function Historia() {
  const events = [
    {
      year: "2005 – 2007",
      title: "O Começo",
      description: "Colegas de trabalho em uma empresa de plano de saúde descobrem o Day of Defeat e começam a jogar durante o horário de almoço, após sessões intensas de Need for Speed.",
      side: "left" as const
    },
    {
      year: "2008 – 2019",
      title: "Cada um seguiu seu caminho",
      description: "Os integrantes deixam de trabalhar juntos e seguem diferentes caminhos profissionais e pessoais, mudando de cidades e até de países.",
      side: "right" as const
    },
    {
      year: "2020",
      title: "O Reencontro",
      description: "Durante a pandemia, antigos colegas retomam o contato. A nostalgia fala mais alto e surge a ideia de voltar a jogar Day of Defeat online.",
      side: "left" as const
    },
    {
      year: "2020 – HOJE",
      title: "A História Continua",
      description: "O grupo passa a jogar regularmente em um servidor privado, mantendo a amizade viva no campo de batalha virtual, mapa após mapa.",
      side: "right" as const
    },
    {
      year: "HOJE",
      title: "Amigos espalhados pelo mundo",
      description: "Integrantes vivem no Brasil, Canadá, Estados Unidos e Irlanda. O jogo é o elemento que nos mantém reunidos, não importa a distância.",
      side: "left" as const
    }
  ];

  return (
    <div className="min-h-screen bg-coal flex flex-col">
      <Navbar />
      
      <main className="flex-grow pt-32 pb-24 px-4">
        <div className="max-w-4xl mx-auto text-center mb-20">
          <h1 className="text-5xl md:text-6xl mb-6">Nossa História</h1>
          <p className="text-xl text-sand italic">"Uma amizade que atravessou fronteiras."</p>
          <div className="w-24 h-1 bg-burnt-red mx-auto mt-8"></div>
        </div>

        <div className="container mx-auto w-full h-full relative">
          {/* Vertical line */}
          <div className="absolute left-1/2 transform -translate-x-1/2 w-0.5 h-full bg-border hidden md:block"></div>
          
          <div className="relative">
            {events.map((event, index) => (
              <TimelineItem 
                key={index}
                year={event.year}
                title={event.title}
                description={event.description}
                side={event.side}
              />
            ))}
          </div>
        </div>

        <div className="max-w-2xl mx-auto text-center mt-20 p-8 border border-burnt-red/30 bg-burnt-red/5">
          <p className="text-2xl font-display text-off-white italic mb-4">
            "Não é apenas sobre o jogo. É sobre continuar juntos."
          </p>
          <p className="text-muted-foreground text-sm uppercase tracking-widest">
            — DEA Clan
          </p>
        </div>
      </main>

      <Footer />
    </div>
  );
}
