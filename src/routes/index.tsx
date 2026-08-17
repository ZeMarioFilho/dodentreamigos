import { createFileRoute } from "@tanstack/react-router";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { ArrowRight, Globe, Shield, History } from "lucide-react";
import { useState } from "react";
import heroBannerAsset from "@/assets/dea-banner-home.png.asset.json";

export const Route = createFileRoute("/")({
  component: Index,
  head: () => ({
    title: "DEA — DOD Entre Amigos",
    meta: [
      { name: "description", content: "Uma amizade que atravessou fronteiras. Comunidade privada de Day of Defeat." },
      { property: "og:title", content: "DEA — DOD Entre Amigos" },
      { property: "og:description", content: "Uma amizade que atravessou fronteiras. Comunidade privada de Day of Defeat." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
});

function Index() {
  const [heroVersion, setHeroVersion] = useState<'A' | 'B'>('A');

  return (
    <div className="min-h-screen bg-coal flex flex-col">
      <Navbar />
      
      <main className="flex-grow pt-16">
        {/* Comparison Toggle */}
        <div className="fixed bottom-4 right-4 z-[60] flex gap-2 bg-coal/80 p-2 rounded-sm border border-border backdrop-blur-md">
          <button 
            onClick={() => setHeroVersion('A')}
            className={`px-3 py-1 text-[10px] font-mono uppercase tracking-widest transition-colors ${heroVersion === 'A' ? 'bg-burnt-red text-off-white' : 'text-muted-foreground hover:text-off-white'}`}
          >
            Alt A: Background
          </button>
          <button 
            onClick={() => setHeroVersion('B')}
            className={`px-3 py-1 text-[10px] font-mono uppercase tracking-widest transition-colors ${heroVersion === 'B' ? 'bg-burnt-red text-off-white' : 'text-muted-foreground hover:text-off-white'}`}
          >
            Alt B: Banner
          </button>
        </div>

        {heroVersion === 'A' ? (
          /* ALTERNATIVA A — BACKGROUND HERO */
          <section className="relative h-[90vh] flex items-center justify-center overflow-hidden border-b border-border military-grid scanline">
            <div 
              className="absolute inset-0 z-0 bg-cover bg-center grayscale contrast-125"
              style={{ 
                backgroundImage: `linear-gradient(to right, rgba(28, 29, 26, 0.9) 0%, rgba(28, 29, 26, 0.4) 30%, rgba(28, 29, 26, 0.4) 70%, rgba(28, 29, 26, 0.9) 100%), url('https://images.unsplash.com/photo-1505673539012-ee75069396a3?auto=format&fit=crop&q=80')` 
              }}
            />
            <div className="absolute inset-0 bg-gradient-to-b from-coal/80 via-transparent to-coal z-0" />
            
            <div className="relative z-10 text-center px-4 max-w-4xl animate-in fade-in slide-in-from-bottom-8 duration-1000">
              <div className="inline-block px-3 py-1 bg-burnt-red/20 border border-burnt-red/30 rounded-sm text-burnt-red text-xs font-mono tracking-widest mb-6 uppercase">
                Desde 2006 | DEA — DOD ENTRE AMIGOS
              </div>
              
              <h1 className="text-7xl md:text-9xl font-display text-off-white tracking-tighter mb-4 flex flex-col items-center">
                <span>DEA</span>
                <span className="text-xl md:text-2xl tracking-[0.3em] font-sans font-bold opacity-60 mt-2">DOD Entre Amigos</span>
              </h1>
              
              <p className="text-2xl md:text-3xl text-sand font-medium mb-8 italic">
                "Uma amizade que atravessou fronteiras."
              </p>
              
              <p className="text-lg text-muted-foreground max-w-2xl mx-auto mb-12">
                Um jogo que começou no intervalo do almoço e continua reunindo amigos, mapa após mapa.
              </p>
              
              <div className="flex flex-wrap justify-center gap-4">
                <button className="bg-olive-drab hover:bg-military-green text-off-white px-8 py-3 rounded-sm font-display text-xl tracking-wide transition-colors border border-military-green flex items-center gap-2">
                  EXPLORAR NOSSA HISTÓRIA <ArrowRight className="w-5 h-5" />
                </button>
                <button className="bg-transparent hover:bg-military-green/10 text-sand px-8 py-3 rounded-sm font-display text-xl tracking-wide transition-colors border border-sand/30">
                  VER ESTATÍSTICAS
                </button>
              </div>
            </div>
          </section>
        ) : (
          /* ALTERNATIVA B — BANNER OFICIAL */
          <section className="bg-coal py-20 px-4 border-b border-border">
            <div className="max-w-6xl mx-auto">
              {/* Discrete indicator */}
              <div className="text-right mb-4">
                <span className="text-[10px] font-mono text-muted-foreground uppercase tracking-widest opacity-50">
                  DESDE 2006 | DEA — DOD ENTRE AMIGOS
                </span>
              </div>

              {/* Official Banner Image */}
              <div className="relative w-full aspect-[21/9] mb-16 shadow-2xl border border-border rounded-sm overflow-hidden">
                <img 
                  src={heroBannerAsset.url} 
                  alt="DEA Official Banner" 
                  className="w-full h-full object-contain bg-black/20"
                />
              </div>

              {/* Presentation Text Below */}
              <div className="text-center max-w-4xl mx-auto">
                <h2 className="text-4xl md:text-6xl font-display text-off-white tracking-wider mb-6">
                  UMA AMIZADE QUE ATRAVESSOU FRONTEIRAS.
                </h2>
                
                <p className="text-xl text-sand font-medium mb-12 italic">
                  "Um jogo que começou no intervalo do almoço e continua reunindo amigos, mapa após mapa."
                </p>
                
                <div className="flex flex-wrap justify-center gap-6">
                  <button className="bg-olive-drab hover:bg-military-green text-off-white px-10 py-4 rounded-sm font-display text-2xl tracking-wide transition-colors border border-military-green flex items-center gap-2">
                    EXPLORAR NOSSA HISTÓRIA <ArrowRight className="w-6 h-6" />
                  </button>
                  <button className="bg-transparent hover:bg-military-green/10 text-sand px-10 py-4 rounded-sm font-display text-2xl tracking-wide transition-colors border border-sand/30">
                    VER ESTATÍSTICAS
                  </button>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* Core Values Section */}
        <section className="py-24 px-4 bg-coal">
          <div className="max-w-7xl mx-auto grid md:grid-cols-3 gap-12">
            <div className="p-8 border border-border bg-card hover:border-military-green transition-colors group">
              <History className="w-10 h-10 text-burnt-red mb-6 group-hover:scale-110 transition-transform" />
              <h3 className="text-2xl mb-4">Nossa História</h3>
              <p className="text-muted-foreground leading-relaxed">
                Do Need for Speed ao Day of Defeat. Uma jornada que começou nos anos 2000 em uma empresa de saúde e persiste até hoje.
              </p>
            </div>
            
            <div className="p-8 border border-border bg-card hover:border-military-green transition-colors group">
              <Globe className="w-10 h-10 text-burnt-red mb-6 group-hover:scale-110 transition-transform" />
              <h3 className="text-2xl mb-4">Amigos Espalhados pelo Mundo</h3>
              <p className="text-muted-foreground leading-relaxed">
                Estamos em lugares diferentes. Continuamos juntos. A distância física não é páreo para a amizade que continuamos cultivando juntos.
              </p>
            </div>
            
            <div className="p-8 border border-border bg-card hover:border-military-green transition-colors group">
              <Shield className="w-10 h-10 text-burnt-red mb-6 group-hover:scale-110 transition-transform" />
              <h3 className="text-2xl mb-4">O Que Nos Une</h3>
              <p className="text-muted-foreground leading-relaxed">
                O Day of Defeat é o nosso ponto de encontro. Mas o que mantém essa história viva é a amizade. Somos amigos, antigos colegas, familiares e convidados.
              </p>
            </div>
          </div>
        </section>

        {/* Call to action section */}
        <section className="py-24 px-4 bg-military-green/5 border-y border-border relative overflow-hidden">
          <div className="max-w-4xl mx-auto text-center relative z-10">
            <h2 className="text-4xl md:text-5xl mb-6 font-display">Amigos no jogo. Amigos na vida.</h2>
            <p className="text-xl text-sand mb-10 italic">
              "Não é apenas sobre o jogo. É sobre continuar juntos."
            </p>
            <div className="w-24 h-1 bg-burnt-red mx-auto mb-10" />
            <p className="text-muted-foreground">
              O DEA não é um grupo aberto ao público geral. Somos uma comunidade de amigos onde o respeito e a amizade vêm antes de qualquer resultado.
            </p>
          </div>
          {/* Faded background text */}
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-[15rem] font-display text-off-white/[0.02] whitespace-nowrap pointer-events-none select-none">
            DEA — DOD ENTRE AMIGOS
          </div>
        </section>

        {/* Bottom decorative coordinates */}
        <div className="py-8 px-4 text-center border-t border-border/50">
          <div className="text-[10px] font-mono text-muted-foreground/30 uppercase tracking-widest">
            BRASIL: RECIFE / OLINDA / PAULISTA / JOÃO PESSOA | 
            CANADÁ: MONTREAL / TORONTO | EUA: ORLANDO / BUFFALO | IRLANDA: CORK
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
