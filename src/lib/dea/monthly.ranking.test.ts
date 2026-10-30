import { describe, expect, it, vi } from "vitest";
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
import { fetchDynamicPeriodData } from "./period.queries";
import { buildHumiliationMatrix } from "./period.rules";
const base = { ranking_points: 5, maps_played: 1, rounds_played: 1, victory: 0, victory_bonus: 0, captures: 0, capblocks: 0, conquests: 0, kills: 10, deaths: 5, team_kills: 0, score: 20 };
async function ranking(a: any, b: any) {
  const data: Record<string, any[]> = {
    game_sessions: [{ id: "night", game_date: "2030-01-01" }],
    game_session_player_stats: [{ id: "1", game_session_id: "night", player_id: "z", team: "total", ...base, ...a, players: { nickname: a.nickname ?? "Zulu" } }, { id: "2", game_session_id: "night", player_id: "a", team: "total", ...base, ...b, players: { nickname: b.nickname ?? "Alfa" } }],
  };
  const client = { from: (table: string) => { const q: any = { select: () => q, gte: () => q, lt: () => q, in: () => q, order: () => q, range: async () => ({ data: data[table] ?? [], error: null }), then: (resolve: any) => q.range().then(resolve) }; return q; } };
  return (await fetchDynamicPeriodData("month", "2030-01", client, async () => buildHumiliationMatrix([], new Map())))?.players.map(r => r.nickname);
}
describe("monthly champion from unchanged official assembler", () => {
  it("equal points use period score", async () => expect(await ranking({ victory: 1 }, {})).toEqual(["Zulu", "Alfa"]));
  it("equal period score uses ranking points", async () => expect(await ranking({ ranking_points: 6 }, { ranking_points: 5, victory: 100 })).toEqual(["Zulu", "Alfa"]));
  it("equal period score and points use score", async () => expect(await ranking({ score: 21 }, {})).toEqual(["Zulu", "Alfa"]));
  it("equal preceding metrics use captures", async () => expect(await ranking({ captures: 1 }, { capblocks: 1 })).toEqual(["Zulu", "Alfa"]));
  it("equal preceding metrics use aggregate KD", async () => expect(await ranking({ kills: 11 }, {})).toEqual(["Zulu", "Alfa"]));
  it("complete numeric tie uses nickname even with reversed input", async () => expect(await ranking({}, {})).toEqual(["Alfa", "Zulu"]));
});
