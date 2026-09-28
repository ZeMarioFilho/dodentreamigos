import { describe, expect, it } from "vitest";
import {
  buildHumiliationMatrix,
  cumulativePoints,
  dailyScore,
  heatIntensity,
  periodKd,
  periodScore,
  pointsPerNight,
  yearAxis,
} from "./period.rules";

describe("Sprint 2 — regras de apresentação", () => {
  it("Pontuação diária = ((V + VB) × 1000) + Bandeiras + Bloqueios", () => {
    expect(dailyScore({ victory: 26, victory_bonus: 3, captures: 111, capblocks: 11 })).toBe(29122);
  });
  it("Pontuação mensal/anual = Pontos × 100000 + diária", () => {
    expect(periodScore({ ranking_points: 47, victory: 82, victory_bonus: 12, captures: 1142, capblocks: 186 })).toBe(4_795_328);
  });
  it("K/D do período é total/total, não média", () => {
    expect(periodKd(300, 200)).toBe(1.5);
    expect(periodKd(10, 0)).toBe(10);
  });
  it("Média de Pontos por Noite", () => {
    expect(pointsPerNight(22, 4)).toBe(5.5);
    expect(pointsPerNight(0, 0)).toBe(0);
  });
  it("Evolução anual tem JAN..DEZ e não cresce em meses sem noites", () => {
    const axis = yearAxis("2026");
    expect(axis.map((a) => a.label)).toEqual(["JAN", "FEV", "MAR", "ABR", "MAI", "JUN", "JUL", "AGO", "SET", "OUT", "NOV", "DEZ"]);
    const s = cumulativePoints(axis, [
      { key: "2026-02", player: "A", points: 11 },
      { key: "2026-05", player: "A", points: 9 },
      { key: "2026-05", player: "B", points: 7 },
    ], ["A", "B"]);
    expect(s[0]).toMatchObject({ A: 0, B: 0 });
    expect(s[2]).toMatchObject({ A: 11, B: 0 });
    expect(s[4]).toMatchObject({ A: 20, B: 7 });
    expect(s[11]).toMatchObject({ A: 20, B: 7 });
  });
  it("Matriz de humilhações: linhas = vítima, colunas = autor, totais", () => {
    const names = new Map([["1", "Ana"], ["2", "Bia"], ["3", "Caio"]]);
    const m = buildHumiliationMatrix([
      { player_id: "1", target_player_id: "2" },
      { player_id: "1", target_player_id: "2" },
      { player_id: "3", target_player_id: "1" },
      { player_id: "2", target_player_id: "2" },
      { player_id: null, target_player_id: "1" },
    ], names);
    expect(m.matrix["Bia"]!["Ana"]).toBe(2);
    expect(m.victims).toEqual(["Bia", "Ana"]);
    expect(m.attackers).toEqual(["Ana", "Caio"]);
    expect(m.totalsByVictim["Bia"]).toBe(2);
    expect(m.total).toBe(3);
  });
  it("Heatmap: intensidade relativa à coluna; zero fica neutro", () => {
    expect(heatIntensity([0, 5, 10], 10)).toBe(1);
    expect(heatIntensity([0, 5, 10], 5)).toBe(0.5);
    expect(heatIntensity([0, 5, 10], 0)).toBeNull();
    expect(heatIntensity([3, 3], 3)).toBe(0.6);
  });
});
