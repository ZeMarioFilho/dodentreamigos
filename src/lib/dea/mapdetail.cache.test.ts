import { describe, expect, it } from "vitest";
import { mapDetailQueryKey } from "./mapdetail.queries";

describe("cache do detalhe mensal de mapas", () => {
  const mapId = "00000000-0000-4000-8000-0000000000d1";
  it("não reaproveita detalhe após republicação de versão", () => {
    const v1 = mapDetailQueryKey({ month: "2030-09", mapId, source: { type: "official", version: 1 } }, []);
    const v2 = mapDetailQueryKey({ month: "2030-09", mapId, source: { type: "official", version: 2 } }, []);
    expect(v1).not.toEqual(v2);
  });
  it("separa origem, mês e mapa", () => {
    const official = mapDetailQueryKey({ month: "2030-09", mapId, source: { type: "official", version: 1 } }, []);
    const provisional = mapDetailQueryKey({ month: "2030-09", mapId, source: { type: "provisional", reason: "reopened" } }, []);
    const otherMap = mapDetailQueryKey({ month: "2030-09", mapId: "00000000-0000-4000-8000-0000000000d2", source: { type: "official", version: 1 } }, []);
    expect(official).not.toEqual(provisional); expect(official).not.toEqual(otherMap);
  });
});
