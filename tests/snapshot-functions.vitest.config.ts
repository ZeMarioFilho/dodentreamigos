import { defineConfig } from "vitest/config";
import { resolve } from "node:path";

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
  const empty = resolve(root, "tests/snapshot-empty-entry.ts");
  return {
    resolve: { alias: { "@": resolve(root, "src"), "#tanstack-router-entry": empty, "#tanstack-start-entry": empty, "#tanstack-start-plugin-adapters": empty, "#tanstack-start-server-fn-resolver": empty }, conditions: ["react-server", "node"] },
    plugins: [{ name: "snapshots-official-start-provider", enforce: "pre" as const, async transform(code: string, id: string) {
      if (!id.endsWith("/snapshots.functions.ts") && !id.endsWith("/auth.functions.ts")) return;
      return (await compiler.compile({ code, id: id.endsWith("/snapshots.functions.ts") ? `${id}?tss-serverfn-split` : id }))?.code;
    } }],
    test: { environment: "node", include: ["src/lib/dea/snapshots.functions.provider.ts"], server: { deps: { inline: [/@tanstack\//] } } },
  };
});