import { createFileRoute } from "@tanstack/react-router";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { ArrowRight, Globe, Shield, History } from "lucide-react";
import logoAsset from "@/assets/Logo_Principal.png.asset.json";
import heroBgAsset from "@/assets/hero_background.png.asset.json";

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
  return (
    <div className="min-h-screen bg-coal flex flex-col">
      <Navbar />
      
      <main className="flex-grow pt-16">
        {/* HERO CINEMATOGRÁFICO */}
        <section className="relative h-[70vh] min-h-[620px] max-h-[760px] flex items-center justify-center overflow-hidden border-b border-border">
          {/* Background Image */}
          <div 
            className="absolute inset-0 z-0 bg-cover bg-center bg-no-repeat"
            style={{ 
              backgroundImage: `url(${heroBgAsset.url})` 
            }}
          />
          
          {/* Sutil Overlay para legibilidade */}
          <div className="absolute inset-0 bg-black/20 z-[1]" />

          {/* Identificação Superior Direita */}
          <div className="absolute top-8 right-8 z-10 hidden md:block">
            <span className="text-[10px] font-mono text-off-white/60 uppercase tracking-[0.2em] select-none">
              DESDE 2006  |  DEA — DOD ENTRE AMIGOS
            </span>
          </div>
          
          {/* Conteúdo Central */}
          <div className="relative z-10 text-center px-4 max-w-4xl animate-in fade-in slide-in-from-bottom-8 duration-1000">
            {/* Logo Oficial */}
            <div className="mb-8 flex flex-col items-center">
              <img 
                src={logoAsset.url} 
                alt="DEA" 
                className="w-32 md:w-40 h-auto mb-4 drop-shadow-[0_0_15px_rgba(0,0,0,0.5)]"
              />
              <span className="text-xl md:text-2xl tracking-[0.4em] font-sans font-bold text-off-white drop-shadow-lg opacity-90">
                DOD ENTRE AMIGOS
              </span>
            </div>
            
            <h1 className="text-4xl md:text-6xl font-display text-off-white tracking-wide mb-6 drop-shadow-lg">
              "Uma amizade que atravessou fronteiras."
            </h1>
            
            <p className="text-lg md:text-xl text-sand/90 max-w-xl mx-auto mb-10 font-medium drop-shadow-md">
              Um jogo que começou no intervalo do almoço e continua reunindo amigos, mapa após mapa.
            </p>
            
            <div className="flex flex-wrap justify-center gap-4">
              <button className="bg-olive-drab hover:bg-military-green text-off-white px-8 py-3 rounded-sm font-display text-xl tracking-wide transition-colors border border-military-green flex items-center gap-2 shadow-lg">
                EXPLORAR NOSSA HISTÓRIA <ArrowRight className="w-5 h-5" />
              </button>
              <button className="bg-transparent hover:bg-white/5 text-off-white px-8 py-3 rounded-sm font-display text-xl tracking-wide transition-colors border border-white/30 backdrop-blur-sm">
                VER ESTATÍSTICAS
              </button>
            </div>
            
            <div className="mt-12 pt-6 border-t border-off-white/10 max-w-2xl mx-auto">
              <span className="text-[10px] md:text-xs font-mono text-off-white/40 uppercase tracking-[0.2em] leading-relaxed block">
                BRASIL: RECIFE / OLINDA / PAULISTA / JOÃO PESSOA | CANADÁ: MONTREAL / TORONTO | EUA: ORLANDO / BUFFALO | IRLANDA: CORK
              </span>
            </div>
          </div>
        </section>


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
