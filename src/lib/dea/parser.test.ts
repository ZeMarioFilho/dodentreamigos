import { describe, expect, it } from "vitest";
import { parseLogLine, isPersistableEvent } from "./parser";

/**
 * Reconhecimento de padrões do log — nenhuma regra estatística é exercitada aqui.
 * Os eventos novos (bomba, Steam) são reconhecidos, mas não geram estatística.
 */

const L = (content: string) => parseLogLine(`L 09/13/2026 - 20:14:57: ${content}`, 42);

describe("tick_score", () => {
  it("reconhece tick_score com equipe Unassigned", () => {
    const e = L(`Team "Unassigned" triggered "tick_score" (score "1") (numplayers "0")`);
    expect(e?.type).toBe("Tick_Score");
    expect(e?.team).toBe("unknown");
    expect(e?.value).toBe(1);
    expect((e?.metadata as any).numplayers).toBe(0);
    expect((e?.metadata as any).team_raw).toBe("Unassigned");
    expect(e?.source_line_number).toBe(42);
    expect(e?.raw_line).toContain("tick_score");
  });

  it("mantém o formato completo com totalscore", () => {
    const e = L(
      `Team "Allies" triggered "tick_score" (score "2") (totalscore "17") (numplayers "6")`,
    );
    expect(e?.type).toBe("Tick_Score");
    expect(e?.team).toBe("allies");
    expect(e?.value).toBe(2);
    expect(e?.total_value).toBe(17);
  });
});

describe("evento técnico da Steam", () => {
  it("reconhece a falha de conexão sem impacto estatístico", () => {
    const e = parseLogLine(
      `L 08/16/2026 - 19:29:59: Could not establish connection to Steam servers. (Result = 3)`,
      7,
    );
    expect(e?.type).toBe("Steam_Connection_Error");
    expect((e?.metadata as any).result).toBe(3);
    expect((e?.metadata as any).statistical_impact).toBe(false);
    expect(e?.player).toBeUndefined();
    expect(e?.raw_line).toContain("Steam servers");
  });
});

describe("mapas de bomba", () => {
  const P = `Rambroba<5><[U:1:123]><Allies>`;

  it("reconhece bomb_plant", () => {
    const e = L(`"${P}" triggered "bomb_plant" (flagindex "2") (flagname "Bunker")`);
    expect(e?.type).toBe("Bomb_Plant");
    expect(e?.player_name).toBe("Rambroba");
    expect(e?.flag_name).toBe("Bunker");
    expect((e?.metadata as any).statistical_impact).toBe(false);
  });

  it("reconhece captured_loc de jogador", () => {
    const e = L(`"${P}" triggered "captured_loc" (flagindex "1") (flagname "Ponte")`);
    expect(e?.type).toBe("Captured_Loc");
  });

  it("reconhece bomb_defuse", () => {
    const e = L(`"${P}" triggered "bomb_defuse" (flagindex "1") (flagname "Ponte")`);
    expect(e?.type).toBe("Bomb_Defuse");
  });

  it("reconhece kill_planter", () => {
    const e = L(`"${P}" triggered "kill_planter" against "Zé<9><[U:1:999]><Axis>"`);
    expect(e?.type).toBe("Kill_Planter");
    expect(e?.target_name).toBe("Zé");
  });

  it("reconhece kill_defuser sem gerar estatística", () => {
    const e = L(`"${P}" triggered "kill_defuser" against "Zé<9><[U:1:999]><Axis>"`);
    expect(e?.type).toBe("Kill_Defuser");
    expect(e?.target_name).toBe("Zé");
    expect((e?.metadata as any)?.statistical_impact).toBe(false);
  });

  it("preserva Capblock, Kill_Planter e Kill como ocorrências distintas", () => {
    const linhas = [
      `"${P}" triggered "capblock" (flagindex "1") (flagname "Ponte")`,
      `"${P}" triggered "kill_planter" against "Zé<9><[U:1:999]><Axis>"`,
      `"${P}" killed "Zé<9><[U:1:999]><Axis>" with "thompson"`,
    ].map((c, i) => parseLogLine(`L 09/13/2026 - 20:14:5${i}: ${c}`, i + 1));

    expect(linhas.map((e) => e?.type)).toEqual(["Capblock", "Kill_Planter", "Kill"]);
    expect(linhas.every((e) => isPersistableEvent(e!.type))).toBe(true);
  });
});

describe("Capture e armas", () => {
  it("Capture de equipe mantém capture_players", () => {
    const e = L(
      `Team "Allies" triggered "captured_loc" (flagindex "1") (flagname "Ponte") (numplayers "2") (player "A<1><[U:1:1]><Allies>") (player "B<2><[U:1:2]><Allies>")`,
    );
    expect(e?.type).toBe("Capture");
    const cps = (e?.metadata as any).capture_players;
    expect(cps).toHaveLength(2);
    expect(cps.map((p: any) => p.nickname)).toEqual(["A", "B"]);
  });

  it("Kill preserva a arma normalizada", () => {
    const e = L(`"Rambroba<5><[U:1:123]><Allies>" killed "Zé<9><[U:1:999]><Axis>" with "garand"`);
    expect(e?.type).toBe("Kill");
    expect((e?.metadata as any).weapon).toBe("garand");
  });
});

describe("UNKNOWN_EVENT", () => {
  it("permanece apenas para padrões realmente não reconhecidos", () => {
    const e = L(`Something completely unexpected happened`);
    expect(e?.type).toBe("UNKNOWN_EVENT");
  });
});
