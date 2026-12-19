import { describe, expect, it } from "vitest";
import { duelTimeline, mergeWeapons, nightsAhead, pct, sumNights, weaponLabel, type ConfrontoNight } from "./confronto.queries";

const N = (date: string, o: Partial<ConfrontoNight>): ConfrontoNight => ({
  game_session_id: date,
  game_date: date,
  a_pos: null,
  b_pos: null,
  a_points: 0,
  b_points: 0,
  a_kills: 0,
  b_kills: 0,
  a_deaths: 0,
  b_deaths: 0,
  a_vict: 0,
  b_vict: 0,
  opposed: 0,
  together: 0,
  a_wins: 0,
  b_wins: 0,
  a_kills_b: 0,
  b_kills_a: 0,
  a_dom: 0,
  b_dom: 0,
  ...o,
});

describe("Confronto Jogador x Jogador", () => {
  it("conta as noites em que cada um terminou à frente", () => {
    const nights = [
      N("2026-10-01", { a_pos: 1, b_pos: 3 }),
      N("2026-10-02", { a_pos: 4, b_pos: 2 }),
      N("2026-10-03", { a_pos: 2, b_pos: 2 }),
      N("2026-10-04", { a_pos: null, b_pos: 1 }),
    ];
    expect(nightsAhead(nights)).toEqual({ a: 1, b: 1, tie: 1 });
  });

  it("soma campos das noites em comum", () => {
    expect(sumNights([N("x", { a_points: 5 }), N("y", { a_points: 7 })], "a_points")).toBe(12);
  });

  it("acumula os rounds vencidos da noite mais antiga para a mais recente, só onde houve confronto", () => {
    const t = duelTimeline([
      N("2026-10-03", { opposed: 4, a_wins: 1, b_wins: 3 }),
      N("2026-10-01", { opposed: 5, a_wins: 3, b_wins: 2 }),
      N("2026-10-02", { opposed: 0 }),
    ]);
    expect(t).toEqual([
      { date: "2026-10-01", a: 3, b: 2 },
      { date: "2026-10-03", a: 4, b: 5 },
    ]);
  });

  it("junta as armas dos dois lados ordenando pelo total", () => {
    const rows = mergeWeapons(
      [{ weapon: "mp40", kills: 2 }, { weapon: "spade", kills: 1 }],
      [{ weapon: "thompson", kills: 5 }, { weapon: "spade", kills: 3 }],
    );
    expect(rows).toEqual([
      { weapon: "thompson", a: 0, b: 5 },
      { weapon: "spade", a: 1, b: 3 },
      { weapon: "mp40", a: 2, b: 0 },
    ]);
  });

  it("usa o nome do cadastro de armas e protege divisões por zero", () => {
    const catalog = new Map([["spade", { dod_name: "spade", dea_name: "Pá", image_url: null, category: "Pá" }]]);
    expect(weaponLabel("spade", catalog)).toBe("Pá");
    expect(weaponLabel("mp40", catalog)).toBe("mp40");
    expect(weaponLabel("desconhecida")).toBe("Arma desconhecida");
    expect(pct(1, 0)).toBe(0);
    expect(pct(1, 3)).toBe(33);
  });
});
