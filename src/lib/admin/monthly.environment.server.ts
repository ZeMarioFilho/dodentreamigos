import { allowsMonthlyWrites, type MonthlyEnvironment } from "./monthly.contracts";

// Independent, reviewed deployment identities: environment variables cannot authorize a target.
// No staging project has been authorized. Keep this registry empty until a separate review.
export const MONTHLY_DEPLOYMENT_POLICY = Object.freeze({
  productionProjectId: "kueftymjfvwwlldxvckc",
  authorizedStagingProjectIds: Object.freeze([] as string[]),
});

export function monthlyWritesEnabled(environment: MonthlyEnvironment) {
  return allowsMonthlyWrites(environment, MONTHLY_DEPLOYMENT_POLICY);
}

export function requireMonthlyStaging(environment: MonthlyEnvironment) {
  if (!monthlyWritesEnabled(environment)) throw new Error("Aprovação e publicação bloqueadas: homologação isolada não autorizada ou não configurada.");
}