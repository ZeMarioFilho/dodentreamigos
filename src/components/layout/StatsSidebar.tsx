import { Link, useRouterState } from "@tanstack/react-router";
import { BarChart3, BookOpen, CalendarDays, CalendarRange, Handshake, Users, Map as MapIcon, Swords } from "lucide-react";

type Item = {
  label: string;
  icon: typeof BarChart3;
  to?: "/estatisticas" | "/estatisticas/dia" | "/estatisticas/mes" | "/estatisticas/ano" | "/estatisticas/jogadores" | "/estatisticas/confronto" | "/estatisticas/duplas" | "/estatisticas/mapas" | "/estatisticas/como-funciona" | "/conquistas";
};

const ITEMS: Item[] = [
  { label: "Visão Geral", icon: BarChart3, to: "/estatisticas" },
  { label: "Por Dia", icon: CalendarDays, to: "/estatisticas/dia" },
  { label: "Por Mês", icon: CalendarRange, to: "/estatisticas/mes" },
  { label: "Por Ano", icon: CalendarRange, to: "/estatisticas/ano" },
  { label: "Jogadores", icon: Users, to: "/estatisticas/jogadores" },
  { label: "Confronto", icon: Swords, to: "/estatisticas/confronto" },
  { label: "Duplas", icon: Handshake, to: "/estatisticas/duplas" },
  { label: "Mapas", icon: MapIcon, to: "/estatisticas/mapas" },
  { label: "REGRAS\n", icon: BookOpen, to: "/estatisticas/como-funciona" },
];

const base =
  "flex items-center gap-3 px-3 py-2 rounded-sm font-mono text-[11px] uppercase tracking-widest transition-colors whitespace-nowrap";

/**
 * Navegação lateral da área de Estatísticas.
 * Desktop: coluna persistente. Mobile: faixa rolável horizontalmente.
 */
export function StatsSidebar() {
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  return (
    <nav
      aria-label="Seções de estatísticas"
      className="w-full min-w-0 max-w-full overflow-hidden no-scrollbar lg:sticky lg:top-24 lg:max-h-[calc(100vh-7rem)] lg:overflow-y-auto bg-card/50 border border-border rounded-sm p-2 lg:p-3 z-20"
    >
      <div className="hidden lg:block px-2 pb-2 mb-1 border-b border-border/60 text-[10px] font-mono uppercase tracking-[0.2em] text-muted-foreground">
        Estatísticas
      </div>
      <ul className="flex w-full min-w-0 max-w-full lg:flex-col gap-1 overflow-x-auto no-scrollbar lg:overflow-visible">
        {ITEMS.map((item) => {
          const isActive = item.to === "/estatisticas" ? pathname === "/estatisticas" || pathname === "/estatisticas/" : pathname === item.to || (item.to === "/estatisticas/mapas" && pathname.startsWith("/estatisticas/mapas/")) || (item.to === "/estatisticas/jogadores" && pathname.startsWith("/estatisticas/jogadores/"));
          if (!item.to) {
            return (
              <li key={item.label}>
                <span
                  aria-disabled="true"
                  title="Em breve"
                  className={`${base} text-muted-foreground/40 cursor-not-allowed`}
                >
                  <item.icon className="w-4 h-4 shrink-0" />
                  {item.label}
                </span>
              </li>
            );
          }
          return (
            <li key={item.label}>
              <Link
                to={item.to}
                className={`${base} ${
                  isActive
                    ? "text-off-white bg-burnt-red/20 border-l-2 border-burnt-red"
                    : "text-muted-foreground hover:text-off-white hover:bg-military-green/15"
                }`}
              >
                <item.icon className={`w-4 h-4 shrink-0 ${isActive ? "text-burnt-red" : ""}`} />
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
