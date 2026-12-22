/**
 * DEA — Regras dos rankings de duplas (puras, sem acesso a dados).
 *
 * Dupla = dois jogadores no mesmo time, no mesmo round.
 * Ordem oficial: maior % de rounds vencidos juntos; empate decidido por mais rounds juntos.
 * Amostra mínima: 1/4 dos rounds da dupla que mais jogou no mesmo recorte, e nunca menos de 10.
 */

/** Recorte compacto vindo do banco: [dupla, rounds, vencidos, kills, mortes]. */
export type DuoRow = [id: number, rounds: number, won: number, kills: number, deaths: number];

export interface DuoTotals {
  id: number;
  x: string;
  y: string;
  rounds: number;
  won: number;
  lost: number;
  kills: number;
  deaths: number;
  captures: number;
  capblocks: number;
  nights: number;
  allies_rounds: number;
  allies_won: number;
  axis_rounds: number;
  axis_won: number;
  /** Noites em que a dupla terminou em 1º e 2º. */
  one_two: number;
}

export interface DuoPlayerTotals {
  player_id: string;
  rounds: number;
  won: number;
}

export interface RankedDuo {
  id: number;
  rounds: number;
  won: number;
  kills: number;
  deaths: number;
  winRate: number;
  killsPerRound: number;
}

export interface DuoRanking {
  min: number;
  rows: RankedDuo[];
}

export type DuoOrder = "win" | "kills";

export const MIN_DUO_ROUNDS = 10;

const share = (part: number, total: number) => (total > 0 ? part / total : 0);

/** Mínimo de rounds juntos para entrar no ranking de um recorte. */
export function duoMinRounds(rounds: number[]): number {
  return Math.max(MIN_DUO_ROUNDS, Math.ceil(Math.max(0, ...rounds) / 4));
}

/** Ranking de um recorte (geral, ano, mês, mapa ou arma), já com a amostra mínima aplicada. */
export function rankDuos(rows: DuoRow[], order: DuoOrder = "win"): DuoRanking {
  const min = duoMinRounds(rows.map((r) => r[1]));
  const ranked = rows
    .filter((r) => r[1] >= min)
    .map(([id, rounds, won, kills, deaths]) => ({ id, rounds, won, kills, deaths, winRate: share(won, rounds), killsPerRound: share(kills, rounds) }));
  const key = (d: RankedDuo) => (order === "win" ? d.winRate : d.killsPerRound);
  ranked.sort((a, b) => key(b) - key(a) || b.rounds - a.rounds || a.id - b.id);
  return { min, rows: ranked };
}

export const overallRows = (pairs: DuoTotals[]): DuoRow[] => pairs.map((p) => [p.id, p.rounds, p.won, p.kills, p.deaths]);

export const sideRows = (pairs: DuoTotals[], side: "allies" | "axis"): DuoRow[] =>
  pairs.map((p) => (side === "allies" ? [p.id, p.allies_rounds, p.allies_won, 0, 0] : [p.id, p.axis_rounds, p.axis_won, 0, 0]));

export interface DuoChemistry {
  /** % de rounds vencidos quando estão no mesmo time. */
  together: number;
  /** Média do % de rounds vencidos de cada um nos rounds sem o outro no time. */
  apart: number;
  /** together − apart. Positivo = rendem mais juntos. */
  gain: number;
}

/** Quanto a dupla rende junta em comparação com cada um sem o parceiro. Nulo se um deles nunca jogou sem o outro. */
export function duoChemistry(pair: DuoTotals, players: Map<string, DuoPlayerTotals>): DuoChemistry | null {
  const a = players.get(pair.x);
  const b = players.get(pair.y);
  if (!a || !b || a.rounds <= pair.rounds || b.rounds <= pair.rounds) return null;
  const apart = ((a.won - pair.won) / (a.rounds - pair.rounds) + (b.won - pair.won) / (b.rounds - pair.rounds)) / 2;
  const together = share(pair.won, pair.rounds);
  return { together, apart, gain: together - apart };
}

/** Dupla com o maior valor por round em um total (kills, bandeiras, bloqueios). */
export function topPerRound(pairs: DuoTotals[], key: "kills" | "captures" | "capblocks"): { pair: DuoTotals; value: number } | null {
  let best: { pair: DuoTotals; value: number } | null = null;
  for (const pair of pairs) {
    const value = share(pair[key], pair.rounds);
    if (!best || value > best.value) best = { pair, value };
  }
  return best;
}
