import { describe, expect, it } from "vitest";
import { PODIUM_SIZE, podiumDayLabel, podiumMonthLabel, podiumPointsLabel, podiumTop, podiumVisualOrder } from "./podium";

describe("Pódio", () => {
  const rows = ["a", "b", "c", "d", "e", "f"];
  it("dia mostra 3, mês e ano mostram 5", () => {
    expect(PODIUM_SIZE).toEqual({ day: 3, month: 5, year: 5 });
    expect(podiumTop(rows, PODIUM_SIZE.day, (_, i) => i + 1).map((x) => x.row)).toEqual(["a", "b", "c"]);
    expect(podiumTop(rows, PODIUM_SIZE.month, (_, i) => i + 1)).toHaveLength(5);
  });
  it("mantém a ordem e posição oficiais (inclusive empate)", () => {
    const pos = [1, 1, 3];
    expect(podiumTop(rows, 3, (_, i) => pos[i]!).map((x) => x.position)).toEqual([1, 1, 3]);
  });
  it("1º fica no centro", () => {
    const items = [1, 2, 3, 4, 5].map((position) => ({ position }));
    expect(podiumVisualOrder(items).map((x) => x.position)).toEqual([4, 2, 1, 3, 5]);
    expect(podiumVisualOrder(items.slice(0, 3)).map((x) => x.position)).toEqual([2, 1, 3]);
  });
  it("rótulos do período", () => {
    expect(podiumDayLabel("2026-10-07")).toBe("07 DE OUTUBRO DE 2026");
    expect(podiumMonthLabel("2026-09")).toBe("SETEMBRO DE 2026");
  });
  it("linha de pontos do cartão", () => {
    expect(podiumPointsLabel(40)).toBe("Pontos - 40");
    expect(podiumPointsLabel(1234)).toBe("Pontos - 1.234");
    expect(podiumPointsLabel(0)).toBe("Pontos - 0");
    expect(podiumPointsLabel(null)).toBeNull();
    expect(podiumPointsLabel(undefined)).toBeNull();
  });
});
