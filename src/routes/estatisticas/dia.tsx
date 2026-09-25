import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { zodValidator, fallback } from "@tanstack/zod-adapter";
import { z } from "zod";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useRef, useState } from "react";
import {
  Map as MapIcon,
  Swords,
  Target,
  ShieldAlert,
  Flag,
  Ban,
  Crown,
  ChevronLeft,
  ChevronRight,
  Users,
  User,
} from "lucide-react";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from "recharts";
import { PlayerIdentity } from "@/components/stats/PlayerIdentity";
import { fetchDayData, fetchDaySessions, type DayData, type DaySessionRef } from "@/lib/dea/day.queries";
import { fetchDayRecap } from "@/lib/dea/recap.queries";

const searchSchema = z.object({
  session: fallback(z.string(), "").default(""),
});

export const Route = createFileRoute("/estatisticas/dia")({
  validateSearch: zodValidator(searchSchema),
  component: ResultadosPorDia,
  head: () => ({
    meta: [
      { title: "Resultados por Dia | DEA — DOD Entre Amigos" },
      {
        name: "description",
        content:
          "O resultado completo de cada noite do DEA: ranking, vitórias por equipe, mapas jogados, conquistas e humilhações.",
      },
      { property: "og:title", content: "Resultados por Dia | DEA — DOD Entre Amigos" },
      {
        property: "og:description",
        content: "Uma noite de jogo. Muitas histórias. Ranking, mapas e conquistas de cada sessão do DEA.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
});

const WEEKDAYS = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];
const MONTHS = ["JAN", "FEV", "MAR", "ABR", "MAI", "JUN", "JUL", "AGO", "SET", "OUT", "NOV", "DEZ"];
const SERIES_COLORS = [
  "oklch(0.78 0.05 85)",
  "oklch(0.55 0.13 145)",
  "oklch(0.55 0.16 35)",
  "oklch(0.75 0.14 85)",
  "oklch(0.62 0.09 230)",
  "oklch(0.68 0.12 300)",
  "oklch(0.70 0.10 180)",
  "oklch(0.60 0.12 20)",
];

function formatDateLabel(date: string) {
  const [y, m, d] = date.split("-").map(Number);
  return `${String(d).padStart(2, "0")} ${MONTHS[(m ?? 1) - 1]} ${y}`;
}

function weekday(date: string) {
  const [y, m, d] = date.split("-").map(Number);
  return WEEKDAYS[new Date(Date.UTC(y!, (m ?? 1) - 1, d!)).getUTCDay()];
}

function clockRange(session: DaySessionRef) {
  if (!session.started_at || !session.ended_at) return null;
  const fmt = (iso: string) => new Date(iso).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  return `${fmt(session.started_at)} às ${fmt(session.ended_at)}`;
}

function SummaryCard({
  label,
  value,
  icon: Icon,
  tone = "sand",
}: {
  label: string;
  value: number | string;
  icon: any;
  tone?: "sand" | "red" | "green";
}) {
  const toneClass = tone === "red" ? "text-burnt-red" : tone === "green" ? "text-military-green" : "text-sand";
  return (
    <div className="group relative bg-card/70 border border-border/70 rounded-sm px-4 py-5 overflow-hidden transition-colors hover:border-sand/40">
      <Icon className={`absolute -bottom-3 -right-2 w-14 h-14 opacity-[0.06] ${toneClass}`} />
      <div className={`text-4xl font-display leading-none ${toneClass}`}>{value}</div>
      <div className="mt-2 text-[10px] font-mono uppercase tracking-[0.2em] text-muted-foreground">{label}</div>
    </div>
  );
}

function Avatar({ url, name }: { url: string | null; name: string }) {
  if (url) {
    return <img src={url} alt={name} className="w-7 h-7 rounded-sm object-cover border border-border" />;
  }
  return (
    <span className="w-7 h-7 rounded-sm border border-border bg-military-green/20 flex items-center justify-center">
      <User className="w-4 h-4 text-military-green/70" />
    </span>
  );
}

function ResultadosPorDia() {
  const navigate = useNavigate({ from: "/estatisticas/dia" });
  const { session: sessionParam } = Route.useSearch();

  const sessionsQuery = useQuery({ queryKey: ["dea", "day", "sessions"], queryFn: fetchDaySessions });
  const sessions = sessionsQuery.data ?? [];
  const consolidated = useMemo(() => sessions.filter((s) => s.has_snapshot), [sessions]);

  const current =
    consolidated.find((s) => s.id === sessionParam) ?? sessions.find((s) => s.id === sessionParam) ?? consolidated[0];

  const dayQuery = useQuery({
    queryKey: ["dea", "day", current?.id],
    queryFn: () => fetchDayData(current!),
    enabled: Boolean(current),
  });

  const index = current ? consolidated.findIndex((s) => s.id === current.id) : -1;
  const newer = index > 0 ? consolidated[index - 1] : undefined;
  const older = index >= 0 && index < consolidated.length - 1 ? consolidated[index + 1] : undefined;
  const go = (s?: DaySessionRef) => s && navigate({ search: { session: s.id } });

  return (
    <div className="min-w-0">
      <header className="flex flex-col lg:flex-row lg:items-end justify-between gap-8 mb-12">
        <div>
          <div className="flex items-center gap-2 mb-2">
            <div className="w-2 h-2 bg-burnt-red animate-pulse" />
            <span className="text-xs font-mono text-burnt-red uppercase tracking-widest">Estatísticas</span>
          </div>
          <h1 className="text-5xl md:text-6xl">Resultados por Dia</h1>
          <p className="mt-3 text-muted-foreground italic">Uma noite de jogo. Muitas histórias.</p>
        </div>

        {current && (
          <div className="bg-card/70 border border-border rounded-sm px-4 py-3 min-w-[13rem] sm:min-w-[16rem]">
            <div className="flex items-center justify-between gap-4">
              <button
                type="button"
                onClick={() => go(older)}
                disabled={!older}
                aria-label="Noite anterior"
                className="p-1 border border-border rounded-sm text-muted-foreground hover:text-off-white hover:border-sand/50 disabled:opacity-30 transition-colors"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="font-display text-2xl text-off-white tracking-wider">
                {formatDateLabel(current.game_date)}
              </span>
              <button
                type="button"
                onClick={() => go(newer)}
                disabled={!newer}
                aria-label="Próxima noite"
                className="p-1 border border-border rounded-sm text-muted-foreground hover:text-off-white hover:border-sand/50 disabled:opacity-30 transition-colors"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
            <div className="mt-2 text-center text-[10px] font-mono uppercase tracking-widest text-muted-foreground">
              {weekday(current.game_date)}
              {clockRange(current) ? ` • ${clockRange(current)}` : ""}
            </div>
          </div>
        )}
      </header>

      {sessionsQuery.isLoading && <p className="font-mono text-sm text-muted-foreground">Carregando noites...</p>}

      {!sessionsQuery.isLoading && consolidated.length === 0 && (
        <EmptyState title="Não há noites de jogo disponíveis." />
      )}

      {current && dayQuery.isLoading && (
        <p className="font-mono text-sm text-muted-foreground">Abrindo o arquivo desta noite...</p>
      )}

      {current && dayQuery.isError && <EmptyState title="Não foi possível carregar esta noite." />}

      {current && !current.has_snapshot && !dayQuery.isLoading && (
        <EmptyState title="Estatísticas desta noite ainda estão sendo reconstruídas." />
      )}

      {dayQuery.data && current?.has_snapshot && <DayReport data={dayQuery.data} />}
    </div>
  );
}

function EmptyState({ title }: { title: string }) {
  return (
    <div className="border border-dashed border-border bg-card/40 rounded-sm p-12 text-center">
      <ShieldAlert className="w-10 h-10 text-burnt-red/60 mx-auto mb-4" />
      <p className="text-off-white text-lg italic">{title}</p>
    </div>
  );
}

function DayReport({ data }: { data: DayData }) {
  const allies = data.teams.find((t) => t.team === "allies");
  const axis = data.teams.find((t) => t.team === "axis");
  const alliesWins = allies?.rounds_won ?? 0;
  const axisWins = axis?.rounds_won ?? 0;
  const totalWins = alliesWins + axisWins;
  const pct = (v: number) => (totalWins > 0 ? Math.round((v / totalWins) * 100) : 0);
  const maxWins = Math.max(alliesWins, axisWins, 1);

  return (
    <div className="space-y-16">
      <section className="grid grid-cols-2 md:grid-cols-4 2xl:grid-cols-8 gap-4">
        <SummaryCard label="Mapas" value={data.totals.maps} icon={MapIcon} />
        <SummaryCard label="Partidas" value={data.totals.rounds} icon={Swords} />
        <SummaryCard label="Jogadores" value={data.players.length} icon={Users} />
        <SummaryCard label="Mortes Registradas" value={data.totals.kills} icon={Target} tone="red" />
        <SummaryCard label="Amigos Mortos" value={data.totals.team_kills} icon={ShieldAlert} tone="red" />
        <SummaryCard label="Bandeiras" value={data.totals.captures} icon={Flag} />
        <SummaryCard label="Bloqueios" value={data.totals.capblocks} icon={Ban} tone="green" />
        <SummaryCard label="Conquistas" value={data.totals.conquests} icon={Crown} />
      </section>

      <section className="grid lg:grid-cols-4 gap-6 items-stretch">
        <div className="lg:col-span-3 min-w-0 bg-card/60 border border-border rounded-sm p-6 flex flex-col">
          <div className="mb-6">
            <h2 className="text-2xl">Ranking da Noite</h2>
            <p className="text-sm text-muted-foreground italic">Pontuação, desempenho e consistência.</p>
          </div>
          <div className="overflow-x-auto flex-grow">
            <table className="w-full text-sm min-w-[46rem]">
              <thead>
                <tr className="text-[10px] font-mono uppercase tracking-widest text-muted-foreground border-b border-border">
                  <th className="text-center py-2 pr-2">#</th>
                  <th className="text-left py-2 pr-2">Jogador</th>
                  <th className="text-center py-2 px-2">Pontos</th>
                  <th className="text-center py-2 px-2">Vitória</th>
                  <th className="text-center py-2 px-2">V.Bônus</th>
                  <th className="text-center py-2 px-2">Bandeiras</th>
                  <th className="text-center py-2 px-2">Bloqueios</th>
                  <th className="text-center py-2 px-2">Matou</th>
                  <th className="text-center py-2 px-2">Morreu</th>
                  <th className="text-center py-2 px-2">TK</th>
                  <th className="text-center py-2 px-2">K/D</th>
                  <th className="text-center py-2 px-2">Mapas</th>
                  <th className="text-center py-2 pl-2">V+B+B</th>
                </tr>
              </thead>
              <tbody>
                {data.players.map((p, i) => {
                  const heat = (key: HeatKey, bad = false) => heatStyle(data.players, key, p, bad);
                  const first = (p.ranking_position ?? i + 1) === 1;
                  return (
                    <tr
                      key={p.player_id}
                      className={`border-b border-border/40 transition-colors hover:bg-military-green/10 ${
                        first ? "bg-sand/[0.06]" : ""
                      }`}
                    >
                      <td
                        className={`py-2 pr-2 text-center font-mono ${first ? "text-sand" : "text-muted-foreground"}`}
                      >
                        {p.ranking_position ?? i + 1}
                      </td>
                      <td className="py-2 pr-2">
                        <PlayerIdentity identity={p.identity} highlight={first} showSince />
                      </td>
                      <td className="py-2 px-2 text-center font-mono text-sand">{p.ranking_points ?? "--"}</td>
                      <td className="py-2 px-2 text-center font-mono" style={heat("victory")}>
                        {p.victory}
                      </td>
                      <td className="py-2 px-2 text-center font-mono" style={heat("victory_bonus")}>
                        {p.victory_bonus}
                      </td>
                      <td className="py-2 px-2 text-center font-mono" style={heat("captures")}>
                        {p.captures}
                      </td>
                      <td className="py-2 px-2 text-center font-mono" style={heat("capblocks")}>
                        {p.capblocks}
                      </td>
                      <td className="py-2 px-2 text-center font-mono" style={heat("kills")}>
                        {p.kills}
                      </td>
                      <td className="py-2 px-2 text-center font-mono" style={heat("deaths", true)}>
                        {p.deaths}
                      </td>
                      <td className="py-2 px-2 text-center font-mono" style={heat("team_kills", true)}>
                        {p.team_kills}
                      </td>
                      <td className="py-2 px-2 text-center font-mono" style={heat("kd")}>
                        {p.kd.toFixed(2)}
                      </td>
                      <td className="py-2 px-2 text-center font-mono" style={heat("maps_played")}>
                        {p.maps_played}
                      </td>
                      <td className="py-2 pl-2 text-center font-mono">
                        {((p.victory + p.victory_bonus) * 1000 + p.captures + p.capblocks).toLocaleString("pt-BR")}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        <div className="lg:col-span-1 min-w-0 bg-card/60 border border-border rounded-sm p-6 flex flex-col">
          <div className="mb-6">
            <h2 className="text-2xl">Vitórias por Equipe</h2>
            <p className="text-sm text-muted-foreground italic">Quem dominou a noite.</p>
          </div>
          <div className="flex-grow flex items-end justify-center gap-6 pb-6 min-h-[16rem]">
            {[
              { label: "Alemão", sub: "Axis", wins: axisWins, color: "bg-burnt-red", text: "text-burnt-red" },
              {
                label: "Americano",
                sub: "Allies",
                wins: alliesWins,
                color: "bg-military-green",
                text: "text-military-green",
              },
            ].map((t) => (
              <div key={t.sub} className="flex flex-col items-center gap-3 min-w-0 flex-1">
                <span className={`font-display text-3xl ${t.text}`}>{t.wins}</span>
                <div className="w-10 h-40 bg-coal/60 border border-border/60 flex items-end">
                  <div
                    className={`w-full ${t.color} transition-[height] duration-700 ease-out`}
                    style={{ height: `${Math.round((t.wins / maxWins) * 100)}%` }}
                  />
                </div>
                <span className="text-[10px] font-mono uppercase tracking-widest text-off-white text-center">
                  {t.label}
                </span>
                <span className="text-[10px] font-mono uppercase tracking-widest text-muted-foreground text-center">
                  {t.sub} • {pct(t.wins)}%
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>

      <MapsCarousel maps={data.maps} />

      <section className="grid lg:grid-cols-12 gap-6 items-stretch [&>div]:min-w-0">
        <div className="lg:col-span-4 bg-card/60 border border-border rounded-sm p-6 flex flex-col">
          <h2 className="text-xl">Conquistas</h2>
          <p className="text-sm text-muted-foreground italic mb-6">Quem mais garantiu bandeiras para a vitória.</p>
          {data.conquerors.length > 0 ? (
            <table className="w-full text-sm">
              <thead>
                <tr className="text-[10px] font-mono uppercase tracking-widest text-muted-foreground border-b border-border">
                  <th className="text-left py-2">#</th>
                  <th className="text-left py-2">Jogador</th>
                  <th className="text-right py-2">Qtd</th>
                </tr>
              </thead>
              <tbody>
                {data.conquerors.map((c, i) => (
                  <tr key={c.nickname} className="border-b border-border/40">
                    <td className="py-2 font-mono text-muted-foreground">{i + 1}</td>
                    <td className="py-2 text-off-white">{c.nickname}</td>
                    <td className="py-2 text-right font-mono text-sand">{c.qty}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p className="font-mono text-xs text-muted-foreground">Nenhum conquistador nesta noite.</p>
          )}
        </div>

        <div className="lg:col-span-8 bg-card/60 border border-border rounded-sm p-6 flex flex-col">
          <h2 className="text-xl">Humilhações</h2>
          <p className="text-sm text-muted-foreground italic mb-6">Pá, faca e soco também fazem história.</p>
          {data.humiliations.total > 0 ? (
            <div className="overflow-x-auto no-scrollbar">
              <table className="w-full text-xs min-w-[18rem]">
                <thead>
                  <tr className="text-[10px] font-mono uppercase tracking-widest text-muted-foreground border-b border-border">
                    <th className="text-left py-2 pr-2" />
                    {data.humiliations.victims.map((v) => (
                      <th key={v} className="text-right py-2 px-1 font-normal">
                        {v}
                      </th>
                    ))}
                    <th className="text-right py-2 pl-2">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {data.humiliations.attackers.map((a) => (
                    <tr key={a} className="border-b border-border/40">
                      <td className="py-2 pr-2 text-off-white whitespace-nowrap">{a}</td>
                      {data.humiliations.victims.map((v) => (
                        <td key={v} className="py-2 px-1 text-right font-mono text-sand">
                          {data.humiliations.matrix[a]?.[v] ?? ""}
                        </td>
                      ))}
                      <td className="py-2 pl-2 text-right font-mono text-burnt-red">
                        {data.humiliations.totalsByAttacker[a]}
                      </td>
                    </tr>
                  ))}
                  <tr>
                    <td className="py-2 pr-2 font-mono text-[10px] uppercase text-muted-foreground">Total</td>
                    {data.humiliations.victims.map((v) => (
                      <td key={v} className="py-2 px-1 text-right font-mono text-muted-foreground">
                        {data.humiliations.totalsByVictim[v]}
                      </td>
                    ))}
                    <td className="py-2 pl-2 text-right font-mono text-sand">{data.humiliations.total}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          ) : (
            <p className="font-mono text-xs text-muted-foreground">Nenhuma humilhação registrada nesta noite.</p>
          )}
        </div>
      </section>

      <section className="bg-card/60 border border-border rounded-sm p-6 min-w-0">
        <h2 className="text-xl">Rounds Vencidos</h2>
        <p className="text-sm text-muted-foreground italic mb-6">
          Como as vitórias foram construídas ao longo da noite.
        </p>
        {data.winSeries.length > 0 && data.winPlayers.length > 0 ? (
          <div className="h-[22rem]">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data.winSeries} margin={{ top: 4, right: 16, left: -16, bottom: 0 }}>
                <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" />
                <XAxis
                  dataKey="round"
                  tick={{ fontSize: 10, fill: "var(--muted-foreground)" }}
                  tickFormatter={(v) => `R${v}`}
                />
                <YAxis allowDecimals={false} tick={{ fontSize: 10, fill: "var(--muted-foreground)" }} />
                <Tooltip
                  contentStyle={{ background: "var(--card)", border: "1px solid var(--border)", fontSize: 12 }}
                  labelFormatter={(v) => `Round ${v}`}
                />
                <Legend wrapperStyle={{ fontSize: 10 }} />
                {data.winPlayers.map((p, i) => (
                  <Line
                    key={p}
                    type="monotone"
                    dataKey={p}
                    stroke={SERIES_COLORS[i % SERIES_COLORS.length]}
                    strokeWidth={2}
                    dot={false}
                  />
                ))}
              </LineChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <p className="font-mono text-xs text-muted-foreground">Nenhum round vencido registrado nesta noite.</p>
        )}
      </section>

      <RecapSection gameSessionId={data.session.id} />
    </div>
  );
}

/** Resenha da Noite — texto oficial aprovado no fechamento da noite. */
function RecapSection({ gameSessionId }: { gameSessionId: string }) {
  const [expanded, setExpanded] = useState(false);
  const recap = useQuery({
    queryKey: ["day-recap", gameSessionId],
    queryFn: () => fetchDayRecap(gameSessionId),
    staleTime: 5 * 60 * 1000,
  });

  if (!recap.data) return null;

  const blocks = recap.data.content.split("\n").filter((l) => l.trim().length > 0);
  const preview = blocks.find((l) => !l.startsWith("#")) ?? "";
  const visible = expanded ? blocks : [];

  return (
    <section className="bg-card/60 border border-border rounded-sm p-6 min-w-0">
      <div className="flex flex-wrap items-end justify-between gap-3 mb-4">
        <div>
          <h2 className="text-2xl">📰 Resenha da Noite</h2>
          <p className="text-sm text-muted-foreground italic">A crônica oficial desta noite do DEA.</p>
        </div>
        <span className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
          Versão {recap.data.recap_version}
        </span>
      </div>

      {!expanded && <p className="text-sm leading-relaxed text-off-white/90 line-clamp-4">{preview}</p>}

      {expanded && (
        <div className="space-y-3 max-w-3xl">
          {visible.map((line, i) =>
            line.startsWith("#") ? (
              <h3 key={i} className="text-lg text-sand pt-3">
                {line.replace(/^#+\s*/, "")}
              </h3>
            ) : (
              <p key={i} className="text-sm leading-relaxed text-off-white/90">
                {line.replace(/\*\*/g, "")}
              </p>
            ),
          )}
        </div>
      )}

      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        className="mt-4 font-mono text-[10px] uppercase tracking-widest text-sand border border-sand/40 rounded-sm px-3 py-2 hover:bg-sand/10 transition-colors"
      >
        {expanded ? "Recolher resenha" : "Ler a resenha completa"}
      </button>
    </section>
  );
}

function MapsCarousel({ maps }: { maps: DayData["maps"] }) {
  const trackRef = useRef<HTMLDivElement>(null);
  const scrollBy = (dir: 1 | -1) => {
    const el = trackRef.current;
    if (el) el.scrollBy({ left: dir * Math.max(el.clientWidth * 0.8, 320), behavior: "smooth" });
  };

  return (
    <section className="min-w-0">
      <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
        <div>
          <h2 className="text-2xl">Mapas da Noite</h2>
          <p className="text-sm text-muted-foreground italic">Os campos de batalha desta noite.</p>
        </div>
        <div className="flex items-center gap-3">
          <span className="font-mono text-[10px] uppercase tracking-widest text-sand">
            {maps.length} {maps.length === 1 ? "mapa jogado" : "mapas jogados"}
          </span>
          {maps.length > 1 && (
            <span className="hidden sm:flex items-center gap-1">
              <button
                type="button"
                onClick={() => scrollBy(-1)}
                aria-label="Mapas anteriores"
                className="p-1 border border-border rounded-sm text-muted-foreground hover:text-off-white hover:border-sand/50 transition-colors"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => scrollBy(1)}
                aria-label="Próximos mapas"
                className="p-1 border border-border rounded-sm text-muted-foreground hover:text-off-white hover:border-sand/50 transition-colors"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </span>
          )}
        </div>
      </div>

      <div ref={trackRef} className="flex gap-4 overflow-x-auto no-scrollbar snap-x snap-mandatory pb-1">
        {maps.map((m) => (
          <article
            key={m.map_session_id}
            className="group snap-start shrink-0 w-[16rem] bg-card/60 border border-border rounded-sm overflow-hidden transition-all hover:border-sand/40 hover:-translate-y-0.5"
          >
            <div className="h-28 bg-coal/80 military-grid relative overflow-hidden">
              {m.image_url ? (
                <img
                  src={m.image_url}
                  alt={m.name}
                  loading="lazy"
                  className="w-full h-full object-cover opacity-80 group-hover:opacity-100 transition-opacity"
                />
              ) : (
                <MapIcon className="absolute inset-0 m-auto w-8 h-8 text-military-green/30" />
              )}
              <span className="absolute top-1 left-2 font-mono text-[9px] text-sand/80">
                {String(m.sequence_number).padStart(2, "0")}
              </span>
            </div>
            <div className="p-4">
              <h3 className="text-lg text-off-white truncate">{m.name}</h3>
              {m.technical_name && (
                <p className="font-mono text-[10px] text-muted-foreground truncate">{m.technical_name}</p>
              )}
              <p className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground mb-3">
                {m.rounds} rounds
              </p>
              <div className="grid grid-cols-3 gap-2 text-center">
                <div>
                  <div className="font-mono text-sm text-military-green">{m.allies_wins}</div>
                  <div className="text-[9px] font-mono uppercase text-muted-foreground">Allies</div>
                </div>
                <div>
                  <div className="font-mono text-sm text-burnt-red">{m.axis_wins}</div>
                  <div className="text-[9px] font-mono uppercase text-muted-foreground">Axis</div>
                </div>
                <div>
                  <div className="font-mono text-sm text-sand">{m.draws}</div>
                  <div className="text-[9px] font-mono uppercase text-muted-foreground">Empates</div>
                </div>
              </div>
            </div>
          </article>
        ))}
      </div>

      <div className="mt-2 text-right">
        <Link
          to="/mapas"
          className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground hover:text-sand transition-colors"
        >
          Ver mapas em Mapas →
        </Link>
      </div>
    </section>
  );
}

type HeatKey =
  "victory" | "victory_bonus" | "captures" | "capblocks" | "kills" | "deaths" | "team_kills" | "kd" | "maps_played";

/** Mapa de calor por coluna: intensidade relativa ao mínimo/máximo da própria coluna. */
function heatStyle<T extends Record<HeatKey, number>>(
  rows: T[],
  key: HeatKey,
  row: T,
  bad: boolean,
): React.CSSProperties {
  const values = rows.map((r) => Number(r[key]) || 0);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const v = Number(row[key]) || 0;
  const t = max > min ? (v - min) / (max - min) : v > 0 ? 0.5 : 0;
  if (t === 0) return { color: "var(--muted-foreground)" };
  const base = bad ? "var(--color-burnt-red)" : "var(--color-military-green)";
  return {
    backgroundColor: `color-mix(in oklab, ${base} ${Math.round(15 + t * 70)}%, transparent)`,
    color: "var(--color-off-white)",
    fontWeight: t > 0.75 ? 600 : undefined,
  };
}
