import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Lock } from "lucide-react";
import {
  closeGameSession,
  getClosureSummary,
  listClosureSessions,
  reopenGameSession,
  type ClosureStatus,
} from "@/lib/admin/closures.functions";
import { generateSessionRecap, getSessionRecap } from "@/lib/admin/recaps.functions";
import { invalidatePublicPeriodQueries } from "@/lib/dea/period.cache";
import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import { AdminCard } from "@/components/admin/AdminCard";
import { StatusBadge, type AdminTone } from "@/components/admin/StatusBadge";
import { AdminTable, Td, Th, Tr, formatDateBR, formatDateTimeBR } from "@/components/admin/AdminTable";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_authenticated/admin/fechamento")({
  component: AdminClosurePage,
  head: () => ({ meta: [
    { title: "Fechamento das Noites | DEA" }, { name: "description", content: "Revisão e fechamento administrativo das noites DEA." },
    { property: "og:title", content: "Fechamento das Noites | DEA" }, { property: "og:description", content: "Revisão e fechamento administrativo das noites DEA." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" },
  ] }),
});

const STATUS_LABEL: Record<ClosureStatus, { label: string; tone: AdminTone }> = {
  closed: { label: "Fechada", tone: "success" },
  reopened: { label: "Reaberta", tone: "pending" },
  pending: { label: "Aguardando revisão", tone: "warning" },
  review: { label: "Requer revisão", tone: "error" },
};

function AdminClosurePage() {
  const queryClient = useQueryClient();
  const listFn = useServerFn(listClosureSessions);
  const summaryFn = useServerFn(getClosureSummary);
  const closeFn = useServerFn(closeGameSession);
  const reopenFn = useServerFn(reopenGameSession);

  const getRecapFn = useServerFn(getSessionRecap);
  const generateRecapFn = useServerFn(generateSessionRecap);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [checked, setChecked] = useState(false);
  const [reopenOpen, setReopenOpen] = useState(false);
  const [reopenReason, setReopenReason] = useState("");
  const [running, setRunning] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const sessions = useQuery({
    queryKey: ["admin-closures"],
    queryFn: () => listFn({}),
    retry: false,
  });

  const summary = useQuery({
    queryKey: ["admin-closure-summary", selectedId],
    queryFn: () => summaryFn({ data: { gameSessionId: selectedId! } }),
    enabled: Boolean(selectedId),
    retry: false,
  });

  const recap = useQuery({
    queryKey: ["admin-recap", selectedId],
    queryFn: () => getRecapFn({ data: { gameSessionId: selectedId! } }),
    enabled: Boolean(selectedId),
    retry: false,
  });
  const recapStale = Boolean(recap.data?.recap && !recap.data.valid);

  async function handleGenerateRecap() {
    if (!selectedId) return;
    setGenerating(true);
    setError(null);
    try {
      await generateRecapFn({ data: { gameSessionId: selectedId } });
      await queryClient.invalidateQueries({ queryKey: ["admin-recap", selectedId] });
    } catch (err: any) {
      setError(err?.message || "Falha ao gerar a resenha.");
    } finally {
      setGenerating(false);
    }
  }

  async function refresh() {
    await queryClient.invalidateQueries({ queryKey: ["admin-closures"] });
    await queryClient.invalidateQueries({ queryKey: ["admin-closure-summary", selectedId] });
    await queryClient.invalidateQueries({ queryKey: ["admin-overview"] });
    await invalidatePublicPeriodQueries(queryClient);
  }

  async function handleClose() {
    if (!selectedId || !checked) return;
    setRunning(true);
    setError(null);
    try {
      await closeFn({ data: { gameSessionId: selectedId, confirm: true } });
      setChecked(false);
      await refresh();
    } catch (err: any) {
      setError(err?.message || "Falha ao fechar a noite.");
    } finally {
      setRunning(false);
    }
  }

  async function handleReopen() {
    if (!selectedId) return;
    setRunning(true);
    setError(null);
    try {
      await reopenFn({ data: { gameSessionId: selectedId, confirm: true, reason: reopenReason } });
      setReopenOpen(false);
      await refresh();
    } catch (err: any) {
      setError(err?.message || "Falha ao reabrir a noite.");
    } finally {
      setRunning(false);
    }
  }

  const s = summary.data;
  const teamRow = (team: string) => s?.teams.find((t) => t.team === team);

  return (
    <div className="max-w-5xl space-y-6">
      <AdminPageHeader
        title="Fechamento das Noites"
        description="Oficializa os resultados de uma noite de jogo após a revisão dos dados. Uma noite fechada passa a representar o resultado histórico oficial daquela sessão."
        complement="Se for necessário alterar uma noite já fechada, ela deve ser reaberta antes de ser reconstruída e consolidada novamente."
      />

      {error && <div className="rounded border border-red-800 bg-red-950/50 p-3 text-sm text-red-300">{error}</div>}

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
              <Th>Rounds</Th>
              <Th>Jogadores</Th>
              <Th>Eventos</Th>
              <Th>Snapshots</Th>
              <Th>Status</Th>
              <Th>Fechamento</Th>
            </tr>
          }
        >
          {sessions.data.map((row) => (
            <Tr key={row.id}>
              <Td>
                <input
                  type="radio"
                  name="closure-session"
                  checked={selectedId === row.id}
                  onChange={() => {
                    setSelectedId(row.id);
                    setChecked(false);
                    setReopenOpen(false);
                    setError(null);
                  }}
                />
              </Td>
              <Td className="whitespace-nowrap font-mono">{formatDateBR(row.game_date)}</Td>
              <Td>{row.maps}</Td>
              <Td>{row.rounds}</Td>
              <Td>{row.players}</Td>
              <Td>{row.events}</Td>
              <Td>
                <StatusBadge tone={row.snapshots ? "success" : "warning"}>{row.snapshots ? "Sim" : "Não"}</StatusBadge>
              </Td>
              <Td>
                <StatusBadge tone={STATUS_LABEL[row.status].tone}>{STATUS_LABEL[row.status].label}</StatusBadge>
              </Td>
              <Td className="whitespace-nowrap text-slate-400">
                {row.status === "closed" ? formatDateTimeBR(row.closed_at) : "—"}
              </Td>
            </Tr>
          ))}
        </AdminTable>
      )}

      {selectedId && summary.isPending && <p className="text-sm text-slate-400">Carregando resumo da noite...</p>}

      {s && (
        <AdminCard
          title={`Fechamento — ${formatDateBR(s.game_date)}`}
          actions={<StatusBadge tone={STATUS_LABEL[s.status].tone}>{STATUS_LABEL[s.status].label}</StatusBadge>}
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <dl className="space-y-1 text-sm">
              <Line label="Mapas" value={s.counts.maps} />
              <Line label="Partidas" value={s.counts.rounds} />
              <Line label="Jogadores" value={s.counts.players} />
              <Line label="Eventos" value={s.counts.events} />
              <Line label="Conquistas" value={s.counts.conquests} />
              <Line label="Bandeiras" value={s.counts.captures} />
              <Line label="Bloqueios" value={s.counts.capblocks} />
              <Line label="Mortes Registradas" value={s.counts.kills} />
              <Line label="Mortes" value={s.counts.deaths} />
              <Line label="Amigos Mortos" value={s.counts.team_kills} />
            </dl>
            <dl className="space-y-1 text-sm">
              <Line label="Vitórias Americano" value={teamRow("allies")?.rounds_won ?? "—"} />
              <Line label="Vitórias Alemão" value={teamRow("axis")?.rounds_won ?? "—"} />
              <Line label="Empates" value={teamRow("allies")?.rounds_draw ?? "—"} />
              <Line
                label="Eventos desconhecidos"
                value={
                  s.counts.unknownEvents > 0 ? <span className="text-amber-300">{s.counts.unknownEvents} ⚠</span> : 0
                }
              />
              <Line label="Snapshots de round" value={s.snapshots.round} />
              <Line label="Snapshots de mapa" value={s.snapshots.map} />
              <Line label="Snapshots da noite" value={s.snapshots.game} />
              <Line label="Ranking" value={s.snapshots.ranking ? "calculado" : "não calculado"} />
              <Line label="Versão das estatísticas" value={s.snapshots.stats_version ?? "—"} />
              <Line label="Calculado em" value={formatDateTimeBR(s.snapshots.calculated_at)} />
            </dl>
          </div>

          <div className="mt-3 text-xs text-slate-400">Mapas: {s.maps.length > 0 ? s.maps.join(" · ") : "—"}</div>

          <div className="mt-5 border-t border-slate-800 pt-4">
            <h3 className="mb-2 text-sm font-semibold text-slate-200">📰 Resenha da Noite</h3>
            {recap.isPending ? (
              <p className="text-xs text-slate-500">Carregando resenha...</p>
            ) : recap.data?.recap ? (
              <div className="space-y-2">
                <p className="text-[11px] text-slate-500">
                  Gerada em {formatDateTimeBR(recap.data.recap.generated_at)} · versão {recap.data.recap.recap_version}{" "}
                  · estatísticas {recap.data.recap.stats_version}
                  {!recap.data.valid && " — desatualizada, gere novamente"}
                </p>
                <div className="max-h-72 overflow-y-auto whitespace-pre-wrap rounded border border-slate-800 bg-slate-950/60 p-3 text-xs leading-relaxed text-slate-200">
                  {recap.data.recap.content}
                </div>
                <Button variant="outline" onClick={handleGenerateRecap} disabled={generating || s.status === "closed"}>
                  {generating ? "Gerando..." : "Regenerar Resenha"}
                </Button>
              </div>
            ) : (
              <div className="space-y-2">
                <p className="text-xs text-slate-400">
                  Uma narrativa será criada com base nos dados consolidados desta noite, incluindo destaques,
                  dominações, humilhações, desempenho dos jogadores e acontecimentos relevantes.
                </p>
                <Button onClick={handleGenerateRecap} disabled={generating || s.status === "closed"}>
                  {generating ? "Gerando..." : "Gerar Resenha"}
                </Button>
                {s.status === "closed" && (
                  <p className="text-[11px] text-slate-500">Reabra a noite para gerar a resenha.</p>
                )}
              </div>
            )}
          </div>

          <div className="mt-5 border-t border-slate-800 pt-4">
            {s.status === "closed" ? (
              <div className="space-y-3">
                <div className="flex items-center gap-2 text-sm font-semibold text-emerald-300">
                  <Lock className="size-4" /> NOITE FECHADA
                </div>
                <dl className="space-y-1 text-xs text-slate-400">
                  <Line label="Fechada em" value={formatDateTimeBR(s.closure?.closed_at)} />
                  <Line label="Administrador" value={s.closure?.closed_by ?? "—"} />
                  <Line label="Versão das estatísticas" value={s.closure?.stats_version ?? "—"} />
                  {s.closure?.reopened_at && (
                    <Line label="Última reabertura" value={formatDateTimeBR(s.closure.reopened_at)} />
                  )}
                </dl>
                {!reopenOpen ? (
                  <Button variant="outline" onClick={() => setReopenOpen(true)}>
                    Reabrir noite
                  </Button>
                ) : (
                  <div className="space-y-3 rounded border border-orange-800 bg-orange-950/30 p-3">
                    <p className="text-xs text-orange-200">
                      Esta noite já foi fechada e seus resultados são considerados oficiais. Reabrir permitirá
                      reconstruir e recalcular seus dados.
                    </p>
                    <label className="block text-sm text-muted-foreground">Justificativa
                      <textarea aria-label="Justificativa da reabertura" value={reopenReason} onChange={(e) => setReopenReason(e.target.value)} className="mt-1 block w-full rounded border border-border bg-background p-2 text-foreground" />
                    </label>
                    <div className="flex gap-2">
                      <Button onClick={handleReopen} disabled={running || !reopenReason.trim()}>
                        {running ? "Reabrindo..." : "Confirmar reabertura"}
                      </Button>
                      <Button variant="ghost" onClick={() => setReopenOpen(false)} disabled={running}>
                        Cancelar
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-3">
                <label className="flex items-center gap-2 text-xs text-slate-300">
                  <input type="checkbox" checked={checked} onChange={(e) => setChecked(e.target.checked)} />
                  Confirmo que revisei os dados desta noite.
                </label>
                <Button onClick={handleClose} disabled={!checked || running || recap.isPending || recapStale}>
                  {running ? "Fechando..." : "Aprovar e Fechar Noite"}
                </Button>
                {recapStale && (
                  <p className="text-[11px] text-amber-300">
                    A resenha está desatualizada. Gere a resenha novamente para liberar o fechamento.
                  </p>
                )}
                {!recap.isPending && !recap.data?.recap && (
                  <p className="text-[11px] text-slate-500">
                    A resenha é opcional: a noite pode ser fechada sem ela.
                  </p>
                )}
                {s.closure?.reopened_at && (
                  <p className="text-[11px] text-slate-500">
                    Reaberta em {formatDateTimeBR(s.closure.reopened_at)} — o histórico operacional desta noite é
                    preservado.
                  </p>
                )}
              </div>
            )}
          </div>
        </AdminCard>
      )}
    </div>
  );
}

function Line({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-slate-500">{label}</dt>
      <dd className="text-right font-mono text-slate-200">{value}</dd>
    </div>
  );
}
