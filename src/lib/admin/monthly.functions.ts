import { createServerFn } from "@tanstack/react-start";
import { setResponseHeader } from "@tanstack/react-start/server";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { assertAdmin } from "./auth.functions";
import { approvalInput, monthInput, publicationInput, reopenInput, verifyApproval } from "./monthly.contracts";

function environment() {
  // Called exclusively inside authenticated handlers; never returned to the browser.
  return { environment: process.env["DEA_MONTHLY_ENVIRONMENT"], enabled: process.env["DEA_MONTHLY_PUBLICATION_ENABLED"], projectId: process.env["SUPABASE_PROJECT_ID"], stagingProjectId: process.env["DEA_MONTHLY_STAGING_PROJECT_ID"], productionProjectId: process.env["DEA_MONTHLY_PRODUCTION_PROJECT_ID"], url: process.env["SUPABASE_URL"] };
}
async function requireStaging() {
  const { requireMonthlyStaging } = await import("./monthly.environment.server");
  requireMonthlyStaging(environment());
}

export const getMonthlySituation = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth]).inputValidator(input => monthInput.parse(input))
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    setResponseHeader("Cache-Control", "private, no-store");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { consultMonth, MonthlyError } = await import("./monthly.server");
    const { monthlyWritesEnabled } = await import("./monthly.environment.server");
    const writesEnabled = monthlyWritesEnabled(environment());
    try {
      const { sources, ...situation } = await consultMonth(supabaseAdmin, data.month);
      return { available: true as const, writesEnabled, situation, dependency: null };
    } catch (error) {
      if (!(error instanceof MonthlyError)) { console.error("[monthly] consultation failed"); }
      return { available: false as const, writesEnabled: false, situation: null, dependency: "SQL v6 ou fontes mensais indisponíveis. Nenhuma migração ou captura será executada por esta página." };
    }
  });

export const generateMonthlyPreview = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth]).inputValidator(input => monthInput.parse(input))
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    setResponseHeader("Cache-Control", "private, no-store");
    // Historical previews are permitted only on the explicitly isolated target.
    await requireStaging();
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { buildMonthlyPreview } = await import("./monthly.server");
    try {
      const p = await buildMonthlyPreview(supabaseAdmin, data.month);
      return { month: data.month, state: "provisional" as const, period: p.period, details: p.details, fingerprint: p.fingerprint, hash: p.hash };
    } catch (error) {
      const { MonthlyError } = await import("./monthly.server");
      if (error instanceof MonthlyError) throw error;
      console.error("[monthly] preview failed"); throw new Error("Não foi possível montar a prévia. Confira as fontes e o contrato mensal.");
    }
  });

export const approveMonthlyPreview = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth]).inputValidator(input => approvalInput.parse(input))
  .handler(async ({ data, context }) => {
    const actor = await assertAdmin(context);
    setResponseHeader("Cache-Control", "private, no-store");
    await requireStaging();
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { buildMonthlyPreview, rpc } = await import("./monthly.server");
    const p = await buildMonthlyPreview(supabaseAdmin, data.month);
    if (p.fingerprint !== data.fingerprint || p.hash !== data.seenHash) throw new Error("Prévia exibida desatualizada. Gere e confira novamente.");
    const id = await rpc(supabaseAdmin, "dea_approve_month_preview", { p_month: `${data.month}-01`, p_actor: actor, p_fingerprint: p.fingerprint, p_seen_hash: data.seenHash, p_header: p.header, p_rows: p.payload });
    const { data: approval, error } = await (supabaseAdmin as any).from("monthly_preview_approvals").select("id,approved_by,period_month,approved_at,expires_at,consumed_at,superseded_at").eq("id", id).single();
    if (error || !approval) throw new Error("Aprovação registrada, mas a confirmação está indisponível. Consulte novamente antes de continuar.");
    verifyApproval(approval, actor, data.month);
    return { id: String(approval.id), month: data.month, approvedAt: String(approval.approved_at), expiresAt: String(approval.expires_at), state: "approved" as const };
  });

export const publishMonthlyClosure = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth]).inputValidator(input => publicationInput.parse(input))
  .handler(async ({ data, context }) => {
    const actor = await assertAdmin(context);
    setResponseHeader("Cache-Control", "private, no-store");
    await requireStaging();
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { buildMonthlyPreview, rpc } = await import("./monthly.server");
    const { data: approval, error } = await (supabaseAdmin as any).from("monthly_preview_approvals").select("*").eq("id", data.approvalId).single();
    if (error || !approval) throw new Error("Aprovação inexistente ou indisponível.");
    const month = String(approval.period_month).slice(0, 7);
    verifyApproval(approval, actor, month);
    const p = await buildMonthlyPreview(supabaseAdmin, month);
    if (p.fingerprint !== approval.source_fingerprint || p.hash !== approval.payload_hash) throw new Error("Fontes ou prévia alteradas após aprovação.");
    const snapshotId = await rpc(supabaseAdmin, "dea_publish_month", { p_month: `${month}-01`, p_actor: actor, p_approval: data.approvalId, p_header: p.header, p_rows: p.payload });
    return { month, snapshotId: String(snapshotId), state: "published" as const };
  });

export const reopenMonthlyClosure = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth]).inputValidator(input => reopenInput.parse(input))
  .handler(async ({ data, context }) => {
    const actor = await assertAdmin(context);
    setResponseHeader("Cache-Control", "private, no-store");
    await requireStaging();
    void actor;
    const { rpc } = await import("./monthly.server");
    // Frente 2: a RPC roda com o JWT do administrador; o banco deriva o ator de auth.uid().
    await rpc(context.supabase, "dea_monthly_reopen_authenticated", { p_month: `${data.month}-01`, p_reason: data.reason });
    return { month: data.month, state: "reopened" as const, nightsReopened: false as const };
  });

export const provisionMonthlyControl = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth]).inputValidator(input => monthInput.parse(input))
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    setResponseHeader("Cache-Control", "private, no-store");
    await requireStaging();
    const { rpc } = await import("./monthly.server");
    // Cria somente open/0 ou preserva o controle existente; ator e auditoria vêm do banco.
    const out = await rpc(context.supabase, "dea_provision_monthly_control", { p_month: `${data.month}-01` }) as { result: "created" | "existing"; status: string; currentVersion: number };
    return { month: data.month, result: out.result, status: out.status, currentVersion: out.currentVersion };
  });