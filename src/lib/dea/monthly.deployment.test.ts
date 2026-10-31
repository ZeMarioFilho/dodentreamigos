/**
 * DEA — Etapa 2.1 (correção da auditoria, Frente A): testes de ACEITAÇÃO da
 * política explícita de implantação da estrutura mensal (SQL v6).
 *
 * Regras aprovadas:
 * - O modo vem exclusivamente da configuração (DEA_MONTHLY_SCHEMA_MODE).
 * - Padrão fail-closed: ausente/vazio/desconhecido ⇒ "v6-required".
 * - Nenhum erro de leitura/schema cache/indisponibilidade determina o modo.
 */
import { describe, expect, it } from "vitest";
import { resolveMonthlyDeploymentMode } from "./monthly.deployment.server";

describe("modo de implantação mensal (server-only)", () => {
  it("configuração explícita legacy-pre-v6 é respeitada", () => {
    expect(resolveMonthlyDeploymentMode({ DEA_MONTHLY_SCHEMA_MODE: "legacy-pre-v6" })).toBe("legacy-pre-v6");
  });

  it("configuração explícita v6-required é respeitada", () => {
    expect(resolveMonthlyDeploymentMode({ DEA_MONTHLY_SCHEMA_MODE: "v6-required" })).toBe("v6-required");
  });

  it("variável ausente falha fechado em v6-required", () => {
    expect(resolveMonthlyDeploymentMode({})).toBe("v6-required");
  });

  it("valor vazio ou com espaços falha fechado em v6-required", () => {
    expect(resolveMonthlyDeploymentMode({ DEA_MONTHLY_SCHEMA_MODE: "" })).toBe("v6-required");
    expect(resolveMonthlyDeploymentMode({ DEA_MONTHLY_SCHEMA_MODE: "   " })).toBe("v6-required");
  });

  it("valor desconhecido falha fechado em v6-required (nunca presume legado)", () => {
    expect(resolveMonthlyDeploymentMode({ DEA_MONTHLY_SCHEMA_MODE: "legacy" })).toBe("v6-required");
    expect(resolveMonthlyDeploymentMode({ DEA_MONTHLY_SCHEMA_MODE: "pre-v6" })).toBe("v6-required");
    expect(resolveMonthlyDeploymentMode({ DEA_MONTHLY_SCHEMA_MODE: "true" })).toBe("v6-required");
  });

  it("o modo não depende de nenhum erro ou estado de leitura", () => {
    // A função recebe SOMENTE a configuração: não há parâmetro de erro,
    // resposta de banco ou indicador de disponibilidade.
    expect(resolveMonthlyDeploymentMode.length).toBe(1);
  });
});
