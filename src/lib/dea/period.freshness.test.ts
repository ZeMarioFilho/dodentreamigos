/**
 * DEA — Etapa 2.1 (correção da auditoria, Frente B): cache e atualização
 * pública. Distingue testes de ACEITAÇÃO (novas regras) de CARACTERIZAÇÃO
 * (comportamento da biblioteca, documentado sem mudança de regra).
 */
import { describe, expect, it } from "vitest";
import { QueryClient } from "@tanstack/react-query";
import { PUBLIC_CLASSIFICATION_POLLING, invalidatePublicPeriodQueries, periodQueryKeys } from "./period.cache";

describe("polling público de classificação (aceitação)", () => {
  it("prazo de atualização configurado: 60 s, somente em primeiro plano", () => {
    expect(PUBLIC_CLASSIFICATION_POLLING.refetchInterval).toBe(60_000);
    expect(PUBLIC_CLASSIFICATION_POLLING.refetchIntervalInBackground).toBe(false);
  });

  it("a chave real da Visão Geral existe e é invalidada", async () => {
    const qc = new QueryClient();
    qc.setQueryData(periodQueryKeys.overview(), { totals: {} });
    await invalidatePublicPeriodQueries(qc);
    expect(qc.getQueryState(periodQueryKeys.overview())?.isInvalidated).toBe(true);
  });
});

describe("alcance da invalidação entre visitantes (caracterização)", () => {
  it("a invalidação do administrador NÃO alcança outro QueryClient (outra sessão/navegador)", async () => {
    const admin = new QueryClient();
    const visitor = new QueryClient();
    admin.setQueryData(periodQueryKeys.data("month", "2030-01"), {});
    visitor.setQueryData(periodQueryKeys.data("month", "2030-01"), {});
    await invalidatePublicPeriodQueries(admin);
    expect(admin.getQueryState(periodQueryKeys.data("month", "2030-01"))?.isInvalidated).toBe(true);
    // O visitante só se atualiza pelo polling/foco/reconexão — nunca pela
    // invalidação local do administrador.
    expect(visitor.getQueryState(periodQueryKeys.data("month", "2030-01"))?.isInvalidated).toBe(false);
  });

  it("falha de revalidação conserva os dados antigos no cache (a interface deve avisar)", async () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const key = periodQueryKeys.data("month", "2030-01");
    qc.setQueryData(key, { players: ["antigo"] });
    await qc
      .fetchQuery({ queryKey: key, queryFn: () => Promise.reject(new Error("rede indisponível")) })
      .catch(() => {});
    // React Query conserva o dado anterior após erro: PeriodDashboard exibe o
    // aviso "exibindo dados de HH:MM" nesse estado (isRefetchError).
    expect(qc.getQueryData(key)).toEqual({ players: ["antigo"] });
  });
});
