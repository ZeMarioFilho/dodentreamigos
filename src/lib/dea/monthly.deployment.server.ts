/**
 * DEA — Etapa 2.1 (correção da auditoria, Frente A): identificação EXPLÍCITA
 * do modo de implantação da estrutura mensal (SQL v6). SERVER-ONLY: nunca
 * importar em código que chegue ao navegador.
 *
 * Regras aprovadas:
 * - O modo vem exclusivamente da configuração revisada (DEA_MONTHLY_SCHEMA_MODE).
 * - Erros de leitura, schema cache ou indisponibilidade NUNCA determinam o modo.
 * - Não existe downgrade automático de v6-required para legacy-pre-v6.
 * - Padrão fail-closed: variável ausente, vazia ou desconhecida ⇒ "v6-required".
 */
export type MonthlyDeploymentMode = "legacy-pre-v6" | "v6-required";

export function resolveMonthlyDeploymentMode(env: Record<string, string | undefined>): MonthlyDeploymentMode {
  const raw = env["DEA_MONTHLY_SCHEMA_MODE"]?.trim();
  if (raw === "legacy-pre-v6") return "legacy-pre-v6";
  return "v6-required";
}
