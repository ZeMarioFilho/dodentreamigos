import { describe, expect, it } from "vitest";
import { duoChemistry, duoMinRounds, overallRows, rankDuos, sideRows, topPerRound, type DuoRow, type DuoTotals } from "./duplas.rules";

const D = (id: number, o: Partial<DuoTotals> = {}): DuoTotals => ({
  id,
  x: `x${id}`,
  y: `y${id}`,
  rounds: 100,
  won: 50,
  lost: 40,
  kills: 0,
  deaths: 0,
  captures: 0,
  capblocks: 0,
  nights: 1,
  allies_rounds: 0,
  allies_won: 0,
  axis_rounds: 0,
  axis_won: 0,
  one_two: 0,
  ...o,
});

describe("amostra mínima das duplas", () => {
  it("usa 1/4 da dupla que mais jogou, com piso de 10", () => {
    expect(duoMinRounds([2470, 30])).toBe(618);
    expect(duoMinRounds([20, 5])).toBe(10);
    expect(duoMinRounds([])).toBe(10);
  });
});

describe("rankDuos", () => {
  const rows: DuoRow[] = [
    [1, 100, 50, 400, 300],
    [2, 60, 30, 600, 300],
    [3, 24, 24, 10, 10],
    [4, 40, 24, 80, 80],
  ];

  it("ordena por % vencidos, desempata por rounds e tira quem jogou pouco junto", () => {
    const r = rankDuos(rows);
    expect(r.min).toBe(25);
    expect(r.rows.map((d) => d.id)).toEqual([4, 1, 2]);
  });

  it("ordena por kills por round quando pedido", () => {
    expect(rankDuos(rows, "kills").rows.map((d) => d.id)).toEqual([2, 1, 4]);
  });

  it("recorte vazio não quebra", () => {
    expect(rankDuos([])).toEqual({ min: 10, rows: [] });
  });
});

describe("duoChemistry", () => {
  it("compara o rendimento juntos com o de cada um sem o parceiro", () => {
    const players = new Map([
      ["x1", { player_id: "x1", rounds: 200, won: 90 }],
      ["y1", { player_id: "y1", rounds: 300, won: 110 }],
    ]);
    const c = duoChemistry(D(1), players)!;
    expect(c.together).toBeCloseTo(0.5);
    expect(c.apart).toBeCloseTo(0.35);
    expect(c.gain).toBeCloseTo(0.15);
  });

  it("é nulo quando não há rounds separados para comparar", () => {
    const players = new Map([
      ["x1", { player_id: "x1", rounds: 100, won: 50 }],
      ["y1", { player_id: "y1", rounds: 300, won: 110 }],
    ]);
    expect(duoChemistry(D(1), players)).toBeNull();
    expect(duoChemistry(D(2), players)).toBeNull();
  });
});

describe("recortes por lado e destaques", () => {
  it("separa Aliados e Eixo", () => {
    const p = [D(1, { allies_rounds: 30, allies_won: 20, axis_rounds: 70, axis_won: 30 })];
    expect(sideRows(p, "allies")).toEqual([[1, 30, 20, 0, 0]]);
    expect(sideRows(p, "axis")).toEqual([[1, 70, 30, 0, 0]]);
    expect(overallRows(p)).toEqual([[1, 100, 50, 0, 0]]);
  });

  it("acha a maior média por round, não o maior total", () => {
    const best = topPerRound([D(1, { kills: 900, rounds: 300 }), D(2, { kills: 500, rounds: 100 })], "kills");
    expect(best?.pair.id).toBe(2);
    expect(best?.value).toBe(5);
    expect(topPerRound([], "kills")).toBeNull();
  });
});
