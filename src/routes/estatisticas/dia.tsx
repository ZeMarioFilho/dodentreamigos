import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { zodValidator, fallback } from "@tanstack/zod-adapter";
import { z } from "zod";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import {
  Map as MapIcon,
  Swords,
  Target,
  ShieldAlert,
  Flag,
  Ban,
  Crown,
  Users,
  Trophy,
  Skull,
  LineChart as LineIcon,
} from "lucide-react";
import {
  fetchDayData,
  fetchDaySessions,
  type DayData,
  type DayPlayerRow,
  type DaySessionRef,
} from "@/lib/dea/day.queries";
import {
  ConquestsTable,
  EvolutionChart,
  HumiliationTable,
  MapCarousel,
  Panel,
  RankingTable,
  StatCard,
  TeamWins,
  StatsPageHeader,
  GRID_25_75,
  GRID_75_25,
  fmtKd,
  type RankColumn,
} from "@/components/stats/StatsBlocks";
import { MapDetailPanel } from "@/components/stats/MapDetailPanel";
import { Podium } from "@/components/stats/Podium";
import { PODIUM_SIZE, podiumDayLabel, podiumTop } from "@/lib/dea/podium";
import { dailyScore } from "@/lib/dea/period.rules";
import { fetchDayRecap } from "@/lib/dea/recap.queries";
import { DayPickerButton, TemporalNav } from "@/components/stats/TemporalNav";
import { NO_MATCHES_MESSAGE, PUBLIC_LABELS as L, findByDate, isValidKey, neighbors } from "@/lib/dea/temporal";

const searchSchema = z.object({
  session: fallback(z.string(), "").default(""),
  data: fallback(z.string(), "").default(""),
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

function ResultadosPorDia() {
  const navigate = useNavigate({ from: "/estatisticas/dia" });
  const { session: sessionParam, data: dateParam } = Route.useSearch();

  const sessionsQuery = useQuery({ queryKey: ["dea", "day", "sessions"], queryFn: fetchDaySessions });
  const sessions = sessionsQuery.data ?? [];
  const consolidated = useMemo(() => sessions.filter((s) => s.has_snapshot), [sessions]);

  const requestedDate = isValidKey("day", dateParam) ? dateParam : "";
  const current = requestedDate
    ? (findByDate(consolidated, requestedDate) ?? findByDate(sessions, requestedDate))
    : (consolidated.find((s) => s.id === sessionParam) ??
      sessions.find((s) => s.id === sessionParam) ??
      consolidated[0]);
  const selectedDate = current?.game_date ?? requestedDate;
  const noMatch = Boolean(requestedDate) && !current && !sessionsQuery.isLoading;

  const dayQuery = useQuery({
    queryKey: ["dea", "day", current?.id],
    queryFn: () => fetchDayData(current!),
    enabled: Boolean(current),
  });

  const index = current ? consolidated.findIndex((s) => s.id === current.id) : -1;
  let newer: DaySessionRef | undefined;
  let older: DaySessionRef | undefined;
  if (index >= 0) {
    newer = index > 0 ? consolidated[index - 1] : undefined;
    older = index < consolidated.length - 1 ? consolidated[index + 1] : undefined;
  } else if (selectedDate) {
    const n = neighbors(
      consolidated.map((s) => s.game_date),
      selectedDate,
    );
    newer = n.newer ? findByDate(consolidated, n.newer) : undefined;
    older = n.older ? findByDate(consolidated, n.older) : undefined;
  }
  const go = (s?: DaySessionRef) => s && navigate({ search: { session: s.id, data: "" } });
  const pickDate = (iso: string) => navigate({ search: { session: "", data: iso } });

  return (
    <div className="min-w-0">
      <StatsPageHeader
        eyebrow="Estatísticas"
        title="Resultados por Dia"
        subtitle="Uma noite de jogo. Muitas histórias."
      >
        {selectedDate && (
          <TemporalNav
            prevLabel="Noite anterior"
            nextLabel="Próxima noite"
            onPrev={older ? () => go(older) : undefined}
            onNext={newer ? () => go(newer) : undefined}
            picker={
              <DayPickerButton
                value={selectedDate}
                markedDates={consolidated.map((s) => s.game_date)}
                onSelect={pickDate}
              />
            }
            sublabel={
              current
                ? `${weekday(current.game_date)}${clockRange(current) ? ` • ${clockRange(current)}` : ""}`
                : weekday(selectedDate)
            }
          />
        )}
      </StatsPageHeader>

      {sessionsQuery.isLoading && <p className="font-mono text-sm text-muted-foreground">Carregando noites...</p>}

      {!sessionsQuery.isLoading && consolidated.length === 0 && (
        <EmptyState title="Não há noites de jogo disponíveis." />
      )}

      {noMatch && <EmptyState title={NO_MATCHES_MESSAGE} />}

      {current && dayQuery.isLoading && (
        <p className="font-mono text-sm text-muted-foreground">Abrindo o arquivo desta noite...</p>
      )}

      {current && dayQuery.isError && <EmptyState title="Não foi possível carregar esta noite." />}

      {current && !current.has_snapshot && !dayQuery.isLoading && (
        <EmptyState title="Estatísticas desta noite ainda estão sendo reconstruídas." />
      )}

      {dayQuery.data && current?.has_snapshot && <DayReport data={dayQuery.data} date={current.game_date} />}
    </div>
  );
}

function EmptyState({ title }: { title: string }) {
  return (
    <div className="border border-dashed border-border bg-card/40 rounded-sm p-12 text-center">
      <ShieldAlert className="w-10 h-10 text-heat-bad/60 mx-auto mb-4" />
      <p className="text-off-white text-lg italic">{title}</p>
    </div>
  );
}

const DAY_COLUMNS: RankColumn<DayPlayerRow>[] = [
  { key: "points", label: "Pontos", value: (p) => p.ranking_points ?? 0, heat: "gold" },
  { key: "victory", label: "Vitória", value: (p) => p.victory },
  { key: "vb", label: "V.Bônus", value: (p) => p.victory_bonus },
  { key: "cap", label: "Bandeiras", value: (p) => p.captures },
  { key: "blk", label: "Bloqueios", value: (p) => p.capblocks },
  { key: "kills", label: L.kills, value: (p) => p.kills },
  { key: "deaths", label: L.deaths, value: (p) => p.deaths, heat: "bad" },
  { key: "tk", label: L.teamKills, tip: L.teamKillsTip, value: (p) => p.team_kills, heat: "bad" },
  { key: "kd", label: "K/D", value: (p) => p.kd, format: fmtKd },
  { key: "maps", label: "Mapas", value: (p) => p.maps_played },
  {
    key: "score",
    label: L.score,
    tip: "Pontuação =\n((Vitórias + Vitória Bônus) × 1000)\n+ Bandeiras + Bloqueios",
    value: (p) => dailyScore(p),
    heat: "gold",
    strong: true,
  },
];

function DayReport({ data, date }: { data: DayData; date: string }) {
  const [selectedMap, setSelectedMap] = useState<string | null>(null);
  const allies = data.teams.find((t) => t.team === "allies")?.rounds_won ?? 0;
  const axis = data.teams.find((t) => t.team === "axis")?.rounds_won ?? 0;
  const mapSel = data.maps.find((m) => m.map_session_id === selectedMap);

  return (
    <div className="space-y-6">
      <Podium
        eyebrow="Estatísticas · Por Dia"
        label={podiumDayLabel(date)}
        items={podiumTop(data.players, PODIUM_SIZE.day, (p, i) => p.ranking_position ?? i + 1)}
      />
      <section className="grid grid-cols-2 sm:grid-cols-4 2xl:grid-cols-8 gap-3">
        <StatCard label="Mapas" value={data.totals.maps} icon={MapIcon} />
        <StatCard label={L.rounds} value={data.totals.rounds} icon={Swords} />
        <StatCard label="Jogadores" value={data.players.length} icon={Users} />
        <StatCard label={L.kills} value={data.totals.kills} icon={Target} heat="good" />
        <StatCard
          label={L.teamKills}
          value={data.totals.team_kills}
          icon={ShieldAlert}
          heat="bad"
          tip={L.teamKillsTip}
        />
        <StatCard label="Bandeiras" value={data.totals.captures} icon={Flag} />
        <StatCard label="Bloqueios" value={data.totals.capblocks} icon={Ban} />
        <StatCard label="Conquistas" value={data.totals.conquests} icon={Crown} heat="gold" />
      </section>

      <Panel icon={Trophy} title="Ranking da Noite" subtitle="Pontuação, desempenho e consistência.">
        <RankingTable
          rows={data.players}
          rowKey={(p) => p.player_id}
          identity={(p) => p.identity}
          position={(p, i) => p.ranking_position ?? i + 1}
          columns={DAY_COLUMNS}
        />
      </Panel>

      <Panel
        icon={MapIcon}
        title="Mapas da Noite"
        subtitle="Clique em um mapa para ver as estatísticas dele nesta noite."
        actions={
          <span className="font-mono text-[10px] uppercase tracking-widest text-heat-gold">
            {data.maps.length} {data.maps.length === 1 ? "mapa jogado" : "mapas jogados"}
          </span>
        }
      >
        <MapCarousel
          selectedId={selectedMap}
          onSelect={(id) => setSelectedMap((cur) => (cur === id ? null : id))}
          items={data.maps.map((m) => ({
            id: m.map_session_id,
            badge: String(m.sequence_number),
            name: m.name,
            code: m.code,
            imageUrl: m.image_url,
            stats: [
              { label: "Jogadores", value: m.players, heat: "gold" },
              { label: L.rounds, value: m.rounds },
              { label: "Allies", value: m.allies_wins, heat: "good" },
              { label: "Axis", value: m.axis_wins, heat: "bad" },
            ],
          }))}
        />
        {mapSel && (
          <MapDetailPanel
            title={`${mapSel.name} nesta noite`}
            mapSessionIds={[mapSel.map_session_id]}
            matchesFor={{ mapName: mapSel.name, mapSessionId: mapSel.map_session_id }}
            onClose={() => setSelectedMap(null)}
          />
        )}
      </Panel>

      <div className={GRID_25_75}>
        <Panel
          icon={Swords}
          title="Vitórias por Equipe"
          subtitle="Distribuição das partidas vencidas entre Aliados e Eixo."
        >
          <TeamWins allies={allies} axis={axis} />
        </Panel>
        <Panel
          icon={LineIcon}
          title={L.roundsWon}
          subtitle="Quantidade acumulada de partidas vencidas ao longo da noite."
        >
          {data.winSeries.length > 0 && data.winPlayers.length > 0 ? (
            <EvolutionChart data={data.winSeries} xKey="round" series={data.winPlayers} xFormat={(v) => `P${v}`} />
          ) : (
            <p className="font-mono text-xs text-muted-foreground">Nenhuma partida vencida registrada nesta noite.</p>
          )}
        </Panel>
      </div>

      <div className={GRID_75_25}>
        <Panel
          icon={Skull}
          title="Humilhações da Noite"
          subtitle="Quantas vezes cada jogador humilhou cada adversário (pá, faca e soco)."
        >
          <HumiliationTable m={data.humiliations} empty="Nenhuma humilhação registrada nesta noite." />
        </Panel>
        <Panel
          icon={Crown}
          title="Conquistas da Noite"
          subtitle="Vezes em que cada jogador garantiu a vitória do time."
        >
          <ConquestsTable rows={data.conquerors} empty="Nenhum conquistador nesta noite." />
        </Panel>
      </div>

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
    <section className="bg-stats-panel border border-border/80 rounded-sm p-4 sm:p-6 min-w-0">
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
