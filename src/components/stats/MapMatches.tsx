import { useQuery } from "@tanstack/react-query";
import { fetchMapMatches, type MapMatch, type MatchPlayer } from "@/lib/dea/mapmatches";
import { Star, Trophy, Timer, Minus } from "lucide-react";
import { PlayerIdentity } from "./PlayerIdentity";
import iconAllies from "@/assets/icone-vitoria-aliados.png.asset.json";
import iconAxis from "@/assets/icone-vitoria-alemaes.png.asset.json";
import iconBonus from "@/assets/icone-vitoria-bonus.png.asset.json";
import iconDraw from "@/assets/icone-empate.png.asset.json";

function IronCross({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden>
      <path d="M9 2h6l-1 6 6-1v6l-6-1 1 6H9l1-6-6 1V7l6 1z" />
    </svg>
  );
}

export function outcomeLabel(m: MapMatch): string {
  const o = m.outcome;
  if (o.kind === "win") return `${o.bonus ? "Vitória Bônus" : "Vitória"} — ${o.team === "allies" ? "Aliados" : "Alemães"}`;
  if (o.kind === "timeout") return "Tempo esgotado";
  if (o.kind === "draw") return "Empate registrado";
  return "Resultado não registrado";
}

function TeamCol({ title, players, win, dim }: { title: string; players: MatchPlayer[]; win: boolean; dim: boolean }) {
  return (
    <div className={`min-w-0 ${dim ? "opacity-60" : ""}`}>
      <p className={`font-mono text-[10px] uppercase tracking-widest mb-2 ${win ? "text-sand" : "text-muted-foreground"}`}>{title}</p>
      {players.length === 0 ? (
        <p className="font-mono text-[10px] text-muted-foreground">Sem jogadores</p>
      ) : (
        <ul className="space-y-1.5">
          {players.map((p) => (
            <li key={p.player_id} className="text-xs"><PlayerIdentity identity={{ ...p.identity, secondary: null }} /></li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function MatchCard({ m }: { m: MapMatch }) {
  const o = m.outcome;
  const win = o.kind === "win";
  const bonus = win && o.bonus;
  const allies = win && o.team === "allies";
  const band = bonus
    ? "bg-background border-2 border-heat-gold text-heat-gold"
    : allies
      ? "bg-military-green border border-heat-good/60 text-off-white"
      : win
        ? "bg-burnt-red border border-heat-bad/60 text-off-white"
        : "bg-muted border border-border text-muted-foreground";
  const Icon = o.kind === "timeout" ? Timer : Minus;
  const medal = bonus ? iconBonus.url : allies ? iconAllies.url : win ? iconAxis.url : o.kind === "draw" ? iconDraw.url : null;
  return (
    <article data-testid="match-card" className="rounded-sm border border-border bg-stats-panel/60 p-3 min-w-0">
      <div className={`relative flex items-center rounded-sm px-2 py-2 ${band}`}>
        {medal ? (
          <img src={medal} alt="" aria-hidden width={32} height={32} className="h-8 w-8 shrink-0 object-contain drop-shadow" />
        ) : (
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-current/60">
            <Icon className="h-4 w-4" />
          </span>
        )}
        <span className="flex-1 text-center font-mono text-xs font-bold uppercase tracking-wider px-2">{outcomeLabel(m)}</span>
      </div>
      <p className="mt-2 mb-3 flex justify-between font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
        <span>Partida {m.number}</span>
        {m.time && <span>{m.time}</span>}
      </p>
      <div className="grid grid-cols-1 min-[380px]:grid-cols-2 gap-3">
        <TeamCol title="★ Aliados" players={m.allies} win={allies} dim={win && !allies} />
        <TeamCol title="✠ Alemães" players={m.axis} win={win && !allies} dim={allies} />
      </div>
    </article>
  );
}

export function MapMatches({ mapName, mapSessionId }: { mapName: string; mapSessionId: string }) {
  const q = useQuery({ queryKey: ["dea", "map-matches", mapSessionId], queryFn: () => fetchMapMatches(mapSessionId) });
  return (
    <section className="mt-6">
      <h4 className="text-lg uppercase leading-none">Partidas do mapa — {mapName}</h4>
      <p className="font-mono text-xs text-muted-foreground mt-1 mb-4">
        Detalhes de cada partida disputada neste mapa, com os jogadores que estavam em cada equipe e o resultado.
      </p>
      {q.isLoading && <p className="font-mono text-xs text-muted-foreground">Carregando partidas...</p>}
      {q.isError && <p className="font-mono text-xs text-muted-foreground">Não foi possível carregar as partidas.</p>}
      {q.data && q.data.length === 0 && <p className="font-mono text-xs text-muted-foreground">Nenhuma partida registrada neste mapa.</p>}
      {q.data && q.data.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 gap-3">
          {q.data.map((m) => <MatchCard key={m.round_id} m={m} />)}
        </div>
      )}
    </section>
  );
}
