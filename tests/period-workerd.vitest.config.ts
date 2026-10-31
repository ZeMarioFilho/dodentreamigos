/**
 * DEA — Etapa 2.1 (correção da auditoria, Frente D): testes de integração dos
 * montadores de classificação executados DENTRO do runtime workerd isolado
 * (workerd real via @cloudflare/vitest-pool-workers), não apenas em Node.
 *
 * Objetivo: comprovar que o caminho público (fetchPeriodData) e o núcleo da
 * prévia administrativa (fetchDynamicPeriodData) produzem a mesma classificação
 * no runtime de produção, incluindo empates absolutos Unicode e a marcação de
 * empates enviada no contrato. Sem banco, sem rede: clientes falsos em memória.
 *
 * Execução separada: bunx vitest run --config tests/period-workerd.vitest.config.ts
 */
import { defineWorkersConfig } from "@cloudflare/vitest-pool-workers/config";
import { resolve } from "node:path";

export default defineWorkersConfig({
  resolve: { alias: { "@": resolve(__dirname, "../src") } },
  test: {
    include: ["src/lib/dea/period.workerd.test.ts"],
    poolOptions: {
      workers: {
        miniflare: { compatibilityDate: "2026-01-01", compatibilityFlags: ["nodejs_compat"] },
      },
    },
  },
});
