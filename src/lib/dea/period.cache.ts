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
  recap: (key: string) => ["dea", "period-recap", key] as const,
  rankingsYear: (year: string | undefined) => ["dea", "rankings", "year", year] as const,
  rankingsHistory: () => ["dea", "rankings", "history"] as const,
  rankingsAllTime: () => ["dea", "rankings", "all-time"] as const,
  rankingsHumiliations: () => ["dea", "rankings", "humiliations"] as const,
  rankingsMapKd: () => ["dea", "rankings", "map-kd"] as const,
  overview: () => ["overview"] as const,
};

/**
 * Polling das consultas públicas de classificação (correção da auditoria,
 * Frente B): atualização periódica de 60 s, apenas em primeiro plano.
 * NÃO é garantia absoluta de atualização: navegadores em segundo plano,
 * suspensão do dispositivo, desconexões e falhas de rede podem impedir o
 * cumprimento do prazo. Refetch ao recuperar foco/conexão segue o padrão
 * do React Query. Aplicar SOMENTE a consultas que dependem da atualização
 * periódica da classificação.
 */
export const PUBLIC_CLASSIFICATION_POLLING = {
  refetchInterval: 60_000,
  refetchIntervalInBackground: false,
} as const;

/**
 * Invalida TODAS as consultas públicas derivadas dos snapshots oficiais:
 * períodos (["dea", "periods"|"period"|"rankings"]), Visão Geral
 * (["overview"] e legadas ["period-refs"]/["period-data"]) e demais chaves
 * públicas ["dea", ...]. A invalidação alcança apenas o QueryClient local —
 * outros navegadores/sessões são cobertos pelo polling, não por esta chamada.
 */
export async function invalidatePublicPeriodQueries(queryClient: QueryClient) {
  await queryClient.invalidateQueries({ queryKey: ["dea"] });
  await queryClient.invalidateQueries({ queryKey: ["overview"] });
  await queryClient.invalidateQueries({ queryKey: ["period-refs"] });
  await queryClient.invalidateQueries({ queryKey: ["period-data"] });
}
