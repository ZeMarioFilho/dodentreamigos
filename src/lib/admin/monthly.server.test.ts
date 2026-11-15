import { describe, expect, it, vi } from "vitest";
import { execFileSync } from "node:child_process";
// Only the public browser client is replaced. The real period/map assemblers run below.
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
import { buildMonthlyPreview, consultMonth } from "./monthly.server";
import { SNAPSHOT_SETS } from "./monthly.contracts";

function sql(q: string) {
  return execFileSync("psql", ["-h", process.env["PGSOCK"] ?? "/tmp/v4", "-p", process.env["PGPORT_V4"] ?? "55440", "-U", "lovable", "-d", process.env["PGDB"] ?? "dea_v6", "-v", "ON_ERROR_STOP=1", "-Atq", "-c", q], { encoding: "utf8" }).trim() || "null";
}
const literal = (v: unknown) => `'${String(v).replaceAll("'", "''")}'`;
const playerNames: Record<string, string> = { "00000000-0000-0000-0000-000000000011": "Alfa", "00000000-0000-0000-0000-000000000012": "Bravo", "00000000-0000-0000-0000-000000000013": "Charlie" };

/** Test-only PostgREST-shaped adapter reading a pinned artificial PostgreSQL fixture.
 * It is not a Supabase HTTP/security test. Editorial joins are synthetic because the reduced fixture omits those columns.
 */
function fixtureClient(overrides: { versionTable?: string; operation?: string; noMatches?: boolean; empty?: boolean; open?: boolean; missingFacts?: boolean; mutateFingerprint?: boolean; missingTable?: string } = {}) {
  let fingerprintReads = 0;
  return {
    from(table: string) {
      const filters: string[] = []; const orders: string[] = []; let cols = "*";
      const q: any = {
        select(c: string) { cols = c; return q; },
        eq(c: string, v: unknown) { filters.push(`${c}=${literal(v)}`); return q; },
        gte(c: string, v: unknown) { filters.push(`${c}>=${literal(v)}`); return q; },
        lt(c: string, v: unknown) { filters.push(`${c}<${literal(v)}`); return q; },
        in(c: string, v: unknown[]) { filters.push(v.length ? `${c} IN (${v.map(literal).join(",")})` : "false"); return q; },
        order(c: string) { orders.push(c); return q; },
        async range(start: number, end: number) {
          if (overrides.missingTable === table) return { data: null, error: { code: "42P01" } };
          let data = JSON.parse(sql(`SELECT coalesce(json_agg(t),'[]'::json) FROM (SELECT * FROM ${table} ${filters.length ? `WHERE ${filters.join(" AND ")}` : ""} ${orders.length ? `ORDER BY ${orders.join(",")}` : ""} LIMIT ${end - start + 1} OFFSET ${start}) t`));
          if (overrides.empty || (overrides.noMatches && table === "rounds") || (overrides.missingFacts && table === "daily_humiliation_manifests")) data = [];
          if (overrides.open && table === "game_session_closures") data = data.map((r: any) => ({ ...r, status: "reopened" }));
          if (overrides.versionTable === table) data = data.map((r: any) => ({ ...r, stats_version: null }));
          if (table === "dea_night_operations" && overrides.operation) data = [{ game_session_id: "00000000-0000-0000-0000-000000000031", status: overrides.operation }];
          if (cols.includes("players(")) data = data.map((r: any) => ({ ...r, players: { nickname: playerNames[r.player_id] } }));
          if (cols.includes("maps(")) data = data.map((r: any) => ({ ...r, maps: { name: `Mapa ${r.map_id.endsWith("21") ? 1 : 2}`, code: `m${r.map_id.endsWith("21") ? 1 : 2}` } }));
          return { data, error: null };
        },
        then(resolve: (v: unknown) => unknown, reject: (e: unknown) => unknown) { return q.range(0, 999).then(resolve, reject); },
      }; return q;
    },
    async rpc(name: string, args: Record<string, any>) {
      const parameters = Object.values(args).map(v => Array.isArray(v) ? `ARRAY[${v.map(literal).join(",")}]::uuid[]` : v && typeof v === "object" ? `${literal(JSON.stringify(v))}::jsonb` : literal(v));
      if (name === "dea_daily_snapshot_coverage") {
        if (!args["p_sessions"].length) return { data: [], error: null };
        return { data: JSON.parse(sql(`SELECT coalesce(json_agg(t),'[]') FROM ${name}(${parameters.join(",")}) t`)), error: null };
      }
      const data = JSON.parse(sql(`SELECT to_json(${name}(${parameters.join(",")}))`));
      if (name === "dea_month_fingerprint" && overrides.mutateFingerprint && fingerprintReads++ > 0) return { data: "changed", error: null };
      return { data, error: null };
    },
  };
}

describe.skipIf(process.env["MONTHLY_ISOLATED_SQL"] !== "true")("real monthly assembler + pinned isolated v6 database", () => {
  it("reuses real period/map assemblers, hashes in PostgreSQL, approves and publishes atomically (rollback only)", async () => {
    const p = await buildMonthlyPreview(fixtureClient(), "2026-09");
    expect(p.header["total_kills"]).toBe(25);
    expect(p.period.players.map(r => [r.nickname, r.ranking_points])).toEqual([["Alfa", 10], ["Bravo", 4], ["Charlie", 4]]);
    expect(p.period.players[0]?.kd).toBe(17 / 6);
    expect(p.payload.monthly_snapshot_sessions.map(r => r.position)).toEqual([1, 2]);
    expect(p.period.humiliations.total).toBe(3);
    expect(p.details).toHaveLength(2);
    const h = `${literal(JSON.stringify(p.header))}::jsonb`, r = `${literal(JSON.stringify(p.payload))}::jsonb`;
    const actor = "00000000-0000-0000-0000-000000000001";
    const result = sql(`BEGIN; SET ROLE service_role; SELECT dea_publish_month('2026-09-01','${actor}',(SELECT dea_approve_month_preview('2026-09-01','${actor}',${literal(p.fingerprint)},${literal(p.hash)},${h},${r})),${h},${r}) IS NOT NULL; ROLLBACK;`);
    expect(result).toBe("t");
    expect(sql("SELECT count(*) FROM monthly_snapshots")).toBe("0");
  });
  it("generation never creates an approval", async () => { await buildMonthlyPreview(fixtureClient(), "2026-09"); expect(sql("SELECT count(*) FROM monthly_preview_approvals")).toBe("0"); });
  it("empty month is not ready", async () => expect((await consultMonth(fixtureClient({ empty: true }), "2026-09")).state).toBe("open"));
  it("nights without matches are not eligible", async () => expect((await consultMonth(fixtureClient({ noMatches: true }), "2026-09")).eligible).toBe(0));
  it("open night blocks preview", async () => expect(buildMonthlyPreview(fixtureClient({ open: true }), "2026-09")).rejects.toThrow());
  for (const operation of ["running", "failed"]) it(`${operation} blocks preview`, async () => expect(buildMonthlyPreview(fixtureClient({ operation }), "2026-09")).rejects.toThrow());
  for (const versionTable of SNAPSHOT_SETS) it(`NULL version in ${versionTable} blocks ready`, async () => expect((await consultMonth(fixtureClient({ versionTable }), "2026-09")).state).toBe("waiting"));
  it("missing facts block preview", async () => expect(buildMonthlyPreview(fixtureClient({ missingFacts: true }), "2026-09")).rejects.toThrow());
  it("changed source fingerprint blocks generated preview", async () => expect(buildMonthlyPreview(fixtureClient({ mutateFingerprint: true }), "2026-09")).rejects.toThrow("Fontes alteradas"));
  it("missing structure is not treated as empty or ready", async () => expect(consultMonth(fixtureClient({ missingTable: "monthly_closures" }), "2026-09")).rejects.toThrow("indisponível"));
});