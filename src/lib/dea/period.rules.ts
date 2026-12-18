/**
 * DEA — Regras puras de APRESENTAÇÃO para Dia/Mês/Ano (Sprint 2).
 * Nenhuma regra estatística oficial é recalculada: apenas combinações dos
 * valores já consolidados nos snapshots das noites.
 */

export const MONTH_ABBR = ["JAN", "FEV", "MAR", "ABR", "MAI", "JUN", "JUL", "AGO", "SET", "OUT", "NOV", "DEZ"] as const;

/** Pontuação diária: ((Vitórias + Vitória Bônus) × 1000) + Bandeiras + Bloqueios. */
export function dailyScore(p: { victory: number; victory_bonus: number; captures: number; capblocks: number }) {
  return (p.victory + p.victory_bonus) * 1000 + p.captures + p.capblocks;
}

/** Média de Pontos por Noite = Pontos ÷ Noites (0 quando não participou). */
export function pointsPerNight(points: number, nights: number) {
  return nights > 0 ? points / nights : 0;
}

/** K/D do período = total Matou / total Morreu (nunca média de K/Ds). */
export function periodKd(kills: number, deaths: number) {
  return deaths === 0 ? kills : kills / deaths;
}

export interface PointsEntry {
  /** Chave temporal (YYYY-MM-DD para mês, YYYY-MM para ano). */
  key: string;
  player: string;
  points: number;
}

/**
 * Evolução ACUMULADA de pontos oficiais. Cada eixo recebe o acumulado até ele;
 * eixos sem noites mantêm o valor anterior (sem crescimento inventado).
 */
export function cumulativePoints(
  axis: { key: string; label: string }[],
  entries: PointsEntry[],
  players: string[],
): Array<{ label: string } & Record<string, number | string>> {
  const byKey = new Map<string, PointsEntry[]>();
  for (const e of entries) byKey.set(e.key, [...(byKey.get(e.key) ?? []), e]);
  const running: Record<string, number> = Object.fromEntries(players.map((p) => [p, 0]));
  return axis.map(({ key, label }) => {
    for (const e of byKey.get(key) ?? []) if (e.player in running) running[e.player]! += e.points;
    return { label, ...running };
  });
}

/** Eixo anual obrigatório JAN..DEZ. */
export function yearAxis(year: string) {
  return MONTH_ABBR.map((label, i) => ({ key: `${year}-${String(i + 1).padStart(2, "0")}`, label }));
}

export interface HumiliationMatrix {
  /** Linhas: quem sofreu. */
  victims: string[];
  /** Colunas: quem realizou. */
  attackers: string[];
  /** matrix[vítima][autor] */
  matrix: Record<string, Record<string, number>>;
  totalsByVictim: Record<string, number>;
  totalsByAttacker: Record<string, number>;
  total: number;
}

/** Matriz "quem humilhou quem" a partir dos Kills corpo a corpo oficiais. */
export function buildHumiliationMatrix(
  rows: { player_id: string | null; target_player_id: string | null }[],
  nameById: Map<string, string>,
): HumiliationMatrix {
  const matrix: Record<string, Record<string, number>> = {};
  const totalsByVictim: Record<string, number> = {};
  const totalsByAttacker: Record<string, number> = {};
  let total = 0;
  for (const row of rows) {
    const a = row.player_id ? nameById.get(row.player_id) : undefined;
    const v = row.target_player_id ? nameById.get(row.target_player_id) : undefined;
    if (!a || !v || a === v) continue;
    matrix[v] ??= {};
    matrix[v][a] = (matrix[v][a] ?? 0) + 1;
    totalsByVictim[v] = (totalsByVictim[v] ?? 0) + 1;
    totalsByAttacker[a] = (totalsByAttacker[a] ?? 0) + 1;
    total += 1;
  }
  const order = (t: Record<string, number>) => Object.keys(t).sort((x, y) => t[y]! - t[x]! || x.localeCompare(y));
  return { victims: order(totalsByVictim), attackers: order(totalsByAttacker), matrix, totalsByVictim, totalsByAttacker, total };
}

/**
 * Classificação OFICIAL de Mês/Ano, critério a critério (nunca soma ponderada):
 *   1. Pontos (ranking_points)        DESC
 *   2. Vitórias + Vitórias Bônus      DESC
 *   3. Bandeiras + Bloqueios          DESC
 *   4. Matou (kills)                  DESC
 *   5. K/D                            DESC
 * Retorna zero quando os cinco critérios são iguais: os jogadores dividem a
 * mesma posição (mesma regra do ranking da noite). Não há desempate por nome.
 */
export interface OfficialRankingRow {
  ranking_points: number;
  victory: number;
  victory_bonus: number;
  captures: number;
  capblocks: number;
  kills: number;
  kd: number;
}

export function compareOfficialRanking(a: OfficialRankingRow, b: OfficialRankingRow): number {
  return (
    b.ranking_points - a.ranking_points ||
    b.victory + b.victory_bonus - (a.victory + a.victory_bonus) ||
    b.captures + b.capblocks - (a.captures + a.capblocks) ||
    b.kills - a.kills ||
    b.kd - a.kd
  );
}

/**
 * Ordena pela classificação oficial e atribui as posições. Empatados nos cinco
 * critérios dividem a posição (1, 1, 3...). Entre empatados, o nickname só
 * define a ordem de exibição, nunca a posição.
 */
export function rankOfficial<T extends OfficialRankingRow & { nickname: string }>(rows: T[]): (T & { position: number })[] {
  const sorted = [...rows].sort((a, b) => compareOfficialRanking(a, b) || a.nickname.localeCompare(b.nickname));
  let position = 0;
  return sorted.map((row, i) => {
    if (i === 0 || compareOfficialRanking(sorted[i - 1]!, row) !== 0) position = i + 1;
    return { ...row, position };
  });
}

/**
 * Jogadores que dividem a posição com alguém (empate nos cinco critérios).
 * Usado apenas para apresentação (selo informativo).
 */
export function findAbsoluteTies<T extends OfficialRankingRow & { player_id: string }>(rows: T[]): Set<string> {
  const ties = new Set<string>();
  for (let i = 1; i < rows.length; i++) {
    if (compareOfficialRanking(rows[i - 1]!, rows[i]!) === 0) {
      ties.add(rows[i - 1]!.player_id);
      ties.add(rows[i]!.player_id);
    }
  }
  return ties;
}

/**
 * Heatmap DEA: intensidade relativa (0..1) do valor dentro da própria coluna.
 * Retorna null quando o valor é o piso/zero (exibido em tom neutro).
 */
export function heatIntensity(values: number[], v: number): number | null {
  if (values.length === 0) return null;
  const min = Math.min(...values);
  const max = Math.max(...values);
  if (max === min) return v > 0 ? 0.6 : null;
  const t = (v - min) / (max - min);
  return t <= 0 && v <= 0 ? null : t;
}
