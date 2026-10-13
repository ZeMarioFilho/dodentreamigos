import { describe, it, expect } from "vitest";
import { resolveWeaponName, resolvePlayerName, resolveMapName, emptyToNull } from "./cadastros";

describe("cadastros helpers", () => {
  const weapons = [
    { dod_name: "punch", dea_name: "Soquinho", is_active: true },
    { dod_name: "spade", dea_name: "Pazada", is_active: false },
  ];
  it("resolve nome DEA da arma cadastrada", () => {
    expect(resolveWeaponName("punch", weapons)).toBe("Soquinho");
    expect(resolveWeaponName("PUNCH", weapons)).toBe("Soquinho");
  });
  it("sem cadastro, mantém o valor original", () => {
    expect(resolveWeaponName("garand", weapons)).toBe("garand");
    expect(resolveWeaponName("garand", [])).toBe("garand");
  });
  it("arma desativada não substitui o nome", () => {
    expect(resolveWeaponName("spade", weapons)).toBe("spade");
  });
  it("valor vazio não quebra", () => {
    expect(resolveWeaponName(null, weapons)).toBe("");
  });
  it("jogador usa nome DEA ou nome técnico", () => {
    expect(resolvePlayerName({ dea_name: "Delta", display_name: "DELTA", nickname: "DELTA" })).toBe("Delta");
    expect(resolvePlayerName({ dea_name: "  ", display_name: null, nickname: "GhostMX" })).toBe("GhostMX");
  });
  it("mapa usa nome DEA ou nome técnico", () => {
    expect(resolveMapName({ dea_name: "Vire", name: "415vire B6", code: "dod_415vire_b6" })).toBe("Vire");
    expect(resolveMapName({ dea_name: null, name: null, code: "dod_caen" })).toBe("dod_caen");
  });
  it("emptyToNull", () => {
    expect(emptyToNull("  ")).toBeNull();
    expect(emptyToNull(" a ")).toBe("a");
  });
});

import { COMBAT_CLASSES, selectableMilitaryAvatars } from "./cadastros";
describe("Avatares militares e classes", () => {
  it("tem exatamente as seis classes do DOD", () => {
    expect([...COMBAT_CLASSES]).toEqual(["Rifleman", "Assault", "Support", "Sniper", "Machine Gunner", "Rocket"]);
  });
  it("inativos não aparecem para nova escolha", () => {
    const all = [{ id: "a", is_active: true }, { id: "b", is_active: false }];
    expect(selectableMilitaryAvatars(all, null).map((x) => x.id)).toEqual(["a"]);
  });
  it("vínculo já existente com avatar inativo é preservado", () => {
    const all = [{ id: "a", is_active: true }, { id: "b", is_active: false }];
    expect(selectableMilitaryAvatars(all, "b").map((x) => x.id)).toEqual(["a", "b"]);
  });
});
