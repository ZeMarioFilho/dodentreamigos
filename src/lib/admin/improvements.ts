/**
 * Central de Melhorias — definições centralizadas e regras puras (sem I/O).
 * Categorias, prioridades, status e regras de anexos ficam somente aqui.
 */

export const IMPROVEMENT_BUCKET = "improvement-attachments";

export const IMPROVEMENT_STATUSES = [
  { value: "em_discussao", label: "Em discussão" },
  { value: "nao_iniciado", label: "Não iniciado" },
  { value: "em_andamento", label: "Em andamento" },
  { value: "suspenso", label: "Suspenso" },
  { value: "concluido", label: "Concluído" },
  { value: "cancelado", label: "Cancelado" },
] as const;
export type ImprovementStatus = (typeof IMPROVEMENT_STATUSES)[number]["value"];
export const STATUS_VALUES = IMPROVEMENT_STATUSES.map((s) => s.value) as [ImprovementStatus, ...ImprovementStatus[]];

export const IMPROVEMENT_PRIORITIES = [
  { value: "critica", label: "Crítica", rank: 0 },
  { value: "alta", label: "Alta", rank: 1 },
  { value: "media", label: "Média", rank: 2 },
  { value: "baixa", label: "Baixa", rank: 3 },
] as const;
export type ImprovementPriority = (typeof IMPROVEMENT_PRIORITIES)[number]["value"];
export const PRIORITY_VALUES = IMPROVEMENT_PRIORITIES.map((p) => p.value) as [ImprovementPriority, ...ImprovementPriority[]];

export const IMPROVEMENT_CATEGORIES = [
  "Interface e experiência do usuário",
  "Estatísticas e rankings",
  "Jogadores e perfis",
  "Mapas e partidas",
  "Importação e processamento de logs",
  "Cadastros",
  "Segurança e administração",
  "Relatórios e visualizações",
  "Nova funcionalidade",
  "Correção de erro",
  "Outros",
] as const;
export const CATEGORY_VALUES = [...IMPROVEMENT_CATEGORIES] as [string, ...string[]];

export const statusLabel = (s: string) => IMPROVEMENT_STATUSES.find((x) => x.value === s)?.label ?? s;
export const priorityLabel = (p: string) => IMPROVEMENT_PRIORITIES.find((x) => x.value === p)?.label ?? p;
export const priorityRank = (p: string) => IMPROVEMENT_PRIORITIES.find((x) => x.value === p)?.rank ?? 9;

export const FIELD_LABELS: Record<string, string> = {
  title: "Título",
  description: "Descrição",
  category: "Categoria",
  priority: "Prioridade",
  status: "Status",
  responsible_user_id: "Responsável",
  due_date: "Previsão",
  acceptance_criteria: "Critérios de aceite",
  observations: "Observações",
  implementation_summary: "Resumo da implementação",
};

// ---------- Anexos ----------
export const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024;
export const ALLOWED_ATTACHMENTS: Record<string, string[]> = {
  png: ["image/png"],
  jpg: ["image/jpeg"],
  jpeg: ["image/jpeg"],
  webp: ["image/webp"],
  gif: ["image/gif"],
  pdf: ["application/pdf"],
  txt: ["text/plain"],
  md: ["text/markdown", "text/plain", "text/x-markdown"],
  docx: ["application/vnd.openxmlformats-officedocument.wordprocessingml.document"],
  xlsx: ["application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"],
};
export const ATTACHMENT_ACCEPT = Object.keys(ALLOWED_ATTACHMENTS).map((e) => "." + e).join(",");

export function fileExtension(name: string): string {
  const i = name.lastIndexOf(".");
  return i < 0 ? "" : name.slice(i + 1).toLowerCase();
}

/** Valida nome, MIME e tamanho. Retorna mensagem de erro ou null. */
export function validateAttachment(fileName: string, mimeType: string, size: number): string | null {
  const ext = fileExtension(fileName);
  const allowed = ALLOWED_ATTACHMENTS[ext];
  if (!allowed) return "Tipo de arquivo não permitido.";
  if (!allowed.includes(mimeType.toLowerCase())) return "Tipo do arquivo não corresponde à extensão.";
  if (!Number.isFinite(size) || size <= 0) return "Arquivo vazio.";
  if (size > MAX_ATTACHMENT_BYTES) return "Arquivo maior que 10 MB.";
  if (fileName.length > 255) return "Nome de arquivo muito longo.";
  return null;
}

/** Caminho seguro e único: o nome original nunca entra no caminho. */
export function attachmentPath(requestId: string, uuid: string, fileName: string): string {
  return `requests/${requestId}/${uuid}.${fileExtension(fileName)}`;
}

export function isPathOfRequest(path: string, requestId: string): boolean {
  return new RegExp(`^requests/${requestId}/[0-9a-f-]{36}\\.[a-z0-9]{1,5}$`).test(path);
}

// ---------- Indicadores e lista ----------
export type BoardItem = {
  status: string;
  due_date: string | null;
};

export const isActive = (s: string) => s !== "concluido" && s !== "cancelado";

export function isOverdue(item: BoardItem, today: string): boolean {
  return isActive(item.status) && !!item.due_date && item.due_date < today;
}

export function boardMetrics(items: BoardItem[], today: string) {
  return {
    active: items.filter((i) => isActive(i.status)).length,
    inProgress: items.filter((i) => i.status === "em_andamento").length,
    completed: items.filter((i) => i.status === "concluido").length,
    suspended: items.filter((i) => i.status === "suspenso").length,
    overdue: items.filter((i) => isOverdue(i, today)).length,
  };
}

// ---------- Movimentação no Kanban ----------
export type DropAction = "none" | "direct" | "confirm_cancel" | "need_summary";

/** Decide o que acontece ao soltar um card de `from` em `to`. */
export function planDrop(from: string, to: string): DropAction {
  if (from === to || !STATUS_VALUES.includes(to as ImprovementStatus)) return "none";
  if (to === "cancelado") return "confirm_cancel";
  if (to === "concluido") return "need_summary";
  return "direct";
}

/** Conclusão exige resumo da implementação: o informado agora ou o já salvo. */
export function hasCompletionSummary(input: string | null | undefined, stored: string | null | undefined): boolean {
  return !!(input && input.trim()) || !!(stored && stored.trim());
}


export const SORT_OPTIONS = [
  { value: "code_desc", label: "Código (mais recente)" },
  { value: "code_asc", label: "Código (mais antigo)" },
  { value: "created_desc", label: "Criação (mais recente)" },
  { value: "updated_desc", label: "Atualização recente" },
  { value: "priority", label: "Prioridade" },
  { value: "due_asc", label: "Previsão" },
] as const;
export type SortOption = (typeof SORT_OPTIONS)[number]["value"];
export const SORT_VALUES = SORT_OPTIONS.map((s) => s.value) as [SortOption, ...SortOption[]];

/** Escapa caracteres especiais do filtro textual do PostgREST. */
export function sanitizeSearch(q: string): string {
  return q.replace(/[%_,()*\\:"']/g, " ").trim().slice(0, 100);
}
