import { Link } from "@tanstack/react-router";
import { ChevronDown } from "lucide-react";
import { useQueries, useQuery } from "@tanstack/react-query";
import {
  Award,
  Ban,
  Crown,
  Flag,
  Frown,
  Gamepad2,
  Hand,
  Medal,
  Percent,
  ShieldAlert,
  Skull,
  Sparkles,
  Star,
  Target,
  ThumbsDown,
  Trophy,
  type LucideIcon,
} from "lucide-react";
import { RankingList } from "@/components/stats/RankingList";
import { PlayerIdentity } from "@/components/stats/PlayerIdentity";
import { formatMonthKey, MONTH_NAMES_PT } from "@/lib/dea/temporal";
import { getPublicPeriodData, getPublicPeriodRefs } from "@/lib/dea/period.functions";
import { PUBLIC_CLASSIFICATION_POLLING, periodQueryKeys } from "@/lib/dea/period.cache";
import {
  fetchAllHumiliations,
  fetchAllTimeRows,
  fetchHistoryRows,
  fetchMapKdRows,
  fetchYearRows,
} from "@/lib/dea/rankings.queries";
import {
  ALL_TIME,
  buildHistoryRanking,
  filterByPeriod,
  filterMapKdByPeriod,
  rankingPeriodLabel,
  type RankingPeriod,
  buildMapKdRanking,
  buildMonthlyChampions,
  buildYearRanking,
  needsHumiliations,
  recentMonths,
  type RankingDef,
  type RankingEntry,
} from "@/lib/dea/rankings.rules";

const BASE_ICONS: Record<string, LucideIcon> = {
  geral: Award,
  venceu: Trophy,
  perdeu: ThumbsDown,
  bandeiras: Flag,
  bloqueios: Ban,
  kd: Percent,
  matou: Target,
  morreu: Skull,
  "matou-amigo": ShieldAlert,
  conquistou: Crown,
  humilhou: Hand,
  humilhado: Frown,
  "lider-da-noite": Medal,
  partidas: Gamepad2,
  destaque: Sparkles,
  "pontos-por-noite": Star,
  "vitorias-por-mapa": Trophy,
  "derrotas-por-mapa": ThumbsDown,
};
export const rankingIcon = (slug: string): LucideIcon =>
  BASE_ICONS[slug] ?? BASE_ICONS[slug.replace(/-por-mapa$/, "")] ?? Award;

const MAP_KD = "kd-por-mapa";

/**
 * Consultas compartilhadas (uma por fonte, reaproveitadas por todos os cards).
 * Um único período (ano ou histórico completo) vale para todos os rankings,
 * exceto "Campeões dos últimos meses". Sem período pedido, vale o ano mais recente.
 */
export function useRankingSources(defs: RankingDef[], requestedPeriod?: string) {
  const needOfficial = defs.some((d) => d.scope === "year");
  const needHist = defs.some((d) => d.scope !== "year" && d.slug !== MAP_KD);
  const needMapKd = defs.some((d) => d.slug === MAP_KD);
  const needHum = defs.some((d) => needsHumiliations(d.slug));
  const refs = useQuery({
    queryKey: periodQueryKeys.refs("year"),
    queryFn: () => getPublicPeriodRefs({ data: { kind: "year" } }),
    ...PUBLIC_CLASSIFICATION_POLLING,
  });
  const keys = (refs.data ?? []).map((r) => r.key);
  const period: RankingPeriod | undefined =
    requestedPeriod === ALL_TIME
      ? ALL_TIME
      : requestedPeriod && keys.includes(requestedPeriod)
        ? requestedPeriod
        : refs.isSuccess
          ? (keys[0] ?? ALL_TIME)
          : undefined;
  const isYear = !!period && period !== ALL_TIME;
  const yearQ = useQuery({
    queryKey: periodQueryKeys.rankingsYear(isYear ? period : undefined),
    queryFn: () => fetchYearRows(period!),
    enabled: needOfficial && isYear,
    ...PUBLIC_CLASSIFICATION_POLLING,
  });
  const allQ = useQuery({
    queryKey: periodQueryKeys.rankingsAllTime(),
    queryFn: fetchAllTimeRows,
    enabled: needOfficial && period === ALL_TIME,
    ...PUBLIC_CLASSIFICATION_POLLING,
  });
  const histQ = useQuery({
    queryKey: periodQueryKeys.rankingsHistory(),
    queryFn: fetchHistoryRows,
    enabled: needHist,
    ...PUBLIC_CLASSIFICATION_POLLING,
  });
  const humQ = useQuery({
    queryKey: periodQueryKeys.rankingsHumiliations(),
    queryFn: fetchAllHumiliations,
    enabled: needHum,
    ...PUBLIC_CLASSIFICATION_POLLING,
  });

  const mapKdQ = useQuery({
    queryKey: periodQueryKeys.rankingsMapKd(),
    queryFn: fetchMapKdRows,
    enabled: needMapKd,
    ...PUBLIC_CLASSIFICATION_POLLING,
  });

  function state(def: RankingDef): {
    loading: boolean;
    failed: boolean;
    noData: boolean;
    entries: RankingEntry[];
  } {
    if (!period)
      return { loading: refs.isLoading, failed: refs.isError, noData: false, entries: [] };
    if (def.scope === "year") {
      const q = period === ALL_TIME ? allQ : yearQ;
      const entries = q.data ? buildYearRanking(def.slug, q.data) : [];
      return { loading: q.isLoading, failed: q.isError, noData: false, entries };
    }
    if (def.slug === MAP_KD) {
      return {
        loading: mapKdQ.isLoading,
        failed: mapKdQ.isError,
        noData: false,
        entries: mapKdQ.data ? buildMapKdRanking(filterMapKdByPeriod(period, mapKdQ.data)) : [],
      };
    }
    const hum = needsHumiliations(def.slug);
    const loading = histQ.isLoading || (hum && humQ.isLoading);
    const failed = histQ.isError || (hum && humQ.isError);
    let entries: RankingEntry[] = [];
    if (histQ.data && (!hum || humQ.data) && def.scope !== "recent") {
      const scoped = filterByPeriod(period, histQ.data, humQ.data ?? []);
      entries = buildHistoryRanking(def.slug, scoped.nights, scoped.hum);
    }
    return { loading, failed, noData: false, entries };
  }
  return { period, keys, state, histRows: histQ.data };
}

export function periodLabel(def: RankingDef, period: RankingPeriod | undefined) {
  if (def.scope === "recent") return "Últimos 5 meses";
  return period ? rankingPeriodLabel(period) : "…";
}

/** Seletor único de período da página de Rankings. */
export function RankingPeriodSelect({
  value,
  years,
  onSelect,
}: {
  value: RankingPeriod | undefined;
  years: string[];
  onSelect: (period: RankingPeriod) => void;
}) {
  if (!value) return null;
  return (
    <label className="inline-flex items-center gap-3">
      <span className="text-[10px] font-mono uppercase tracking-widest text-muted-foreground">
        Período
      </span>
      <span className="relative inline-flex items-center">
        <select
          aria-label="Escolher período dos rankings"
          value={value}
          onChange={(e) => onSelect(e.target.value)}
          className="appearance-none bg-card pr-7 pl-3 py-1.5 rounded-sm border border-border hover:border-sand/40 font-mono text-sm text-off-white cursor-pointer focus:outline-none"
        >
          {years.map((y) => (
            <option key={y} value={y} className="bg-coal">
              {rankingPeriodLabel(y)}
            </option>
          ))}
          <option value={ALL_TIME} className="bg-coal">
            {rankingPeriodLabel(ALL_TIME)}
          </option>
        </select>
        <ChevronDown className="pointer-events-none absolute right-2 w-4 h-4 text-sand" />
      </span>
    </label>
  );
}

export function RankingGrid({
  defs,
  period: requested,
  onPeriodChange,
}: {
  defs: RankingDef[];
  period?: string;
  onPeriodChange?: (period: RankingPeriod) => void;
}) {
  const src = useRankingSources(defs, requested);
  const year = src.period;
  return (
    <div className="space-y-6">
      {onPeriodChange && (
        <RankingPeriodSelect value={src.period} years={src.keys} onSelect={onPeriodChange} />
      )}
      <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-6">
        {defs.map((def) => {
          const s = src.state(def);
          if (def.scope === "recent") {
            return (
              <RankingCard
                key={def.slug}
                def={def}
                year={year}
                loading={false}
                failed={false}
                noData={false}
                entries={[]}
                custom={<MonthlyChampions />}
              />
            );
          }
          return (
            <RankingCard
              key={def.slug}
              def={def}
              year={year}
              {...s}
              entries={s.entries.slice(0, 5)}
            />
          );
        })}
      </div>
    </div>
  );
}

export function RankingStatus({
  loading,
  failed,
  empty,
}: {
  loading: boolean;
  failed: boolean;
  empty: boolean;
}) {
  if (loading) return <p className="p-4 font-mono text-xs text-muted-foreground">Carregando…</p>;
  if (failed)
    return (
      <p className="p-4 font-mono text-xs text-burnt-red">
        Não foi possível carregar este ranking.
      </p>
    );
  if (empty)
    return (
      <p className="p-4 font-mono text-xs text-muted-foreground">
        Ainda não há dados para este ranking.
      </p>
    );
  return null;
}

export const MONTH_STATUS_LABEL = {
  current: "Em andamento",
  closed: "Fechado",
  nodata: "Sem dados disponíveis",
} as const;

/** Mês/ano abreviado para a coluna à direita do card de campeões (ex.: "Outubro/26"). */
function formatMonthShort(key: string) {
  const year = key.slice(0, 4);
  const idx = Number(key.slice(5, 7)) - 1;
  return `${MONTH_NAMES_PT[idx] ?? key}/${year.slice(2)}`;
}

/** Classificação oficial de Resultados por Mês (mesmas consultas e cache da tela mensal). */
/** Meses com noites consolidadas (chaves AAAA-MM). */
export function useMonthRefs() {
  return useQuery({
    queryKey: periodQueryKeys.refs("month"),
    queryFn: () => getPublicPeriodRefs({ data: { kind: "month" } }),
    ...PUBLIC_CLASSIFICATION_POLLING,
  });
}

export function useMonthlyChampions(months: string[] = recentMonths()) {
  const refs = useMonthRefs();
  const available = new Set((refs.data ?? []).map((r) => r.key));
  const qs = useQueries({
    queries: months.map((m) => ({
      queryKey: periodQueryKeys.data("month", m),
      queryFn: () => getPublicPeriodData({ data: { kind: "month", key: m } }),
      enabled: refs.isSuccess && available.has(m),
      ...PUBLIC_CLASSIFICATION_POLLING,
    })),
  });
  const loading = refs.isLoading || qs.some((q, i) => available.has(months[i]!) && q.isLoading);
  const failed = refs.isError || qs.some((q) => q.isError);
  const official = Object.fromEntries(months.map((m, i) => [m, qs[i]?.data?.players ?? null]));
  return { loading, failed, data: buildMonthlyChampions(months, official, recentMonths(new Date(), 1)[0]) };
}

/** Uma linha por mês (mais recente primeiro) com o campeão oficial. */
export function MonthlyChampions() {
  const { loading, failed, data } = useMonthlyChampions();
  if (loading || failed) return <RankingStatus loading={loading} failed={failed} empty={false} />;
  return (
    <ol className="divide-y divide-border/50">
      {data.map((m) => (
        <li key={m.month} className="px-4 py-2.5 min-w-0">
          {m.champion ? (
            <div className="flex items-start gap-3 min-w-0">
              <div className="flex-1 min-w-0">
                <PlayerIdentity identity={m.champion.identity} />
              </div>
              <div className="shrink-0 flex items-center gap-2 pt-1">
                {m.status === "current" && (
                  <span className="text-[6px] font-mono uppercase tracking-widest text-sand whitespace-nowrap">
                    [Em andamento]
                  </span>
                )}
                <span
                  className="font-mono text-sm text-sand tabular-nums whitespace-nowrap"
                  title="Mês do campeão"
                >
                  {formatMonthShort(m.month)}
                </span>
              </div>
            </div>
          ) : (
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm text-off-white">{formatMonthKey(m.month)}</span>
              <span className="text-[10px] font-mono uppercase tracking-widest text-muted-foreground">
                {MONTH_STATUS_LABEL[m.status]}
              </span>
            </div>
          )}
        </li>
      ))}
    </ol>
  );
}

function RankingCard({
  def,
  year,
  loading,
  failed,
  noData,
  entries,
  custom,
}: {
  def: RankingDef;
  year: string | undefined;
  loading: boolean;
  failed: boolean;
  noData: boolean;
  entries: RankingEntry[];
  custom?: React.ReactNode;
}) {
  const Icon = rankingIcon(def.slug);
  const status = (
    <RankingStatus loading={loading} failed={failed} empty={noData || entries.length === 0} />
  );
  const linkCls = "text-xs font-mono uppercase tracking-widest text-sand hover:text-off-white";
  return (
    <div className="bg-card border border-border rounded-sm overflow-hidden flex flex-col min-w-0">
      <div className="p-4 bg-military-green/10 border-b border-border flex items-center gap-3">
        <Icon className="w-5 h-5 text-sand shrink-0" />
        <div className="min-w-0">
          <h3 className="text-lg text-off-white leading-tight">{def.title}</h3>
          <p className="text-[10px] font-mono uppercase tracking-widest text-muted-foreground">
            {periodLabel(def, year)} · {def.unit}
          </p>
        </div>
      </div>
      <div className="flex-1">
        {custom && !loading && !failed ? (
          custom
        ) : loading || failed || noData || entries.length === 0 ? (
          status
        ) : (
          <RankingList entries={entries} format={def.format} unit={def.unit} />
        )}
      </div>
      <div className="border-t border-border p-3 text-right">
        {def.slug === "geral" && year !== ALL_TIME ? (
          <Link
            to="/estatisticas/ano"
            search={{ ano: year && year !== ALL_TIME ? Number(year) : undefined }}
            className={linkCls}
          >
            Ver classificação completa →
          </Link>
        ) : def.slug === "destaque" ? (
          <Link to="/rankings/destaque" className={linkCls}>
            Ver classificação completa →
          </Link>
        ) : (
          <Link
            to="/rankings/$metric"
            params={{ metric: def.slug }}
            search={year ? { periodo: year } : {}}
            className={linkCls}
          >
            Ver classificação completa →
          </Link>
        )}
      </div>
    </div>
  );
}

export function SectionHeader({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <div className="mb-8">
      <p className="text-[10px] font-mono uppercase tracking-[0.3em] text-sand">Rankings</p>
      <h1 className="text-4xl md:text-5xl text-off-white mt-1">{title}</h1>
      <p className="text-sm text-muted-foreground mt-2">{subtitle}</p>
      <div className="w-20 h-1 bg-burnt-red mt-4" />
    </div>
  );
}
