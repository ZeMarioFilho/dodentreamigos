import { useCallback, useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import streetBg from "@/assets/retrospectiva-rua.jpg";

/** Cores das telas: tons da paleta do DEA com mais contraste, iguais às da imagem de compartilhar. */
export const C = {
  coal: "#14140f",
  olive: "#2c3222",
  green: "#485037",
  sand: "#d3bf95",
  off: "#efe7d6",
  red: "#96260f",
  gold: "#ecc873",
} as const;

/**
 * Medida das telas: 1 unidade = 1px num palco de 390×693, e tudo cresce ou encolhe junto
 * com o palco (--u é definido no StoryShell).
 */
export const u = (n: number) => `calc(var(--u) * ${n})`;

/** Tamanho da letra de título para o texto caber em `width` unidades numa linha. */
export const fit = (text: string, max: number, width = 342) =>
  Math.min(max, Math.floor(width / (Math.max(1, text.length) * 0.42)));

export function Big({
  children,
  size,
  color,
  style,
}: {
  children: ReactNode;
  size: number;
  color?: string;
  style?: CSSProperties;
}) {
  return (
    <div className="font-display" style={{ fontSize: u(size), lineHeight: 0.9, color, ...style }}>
      {children}
    </div>
  );
}

export function Title({
  children,
  size = 50,
  color,
  style,
}: {
  children: ReactNode;
  size?: number;
  color?: string;
  style?: CSSProperties;
}) {
  return (
    <h1
      className="font-display"
      style={{
        fontSize: u(size),
        lineHeight: 0.98,
        letterSpacing: "0.01em",
        color,
        textWrap: "balance",
        ...style,
      }}
    >
      {children}
    </h1>
  );
}

export function Text({
  children,
  size = 16,
  bold,
  color,
  style,
}: {
  children: ReactNode;
  size?: number;
  bold?: boolean;
  color?: string;
  style?: CSSProperties;
}) {
  return (
    <p
      style={{ fontSize: u(size), lineHeight: 1.45, fontWeight: bold ? 600 : 400, color, ...style }}
    >
      {children}
    </p>
  );
}

export const Gap = () => <div style={{ flex: 1 }} />;

export function Stat({
  value,
  label,
  size = 58,
  color,
}: {
  value: string;
  label: string;
  size?: number;
  color?: string;
}) {
  return (
    <div className="min-w-0">
      <Big size={size} {...(color ? { color } : {})}>
        {value}
      </Big>
      <Text size={15} bold>
        {label}
      </Text>
    </div>
  );
}

/** Barras dos 12 meses, com o maior em destaque. */
export function MonthBars({
  values,
  height,
  label,
}: {
  values: number[];
  height: number;
  label: string;
}) {
  const max = Math.max(1, ...values);
  return (
    <div
      role="img"
      aria-label={label}
      style={{ display: "flex", gap: u(6), alignItems: "flex-end" }}
    >
      {values.map((v, i) => (
        <div key={i} style={{ flex: 1, textAlign: "center" }}>
          <div style={{ height: u((v / max) * height), background: v === max ? C.gold : C.off }} />
          <span style={{ fontSize: u(13), fontWeight: 600 }}>{"JFMAMJJASOND"[i]}</span>
        </div>
      ))}
    </div>
  );
}

/** Quadro dos 12 meses: títulos em destaque e o mês em andamento só com contorno. */
export function TitleGrid({ won, open }: { won: number[]; open: number | null }) {
  return (
    <div
      aria-hidden="true"
      style={{ display: "grid", gridTemplateColumns: "repeat(6, minmax(0, 1fr))", gap: u(6) }}
    >
      {["JAN", "FEV", "MAR", "ABR", "MAI", "JUN", "JUL", "AGO", "SET", "OUT", "NOV", "DEZ"].map(
        (m, i) => {
          const has = won.includes(i + 1);
          return (
            <div
              key={m}
              className="font-display"
              style={{
                display: "grid",
                placeItems: "center",
                height: u(52),
                fontSize: u(22),
                background: has ? C.gold : "rgba(20,20,15,.35)",
                color: has ? C.coal : C.off,
                border: open === i + 1 ? `${u(2)} dashed ${C.gold}` : "none",
              }}
            >
              {m}
            </div>
          );
        },
      )}
    </div>
  );
}

export function RateBar({
  label,
  value,
  ratio,
  color,
}: {
  label: string;
  value: string;
  ratio: number;
  color: string;
}) {
  return (
    <div>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          gap: u(8),
          fontSize: u(16),
          fontWeight: 600,
          marginBottom: u(5),
        }}
      >
        <span className="truncate">{label}</span>
        <span>{value}</span>
      </div>
      <div style={{ height: u(15), background: "rgba(20,20,15,.45)" }}>
        <div
          style={{ height: "100%", width: `${Math.min(100, ratio * 100)}%`, background: color }}
        />
      </div>
    </div>
  );
}

export function Photo({ position, shade }: { position: string; shade: string }) {
  return (
    <>
      <img
        src={streetBg}
        alt=""
        className="absolute inset-0 h-full w-full object-cover"
        style={{ objectPosition: position }}
      />
      <div className="absolute inset-0" style={{ background: shade }} />
    </>
  );
}

export interface Story {
  key: string;
  label: string;
  bg: string;
  ink: string;
  under?: ReactNode;
  body: ReactNode;
}

const navBtn =
  "relative z-20 inline-flex items-center font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current";

/** Palco vertical: ocupa o celular inteiro e vira um cartão 9:16 no computador. */
export function StoryShell({
  stories,
  who,
  year,
  onExit,
}: {
  stories: Story[];
  who: string;
  year: number;
  onExit: () => void;
}) {
  const [index, setIndex] = useState(0);
  const last = stories.length - 1;
  const at = Math.min(index, last);
  const story = stories[at]!;
  const go = useCallback((n: number) => setIndex(Math.max(0, Math.min(last, n))), [last]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") go(at + 1);
      else if (e.key === "ArrowLeft") go(at - 1);
      else if (e.key === "Escape") onExit();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [at, go, onExit]);

  const side =
    "hidden sm:grid h-12 w-12 shrink-0 place-items-center rounded-full border border-off-white/30 text-off-white hover:bg-white/10 disabled:opacity-25 disabled:pointer-events-none";

  return (
    <main
      className="fixed inset-0 flex items-center justify-center gap-6 sm:p-5"
      style={{ background: "#0b0b08" }}
    >
      <button
        type="button"
        className={side}
        onClick={() => go(at - 1)}
        disabled={at === 0}
        aria-label="Tela anterior"
      >
        <ChevronLeft className="h-6 w-6" />
      </button>
      <section
        aria-roledescription="carrossel"
        aria-label={`Retrospectiva ${year}: ${who}`}
        className="relative h-full w-full overflow-hidden sm:h-[min(100%,56rem)] sm:w-auto sm:aspect-[9/16] sm:rounded-md"
        style={{ containerType: "size", background: story.bg, color: story.ink }}
      >
        <div
          key={story.key}
          className="absolute inset-0 motion-safe:animate-in motion-safe:fade-in motion-safe:duration-300"
          style={{ "--u": "min(100cqw / 390, 100cqh / 693)" } as CSSProperties}
        >
          {story.under}
          {/* Tocar nas laterais passa as telas; os botões visíveis fazem o mesmo. */}
          <button
            type="button"
            tabIndex={-1}
            aria-hidden="true"
            className="absolute inset-y-0 left-0 z-10 w-1/3"
            onClick={() => go(at - 1)}
          />
          <button
            type="button"
            tabIndex={-1}
            aria-hidden="true"
            className="absolute inset-y-0 right-0 z-10 w-2/3"
            onClick={() => go(at + 1)}
          />
          <div
            className="absolute inset-0 flex flex-col"
            style={{ padding: `${u(14)} ${u(24)} ${u(10)}`, gap: u(12) }}
          >
            <div className="flex" style={{ gap: u(4) }} aria-hidden="true">
              {stories.map((s, i) => (
                <div
                  key={s.key}
                  style={{
                    flex: 1,
                    height: u(3),
                    borderRadius: 2,
                    background: "currentColor",
                    opacity: i <= at ? 1 : 0.3,
                  }}
                />
              ))}
            </div>
            <div
              className="flex items-center justify-between"
              style={{ fontSize: u(13), fontWeight: 600 }}
            >
              <span className="truncate">{who}</span>
              <span className="flex items-center" style={{ gap: u(4) }}>
                DEA {year}
                <button
                  type="button"
                  onClick={onExit}
                  aria-label="Fechar"
                  className="relative z-20 grid h-11 w-11 -my-3 -mr-3 place-items-center"
                >
                  <X className="h-5 w-5" />
                </button>
              </span>
            </div>
            <div
              aria-live="polite"
              aria-label={`${story.label}, tela ${at + 1} de ${stories.length}`}
              role="group"
              className="flex min-h-0 flex-1 flex-col"
              style={{ gap: u(16), paddingTop: u(8) }}
            >
              {story.body}
            </div>
            <div className="flex justify-between" style={{ fontSize: u(14) }}>
              <button
                type="button"
                className={navBtn}
                style={{ minHeight: 44, visibility: at === 0 ? "hidden" : "visible" }}
                onClick={() => go(at - 1)}
              >
                Voltar
              </button>
              <button
                type="button"
                className={navBtn}
                style={{ minHeight: 44 }}
                onClick={() => (at === last ? onExit() : go(at + 1))}
              >
                {at === last ? "Fechar" : "Próxima"}
              </button>
            </div>
          </div>
        </div>
      </section>
      <button
        type="button"
        className={side}
        onClick={() => go(at + 1)}
        disabled={at === last}
        aria-label="Próxima tela"
      >
        <ChevronRight className="h-6 w-6" />
      </button>
    </main>
  );
}
