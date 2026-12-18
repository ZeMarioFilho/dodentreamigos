import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { importLogPair } from "@/lib/dea/importer.functions";
import { listRecentEvents, listUnrecognizedEvents } from "@/lib/admin/events.functions";
import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import { AdminCard, AdminMetric } from "@/components/admin/AdminCard";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { AdminTable, Td, Th, Tr, formatDateTimeBR } from "@/components/admin/AdminTable";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NightDateField } from "@/components/admin/NightDateField";

export const Route = createFileRoute("/_authenticated/admin/import")({
  head: () => ({ meta: [
    { title: "Importação de partidas — DEA Admin" }, { name: "description", content: "Importação administrativa dos arquivos das partidas do DEA." },
    { property: "og:title", content: "Importação de partidas — DEA Admin" }, { property: "og:description", content: "Importação administrativa dos arquivos das partidas do DEA." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }),
  component: AdminImportPage,
});

const LIMITS = [50, 100, 200] as const;

/**
 * Apresentação dos jogadores de um evento. Capture é um evento físico único
 * com vários participantes (capture_players) — mostramos todos, sem eleger um.
 */
function renderPlayers(e: {
  player: string | null;
  capture_players?: string[];
}) {
  const many = e.capture_players ?? [];
  if (many.length === 1) return many[0];
  if (many.length > 1) {
    return (
      <span title={many.join(", ")} className="cursor-help underline decoration-dotted">
        {many.length} jogadores
      </span>
    );
  }
  return e.player ?? "—";
}

function AdminImportPage() {
  const [fileA, setFileA] = useState<File | null>(null);
  const [fileB, setFileB] = useState<File | null>(null);
  const [gameDate, setGameDate] = useState("");
  const [isImporting, setIsImporting] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  const [limit, setLimit] = useState<(typeof LIMITS)[number]>(100);
  const [showUnknown, setShowUnknown] = useState(false);

  const importFn = useServerFn(importLogPair);
  const recentFn = useServerFn(listRecentEvents);
  const unknownFn = useServerFn(listUnrecognizedEvents);

  const recent = useQuery({
    queryKey: ["admin-recent-events", limit],
    queryFn: () => recentFn({ data: { limit } }),
    retry: false,
  });

  const unknown = useQuery({
    queryKey: ["admin-unknown-events"],
    queryFn: () => unknownFn({ data: { limit: 200 } }),
    retry: false,
  });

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
      const res: any = await importFn({ data: { fileA: a, fileB: b, gameDate: gameDate || undefined } });
      setResult(res);
      recent.refetch();
      unknown.refetch();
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
    <div className="space-y-2 rounded-md border border-slate-800 bg-slate-900 p-4">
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
        <div className="flex justify-between rounded bg-slate-950 p-2 font-mono text-xs">
          <span className="truncate">{file.name}</span>
          <span className="text-slate-400">{(file.size / 1024).toFixed(1)} KB</span>
        </div>
      ) : (
        <p className="text-xs text-slate-400">Nenhum arquivo selecionado.</p>
      )}
    </div>
  );

  const recognized =
    (result?.fileA?.eventCount ?? 0) + (result?.fileB?.eventCount ?? 0);
  const notRecognized =
    (result?.fileA?.unknownEventCount ?? 0) + (result?.fileB?.unknownEventCount ?? 0);
  const totalLines = recognized + notRecognized;
  const rate = totalLines > 0 ? Math.round((recognized / totalLines) * 100) : null;

  return (
    <div className="max-w-4xl space-y-6">
      <AdminPageHeader
        title="Importação de Logs"
        description="Envia o par de arquivos de uma partida (A = mapa/sessão, B = eventos) e registra os dados brutos da noite. Nada é recalculado aqui: a importação apenas guarda o que aconteceu no servidor."
        complement="Arquivos já importados são reconhecidos automaticamente e não são duplicados."
      />

      <div className="grid gap-4 sm:grid-cols-2">
        {slot("Arquivo A", "mapa / sessão", fileA, setFileA)}
        {slot("Arquivo B", "eventos", fileB, setFileB)}
        <NightDateField value={gameDate} onChange={setGameDate} disabled={isImporting} />
      </div>

      <Button onClick={handleImport} disabled={!fileA || !fileB || isImporting} className="w-full">
        {isImporting ? "Processando par..." : "Importar par (A + B)"}
      </Button>

      {error && (
        <div className="rounded border border-red-800 bg-red-950/50 p-3 text-sm text-red-300">
          {error}
        </div>
      )}

      {result && (
        <AdminCard
          title="Resultado da importação"
          actions={
            <StatusBadge
              tone={
                result.status === "success"
                  ? "success"
                  : result.status === "skipped"
                    ? "info"
                    : "error"
              }
            >
              {result.status}
            </StatusBadge>
          }
        >
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <AdminMetric label="Linhas lidas" value={totalLines || "—"} />
            <AdminMetric label="Reconhecidas" value={recognized || "—"} />
            <AdminMetric
              label="Não reconhecidas"
              value={notRecognized}
              hint={notRecognized > 0 ? "Verifique abaixo" : undefined}
            />
            <AdminMetric label="Taxa de reconhecimento" value={rate === null ? "—" : `${rate}%`} />
          </div>

          <div className="mt-3 space-y-1 text-sm">
            {result.mapCode && (
              <p>
                <span className="text-slate-400">Mapa: </span>
                {result.mapCode} ({result.sessionDate})
              </p>
            )}
            {result.error && <p className="text-red-400">{result.error}</p>}
            {["fileA", "fileB"].map((k) =>
              result[k] ? (
                <p key={k} className="font-mono text-xs text-slate-300">
                  {k === "fileA" ? "A" : "B"}: {result[k].fileName} — {result[k].status} — eventos:{" "}
                  {result[k].eventCount ?? 0} — não reconhecidos: {result[k].unknownEventCount ?? 0}
                </p>
              ) : null,
            )}
            <div className="space-y-1 pt-2 font-mono text-[11px] text-slate-400">
              {(result.steps ?? []).map((s: any, i: number) => (
                <div key={i}>
                  {s.step}: {s.status}
                  {s.detail ? ` — ${s.detail}` : ""}
                </div>
              ))}
            </div>
          </div>
        </AdminCard>
      )}

      <AdminCard
        title="Eventos não reconhecidos"
        actions={
          <button
            type="button"
            onClick={() => setShowUnknown((v) => !v)}
            className="text-[11px] uppercase tracking-wider text-slate-400 hover:text-slate-200"
          >
            {showUnknown ? "Ocultar detalhes" : "Ver detalhes"}
          </button>
        }
      >
        {unknown.isPending && <p className="text-sm text-slate-400">Carregando...</p>}
        {unknown.data && unknown.data.length === 0 && (
          <p className="text-sm text-slate-400">Nenhum evento desconhecido registrado.</p>
        )}
        {unknown.data && unknown.data.length > 0 && (
          <>
            <p className="text-sm text-amber-300">
              {unknown.data.length} evento(s) não reconhecido(s) nos registros mais recentes.
            </p>
            {showUnknown && (
              <div className="mt-3">
                <AdminTable
                  maxHeight="20rem"
                  head={
                    <tr>
                      <Th>Data/Hora</Th>
                      <Th>Arquivo</Th>
                      <Th>Linha</Th>
                      <Th>Tipo</Th>
                      <Th>Conteúdo original</Th>
                      <Th>Motivo</Th>
                    </tr>
                  }
                >
                  {unknown.data.map((e) => (
                    <Tr key={e.id}>
                      <Td className="whitespace-nowrap">{formatDateTimeBR(e.event_time)}</Td>
                      <Td className="whitespace-nowrap">{e.file_name ?? "—"}</Td>
                      <Td>{e.line ?? "—"}</Td>
                      <Td>
                        <StatusBadge tone="warning">{e.type}</StatusBadge>
                      </Td>
                      <Td className="max-w-[420px] break-all font-mono text-[11px] text-slate-300">
                        {e.raw_line}
                      </Td>
                      <Td className="text-slate-400">{e.reason ?? "—"}</Td>
                    </Tr>
                  ))}
                </AdminTable>
              </div>
            )}
          </>
        )}
      </AdminCard>

      <AdminCard
        title="Últimos eventos importados"
        actions={
          <div className="flex gap-1">
            {LIMITS.map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setLimit(n)}
                className={`rounded border px-2 py-0.5 text-[11px] ${
                  limit === n
                    ? "border-slate-500 bg-slate-800 text-slate-100"
                    : "border-slate-800 text-slate-400 hover:text-slate-200"
                }`}
              >
                {n}
              </button>
            ))}
          </div>
        }
      >
        {recent.isPending && <p className="text-sm text-slate-400">Carregando eventos...</p>}
        {recent.data && recent.data.length === 0 && (
          <p className="text-sm text-slate-400">Nenhum evento importado.</p>
        )}
        {recent.data && recent.data.length > 0 && (
          <AdminTable
            maxHeight="24rem"
            head={
              <tr>
                <Th>Data/Hora</Th>
                <Th>Tipo</Th>
                <Th>Jogador</Th>
                <Th>Alvo</Th>
                <Th>Arma</Th>
                <Th>Time</Th>
                <Th>Arquivo</Th>
              </tr>
            }
          >
            {recent.data.map((e) => (
              <Tr key={e.id}>
                <Td className="whitespace-nowrap">{formatDateTimeBR(e.event_time)}</Td>
                <Td className="font-mono">{e.event_type}</Td>
                <Td>{renderPlayers(e)}</Td>
                <Td>{e.target ?? "—"}</Td>
                <Td className="font-mono text-slate-300">{e.weapon ?? "—"}</Td>
                <Td>{e.team ?? "—"}</Td>
                <Td className="whitespace-nowrap text-slate-400">{e.file_name ?? "—"}</Td>
              </Tr>
            ))}
          </AdminTable>
        )}
      </AdminCard>
    </div>
  );
}
