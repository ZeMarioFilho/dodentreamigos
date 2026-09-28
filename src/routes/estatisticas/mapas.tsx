import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Map, Trophy, Info } from "lucide-react";
import { fetchPublicMaps, type PublicMap } from "@/lib/dea/maps.queries";

export const Route = createFileRoute("/estatisticas/mapas")({
  component: Mapas,
  head: () => ({
    meta: [
      { title: "Mapas | DEA — DOD Entre Amigos" },
      { name: "description", content: "Estatísticas dos mapas jogados no servidor DEA." },
      { property: "og:title", content: "Mapas | DEA — DOD Entre Amigos" },
      { property: "og:description", content: "Estatísticas dos mapas jogados no servidor DEA." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
});

function MapCard({ m }: { m: PublicMap }) {
  const played = m.sessions > 0;
  return (
    <div className="bg-card border border-border rounded-sm overflow-hidden hover:border-sand transition-all group">
      <div className="h-32 bg-military-green/10 flex items-center justify-center relative overflow-hidden military-grid">
        {m.identity.imageUrl ? (
          <img
            src={m.identity.imageUrl}
            alt={m.identity.name}
            loading="lazy"
            className="w-full h-full object-cover opacity-85 group-hover:opacity-100 transition-opacity"
          />
        ) : (
          <Map className="w-12 h-12 text-military-green opacity-20 group-hover:scale-110 transition-transform duration-500" />
        )}
      </div>
      <div className="p-4">
        <h3 className="text-lg text-off-white truncate group-hover:text-sand transition-colors">{m.identity.name}</h3>
        <p className="font-mono text-[10px] text-muted-foreground truncate mb-4">
          {m.identity.secondary ? `Código: ${m.identity.secondary}` : "\u00a0"}
        </p>
        <div className="grid grid-cols-2 gap-2 text-[10px] font-mono uppercase text-muted-foreground">
          <div className="flex justify-between border-b border-border/50 pb-1">
            <span>Partidas:</span>
            <span className="text-sand">{played ? m.rounds : "--"}</span>
          </div>
          <div className="flex justify-between border-b border-border/50 pb-1">
            <span>Noites:</span>
            <span className="text-sand">{played ? m.sessions : "--"}</span>
          </div>
          <div className="flex justify-between border-b border-border/50 pb-1">
            <span>Allies:</span>
            <span className="text-military-green">{played ? m.allies_wins : "--"}</span>
          </div>
          <div className="flex justify-between border-b border-border/50 pb-1">
            <span>Axis:</span>
            <span className="text-burnt-red">{played ? m.axis_wins : "--"}</span>
          </div>
        </div>
      </div>
    </div>
  );
}

function Mapas() {
  const { data, isLoading, error } = useQuery({ queryKey: ["public-maps"], queryFn: fetchPublicMaps });
  const maps = data ?? [];

  return (
    <div className="min-w-0">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
        <div>
          <div className="flex items-center gap-2 mb-2">
            <Map className="w-4 h-4 text-burnt-red" />
            <span className="text-xs font-mono text-burnt-red uppercase tracking-widest">Locais de Jogo</span>
          </div>
          <h1 className="text-5xl md:text-6xl">Mapas [Página em Construção]</h1>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6 mb-16">
        {isLoading && <p className="col-span-full text-sm text-muted-foreground font-mono">Carregando mapas...</p>}
        {error && <p className="col-span-full text-sm text-burnt-red font-mono">Não foi possível carregar os mapas.</p>}
        {!isLoading && !error && maps.length === 0 && (
          <p className="col-span-full text-sm text-muted-foreground font-mono">Nenhum mapa cadastrado.</p>
        )}
        {maps.map((m) => (
          <MapCard key={m.id} m={m} />
        ))}
      </div>

      <div className="bg-card border border-border p-8 rounded-sm relative">
        <div className="flex items-start gap-4">
          <div className="p-3 bg-burnt-red/10 border border-burnt-red/30 rounded-sm">
            <Info className="w-6 h-6 text-burnt-red" />
          </div>
          <div>
            <h3 className="text-2xl mb-4">Nossa história também está nos logs</h3>
            <p className="text-muted-foreground text-sm leading-relaxed max-w-3xl">
              Partidas e vitórias por equipe vêm das estatísticas consolidadas de cada noite. Mapas ainda não jogados
              aparecem com "--".
            </p>
          </div>
        </div>
        <div className="absolute -bottom-2 -right-2 p-4">
          <Trophy className="w-20 h-20 text-off-white/[0.02]" />
        </div>
      </div>
    </div>
  );
}
