import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { Users, CalendarDays, Swords, Map as MapIcon, Crosshair, Crown, Flag, Trophy, ArrowRight, Medal } from "lucide-react";
import heroAsset from "@/assets/hero_background.png.asset.json";
import logoAsset from "@/assets/Logo_Principal.png.asset.json";
import { fetchOverview, type OverviewPlayer } from "@/lib/dea/overview.queries";
import { pickLeaders, topBy } from "@/lib/dea/overview";
import { fetchPeriodData, fetchPeriodRefs } from "@/lib/dea/period.queries";
import type { DayPlayerRow } from "@/lib/dea/day.queries";
import { PlayerIdentity } from "@/components/stats/PlayerIdentity";
import type { PlayerIdentityView } from "@/lib/admin/cadastros";

const TITLE = "Visão Geral | DEA — DOD Entre Amigos";
const DESC = "A história do DEA contada pelas estatísticas: noites, partidas, mapas, ranking do ano e jogadores em destaque.";

export const Route = createFileRoute("/estatisticas/")({
  component: Overview,
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESC },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESC },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
});

const nf = new Intl.NumberFormat("pt-BR");
const MONTHS = ["JAN", "FEV", "MAR", "ABR", "MAI", "JUN", "JUL", "AGO", "SET", "OUT", "NOV", "DEZ"];
const fmtDate = (iso: string) => {
  const [y, m, d] = iso.split("-");
  return `${d} ${MONTHS[Number(m) - 1]} ${y}`;
};
const EMPTY = "Ainda não há dados suficientes para esta estatística.";

function Panel({ title, icon: Icon, action, children, className = "" }: { title: string; icon: any; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`min-w-0 border border-border bg-stats-panel rounded-sm p-4 sm:p-5 ${className}`}>
      <header className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 mb-4">
        <h2 className="flex min-w-0 items-center gap-2 text-2xl sm:text-3xl text-off-white">
          <Icon className="w-6 h-6 shrink-0 text-sand" />
          <span className="truncate">{title}</span>
        </h2>
        {action}
      </header>
      {children}
    </section>
  );
}

function Empty() {
  return <p className="text-sm font-mono text-muted-foreground py-6 text-center">{EMPTY}</p>;
}

function Overview() {
  const { data, isLoading, error } = useQuery({ queryKey: ["overview"], queryFn: fetchOverview });

  return (
    <div className="min-w-0 space-y-6">
      <Hero />
      {error ? (
        <p className="text-burnt-red font-mono text-sm">Não foi possível carregar as estatísticas.</p>
      ) : isLoading || !data ? (
        <p className="text-muted-foreground font-mono text-sm py-10 text-center">Carregando estatísticas…</p>
      ) : (
        <>
          <Numbers totals={data.totals} />
          <LastNight data={data.lastNight} />
          <div className="grid gap-6 xl:grid-cols-2">
            <YearRanking />
            <Featured players={data.historic} />
          </div>
          <TopMaps maps={data.maps} />
        </>
      )}
    </div>
  );
}

function Hero() {
  return (
    <section className="relative overflow-hidden border border-border rounded-sm min-h-[260px] sm:min-h-[320px]">
      <img src={heroAsset.url} alt="Soldados em batalha na Segunda Guerra Mundial" className="absolute inset-0 w-full h-full object-cover" />
      <div className="absolute inset-0 bg-gradient-to-r from-background via-background/80 to-background/10" />
      <div className="relative p-6 sm:p-10 max-w-2xl">
        <img src={logoAsset.url} alt="DEA" className="h-20 sm:h-28 w-auto mb-3" />
        <p className="font-display text-3xl sm:text-5xl tracking-wider text-sand leading-none">DOD ENTRE AMIGOS</p>
        <p className="mt-4 text-sm sm:text-base text-off-white/90">Amizade, estratégia e muita ação em Day of Defeat.</p>
        <p className="text-sm sm:text-base text-off-white/90">Uma história construída mapa a mapa, noite após noite.</p>
      </div>
    </section>
  );
}

function Numbers({ totals }: { totals: { players: number; nights: number; rounds: number; maps: number; kills: number } }) {
  const items = [
    { label: "Jogadores", value: totals.players, icon: Users },
    { label: "Noites", value: totals.nights, icon: CalendarDays },
    { label: "Partidas", value: totals.rounds, icon: Swords },
    { label: "Mapas", value: totals.maps, icon: MapIcon },
    { label: "Matou", value: totals.kills, icon: Crosshair },
  ];
  return (
    <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 border border-border bg-stats-panel rounded-sm divide-border">
      {items.map(({ label, value, icon: Icon }) => (
        <div key={label} className="flex items-center gap-3 p-4 sm:p-5 border-border border-b lg:border-b-0 lg:border-r last:border-r-0 min-w-0">
          <Icon className="w-8 h-8 shrink-0 text-sand/80" />
          <div className="min-w-0">
            <p className="font-display text-3xl sm:text-4xl text-off-white leading-none truncate">{nf.format(value)}</p>
            <p className="text-xs font-mono uppercase tracking-widest text-sand">{label}</p>
          </div>
        </div>
      ))}
    </section>
  );
}

function LeaderCard({ title, icon: Icon, rows, metric, unit }: { title: string; icon: any; rows: DayPlayerRow[]; metric: (r: DayPlayerRow) => number; unit: string }) {
  const leader = pickLeaders(rows, metric);
  return (
    <div className="border border-border rounded-sm p-4 bg-background/40 min-w-0">
      <p className="flex items-center gap-2 text-xs font-mono uppercase tracking-widest text-sand mb-3">
        <Icon className="w-4 h-4 shrink-0" /> {title}
      </p>
      {!leader ? (
        <p className="text-xs font-mono text-muted-foreground">Sem registro nesta noite.</p>
      ) : leader.tie ? (
        <div className="space-y-2">
          <p className="text-sm text-off-white">Empate · <span className="text-heat-gold">{nf.format(leader.value)} {unit}</span></p>
          {leader.items.slice(0, 3).map((p) => <PlayerIdentity key={p.player_id} identity={p.identity} />)}
          {leader.items.length > 3 && <p className="text-xs font-mono text-muted-foreground">+{leader.items.length - 3} jogadores</p>}
        </div>
      ) : (
        <div className="space-y-1">
          <PlayerIdentity identity={leader.items[0].identity} size="md" highlight />
          <p className="text-lg text-heat-gold">{nf.format(leader.value)} <span className="text-sm text-muted-foreground">{unit}</span></p>
        </div>
      )}
    </div>
  );
}

function LastNight({ data }: { data: import("@/lib/dea/day.queries").DayData | null }) {
  return (
    <Panel
      title="Última Noite"
      icon={CalendarDays}
      action={
        data && (
          <Link to="/estatisticas/dia" search={{ session: data.session.id, data: "" }} className="shrink-0 border border-sand/50 text-sand hover:bg-sand/10 px-3 py-2 rounded-sm text-[11px] font-mono uppercase tracking-widest inline-flex items-center gap-1">
            <span className="hidden sm:inline">Ver estatísticas da noite</span><span className="sm:hidden">Ver noite</span> <ArrowRight className="w-3 h-3" />
          </Link>
        )
      }
    >
      {!data ? (
        <Empty />
      ) : (
        <>
          <p className="text-sm font-mono text-muted-foreground mb-4">
            <span className="text-off-white">{fmtDate(data.session.game_date)}</span> · {nf.format(data.totals.maps)} mapas · {nf.format(data.totals.rounds)} partidas · {nf.format(data.players.length)} jogadores
          </p>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <LeaderCard title="Campeão da Noite" icon={Crown} rows={data.players.filter((p) => p.ranking_position === 1)} metric={(p) => p.ranking_points ?? 0} unit="pontos" />
            <LeaderCard title="Quem mais matou" icon={Crosshair} rows={data.players} metric={(p) => p.kills} unit="matou" />
            <LeaderCard title="Mestre das Bandeiras" icon={Flag} rows={data.players} metric={(p) => p.captures} unit="bandeiras" />
            <LeaderCard title="Mais Conquistas" icon={Trophy} rows={data.players} metric={(p) => p.conquests} unit="conquistas" />
          </div>
        </>
      )}
    </Panel>
  );
}

function Pos({ n }: { n: number }) {
  const color = n === 1 ? "bg-heat-gold text-background" : n === 2 ? "bg-muted-foreground text-background" : n === 3 ? "bg-burnt-red text-off-white" : "text-muted-foreground";
  return <span className={`inline-grid place-items-center w-6 h-6 rounded-full text-xs font-mono shrink-0 ${color}`}>{n}</span>;
}

function YearRanking() {
  const refs = useQuery({ queryKey: ["period-refs", "year"], queryFn: () => fetchPeriodRefs("year") });
  const [picked, setPicked] = useState("");
  const year = picked || refs.data?.[0]?.key || "";
  const ranking = useQuery({ queryKey: ["period-data", "year", year], queryFn: () => fetchPeriodData("year", year), enabled: !!year });
  const top = (ranking.data?.players ?? []).slice(0, 5);

  return (
    <Panel
      title="Ranking do Ano"
      icon={Trophy}
      action={
        <div className="flex items-center gap-3 shrink-0">
          {!!refs.data?.length && (
            <select aria-label="Ano" value={year} onChange={(e) => setPicked(e.target.value)} className="bg-background border border-border rounded-sm px-2 py-1 text-sm font-mono text-off-white">
              {refs.data.map((r) => <option key={r.key} value={r.key}>{r.key}</option>)}
            </select>
          )}
          {year && (
            <Link to="/estatisticas/ano" search={{ ano: Number(year) }} className="text-xs font-mono uppercase tracking-widest text-sand hover:underline inline-flex items-center gap-1">
              Ver completo <ArrowRight className="w-3 h-3" />
            </Link>
          )}
        </div>
      }
    >
      {refs.isLoading || ranking.isLoading ? (
        <p className="text-sm font-mono text-muted-foreground py-6 text-center">Carregando…</p>
      ) : !top.length ? (
        <Empty />
      ) : (
        <table className="w-full text-sm table-fixed">
          <thead>
            <tr className="text-[10px] font-mono uppercase tracking-widest text-muted-foreground border-b border-border">
              <th className="w-8 py-2 text-left">#</th>
              <th className="py-2 text-left">Jogador</th>
              <th className="w-16 py-2 text-right">Pontos</th>
              <th className="w-16 py-2 text-right">Vitórias</th>
              <th className="w-12 py-2 text-right">K/D</th>
            </tr>
          </thead>
          <tbody>
            {top.map((p, i) => (
              <tr key={p.player_id} className="border-b border-border/50 last:border-0">
                <td className="py-2"><Pos n={i + 1} /></td>
                <td className="py-2 min-w-0"><PlayerIdentity identity={p.identity} /></td>
                <td className="py-2 text-right text-heat-gold font-mono">{nf.format(p.ranking_points)}</td>
                <td className="py-2 text-right text-heat-good font-mono">{nf.format(p.victory)}</td>
                <td className="py-2 text-right text-off-white font-mono">{p.kd.toFixed(2).replace(".", ",")}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </Panel>
  );
}

const TABS: { key: "victory" | "kills" | "captures" | "conquests"; label: string }[] = [
  { key: "victory", label: "Mais Vitórias" },
  { key: "kills", label: "Mais Matou" },
  { key: "captures", label: "Mais Bandeiras" },
  { key: "conquests", label: "Mais Conquistas" },
];

/** Preparado para o futuro DEA-012 (Perfil do Jogador): trocar o wrapper por Link. */
function PlayerSlot({ identity }: { identity: PlayerIdentityView }) {
  return <PlayerIdentity identity={identity} />;
}

function Featured({ players }: { players: OverviewPlayer[] }) {
  const [tab, setTab] = useState<(typeof TABS)[number]["key"]>("victory");
  const top = topBy(players, (p) => p[tab], (p) => p.identity.name);
  const max = top[0]?.value ?? 1;
  return (
    <Panel
      title="Jogadores em Destaque"
      icon={Users}
      action={<Link to="/estatisticas/jogadores" className="shrink-0 text-xs font-mono uppercase tracking-widest text-sand hover:underline inline-flex items-center gap-1">Ver mais <ArrowRight className="w-3 h-3" /></Link>}
    >
      <div role="tablist" className="grid grid-cols-2 sm:grid-cols-4 gap-1 mb-4">
        {TABS.map((t) => (
          <button key={t.key} role="tab" aria-selected={tab === t.key} onClick={() => setTab(t.key)} className={`px-2 py-1.5 text-xs border rounded-sm transition-colors ${tab === t.key ? "bg-burnt-red border-burnt-red text-off-white" : "border-border text-muted-foreground hover:text-off-white"}`}>
            {t.label}
          </button>
        ))}
      </div>
      {!top.length ? (
        <Empty />
      ) : (
        <ul className="space-y-2">
          {top.map(({ row, value, position }) => (
            <li key={row.player_id} className="grid grid-cols-[1.5rem_minmax(0,9rem)_minmax(0,1fr)_3.5rem] items-center gap-3">
              <Pos n={position} />
              <PlayerSlot identity={row.identity} />
              <div className="h-3 bg-background/60 rounded-sm overflow-hidden">
                <div className={`h-full ${position === 1 ? "bg-heat-gold" : position === 3 ? "bg-burnt-red/80" : "bg-muted-foreground/60"}`} style={{ width: `${Math.max(4, (value / max) * 100)}%` }} />
              </div>
              <span className="text-right font-mono text-off-white">{nf.format(value)}</span>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

function MapImage({ url, name }: { url: string | null; name: string }) {
  const [broken, setBroken] = useState(false);
  if (!url || broken)
    return (
      <div className="aspect-[16/9] bg-military-green/20 grid place-items-center">
        <MapIcon className="w-10 h-10 text-military-green/60" />
      </div>
    );
  return <img src={url} alt={name} loading="lazy" onError={() => setBroken(true)} className="aspect-[16/9] w-full object-cover" />;
}

function TopMaps({ maps }: { maps: import("@/lib/dea/maps.queries").PublicMap[] }) {
  const top = maps.slice(0, 5);
  return (
    <Panel
      title="Mapas Mais Jogados"
      icon={MapIcon}
      action={<Link to="/estatisticas/mapas" className="shrink-0 text-xs font-mono uppercase tracking-widest text-sand hover:underline inline-flex items-center gap-1">Ver todos <ArrowRight className="w-3 h-3" /></Link>}
    >
      {!top.length ? (
        <Empty />
      ) : (
        <div className="grid gap-3 grid-cols-2 md:grid-cols-3 lg:grid-cols-5">
          {top.map((m, i) => (
            /* Preparado para o futuro DEA-013 (Perfil Geral do Mapa). */
            <article key={m.id} className="relative border border-border rounded-sm overflow-hidden bg-background/40 min-w-0">
              <span className="absolute top-2 left-2 z-10 bg-background/85 border border-border px-2 py-0.5 font-display text-lg text-off-white">{i + 1}</span>
              <MapImage url={m.identity.imageUrl} name={m.identity.name} />
              <div className="p-3 min-w-0">
                <p className="font-display text-xl text-off-white truncate uppercase">{m.identity.name}</p>
                {m.identity.secondary && <p className="text-[10px] font-mono text-muted-foreground truncate">{m.identity.secondary}</p>}
                <p className="text-sm text-heat-gold">{nf.format(m.rounds)} partidas</p>
              </div>
            </article>
          ))}
        </div>
      )}
    </Panel>
  );
}

export { Medal };
