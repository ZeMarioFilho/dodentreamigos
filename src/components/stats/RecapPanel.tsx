import { useState } from "react";

/** Resenha (noite, mês ou ano): prévia recolhida e texto completo ao expandir. */
export function RecapPanel({
  title,
  subtitle,
  content,
  note,
}: {
  title: string;
  subtitle: string;
  content: string;
  note?: string;
}) {
  const [expanded, setExpanded] = useState(false);
  const blocks = content.split("\n").filter((l) => l.trim().length > 0);
  const preview = blocks.find((l) => !l.startsWith("#")) ?? "";

  return (
    <section className="bg-stats-panel border border-border/80 rounded-sm p-4 sm:p-6 min-w-0">
      <div className="flex flex-wrap items-end justify-between gap-3 mb-4">
        <div>
          <h2 className="text-2xl">📰 {title}</h2>
          <p className="text-sm text-muted-foreground italic">{subtitle}</p>
        </div>
        {note && (
          <span className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
            {note}
          </span>
        )}
      </div>

      {!expanded && (
        <p className="text-sm leading-relaxed text-off-white/90 line-clamp-4">
          {preview.replace(/\*\*/g, "")}
        </p>
      )}

      {expanded && (
        <div className="space-y-3 max-w-3xl">
          {blocks.map((line, i) =>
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
