import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { listSnapshotSessions, rebuildSessionSnapshots } from "@/lib/dea/snapshots.functions";
import { invalidatePublicPeriodQueries } from "@/lib/dea/period.cache";
import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import { AdminCard } from "@/components/admin/AdminCard";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { AdminTable, Td, Th, Tr, formatDateBR, formatDateTimeBR } from "@/components/admin/AdminTable";
import { Button } from "@/components/ui/button";
import { SNAPSHOT_STATUS_LABELS } from "@/lib/dea/snapshots.status";

export const Route = createFileRoute("/_authenticated/admin/snapshots")({
  component: AdminSnapshotsPage,
  head: () => ({ meta: [
    { title: "Consolidação de equipes — DEA Admin" },
    { name: "description", content: "Consolidação e diagnósticos de rodadas, mapas e sessões do DEA." },
    { property: "og:title", content: "Consolidação de equipes — DEA Admin" },
    { property: "og:description", content: "Diagnósticos administrativos da consolidação estatística do DEA." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }),
});

const statusLabels: Record<string, string> = SNAPSHOT_STATUS_LABELS;
const statusTone = (status: string) => (status === "complete" ? "success" : status === "consolidated_no_diagnostics" ? "info" : status === "pending" ? "pending" : "warning");

function AdminSnapshotsPage() {
  const queryClient = useQueryClient();
  const listFn = useServerFn(listSnapshotSessions);
  const rebuildFn = useServerFn(rebuildSessionSnapshots);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [checked, setChecked] = useState(false);
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);

  const sessions = useQuery({
    queryKey: ["admin-snapshot-sessions"],
    queryFn: () => listFn({}) as Promise<any[]>,
    retry: false,
  });

  const selected = sessions.data?.find((s: any) => s.id === selectedId) ?? null;

  async function handleRebuild() {
    if (!selectedId || !checked) return;
    setRunning(true);
    setResult(null);
    setError(null);
    try {
      const res: any = await rebuildFn({ data: { gameSessionId: selectedId } });
      setResult(res);
      setChecked(false);
      await queryClient.invalidateQueries({ queryKey: ["admin-snapshot-sessions"] });
      await queryClient.invalidateQueries({ queryKey: ["admin-overview"] });
      await invalidatePublicPeriodQueries(queryClient);
    } catch (err: any) {
      setError(err?.message || "Erro desconhecido na consolidação.");
    } finally {
      setRunning(false);
    }
  }

  return (
    <div className="max-w-4xl space-y-6">
      <AdminPageHeader
        title="Consolidação de Estatísticas"
        description="Transforma os dados já reconstruídos de uma noite nos números oficiais por round, por mapa e da noite inteira. É a etapa que alimenta as telas públicas de estatísticas."
        complement="A operação pode ser repetida quantas vezes for necessário: o resultado é sempre o mesmo para os mesmos dados, e nada do que foi importado é alterado."
      />

      {error && (
        <div className="rounded border border-red-800 bg-red-950/50 p-3 text-sm text-red-300">
          {error}
        </div>
      )}

      {sessions.isPending && <p className="text-sm text-slate-400">Carregando noites...</p>}
      {sessions.isError && (
        <div className="rounded border border-red-800 bg-red-950/50 p-3 text-sm text-red-300">
          {(sessions.error as Error)?.message}
        </div>
      )}

      {sessions.data && (
        <AdminTable
          maxHeight="26rem"
          head={
            <tr>
              <Th />
              <Th>Data</Th>
              <Th>Mapas</Th>
              <Th>Linhas consolidadas</Th>
              <Th>Calculado em</Th>
              <Th>Versão</Th>
              <Th>Situação</Th>
            </tr>
          }
        >
          {sessions.data.map((s: any) => (
            <Tr key={s.id}>
              <Td>
                <input
                  type="radio"
                  name="snapshot-session"
                  checked={selectedId === s.id}
                  onChange={() => {
                    setSelectedId(s.id);
                    setChecked(false);
                    setResult(null);
                  }}
                />
              </Td>
              <Td className="whitespace-nowrap font-mono">{formatDateBR(s.game_date)}</Td>
              <Td>{s.map_count ?? "—"}</Td>
              <Td>{s.snapshot_players}</Td>
              <Td className="whitespace-nowrap">{formatDateTimeBR(s.snapshot_calculated_at)}</Td>
              <Td className="font-mono">{s.stats_version ?? "—"}</Td>
              <Td>
                <StatusBadge tone={statusTone(s.consolidation_status)}>
                  {statusLabels[s.consolidation_status] ?? "Não verificado"}
                </StatusBadge>
              </Td>
            </Tr>
          ))}
        </AdminTable>
      )}

      {selected && (
        <AdminCard title={`Consolidar — ${formatDateBR(selected.game_date)}`}>
          {!selected.diagnostics_available && <p className="text-sm text-muted-foreground">Correção pendente de instalação no banco; recálculo indisponível.</p>}
          <div className="space-y-2 text-sm text-foreground">
            {selected.diagnostics?.map((d: any) => <div key={`${d.scope}:${d.scopeId}`} className="break-words">{d.scope === "game" ? "Sessão" : d.scope === "map" ? "Mapa" : "Rodada"} {d.scope === "game" ? "" : d.scope === "map" ? selected.map_labels?.[d.scopeId] ?? d.scopeId : d.scopeId} — {statusLabels[d.status]}: {d.reason}</div>)}
          </div>
          <p className="text-xs text-slate-400">
            As estatísticas desta noite serão recalculadas a partir dos dados reconstruídos. Os
            números anteriores desta noite serão substituídos.
          </p>
          <label className="mt-3 flex items-center gap-2 text-xs text-slate-300">
            <input type="checkbox" checked={checked} onChange={(e) => setChecked(e.target.checked)} />
            Confirmo o recálculo das estatísticas desta noite.
          </label>
          <Button className="mt-3" onClick={handleRebuild} disabled={!checked || running || !selected.diagnostics_available}>
            {running ? "Calculando..." : "Recalcular estatísticas"}
          </Button>
        </AdminCard>
      )}

      {result && (
        <AdminCard title="Resultado da consolidação">
          <div className="space-y-2 text-sm text-foreground">
            {result.diagnostics?.map((d: any) => <div key={`${d.scope}:${d.scopeId}`} className="break-words">{d.scope === "game" ? "Sessão" : d.scope === "map" ? "Mapa" : "Rodada"} {d.scope === "game" ? "" : d.scope === "map" ? selected?.map_labels?.[d.scopeId] ?? d.scopeId : d.scopeId} — {statusLabels[d.status]}: {d.reason}</div>)}
            {["round", "map"].map((scope) => <div key={scope}>
              {scope === "round" ? "Rodadas" : "Mapas"}: {result.totals.consolidation?.[scope]?.complete ?? 0} completos · {result.totals.consolidation?.[scope]?.partial ?? 0} parciais · {result.totals.consolidation?.[scope]?.inconclusive ?? 0} inconclusivos
            </div>)}
          </div>
          <div className="space-y-1 font-mono text-xs text-slate-300">
            <div>versão: {result.stats_version}</div>
            <div>rounds lidos: {result.source_counts.rounds}</div>
            <div>eventos lidos: {result.source_counts.events}</div>
            <div>linhas por round: {result.persisted.round_player_stats}</div>
            <div>linhas por mapa: {result.persisted.map_session_player_stats}</div>
            <div>linhas da noite: {result.persisted.game_session_player_stats}</div>
            <div className="pt-2 text-slate-400">
              kills {result.totals.kills} · mortes {result.totals.deaths} · team kills{" "}
              {result.totals.team_kills} · bandeiras {result.totals.captures} · bloqueios{" "}
              {result.totals.capblocks} · conquistas {result.totals.conquests} · vitórias{" "}
              {result.totals.victory} · bônus {result.totals.victory_bonus}
            </div>
          </div>
        </AdminCard>
      )}
    </div>
  );
}
