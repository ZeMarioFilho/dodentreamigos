import { describe, expect, it } from "vitest";
import {
  absenceText,
  bannerVisible,
  dayText,
  findBySlug,
  leaders,
  partialNote,
  playerSlug,
  retroPartners,
  retroProfile,
  retroRivals,
  slugify,
  standings,
  validYear,
  type RetroBoardRow,
} from "./retrospectiva.rules";

const R = (player_id: string, o: Partial<RetroBoardRow> = {}): RetroBoardRow => ({
  player_id,
  nights: 10,
  maps: 0,
  rounds: 100,
  rounds_won: 40,
  kills: 100,
  deaths: 100,
  captures: 10,
  capblocks: 1,
  points: 0,
  nights_won: 0,
  podiums: 0,
  position: 1,
  ...o,
});

describe("perfil", () => {
  const group = [
    { class: "Assault", kills: 530 },
    { class: "Sniper", kills: 190 },
    { class: "Rocket", kills: 40 },
    { class: "Support", kills: 240 },
  ];
  it("escolhe a classe que mais diferencia do grupo, com 25% das kills", () => {
    expect(
      retroProfile(
        [
          { class: "Assault", kills: 57 },
          { class: "Rocket", kills: 30 },
          { class: "Sniper", kills: 13 },
        ],
        100,
        group,
        1000,
      )?.name,
    ).toBe("Caça-Blindados");
    expect(
      retroProfile(
        [
          { class: "Assault", kills: 80 },
          { class: "Rocket", kills: 20 },
        ],
        100,
        group,
        1000,
      )?.name,
    ).toBe("Linha de Frente");
  });
  it("granadas e corpo a corpo entram no total", () => {
    expect(retroProfile([{ class: "Sniper", kills: 50 }], 100, group, 1000)).toMatchObject({
      share: 0.5,
      groupShare: 0.19,
    });
    expect(retroProfile([{ class: "Sniper", kills: 24 }], 100, group, 1000)).toBeNull();
  });
  it("não dá perfil sem amostra", () => {
    expect(retroProfile([{ class: "Sniper", kills: 19 }], 19, group, 1000)).toBeNull();
    expect(retroProfile([], 0, group, 1000)).toBeNull();
  });
});

describe("posições", () => {
  const board = [
    R("a", { kills: 200 }),
    R("b", { kills: 200, nights: 12 }),
    R("c"),
    R("d", { kills: 999, nights: 4 }),
  ];
  it("só conta quem tem 5 noites e divide a posição no empate", () => {
    const rank = (id: string, key: string) =>
      standings(board, id).find((s) => s.criterion.key === key)?.rank;
    expect([rank("a", "kills"), rank("b", "kills"), rank("c", "kills")]).toEqual([1, 1, 3]);
    expect(standings(board, "d")).toEqual([]);
    expect(leaders(board, "kills")).toMatchObject({
      value: 200,
      rows: [{ player_id: "a" }, { player_id: "b" }],
    });
    expect(leaders(board, "nights_won").rows).toEqual([]);
  });
  it("não mostra critério zerado", () => {
    expect(standings(board, "a").some((s) => s.criterion.key === "nights_won")).toBe(false);
  });
});

it("rivais: ignora quem não matou nem morreu", () => {
  expect(retroRivals([{ player_id: "a", killed: 3, died: 0 }])).toEqual({
    nemesis: null,
    victim: { player_id: "a", killed: 3, died: 0 },
  });
  expect(retroRivals([])).toEqual({ nemesis: null, victim: null });
});

it("dupla do ano respeita a amostra mínima", () => {
  const rows = retroPartners(
    [
      { player_id: "a", rounds: 10, won: 10 },
      { player_id: "b", rounds: 50, won: 20 },
      { player_id: "c", rounds: 50, won: 30 },
      { player_id: "d", rounds: 50, won: 0 },
    ],
    20,
  );
  expect(rows.map((r) => r.player_id)).toEqual(["c", "b"]);
});

it("meses e datas", () => {
  const m = (month: number) => ({ month, nights: 1, kills: 1 });
  expect(absenceText([m(1), m(2)], [m(1), m(2)])).toContain("todos os meses");
  expect(absenceText([m(1)], [m(1), m(11)])).toBe("Em novembro você não apareceu.");
  expect(absenceText([m(1)], [m(1), m(2), m(3)])).toBe("Você jogou em 1 mês do ano.");
  expect(dayText("2026-05-12")).toBe("12 de maio");
  expect(dayText("2026-03-01")).toBe("1º de março");
});

it("aviso de parcial e convite seguem o horário de Brasília", () => {
  const g = { year: 2026, last_night: "2026-12-27" };
  expect(partialNote(g, new Date("2027-01-01T02:59:00Z"))).toBe("Números até 27/12");
  expect(partialNote(g, new Date("2027-01-01T03:00:00Z"))).toBeNull();
  expect(bannerVisible(new Date("2027-02-01T02:59:00Z"))).toBe(true);
  expect(bannerVisible(new Date("2027-02-01T03:00:00Z"))).toBe(false);
});

it("links por nome, com id quando repete", () => {
  const all = [
    { id: "1", name: "Zé do Bigode" },
    { id: "2", name: "Gustavo[Cap CV]" },
    { id: "3", name: "Ana" },
    { id: "4", name: "ANA" },
    { id: "5", name: "Grupo" },
  ];
  expect(slugify("Gustavo[Cap CV]")).toBe("gustavo-cap-cv");
  expect(findBySlug("ze-do-bigode", all)?.id).toBe("1");
  expect(playerSlug(all[2]!, all)).toBe("3");
  expect(playerSlug(all[4]!, all)).toBe("5");
  for (const p of all) expect(findBySlug(playerSlug(p, all), all)).toBe(p);
  expect(findBySlug("ana", all)).toBeUndefined();
  expect([validYear("2026"), validYear("2024"), validYear("x")]).toEqual([2026, null, null]);
});
