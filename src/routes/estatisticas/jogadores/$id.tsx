import { useMemo, useState, type ReactNode } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowLeft,
  Award,
  CalendarDays,
  Crosshair,
  Flag,
  Flame,
  Handshake,
  Info,
  Map as MapIcon,
  Medal,
  Shield,
  Skull,
  Swords,
  Target,
  TrendingUp,
  Trophy,
  User,
} from "lucide-react";
import { Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Panel, fmtDec, fmtInt } from "@/components/stats/StatsBlocks";
import { fmtDate } from "@/components/stats/MapStats";
import { resolveMapIdentity, type PlayerIdentityView } from "@/lib/admin/cadastros";
import { fetchPublicPlayers, type PublicPlayer } from "@/lib/dea/players.queries";
import { periodKd } from "@/lib/dea/period.rules";
import { fetchWeaponCatalog, pct, weaponLabel, type WeaponInfo } from "@/lib/dea/confronto.queries";
import {
  bestPartners,
  fetchPlayerProfile,
  minSample,
  monthLabel,
  rankMaps,
  ratio,
  rivals,
  splitTopBottom,
  weaponsByCategory,
  type PlayerCountRow,
  type PlayerProfile,
  type RankedMap,
  type RankedMate,
  type RankedRival,
} from "@/lib/dea/jogador.queries";

export const Route = createFileRoute("/estatisticas/jogadores/$id")({
  component: PlayerPage,
  head: () => ({
    meta: [
      { title: "Ficha do jogador | DEA — DOD Entre Amigos" },
      { name: "description", content: "Estatísticas completas de um jogador do DEA: armas, mapas, parceiros, rivais e recordes." },
      { property: "og:title", content: "Ficha do jogador | DEA — DOD Entre Amigos" },
      { property: "og:description", content: "Estatísticas completas de um jogador do DEA: armas, mapas, parceiros, rivais e recordes." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
});

const GOOD = "var(--color-heat-good)";
const BAD = "var(--color-heat-bad)";
const GOLD = "var(--color-heat-gold)";
const SAND = "var(--color-sand)";

const pctTxt = (v: number) => `${Math.round(v * 100)}%`;

function PlayerPage() {
  const { id } = Route.useParams();
  const players = useQuery({ queryKey: ["public-players"], queryFn: fetchPublicPlayers });
  const weapons = useQuery({ queryKey: ["weapon-catalog"], queryFn: fetchWeaponCatalog, staleTime: 3600_000 });
  const profile = useQuery({ queryKey: ["player-profile", id], queryFn: () => fetchPlayerProfile(id), staleTime: 300_000 });
  const byId = useMemo(() => new Map((players.data ?? []).map((p) => [p.id, p])), [players.data]);
  const player = byId.get(id);

  return (
    <div className="min-w-0">
      <Link
        to="/estatisticas/jogadores"
        className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-widest text-muted-foreground hover:text-sand mb-6"
      >
        <ArrowLeft className="w-4 h-4" /> Todos os jogadores
      </Link>

      {(players.isLoading || profile.isLoading) && <p className="text-sm text-muted-foreground font-mono">Abrindo a ficha...</p>}
      {profile.isError && <p className="text-sm text-heat-bad font-mono">Não foi possível carregar a ficha agora. Tente de novo em instantes.</p>}
      {players.data && !player && (
        <p className="text-sm text-muted-foreground">Jogador não encontrado entre os integrantes ativos.</p>
      )}

      {player && profile.data && <PlayerView p={profile.data} player={player} byId={byId} catalog={weapons.data} />}
    </div>
  );
}

function PlayerView({
  p,
  player,
  byId,
  catalog,
}: {
  p: PlayerProfile;
  player: PublicPlayer;
  byId: Map<string, PublicPlayer>;
  catalog: Map<string, WeaponInfo> | undefined;
}) {
  const t = p.totals;
  const logSince = p.log_since ? fmtDate(p.log_since) : "ago/2026";

  if (!t || t.nights === 0) {
    return (
      <div className="space-y-8">
        <Hero identity={player.identity} bio={player.bio} p={p} />
        <div className="border border-dashed border-border rounded-sm p-10 text-center text-muted-foreground">
          Este jogador ainda não tem noites consolidadas no DEA.
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <Hero identity={player.identity} bio={player.bio} p={p} />
      <KpiGrid p={p} />
      <Records p={p} />
      <div className="grid items-start gap-6 xl:grid-cols-2">
        <Positions p={p} />
        <Sides p={p} />
      </div>
      <Evolution p={p} />
      <Partners p={p} byId={byId} />
      <Rivals p={p} byId={byId} />
      <Weapons p={p} catalog={catalog} logSince={logSince} />
      <Maps p={p} />
      <KillersAndVictims p={p} byId={byId} logSince={logSince} />
      <Nights p={p} />

      <p className="flex items-start gap-2 text-xs text-muted-foreground">
        <Info className="w-4 h-4 shrink-0 mt-0.5" />
        Pontos, rounds, vitórias, kills, bandeiras, mapas e parceiros valem para todas as noites consolidadas, desde 2025. Armas,
        dominações, vítimas e a sequência de kills vêm dos logs do servidor, disponíveis a partir de {logSince}; nas noites anteriores só as
        mortes corpo a corpo foram registradas.
      </p>
    </div>
  );
}

/* ---------------------------------------------------------------- Cabeçalho */

function Hero({ identity, bio, p }: { identity: PlayerIdentityView; bio: string | null; p: PlayerProfile }) {
  const [broken, setBroken] = useState(false);
  const t = p.totals;
  const rank = p.ranks?.points;
  const totalPlayers = p.ranks?.total_players;

  return (
    <section className="relative overflow-hidden rounded-sm border border-sand/20 bg-stats-panel p-5 military-grid sm:p-8">
      <div className="pointer-events-none absolute inset-y-0 right-0 w-2/5 bg-linear-to-l from-sand/[0.05] to-transparent" />
      <div className="relative grid gap-8 xl:grid-cols-[minmax(0,1fr)_minmax(19rem,0.62fr)] xl:items-stretch">
        <div className="flex min-w-0 flex-col justify-center gap-6 sm:flex-row sm:items-center">
          <div className="relative shrink-0 self-start sm:self-auto">
            <div className="absolute -inset-1 border border-sand/20" />
            {identity.avatarUrl && !broken ? (
              <img
                src={identity.avatarUrl}
                alt={identity.name}
                width={320}
                height={320}
                fetchPriority="high"
                onError={() => setBroken(true)}
                className="relative h-32 w-32 rounded-sm border-2 border-sand/60 bg-coal object-cover sm:h-40 sm:w-40"
              />
            ) : (
              <span className="relative grid h-32 w-32 place-items-center rounded-sm border-2 border-sand/40 bg-military-green/20 sm:h-40 sm:w-40">
                <User className="h-14 w-14 text-sand/50" />
              </span>
            )}
          </div>

          <div className="min-w-0 flex-1">
            <div className="mb-2 flex items-center gap-2">
              <Shield className="h-4 w-4 shrink-0 text-heat-bad" />
              <span className="font-mono text-xs uppercase tracking-widest text-heat-bad">Ficha do jogador</span>
            </div>
            <h1 className="break-words text-5xl leading-[0.95] sm:text-6xl xl:text-7xl">{identity.name}</h1>

            {(identity.secondary || identity.since) && (
              <div className="mt-4 flex flex-wrap gap-2 font-mono text-[10px] uppercase tracking-widest text-sand">
                {identity.secondary && <span className="border border-border/80 bg-coal/40 px-2.5 py-1.5">{identity.secondary}</span>}
                {identity.since && <span className="border border-border/80 bg-coal/40 px-2.5 py-1.5">{identity.since}</span>}
              </div>
            )}
            {t?.first_night && (
              <p className="mt-3 flex items-center gap-2 font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                <CalendarDays className="h-3.5 w-3.5 shrink-0" />
                No ranking de {fmtDate(t.first_night)} a {fmtDate(t.last_night)}
              </p>
            )}
            {bio && <p className="mt-3 max-w-2xl text-sm italic text-muted-foreground">{bio}</p>}
            <Link
              to="/estatisticas/confronto"
              search={{ a: p.player_id, b: "" }}
              className="mt-5 inline-flex items-center gap-2 rounded-sm border border-sand/50 bg-sand px-3.5 py-2.5 font-mono text-[10px] font-semibold uppercase tracking-widest text-coal transition-colors hover:border-heat-gold hover:bg-heat-gold"
            >
              <Swords className="h-4 w-4" /> Comparar com outro jogador
            </Link>
          </div>
        </div>

        <aside aria-label="Resumo da carreira" className="flex min-w-0 flex-col justify-between rounded-sm border border-sand/20 bg-coal/60 p-5 shadow-2xl backdrop-blur-sm">
          <div>
            <div className="flex items-center justify-between gap-3 font-mono text-[9px] uppercase tracking-[0.2em] text-muted-foreground">
              <span>Resumo da carreira</span>
              <Trophy className="h-4 w-4 text-heat-gold" />
            </div>
            <div className="mt-4 flex items-end gap-3">
              <strong className="font-display text-7xl font-normal leading-none text-heat-gold">{rank ? `${rank}º` : "--"}</strong>
              <span className="pb-1 font-mono text-[10px] uppercase leading-relaxed tracking-wider text-muted-foreground">
                {totalPlayers ? `de ${totalPlayers} jogadores` : "Classificação geral"}
                <span className="block text-sand">Ranking de pontos</span>
              </span>
            </div>
          </div>
          <div className="mt-6 grid grid-cols-3 border-t border-border/80 pt-5">
            <HeroMetric label="Pontos" value={t ? fmtInt(t.points) : "--"} />
            <HeroMetric label="Noites" value={t ? fmtInt(t.nights) : "--"} />
            <HeroMetric label="K/D" value={t ? fmtDec(periodKd(t.kills, t.deaths)) : "--"} />
          </div>
        </aside>
      </div>
    </section>
  );
}

function HeroMetric({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0 border-l border-border/70 pl-3 text-center first:border-l-0 first:pl-0">
      <div className="truncate font-display text-2xl tabular-nums text-off-white sm:text-3xl">{value}</div>
      <div className="mt-1 font-mono text-[9px] uppercase tracking-widest text-muted-foreground">{label}</div>
    </div>
  );
}

function rankLabel(rank: number | undefined, total: number | undefined) {
  if (!rank || !total) return null;
  return `${rank}º de ${total}`;
}

function Kpi({ label, value, rank, total, icon: Icon, tone = SAND }: { label: string; value: ReactNode; rank?: number | undefined; total?: number | undefined; icon: any; tone?: string }) {
  const r = rankLabel(rank, total);
  return (
    <div className="group relative min-h-[8.75rem] overflow-hidden rounded-sm border border-border/80 bg-linear-to-br from-stats-panel to-coal/40 p-4 transition-colors hover:border-sand/40">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 font-mono text-[10px] uppercase leading-relaxed tracking-[0.16em] text-muted-foreground">{label}</div>
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-sm border border-sand/15 bg-sand/5 text-sand/70">
          <Icon className="h-4 w-4" />
        </span>
      </div>
      <div className="mt-4 font-display text-3xl leading-none tabular-nums sm:text-4xl" style={{ color: tone }}>
        {value}
      </div>
      {r && (
        <div className="mt-2 font-mono text-[10px]" style={{ color: rank === 1 ? GOLD : "var(--color-muted-foreground)" }}>
          {rank === 1 ? "★ " : ""}
          {r} no DEA
        </div>
      )}
    </div>
  );
}

function MetricGroup({ title, description, children }: { title: string; description: string; children: ReactNode }) {
  return (
    <section aria-label={title}>
      <div className="mb-3 flex items-center gap-3">
        <div className="shrink-0">
          <h2 className="font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-sand">{title}</h2>
          <p className="mt-1 text-xs text-muted-foreground">{description}</p>
        </div>
        <div className="h-px min-w-4 flex-1 bg-border/70" />
      </div>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">{children}</div>
    </section>
  );
}

function KpiGrid({ p }: { p: PlayerProfile }) {
  const t = p.totals;
  const r = p.ranks;
  const n = r?.total_players;
  return (
    <div className="space-y-7">
      <MetricGroup title="Carreira no DEA" description="Presença, regularidade e resultados acumulados.">
        <Kpi icon={Medal} label="Noites vencidas" value={fmtInt(t.nights_won)} rank={t.nights_won > 0 ? r?.nights_won : undefined} total={n} />
        <Kpi icon={Award} label="Pódios" value={fmtInt(t.podiums)} />
        <Kpi icon={TrendingUp} label="Posição média" value={t.avg_position == null ? "--" : fmtDec(Number(t.avg_position))} />
        <Kpi icon={Shield} label="Vitórias" value={fmtInt(t.victory + t.victory_bonus)} rank={r?.vict} total={n} />
      </MetricGroup>
      <MetricGroup title="Combate e objetivos" description="Produção individual e participação nos rounds.">
        <Kpi icon={Target} label="% rounds vencidos" value={`${pct(t.rounds_won, t.rounds)}%`} rank={r?.win_rate} total={n} tone={GOOD} />
        <Kpi icon={Crosshair} label="Kills" value={fmtInt(t.kills)} rank={r?.kills} total={n} />
        <Kpi icon={Flag} label="Bandeiras" value={fmtInt(t.captures)} rank={r?.captures} total={n} />
        <Kpi icon={Shield} label="Bloqueios" value={fmtInt(t.capblocks)} rank={r?.capblocks} total={n} />
        <Kpi icon={MapIcon} label="Conquistas de mapa" value={fmtInt(t.conquests)} />
        <Kpi icon={Flame} label="Dominações" value={fmtInt(p.events.dominations)} />
        <Kpi icon={Skull} label="Fogo amigo" value={fmtInt(t.team_kills)} tone={BAD} />
        <Kpi icon={Swords} label="Rounds jogados" value={fmtInt(t.rounds)} />
      </MetricGroup>
    </div>
  );
}

/* ---------------------------------------------------------------- Recordes */

function RecordTile({ label, value, detail, icon: Icon }: { label: string; value: ReactNode; detail?: ReactNode; icon: any }) {
  return (
    <div className="relative flex min-h-[7.75rem] flex-col overflow-hidden rounded-sm border border-border/80 bg-linear-to-br from-coal/60 to-stats-panel/30 px-4 py-3 transition-colors hover:border-sand/30">
      <Icon className="absolute -bottom-2 -right-1 h-10 w-10 text-sand opacity-[0.08]" />
      <div className="font-mono text-[10px] uppercase leading-relaxed tracking-widest text-muted-foreground">{label}</div>
      <div className="mt-2 font-display text-3xl leading-tight tabular-nums" style={{ color: GOLD }}>
        {value}
      </div>
      {detail && <div className="mt-auto pt-1 font-mono text-[11px] leading-relaxed text-muted-foreground">{detail}</div>}
    </div>
  );
}

function Records({ p }: { p: PlayerProfile }) {
  const r = p.records;
  const br = r.best_round;
  return (
    <Panel icon={Award} title="Recordes pessoais" subtitle="O melhor que ele já fez numa noite, num round e numa vida.">
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3">
        <RecordTile icon={Crosshair} label="Mais kills numa noite" value={fmtInt(r.best_kills_night?.v ?? 0)} detail={fmtDate(r.best_kills_night?.date)} />
        <RecordTile icon={Trophy} label="Mais pontos numa noite" value={fmtInt(r.best_points_night?.v ?? 0)} detail={fmtDate(r.best_points_night?.date)} />
        <RecordTile icon={Flag} label="Mais bandeiras numa noite" value={fmtInt(r.best_captures_night?.v ?? 0)} detail={fmtDate(r.best_captures_night?.date)} />
        <RecordTile
          icon={Target}
          label="Melhor K/D numa noite"
          value={r.best_kd_night ? fmtDec(Number(r.best_kd_night.v)) : "--"}
          detail={r.best_kd_night ? `${r.best_kd_night.kills}/${r.best_kd_night.deaths} em ${fmtDate(r.best_kd_night.date)}` : "mínimo de 10 kills"}
        />
        <RecordTile
          icon={Swords}
          label="Mais kills num round"
          value={fmtInt(br?.kills ?? 0)}
          detail={br ? `${resolveMapIdentity(br).name} · ${fmtDate(br.game_date)}` : undefined}
        />
        <RecordTile icon={Flame} label="Maior sequência de kills" value={fmtInt(r.kill_streak)} detail="numa única vida, sem morrer" />
        <RecordTile icon={Medal} label="Pódios seguidos" value={fmtInt(r.podium_streak)} detail="noites seguidas no top 3" />
        <RecordTile icon={Skull} label="Vinganças" value={fmtInt(p.events.revenges)} detail={`dominado ${fmtInt(p.events.dominated)} vezes`} />
      </div>
    </Panel>
  );
}

/* ---------------------------------------------------------------- Posições e lados */

function Positions({ p }: { p: PlayerProfile }) {
  if (p.positions.length === 0) return null;
  const maxPos = Math.max(...p.positions.map((x) => x.pos));
  const data = Array.from({ length: maxPos }, (_, i) => {
    const pos = i + 1;
    return { label: `${pos}º`, n: p.positions.find((x) => x.pos === pos)?.n ?? 0, pos };
  });
  const color = (pos: number) => (pos === 1 ? GOLD : pos <= 3 ? SAND : "var(--color-military-green)");
  return (
    <Panel icon={Medal} title="Onde ele termina a noite" subtitle={`Quantas vezes terminou em cada posição do ranking, em ${fmtInt(p.totals.nights)} noites.`}>
      <div className="h-56">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
            <CartesianGrid stroke="var(--color-border)" strokeDasharray="3 3" vertical={false} />
            <XAxis dataKey="label" tick={{ fill: "var(--color-muted-foreground)", fontSize: 11 }} />
            <YAxis allowDecimals={false} tick={{ fill: "var(--color-muted-foreground)", fontSize: 11 }} width={32} />
            <Tooltip
              cursor={{ fill: "color-mix(in oklab, var(--color-sand) 8%, transparent)" }}
              contentStyle={{ background: "var(--color-popover)", border: "1px solid var(--color-border)", fontSize: 12 }}
              formatter={(v: number) => [`${v} noites`, "Vezes"]}
            />
            <Bar dataKey="n" radius={[2, 2, 0, 0]}>
              {data.map((d) => (
                <Cell key={d.pos} fill={color(d.pos)} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </Panel>
  );
}

function Sides({ p }: { p: PlayerProfile }) {
  const allies = p.sides.find((s) => s.side === "allies");
  const axis = p.sides.find((s) => s.side === "axis");
  if (!allies && !axis) return null;
  const row = (label: string, a: number, b: number, fmt: (n: number) => string = fmtInt, lowerIsBetter = false) => {
    const aWins = a !== b && (lowerIsBetter ? a < b : a > b);
    const bWins = a !== b && !aWins;
    return (
      <div className="grid grid-cols-[5rem_minmax(0,1fr)_5rem] items-center gap-3 py-2 border-b border-border/40">
        <span className={`font-mono tabular-nums ${aWins ? "font-bold text-off-white" : "opacity-60"}`}>{fmt(a)}</span>
        <span className="text-center text-xs sm:text-sm text-off-white">{label}</span>
        <span className={`font-mono tabular-nums text-right ${bWins ? "font-bold text-off-white" : "opacity-60"}`}>{fmt(b)}</span>
      </div>
    );
  };
  const A = allies ?? { rounds: 0, rounds_won: 0, kills: 0, deaths: 0, captures: 0, capblocks: 0, nights: 0, rounds_lost: 0 };
  const X = axis ?? { rounds: 0, rounds_won: 0, kills: 0, deaths: 0, captures: 0, capblocks: 0, nights: 0, rounds_lost: 0 };
  const better = ratio(A.rounds_won, A.rounds) === ratio(X.rounds_won, X.rounds) ? null : ratio(A.rounds_won, A.rounds) > ratio(X.rounds_won, X.rounds) ? "Aliados" : "Eixo";
  return (
    <Panel icon={Flag} title="Aliados x Eixo" subtitle={better ? `Rende mais jogando de ${better}.` : "Rende igual dos dois lados."}>
      <div className="grid grid-cols-[5rem_minmax(0,1fr)_5rem] gap-3 pb-2 mb-1 border-b border-border text-[10px] font-mono uppercase tracking-widest">
        <span style={{ color: GOOD }}>Aliados</span>
        <span />
        <span className="text-right" style={{ color: BAD }}>
          Eixo
        </span>
      </div>
      {row("Rounds jogados", A.rounds, X.rounds)}
      {row("% de rounds vencidos", ratio(A.rounds_won, A.rounds), ratio(X.rounds_won, X.rounds), pctTxt)}
      {row("Kills", A.kills, X.kills)}
      {row("K/D", periodKd(A.kills, A.deaths), periodKd(X.kills, X.deaths), fmtDec)}
      {row("Kills por round", ratio(A.kills, A.rounds), ratio(X.kills, X.rounds), fmtDec)}
      {row("Bandeiras", A.captures, X.captures)}
      {row("Bloqueios", A.capblocks, X.capblocks)}
    </Panel>
  );
}

/* ---------------------------------------------------------------- Evolução */

function Evolution({ p }: { p: PlayerProfile }) {
  const [metric, setMetric] = useState<"points" | "kd" | "win" | "pos">("points");
  const data = p.months.map((m) => ({
    label: monthLabel(m.month),
    points: m.points,
    kd: Number(periodKd(m.kills, m.deaths).toFixed(2)),
    win: Math.round(ratio(m.rounds_won, m.rounds) * 100),
    pos: m.avg_position == null ? null : Number(m.avg_position),
    nights: m.nights,
  }));
  if (data.length < 2) return null;
  const opts: { k: typeof metric; label: string }[] = [
    { k: "points", label: "Pontos" },
    { k: "kd", label: "K/D" },
    { k: "win", label: "% rounds" },
    { k: "pos", label: "Posição média" },
  ];
  const name = opts.find((o) => o.k === metric)!.label;
  return (
    <Panel
      icon={TrendingUp}
      title="Evolução mês a mês"
      subtitle="Como ele foi em cada mês em que jogou."
      actions={
        <div className="flex flex-wrap gap-1 rounded-sm border border-border/80 bg-coal/40 p-1">
          {opts.map((o) => (
            <button
              key={o.k}
              type="button"
              aria-pressed={metric === o.k}
              onClick={() => setMetric(o.k)}
              className={`rounded-sm border px-3 py-2 font-mono text-[10px] uppercase tracking-widest transition-colors ${
                metric === o.k ? "border-sand/60 bg-sand/10 text-sand" : "border-transparent text-muted-foreground hover:bg-military-green/10 hover:text-off-white"
              }`}
            >
              {o.label}
            </button>
          ))}
        </div>
      }
    >
      <div className="h-64 sm:h-72">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
            <CartesianGrid stroke="var(--color-border)" strokeDasharray="3 3" vertical={false} />
            <XAxis dataKey="label" tick={{ fill: "var(--color-muted-foreground)", fontSize: 11 }} minTickGap={16} />
            <YAxis
              tick={{ fill: "var(--color-muted-foreground)", fontSize: 11 }}
              width={40}
              reversed={metric === "pos"}
              allowDecimals={metric !== "points"}
              domain={metric === "pos" ? [1, "auto"] : ["auto", "auto"]}
            />
            <Tooltip
              contentStyle={{ background: "var(--color-popover)", border: "1px solid var(--color-border)", fontSize: 12 }}
              formatter={(v: number) => [metric === "win" ? `${v}%` : metric === "points" ? fmtInt(v) : fmtDec(v), name]}
            />
            <Legend wrapperStyle={{ fontSize: 12 }} />
            <Line type="monotone" dataKey={metric} name={name} stroke={GOLD} strokeWidth={2} dot={{ r: 2 }} connectNulls />
          </LineChart>
        </ResponsiveContainer>
      </div>
      {metric === "pos" && <p className="mt-2 text-[11px] text-muted-foreground">Na posição média, quanto mais alto no gráfico, melhor (1º lugar fica no topo).</p>}
    </Panel>
  );
}

/* ---------------------------------------------------------------- Parceiros e rivais */

function PlayerName({ id, byId }: { id: string; byId: Map<string, PublicPlayer> }) {
  const pl = byId.get(id);
  const [broken, setBroken] = useState(false);
  const ident = pl?.identity;
  return (
    <span className="flex items-center gap-2 min-w-0">
      {ident?.avatarUrl && !broken ? (
        <img src={ident.avatarUrl} alt="" loading="lazy" onError={() => setBroken(true)} className="w-8 h-8 shrink-0 rounded-sm object-cover bg-coal border border-border" />
      ) : (
        <span className="w-8 h-8 shrink-0 rounded-sm bg-military-green/20 grid place-items-center border border-border">
          <User className="w-4 h-4 text-military-green/70" />
        </span>
      )}
      {pl ? (
        <Link to="/estatisticas/jogadores/$id" params={{ id }} className="truncate text-off-white hover:text-sand">
          {ident!.name}
        </Link>
      ) : (
        <span className="truncate text-muted-foreground">Ex-jogador</span>
      )}
    </span>
  );
}

function Delta({ value }: { value: number }) {
  const pp = Math.round(value * 100);
  if (pp === 0) return <span className="text-muted-foreground">=</span>;
  return <span style={{ color: pp > 0 ? GOOD : BAD }}>{pp > 0 ? `+${pp}` : pp} pp</span>;
}

function MateTable({ rows, byId, overall, kdOverall }: { rows: RankedMate[]; byId: Map<string, PublicPlayer>; overall: number; kdOverall: number }) {
  if (rows.length === 0) return <p className="text-xs text-muted-foreground">Ainda não há rounds suficientes juntos.</p>;
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-xs sm:text-sm min-w-[32rem]">
        <thead>
          <tr className="text-[10px] font-mono uppercase tracking-widest text-muted-foreground border-b border-border">
            <th className="py-2 text-left font-normal">Parceiro</th>
            <th className="py-2 text-right font-normal">Rounds juntos</th>
            <th className="py-2 text-right font-normal">% vencidos</th>
            <th className="py-2 text-right font-normal">vs. geral</th>
            <th className="py-2 text-right font-normal">K/D dele junto</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((m, i) => (
            <tr key={m.pid} className="border-b border-border/30 transition-colors hover:bg-military-green/10">
              <td className="py-2 pr-2">
                <span className="flex items-center gap-2 min-w-0">
                  <span className="font-mono text-muted-foreground w-4">{i + 1}.</span>
                  <PlayerName id={m.pid} byId={byId} />
                </span>
              </td>
              <td className="py-2 text-right font-mono tabular-nums text-muted-foreground">{fmtInt(m.together)}</td>
              <td className="py-2 text-right font-mono tabular-nums font-bold text-off-white">{pctTxt(m.winRate)}</td>
              <td className="py-2 text-right font-mono tabular-nums">
                <Delta value={m.winRate - overall} />
              </td>
              <td className="py-2 text-right font-mono tabular-nums" style={{ color: m.kd >= kdOverall ? GOOD : BAD }}>
                {fmtDec(m.kd)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Partners({ p, byId }: { p: PlayerProfile; byId: Map<string, PublicPlayer> }) {
  const min = minSample(p.totals.rounds);
  const mates = p.mates.filter((m) => byId.has(m.pid));
  const best = bestPartners(mates, min, 5);
  const worst = bestPartners(mates, min, 3, true).filter((w) => !best.some((b) => b.pid === w.pid));
  const most = [...mates].sort((a, b) => b.together - a.together).slice(0, 5);
  const overall = ratio(p.totals.rounds_won, p.totals.rounds);
  const kdOverall = periodKd(p.totals.kills, p.totals.deaths);
  return (
    <Panel
      icon={Handshake}
      title="Melhores parceiros"
      subtitle={`Com quem ele mais vence quando estão no mesmo time. Conta só quem jogou pelo menos ${fmtInt(min)} rounds com ele. Aproveitamento geral dele: ${pctTxt(overall)}.`}
    >
      <MateTable rows={best} byId={byId} overall={overall} kdOverall={kdOverall} />
      <div className="grid gap-6 lg:grid-cols-2 mt-6">
        <div>
          <div className="text-[10px] font-mono uppercase tracking-widest text-muted-foreground mb-2">Parcerias que menos rendem</div>
          {worst.length === 0 ? (
            <p className="text-xs text-muted-foreground">--</p>
          ) : (
            <ul className="space-y-2">
              {worst.map((m) => (
                <li key={m.pid} className="flex items-center justify-between gap-2 text-sm">
                  <PlayerName id={m.pid} byId={byId} />
                  <span className="font-mono tabular-nums whitespace-nowrap">
                    {pctTxt(m.winRate)} <span className="text-xs">(<Delta value={m.winRate - overall} />)</span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div>
          <div className="text-[10px] font-mono uppercase tracking-widest text-muted-foreground mb-2">Com quem mais jogou junto</div>
          <ul className="space-y-2">
            {most.map((m) => (
              <li key={m.pid} className="flex items-center justify-between gap-2 text-sm">
                <PlayerName id={m.pid} byId={byId} />
                <span className="font-mono tabular-nums text-muted-foreground whitespace-nowrap">{fmtInt(m.together)} rounds</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </Panel>
  );
}

function RivalList({ title, rows, byId, playerId, tone }: { title: string; rows: RankedRival[]; byId: Map<string, PublicPlayer>; playerId: string; tone: string }) {
  return (
    <div>
      <div className="text-[10px] font-mono uppercase tracking-widest text-muted-foreground mb-2">{title}</div>
      {rows.length === 0 ? (
        <p className="text-xs text-muted-foreground">--</p>
      ) : (
        <ul className="space-y-2">
          {rows.map((m) => (
            <li key={m.pid} className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-3 text-sm">
              <PlayerName id={m.pid} byId={byId} />
              <span className="font-mono tabular-nums text-xs text-muted-foreground whitespace-nowrap">
                {fmtInt(m.opposed_won)} x {fmtInt(m.opposed_lost)}
              </span>
              <Link
                to="/estatisticas/confronto"
                search={{ a: playerId, b: m.pid }}
                title="Ver o confronto completo"
                className="font-mono tabular-nums font-bold hover:underline w-12 text-right"
                style={{ color: tone }}
              >
                {pctTxt(m.winRate)}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Rivals({ p, byId }: { p: PlayerProfile; byId: Map<string, PublicPlayer> }) {
  const min = minSample(p.totals.rounds);
  const mates = p.mates.filter((m) => byId.has(m.pid));
  const split = splitTopBottom(rivals(mates, min, mates.length), 5);
  return (
    <Panel
      icon={Swords}
      title="Rivais"
      subtitle={`Rounds vencidos e perdidos contra cada um, em times opostos (mínimo de ${fmtInt(min)} rounds). Clique no percentual para abrir o confronto.`}
    >
      <div className="grid gap-6 lg:grid-cols-2">
        <RivalList title="Fregueses: contra quem ele mais vence" rows={split.top} byId={byId} playerId={p.player_id} tone={GOOD} />
        <RivalList title="Carrascos: contra quem ele mais perde" rows={split.bottom} byId={byId} playerId={p.player_id} tone={BAD} />
      </div>
    </Panel>
  );
}

/* ---------------------------------------------------------------- Armas */

function WeaponName({ code, catalog }: { code: string; catalog: Map<string, WeaponInfo> | undefined }) {
  const img = catalog?.get(code)?.image_url;
  return (
    <span className="flex items-center gap-2 min-w-0">
      {img ? <img src={img} alt="" className="h-5 w-12 object-contain shrink-0" loading="lazy" /> : <Crosshair className="w-4 h-4 shrink-0 text-muted-foreground/60" />}
      <span className="truncate">{weaponLabel(code, catalog)}</span>
    </span>
  );
}

function Weapons({ p, catalog, logSince }: { p: PlayerProfile; catalog: Map<string, WeaponInfo> | undefined; logSince: string }) {
  const [all, setAll] = useState(false);
  const rows = p.weapons.filter((w) => w.kills > 0 || w.deaths > 0);
  if (rows.length === 0) return null;
  const totalK = rows.reduce((s, w) => s + w.kills, 0);
  const totalD = rows.reduce((s, w) => s + w.deaths, 0);
  const max = Math.max(...rows.map((w) => w.kills), 1);
  const shown = all ? rows : rows.slice(0, 10);
  const cats = weaponsByCategory(rows, catalog);
  const fav = rows[0]!;
  const killedBy = [...rows].sort((a, b) => b.deaths - a.deaths)[0]!;
  return (
    <Panel icon={Crosshair} title="Desempenho por arma" subtitle={`Kills com cada arma e quantas vezes morreu para ela, desde ${logSince}. Fogo amigo não entra.`}>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
        <MiniStat label="Arma favorita" value={weaponLabel(fav.weapon, catalog)} hint={`${fmtInt(fav.kills)} kills (${pct(fav.kills, totalK)}%)`} />
        <MiniStat label="Mais morre para" value={weaponLabel(killedBy.weapon, catalog)} hint={`${fmtInt(killedBy.deaths)} mortes (${pct(killedBy.deaths, totalD)}%)`} />
        <MiniStat label="Kills nos logs" value={fmtInt(totalK)} hint={`${rows.filter((w) => w.kills > 0).length} armas diferentes`} />
        <MiniStat label="K/D nos logs" value={fmtDec(periodKd(totalK, totalD))} hint={`${fmtInt(totalD)} mortes`} />
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-xs sm:text-sm min-w-[36rem]">
          <thead>
            <tr className="text-[10px] font-mono uppercase tracking-widest text-muted-foreground border-b border-border">
              <th className="py-2 text-left font-normal">Arma</th>
              <th className="py-2 text-right font-normal">Kills</th>
              <th className="py-2 font-normal w-28 sm:w-40" />
              <th className="py-2 text-right font-normal">% das kills</th>
              <th className="py-2 text-right font-normal">Morreu para</th>
              <th className="py-2 text-right font-normal">Saldo</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((w) => {
              const bal = w.kills - w.deaths;
              return (
                <tr key={w.weapon} className="border-b border-border/30 transition-colors hover:bg-military-green/10">
                  <td className="py-2 pr-2 text-off-white">
                    <WeaponName code={w.weapon} catalog={catalog} />
                  </td>
                  <td className="py-2 text-right font-mono tabular-nums text-off-white">{fmtInt(w.kills)}</td>
                  <td className="py-2 px-3">
                    <div className="h-1.5 rounded-full bg-border/50 overflow-hidden">
                      <div className="h-full" style={{ width: `${(w.kills / max) * 100}%`, background: GOLD }} />
                    </div>
                  </td>
                  <td className="py-2 text-right font-mono tabular-nums text-muted-foreground">{pct(w.kills, totalK)}%</td>
                  <td className="py-2 text-right font-mono tabular-nums text-muted-foreground">{fmtInt(w.deaths)}</td>
                  <td className="py-2 text-right font-mono tabular-nums" style={{ color: bal > 0 ? GOOD : bal < 0 ? BAD : undefined }}>
                    {bal > 0 ? `+${fmtInt(bal)}` : fmtInt(bal)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {rows.length > 10 && (
        <button type="button" onClick={() => setAll((v) => !v)} className="mt-3 text-[11px] font-mono uppercase tracking-widest text-sand hover:underline">
          {all ? "Mostrar menos" : `Ver todas as ${rows.length} armas`}
        </button>
      )}
      {cats.length > 1 && (
        <div className="mt-6">
          <div className="text-[10px] font-mono uppercase tracking-widest text-muted-foreground mb-2">Por tipo de arma</div>
          <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-3">
            {cats.map((c) => (
              <div key={c.category} className="border border-border/80 bg-coal/40 rounded-sm px-3 py-2">
                <div className="text-xs text-off-white truncate">{c.category}</div>
                <div className="font-mono tabular-nums text-sm">
                  <span style={{ color: GOOD }}>{fmtInt(c.kills)}</span>
                  <span className="text-muted-foreground"> kills · </span>
                  <span style={{ color: BAD }}>{fmtInt(c.deaths)}</span>
                  <span className="text-muted-foreground"> mortes</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </Panel>
  );
}

function MiniStat({ label, value, hint }: { label: string; value: ReactNode; hint?: ReactNode }) {
  return (
    <div className="border border-border/80 bg-coal/40 rounded-sm px-4 py-3 min-w-0">
      <div className="text-[10px] font-mono uppercase tracking-widest text-muted-foreground">{label}</div>
      <div className="text-xl sm:text-2xl truncate" style={{ color: SAND }}>
        {value}
      </div>
      {hint && <div className="text-[11px] font-mono text-muted-foreground truncate">{hint}</div>}
    </div>
  );
}

/* ---------------------------------------------------------------- Mapas */

function MapCard({ m, rank, tone }: { m: RankedMap; rank: number; tone: string }) {
  const id = resolveMapIdentity(m);
  return (
    <li className="grid grid-cols-[1.5rem_minmax(0,1fr)_auto] items-center gap-3 py-2 border-b border-border/40">
      <span className="font-mono text-muted-foreground">{rank}.</span>
      <span className="min-w-0">
        <Link to="/estatisticas/mapas/$code" params={{ code: m.code }} className="block truncate text-off-white hover:text-sand">
          {id.name}
        </Link>
        <span className="block text-[11px] font-mono text-muted-foreground">
          {fmtInt(m.rounds)} rounds · K/D {fmtDec(m.kd)} · {fmtInt(m.captures)} bandeiras
        </span>
      </span>
      <span className="font-mono tabular-nums font-bold text-lg" style={{ color: tone }}>
        {pctTxt(m.winRate)}
      </span>
    </li>
  );
}

function Maps({ p }: { p: PlayerProfile }) {
  const [all, setAll] = useState(false);
  const [sort, setSort] = useState<"rounds" | "win" | "kd" | "kpr">("rounds");
  const min = Math.max(10, Math.round(minSample(p.totals.rounds) / 2));
  const { top: best, bottom: worst } = splitTopBottom(rankMaps(p.maps, min), 5);
  const table = rankMaps(p.maps, 1);
  const key = { rounds: (m: RankedMap) => m.rounds, win: (m: RankedMap) => m.winRate, kd: (m: RankedMap) => m.kd, kpr: (m: RankedMap) => m.killsPerRound }[sort];
  table.sort((a, b) => key(b) - key(a) || b.rounds - a.rounds);
  const shown = all ? table : table.slice(0, 12);
  if (table.length === 0) return null;
  const th = (k: typeof sort, label: string) => (
    <th className="py-2 text-right font-normal">
      <button type="button" onClick={() => setSort(k)} className={`uppercase tracking-widest ${sort === k ? "text-sand" : "hover:text-off-white"}`}>
        {label}
        {sort === k ? " ▾" : ""}
      </button>
    </th>
  );
  return (
    <Panel icon={MapIcon} title="Mapas" subtitle={`Onde ele rende mais e onde sofre. Melhores e piores contam só mapas com pelo menos ${fmtInt(min)} rounds jogados.`}>
      <div className="grid gap-6 lg:grid-cols-2 mb-6">
        <div>
          <div className="text-[10px] font-mono uppercase tracking-widest mb-1" style={{ color: GOOD }}>
            Melhores mapas (% de rounds vencidos)
          </div>
          <ol>
            {best.map((m, i) => (
              <MapCard key={m.map_id} m={m} rank={i + 1} tone={GOOD} />
            ))}
          </ol>
        </div>
        <div>
          <div className="text-[10px] font-mono uppercase tracking-widest mb-1" style={{ color: BAD }}>
            Mapas mais difíceis
          </div>
          <ol>
            {worst.map((m, i) => (
              <MapCard key={m.map_id} m={m} rank={i + 1} tone={BAD} />
            ))}
          </ol>
        </div>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-xs sm:text-sm min-w-[40rem]">
          <thead>
            <tr className="text-[10px] font-mono uppercase tracking-widest text-muted-foreground border-b border-border">
              <th className="py-2 text-left font-normal">Mapa</th>
              <th className="py-2 text-right font-normal">Partidas</th>
              {th("rounds", "Rounds")}
              {th("win", "% vencidos")}
              {th("kd", "K/D")}
              {th("kpr", "Kills/round")}
              <th className="py-2 text-right font-normal">Bandeiras</th>
              <th className="py-2 text-right font-normal">Conquistas</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((m) => (
              <tr key={m.map_id} className="border-b border-border/30 transition-colors hover:bg-military-green/10">
                <td className="py-2 pr-2 truncate max-w-[12rem]">
                  <Link to="/estatisticas/mapas/$code" params={{ code: m.code }} className="text-off-white hover:text-sand">
                    {resolveMapIdentity(m).name}
                  </Link>
                </td>
                <td className="py-2 text-right font-mono tabular-nums text-muted-foreground">{fmtInt(m.played)}</td>
                <td className="py-2 text-right font-mono tabular-nums text-muted-foreground">{fmtInt(m.rounds)}</td>
                <td className="py-2 text-right font-mono tabular-nums text-off-white">{pctTxt(m.winRate)}</td>
                <td className="py-2 text-right font-mono tabular-nums">{fmtDec(m.kd)}</td>
                <td className="py-2 text-right font-mono tabular-nums">{fmtDec(m.killsPerRound)}</td>
                <td className="py-2 text-right font-mono tabular-nums text-muted-foreground">{fmtInt(m.captures)}</td>
                <td className="py-2 text-right font-mono tabular-nums text-muted-foreground">{fmtInt(m.conquests)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {table.length > 12 && (
        <button type="button" onClick={() => setAll((v) => !v)} className="mt-3 text-[11px] font-mono uppercase tracking-widest text-sand hover:underline">
          {all ? "Mostrar menos" : `Ver todos os ${table.length} mapas`}
        </button>
      )}
    </Panel>
  );
}

/* ---------------------------------------------------------------- Vítimas e algozes */

function PeopleList({ title, rows, byId, color, unit }: { title: string; rows: PlayerCountRow[]; byId: Map<string, PublicPlayer>; color: string; unit: string }) {
  const visible = rows.filter((r) => byId.has(r.player_id));
  return (
    <div>
      <div className="text-[10px] font-mono uppercase tracking-widest text-muted-foreground mb-2">{title}</div>
      {visible.length === 0 ? (
        <p className="text-xs text-muted-foreground">--</p>
      ) : (
        <ol className="space-y-2">
          {visible.map((r, i) => (
            <li key={r.player_id} className="flex items-center justify-between gap-2 text-sm">
              <span className="flex items-center gap-2 min-w-0">
                <span className="text-muted-foreground font-mono w-4">{i + 1}.</span>
                <PlayerName id={r.player_id} byId={byId} />
              </span>
              <span className="font-mono tabular-nums whitespace-nowrap" style={{ color }}>
                {fmtInt(r.n)} <span className="text-[10px] text-muted-foreground">{unit}</span>
              </span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

function KillersAndVictims({ p, byId, logSince }: { p: PlayerProfile; byId: Map<string, PublicPlayer>; logSince: string }) {
  const e = p.events;
  return (
    <Panel icon={Skull} title="Vítimas e algozes" subtitle={`Quem ele mais mata, quem mais o mata e quem ele mais domina, desde ${logSince}.`}>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
        <MiniStat label="Dominações" value={fmtInt(e.dominations)} hint="vezes que passou a dominar alguém" />
        <MiniStat label="Foi dominado" value={fmtInt(e.dominated)} />
        <MiniStat label="Vinganças" value={fmtInt(e.revenges)} hint="matou quem o dominava" />
        <MiniStat label="Suicídios" value={fmtInt(e.suicides)} />
      </div>
      <div className="grid gap-6 md:grid-cols-3">
        <PeopleList title="Vítimas favoritas" rows={p.victims} byId={byId} color={GOOD} unit="kills" />
        <PeopleList title="Quem mais o matou" rows={p.nemeses} byId={byId} color={BAD} unit="mortes" />
        <PeopleList title="Quem ele mais dominou" rows={p.dominated_most} byId={byId} color={GOLD} unit="vezes" />
      </div>
    </Panel>
  );
}

/* ---------------------------------------------------------------- Noites */

function Nights({ p }: { p: PlayerProfile }) {
  const [all, setAll] = useState(false);
  if (p.nights.length === 0) return null;
  const shown = all ? p.nights : p.nights.slice(0, 15);
  return (
    <Panel icon={CalendarDays} title="Noite a noite" subtitle={`${fmtInt(p.nights.length)} noites, da mais recente para a mais antiga.`}>
      <div className="overflow-x-auto">
        <table className="w-full text-xs sm:text-sm min-w-[40rem]">
          <thead>
            <tr className="text-[10px] font-mono uppercase tracking-widest text-muted-foreground border-b border-border">
              <th className="py-2 text-left font-normal">Noite</th>
              <th className="py-2 text-center font-normal">Posição</th>
              <th className="py-2 text-right font-normal">Pontos</th>
              <th className="py-2 text-right font-normal">Vitórias</th>
              <th className="py-2 text-right font-normal">Rounds</th>
              <th className="py-2 text-right font-normal">Kills</th>
              <th className="py-2 text-right font-normal">Mortes</th>
              <th className="py-2 text-right font-normal">K/D</th>
              <th className="py-2 text-right font-normal">Bandeiras</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((n) => (
              <tr key={n.game_session_id} className="border-b border-border/30 transition-colors hover:bg-military-green/10">
                <td className="py-2">
                  <Link to="/estatisticas/dia" search={{ session: n.game_session_id, data: "" }} className="font-mono text-off-white hover:text-sand">
                    {fmtDate(n.game_date)}
                  </Link>
                </td>
                <td className="py-2 text-center font-mono tabular-nums">
                  <span style={{ color: n.pos === 1 ? GOLD : n.pos != null && n.pos <= 3 ? SAND : undefined }} className={n.pos != null && n.pos <= 3 ? "font-bold" : "opacity-80"}>
                    {n.pos == null ? "--" : `${n.pos}º`}
                  </span>
                  <span className="text-muted-foreground text-[10px]"> /{n.players}</span>
                </td>
                <td className="py-2 text-right font-mono tabular-nums text-off-white">{fmtInt(n.points)}</td>
                <td className="py-2 text-right font-mono tabular-nums">{fmtInt(n.vict)}</td>
                <td className="py-2 text-right font-mono tabular-nums text-muted-foreground">
                  {fmtInt(n.rounds_won)}/{fmtInt(n.rounds)}
                </td>
                <td className="py-2 text-right font-mono tabular-nums">{fmtInt(n.kills)}</td>
                <td className="py-2 text-right font-mono tabular-nums text-muted-foreground">{fmtInt(n.deaths)}</td>
                <td className="py-2 text-right font-mono tabular-nums">{fmtDec(periodKd(n.kills, n.deaths))}</td>
                <td className="py-2 text-right font-mono tabular-nums text-muted-foreground">{fmtInt(n.captures)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {p.nights.length > 15 && (
        <button type="button" onClick={() => setAll((v) => !v)} className="mt-3 text-[11px] font-mono uppercase tracking-widest text-sand hover:underline">
          {all ? "Mostrar menos" : `Ver todas as ${p.nights.length} noites`}
        </button>
      )}
    </Panel>
  );
}
