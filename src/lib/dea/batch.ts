/**
 * Importação em Lote — funções puras de organização dos arquivos.
 * Não interpreta logs: apenas valida nomes, ordena pela numeração e forma
 * pares sequenciais (1º = A, 2º = B). O importador existente faz o resto.
 */

export const LOG_NAME = /^l(\d+)\.log$/i;

export interface BatchFile<T = unknown> {
  name: string;
  number: number;
  ref: T;
}

export interface BatchPair<T = unknown> {
  index: number; // 1-based
  a: BatchFile<T>;
  b: BatchFile<T>;
}

export type BatchIssue =
  | { kind: "empty" }
  | { kind: "single" }
  | { kind: "odd"; count: number }
  | { kind: "duplicate"; name: string }
  | { kind: "gap"; expected: string; found: string };

export interface BatchAnalysis<T = unknown> {
  files: BatchFile<T>[];
  ignored: string[];
  issues: BatchIssue[];
  pairs: BatchPair<T>[];
  valid: boolean;
}

/** Recria o nome esperado preservando a largura (zeros à esquerda) do número. */
function nameFor(n: number, width: number) {
  return `l${String(n).padStart(width, "0")}.log`;
}

export function analyzeBatch<T>(input: { name: string; ref: T }[]): BatchAnalysis<T> {
  const ignored: string[] = [];
  const files: BatchFile<T>[] = [];
  let width = 0;
  for (const f of input) {
    const m = LOG_NAME.exec(f.name);
    if (!m) {
      ignored.push(f.name);
      continue;
    }
    width = Math.max(width, m[1]!.length);
    files.push({ name: f.name, number: Number(m[1]), ref: f.ref });
  }
  files.sort((x, y) => x.number - y.number);

  const issues: BatchIssue[] = [];
  if (files.length === 0) issues.push({ kind: "empty" });
  else if (files.length === 1) issues.push({ kind: "single" });

  const seenDup = new Set<number>();
  for (let i = 1; i < files.length; i++) {
    const prev = files[i - 1]!;
    const cur = files[i]!;
    if (cur.number === prev.number) {
      if (!seenDup.has(cur.number)) issues.push({ kind: "duplicate", name: cur.name });
      seenDup.add(cur.number);
    } else if (cur.number !== prev.number + 1) {
      issues.push({ kind: "gap", expected: nameFor(prev.number + 1, width), found: cur.name });
    }
  }

  if (files.length > 1 && files.length % 2 !== 0) issues.push({ kind: "odd", count: files.length });

  const valid = issues.length === 0;
  const pairs: BatchPair<T>[] = [];
  if (valid) {
    for (let i = 0; i < files.length; i += 2) {
      pairs.push({ index: i / 2 + 1, a: files[i]!, b: files[i + 1]! });
    }
  }
  return { files, ignored, issues, pairs, valid };
}

export function issueMessage(issue: BatchIssue): string {
  switch (issue.kind) {
    case "empty":
      return "Nenhum arquivo de log selecionado.";
    case "single":
      return "Apenas um arquivo encontrado. São necessários pelo menos dois arquivos para formar um par A + B.";
    case "odd":
      return `Sequência incompleta: foram encontrados ${issue.count} arquivos, mas é necessário um número par de arquivos para formar os pares A + B.`;
    case "duplicate":
      return `Arquivo duplicado: ${issue.name}`;
    case "gap":
      return `Arquivo ausente na sequência. Esperado: ${issue.expected} — Encontrado: ${issue.found}`;
  }
}

export type PairPreStatus = "ready" | "imported";

/** Par já importado = os dois arquivos já constam como importados (mesmo hash). */
export function preStatus(hashA: string, hashB: string, imported: Set<string>): PairPreStatus {
  return imported.has(hashA) && imported.has(hashB) ? "imported" : "ready";
}

export type PairRunStatus = "imported" | "duplicate" | "error";

/** Converte o status devolvido pelo importador existente. */
export function mapImporterStatus(status: string | undefined): PairRunStatus {
  if (status === "success") return "imported";
  if (status === "duplicate") return "duplicate";
  return "error";
}

export interface PairRunResult {
  index: number;
  status: PairRunStatus;
  error?: string | undefined;
}

export function summarizeBatch(results: PairRunResult[]) {
  return {
    processed: results.length,
    imported: results.filter((r) => r.status === "imported").length,
    duplicate: results.filter((r) => r.status === "duplicate").length,
    errors: results.filter((r) => r.status === "error"),
  };
}

export const pad2 = (n: number) => String(n).padStart(2, "0");

export function logLine(r: PairRunResult): string {
  const label = r.status === "imported" ? "✓ Importado" : r.status === "duplicate" ? "✓ Já importado" : `❌ Erro${r.error ? `: ${r.error}` : ""}`;
  return `Par ${pad2(r.index)} — ${label}`;
}
