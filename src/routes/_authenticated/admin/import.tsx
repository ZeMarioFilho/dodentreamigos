import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { importLogPair } from "@/lib/dea/importer.functions";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export const Route = createFileRoute("/_authenticated/admin/import")({
  component: AdminImportPage,
});

function AdminImportPage() {
  const [fileA, setFileA] = useState<File | null>(null);
  const [fileB, setFileB] = useState<File | null>(null);
  const [isImporting, setIsImporting] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  const importFn = useServerFn(importLogPair);

  const calculateHash = async (file: File) => {
    const arrayBuffer = await file.arrayBuffer();
    const hashBuffer = await crypto.subtle.digest("SHA-256", arrayBuffer);
    return Array.from(new Uint8Array(hashBuffer))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  };

  const readFile = async (file: File) => ({
    filename: file.name,
    content: await file.text(),
    fileHash: await calculateHash(file),
    fileSize: file.size,
  });

  async function handleImport() {
    if (!fileA || !fileB) return;
    setIsImporting(true);
    setResult(null);
    setError(null);
    try {
      const [a, b] = await Promise.all([readFile(fileA), readFile(fileB)]);
      const res: any = await importFn({ data: { fileA: a, fileB: b } });
      setResult(res);
    } catch (err: any) {
      setError(err?.message || "Erro desconhecido na importação.");
    } finally {
      setIsImporting(false);
    }
  }

  const slot = (
    label: string,
    hint: string,
    file: File | null,
    setFile: (f: File | null) => void,
  ) => (
    <div className="space-y-2 rounded-lg border border-slate-800 p-4">
      <div className="flex items-center justify-between">
        <label className="text-sm font-bold">{label}</label>
        <span className="text-[11px] text-slate-400">{hint}</span>
      </div>
      <Input
        type="file"
        accept=".log"
        disabled={isImporting}
        onChange={(e) => setFile(e.target.files?.[0] ?? null)}
      />
      {file ? (
        <div className="flex justify-between rounded bg-slate-900 p-2 font-mono text-xs">
          <span>{file.name}</span>
          <span className="text-slate-400">{(file.size / 1024).toFixed(1)} KB</span>
        </div>
      ) : (
        <p className="text-xs text-slate-400">Nenhum arquivo selecionado.</p>
      )}
    </div>
  );

  return (
    <AdminLayout>
      <div className="max-w-2xl space-y-6">
        <div>
          <h1 className="text-xl font-bold">Importação de Logs (Par A + B)</h1>
          <p className="mt-1 text-xs text-slate-400">
            Arquivo A = mapa/sessão (file_number 1). Arquivo B = eventos (file_number 2).
          </p>
        </div>

        {slot("Arquivo A", "mapa / sessão", fileA, setFileA)}
        {slot("Arquivo B", "eventos", fileB, setFileB)}

        <Button onClick={handleImport} disabled={!fileA || !fileB || isImporting} className="w-full">
          {isImporting ? "Processando par..." : "Importar Par (A + B)"}
        </Button>

        {error && (
          <div className="rounded border border-red-800 bg-red-950/50 p-3 text-sm text-red-300">
            {error}
          </div>
        )}

        {result && (
          <div className="space-y-2 rounded border border-slate-800 bg-slate-900 p-4 text-sm">
            <p>
              <span className="text-slate-400">Status do par: </span>
              <strong>{result.status}</strong>
            </p>
            {result.mapCode && (
              <p>
                <span className="text-slate-400">Mapa: </span>
                {result.mapCode} ({result.sessionDate})
              </p>
            )}
            {result.error && <p className="text-red-400">{result.error}</p>}
            {result.fileA && (
              <p className="font-mono text-xs">
                A: {result.fileA.fileName} — {result.fileA.status} — eventos:{" "}
                {result.fileA.eventCount ?? 0} — não reconhecidos:{" "}
                {result.fileA.unknownEventCount ?? 0}
              </p>
            )}
            {result.fileB && (
              <p className="font-mono text-xs">
                B: {result.fileB.fileName} — {result.fileB.status} — eventos:{" "}
                {result.fileB.eventCount ?? 0} — não reconhecidos:{" "}
                {result.fileB.unknownEventCount ?? 0}
              </p>
            )}
            <div className="space-y-1 pt-2 text-[11px] font-mono text-slate-400">
              {(result.steps ?? []).map((s: any, i: number) => (
                <div key={i}>
                  {s.step}: {s.status}
                  {s.detail ? ` — ${s.detail}` : ""}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </AdminLayout>
  );
}
