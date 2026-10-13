import { Link } from "@tanstack/react-router";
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
import { formatMonthKey } from "@/lib/dea/temporal";
import { fetchPeriodData, fetchPeriodRefs } from "@/lib/dea/period.queries";
import { fetchAllHumiliations, fetchHistoryRows, fetchYearRows } from "@/lib/dea/rankings.queries";
import {
  buildHistoryRanking,
  buildMonthlyChampions,
  buildYearRanking,
  formatRankingValue,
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

/** Consultas compartilhadas (uma por fonte, reaproveitadas por todos os cards). */
export function useRankingSources(defs: RankingDef[], yearOverride?: string) {
  const needYear = defs.some((d) => d.scope === "year");
  const needHist = defs.some((d) => d.scope !== "year");
  const needHum = defs.some((d) => needsHumiliations(d.slug));
  const refs = useQuery({
    queryKey: ["dea", "periods", "year"],
    queryFn: () => fetchPeriodRefs("year"),
    enabled: needYear,
  });
  const keys = (refs.data ?? []).map((r) => r.key);
  const year = needYear ? (yearOverride && keys.includes(yearOverride) ? yearOverride : keys[0]) : undefined;
  const yearQ = useQuery({
    queryKey: ["dea", "rankings", "year", year],
    queryFn: () => fetchYearRows(year!),
    enabled: needYear && !!year,
  });
  const histQ = useQuery({ queryKey: ["dea", "rankings", "history"], queryFn: fetchHistoryRows, enabled: needHist });
  const humQ = useQuery({
    queryKey: ["dea", "rankings", "humiliations"],
    queryFn: fetchAllHumiliations,
    enabled: needHum,
  });

  function state(def: RankingDef): { loading: boolean; failed: boolean; noData: boolean; entries: RankingEntry[] } {
    if (def.scope === "year") {
      const loading = refs.isLoading || (!!year && yearQ.isLoading);
      const failed = refs.isError || yearQ.isError;
      const entries = yearQ.data ? buildYearRanking(def.slug, yearQ.data) : [];
      return { loading, failed, noData: refs.isSuccess && !year, entries };
    }
    const hum = needsHumiliations(def.slug);
    const loading = histQ.isLoading || (hum && humQ.isLoading);
    const failed = histQ.isError || (hum && humQ.isError);
    let entries: RankingEntry[] = [];
    if (histQ.data && (!hum || humQ.data) && def.scope !== "recent") {
      entries = buildHistoryRanking(def.slug, histQ.data, humQ.data ?? []);
    }
    return { loading, failed, noData: false, entries };
  }
  return { year, keys, state, histRows: histQ.data };
}

export function periodLabel(def: RankingDef, year: string | undefined) {
  if (def.scope === "year") return year ? `Ano ${year}` : "Ano atual";
  if (def.scope === "recent") return "Últimos 5 meses";
  return "Histórico completo";
}

export function RankingGrid({ defs }: { defs: RankingDef[] }) {
  const src = useRankingSources(defs);
  return (
    <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-6">
      {defs.map((def) => {
        const s = src.state(def);
        if (def.scope === "recent") {
          return (
            <RankingCard
              key={def.slug}
              def={def}
              year={src.year}
              loading={false}
              failed={false}
              noData={false}
              entries={[]}
              custom={<MonthlyChampions />}
            />
          );
        }
        return <RankingCard key={def.slug} def={def} year={src.year} {...s} entries={s.entries.slice(0, 5)} />;
      })}
    </div>
  );
}

export function RankingStatus({ loading, failed, empty }: { loading: boolean; failed: boolean; empty: boolean }) {
  if (loading) return <p className="p-4 font-mono text-xs text-muted-foreground">Carregando…</p>;
  if (failed) return <p className="p-4 font-mono text-xs text-burnt-red">Não foi possível carregar este ranking.</p>;
  if (empty)
    return <p className="p-4 font-mono text-xs text-muted-foreground">Ainda não há dados para este ranking.</p>;
  return null;
}

export const MONTH_STATUS_LABEL = {
  current: "Em andamento",
  closed: "Fechado",
  nodata: "Sem dados disponíveis",
} as const;

/** Mês/ano abreviado para a coluna à direita do card de campeões (ex.: "Outubro/26"). */
function formatMonthShort(key: string) {
  const [y, m] = key.split("-").map(Number);
  return `${MONTH_NAMES_PT[(m ?? 1) - 1] ?? key}/${String(y % 100).padStart(2, "0")}`;
}

/** Classificação oficial de Resultados por Mês (mesmas consultas e cache da tela mensal). */
export function useMonthlyChampions() {
  const months = recentMonths();
  const refs = useQuery({ queryKey: ["dea", "periods", "month"], queryFn: () => fetchPeriodRefs("month") });
  const available = new Set((refs.data ?? []).map((r) => r.key));
  const qs = useQueries({
    queries: months.map((m) => ({
      queryKey: ["dea", "period", "month", m],
      queryFn: () => fetchPeriodData("month", m),
      enabled: refs.isSuccess && available.has(m),
    })),
  });
  const loading = refs.isLoading || qs.some((q, i) => available.has(months[i]!) && q.isLoading);
  const failed = refs.isError || qs.some((q) => q.isError);
  const official = Object.fromEntries(months.map((m, i) => [m, qs[i]?.data?.players ?? null]));
  return { loading, failed, data: buildMonthlyChampions(months, official) };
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
            <>
              <div className="flex items-center gap-2 min-w-0">
                {m.status === "current" && (
                  <span className="shrink-0 text-[10px] font-mono uppercase tracking-widest text-sand">
                    [Em andamento]
                  </span>
                )}
                <span className="text-sm text-off-white whitespace-nowrap">
                  {formatMonthShort(m.month)}
                </span>
              </div>
              <div className="mt-1.5 flex items-center gap-3">
                <div className="flex-1 min-w-0">
                  <PlayerIdentity identity={m.champion.identity} />
                </div>
                <span className="shrink-0 font-mono text-sm text-sand tabular-nums" title="Mês do campeão">
                  {formatMonthShort(m.month)}
                </span>
              </div>
            </>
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
  const status = <RankingStatus loading={loading} failed={failed} empty={noData || entries.length === 0} />;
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
        {def.slug === "geral" ? (
          <Link to="/estatisticas/ano" search={{ ano: year ? Number(year) : undefined }} className={linkCls}>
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
            search={def.scope === "year" && year ? { ano: Number(year) } : {}}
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
