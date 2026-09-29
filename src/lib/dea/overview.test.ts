import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { latestConsolidated, pickLeaders, sumByPlayer, topBy } from "./overview";
import { buildPublicMaps } from "./maps.queries";

const s = (id: string, game_date: string, has_snapshot = true) => ({ id, game_date, started_at: null, has_snapshot });

describe("Visão Geral", () => {
  it("última noite = sessão consolidada mais recente", () => {
    expect(latestConsolidated([s("a", "2026-09-01"), s("b", "2026-09-27"), s("c", "2026-09-29", false)])?.id).toBe("b");
    expect(latestConsolidated([s("x", "2026-01-01", false)])).toBeNull();
  });

  it("empate não gera vencedor artificial", () => {
    const l = pickLeaders([{ n: "A", k: 10 }, { n: "B", k: 10 }, { n: "C", k: 3 }], (r) => r.k)!;
    expect(l.tie).toBe(true);
    expect(l.items.map((i) => i.n)).toEqual(["A", "B"]);
    expect(pickLeaders([{ k: 0 }], (r) => r.k)).toBeNull();
  });

  it("destaques históricos somam snapshots reais e ordenam", () => {
    const sum = sumByPlayer([
      { player_id: "p1", victory: 2, kills: 5, captures: 1, conquests: 0 },
      { player_id: "p1", victory: 3, kills: 1, captures: 0, conquests: 1 },
      { player_id: "p2", victory: 5, kills: 9, captures: 0, conquests: 0 },
    ]);
    const top = topBy(sum, (r) => r.victory, (r) => r.player_id);
    expect(top.map((t) => [t.row.player_id, t.value, t.position])).toEqual([["p1", 5, 1], ["p2", 5, 1]]);
    expect(topBy(sum, (r) => r.conquests, (r) => r.player_id)).toHaveLength(1);
  });

  it("mapas mais jogados ordenados por partidas e sem imagem usam fallback", () => {
    const maps = buildPublicMaps(
      [{ id: "m1", code: "dod_a", name: "A", dea_name: null, map_images: [] } as any, { id: "m2", code: "dod_b", name: "B", dea_name: "Bê", map_images: [{ image_url: "x.jpg", is_primary: true, is_active: true }] } as any],
      [
        { map_session_id: "s1", team: "allies", rounds: 3, rounds_won: 2, map_sessions: { map_id: "m1" } },
        { map_session_id: "s2", team: "allies", rounds: 7, rounds_won: 4, map_sessions: { map_id: "m2" } },
      ],
    );
    expect(maps.map((m) => m.id)).toEqual(["m2", "m1"]);
    expect(maps[1]?.identity.imageUrl).toBeNull();
  });

  it("página não contém números fictícios do mockup e liga para Dia/Ano", () => {
    const src = readFileSync("src/routes/estatisticas/index.tsx", "utf8");
    for (const n of ["124.560", "3.921", "487", "1.842", "Rambroba"]) expect(src).not.toContain(n);
    expect(src).toContain('to="/estatisticas/dia"');
    expect(src).toContain('to="/estatisticas/ano"');
  });
});
