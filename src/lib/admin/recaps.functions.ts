import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { assertAdmin } from "@/lib/admin/auth.functions";
import { STATS_VERSION } from "@/lib/dea/snapshots";
import { MELEE_WEAPONS } from "@/lib/dea/day.queries";
import {
  RECAP_SYSTEM_PROMPT,
  RECAP_VERSION,
  buildRecapFacts,
  buildRecapPrompt,
  resolveWeaponName,
  type RecapDomination,
  type RecapFacts,
  type RecapHumiliation,
} from "@/lib/dea/recap";

/**
 * DEA Admin — Resenha da Noite.
 *
 * Camada complementar: lê os dados já consolidados (snapshots oficiais) e os
 * eventos oficiais de dominação/humilhação, gera o texto no servidor e grava
 * na tabela isolada `game_session_recaps`. Nenhuma regra estatística, parser,
 * importador, rebuild, snapshot ou fechamento existente é alterado.
 */

type AdminClient = any;

function chunk<T>(v: T[], size = 100): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < v.length; i += size) out.push(v.slice(i, i + size));
  return out;
}

/** Coleta os fatos oficiais da noite (somente leitura). */
export async function collectRecapFacts(
  supabaseAdmin: AdminClient,
  gameSessionId: string,
): Promise<RecapFacts> {
  const { data: session } = await supabaseAdmin
    .from("game_sessions")
    .select("id, game_date")
    .eq("id", gameSessionId)
    .maybeSingle();
  if (!session) throw new Error("Sessão inexistente.");

  const [{ data: playerRows }, { data: teamRows }, { data: mapSessions }] = await Promise.all([
    supabaseAdmin
      .from("game_session_player_stats")
      .select("*, players(nickname, display_name)")
      .eq("game_session_id", gameSessionId)
      .eq("team", "total"),
    supabaseAdmin.from("game_session_team_stats").select("*").eq("game_session_id", gameSessionId),
    supabaseAdmin
      .from("map_sessions")
      .select("id, sequence_number, maps(code, name)")
      .eq("game_session_id", gameSessionId)
      .order("sequence_number", { ascending: true }),
  ]);

  const players = (playerRows ?? []).map((p: any) => ({
    nickname: p.players?.nickname ?? p.players?.display_name ?? "Desconhecido",
    ranking_position: p.ranking_position ?? null,
    ranking_points: p.ranking_points ?? null,
    score: p.score ?? 0,
    victory: p.victory ?? 0,
    victory_bonus: p.victory_bonus ?? 0,
    captures: p.captures ?? 0,
    capblocks: p.capblocks ?? 0,
    conquests: p.conquests ?? 0,
    kills: p.kills ?? 0,
    deaths: p.deaths ?? 0,
    team_kills: p.team_kills ?? 0,
    kd: Number(p.kd ?? 0),
    rounds_played: p.rounds_played ?? 0,
    maps_played: p.maps_played ?? 0,
  }));

  const nickByPlayerId = new Map<string, string>(
    (playerRows ?? []).map((p: any) => [
      p.player_id,
      p.players?.nickname ?? p.players?.display_name ?? "Desconhecido",
    ]),
  );

  const mapNameBySessionId = new Map<string, string>();
  for (const m of mapSessions ?? [])
    mapNameBySessionId.set(m.id, (m as any).maps?.name ?? (m as any).maps?.code ?? "Mapa");

  const mapSessionIds = (mapSessions ?? []).map((m: any) => m.id);
  const rounds: any[] = [];
  for (const part of chunk(mapSessionIds)) {
    const { data } = await supabaseAdmin
      .from("rounds")
      .select("id, map_session_id, winner_team")
      .in("map_session_id", part);
    rounds.push(...(data ?? []));
  }

  const maps = (mapSessions ?? []).map((m: any) => {
    const own = rounds.filter((r) => r.map_session_id === m.id);
    return {
      name: mapNameBySessionId.get(m.id) ?? "Mapa",
      sequence: m.sequence_number,
      rounds: own.length,
      allies_wins: own.filter((r) => r.winner_team === "allies").length,
      axis_wins: own.filter((r) => r.winner_team === "axis").length,
      draws: own.filter((r) => r.winner_team === "draw").length,
    };
  });

  const roundMapSession = new Map<string, string>(rounds.map((r) => [r.id, r.map_session_id]));
  const roundIds = rounds.map((r) => r.id);

  // Eventos oficiais: dominações registradas pelo parser e humilhações corpo a corpo.
  const dominationRows: any[] = [];
  const meleeRows: any[] = [];
  for (const part of chunk(roundIds)) {
    const [{ data: doms }, { data: melee }] = await Promise.all([
      supabaseAdmin
        .from("round_events")
        .select("round_id, player_id, target_player_id")
        .eq("event_type", "Domination")
        .in("round_id", part),
      supabaseAdmin
        .from("round_events")
        .select("round_id, player_id, target_player_id, metadata")
        .eq("event_type", "Kill")
        .in("round_id", part)
        .in("metadata->>weapon", MELEE_WEAPONS as unknown as string[]),
    ]);
    dominationRows.push(...(doms ?? []));
    meleeRows.push(...(melee ?? []));
  }

  const domMap = new Map<string, RecapDomination>();
  for (const row of dominationRows) {
    const attacker = row.player_id ? nickByPlayerId.get(row.player_id) : undefined;
    const victim = row.target_player_id ? nickByPlayerId.get(row.target_player_id) : undefined;
    if (!attacker || !victim || attacker === victim) continue;
    const key = `${attacker}>${victim}`;
    const mapName = mapNameBySessionId.get(roundMapSession.get(row.round_id) ?? "") ?? null;
    const current = domMap.get(key) ?? { attacker, victim, count: 0, maps: [] };
    current.count += 1;
    if (mapName && !current.maps.includes(mapName)) current.maps.push(mapName);
    domMap.set(key, current);
  }

  const { data: weaponRows } = await supabaseAdmin
    .from("weapons")
    .select("dod_name, dea_name, is_active");
  const weapons = (weaponRows ?? []) as any[];

  const humiliations: RecapHumiliation[] = [];
  for (const row of meleeRows) {
    const attacker = row.player_id ? nickByPlayerId.get(row.player_id) : undefined;
    const victim = row.target_player_id ? nickByPlayerId.get(row.target_player_id) : undefined;
    if (!attacker || !victim || attacker === victim) continue;
    humiliations.push({
      attacker,
      victim,
      weapon: row.metadata?.weapon
        ? resolveWeaponName(String(row.metadata.weapon), weapons)
        : "corpo a corpo",
      map: mapNameBySessionId.get(roundMapSession.get(row.round_id) ?? "") ?? null,
    });
  }

  return buildRecapFacts({
    game_date: session.game_date,
    players,
    teams: (teamRows ?? []).map((t: any) => ({
      team: t.team,
      rounds: t.rounds,
      rounds_won: t.rounds_won,
      rounds_lost: t.rounds_lost,
      rounds_draw: t.rounds_draw,
    })),
    maps,
    humiliations,
    dominations: Array.from(domMap.values()).sort((a, b) => b.count - a.count),
  });
}

/** Chama o gerador de texto (Lovable AI) no servidor. */
async function generateRecapText(facts: RecapFacts): Promise<string> {
  const apiKey = process.env["LOVABLE_API_KEY"];
  if (!apiKey) throw new Error("O gerador de texto não está configurado (LOVABLE_API_KEY).");

  const res = await fetch("https://ai.gateway.lovable.dev/v1/responses", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Lovable-API-Key": apiKey,
      "X-Lovable-AIG-SDK": "fetch",
    },
    body: JSON.stringify({
      model: "openai/gpt-6-astra",
      instructions: RECAP_SYSTEM_PROMPT,
      input: buildRecapPrompt(facts),
      stream: true,
      reasoning: { effort: "low", summary: "auto" },
      include: ["reasoning.encrypted_content"],
    }),
  });

  if (!res.ok || !res.body) {
    const detail = await res.text().catch(() => "");
    if (res.status === 402)
      throw new Error("Créditos de IA insuficientes para gerar a resenha.");
    if (res.status === 429)
      throw new Error("Muitas solicitações ao gerador de texto. Tente novamente em instantes.");
    throw new Error(`Falha ao gerar a resenha (${res.status}). ${detail.slice(0, 300)}`);
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let text = "";
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const parts = buffer.split("\n\n");
    buffer = parts.pop() ?? "";
    for (const part of parts) {
      for (const line of part.split("\n")) {
        if (!line.startsWith("data:")) continue;
        const payload = line.slice(5).trim();
        if (!payload || payload === "[DONE]") continue;
        try {
          const evt = JSON.parse(payload);
          if (evt.type === "response.output_text.delta" && typeof evt.delta === "string")
            text += evt.delta;
          else if (evt.type === "response.completed" && !text)
            text = evt.response?.output_text ?? "";
        } catch {
          /* fragmento SSE não-JSON: ignorado */
        }
      }
    }
  }

  const content = text.trim();
  if (!content) throw new Error("O gerador não retornou texto. Tente gerar novamente.");
  return content;
}

/** Lê a resenha atual de uma noite (admin). */
export const getSessionRecap = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ gameSessionId: z.string().uuid() }).parse(data))
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: recap } = await supabaseAdmin
      .from("game_session_recaps")
      .select("*")
      .eq("game_session_id", data.gameSessionId)
      .maybeSingle();
    return {
      recap: recap ?? null,
      current_stats_version: STATS_VERSION,
      /** A resenha só é válida para o fechamento se foi gerada na versão atual. */
      valid: Boolean(recap && recap.stats_version === STATS_VERSION),
    };
  });

/** Gera (ou regenera) a resenha oficial da noite. Um único registro por sessão. */
export const generateSessionRecap = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ gameSessionId: z.string().uuid() }).parse(data))
  .handler(async ({ data, context }) => {
    const adminId = await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const facts = await collectRecapFacts(supabaseAdmin, data.gameSessionId);
    const { assertNightMutable } = await import("@/lib/dea/integrity.server");
    await assertNightMutable(supabaseAdmin, data.gameSessionId);
    if (facts.ranking.length === 0)
      throw new Error("A noite ainda não possui estatísticas consolidadas.");

    const content = await generateRecapText(facts);

    const { data: existing } = await supabaseAdmin
      .from("game_session_recaps")
      .select("id, recap_version")
      .eq("game_session_id", data.gameSessionId)
      .maybeSingle();

    const payload = {
      game_session_id: data.gameSessionId,
      content,
      generated_at: new Date().toISOString(),
      generated_by: adminId,
      stats_version: STATS_VERSION,
      recap_version: existing ? (existing.recap_version ?? RECAP_VERSION) + 1 : RECAP_VERSION,
    };

    const { data: row, error } = await supabaseAdmin
      .from("game_session_recaps")
      .upsert(payload, { onConflict: "game_session_id" })
      .select()
      .maybeSingle();
    if (error) throw new Error(`Falha ao salvar a resenha: ${error.message}`);

    return row;
  });
