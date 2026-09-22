import { createHash } from "crypto";
import { isPersistableEvent } from "./parser";
import type { ParsedEvent } from "./types";

/**
 * Núcleo PURO do reprocessamento por arquivo.
 *
 * Não altera nenhuma regra de parsing, normalização, estatística ou snapshot:
 * apenas converte a saída do parser atual nas linhas que serão gravadas para
 * UM source_file, preservando ordem física, source_line_number e raw_line.
 */

export interface ReprocessEventRow {
  round_id: null;
  source_file_id: string;
  event_type: string;
  event_time: string;
  player_id: string | null;
  player_name_raw: string | null;
  team: string | null;
  flag_name: string | null;
  flag_index: number | null;
  raw_line: string;
  source_line_number: number | null;
  metadata: unknown;
  event_hash: string;
}

export interface ReprocessUnknownRow {
  source_file_id: string;
  source_line_number: number | null;
  event_time: string;
  raw_line: string;
  reason: string;
}

export function buildEventHash(
  sourceFileId: string,
  event: Pick<ParsedEvent, "source_line_number" | "timestamp" | "type" | "raw_line">,
): string {
  return createHash("sha256")
    .update(`${sourceFileId}|${event.source_line_number}|${event.timestamp}|${event.type}|${event.raw_line}`)
    .digest("hex");
}

/**
 * Monta as linhas derivadas de um arquivo já parseado.
 * `playerIdByName` é resolvido fora (servidor); aqui é apenas consultado.
 */
export function buildReprocessRows(
  parsed: ParsedEvent[],
  sourceFileId: string,
  playerIdByName: Map<string, string> = new Map(),
): {
  eventRows: ReprocessEventRow[];
  unknownRows: ReprocessUnknownRow[];
  technicalEventCount: number;
} {
  const eventRows: ReprocessEventRow[] = [];
  const unknownRows: ReprocessUnknownRow[] = [];
  let technicalEventCount = 0;

  for (const event of parsed) {
    if (event.type === "UNKNOWN_EVENT") {
      unknownRows.push({
        source_file_id: sourceFileId,
        source_line_number: event.source_line_number ?? null,
        event_time: event.timestamp,
        raw_line: event.raw_line,
        reason: "padrao_nao_reconhecido",
      });
      continue;
    }

    if (event.type === "Technical") technicalEventCount += 1;
    if (!isPersistableEvent(event.type)) continue;

    eventRows.push({
      round_id: null,
      source_file_id: sourceFileId,
      event_type: event.type,
      event_time: event.timestamp,
      player_id: event.player_name ? (playerIdByName.get(event.player_name) ?? null) : null,
      player_name_raw: event.player_name || null,
      team: event.team || null,
      flag_name: event.flag_name || null,
      flag_index: (event.metadata as any)?.flag_index ?? null,
      raw_line: event.raw_line,
      source_line_number: event.source_line_number ?? null,
      metadata: event.metadata || null,
      event_hash: buildEventHash(sourceFileId, event),
    });
  }

  return { eventRows, unknownRows, technicalEventCount };
}
