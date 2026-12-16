import { describe, expect, it } from "vitest";
import { isServerRestartNotice, parseLogContent, parseLogLine } from "./parser";

/**
 * Aviso administrativo "Your server needs to be restarted..." — deve ser
 * descartado na leitura, sem gerar evento nem afetar os vizinhos.
 */

const NOTICE = "Your server needs to be restarted in order to receive the latest update.";
const TS = "L 09/13/2026 - 20:14:57: ";
const KILL = `${TS}"Ana<2><STEAM_0:1:1><Allies>" killed "Bob<3><STEAM_0:1:2><Axis>" with "garand"`;
const ROUND_START = `${TS}World triggered "Round_Start"`;
const ROUND_WIN = `${TS}Team "Allies" triggered "round_win"`;

describe("aviso de reinicialização do servidor", () => {
  it("ignora a mensagem exata sem gerar evento normalizado", () => {
    expect(isServerRestartNotice(NOTICE)).toBe(true);
    expect(parseLogLine(`${TS}${NOTICE}`, 7)).toBeNull();
  });

  it("tolera apenas espaços nas pontas e fim de linha Windows", () => {
    expect(parseLogLine(`${TS}${NOTICE}   `)).toBeNull();
    expect(parseLogLine(`${TS}  ${NOTICE}`)).toBeNull();
    expect(parseLogContent(`${TS}${NOTICE}\r\n`)).toEqual([]);
  });

  it("não reconhece indevidamente outros textos", () => {
    for (const other of [
      "Your server needs to be restarted",
      `${NOTICE} extra`,
      "Your  server needs to be restarted in order to receive the latest update.",
      `"Ana<2><STEAM_0:1:1><Allies>" say "${NOTICE}"`,
      `Server say "${NOTICE}"`,
    ]) {
      expect(isServerRestartNotice(other)).toBe(false);
      expect(parseLogLine(`${TS}${other}`)).not.toBeNull();
    }
  });

  it("mantém o chat de jogador com o mesmo texto como evento de chat", () => {
    const withNotice = parseLogLine(`${TS}"Ana<2><STEAM_0:1:1><Allies>" say "${NOTICE}"`);
    const plain = parseLogLine(`${TS}"Ana<2><STEAM_0:1:1><Allies>" say "oi"`);
    expect(withNotice?.type).toBe(plain?.type);
  });

  it("eventos anteriores e posteriores seguem idênticos, com as mesmas linhas de origem", () => {
    const withNotice = parseLogContent([ROUND_START, KILL, `${TS}${NOTICE}`, KILL, ROUND_WIN].join("\n"));
    const blank = parseLogContent([ROUND_START, KILL, "", KILL, ROUND_WIN].join("\n"));
    expect(withNotice).toEqual(blank);
    expect(withNotice.map((e) => e.type)).toEqual(["Round_Start", "Kill", "Kill", "round_win"]);
    expect(withNotice.map((e) => e.source_line_number)).toEqual([1, 2, 4, 5]);
  });

  it("não abre nem encerra round e não cria jogador", () => {
    const events = parseLogContent([ROUND_START, `${TS}${NOTICE}`, KILL].join("\n"));
    expect(events.filter((e) => e.type === "Round_Start")).toHaveLength(1);
    expect(events.filter((e) => e.type === "round_win")).toHaveLength(0);
    expect(events.some((e) => e.type === "UNKNOWN_EVENT" || e.type === "Technical")).toBe(false);
    expect(events.every((e) => !e.raw_line.includes("needs to be restarted"))).toBe(true);
  });

  it("não quebra o pareamento de Team_Scores", () => {
    const score = (n: number) => `${TS}Team "Allies" triggered "team_scores" (roundswon "${n}") (tickpoints "0") (numplayers "5")`;
    const withNotice = parseLogContent([score(1), `${TS}${NOTICE}`, score(2)].join("\n"));
    const without = parseLogContent([score(1), score(2)].join("\n"));
    expect(without.map((e) => [e.type, e.team])).toEqual([
      ["Team_Scores", "allies"],
      ["Team_Scores", "axis"],
    ]);
    expect(withNotice.map((e) => [e.type, e.team])).toEqual(without.map((e) => [e.type, e.team]));
  });
});
