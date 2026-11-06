import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Ban,
  CalendarDays,
  Crown,
  Flag,
  Map as MapIcon,
  ShieldAlert,
  Swords,
  Target,
  Users,
  Trophy,
  Skull,
  FileText,
  LineChart as LineIcon,
} from "lucide-react";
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
  fmtDec,
  fmtKd,
  type RankColumn,
} from "@/components/stats/StatsBlocks";
import { MapDetailPanel } from "@/components/stats/MapDetailPanel";
import { Podium } from "@/components/stats/Podium";
import { PODIUM_SIZE, podiumMonthLabel, podiumTop } from "@/lib/dea/podium";
import { MonthPickerButton, TemporalNav, YearPickerSelect } from "@/components/stats/TemporalNav";
import type { PeriodData, PeriodKind, PeriodPlayerRow } from "@/lib/dea/period.queries";
import { getPublicPeriodData, getPublicPeriodRefs } from "@/lib/dea/period.functions";
import { PUBLIC_CLASSIFICATION_POLLING, periodQueryKeys } from "@/lib/dea/period.cache";
import { NO_MATCHES_MESSAGE, PUBLIC_LABELS as L, isValidKey, neighbors } from "@/lib/dea/temporal";

interface PeriodDashboardProps {
  kind: PeriodKind;
  requestedPeriod: string;
  onPeriodChange: (value: string) => void;
}

export function PeriodDashboard({ kind, requestedPeriod, onPeriodChange }: PeriodDashboardProps) {
  const refsQuery = useQuery({
    queryKey: periodQueryKeys.refs(kind),
    queryFn: () => getPublicPeriodRefs({ data: { kind } }),
    ...PUBLIC_CLASSIFICATION_POLLING,
  });
  const refs = refsQuery.data ?? [];
  const keys = useMemo(() => refs.map((r) => r.key), [refs]);
  const selectedKey = isValidKey(kind, requestedPeriod) ? requestedPeriod : refs[0]?.key;
  const current = useMemo(() => refs.find((item) => item.key === selectedKey), [refs, selectedKey]);
  const dataQuery = useQuery({
    queryKey: periodQueryKeys.data(kind, current?.key),
    queryFn: () => getPublicPeriodData({ data: { kind, key: current?.key ?? "" } }),
    enabled: Boolean(current),
    ...PUBLIC_CLASSIFICATION_POLLING,
  });
  const { newer, older } = selectedKey ? neighbors(keys, selectedKey) : { newer: undefined, older: undefined };
  const title = kind === "month" ? "Resultados por Mês" : "Resultados por Ano";
  const scope = kind === "month" ? "mensal" : "anual";

  return (
    <div className="min-w-0">
      <StatsPageHeader
        eyebrow="Arquivo consolidado"
        icon={CalendarDays}
        title={title}
        subtitle="Cada noite conta uma parte da história."
      >
        {selectedKey && (
          <TemporalNav
            prevLabel={`Período ${scope} anterior`}
            nextLabel={`Próximo período ${scope}`}
            onPrev={older ? () => onPeriodChange(older) : undefined}
            onNext={newer ? () => onPeriodChange(newer) : undefined}
            picker={
              kind === "month" ? (
                <MonthPickerButton value={selectedKey} availableKeys={keys} onSelect={onPeriodChange} />
              ) : (
                <YearPickerSelect value={selectedKey} availableKeys={keys} onSelect={onPeriodChange} />
              )
            }
            sublabel={
              current
                ? `${current.sessions} ${current.sessions === 1 ? "noite consolidada" : "noites consolidadas"}`
                : "Sem partidas"
            }
          />
        )}
      </StatsPageHeader>
      {refsQuery.isLoading && <p className="font-mono text-sm text-muted-foreground">Carregando períodos...</p>}
      {!refsQuery.isLoading && refs.length === 0 && <EmptyPeriod text="Nenhum período consolidado disponível." />}
      {!refsQuery.isLoading && refs.length > 0 && selectedKey && !current && <EmptyPeriod text={NO_MATCHES_MESSAGE} />}
      {current && dataQuery.isLoading && (
        <p className="font-mono text-sm text-muted-foreground">Montando o arquivo do período...</p>
      )}
      {dataQuery.isError && !dataQuery.data && <EmptyPeriod text="Não foi possível carregar este período." />}
      {current && dataQuery.data && (
        <>
          <FreshnessNote
            isRefetchError={dataQuery.isRefetchError}
            dataUpdatedAt={dataQuery.dataUpdatedAt}
          />
          <PeriodReport data={dataQuery.data} />
        </>
      )}
    </div>
  );
}

/** Horário da última atualização bem-sucedida e aviso explícito quando a
 * revalidação falha e os dados exibidos são antigos (cache). */
function FreshnessNote({ isRefetchError, dataUpdatedAt }: { isRefetchError: boolean; dataUpdatedAt: number }) {
  if (!dataUpdatedAt) return null;
  const hora = new Date(dataUpdatedAt).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  if (isRefetchError) {
    return (
      <p className="mb-4 border border-burnt-red/40 bg-burnt-red/10 rounded-sm px-3 py-2 font-mono text-[11px] uppercase tracking-widest text-burnt-red">
        Não foi possível confirmar a atualização — exibindo dados das {hora}.
      </p>
    );
  }
  return (
    <p className="mb-4 font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
      Atualizado às {hora}
    </p>
  );
}

function EmptyPeriod({ text }: { text: string }) {
  return (
    <div className="border border-dashed border-border bg-card/40 rounded-sm p-12 text-center text-muted-foreground">
      {text}
    </div>
  );
}

/** Selo de origem do resultado: oficial publicado × provisório (dinâmico).
 * Resultado provisório nunca é apresentado como classificação oficial. */
function SourceBadge({ source, kind }: { source: PeriodData["source"]; kind: PeriodKind }) {
  if (source.type === "official") {
    return (
      <p className="border border-military-green/50 bg-military-green/10 rounded-sm px-3 py-2 font-mono text-[11px] uppercase tracking-widest text-sand">
        Classificação oficial publicada · versão {source.version}
      </p>
    );
  }
  const motivo =
    source.reason === "open"
      ? "mês em andamento"
      : source.reason === "reopened"
        ? "mês reaberto"
        : source.reason === "legacy"
          ? "apuração dinâmica"
          : "apuração dinâmica do ano";
  return (
    <p className="border border-dashed border-sand/40 bg-card/40 rounded-sm px-3 py-2 font-mono text-[11px] uppercase tracking-widest text-sand">
      Classificação provisória — {kind === "month" ? motivo : "apuração dinâmica do ano"} · sujeita a fechamento
    </p>
  );
}

function periodColumns(kind: PeriodKind): RankColumn<PeriodPlayerRow>[] {
  const scope = kind === "month" ? "mês" : "ano";
  const cols: RankColumn<PeriodPlayerRow>[] = [
    { key: "points", label: "Pontos", value: (p) => p.ranking_points, heat: "gold" },
    { key: "nights", label: "Noites", value: (p) => p.nights },
    { key: "victory", label: "Vitória", value: (p) => p.victory },
    { key: "vb", label: "V.Bônus", value: (p) => p.victory_bonus },
    { key: "cap", label: "Bandeiras", value: (p) => p.captures },
    { key: "blk", label: "Bloqueios", value: (p) => p.capblocks },
    { key: "kills", label: L.kills, value: (p) => p.kills },
    { key: "deaths", label: L.deaths, value: (p) => p.deaths, heat: "bad" },
    { key: "tk", label: L.teamKills, tip: L.teamKillsTip, value: (p) => p.team_kills, heat: "bad" },
    { key: "kd", label: "K/D", value: (p) => p.kd, format: fmtKd },
    { key: "maps", label: kind === "year" ? "Mapas Jogados" : "Mapas", value: (p) => p.maps_played },
  ];
  if (kind === "year") {
    cols.push({
      key: "avg",
      label: "Média Pts/Noite",
      tip: "Média de Pontos por Noite =\nPontos ÷ Noites\n\nPontos = total de pontos oficiais conquistados no ano.\nNoites = noites em que o jogador participou.",
      value: (p) => p.points_avg,
      format: fmtDec,
      heat: "gold",
    });
  }
  return cols;
}

function PeriodReport({ data }: { data: PeriodData }) {
  const [selectedMap, setSelectedMap] = useState<string | null>(null);
  const month = data.kind === "month";
  const suffix = month ? "do Mês" : "do Ano";
  const allies = data.teams.find((team) => team.team === "allies")?.rounds_won ?? 0;
  const axis = data.teams.find((team) => team.team === "axis")?.rounds_won ?? 0;
  const mapSel = data.maps.find((m) => m.map_id === selectedMap);
  const columns = useMemo(() => periodColumns(data.kind), [data.kind]);
  // Empates absolutos identificados no SERVIDOR, no mesmo runtime que montou
  // o ranking; o navegador apenas exibe, sem recalcular o comparador.
  const absoluteTies = new Set(data.absoluteTiePlayerIds);

  return (
    <div className="space-y-6">
      <SourceBadge source={data.source} kind={data.kind} />
      <Podium
        eyebrow={month ? "Estatísticas · Por Mês" : "Estatísticas · Por Ano"}
        label={month ? podiumMonthLabel(data.period.key) : data.period.key}
        items={podiumTop(data.players, PODIUM_SIZE[data.kind], (_, i) => i + 1).map(({ row, position }) => ({
          row: { ...row, points: row.ranking_points },
          position,
        }))}
      />
      <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 2xl:grid-cols-9 gap-3">
        <StatCard label="Noites" value={data.totals.nights} icon={CalendarDays} />
        <StatCard
          label="Mapas"
          value={data.totals.maps}
          icon={MapIcon}
          tip={`Total de mapas jogados no ${month ? "mês" : "ano"}, incluindo repetições.`}
        />
        <StatCard label={L.rounds} value={data.totals.rounds} icon={Swords} />
        <StatCard label="Jogadores" value={data.totals.players} icon={Users} />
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

      <Panel
        icon={Trophy}
        title={`Ranking ${suffix}`}
        subtitle="Pontuação, desempenho e consistência ao longo das noites."
      >
        <RankingTable
          rows={data.players}
          rowKey={(p) => p.player_id}
          identity={(p) => p.identity}
          position={(_, i) => i + 1}
          columns={columns}
          annotation={(p) =>
            absoluteTies.has(p.player_id) ? (
              <span
                className="block mt-0.5 text-[9px] font-mono uppercase tracking-widest text-sand"
                title="Empate absoluto: todos os critérios oficiais iguais. A ordem de apresentação segue a sequência oficial do montador, sem critério adicional."
              >
                [Empate absoluto]
              </span>
            ) : null
          }
        />
      </Panel>

      <Panel
        icon={MapIcon}
        title={`Mapas ${suffix}`}
        subtitle={`Do mais jogado ao menos jogado. Clique para ver as estatísticas do mapa neste ${month ? "mês" : "ano"}.`}
      >
        {data.maps.length ? (
          <MapCarousel
            selectedId={selectedMap}
            onSelect={(id) => setSelectedMap((cur) => (cur === id ? null : id))}
            items={data.maps.map((m, i) => ({
              id: m.map_id,
              badge: String(i + 1),
              name: m.name,
              code: m.code,
              imageUrl: m.image_url,
              stats: [
                { label: "Jogado", value: m.sessions, heat: "gold" },
                { label: L.rounds, value: m.rounds },
                { label: "Allies", value: m.allies_wins, heat: "good" },
                { label: "Axis", value: m.axis_wins, heat: "bad" },
              ],
            }))}
          />
        ) : (
          <p className="font-mono text-xs text-muted-foreground">Nenhum mapa consolidado neste período.</p>
        )}
        {mapSel && (
          <MapDetailPanel
            title={`${mapSel.name} em ${data.period.label}`}
            mapSessionIds={mapSel.map_session_ids}
            monthly={month ? { month: data.period.key, mapId: mapSel.map_id, source: data.source } : undefined}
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
          title="Evolução de Pontos"
          subtitle={
            month
              ? "Evolução acumulada dos pontos de ranking noite a noite."
              : "Evolução acumulada dos pontos de ranking mês a mês."
          }
        >
          {data.seriesPlayers.length > 0 ? (
            <EvolutionChart data={data.pointsSeries} xKey="label" series={data.seriesPlayers} />
          ) : (
            <p className="font-mono text-xs text-muted-foreground">Sem pontos oficiais neste período.</p>
          )}
        </Panel>
      </div>

      <div className={GRID_75_25}>
        <Panel
          icon={Skull}
          title={`Humilhações ${suffix}`}
          subtitle="Quantas vezes cada jogador humilhou cada adversário (pá, faca e soco)."
        >
          <HumiliationTable m={data.humiliations} empty="Nenhuma humilhação registrada neste período." />
        </Panel>
        <Panel
          icon={Crown}
          title={`Conquistas ${suffix}`}
          subtitle="Vezes em que cada jogador garantiu a vitória do time."
        >
          <ConquestsTable rows={data.conquerors} empty="Nenhum conquistador neste período." />
        </Panel>
      </div>

      {month && (
        <Panel
          icon={FileText}
          title="Resenha do Mês"
          subtitle="Momentos marcantes, histórias e curiosidades deste mês."
        >
          <p className="font-mono text-xs text-muted-foreground">
            A resenha do mês será publicada depois do fechamento mensal.
          </p>
        </Panel>
      )}
    </div>
  );
}
