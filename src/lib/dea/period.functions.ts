/**
 * DEA — Etapa 2.1: Server Functions PÚBLICAS e somente leitura para períodos.
 *
 * O montador oficial (fetchPeriodData/fetchDynamicPeriodData) passa a executar
 * exclusivamente no servidor, em um único runtime. O navegador consome o
 * resultado sem recalcular a classificação.
 *
 * Segurança:
 * - Usa APENAS o cliente público (chave publishable, contexto anon): o RLS
 *   das tabelas de snapshots se aplica integralmente. supabaseAdmin é proibido
 *   neste módulo.
 * - Parâmetros validados com Zod estrito: nenhum nome de tabela, coluna ou
 *   consulta arbitrária vem do navegador.
 * - Nenhum fingerprint, aprovação ou dado administrativo é exposto aqui.
 */
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

export const periodKindSchema = z.enum(["month", "year"]);
export const periodKeySchema = z.string().regex(/^\d{4}(-(0[1-9]|1[0-2]))?$/);

export const periodDataInput = z
  .object({ kind: periodKindSchema, key: periodKeySchema })
  .strict()
  .refine((v) => (v.kind === "month" ? v.key.length === 7 : v.key.length === 4), {
    message: "Chave incompatível com o tipo de período.",
  });
export const periodRefsInput = z.object({ kind: periodKindSchema }).strict();

/** Configuração do cliente público server-side (testável). Nunca usa a chave de serviço. */
export function resolvePublicReadConfig(env: Record<string, string | undefined>) {
  const url = env["SUPABASE_URL"];
  const key = env["SUPABASE_PUBLISHABLE_KEY"];
  if (!url || !key) throw new Error("Configuração pública do Supabase indisponível.");
  return { url, key };
}

export const getPublicPeriodData = createServerFn({ method: "GET" })
  .inputValidator((input) => periodDataInput.parse(input))
  .handler(async ({ data }) => {
    const { createClient } = await import("@supabase/supabase-js");
    const { url, key } = resolvePublicReadConfig(process.env);
    const client = createClient(url, key, {
      auth: { persistSession: false },
      global: {
        fetch: (input, init) => {
          const h = new Headers(init?.headers);
          if (key.startsWith("sb_") && h.get("Authorization") === `Bearer ${key}`) h.delete("Authorization");
          h.set("apikey", key);
          return fetch(input, { ...init, headers: h });
        },
      },
    });
    const { fetchPeriodData } = await import("./period.queries");
    const { resolveMonthlyDeploymentMode } = await import("./monthly.deployment.server");
    // Modo de implantação explícito e server-only: erros de leitura nunca
    // determinam o regime; o padrão fail-closed é v6-required.
    return fetchPeriodData(data.kind, data.key, client, resolveMonthlyDeploymentMode(process.env));
  });

export const getPublicPeriodRefs = createServerFn({ method: "GET" })
  .inputValidator((input) => periodRefsInput.parse(input))
  .handler(async ({ data }) => {
    const { createClient } = await import("@supabase/supabase-js");
    const { url, key } = resolvePublicReadConfig(process.env);
    const client = createClient(url, key, {
      auth: { persistSession: false },
      global: {
        fetch: (input, init) => {
          const h = new Headers(init?.headers);
          if (key.startsWith("sb_") && h.get("Authorization") === `Bearer ${key}`) h.delete("Authorization");
          h.set("apikey", key);
          return fetch(input, { ...init, headers: h });
        },
      },
    });
    const { fetchPeriodRefs } = await import("./period.queries");
    return fetchPeriodRefs(data.kind, client);
  });
