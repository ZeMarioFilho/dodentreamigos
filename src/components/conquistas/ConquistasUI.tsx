/**
 * DEA — Peças visuais das conquistas: ícones, cartas, patentes e barras.
 * Somente apresentação; os números e níveis chegam prontos de conquistas.rules.ts.
 * Arte própria (ícones lucide e SVG desenhado aqui), sem imagens do jogo.
 */
import type { ReactNode } from "react";
import {
  Activity,
  Bomb,
  Copy,
  Crosshair,
  Crown,
  Droplet,
  Eye,
  Flag,
  FlagTriangleRight,
  Flame,
  Focus,
  Ghost,
  Hand,
  HeartPulse,
  Lock,
  Map as MapIcon,
  Medal,
  Moon,
  Repeat,
  Rocket,
  Shield,
  ShieldCheck,
  ShieldX,
  Shuffle,
  Skull,
  Star,
  Swords,
  Target,
  Trophy,
  Zap,
} from "lucide-react";
import { ROMAN, TOTAL_CARDS, formatThreshold, type Achievement, type GroupId, type IconName } from "@/lib/dea/conquistas.rules";

const ICONS: Record<IconName, any> = {
  crosshair: Crosshair,
  zap: Zap,
  shield: Shield,
  scope: Focus,
  flame: Flame,
  rocket: Rocket,
  hand: Hand,
  bomb: Bomb,
  copy: Copy,
  shuffle: Shuffle,
  activity: Activity,
  skull: Skull,
  flag: Flag,
  "shield-x": ShieldX,
  moon: Moon,
  repeat: Repeat,
  trophy: Trophy,
  star: Star,
  crown: Crown,
  droplet: Droplet,
  "flag-triangle": FlagTriangleRight,
  "heart-pulse": HeartPulse,
  swords: Swords,
  medal: Medal,
  ghost: Ghost,
  eye: Eye,
  "shield-check": ShieldCheck,
  lock: Lock,
  map: MapIcon,
  target: Target,
};

export function AchIcon({ name, className, size }: { name: IconName; className?: string; size?: number }) {
  const I = ICONS[name] ?? Star;
  return <I className={className} size={size} />;
}

/** Cor de cada grupo, usada na moldura das cartas e nos ícones. */
export const GROUP_COLOR: Record<GroupId, string> = {
  armas: "oklch(0.62 0.15 35)",
  carreira: "oklch(0.66 0.09 128)",
  noite: "oklch(0.8 0.11 85)",
  dominacao: "oklch(0.6 0.12 300)",
  mapas: "oklch(0.68 0.1 220)",
  insignias: "oklch(0.7 0.1 160)",
};

export const GOLD = "var(--color-heat-gold)";

/** Cor do nível: do bronze (I) ao ouro (V). */
export const LEVEL_COLOR = [
  "color-mix(in oklab, var(--color-muted-foreground) 60%, transparent)",
  "oklch(0.62 0.08 55)",
  "oklch(0.72 0.03 250)",
  "oklch(0.78 0.08 85)",
  "oklch(0.8 0.11 85)",
  "oklch(0.86 0.13 90)",
];

/** Ícone emoldurado, aceso a partir do nível 1 e dourado no nível 5. */
export function AchievementBadge({ a, level, size = 56 }: { a: Pick<Achievement, "icon" | "group">; level: number; size?: number }) {
  const lit = level > 0;
  const color = level >= 5 ? GOLD : lit ? GROUP_COLOR[a.group] : "var(--color-muted-foreground)";
  return (
    <span
      className="relative grid shrink-0 place-items-center rounded-sm border"
      style={{
        width: size,
        height: size,
        borderColor: lit ? color : "var(--color-border)",
        background: lit ? `color-mix(in oklab, ${color} 16%, var(--color-coal))` : "var(--color-coal)",
        boxShadow: level >= 5 ? `0 0 14px color-mix(in oklab, ${GOLD} 55%, transparent)` : undefined,
        opacity: lit ? 1 : 0.55,
      }}
    >
      <span className="grid place-items-center" style={{ color }} aria-hidden>
        <AchIcon name={a.icon} size={Math.round(size * 0.5)} />
      </span>
      {lit && (
        <span
          className="absolute -bottom-1.5 -right-1.5 min-w-5 rounded-sm px-1 text-center font-mono text-[10px] font-bold leading-4 text-coal"
          style={{ background: LEVEL_COLOR[level] }}
        >
          {ROMAN[level - 1]}
        </span>
      )}
      <span className="sr-only">Nível {level} de 5</span>
    </span>
  );
}

/** Cinco marcadores de nível (I a V). */
export function LevelPips({ level }: { level: number }) {
  return (
    <span className="inline-flex gap-1" aria-label={`Nível ${level} de 5`}>
      {ROMAN.map((r, i) => (
        <span
          key={r}
          className="h-1.5 w-5 rounded-full"
          style={{ background: i < level ? LEVEL_COLOR[i + 1] : "color-mix(in oklab, var(--color-border) 90%, transparent)" }}
        />
      ))}
    </span>
  );
}

export function ProgressBar({ ratio, color = "var(--color-heat-good)", className = "h-2" }: { ratio: number; color?: string; className?: string }) {
  return (
    <span className={`block w-full overflow-hidden rounded-full bg-coal ${className}`}>
      <span className="block h-full rounded-full" style={{ width: `${Math.round(Math.max(0, Math.min(1, ratio)) * 100)}%`, background: color }} />
    </span>
  );
}

/** Insígnia de patente desenhada em SVG: divisas, barras e estrelas. */
export function RankEmblem({ index, size = 64 }: { index: number; size?: number }) {
  const gold = "oklch(0.83 0.1 85)";
  const sand = "oklch(0.78 0.05 85)";
  let marks: ReactNode = null;
  if (index === 0) marks = <rect x="20" y="30" width="24" height="5" rx="1" fill={sand} />;
  else if (index === 1 || index === 2) {
    const n = index === 1 ? 2 : 3;
    marks = Array.from({ length: n }, (_, i) => (
      <path key={i} d={`M16 ${22 + i * 8} L32 ${32 + i * 8} L48 ${22 + i * 8}`} stroke={sand} strokeWidth="4" fill="none" strokeLinejoin="round" />
    ));
  } else if (index === 3 || index === 4) {
    const n = index === 3 ? 1 : 2;
    marks = Array.from({ length: n }, (_, i) => (
      <rect key={i} x={n === 1 ? 28 : 20 + i * 16} y="16" width="8" height="32" rx="1" fill={gold} />
    ));
  } else {
    const n = index === 5 ? 1 : 3;
    marks = Array.from({ length: n }, (_, i) => {
      const cx = n === 1 ? 32 : 16 + i * 16;
      const r = n === 1 ? 13 : 8;
      const pts = Array.from({ length: 10 }, (_, k) => {
        const ang = -Math.PI / 2 + (k * Math.PI) / 5;
        const rr = k % 2 === 0 ? r : r * 0.42;
        return `${(cx + rr * Math.cos(ang)).toFixed(1)},${(32 + rr * Math.sin(ang)).toFixed(1)}`;
      }).join(" ");
      return <polygon key={i} points={pts} fill={gold} />;
    });
  }
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" role="img" aria-hidden>
      <path d="M32 2 L60 14 V34 C60 48 47 58 32 62 C17 58 4 48 4 34 V14 Z" fill="oklch(0.26 0.03 120)" stroke={index >= 5 ? gold : "oklch(0.42 0.04 120)"} strokeWidth="2" />
      {marks}
    </svg>
  );
}

export interface CardHolder {
  id: string;
  name: string;
}

/**
 * Carta colecionável de uma conquista (ganha no nível 5).
 * Aberta: moldura na cor do grupo, emblema e texto. Fechada: silhueta com cadeado.
 */
export function AchievementCard({
  a,
  owned,
  level,
  holders,
  record,
}: {
  a: Achievement;
  owned: boolean;
  level?: number;
  holders?: CardHolder[];
  record?: string;
}) {
  const color = GROUP_COLOR[a.group];
  const id = `card-rays-${a.id}`;
  return (
    <figure
      className="relative flex min-h-72 flex-col overflow-hidden rounded-md border-2 p-2.5 transition-transform motion-safe:hover:-translate-y-0.5"
      style={{
        borderColor: owned ? GOLD : "var(--color-border)",
        background: owned
          ? `linear-gradient(160deg, color-mix(in oklab, ${color} 45%, var(--color-coal)) 0%, var(--color-coal) 55%, color-mix(in oklab, ${color} 30%, black) 100%)`
          : "linear-gradient(160deg, var(--color-stats-panel) 0%, var(--color-coal) 100%)",
        boxShadow: owned ? `0 0 18px color-mix(in oklab, ${GOLD} 35%, transparent)` : undefined,
      }}
    >
      <div className="flex items-center justify-between font-mono text-[9px] uppercase tracking-widest" style={{ color: owned ? GOLD : "var(--color-muted-foreground)" }}>
        <span>DEA</span>
        <span>Nº {String(a.card).padStart(2, "0")}/{TOTAL_CARDS}</span>
      </div>
      <div className="relative my-3 grid min-h-32 flex-1 place-items-center rounded-sm border" style={{ borderColor: owned ? `color-mix(in oklab, ${color} 60%, transparent)` : "var(--color-border)", background: "color-mix(in oklab, black 35%, transparent)" }}>
        <svg className="absolute inset-0 h-full w-full" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" aria-hidden>
          <defs>
            <radialGradient id={id} cx="50%" cy="50%" r="60%">
              <stop offset="0%" stopColor={owned ? color : "#888"} stopOpacity={owned ? 0.55 : 0.12} />
              <stop offset="100%" stopColor="black" stopOpacity="0" />
            </radialGradient>
          </defs>
          <rect width="100" height="100" fill={`url(#${id})`} />
          {Array.from({ length: 16 }, (_, i) => (
            <line key={i} x1="50" y1="50" x2={50 + 70 * Math.cos((i * Math.PI) / 8)} y2={50 + 70 * Math.sin((i * Math.PI) / 8)} stroke={owned ? color : "#777"} strokeOpacity={owned ? 0.18 : 0.06} strokeWidth="3" />
          ))}
          <circle cx="50" cy="50" r="26" fill="none" stroke={owned ? GOLD : "#666"} strokeOpacity={owned ? 0.8 : 0.3} strokeWidth="1.5" strokeDasharray="3 2" />
        </svg>
        <span className="relative grid h-14 w-14 place-items-center rounded-full" style={{ background: owned ? `color-mix(in oklab, ${color} 35%, black)` : "var(--color-coal)", color: owned ? "var(--color-off-white)" : "var(--color-muted-foreground)" }}>
          <AchIcon name={a.icon} className={`h-8 w-8 ${owned ? "" : "opacity-35"}`} />
        </span>
        {!owned && (
          <span className="absolute right-1.5 top-1.5 grid h-6 w-6 place-items-center rounded-full border border-border bg-coal text-muted-foreground">
            <Lock className="h-3 w-3" />
          </span>
        )}
      </div>
      <figcaption className="min-h-0">
        <div className={`font-display text-lg leading-tight ${owned ? "text-off-white" : "text-muted-foreground"}`}>{a.name}</div>
        <p className={`mt-0.5 text-xs italic leading-snug ${owned ? "text-sand" : "text-muted-foreground"}`}>{owned ? a.flavor : `Chegue ao nível V: ${a.describe(formatThreshold(a, a.levels[4]))}.`}</p>
        <div className="mt-1.5 flex items-center justify-between gap-2 font-mono text-[10px] tracking-wide text-muted-foreground">
          {holders ? (
            <span className="line-clamp-2" title={holders.map((h) => h.name).join(", ")}>{holders.length ? holders.map((h) => h.name).join(", ") : "Ninguém ainda"}</span>
          ) : (
            <span>{owned ? "Conquistada" : `Nível ${level ?? 0}/5`}</span>
          )}
          {record && <span className="shrink-0" style={{ color: owned ? GOLD : undefined }}>{record}</span>}
        </div>
      </figcaption>
    </figure>
  );
}
