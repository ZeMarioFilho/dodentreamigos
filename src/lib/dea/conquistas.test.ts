import { describe, expect, it } from "vitest";
import {
  ACHIEVEMENTS,
  COLLECTION,
  GROUPS,
  INSIGNIAS,
  TOTAL_CARDS,
  TOTAL_LEVELS,
  levelOf,
  progressToNext,
  rankOf,
  rarity,
  summarize,
  tenureYears,
  withTenure,
  type MetricKey,
  type Metrics,
} from "./conquistas.rules";

const zero = (): Metrics =>
  Object.fromEntries(
    COLLECTION.map((a) => [a.metric, 0]),
  ) as Metrics;

describe("catálogo", () => {
  it("tem 30 conquistas + 5 insígnias, cartas de 1 a 35, 5 níveis crescentes e ids únicos", () => {
    expect(ACHIEVEMENTS).toHaveLength(30);
    expect(INSIGNIAS).toHaveLength(5);
    expect(TOTAL_CARDS).toBe(35);
    expect(TOTAL_LEVELS).toBe(175);
    expect(COLLECTION.map((a) => a.card).sort((x, y) => x - y)).toEqual(Array.from({ length: 35 }, (_, i) => i + 1));
    expect(new Set(COLLECTION.map((a) => a.id)).size).toBe(35);
    for (const a of COLLECTION) {
      expect(a.levels).toHaveLength(5);
      for (let i = 1; i < 5; i++) expect(a.levels[i]!).toBeGreaterThan(a.levels[i - 1]!);
    }
    for (const a of ACHIEVEMENTS) expect(GROUPS.some((g) => g.id === a.group)).toBe(true);
    for (const a of INSIGNIAS) expect(a.group).toBe("insignias");
  });

  it("usa os níveis combinados", () => {
    const by = (id: string) => ACHIEVEMENTS.find((a) => a.id === id)!.levels;
    expect(by("sniper")).toEqual([1000, 2500, 5000, 10000, 25000]);
    expect(by("melee")).toEqual([10, 50, 100, 500, 1000]);
    expect(by("night_kd")).toEqual([1.75, 2, 2.25, 2.5, 2.75]);
    expect(by("map_dominations")).toEqual([2, 4, 6, 8, 10]);
    expect(by("map_owner")).toEqual([50, 100, 250, 500, 1000]);
    expect(INSIGNIAS.find((i) => i.id === "night_streak")!.levels).toEqual([10, 25, 50, 100, 125]);
  });
});

describe("níveis e progresso", () => {
  it("conta o nível pelo limite atingido", () => {
    expect(levelOf([10, 50, 100, 500, 1000], 0)).toBe(0);
    expect(levelOf([10, 50, 100, 500, 1000], 10)).toBe(1);
    expect(levelOf([10, 50, 100, 500, 1000], 499)).toBe(3);
    expect(levelOf([10, 50, 100, 500, 1000], 5000)).toBe(5);
    expect(levelOf([1.75, 2, 2.25, 2.5, 2.75], 2.17)).toBe(2);
  });

  it("mede o progresso entre o nível atual e o próximo", () => {
    expect(progressToNext([10, 50, 100, 500, 1000], 30)).toEqual({ level: 1, next: 50, ratio: 0.5 });
    expect(progressToNext([10, 50, 100, 500, 1000], 2000)).toEqual({ level: 5, next: null, ratio: 1 });
  });
});

describe("patentes", () => {
  it("segue Soldado 0, Cabo 10, Sargento 25, Tenente 50, Capitão 90, Major 125, General 160", () => {
    expect(rankOf(0).name).toBe("Soldado");
    expect(rankOf(9).name).toBe("Soldado");
    expect(rankOf(10).name).toBe("Cabo");
    expect(rankOf(89).name).toBe("Tenente");
    expect(rankOf(90).name).toBe("Capitão");
    expect(rankOf(124).name).toBe("Capitão");
    expect(rankOf(159).name).toBe("Major");
    expect(rankOf(160).name).toBe("General");
    expect(rankOf(175).next).toBeNull();
  });

  it("insígnias contam níveis e dão carta", () => {
    const m = zero();
    m.month_champion = 13; // nível 3
    m.night_streak = 125; // nível 5: carta
    const s = summarize(m);
    expect(s.totalLevels).toBe(8);
    expect(s.cards).toBe(1);
  });

  it("soma níveis e conta cartas só no nível 5", () => {
    const m = zero();
    m.melee = 1000; // nível 5: carta
    m.class_sniper = 5000; // nível 3
    const s = summarize(m);
    expect(s.totalLevels).toBe(8);
    expect(s.cards).toBe(1);
    expect(s.rank.name).toBe("Soldado");
  });
});

describe("raridade e tempo de casa", () => {
  it("calcula o % de jogadores em cada nível", () => {
    const a = zero();
    const b = zero();
    a.melee = 60;
    b.melee = 5;
    expect(rarity([{ metrics: a }, { metrics: b }]).get("melee")).toEqual([0.5, 0.5, 0, 0, 0]);
  });

  it("conta os anos pela virada do ano e usa a 1ª noite sem cadastro", () => {
    expect(tenureYears({ start_year: 2006, first_night: "2025-01-05" }, 2026)).toBe(20);
    expect(tenureYears({ start_year: null, first_night: "2025-03-27" }, 2026)).toBe(1);
    expect(tenureYears({ start_year: null, first_night: null }, 2026)).toBe(0);
    const p = withTenure({ player_id: "x", start_year: 2006, first_night: null, metrics: zero(), year_medals: [] }, 2026);
    expect(p.metrics.tenure).toBe(20);
    expect(summarize(p.metrics).cards).toBe(1);
  });

  it("todas as métricas das conquistas existem no tipo", () => {
    const keys = new Set<MetricKey>(Object.keys(zero()) as MetricKey[]);
    for (const a of COLLECTION) expect(keys.has(a.metric)).toBe(true);
  });
});
