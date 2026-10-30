import { describe, expect, it, vi } from "vitest";
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
import { scopedRows } from "./monthly.server";
import { monthlyRows } from "@/lib/dea/monthly.queries";
import { monthlyOrderKeys } from "@/lib/dea/monthly.pagination";
const fake = (data: any[]) => ({ from: () => {
  let filtered = data; const keys: string[] = [];
  const q: any = { select: () => q, in: (k: string, ids: string[]) => { filtered = filtered.filter(r => ids.includes(r[k])); return q; }, eq: (k: string, id: string) => { filtered = filtered.filter(r => r[k] === id); return q; }, order: (k: string) => { keys.push(k); return q; }, range: async (a: number, b: number) => ({ data: [...filtered].sort((x, y) => { for (const k of keys) { if (x[k] < y[k]) return -1; if (x[k] > y[k]) return 1; } return 0; }).slice(a, b + 1), error: null }) }; return q;
} });
describe("monthly deterministic pagination", () => {
  it("reads 2,305 rows sharing one scope without omissions or duplicates", async () => { const data = Array.from({ length: 2305 }, (_, i) => ({ id: String(i).padStart(5, "0"), game_session_id: "one" })).reverse(); const out = await scopedRows(fake(data), "rounds", "game_session_id", ["one"]); expect(out.map(r => r.id)).toEqual([...data].reverse().map(r => r.id)); });
  it("reads several pages across >100 scopes and deduplicates repeated ID batches", async () => { const ids = Array.from({ length: 205 }, (_, i) => `scope-${i}`); const data = ids.flatMap((id, i) => Array.from({ length: i === 0 ? 2010 : 11 }, (_, j) => ({ id: `${i}-${j}`, game_session_id: id }))); const out = await scopedRows(fake(data.reverse()), "rounds", "game_session_id", [...ids, ...ids]); expect(out).toHaveLength(4254); expect(new Set(out.map(r => r.id)).size).toBe(4254); expect(new Set(out.map(r => r.id))).toEqual(new Set(data.map(r => r.id))); });
  it("manifest without id uses its real primary key", async () => { expect(monthlyOrderKeys("daily_humiliation_manifests", "game_session_id")).toEqual(["game_session_id"]); });
  it("composite pair key reads 2,105 pairs for same night exactly once", async () => { const data = Array.from({ length: 2105 }, (_, i) => ({ game_session_id: "one", player_id: `p${Math.floor(i / 5)}`, target_player_id: `t${i % 5}` })); const out = await scopedRows(fake(data.reverse()), "daily_humiliation_pairs", "game_session_id", ["one"]); expect(out).toHaveLength(2105); expect(new Set(out.map(r => `${r.player_id}:${r.target_player_id}`)).size).toBe(2105); });
  it("official reader pages composite evolution key deterministically", async () => { const data = Array.from({ length: 2401 }, (_, i) => ({ snapshot_id: "s", position: Math.floor(i / 1200), player_id: `p${String(i % 1200).padStart(4, "0")}` })); const out = await monthlyRows(fake(data.reverse()), "monthly_snapshot_evolution", "s"); expect(out).toHaveLength(2401); expect(new Set(out.map(r => `${r.position}:${r.player_id}`)).size).toBe(2401); expect(out[0]).toEqual({ snapshot_id: "s", position: 0, player_id: "p0000" }); });
  it("unreviewed tables are rejected", () => expect(() => monthlyOrderKeys("unknown")).toThrow());
});
