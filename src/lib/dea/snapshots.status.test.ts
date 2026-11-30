import { describe, expect, it } from "vitest";
import type { SnapshotDiagnostic } from "./snapshots";
import { SNAPSHOT_STATUS_LABELS, snapshotDisplayStatus, snapshotMapCount } from "./snapshots.status";

const game = (status: SnapshotDiagnostic["status"]): SnapshotDiagnostic => ({ scope: "game", scopeId: "g", game_session_id: "g", map_session_id: null, status, reason: "", stats_version: "DEA-STATS-1.0" });
const label = (input: Parameters<typeof snapshotDisplayStatus>[0]) => SNAPSHOT_STATUS_LABELS[snapshotDisplayStatus(input)];

describe("Consolidação — quantidade de mapas", () => {
  it("noite com três map_sessions e map_count = 0 mostra 3", () => expect(snapshotMapCount(3, 0)).toBe(3));
  it("segue a regra do Fechamento das Noites quando não há map_sessions", () => {
    expect(snapshotMapCount(0, null)).toBe(0);
    expect(snapshotMapCount(0, 4)).toBe(4);
  });
});

describe("Consolidação — situação", () => {
  it("tabela ausente e snapshots existentes: consolidada sem diagnóstico, nunca completa", () => {
    expect(label({ diagnosticsAvailable: false, current: false, diagnostics: [], snapshotRows: 21 })).toBe("Consolidada — diagnóstico indisponível");
    expect(snapshotDisplayStatus({ diagnosticsAvailable: false, current: true, diagnostics: [game("complete")], snapshotRows: 21 })).not.toBe("complete");
  });
  it("tabela ausente e nenhum snapshot: pendente", () => expect(label({ diagnosticsAvailable: false, current: false, diagnostics: [], snapshotRows: 0 })).toBe("Pendente"));
  it("diagnóstico atual completo, parcial e inconclusivo mostram o próprio estado", () => {
    expect(label({ diagnosticsAvailable: true, current: true, diagnostics: [game("complete")], snapshotRows: 21 })).toBe("Completo");
    expect(label({ diagnosticsAvailable: true, current: true, diagnostics: [game("partial")], snapshotRows: 21 })).toBe("Parcial");
    expect(label({ diagnosticsAvailable: true, current: true, diagnostics: [game("inconclusive")], snapshotRows: 21 })).toBe("Inconclusivo");
  });
  it("source_revision divergente: não verificado", () => expect(label({ diagnosticsAvailable: true, current: false, diagnostics: [game("complete")], snapshotRows: 21 })).toBe("Não verificado"));
  it("tabela disponível sem diagnóstico persistido: não verificado, mesmo com snapshots", () => expect(label({ diagnosticsAvailable: true, current: false, diagnostics: [], snapshotRows: 21 })).toBe("Não verificado"));
});
