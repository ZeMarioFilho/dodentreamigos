import { describe, expect, it, vi } from "vitest";
import { Client, types } from "pg";
// Match PostgREST wire types rather than pg Date/numeric conversions.
types.setTypeParser(1082, value => value);
types.setTypeParser(1700, value => Number(value));
types.setTypeParser(20, value => Number(value));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
import { buildMonthlyPreview, consultMonth } from "./monthly.server";
import { readMonthlySnapshot, readMonthlyMapDetail } from "@/lib/dea/monthly.queries";

const name = (value: string) => { if (!/^[a-z_]+$/.test(value)) throw new Error("unsafe identifier"); return `"${value}"`; };
describe.skipIf(process.env["MONTHLY_ISOLATED_SQL"] !== "true")("published snapshot application readback / isolated transactional PostgreSQL", () => {
  it("closed reader uses official snapshot, preserves versions across reopening, and rolls back every change", async () => {
    // Hardcoded local socket/fixture: never reads hosted credentials or PG environment.
    const db = new Client({ host: process.env["PGSOCK"] ?? "/tmp/v4", port: Number(process.env["PGPORT_V4"] ?? 55440), user: "lovable", database: process.env["PGDB"] ?? "dea_v6" });
    await db.connect();
    const queried: string[] = [];
    const adapter = {
      from(table: string) {
        queried.push(table);
        const filters: string[] = []; const values: unknown[] = []; const order: string[] = []; let cols = "*";
        const add = (k: string, op: string, v: unknown) => { values.push(v); filters.push(`${name(k)} ${op} $${values.length}`); };
        const q: any = {
          select(c: string) { cols = c; return q; }, eq(k: string, v: unknown) { add(k, "=", v); return q; }, gte(k: string, v: unknown) { add(k, ">=", v); return q; }, lt(k: string, v: unknown) { add(k, "<", v); return q; },
          in(k: string, v: unknown[]) { add(k, "= ANY", v); filters[filters.length - 1] = `${name(k)} = ANY($${values.length})`; return q; },
          order(k: string) { order.push(name(k)); return q; },
          async range(a: number, b: number) {
            const result = await db.query(`SELECT * FROM ${name(table)} ${filters.length ? `WHERE ${filters.join(" AND ")}` : ""} ${order.length ? `ORDER BY ${order.join(",")}` : ""} LIMIT ${b - a + 1} OFFSET ${a}`, values);
            let data = result.rows;
            if (cols.includes("players(")) data = data.map(r => ({ ...r, players: { nickname: ({ "00000000-0000-0000-0000-000000000011": "Alfa", "00000000-0000-0000-0000-000000000012": "Bravo", "00000000-0000-0000-0000-000000000013": "Charlie" } as Record<string, string>)[r.player_id] } }));
            if (cols.includes("maps(")) data = data.map(r => ({ ...r, maps: { name: `Mapa ${r.map_id.endsWith("21") ? 1 : 2}`, code: "test" } }));
            return { data, error: null };
          },
          async single() { const out = await q.range(0, 1); return { data: out.data[0], error: null }; }, maybeSingle() { return q.single(); }, then(resolve: any, reject: any) { return q.range(0, 999).then(resolve, reject); },
        }; return q;
      },
      async rpc(fn: string, args: Record<string, unknown>) {
        const keys = Object.keys(args); const params = keys.map((k, i) => `${name(k)} => $${i + 1}`);
        const result = await db.query(`SELECT * FROM ${name(fn)}(${params.join(",")})`, Object.values(args));
        return { data: fn === "dea_daily_snapshot_coverage" ? result.rows : result.rows[0]?.[fn], error: null };
      },
    };
    const actor = "00000000-0000-0000-0000-000000000001";
    try {
      await db.query("BEGIN");
      expect((await db.query("SELECT count(*)::int AS n FROM monthly_snapshots")).rows[0].n).toBe(0);
      const p = await buildMonthlyPreview(adapter, "2026-09");
      const publish = async (preview: typeof p) => {
        const a = await adapter.rpc("dea_approve_month_preview", { p_month: "2026-09-01", p_actor: actor, p_fingerprint: preview.fingerprint, p_seen_hash: preview.hash, p_header: preview.header, p_rows: preview.payload });
        return (await adapter.rpc("dea_publish_month", { p_month: "2026-09-01", p_actor: actor, p_approval: a.data, p_header: preview.header, p_rows: preview.payload })).data;
      };
      const firstId = await publish(p);
      expect((await consultMonth(adapter, "2026-09")).state).toBe("closed");
      queried.length = 0;
      const official = await readMonthlySnapshot(adapter, "2026-09", "v6-required");
      if (!("data" in official)) throw new Error("esperado snapshot oficial");
      expect(official.source.snapshotId).toBe(firstId);
      expect(official.data.totals.kills).toBe(25);
      expect(official.data.players[0]?.nickname).toBe("Alfa");
      expect(queried.every(t => t.startsWith("monthly_"))).toBe(true);
      expect((await readMonthlyMapDetail(adapter, "2026-09", "00000000-0000-0000-0000-000000000021", "v6-required")).rows).toHaveLength(2);
      // SQL guards must prevent actual source modification while closed.
      await db.query("SAVEPOINT source_guard");
      await expect(db.query("UPDATE game_session_player_stats SET kills=kills+100 WHERE team='total'")).rejects.toThrow();
      await db.query("ROLLBACK TO SAVEPOINT source_guard");
      expect(await readMonthlySnapshot(adapter, "2026-09", "v6-required")).toEqual(official);
      // Artificial changed source read: official reader must never touch it.
      const changedSource = { ...adapter, from(table: string) { if (!table.startsWith("monthly_")) throw new Error("daily source changed"); return adapter.from(table); } };
      expect(await readMonthlySnapshot(changedSource, "2026-09", "v6-required")).toEqual(official);
      await adapter.rpc("dea_monthly_reopen", { p_month: "2026-09-01", p_actor: actor, p_reason: "Teste artificial de preservação de versões" });
      // Reaberto: leitura passa a ser provisória (dinâmica), nunca snapshot antigo.
      expect(await readMonthlySnapshot(adapter, "2026-09", "v6-required")).toEqual({ source: { type: "provisional", reason: "reopened" } });
      const next = await buildMonthlyPreview(adapter, "2026-09");
      const secondId = await publish(next);
      expect(secondId).not.toBe(firstId);
      const reread = await readMonthlySnapshot(adapter, "2026-09", "v6-required");
      expect("data" in reread && reread.source.version).toBe(2);
      expect((await db.query("SELECT version FROM monthly_snapshots ORDER BY version")).rows.map(r => r.version)).toEqual([1, 2]);
      expect((await db.query("SELECT total_kills FROM monthly_snapshots WHERE id=$1", [firstId])).rows[0].total_kills).toBe(25);
    } finally { await db.query("ROLLBACK"); await db.end(); }
    const verify = new Client({ host: process.env["PGSOCK"] ?? "/tmp/v4", port: Number(process.env["PGPORT_V4"] ?? 55440), user: "lovable", database: process.env["PGDB"] ?? "dea_v6" });
    await verify.connect();
    try { for (const table of ["monthly_snapshots", "monthly_closures", "monthly_preview_approvals", "monthly_closure_history"]) expect((await verify.query(`SELECT count(*)::int AS n FROM ${name(table)}`)).rows[0].n).toBe(0); }
    finally { await verify.end(); }
  }, 60000);
});
