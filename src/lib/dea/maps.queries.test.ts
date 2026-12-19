import { describe, it, expect, vi } from "vitest";
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
import { buildPublicMaps } from "./maps.queries";
import { WEAPON_ARMIES, resolveMapDetails } from "@/lib/admin/cadastros";

const img = (u: string, p = true, a = true) => ({ image_url: u, is_primary: p, is_active: a });

describe("mapas públicos", () => {
  const maps = [
    { id: "a", code: "dod_a", name: "dod_avalanche", dea_name: "Avalanche", map_images: [img("https://x/a.jpg")] },
    { id: "b", code: "dod_b", name: "dod_flash", dea_name: "Flash", map_images: [] },
    { id: "c", code: "dod_c", name: "dod_jagd", dea_name: null, map_images: [img("https://x/c.jpg")] },
    { id: "d", code: "dod_d", name: "dod_donner", dea_name: "", map_images: [img("https://x/off.jpg", true, false)] },
  ];
  const stats = [
    { map_session_id: "s1", team: "allies", rounds: 4, rounds_won: 3, map_sessions: { map_id: "a" } },
    { map_session_id: "s1", team: "axis", rounds: 4, rounds_won: 1, map_sessions: { map_id: "a" } },
    { map_session_id: "s2", team: "allies", rounds: 2, rounds_won: 0, map_sessions: { map_id: "a" } },
    { map_session_id: "s2", team: "axis", rounds: 2, rounds_won: 2, map_sessions: { map_id: "a" } },
  ];
  const r = Object.fromEntries(buildPublicMaps(maps, stats).map((m) => [m.id, m])) as Record<"a" | "b" | "c" | "d", ReturnType<typeof buildPublicMaps>[number]>;

  it("DEA Name + imagem, técnico como secundário", () => {
    expect(r.a.identity).toMatchObject({ name: "Avalanche", secondary: "dod_a", imageUrl: "https://x/a.jpg" });
  });
  it("DEA Name sem imagem usa placeholder", () => {
    expect(r.b.identity).toMatchObject({ name: "Flash", imageUrl: null });
  });
  it("sem DEA Name usa nome técnico com imagem", () => {
    expect(r.c.identity).toMatchObject({ name: "dod_jagd", secondary: "dod_c", imageUrl: "https://x/c.jpg" });
  });
  it("sem DEA Name e só imagem inativa", () => {
    expect(r.d.identity).toMatchObject({ name: "dod_donner", imageUrl: null });
  });
  it("soma estatísticas reais sem inventar", () => {
    expect(r.a).toMatchObject({ sessions: 2, rounds: 6, allies_wins: 3, axis_wins: 3 });
    expect(r.b).toMatchObject({ sessions: 0, rounds: 0 });
  });
  it("exército aceita só Allies, Axis e Ambos", () => {
    expect([...WEAPON_ARMIES]).toEqual(["Allies", "Axis", "Ambos"]);
  });

  it("detalhes ausentes ficam desconhecidos, não zerados", () => {
    expect(r.a.details).toEqual({ flags: null, totalFlags: null, isTnt: false, isNight: false, size: null, sizeLabel: null });
  });
});

describe("detalhes do mapa", () => {
  it("bandeiras por valor, total, TNT, noite e tamanho", () => {
    const d = resolveMapDetails({ flags_1: 4, flags_2: 1, flags_3: null, flags_4: 0, is_tnt: true, is_night: true, size: 2 });
    expect(d.flags).toEqual([
      { value: 1, count: 4 },
      { value: 2, count: 1 },
    ]);
    expect(d).toMatchObject({ totalFlags: 5, isTnt: true, isNight: true, size: 2, sizeLabel: "Médio" });
  });
  it("tamanho fora de 1 a 3 é ignorado", () => {
    expect(resolveMapDetails({ size: 7 }).size).toBeNull();
  });
});
