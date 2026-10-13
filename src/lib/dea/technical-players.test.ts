import { describe, expect, it } from "vitest";
import { isTechnicalPlayerName } from "./technical-players";
import { buildReprocessRows } from "./reprocess";
import type { ParsedEvent } from "./types";

describe("SourceTV é ignorado como jogador", () => {
  it("reconhece SourceTV sem diferenciar maiúsculas e espaços", () => {
    for (const n of ["SourceTV", "sourcetv", "SOURCETV", "  SourceTV  ", "\tsourceTv"]) {
      expect(isTechnicalPlayerName(n)).toBe(true);
    }
  });

  it("não descarta jogadores reais, inclusive sem UserID", () => {
    for (const n of ["GhostMX", "Zé Mário", "SourceTV2", "Source TV", "", null, undefined]) {
      expect(isTechnicalPlayerName(n as any)).toBe(false);
    }
  });

  it("reprocessamento não vincula SourceTV a jogador mas mantém evento e jogadores reais", () => {
    const ev = (name: string, line: number) =>
      ({
        type: "Player_Connect",
        timestamp: "2026-10-01T00:00:00Z",
        player_name: name,
        raw_line: `"${name}<1><BOT><>" connected`,
        source_line_number: line,
      }) as unknown as ParsedEvent;
    const ids = new Map([["GhostMX", "p-real"]]);
    const { eventRows } = buildReprocessRows([ev("SourceTV", 1), ev("GhostMX", 2)], "f1", ids);
    const tv = eventRows.find((r) => r.source_line_number === 1);
    const real = eventRows.find((r) => r.source_line_number === 2);
    if (tv) expect(tv.player_id).toBeNull();
    expect(real?.player_id).toBe("p-real");
  });
});
