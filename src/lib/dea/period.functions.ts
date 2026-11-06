/** Server Functions públicas, somente leitura, sempre com a chave publishable. */
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

export const periodKindSchema = z.enum(["month", "year"]);
export const periodKeySchema = z.string().regex(/^\d{4}(-(0[1-9]|1[0-2]))?$/);
export const periodDataInput = z.object({ kind: periodKindSchema, key: periodKeySchema }).strict()
  .refine((value) => (value.kind === "month" ? value.key.length === 7 : value.key.length === 4), { message: "Chave incompatível com o tipo de período." });
export const periodRefsInput = z.object({ kind: periodKindSchema }).strict();
export const monthlyMapDetailInput = z.object({ month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/), mapId: z.string().uuid() }).strict();

/** Configuração exclusivamente server-side; nenhuma chave ou URL administrativa chega ao navegador. */
export function resolvePublicReadConfig(env: Record<string, string | undefined>) {
  const url = env["SUPABASE_URL"];
  const key = env["SUPABASE_PUBLISHABLE_KEY"];
  if (!url || !key) throw new Error("Configuração pública do Supabase indisponível.");
  return { url, key };
}

async function publicReadClient() {
  const { createClient } = await import("@supabase/supabase-js");
  const { url, key } = resolvePublicReadConfig(process.env);
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, storage: undefined },
    global: {
      fetch: (input, init) => {
        const headers = new Headers(init?.headers);
        if (key.startsWith("sb_") && headers.get("Authorization") === `Bearer ${key}`) headers.delete("Authorization");
        headers.set("apikey", key);
        return fetch(input, { ...init, headers });
      },
    },
  });
}

export const getPublicPeriodData = createServerFn({ method: "GET" })
  .inputValidator((input) => periodDataInput.parse(input))
  .handler(async ({ data }) => {
    const client = await publicReadClient();
    const { fetchPeriodData } = await import("./period.queries");
    const { resolveMonthlyDeploymentMode } = await import("./monthly.deployment.server");
    return fetchPeriodData(data.kind, data.key, client, resolveMonthlyDeploymentMode(process.env));
  });

export const getPublicPeriodRefs = createServerFn({ method: "GET" })
  .inputValidator((input) => periodRefsInput.parse(input))
  .handler(async ({ data }) => {
    const client = await publicReadClient();
    const { fetchPeriodRefs } = await import("./period.queries");
    return fetchPeriodRefs(data.kind, client);
  });

/** Resolve mês/versão/mapa no servidor. O navegador nunca escolhe snapshot, ator ou tabela. */
export const getPublicMonthlyMapDetail = createServerFn({ method: "GET" })
  .inputValidator((input) => monthlyMapDetailInput.parse(input))
  .handler(async ({ data }) => {
    const client = await publicReadClient();
    const { readMonthlyMapDetail } = await import("./monthly.queries");
    const { resolveMonthlyDeploymentMode } = await import("./monthly.deployment.server");
    const result = await readMonthlyMapDetail(client, data.month, data.mapId, resolveMonthlyDeploymentMode(process.env));
    return {
      source: result.source.type === "official" ? { type: "official" as const, version: result.source.version } : result.source,
      rows: result.rows,
    };
  });
