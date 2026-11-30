/**
 * DEA — Situação exibida na tela de Consolidação (somente apresentação).
 *
 * Nunca trata a existência de snapshots como prova de verificação:
 * "complete" só sai de um diagnóstico persistido e atual.
 */
import type { ConsolidationStatus, SnapshotDiagnostic } from "./snapshots";

export type SnapshotDisplayStatus = ConsolidationStatus | "unverified" | "consolidated_no_diagnostics" | "pending";

export const SNAPSHOT_STATUS_LABELS: Record<SnapshotDisplayStatus, string> = {
  complete: "Completo",
  partial: "Parcial",
  inconclusive: "Inconclusivo",
  unverified: "Não verificado",
  consolidated_no_diagnostics: "Consolidada — diagnóstico indisponível",
  pending: "Pendente",
};

export function snapshotDisplayStatus(input: {
  diagnosticsAvailable: boolean;
  current: boolean;
  diagnostics: SnapshotDiagnostic[];
  snapshotRows: number;
}): SnapshotDisplayStatus {
  if (!input.diagnosticsAvailable) return input.snapshotRows > 0 ? "consolidated_no_diagnostics" : "pending";
  if (!input.current) return "unverified";
  return input.diagnostics.find((d) => d.scope === "game")?.status ?? "unverified";
}

/** Mesma regra da tela Fechamento das Noites: mapas reais da noite. */
export function snapshotMapCount(mapSessionRows: number, storedMapCount: number | null | undefined): number {
  return mapSessionRows || (storedMapCount ?? 0);
}
