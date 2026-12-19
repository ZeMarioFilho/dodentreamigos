import { describe, expect, it } from "vitest";
import { bestPartners, minSample, monthLabel, rankMaps, rivals, splitTopBottom, weaponsByCategory, type PlayerMap, type PlayerMate } from "./jogador.queries";

const M = (pid: string, o: Partial<PlayerMate>): PlayerMate => ({
  pid,
  together: 0,
  together_won: 0,
  together_lost: 0,
  together_kills: 0,
  together_deaths: 0,
  opposed: 0,
  opposed_won: 0,
  opposed_lost: 0,
  ...o,
});

const MAP = (code: string, o: Partial<PlayerMap>): PlayerMap => ({
  map_id: code,
  code,
  name: code,
  dea_name: null,
  dod_image_url: null,
  played: 1,
  rounds: 0,
  rounds_won: 0,
  rounds_lost: 0,
  kills: 0,
  deaths: 0,
  captures: 0,
  capblocks: 0,
  conquests: 0,
  vict: 0,
  ...o,
});

describe("Ficha do jogador", () => {
  it("amostra mínima: 2% dos rounds, nunca abaixo de 20", () => {
    expect(minSample(100)).toBe(20);
    expect(minSample(6739)).toBe(135);
  });

  it("melhores parceiros pelo % de rounds vencidos juntos, ignorando amostras pequenas", () => {
    const mates = [
      M("a", { together: 100, together_won: 60, together_kills: 120, together_deaths: 60 }),
      M("b", { together: 200, together_won: 140 }),
      M("c", { together: 10, together_won: 10 }),
      M("d", { together: 100, together_won: 30 }),
    ];
    const best = bestPartners(mates, 20, 5);
    expect(best.map((m) => m.pid)).toEqual(["b", "a", "d"]);
    expect(best[1]!.kd).toBe(2);
    expect(bestPartners(mates, 20, 1, true).map((m) => m.pid)).toEqual(["d"]);
  });

  it("rivais: fregueses e carrascos pelo % de rounds vencidos contra", () => {
    const mates = [M("x", { opposed: 50, opposed_won: 40 }), M("y", { opposed: 50, opposed_won: 10 }), M("z", { opposed: 5, opposed_won: 0 })];
    expect(rivals(mates, 20).map((m) => m.pid)).toEqual(["x", "y"]);
    expect(rivals(mates, 20, 5, true).map((m) => m.pid)).toEqual(["y", "x"]);
  });

  it("mapas ordenados por % vencidos e K/D, com amostra mínima", () => {
    const maps = [
      MAP("m1", { rounds: 40, rounds_won: 20, kills: 80, deaths: 40 }),
      MAP("m2", { rounds: 40, rounds_won: 20, kills: 90, deaths: 30 }),
      MAP("m3", { rounds: 40, rounds_won: 30 }),
      MAP("m4", { rounds: 5, rounds_won: 5 }),
    ];
    expect(rankMaps(maps, 10).map((m) => m.code)).toEqual(["m3", "m2", "m1"]);
    expect(rankMaps(maps, 10, true).map((m) => m.code)).toEqual(["m1", "m2", "m3"]);
  });

  it("agrupa armas por categoria do cadastro", () => {
    const catalog = new Map([
      ["k98", { dod_name: "k98", dea_name: "K98", image_url: null, category: "Arma de fogo" }],
      ["spade", { dod_name: "spade", dea_name: "Pá", image_url: null, category: "Pá" }],
    ]);
    const rows = weaponsByCategory(
      [
        { weapon: "k98", kills: 10, deaths: 2 },
        { weapon: "spade", kills: 3, deaths: 0 },
        { weapon: "nova", kills: 1, deaths: 1 },
      ],
      catalog,
    );
    expect(rows).toEqual([
      { category: "Arma de fogo", kills: 10, deaths: 2 },
      { category: "Pá", kills: 3, deaths: 0 },
      { category: "Outras", kills: 1, deaths: 1 },
    ]);
  });

  it("separa melhores e piores sem repetir ninguém", () => {
    expect(splitTopBottom([1, 2, 3], 5)).toEqual({ top: [1, 2], bottom: [3] });
    expect(splitTopBottom([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], 5)).toEqual({ top: [1, 2, 3, 4, 5], bottom: [12, 11, 10, 9, 8] });
    expect(splitTopBottom([], 5)).toEqual({ top: [], bottom: [] });
  });

  it("rótulo curto do mês", () => {
    expect(monthLabel("2026-08")).toBe("ago/26");
  });
});
