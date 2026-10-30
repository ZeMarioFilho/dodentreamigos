import { describe, expect, it } from "vitest";
import { allowsMonthlyWrites } from "./monthly.contracts";
import { monthlyWritesEnabled, MONTHLY_DEPLOYMENT_POLICY } from "./monthly.environment.server";
const e = { environment: "staging", enabled: "true", projectId: "isolated", stagingProjectId: "isolated", productionProjectId: "production", url: "https://isolated.supabase.co" };
const policy = { productionProjectId: "production", authorizedStagingProjectIds: ["isolated"] };
describe("independently authorized monthly environment", () => {
  it("real registry remains empty and denied", () => { expect(MONTHLY_DEPLOYMENT_POLICY.authorizedStagingProjectIds).toHaveLength(0); expect(monthlyWritesEnabled(e)).toBe(false); });
  it("runtime configuration alone cannot authorize staging", () => expect(allowsMonthlyWrites(e)).toBe(false));
  it("production mislabeled as staging cannot pass pinned identity", () => expect(allowsMonthlyWrites({ ...e, productionProjectId: "other", projectId: "production", stagingProjectId: "production", url: "https://production.supabase.co" }, policy)).toBe(false));
  for (const key of ["environment", "enabled", "projectId", "stagingProjectId", "productionProjectId", "url"] as const) it(`missing ${key} fails closed`, () => expect(allowsMonthlyWrites({ ...e, [key]: undefined }, policy)).toBe(false));
  for (const url of ["http://isolated.supabase.co", "https://isolated.supabase.co.evil.test", "https://user:pass@isolated.supabase.co", "https://isolated.supabase.co:444", "https://isolated.supabase.co/path", "https://isolated.supabase.co?q=1", "https://isolated.supabase.co#x", "invalid"]) it(`rejects inconsistent URL ${url}`, () => expect(allowsMonthlyWrites({ ...e, url }, policy)).toBe(false));
  it("project must match independent staging authorization", () => expect(allowsMonthlyWrites({ ...e, projectId: "other" }, policy)).toBe(false));
  it("fully authorized artificial configuration passes", () => expect(allowsMonthlyWrites(e, policy)).toBe(true));
});
