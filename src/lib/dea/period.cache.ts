/**
 * DEA — Etapa 2.1: chaves de cache e invalidação das consultas públicas de período.
 *
 * Todas as telas públicas de classificação (Mês, Ano, Rankings, Visão Geral e
 * cards de campeões) consomem a Server Function centralizada com estas chaves.
 * Operações administrativas que alteram os dados oficiais (consolidação,
 * rebuild, reprocessamento, fechamento/reabertura de noites e publicação
 * mensal) devem chamar invalidatePublicPeriodQueries para que nenhum ranking
 * público fique desatualizado.
 */
import type { QueryClient } from "@tanstack/react-query";
import type { PeriodKind } from "./period.queries";

export const periodQueryKeys = {
  refs: (kind: PeriodKind) => ["dea", "periods", kind] as const,
  data: (kind: PeriodKind, key: string | undefined) => ["dea", "period", kind, key] as const,
  rankingsYear: (year: string | undefined) => ["dea", "rankings", "year", year] as const,
  rankingsHistory: () => ["dea", "rankings", "history"] as const,
  rankingsHumiliations: () => ["dea", "rankings", "humiliations"] as const,
  rankingsMapKd: () => ["dea", "rankings", "map-kd"] as const,
};

/**
 * Invalida TODAS as consultas públicas derivadas dos snapshots oficiais:
 * períodos (["dea", "periods"|"period"|"rankings"]), Visão Geral
 * (["period-refs"]/["period-data"]) e demais chaves públicas ["dea", ...].
 */
export async function invalidatePublicPeriodQueries(queryClient: QueryClient) {
  await queryClient.invalidateQueries({ queryKey: ["dea"] });
  await queryClient.invalidateQueries({ queryKey: ["period-refs"] });
  await queryClient.invalidateQueries({ queryKey: ["period-data"] });
}
