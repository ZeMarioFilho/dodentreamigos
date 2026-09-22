import { describe, it, expect } from "vitest";
import { parseLogContent } from "./parser";
import { buildReprocessRows, buildEventHash } from "./reprocess";

const SF = "11111111-1111-1111-1111-111111111111";

const LOG = [
  'L 09/13/2026 - 20:14:57: Team "Unassigned" triggered "tick_score" (score "1") (numplayers "0")',
  'L 09/13/2026 - 20:15:02: Could not establish connection to Steam servers. (Result = 3)',
  'L 09/13/2026 - 20:15:10: "DELTA<2><[U:1:123]><Allies>" killed "Rambroba<3><[U:1:456]><Axis>" with "garand"',
  "L 09/13/2026 - 20:15:30: xxxxx totally unknown line xxxxx",
].join("\n");

describe("reprocessamento por arquivo — núcleo puro", () => {
  const parsed = parseLogContent(LOG);
  const { eventRows, unknownRows } = buildReprocessRows(parsed, SF);

  it("A. grava apenas o padrão realmente não reconhecido como UNKNOWN_EVENT", () => {
    expect(unknownRows).toHaveLength(1);
    expect(unknownRows[0]!.raw_line).toContain("totally unknown line");
    expect(unknownRows[0]!.source_file_id).toBe(SF);
  });

  it("B. tick_score e Kill são recriados como eventos reconhecidos", () => {
    const types = eventRows.map((r) => r.event_type);
    expect(types).toContain("Tick_Score");
    expect(types.some((t) => t.toLowerCase().includes("kill"))).toBe(true);
  });

  it("C. evento técnico do Steam não vira UNKNOWN nem round_event", () => {
    expect(unknownRows.some((r) => r.raw_line.includes("Steam servers"))).toBe(false);
  });

  it("D. preserva raw_line, source_line_number e ordem física", () => {
    const lines = eventRows.map((r) => r.source_line_number ?? 0);
    expect([...lines].sort((a, b) => a - b)).toEqual(lines);
    for (const r of eventRows) expect(typeof r.raw_line).toBe("string");
  });

  it("E. event_hash é determinístico (idempotência de repetição)", () => {
    const again = buildReprocessRows(parseLogContent(LOG), SF).eventRows;
    expect(again.map((r) => r.event_hash)).toEqual(eventRows.map((r) => r.event_hash));
    expect(eventRows[0]!.event_hash).toBe(
      buildEventHash(SF, {
        source_line_number: eventRows[0]!.source_line_number,
        timestamp: eventRows[0]!.event_time,
        type: eventRows[0]!.event_type as any,
        raw_line: eventRows[0]!.raw_line,
      } as any),
    );
  });

  it("F. todas as linhas pertencem somente ao source_file informado", () => {
    for (const r of [...eventRows, ...unknownRows]) expect(r.source_file_id).toBe(SF);
  });

  it("G. player_id é resolvido a partir do mapa fornecido", () => {
    const map = new Map([["DELTA", "aaaa"]]);
    const rows = buildReprocessRows(parseLogContent(LOG), SF, map).eventRows;
    const kill = rows.find((r) => r.player_name_raw === "DELTA");
    expect(kill?.player_id).toBe("aaaa");
  });
});
