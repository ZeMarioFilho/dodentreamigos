import { describe, expect, it } from "vitest";
import { validMonthlyControl, validMonthlySets } from "../../../tests/fixtures/monthly";
import { validateMonthlySnapshotIntegrity, type MonthlySnapshotSets } from "./monthly.validation";

const validate = (sets: MonthlySnapshotSets) => validateMonthlySnapshotIntegrity(sets, validMonthlyControl()).join("; ");

describe("validação integral dos dez conjuntos mensais", () => {
  it("aceita snapshot íntegro e zeros legítimos", () => expect(validate(validMonthlySets())).toBe(""));
  it("aceita humilhações legitimamente vazias", () => { const sets = validMonthlySets(); sets.humiliations = []; expect(validate(sets)).toBe(""); });
  it("rejeita cada conjunto ausente, sem convertê-lo em vazio", () => {
    for (const key of ["sessions", "players", "teams", "maps", "occurrences", "mapPlayers", "evolution", "trend", "humiliations", "conquerors"] as const) {
      const sets = validMonthlySets() as any; delete sets[key];
      expect(validate(sets)).toMatch(new RegExp(`conjunto ${key} ausente`));
    }
  });
  it("rejeita campo nulo", () => { const sets = validMonthlySets(); sets.players[0]!.kills = null; expect(validate(sets)).toMatch(/kills ausente ou inválido/); });
  it("rejeita campo com tipo inválido, sem coerção para zero", () => { const sets = validMonthlySets(); sets.players[0]!.kills = "20"; expect(validate(sets)).toMatch(/kills ausente ou inválido/); });
  it("rejeita ID duplicado", () => { const sets = validMonthlySets(); sets.players[1]!.player_id = sets.players[0]!.player_id; expect(validate(sets)).toMatch(/registros duplicados/); });
  it("rejeita ocorrência órfã", () => { const sets = validMonthlySets(); sets.occurrences[0]!.map_id = "unknown"; expect(validate(sets)).toMatch(/ocorrência órfã|divergem de sessions/); });
  it("rejeita noite ausente", () => { const sets = validMonthlySets(); sets.sessions.pop(); expect(validate(sets)).toMatch(/cobertura de noites|evolução incompleta|tendência incompleta/); });
  it("rejeita dados de mapa incompletos", () => { const sets = validMonthlySets(); sets.mapPlayers.pop(); expect(validate(sets)).toMatch(/detalhe|diverge/); });
  it("rejeita evolução incompleta", () => { const sets = validMonthlySets(); sets.evolution.pop(); expect(validate(sets)).toMatch(/evolução incompleta/); });
  it("rejeita tendência incompleta", () => { const sets = validMonthlySets(); sets.trend.pop(); expect(validate(sets)).toMatch(/tendência incompleta/); });
  it("rejeita humilhação inconsistente", () => { const sets = validMonthlySets(); sets.humiliations[0]!.attacker_name = "Outro"; expect(validate(sets)).toMatch(/nome do autor divergente/); });
  it("rejeita conquistador divergente das conquistas publicadas", () => { const sets = validMonthlySets(); sets.conquerors = []; expect(validate(sets)).toMatch(/conquistadores divergem/); });
  it("rejeita registro de outro snapshot", () => { const sets = validMonthlySets(); sets.teams[0]!.snapshot_id = "other"; expect(validate(sets)).toMatch(/outro snapshot/); });
  it("rejeita header incompatível com o controle", () => expect(validateMonthlySnapshotIntegrity(validMonthlySets(), { ...validMonthlyControl(), currentVersion: 2 }).join("; ")).toMatch(/header.version/); });
  it("rejeita totais alterados mesmo quando kills permanecem iguais", () => { const sets = validMonthlySets(); sets.players[0]!.captures = 99; expect(validate(sets)).toMatch(/captures|detalhe/); });
});
