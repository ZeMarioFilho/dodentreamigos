import { describe, it, expect } from "vitest";
import { resolvePlayerIdentity, resolveMapIdentity, resolveWeaponName } from "./cadastros";

describe("identidade pública DEA", () => {
  it("1. jogador com dea_name mostra dea_name", () => {
    const v = resolvePlayerIdentity({ nickname: "GhostMX", dea_name: "Fantasma" });
    expect(v.name).toBe("Fantasma");
    expect(v.secondary).toBe("Nick: GhostMX");
  });
  it("2. jogador sem dea_name mostra nickname", () => {
    const v = resolvePlayerIdentity({ nickname: "GhostMX", dea_name: "  " });
    expect(v.name).toBe("GhostMX");
    expect(v.secondary).toBeNull();
  });
  it("3. jogador com avatar mostra avatar", () => {
    expect(resolvePlayerIdentity({ nickname: "a", player_avatars: { image_url: "https://x/a.png" } }).avatarUrl).toBe("https://x/a.png");
  });
  it("4. jogador sem avatar usa placeholder (null)", () => {
    expect(resolvePlayerIdentity({ nickname: "a", player_avatars: null }).avatarUrl).toBeNull();
  });
  it("5. dea_start_year mostra Desde XXXX", () => {
    expect(resolvePlayerIdentity({ nickname: "a", dea_start_year: 2006 }).since).toBe("Desde 2006");
  });
  it("6. sem dea_start_year não mostra nada", () => {
    const v = resolvePlayerIdentity({ nickname: "a", dea_start_year: null });
    expect(v.since).toBeNull();
    expect(JSON.stringify(v)).not.toMatch(/undefined|--/);
  });
  it("7. mapa com dea_name mostra nome DEA", () => {
    const v = resolveMapIdentity({ code: "dod_vire", name: "415vire B6", dea_name: "Vire" });
    expect(v.name).toBe("Vire");
    expect(v.secondary).toBe("dod_vire");
  });
  it("8. mapa sem dea_name mostra nome técnico", () => {
    const v = resolveMapIdentity({ code: "dod_vire", name: "415vire B6" });
    expect(v.name).toBe("415vire B6");
    expect(v.secondary).toBe("dod_vire");
  });
  it("9. mapa com imagem principal mostra imagem", () => {
    const v = resolveMapIdentity({
      code: "c",
      map_images: [
        { image_url: "https://x/2.png", is_primary: false, is_active: true },
        { image_url: "https://x/off.png", is_primary: true, is_active: false },
        { image_url: "https://x/1.png", is_primary: true, is_active: true },
      ],
    });
    expect(v.imageUrl).toBe("https://x/1.png");
  });
  it("10. mapa sem imagem principal usa placeholder (null)", () => {
    expect(resolveMapIdentity({ code: "c", map_images: [{ image_url: "u", is_primary: false, is_active: true }] }).imageUrl).toBeNull();
  });
  const weapons = [
    { dod_name: "punch", dea_name: "Soquinho", is_active: true },
    { dod_name: "spade", dea_name: "Pazada", is_active: false },
  ];
  it("11. arma cadastrada usa nome DEA", () => expect(resolveWeaponName("punch", weapons)).toBe("Soquinho"));
  it("12. arma inexistente mantém nome técnico", () => expect(resolveWeaponName("garand", weapons)).toBe("garand"));
  it("13. arma desativada mantém nome técnico", () => expect(resolveWeaponName("spade", weapons)).toBe("spade"));
});
