import { describe, it, expect } from "vitest";
import { analyzeBatch, preStatus, mapImporterStatus, summarizeBatch, logLine, issueMessage } from "./batch";

const seq = (from: number, n: number) =>
  Array.from({ length: n }, (_, i) => ({ name: `l${from + i}.log`, ref: null }));

describe("importação em lote", () => {
  it("1. 22 arquivos → 11 pares", () => {
    const r = analyzeBatch(seq(1004163, 22));
    expect(r.valid).toBe(true);
    expect(r.pairs).toHaveLength(11);
    expect(r.pairs[10]!.a.name).toBe("l1004183.log");
    expect(r.pairs[10]!.b.name).toBe("l1004184.log");
  });
  it("2. 2 arquivos → 1 par", () => expect(analyzeBatch(seq(10, 2)).pairs).toHaveLength(1));
  it("3. 4 arquivos → 2 pares", () => expect(analyzeBatch(seq(10, 4)).pairs).toHaveLength(2));
  it("4. fora de ordem → ordena pela numeração", () => {
    const r = analyzeBatch(["l1004166.log", "l1004163.log", "l1004165.log", "l1004164.log"].map((name) => ({ name, ref: null })));
    expect(r.files.map((f) => f.name)).toEqual(["l1004163.log", "l1004164.log", "l1004165.log", "l1004166.log"]);
    expect(r.pairs[0]!.a.name).toBe("l1004163.log");
  });
  it("5. sequência completa → aceita", () => expect(analyzeBatch(seq(1, 6)).issues).toEqual([]));
  it("6. quantidade ímpar → rejeita", () => {
    const r = analyzeBatch(seq(1004163, 21));
    expect(r.valid).toBe(false);
    expect(r.issues).toContainEqual({ kind: "odd", count: 21 });
    expect(r.pairs).toHaveLength(0);
  });
  it("7. número ausente → rejeita", () => {
    const names = ["l1004163.log", "l1004164.log", "l1004165.log", "l1004166.log", "l1004168.log", "l1004169.log"];
    const r = analyzeBatch(names.map((name) => ({ name, ref: null })));
    expect(r.valid).toBe(false);
    expect(r.issues).toContainEqual({ kind: "gap", expected: "l1004167.log", found: "l1004168.log" });
  });
  it("8. duplicado → rejeita", () => {
    const r = analyzeBatch(["l1004163.log", "l1004164.log", "l1004164.log", "l1004165.log"].map((name) => ({ name, ref: null })));
    expect(r.valid).toBe(false);
    expect(r.issues).toContainEqual({ kind: "duplicate", name: "l1004164.log" });
  });
  it("9. fora do padrão → ignora", () => {
    const r = analyzeBatch([...seq(1, 2), { name: "notas.txt", ref: null }, { name: "server.log", ref: null }]);
    expect(r.ignored).toEqual(["notas.txt", "server.log"]);
    expect(r.valid).toBe(true);
  });
  it("10. pares já importados → reconhece", () => {
    expect(preStatus("a", "b", new Set(["a", "b"]))).toBe("imported");
    expect(preStatus("a", "b", new Set(["a"]))).toBe("ready");
  });
  it("11. lote parcialmente importado → só os novos", () => {
    const imported = new Set(["h1", "h2"]);
    const pairs = [["h1", "h2"], ["h3", "h4"], ["h5", "h6"]];
    expect(pairs.filter(([a, b]) => preStatus(a!, b!, imported) === "ready")).toHaveLength(2);
  });
  it("12. erro em um par → apresentado", () => {
    const results = [
      { index: 1, status: mapImporterStatus("success") },
      { index: 2, status: mapImporterStatus("duplicate") },
      { index: 7, status: mapImporterStatus("error"), error: "Falha X" },
      { index: 8, status: mapImporterStatus("partial"), error: "Falha Y" },
    ];
    const s = summarizeBatch(results);
    expect(s).toMatchObject({ processed: 4, imported: 1, duplicate: 1 });
    expect(s.errors.map((e) => e.index)).toEqual([7, 8]);
    expect(logLine(results[2]!)).toBe("Par 07 — ❌ Erro: Falha X");
  });
  it("13. nenhum arquivo → impede", () => {
    const r = analyzeBatch([]);
    expect(r.valid).toBe(false);
    expect(issueMessage(r.issues[0]!)).toMatch(/Nenhum arquivo/);
  });
  it("14. um arquivo → precisa de par", () => {
    const r = analyzeBatch(seq(1, 1));
    expect(r.valid).toBe(false);
    expect(r.issues).toEqual([{ kind: "single" }]);
  });
});
