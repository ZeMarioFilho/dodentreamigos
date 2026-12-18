import { describe, expect, it } from "vitest";
import { monthlyPending, pickPairMapSession, operationalDate, publicChampionPeriod, requireClosedNight, resolveNightDate, type MonthlyNightValidation } from "./integrity";

const night: MonthlyNightValidation = { id: "night", date: "2026-08-01", rounds: 3, closed: true, complete: true, versions: ["DEA-STATS-1.0"], running: false, humiliationFacts: true };
describe("Etapa 2 — regras aprovadas", () => {
  it("interpreta horários em America/Sao_Paulo", () => expect(operationalDate("2026-09-01T01:30:00Z")).toBe("2026-08-31"));
  it("exige noite realmente fechada para reabrir", () => {
    expect(() => requireClosedNight("reopened")).toThrow("não está fechada");
    expect(() => requireClosedNight("closed")).not.toThrow();
  });
  it("exclui somente fevereiro/2025 da classificação histórica de campeões", () => {
    expect(publicChampionPeriod("2025-02")).toBe(false);
    expect(publicChampionPeriod("2026-02")).toBe(true);
  });
  it("não trata noite sem partidas como pendência", () => expect(monthlyPending([{ ...night, rounds: 0, closed: false, complete: false }], "DEA-STATS-1.0")).toEqual([]));
  it("exige todas as noites com partidas fechadas", () => expect(monthlyPending([{ ...night, closed: false }], "DEA-STATS-1.0")[0]?.issues).toContain("Noite não fechada"));
  it("bloqueia versão diferente", () => expect(monthlyPending([{ ...night, versions: ["old"] }], "DEA-STATS-1.0")[0]?.issues).toContain("Versão estatística incompatível"));
  it("bloqueia publicação de origens incompletas", () => expect(monthlyPending([{ ...night, complete: false }], "DEA-STATS-1.0")[0]?.issues).toContain("Estatísticas incompletas ou desatualizadas"));
  it("bloqueia operação em andamento", () => expect(monthlyPending([{ ...night, running: true }], "DEA-STATS-1.0")[0]?.issues).toContain("Operação administrativa em andamento"));
  it("não usa eventos brutos para suprir fatos mensais ausentes", () => expect(monthlyPending([{ ...night, humiliationFacts: false }], "DEA-STATS-1.0")[0]?.issues).toContain("Fatos diários de humilhações aguardam captura aprovada"));
});
describe("resolveNightDate", () => {
  it("a data escolhida pelo admin prevalece sobre o log", () => {
    expect(resolveNightDate("2026-11-20", "2026-11-21T00:10:00-03:00")).toBe("2026-11-20");
  });
  it("sem data escolhida, usa a data local do primeiro registro", () => {
    expect(resolveNightDate(undefined, "2026-11-20T20:35:00-03:00")).toBe("2026-11-20");
  });
  it("sem data e sem horário no log, exige a data", () => {
    expect(() => resolveNightDate("", undefined)).toThrow("Informe a data da noite");
  });
  it("recusa data inválida", () => {
    expect(() => resolveNightDate("2026-13-40", undefined)).toThrow("Data da noite inválida");
  });
});

describe("pickPairMapSession", () => {
  const night = "night-1";
  it("par novo cria partida nova, mesmo com o mapa já jogado na noite", () => {
    expect(pickPairMapSession([], night)).toBeNull();
  });
  it("reimportação do mesmo par reaproveita a partida", () => {
    expect(
      pickPairMapSession(
        [
          { game_session_id: night, map_session_id: "ms-3" },
          { game_session_id: night, map_session_id: "ms-3" },
        ],
        night,
      ),
    ).toBe("ms-3");
  });
  it("ignora arquivo registrado sem partida", () => {
    expect(pickPairMapSession([{ game_session_id: night, map_session_id: null }], night)).toBeNull();
  });
  it("recusa par cujos arquivos estão em partidas diferentes", () => {
    expect(() =>
      pickPairMapSession(
        [
          { game_session_id: night, map_session_id: "ms-1" },
          { game_session_id: night, map_session_id: "ms-2" },
        ],
        night,
      ),
    ).toThrow(/partidas diferentes/);
  });
  it("recusa par já importado em outra noite", () => {
    expect(() =>
      pickPairMapSession([{ game_session_id: "outra", map_session_id: "ms-9" }], night),
    ).toThrow(/outra noite/);
  });
});
