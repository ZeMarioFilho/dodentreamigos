import { describe, expect, it } from "vitest";
import {
  isSingleNight,
  monthsByYear,
  recordHolders,
  recordWhen,
  titleCount,
  titleStreaks,
  yearPodiums,
  type HallMonthRow,
  type HallRecordRow,
} from "./hall.rules";

const m = (month: string, player_id: string): HallMonthRow => ({ month, player_id, points: 10 });
const rec = (over: Partial<HallRecordRow>): HallRecordRow => ({
  id: "noite_kills", value: 1, player_id: "a", date: "2026-01-01", until: null, map: null, ...over,
});

describe("Hall da História", () => {
  it("sequência de títulos atravessa a virada do ano e para no mês sem título", () => {
    const rows = [m("2025-11", "a"), m("2025-12", "a"), m("2026-01", "a"), m("2026-02", "b"), m("2026-03", "a")];
    expect(titleStreaks(rows)).toMatchObject([{ player_id: "a", value: 3, date: "2025-11", until: "2026-01" }]);
  });

  it("mês sem noite quebra a sequência; empate traz todas; um título só não é sequência", () => {
    expect(titleStreaks([m("2026-01", "a"), m("2026-03", "a")])).toEqual([]);
    expect(titleStreaks([])).toEqual([]);
    const tie = titleStreaks([m("2026-03", "b"), m("2026-04", "b"), m("2026-01", "a"), m("2026-02", "a")]);
    expect(tie.map((r) => r.player_id)).toEqual(["a", "b"]);
  });

  it("conta títulos e agrupa por ano, com campeões empatados no mesmo mês", () => {
    const rows = [m("2025-12", "a"), m("2026-01", "b"), m("2026-01", "a")];
    expect(titleCount(rows)).toEqual([{ player_id: "a", titles: 2 }, { player_id: "b", titles: 1 }]);
    const years = monthsByYear(rows);
    expect(years.map((y) => y.year)).toEqual(["2026", "2025"]);
    expect(years[0]!.months[0]!.champions).toHaveLength(2);
  });

  it("pódio do ano: mais recente primeiro, na ordem das posições", () => {
    const y = (year: number, position: number) => ({ year, position, player_id: `${year}${position}`, points: 1 });
    expect(yearPodiums([y(2025, 1), y(2026, 2), y(2026, 1)]).map((p) => p.rows.map((r) => r.player_id))).toEqual([["20261", "20262"], ["20251"]]);
  });

  it("agrupa o recorde por dono e diz quando foi", () => {
    const holders = recordHolders([rec({ date: "2026-03-08" }), rec({ player_id: "b", date: "2026-01-02" }), rec({ date: "2026-02-01" })]);
    expect(holders.map((h) => [h.player_id, h.rows.length])).toEqual([["b", 1], ["a", 2]]);
    expect(recordWhen(rec({ date: "2026-03-08" }))).toBe("08/03/2026");
    expect(recordWhen(rec({ id: "mes_pontos", date: "2026-03-01" }))).toBe("Março/2026");
    expect(recordWhen(rec({ id: "seguidas", date: "2025-06-26", until: "2026-09-01" }))).toBe("26/06/2025 a 01/09/2026");
    expect(isSingleNight(rec({}))).toBe(true);
    expect(isSingleNight(rec({ id: "mes_pontos" }))).toBe(false);
  });
});
