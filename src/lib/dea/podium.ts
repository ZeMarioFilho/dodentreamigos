import { MONTH_NAMES_PT } from "./temporal";

/** Pódio: apenas apresentação — usa a ordem já oficial da tela, sem reordenar. */
export const PODIUM_SIZE = { day: 3, month: 5, year: 5 } as const;

export function podiumTop<T>(rows: T[], n: number, position: (r: T, i: number) => number) {
  return rows.slice(0, n).map((row, i) => ({ row, position: position(row, i) }));
}

/** Ordem visual dos cartões: 1º no centro, demais alternando ao redor. */
export function podiumVisualOrder<T extends { position: number }>(items: T[]): T[] {
  const left: T[] = [];
  const right: T[] = [];
  items.slice(1).forEach((it, i) => (i % 2 === 0 ? left : right).push(it));
  return [...left.reverse(), ...(items[0] ? [items[0]] : []), ...right];
}

export function podiumDayLabel(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  return `${String(d).padStart(2, "0")} de ${MONTH_NAMES_PT[(m ?? 1) - 1]} de ${y}`.toUpperCase();
}
export function podiumMonthLabel(key: string) {
  const [y, m] = key.split("-").map(Number);
  return `${MONTH_NAMES_PT[(m ?? 1) - 1]} de ${y}`.toUpperCase();
}

/** Linha "Pontos - 40" do cartão; sem valor registrado, não mostra nada. */
export function podiumPointsLabel(points: number | null | undefined): string | null {
  if (points === null || points === undefined) return null;
  return `Pontos - ${points.toLocaleString("pt-BR")}`;
}
