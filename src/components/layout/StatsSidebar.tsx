import { Link } from "@tanstack/react-router";
import { BarChart3, CalendarDays, Users, Map as MapIcon, Award, Trophy } from "lucide-react";

type Item = {
  label: string;
  icon: typeof BarChart3;
  to?: "/estatisticas" | "/estatisticas/dia" | "/estatisticas/jogadores" | "/estatisticas/mapas" | "/conquistas";
};

const ITEMS: Item[] = [
  { label: "Visão Geral", icon: BarChart3, to: "/estatisticas" },
  { label: "Resultados por Dia", icon: CalendarDays, to: "/estatisticas/dia" },
  { label: "Jogadores", icon: Users, to: "/estatisticas/jogadores" },
  { label: "Mapas", icon: MapIcon, to: "/estatisticas/mapas" },
  { label: "Conquistas", icon: Award, to: "/conquistas" },
  { label: "Recordes", icon: Trophy },
];

const base =
  "flex items-center gap-3 px-3 py-2 rounded-sm font-mono text-[11px] uppercase tracking-widest transition-colors whitespace-nowrap";

/**
 * Navegação lateral da área de Estatísticas.
 * Desktop: coluna persistente. Mobile: faixa rolável horizontalmente.
 */
export function StatsSidebar({ active }: { active: string }) {
  return (
    <nav
      aria-label="Seções de estatísticas"
      className="lg:sticky lg:top-24 bg-card/50 border border-border rounded-sm p-2 lg:p-3"
    >
      <div className="hidden lg:block px-2 pb-2 mb-1 border-b border-border/60 text-[10px] font-mono uppercase tracking-[0.2em] text-muted-foreground">
        Estatísticas
      </div>
      <ul className="flex lg:flex-col gap-1 overflow-x-auto lg:overflow-visible">
        {ITEMS.map((item) => {
          const isActive = item.label === active;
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
