import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolveMapIdentity } from "@/lib/admin/cadastros";
import {
  NO_MATCHES_MESSAGE,
  PUBLIC_LABELS,
  findByDate,
  formatDayBR,
  formatMonthKey,
  isValidKey,
  monthKey,
  neighbors,
  yearOptions,
} from "./temporal";

const sessions = [
  { id: "s3", game_date: "2026-09-22" },
  { id: "s2", game_date: "2026-09-08" },
  { id: "s1", game_date: "2025-12-01" },
];

describe("navegação temporal", () => {
  it("seleção direta de uma data com partidas", () => {
    expect(isValidKey("day", "2026-09-08")).toBe(true);
    expect(findByDate(sessions, "2026-09-08")?.id).toBe("s2");
    expect(formatDayBR("2026-09-22")).toBe("22/09/2026");
  });
  it("seleção direta de um mês", () => {
    expect(monthKey(2026, 9)).toBe("2026-09");
    expect(isValidKey("month", "2026-09")).toBe(true);
    expect(isValidKey("month", "2026-13")).toBe(false);
    expect(formatMonthKey("2026-09")).toBe("Setembro/2026");
  });
  it("seleção direta de um ano (inclui anos sem partidas)", () => {
    expect(isValidKey("year", "2024")).toBe(true);
    expect(yearOptions(["2026", "2024"], 2026).slice(0, 3)).toEqual([2026, 2025, 2024]);
    expect(yearOptions([], 2026).at(-1)).toBe(2006);
  });
  it("período sem partidas", () => {
    expect(findByDate(sessions, "2026-09-15")).toBeUndefined();
    expect(NO_MATCHES_MESSAGE).toBe("Nenhuma partida registrada neste período.");
  });
  it("setas anterior/próximo preservadas (inclusive a partir de período vazio)", () => {
    const keys = sessions.map((s) => s.game_date);
    expect(neighbors(keys, "2026-09-08")).toEqual({ newer: "2026-09-22", older: "2025-12-01" });
    expect(neighbors(keys, "2026-09-22").newer).toBeUndefined();
    expect(neighbors(keys, "2026-09-15")).toEqual({ newer: "2026-09-22", older: "2026-09-08" });
    expect(neighbors(["2026-09", "2026-07"], "2026-08")).toEqual({ newer: "2026-09", older: "2026-07" });
  });
  it("código do mapa exibido corretamente", () => {
    const v = resolveMapIdentity({ code: "415vire_b6", name: "415vire B6", dea_name: "Vire" });
    expect(v.name).toBe("Vire");
    expect(v.secondary).toBe("415vire_b6");
    expect(PUBLIC_LABELS.mapCode).toBe("Código");
  });
});

describe("terminologia pública", () => {
  const files = [
    "src/routes/estatisticas/dia.tsx",
    "src/components/stats/PeriodDashboard.tsx",
    "src/components/stats/StatsBlocks.tsx",
    "src/components/stats/MapDetailPanel.tsx",
    "src/routes/estatisticas/mapas/index.tsx",
    "src/routes/estatisticas/mapas/$code.tsx",
    "src/components/stats/MapStats.tsx",
    "src/routes/estatisticas/index.tsx",
  ].map((f) => readFileSync(f, "utf8"));
  const visibleText = (src: string) =>
    [...src.matchAll(/>([^<>{}]+)</g), ...src.matchAll(/(?:label|name|title)="([^"]+)"/g)].map((m) => m[1]!).join("\n");

  it("Partida em vez de Round", () => {
    expect(PUBLIC_LABELS.rounds).toBe("Partidas");
    for (const f of files) expect(visibleText(f)).not.toMatch(/\bRounds?\b/);
  });
  it("M.Amigo em vez de TK", () => {
    expect(PUBLIC_LABELS.teamKills).toBe("M.Amigo");
    for (const f of files) expect(visibleText(f)).not.toMatch(/\bTK\b|Team Kills?/);
  });
  it("Matou em vez de Kills", () => {
    expect(PUBLIC_LABELS.kills).toBe("Matou");
    for (const f of files) expect(visibleText(f)).not.toMatch(/\bKills?\b/);
  });
  it("Morreu em vez de Deaths/Mortes", () => {
    expect(PUBLIC_LABELS.deaths).toBe("Morreu");
    for (const f of files) expect(visibleText(f)).not.toMatch(/\bDeaths?\b|\bMortes\b/);
  });
});

import { yearsWithData, yearSearchValue } from "./temporal";
import { defaultStringifySearch } from "@tanstack/react-router";
describe("seletor Por Ano", () => {
  it("contém só anos com dados, do mais recente ao mais antigo", () => {
    expect(yearsWithData(["2026"])).toEqual(["2026"]);
    expect(yearsWithData(["2025", "2027", "2026", "2026"])).toEqual(["2027", "2026", "2025"]);
    expect(yearsWithData(["2026"])).not.toContain("2025");
    expect(yearsWithData([])).toEqual([]);
  });
  it("gera ?ano=2026 sem aspas", () => {
    const qs = defaultStringifySearch({ ano: yearSearchValue("2026") });
    expect(qs).toBe("?ano=2026");
    expect(qs).not.toMatch(/%22|"/);
  });
  it("seleção de ano existente continua válida", () => {
    expect(yearSearchValue("2026")).toBe(2026);
    expect(yearSearchValue("abc")).toBeUndefined();
  });
});
