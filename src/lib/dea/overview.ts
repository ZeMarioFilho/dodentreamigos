/**
 * DEA — Visão Geral: helpers puros de apresentação.
 * Não cria regra estatística: apenas seleciona líderes (com empates) e ordena
 * valores já consolidados nos snapshots.
 */

export interface Leader<T> {
  value: number;
  items: T[];
  tie: boolean;
}

/** Líder de uma métrica. Empates retornam todos os empatados — sem desempate artificial. */
export function pickLeaders<T>(rows: T[], metric: (r: T) => number): Leader<T> | null {
  let best = 0;
  for (const r of rows) best = Math.max(best, metric(r) ?? 0);
  if (best <= 0) return null;
  const items = rows.filter((r) => (metric(r) ?? 0) === best);
  return { value: best, items, tie: items.length > 1 };
}

/** Top N por métrica, descendente; ignora zeros. Posição compartilhada em empate. */
export function topBy<T>(rows: T[], metric: (r: T) => number, name: (r: T) => string, n = 5) {
  const sorted = rows
    .filter((r) => (metric(r) ?? 0) > 0)
    .sort((a, b) => metric(b) - metric(a) || name(a).localeCompare(name(b), "pt-BR"))
    .slice(0, n);
  return sorted.map((row, i) => {
    const first = sorted.findIndex((r) => metric(r) === metric(row));
    return { row, value: metric(row), position: (first === -1 ? i : first) + 1 };
  });
}

/** Sessão consolidada mais recente (maior game_date/started_at com snapshot). */
export function latestConsolidated<S extends { game_date: string; started_at: string | null; has_snapshot: boolean }>(sessions: S[]): S | null {
  const ok = sessions.filter((s) => s.has_snapshot);
  if (!ok.length) return null;
  return [...ok].sort((a, b) => b.game_date.localeCompare(a.game_date) || (b.started_at ?? "").localeCompare(a.started_at ?? ""))[0] ?? null;
}

export type HistoricRow = { player_id: string; victory: number; kills: number; captures: number; conquests: number };

/** Soma snapshots diários (linha total) por jogador. */
export function sumByPlayer(rows: HistoricRow[]) {
  const map = new Map<string, HistoricRow>();
  for (const r of rows) {
    const acc = map.get(r.player_id) ?? { player_id: r.player_id, victory: 0, kills: 0, captures: 0, conquests: 0 };
    acc.victory += r.victory ?? 0;
    acc.kills += r.kills ?? 0;
    acc.captures += r.captures ?? 0;
    acc.conquests += r.conquests ?? 0;
    map.set(r.player_id, acc);
  }
  return Array.from(map.values());
}
