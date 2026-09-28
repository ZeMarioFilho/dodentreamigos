import { useQuery } from "@tanstack/react-query";
import { fetchMapMatches, type MapMatch, type MatchPlayer } from "@/lib/dea/mapmatches";
import { PlayerIdentity } from "./PlayerIdentity";

export function outcomeLabel(m: MapMatch): string {
  const o = m.outcome;
  if (o.kind === "win") return `${o.bonus ? "🏆 Vitória Bônus" : o.team === "allies" ? "★ Vitória" : "✠ Vitória"} — ${o.team === "allies" ? "Aliados" : "Alemães"}`;
  if (o.kind === "timeout") return "⏱ Tempo esgotado";
  if (o.kind === "draw") return "Empate registrado";
  return "Resultado não registrado";
}

function TeamCol({ title, players, win }: { title: string; players: MatchPlayer[]; win: boolean }) {
  return (
    <div className="min-w-0">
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
  const tone =
    o.kind === "win" && o.bonus
      ? "border-heat-gold/60 text-heat-gold"
      : o.kind === "win" && o.team === "allies"
        ? "border-heat-good/50 text-heat-good"
        : o.kind === "win"
          ? "border-heat-bad/50 text-heat-bad"
          : "border-border text-muted-foreground";
  const [border, text] = tone.split(" ");
  return (
    <article data-testid="match-card" className={`rounded-sm border ${border} bg-stats-panel/60 p-3 min-w-0`}>
      <header className="flex items-center justify-between font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
        <span className="text-off-white">Partida {m.number}</span>
        {m.time && <span>🕘 {m.time}</span>}
      </header>
      <p className={`mt-2 mb-3 font-mono text-xs font-bold uppercase tracking-wider ${text}`}>{outcomeLabel(m)}</p>
      <div className="grid grid-cols-1 min-[380px]:grid-cols-2 gap-3">
        <TeamCol title="★ Aliados" players={m.allies} win={o.kind === "win" && o.team === "allies"} />
        <TeamCol title="✠ Alemães" players={m.axis} win={o.kind === "win" && o.team === "axis"} />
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
