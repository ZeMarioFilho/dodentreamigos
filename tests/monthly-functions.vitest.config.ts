import { defineConfig } from "vitest/config";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

// Official Start compiler/provider transform, not a replacement createServerFn builder.
export default defineConfig(async () => {
  const root = process.cwd();
  const compilerModule = await import(`${root}/node_modules/@tanstack/start-plugin-core/dist/esm/start-compiler/compiler.js`);
  const configModule = await import(`${root}/node_modules/@tanstack/start-plugin-core/dist/esm/start-compiler/config.js`);
  const compiler = new compilerModule.StartCompiler({
    mode: "build", env: "server", envName: "ssr", root, framework: "react", providerEnvName: "ssr",
    lookupConfigurations: configModule.getLookupConfigurationsForEnv("server", "react"),
    lookupKinds: compilerModule.getLookupKindsForEnv("server"),
    resolveId: async (id: string) => id, loadModule: async () => {}, getKnownServerFns: () => ({}),
  });
  return {
    resolve: { alias: { "@": resolve(root, "src"), "#tanstack-router-entry": resolve(root, "tests/monthly-empty-entry.ts"), "#tanstack-start-entry": resolve(root, "tests/monthly-empty-entry.ts"), "#tanstack-start-plugin-adapters": resolve(root, "tests/monthly-empty-entry.ts"), "#tanstack-start-server-fn-resolver": resolve(root, "tests/monthly-empty-entry.ts") }, conditions: ["react-server", "node"] },
    plugins: [{ name: "monthly-official-start-provider", enforce: "pre" as const,
      async transform(_code: string, id: string) {
        if (!id.endsWith("/monthly.functions.ts") && !id.endsWith("/auth.functions.ts")) return;
        const result = await compiler.compile({ code: await readFile(id, "utf8"), id: `${id}?tss-serverfn-split` });
        if (id.endsWith("/auth.functions.ts")) return result?.code + "\nexport { assertAdmin };";
        return result?.code;
      },
    }],
    test: { environment: "node", include: ["src/lib/admin/monthly.functions.test.ts"], server: { deps: { inline: [/@tanstack\//] } } },
  };
});
