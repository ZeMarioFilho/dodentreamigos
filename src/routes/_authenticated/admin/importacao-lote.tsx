import { createFileRoute } from "@tanstack/react-router";
import { useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { FolderOpen, Files, AlertTriangle, CheckCircle2, XCircle, Loader2 } from "lucide-react";
import { importLogPair, checkImportedHashes } from "@/lib/dea/importer.functions";
import {
  analyzeBatch,
  issueMessage,
  preStatus,
  mapImporterStatus,
  summarizeBatch,
  logLine,
  pad2,
  type BatchAnalysis,
  type PairPreStatus,
  type PairRunResult,
} from "@/lib/dea/batch";
import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import { AdminCard, AdminMetric } from "@/components/admin/AdminCard";
import { Button } from "@/components/ui/button";
import { NightDateField } from "@/components/admin/NightDateField";

export const Route = createFileRoute("/_authenticated/admin/importacao-lote")({
  head: () => ({ meta: [
    { title: "Importação em lote — DEA Admin" }, { name: "description", content: "Importação administrativa em lote dos arquivos das partidas do DEA." },
    { property: "og:title", content: "Importação em lote — DEA Admin" }, { property: "og:description", content: "Importação administrativa em lote dos arquivos das partidas do DEA." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }),
  component: BatchImportPage,
});

async function sha256(file: File) {
  const buf = await crypto.subtle.digest("SHA-256", await file.arrayBuffer());
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

type Ref = { file: File; hash: string };

function BatchImportPage() {
  const importFn = useServerFn(importLogPair);
  const checkFn = useServerFn(checkImportedHashes);
  const folderRef = useRef<HTMLInputElement>(null);
  const filesRef = useRef<HTMLInputElement>(null);

  const [analysis, setAnalysis] = useState<BatchAnalysis<Ref> | null>(null);
  const [pre, setPre] = useState<Record<number, PairPreStatus>>({});
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [running, setRunning] = useState(false);
  const [current, setCurrent] = useState<number | null>(null);
  const [results, setResults] = useState<PairRunResult[]>([]);
  const [done, setDone] = useState(false);
  const [gameDate, setGameDate] = useState("");

  async function handleSelection(list: FileList | null) {
    setResults([]);
    setDone(false);
    setPre({});
    setLoadError(null);
    const all = Array.from(list ?? []);
    setLoading(true);
    try {
      // Hash só dos arquivos no padrão; os demais nunca são lidos.
      const entries = await Promise.all(
        all.map(async (file) => ({
          name: file.name,
          ref: { file, hash: /^l\d+\.log$/i.test(file.name) ? await sha256(file) : "" },
        })),
      );
      const a = analyzeBatch(entries);
      setAnalysis(a);
      if (a.valid) {
        const hashes = a.files.map((f) => f.ref.hash);
        const { imported } = await checkFn({ data: { hashes } });
        const set = new Set(imported);
        const map: Record<number, PairPreStatus> = {};
        for (const p of a.pairs) map[p.index] = preStatus(p.a.ref.hash, p.b.ref.hash, set);
        setPre(map);
      }
    } catch (err: any) {
      setLoadError(err?.message || "Não foi possível analisar os arquivos.");
    } finally {
      setLoading(false);
      if (folderRef.current) folderRef.current.value = "";
      if (filesRef.current) filesRef.current.value = "";
    }
  }

  const pairs = analysis?.valid ? analysis.pairs : [];
  const newPairs = pairs.filter((p) => pre[p.index] === "ready");
  const canImport = !!analysis?.valid && !loading && !running && newPairs.length > 0 && Object.keys(pre).length === pairs.length;

  async function handleImport() {
    if (!canImport) return;
    setRunning(true);
    setDone(false);
    const acc: PairRunResult[] = [];
    setResults([]);
    for (const p of pairs) {
      setCurrent(p.index);
      let r: PairRunResult;
      if (pre[p.index] === "imported") {
        r = { index: p.index, status: "duplicate" };
      } else {
        try {
          const read = async (f: File, hash: string) => ({ filename: f.name, content: await f.text(), fileHash: hash, fileSize: f.size });
          const [fa, fb] = await Promise.all([read(p.a.ref.file, p.a.ref.hash), read(p.b.ref.file, p.b.ref.hash)]);
          const res: any = await importFn({ data: { fileA: fa, fileB: fb, gameDate: gameDate || undefined } });
          const status = mapImporterStatus(res?.status);
          const errMsg = status === "error" ? res?.error || res?.rebuildError || res?.fileA?.error || res?.fileB?.error || "Falha parcial no par." : undefined;
          r = { index: p.index, status, error: errMsg };
        } catch (err: any) {
          r = { index: p.index, status: "error", error: err?.message || "Erro desconhecido." };
        }
      }
      acc.push(r);
      setResults([...acc]);
    }
    setCurrent(null);
    setRunning(false);
    setDone(true);
  }

  const summary = summarizeBatch(results);
  const resultOf = (i: number) => results.find((r) => r.index === i);
  const progress = pairs.length ? Math.round((results.length / pairs.length) * 100) : 0;
  const currentPair = pairs.find((p) => p.index === current);

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Importação em Lote"
        description="A importação em lote permite selecionar vários arquivos de logs de uma só vez. O DEA organiza os arquivos pela numeração, identifica automaticamente os pares A+B e os processa em sequência. Antes da importação, a sequência é validada para evitar arquivos ausentes ou pares incompletos."
        complement="Selecione os arquivos de uma sequência de logs. O DEA identifica automaticamente os pares A+B e importa a sequência em ordem."
      />

      <AdminCard title="Seleção dos arquivos">
        <div className="flex flex-wrap gap-3">
          <input
            ref={folderRef}
            type="file"
            multiple
            className="hidden"
            {...({ webkitdirectory: "", directory: "" } as any)}
            onChange={(e) => handleSelection(e.target.files)}
          />
          <input ref={filesRef} type="file" multiple accept=".log" className="hidden" onChange={(e) => handleSelection(e.target.files)} />
          <Button type="button" variant="secondary" disabled={running || loading} onClick={() => folderRef.current?.click()}>
            <FolderOpen className="size-4" /> Selecionar pasta
          </Button>
          <Button type="button" variant="secondary" disabled={running || loading} onClick={() => filesRef.current?.click()}>
            <Files className="size-4" /> Selecionar arquivos
          </Button>
          {loading && (
            <span className="flex items-center gap-2 text-xs text-slate-400">
              <Loader2 className="size-4 animate-spin" /> Analisando arquivos…
            </span>
          )}
        </div>
        {loadError && <p className="mt-3 text-sm text-red-400">{loadError}</p>}
        <div className="mt-4 max-w-sm">
          <NightDateField value={gameDate} onChange={setGameDate} disabled={running} />
        </div>
      </AdminCard>

      {analysis && (
        <AdminCard title="Pares identificados">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <AdminMetric label="Arquivos encontrados" value={analysis.files.length} />
            <AdminMetric label="Pares identificados" value={pairs.length} />
            <AdminMetric label="Pares novos" value={newPairs.length} />
          </div>

          {analysis.ignored.length > 0 && (
            <p className="mt-4 text-xs text-slate-400">
              {analysis.ignored.length} {analysis.ignored.length === 1 ? "arquivo foi ignorado" : "arquivos foram ignorados"} por não seguirem o padrão esperado (l&lt;número&gt;.log).
            </p>
          )}

          {analysis.issues.length > 0 && (
            <ul className="mt-4 space-y-2">
              {analysis.issues.map((iss, i) => (
                <li key={i} className="flex items-start gap-2 rounded-md border border-amber-700/50 bg-amber-950/30 p-3 text-sm text-amber-200">
                  <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                  <span className="break-words">{issueMessage(iss)}</span>
                </li>
              ))}
              <li className="text-xs text-slate-400">A importação só é liberada quando a sequência estiver completa.</li>
            </ul>
          )}

          {pairs.length > 0 && (
            <div className="mt-4 space-y-2">
              <div className="hidden grid-cols-[3rem_1fr_1fr_10rem] gap-3 px-3 text-[11px] uppercase tracking-wider text-slate-400 sm:grid">
                <span>#</span><span>Arquivo A</span><span>Arquivo B</span><span>Situação</span>
              </div>
              {pairs.map((p) => {
                const r = resultOf(p.index);
                const isCur = current === p.index;
                return (
                  <div
                    key={p.index}
                    className={`grid grid-cols-2 gap-x-3 gap-y-1 rounded-md border p-3 font-mono text-xs sm:grid-cols-[3rem_1fr_1fr_10rem] sm:items-center ${isCur ? "border-sky-600 bg-sky-950/30" : "border-slate-800 bg-slate-900"}`}
                  >
                    <span className="font-bold text-slate-200">Par {pad2(p.index)}</span>
                    <span className="min-w-0 truncate sm:order-none"><span className="text-slate-500 sm:hidden">A: </span>{p.a.name}</span>
                    <span className="col-start-2 min-w-0 truncate sm:col-start-auto"><span className="text-slate-500 sm:hidden">B: </span>{p.b.name}</span>
                    <span className="col-span-2 sm:col-span-1">
                      <PairStatus pre={pre[p.index]} result={r} active={isCur} />
                    </span>
                  </div>
                );
              })}
            </div>
          )}

          {analysis.valid && (
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <Button type="button" disabled={!canImport} onClick={handleImport}>
                {running ? <Loader2 className="size-4 animate-spin" /> : null}
                {newPairs.length === 0 && Object.keys(pre).length === pairs.length
                  ? "Todos os pares já foram importados"
                  : `Importar ${newPairs.length} ${newPairs.length === 1 ? "par novo" : "pares novos"}`}
              </Button>
            </div>
          )}
        </AdminCard>
      )}

      {(running || results.length > 0) && (
        <AdminCard title={done ? "Importação concluída" : "Importando logs"}>
          {!done && (
            <div className="space-y-2">
              <p className="text-sm font-bold">Par {current ?? results.length} de {pairs.length}</p>
              <div className="h-2 overflow-hidden rounded bg-slate-800">
                <div className="h-full bg-sky-500 transition-all" style={{ width: `${progress}%` }} />
              </div>
              {currentPair && (
                <p className="break-words font-mono text-xs text-slate-300">
                  Atual: {currentPair.a.name} + {currentPair.b.name} — Importando…
                </p>
              )}
            </div>
          )}

          {done && (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <AdminMetric label="Pares processados" value={summary.processed} />
              <AdminMetric label="Importados" value={summary.imported} />
              <AdminMetric label="Já existentes" value={summary.duplicate} />
              <AdminMetric label="Erros" value={summary.errors.length} />
            </div>
          )}

          <ul className="mt-4 space-y-1 font-mono text-xs">
            {results.map((r) => (
              <li key={r.index} className={`break-words ${r.status === "error" ? "text-red-400" : "text-slate-300"}`}>
                {logLine(r)}
              </li>
            ))}
          </ul>
        </AdminCard>
      )}
    </div>
  );
}

function PairStatus({ pre, result, active }: { pre: PairPreStatus | undefined; result: PairRunResult | undefined; active: boolean }) {
  if (result?.status === "imported") return <span className="inline-flex items-center gap-1 text-emerald-400"><CheckCircle2 className="size-3.5" /> Importado</span>;
  if (result?.status === "duplicate") return <span className="inline-flex items-center gap-1 text-slate-300"><CheckCircle2 className="size-3.5" /> Já importado</span>;
  if (result?.status === "error") return <span className="inline-flex items-center gap-1 text-red-400" title={result.error}><XCircle className="size-3.5" /> Erro</span>;
  if (active) return <span className="inline-flex items-center gap-1 text-sky-300"><Loader2 className="size-3.5 animate-spin" /> Importando…</span>;
  if (pre === "imported") return <span className="inline-flex items-center gap-1 text-slate-300"><CheckCircle2 className="size-3.5" /> Já importado</span>;
  if (pre === "ready") return <span className="text-emerald-300">Pronto</span>;
  return <span className="text-slate-500">Verificando…</span>;
}
