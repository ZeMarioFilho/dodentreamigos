import { describe, expect, it } from "vitest";
import {
  attachmentPath,
  boardMetrics,
  isOverdue,
  isPathOfRequest,
  sanitizeSearch,
  validateAttachment,
  IMPROVEMENT_STATUSES,
  IMPROVEMENT_PRIORITIES,
  MAX_ATTACHMENT_BYTES,
} from "./improvements";

const RID = "9095193e-3fc5-42a6-b0e3-726f8d401f94";
const UID = "0c9f7268-26c7-444c-bb88-f7873df25c7b";

describe("Central de Melhorias — regras", () => {
  it("tem os seis status na ordem do Kanban", () => {
    expect(IMPROVEMENT_STATUSES.map((s) => s.value)).toEqual([
      "em_discussao", "nao_iniciado", "em_andamento", "suspenso", "concluido", "cancelado",
    ]);
  });

  it("tem as quatro prioridades", () => {
    expect(IMPROVEMENT_PRIORITIES.map((p) => p.value)).toEqual(["critica", "alta", "media", "baixa"]);
  });

  it("aceita os formatos permitidos até 10 MB", () => {
    expect(validateAttachment("print.png", "image/png", 1000)).toBeNull();
    expect(validateAttachment("doc.docx", "application/vnd.openxmlformats-officedocument.wordprocessingml.document", 10)).toBeNull();
    expect(validateAttachment("x.png", "image/png", MAX_ATTACHMENT_BYTES)).toBeNull();
  });

  it("recusa extensão não permitida", () => {
    expect(validateAttachment("malware.exe", "application/octet-stream", 10)).not.toBeNull();
    expect(validateAttachment("page.html", "text/html", 10)).not.toBeNull();
  });

  it("recusa MIME que não corresponde à extensão", () => {
    expect(validateAttachment("foto.png", "application/pdf", 10)).not.toBeNull();
  });

  it("recusa arquivo vazio ou acima de 10 MB", () => {
    expect(validateAttachment("x.png", "image/png", 0)).not.toBeNull();
    expect(validateAttachment("x.png", "image/png", MAX_ATTACHMENT_BYTES + 1)).not.toBeNull();
  });

  it("gera caminho seguro sem o nome original", () => {
    const p = attachmentPath(RID, UID, "../../etc/senha secreta.PNG");
    expect(p).toBe(`requests/${RID}/${UID}.png`);
    expect(isPathOfRequest(p, RID)).toBe(true);
  });

  it("rejeita caminho de outra solicitação ou com travessia", () => {
    expect(isPathOfRequest(`requests/${UID}/${UID}.png`, RID)).toBe(false);
    expect(isPathOfRequest(`requests/${RID}/../x.png`, RID)).toBe(false);
  });

  it("atrasada = ativa com previsão anterior a hoje", () => {
    expect(isOverdue({ status: "em_andamento", due_date: "2026-10-01" }, "2026-10-09")).toBe(true);
    expect(isOverdue({ status: "em_andamento", due_date: "2026-10-09" }, "2026-10-09")).toBe(false);
    expect(isOverdue({ status: "concluido", due_date: "2026-10-01" }, "2026-10-09")).toBe(false);
    expect(isOverdue({ status: "cancelado", due_date: "2026-10-01" }, "2026-10-09")).toBe(false);
    expect(isOverdue({ status: "nao_iniciado", due_date: null }, "2026-10-09")).toBe(false);
  });

  it("indicadores: ativas excluem concluídas e canceladas", () => {
    const m = boardMetrics(
      [
        { status: "em_discussao", due_date: null },
        { status: "em_andamento", due_date: "2026-01-01" },
        { status: "suspenso", due_date: null },
        { status: "concluido", due_date: "2026-01-01" },
        { status: "cancelado", due_date: null },
      ],
      "2026-10-09",
    );
    expect(m).toEqual({ active: 3, inProgress: 1, completed: 1, suspended: 1, overdue: 1 });
  });

  it("pesquisa remove caracteres que alteram o filtro", () => {
    expect(sanitizeSearch("a,b(c)*%")).toBe("a b c");
  });
});

import { planDrop, hasCompletionSummary } from "./improvements";
describe("Kanban drag-and-drop", () => {
  it("mesma coluna não faz nada", () => expect(planDrop("em_andamento", "em_andamento")).toBe("none"));
  it("status inválido não faz nada", () => expect(planDrop("em_andamento", "xyz")).toBe("none"));
  it("cancelar exige confirmação", () => expect(planDrop("em_andamento", "cancelado")).toBe("confirm_cancel"));
  it("concluir exige resumo", () => expect(planDrop("suspenso", "concluido")).toBe("need_summary"));
  it("demais colunas movem direto", () => {
    expect(planDrop("em_discussao", "nao_iniciado")).toBe("direct");
    expect(planDrop("concluido", "em_andamento")).toBe("direct");
  });
  it("resumo: vazio bloqueia, informado ou salvo libera", () => {
    expect(hasCompletionSummary("  ", null)).toBe(false);
    expect(hasCompletionSummary("feito", null)).toBe(true);
    expect(hasCompletionSummary(null, "salvo")).toBe(true);
  });
});
