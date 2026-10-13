import { Link, useRouterState } from "@tanstack/react-router";
import { CalendarRange, Map as MapIcon, Trophy } from "lucide-react";
import { RANKING_SECTIONS, sectionFromPath, type RankingSection } from "@/lib/dea/rankings.rules";

const ICONS: Record<RankingSection, typeof Trophy> = { geral: Trophy, mapa: MapIcon, mes: CalendarRange };
const base =
  "flex items-center gap-3 px-3 py-2 rounded-sm font-mono text-[11px] uppercase tracking-widest transition-colors whitespace-nowrap";

/** Navegação lateral de Rankings (mesmo padrão do menu de Estatísticas). Novas seções: incluir em RANKING_SECTIONS. */
export function RankingsSidebar() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const active = sectionFromPath(pathname);
  return (
    <nav
      aria-label="Seções de rankings"
      className="w-full min-w-0 max-w-full overflow-hidden lg:sticky lg:top-24 bg-card/50 border border-border rounded-sm p-2 lg:p-3 z-20"
    >
      <div className="hidden lg:block px-2 pb-2 mb-1 border-b border-border/60 text-[10px] font-mono uppercase tracking-[0.2em] text-muted-foreground">
        Rankings
      </div>
      <ul className="flex w-full min-w-0 lg:flex-col gap-1 overflow-x-auto no-scrollbar lg:overflow-visible">
        {RANKING_SECTIONS.map((s) => {
          const Icon = ICONS[s.key];
          const isActive = s.key === active;
          return (
            <li key={s.key}>
              <Link
                to={s.to}
                aria-current={isActive ? "page" : undefined}
                className={`${base} ${isActive ? "text-off-white bg-burnt-red/20 border-l-2 border-burnt-red" : "text-muted-foreground hover:text-off-white hover:bg-military-green/15"}`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${isActive ? "text-burnt-red" : ""}`} />
                {s.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
