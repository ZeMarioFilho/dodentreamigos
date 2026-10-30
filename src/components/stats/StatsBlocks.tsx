/**
 * DEA — Blocos visuais compartilhados de Dia/Mês/Ano (Heatmap DEA).
 * Somente apresentação: recebem dados já consolidados.
 */
import { useRef, type CSSProperties, type ReactNode } from "react";
import { ChevronLeft, ChevronRight, Info, Map as MapIcon } from "lucide-react";
import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import alliesTexture from "@/assets/textura-aliados.png.asset.json";
import axisTexture from "@/assets/textura-eixo.png.asset.json";
import { PlayerIdentity } from "@/components/stats/PlayerIdentity";
import type { PlayerIdentityView } from "@/lib/admin/cadastros";
import { heatIntensity, type HumiliationMatrix } from "@/lib/dea/period.rules";
import { PUBLIC_LABELS as L } from "@/lib/dea/temporal";

export type Heat = "good" | "bad" | "gold";

const HEAT_VAR: Record<Heat, string> = {
  good: "var(--color-heat-good)",
  bad: "var(--color-heat-bad)",
  gold: "var(--color-heat-gold)",
};

/** Heatmap DEA: a cor fica no próprio número; o fundo permanece neutro. */
export function heatText(values: number[], v: number, heat: Heat): CSSProperties {
  const t = heatIntensity(values, v);
  if (t === null) return { color: "color-mix(in oklab, var(--color-muted-foreground) 55%, transparent)" };
  return {
    color: `color-mix(in oklab, ${HEAT_VAR[heat]} ${Math.round(35 + t * 65)}%, var(--color-muted-foreground))`,
    fontWeight: t >= 0.75 ? 700 : t >= 0.4 ? 600 : 400,
  };
}

export const fmtInt = (n: number) => n.toLocaleString("pt-BR");
export const fmtDec = (n: number) => n.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const fmtKd = (n: number) => n.toLocaleString("pt-BR", { minimumFractionDigits: 3, maximumFractionDigits: 3 });

export function HelpTip({ text }: { text: string }) {
  return (
    <span className="group/tip relative inline-flex align-middle" tabIndex={0} aria-label={text} title={text}>
      <Info className="w-3 h-3 text-muted-foreground/80" />
      <span
        role="tooltip"
        className="pointer-events-none absolute right-0 top-5 z-30 w-60 whitespace-pre-line rounded-sm border border-border bg-popover p-3 text-left font-sans text-[11px] normal-case tracking-normal text-popover-foreground opacity-0 shadow-lg transition-opacity group-hover/tip:opacity-100 group-focus/tip:opacity-100"
      >
        {text}
      </span>
    </span>
  );
}

/** Cabeçalho padrão das páginas de Estatísticas. */
export function StatsPageHeader({ eyebrow, title, subtitle, icon: Icon, children }: { eyebrow: string; title: string; subtitle: string; icon?: any; children?: ReactNode }) {
  return (
    <header className="flex flex-col lg:grid lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end gap-6 mb-10">
      <div className="min-w-0">
        <div className="flex items-center gap-2 mb-2">
          {Icon ? <Icon className="w-4 h-4 shrink-0 text-heat-bad" /> : <div className="w-2 h-2 bg-heat-bad" />}
          <span className="text-xs font-mono text-heat-bad uppercase tracking-widest">{eyebrow}</span>
        </div>
        <h1 className="text-4xl sm:text-5xl md:text-6xl">{title}</h1>
        <p className="mt-3 text-muted-foreground italic">{subtitle}</p>
      </div>
      {children}
    </header>
  );
}

/** Grids assimétricos 25/75 e 75/25 (fr desconta o gap; uma coluna abaixo de lg). */
export const GRID_25_75 = "grid gap-6 items-stretch lg:grid-cols-[minmax(0,1fr)_minmax(0,3fr)]";
export const GRID_75_25 = "grid gap-6 items-stretch lg:grid-cols-[minmax(0,3fr)_minmax(0,1fr)]";

export function Panel({
  icon: Icon,
  title,
  subtitle,
  actions,
  children,
  className = "",
}: {
  icon: any;
  title: string;
  subtitle?: string | undefined;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`min-w-0 bg-stats-panel border border-border/80 rounded-sm p-4 sm:p-6 ${className}`}>
      <div className="flex flex-wrap items-start justify-between gap-3 mb-5">
        <div className="flex items-start gap-3 min-w-0">
          <Icon className="w-7 h-7 shrink-0 text-heat-gold mt-0.5" />
          <div className="min-w-0">
            <h2 className="text-2xl leading-none text-off-white">{title}</h2>
            {subtitle && <p className="mt-1.5 text-xs sm:text-sm text-muted-foreground">{subtitle}</p>}
          </div>
        </div>
        {actions}
      </div>
      {children}
    </section>
  );
}

export function StatCard({ label, value, icon: Icon, heat, tip }: { label: string; value: number; icon: any; heat?: Heat; tip?: string }) {
  const color = heat ? HEAT_VAR[heat] : "var(--color-off-white)";
  return (
    <div className="relative overflow-hidden bg-stats-panel border border-border/80 rounded-sm px-4 py-4">
      <Icon className="absolute -bottom-2 -right-1 w-12 h-12 opacity-[0.08] text-sand" />
      <div className="text-3xl xl:text-4xl font-display leading-none" style={{ color }}>
        {fmtInt(value)}
      </div>
      <div className="mt-2 flex items-center gap-1 text-[10px] font-mono uppercase tracking-[0.18em] text-muted-foreground">
        {label}
        {tip && <HelpTip text={tip} />}
      </div>
    </div>
  );
}

export interface RankColumn<T> {
  key: string;
  label: string;
  tip?: string;
  value: (row: T) => number;
  format?: (n: number) => string;
  heat?: Heat | false;
  strong?: boolean;
}

/** Ranking responsivo: tabela fluida (sem rolagem horizontal) no tablet/desktop; cards no celular. */
export function RankingTable<T>({
  rows,
  rowKey,
  identity,
  position,
  columns,
  annotation,
}: {
  rows: T[];
  rowKey: (row: T) => string;
  identity: (row: T) => PlayerIdentityView;
  position: (row: T, index: number) => number;
  columns: RankColumn<T>[];
  /** Anotação opcional abaixo do nome do jogador (ex.: selo de empate absoluto). */
  annotation?: (row: T) => React.ReactNode;
}) {
  const colValues = Object.fromEntries(columns.map((c) => [c.key, rows.map(c.value)]));
  const cell = (c: RankColumn<T>, row: T) => {
    const v = c.value(row);
    return {
      text: (c.format ?? fmtInt)(v),
      style: c.heat === false ? undefined : heatText(colValues[c.key]!, v, c.heat ?? "good"),
    };
  };

  return (
    <>
      <table className="hidden md:table w-full table-fixed text-[11px] lg:text-xs xl:text-sm">
        <colgroup>
          <col className="w-7" />
          <col className="w-[16%] xl:w-[15%]" />
          {columns.map((c) => (
            <col key={c.key} className={c.strong ? "w-[10%]" : undefined} />
          ))}
        </colgroup>
        <thead>
          <tr className="text-[9px] xl:text-[10px] font-mono uppercase tracking-normal text-muted-foreground border-b border-border">
            <th className="py-2 text-center font-normal">#</th>
            <th className="py-2 pl-1 text-left font-normal">Jogador</th>
            {columns.map((c) => (
              <th key={c.key} className="py-2 px-0.5 text-center font-normal leading-tight break-words">
                <span className="inline-flex items-center justify-center gap-1">
                  {c.label}
                  {c.tip && <HelpTip text={c.tip} />}
                </span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => {
            const pos = position(row, i);
            return (
              <tr key={rowKey(row)} className={`border-b border-border/40 hover:bg-military-green/10 ${pos === 1 ? "bg-sand/[0.05]" : ""}`}>
                <td className={`py-2 text-center font-mono ${pos === 1 ? "text-heat-gold" : "text-muted-foreground"}`}>{pos}</td>
                <td className="py-2 pl-1 min-w-0">
                  <PlayerIdentity identity={identity(row)} highlight={pos === 1} />
                  {annotation?.(row)}
                </td>
                {columns.map((c) => {
                  const { text, style } = cell(c, row);
                  return (
                    <td key={c.key} className={`py-2 px-0.5 text-center font-mono tabular-nums ${c.strong ? "font-semibold" : ""}`} style={style}>
                      {text}
                    </td>
                  );
                })}
              </tr>
            );
          })}
        </tbody>
      </table>

      <ol className="md:hidden space-y-3">
        {rows.map((row, i) => {
          const pos = position(row, i);
          const strong = columns.filter((c) => c.strong);
          const rest = columns.filter((c) => !c.strong);
          return (
            <li key={rowKey(row)} className="border border-border/60 rounded-sm p-3 bg-stats-bg/60">
              <div className="flex items-center gap-3">
                <span className={`font-display text-2xl w-6 text-center ${pos === 1 ? "text-heat-gold" : "text-muted-foreground"}`}>{pos}</span>
                <div className="min-w-0 flex-1">
                  <PlayerIdentity identity={identity(row)} highlight={pos === 1} />
                  {annotation?.(row)}
                </div>
                {strong.map((c) => {
                  const { text, style } = cell(c, row);
                  return (
                    <div key={c.key} className="text-right">
                      <div className="font-mono text-base tabular-nums" style={style}>{text}</div>
                      <div className="text-[9px] font-mono uppercase tracking-wider text-muted-foreground">{c.label}</div>
                    </div>
                  );
                })}
              </div>
              <dl className="mt-3 grid grid-cols-3 gap-x-3 gap-y-2">
                {rest.map((c) => {
                  const { text, style } = cell(c, row);
                  return (
                    <div key={c.key} className="min-w-0">
                      <dt className="text-[9px] font-mono uppercase tracking-wider text-muted-foreground truncate">{c.label}</dt>
                      <dd className="font-mono text-sm tabular-nums" style={style}>{text}</dd>
                    </div>
                  );
                })}
              </dl>
            </li>
          );
        })}
      </ol>
    </>
  );
}

export interface MapCardItem {
  id: string;
  badge?: string;
  name: string;
  code: string;
  imageUrl: string | null;
  stats: { label: string; value: number; heat?: Heat }[];
}

/** Carrossel de mapas com imagem principal ativa, Nome DEA e Código. */
export function MapCarousel({
  items,
  selectedId,
  onSelect,
}: {
  items: MapCardItem[];
  selectedId?: string | null;
  onSelect: (id: string) => void;
}) {
  const track = useRef<HTMLDivElement>(null);
  const scroll = (dir: 1 | -1) => {
    const el = track.current;
    if (el) el.scrollBy({ left: dir * Math.max(el.clientWidth * 0.8, 280), behavior: "smooth" });
  };
  const arrow = "hidden sm:grid place-items-center shrink-0 w-8 self-stretch border border-border rounded-sm text-muted-foreground hover:text-off-white hover:border-sand/50 transition-colors";
  return (
    <div className="flex gap-2 items-stretch">
      {items.length > 1 && (
        <button type="button" onClick={() => scroll(-1)} aria-label="Mapas anteriores" className={arrow}>
          <ChevronLeft className="w-4 h-4" />
        </button>
      )}
      <div ref={track} className="flex-1 min-w-0 flex gap-3 overflow-x-auto no-scrollbar snap-x snap-mandatory">
        {items.map((m) => {
          const active = m.id === selectedId;
          return (
            <button
              type="button"
              key={m.id}
              onClick={() => onSelect(m.id)}
              aria-pressed={active}
              className={`group snap-start shrink-0 w-[15rem] text-left bg-stats-bg/70 border rounded-sm overflow-hidden transition-all hover:-translate-y-0.5 ${
                active ? "border-heat-gold" : "border-border hover:border-sand/40"
              }`}
            >
              <div className="h-24 bg-coal/80 military-grid relative overflow-hidden">
                {m.imageUrl ? (
                  <img src={m.imageUrl} alt={m.name} loading="lazy" className="w-full h-full object-cover opacity-85 group-hover:opacity-100 transition-opacity" />
                ) : (
                  <MapIcon className="absolute inset-0 m-auto w-8 h-8 text-military-green/40" />
                )}
                {m.badge && <span className="absolute top-1 left-2 font-display text-xl text-off-white drop-shadow">{m.badge}</span>}
              </div>
              <div className="p-3">
                <h3 className="text-lg leading-none text-off-white truncate">{m.name}</h3>
                {m.code && <p className="mt-1 font-mono text-[10px] text-muted-foreground truncate">{L.mapCode}: {m.code}</p>}
                <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 font-mono text-[10px] text-muted-foreground">
                  {m.stats.map((s) => (
                    <span key={s.label}>
                      {s.label}: <span style={{ color: s.heat ? HEAT_VAR[s.heat] : "var(--color-off-white)" }}>{fmtInt(s.value)}</span>
                    </span>
                  ))}
                </div>
              </div>
            </button>
          );
        })}
      </div>
      {items.length > 1 && (
        <button type="button" onClick={() => scroll(1)} aria-label="Próximos mapas" className={arrow}>
          <ChevronRight className="w-4 h-4" />
        </button>
      )}
    </div>
  );
}

/** Vitórias por equipe (barras verticais compactas) preenchidas pelas texturas de cada equipe. */
export function TeamWins({ allies, axis }: { allies: number; axis: number }) {
  const total = allies + axis;
  const max = Math.max(allies, axis, 1);
  const pct = (v: number) => (total ? Math.round((v / total) * 100) : 0);
  const teams = [
    { glyph: "★", label: "Americano", sub: "Allies", v: allies, heat: "good" as Heat, texture: alliesTexture.url },
    { glyph: "✠", label: "Alemão", sub: "Axis", v: axis, heat: "bad" as Heat, texture: axisTexture.url },
  ];
  return (
    <div className="grid grid-cols-2 gap-4 h-[18rem] overflow-hidden">
      {teams.map((t) => (
        <div key={t.sub} className="flex flex-col items-center min-w-0">
          <span className="font-display text-4xl leading-none" style={{ color: HEAT_VAR[t.heat] }}>{fmtInt(t.v)}</span>
          <span className="font-mono text-[11px] text-muted-foreground">{pct(t.v)}%</span>
          <div className="mt-2 flex-1 min-h-0 w-full max-w-[4.5rem] flex items-end bg-coal/50 border border-border/60 rounded-sm overflow-hidden">
            <div
              className="w-full transition-[height] duration-700 bg-cover bg-center bg-no-repeat"
              style={{
                height: `${(t.v / max) * 100}%`,
                backgroundImage: `linear-gradient(to bottom, color-mix(in oklab, var(--color-coal) 10%, transparent), color-mix(in oklab, var(--color-coal) 35%, transparent)), url(${t.texture})`,
                boxShadow: `inset 0 0 0 1px color-mix(in oklab, ${HEAT_VAR[t.heat]} 45%, transparent)`,
              }}
            />
          </div>
          <span className="mt-2 font-mono text-[10px] uppercase tracking-widest text-off-white text-center">{t.label}</span>
          <span className="font-mono text-[10px] text-muted-foreground">({t.sub})</span>
        </div>
      ))}
    </div>
  );
}

/** Cores próprias dos jogadores — discretas e contrastantes, sem depender de vermelho/verde. */
export const SERIES_COLORS = [
  "oklch(0.85 0.09 85)",
  "oklch(0.72 0.11 235)",
  "oklch(0.78 0.13 65)",
  "oklch(0.72 0.12 300)",
  "oklch(0.76 0.09 190)",
  "oklch(0.74 0.1 350)",
  "oklch(0.88 0.03 100)",
  "oklch(0.68 0.08 260)",
  "oklch(0.8 0.08 150)",
  "oklch(0.7 0.1 30)",
];

export function EvolutionChart({
  data,
  xKey,
  series,
  xFormat,
  yFormat,
  labelPrefix,
}: {
  data: Record<string, number | string>[];
  xKey: string;
  series: string[];
  xFormat?: (v: any) => string;
  yFormat?: (v: number) => string;
  labelPrefix?: string;
}) {
  return (
    <div className="h-[20rem]">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 4, right: 12, left: -12, bottom: 0 }}>
          <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" />
          <XAxis dataKey={xKey} tick={{ fontSize: 10, fill: "var(--muted-foreground)" }} tickFormatter={xFormat ?? ((v: any) => String(v))} interval="preserveStartEnd" />
          <YAxis allowDecimals={false} tick={{ fontSize: 10, fill: "var(--muted-foreground)" }} tickFormatter={yFormat ?? ((v: number) => String(v))} />
          <Tooltip
            contentStyle={{ background: "var(--popover)", border: "1px solid var(--border)", fontSize: 12 }}
            labelFormatter={(v) => `${labelPrefix ? `${labelPrefix} ` : ""}${xFormat ? xFormat(v) : v}`}
          />
          <Legend wrapperStyle={{ fontSize: 10 }} />
          {series.map((p, i) => (
            <Line key={p} type="monotone" dataKey={p} stroke={SERIES_COLORS[i % SERIES_COLORS.length]} strokeWidth={2} dot={false} />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Matriz "quem humilhou quem": linhas = quem realizou, colunas = quem sofreu (apenas apresentação). */
export function HumiliationTable({ m, empty }: { m: HumiliationMatrix; empty: string }) {
  if (m.total === 0) return <p className="font-mono text-xs text-muted-foreground">{empty}</p>;
  const cell = (attacker: string, victim: string) => m.matrix[victim]?.[attacker] ?? 0;
  const all = m.attackers.flatMap((a) => m.victims.map((v) => cell(a, v)));
  return (
    <div className="overflow-x-auto no-scrollbar">
      <table className="w-full text-xs">
        <thead>
          <tr className="text-[9px] font-mono uppercase tracking-wider text-muted-foreground border-b border-border">
            <th className="py-2 pr-2 text-left font-normal">
              <span className="block">Realizou ↓</span>
              <span className="block">Sofreu →</span>
            </th>
            {m.victims.map((v) => (
              <th key={v} className="py-2 px-1 text-center font-normal text-sand">{v}</th>
            ))}
            <th className="py-2 pl-2 text-center text-off-white">Total</th>
          </tr>
        </thead>
        <tbody>
          {m.attackers.map((a, i) => (
            <tr key={a} className={`border-b border-border/40 hover:bg-military-green/10 ${i % 2 ? "bg-stats-bg/40" : ""}`}>
              <td className="py-1.5 pr-2 text-off-white whitespace-nowrap font-medium">{a}</td>
              {m.victims.map((v) => {
                const n = cell(a, v);
                return (
                  <td
                    key={v}
                    className="py-1.5 px-1 text-center font-mono tabular-nums"
                    style={n ? heatText(all, n, "bad") : undefined}
                    title={a === v ? undefined : `${a} humilhou ${v}: ${n}`}
                  >
                    {a === v ? <span className="text-muted-foreground/40">—</span> : n || ""}
                  </td>
                );
              })}
              <td className="py-1.5 pl-2 text-center font-mono text-heat-bad font-semibold">{m.totalsByAttacker[a]}</td>
            </tr>
          ))}
          <tr>
            <td className="py-1.5 pr-2 font-mono text-[10px] uppercase text-muted-foreground">Total</td>
            {m.victims.map((v) => (
              <td key={v} className="py-1.5 px-1 text-center font-mono text-heat-bad">{m.totalsByVictim[v]}</td>
            ))}
            <td className="py-1.5 pl-2 text-center font-mono text-off-white font-semibold">{m.total}</td>
          </tr>
        </tbody>
      </table>
    </div>
  );
}

export function ConquestsTable({ rows, empty }: { rows: { nickname: string; qty: number }[]; empty: string }) {
  if (rows.length === 0) return <p className="font-mono text-xs text-muted-foreground">{empty}</p>;
  const values = rows.map((r) => r.qty);
  return (
    <table className="w-full table-fixed text-sm">
      <thead>
        <tr className="text-[10px] font-mono uppercase tracking-widest text-muted-foreground border-b border-border">
          <th className="text-left py-2 w-8 font-normal">#</th>
          <th className="text-left py-2 font-normal">Jogador</th>
          <th className="text-right py-2 w-12 font-normal">Qtd</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((c, i) => (
          <tr key={c.nickname} className="border-b border-border/40">
            <td className="py-1.5 font-mono text-muted-foreground">{i + 1}</td>
            <td className="py-1.5 text-off-white truncate max-w-0">{c.nickname}</td>
            <td className="py-1.5 text-right font-mono" style={heatText(values, c.qty, "gold")}>{c.qty}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
