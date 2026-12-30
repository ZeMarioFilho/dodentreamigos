import { describe, expect, it, vi } from "vitest";

const mocked = vi.hoisted(() => ({ from: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: mocked }));

import { fetchConsolidatedSessionIds } from "./consolidated.queries";
import { fetchDaySessions } from "./day.queries";
import { fetchPeriodRefs } from "./period.queries";

const API_CAP = 1000;

/** Cliente artificial que, como a API real, nunca devolve mais de 1.000 linhas por resposta. */
function cappedClient(nights: number, playersPerNight: number, failFrom?: number) {
  const sessions = Array.from({ length: nights }, (_, i) => ({
    id: `n${i}`,
    game_date: new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10),
  }));
  const tables: Record<string, Record<string, unknown>[]> = {
    game_sessions: [...sessions, { id: "pendente", game_date: "2026-12-31" }],
    game_session_player_stats: sessions.flatMap((s) =>
      Array.from({ length: playersPerNight }, (_, p) => ({ id: `${s.id}-${p}`, game_session_id: s.id, team: "total" })),
    ),
  };
  return {
    from(table: string) {
      let rows = tables[table] ?? [];
      let start = 0;
      let end = Infinity;
      const q: any = {
        select: () => q,
        order: () => q,
        eq: (column: string, value: unknown) => { rows = rows.filter((r) => r[column] === value); return q; },
        range: (from: number, to: number) => { start = from; end = to; return q; },
        then: (resolve: (value: unknown) => unknown) => {
          const failed = table === "game_session_player_stats" && failFrom !== undefined && start >= failFrom;
          const data = failed ? null : rows.slice(start, Math.min(end + 1, start + API_CAP));
          return Promise.resolve({ data, error: failed ? { message: "leitura falhou" } : null }).then(resolve);
        },
      };
      return q;
    },
  };
}

describe("noites consolidadas acima do limite de linhas da API", () => {
  it("o ano conta todas as noites consolidadas, e só elas", async () => {
    expect(await fetchPeriodRefs("year", cappedClient(180, 13))).toEqual([{ key: "2026", label: "2026", sessions: 180 }]);
  });

  it("a lista de noites do Dia marca todas as consolidadas", async () => {
    mocked.from.mockImplementation(cappedClient(180, 13).from);
    const days = await fetchDaySessions();
    expect(days.filter((d) => d.has_snapshot)).toHaveLength(180);
    expect(days.filter((d) => !d.has_snapshot).map((d) => d.id)).toEqual(["pendente"]);
  });

  it("para corretamente quando o total é múltiplo exato da página", async () => {
    expect((await fetchConsolidatedSessionIds(cappedClient(100, 20))).size).toBe(100);
  });

  it("erro em qualquer página é propagado, sem contagem parcial", async () => {
    await expect(fetchConsolidatedSessionIds(cappedClient(180, 13, 1000))).rejects.toThrow("leitura falhou");
  });
});
