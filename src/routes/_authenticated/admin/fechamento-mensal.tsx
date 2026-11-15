import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { CalendarDays, CheckCheck, Eye, Lock, RefreshCw } from "lucide-react";
import { getMonthlySituation, generateMonthlyPreview, approveMonthlyPreview, publishMonthlyClosure, reopenMonthlyClosure, provisionMonthlyControl } from "@/lib/admin/monthly.functions";
import { invalidatePublicPeriodQueries } from "@/lib/dea/period.cache";
import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_authenticated/admin/fechamento-mensal")({
  component: MonthlyClosurePage,
  head: () => ({ meta: [
    { title: "Fechamento Mensal | DEA" }, { name: "description", content: "Conferência administrativa das fontes, prévias e versões mensais DEA." },
    { property: "og:title", content: "Fechamento Mensal | DEA" }, { property: "og:description", content: "Conferência administrativa das fontes, prévias e versões mensais DEA." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" },
  ] }),
});
const labels = { not_provisioned: "Não provisionado", open: "Aberto", waiting: "Aguardando validação", ready: "Pronto para conferência", closed: "Fechado", reopened: "Reaberto" };
type Preview = Awaited<ReturnType<typeof generateMonthlyPreview>>;
type Approval = Awaited<ReturnType<typeof approveMonthlyPreview>>;

function MonthlyClosurePage() {
  const [month, setMonth] = useState("");
  const [selected, setSelected] = useState("");
  const [preview, setPreview] = useState<Preview | null>(null);
  const [approval, setApproval] = useState<Approval | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const [publishConfirmed, setPublishConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [published, setPublished] = useState(false);
  const [reopenReason, setReopenReason] = useState("");
  const [reopenConfirmed, setReopenConfirmed] = useState(false);
  const queryClient = useQueryClient();
  const consult = useServerFn(getMonthlySituation);
  const generate = useServerFn(generateMonthlyPreview);
  const approve = useServerFn(approveMonthlyPreview);
  const publish = useServerFn(publishMonthlyClosure);
  const reopen = useServerFn(reopenMonthlyClosure);
  const provision = useServerFn(provisionMonthlyControl);
  const query = useQuery({ queryKey: ["admin-monthly", selected], queryFn: () => consult({ data: { month: selected } }), enabled: Boolean(selected), retry: false });
  const status = query.data?.situation;
  const writable = query.data?.writesEnabled === true;

  function clearPreview() { setPreview(null); setApproval(null); setConfirmed(false); setPublishConfirmed(false); setPublished(false); setReopenConfirmed(false); }
  async function action(kind: "generate" | "approve" | "publish" | "reopen" | "provision") {
    setBusy(true); setError(null);
    try {
      if (kind === "provision") {
        await provision({ data: { month: selected } });
        await queryClient.invalidateQueries({ queryKey: ["admin-monthly", selected] });
      }
      if (kind === "generate") { clearPreview(); setPreview(await generate({ data: { month: selected } })); }
      if (kind === "reopen" && reopenConfirmed && reopenReason.trim()) {
        await reopen({ data: { month: selected, reason: reopenReason } });
        clearPreview(); setReopenReason("");
        await queryClient.invalidateQueries({ queryKey: ["admin-monthly", selected] });
        await invalidatePublicPeriodQueries(queryClient);
      }
      if (kind === "approve" && preview && confirmed) { setApproval(null); setApproval(await approve({ data: { month: preview.month, fingerprint: preview.fingerprint, seenHash: preview.hash } })); }
      if (kind === "publish" && approval && publishConfirmed) {
        await publish({ data: { approvalId: approval.id } });
        setPublished(true); setApproval(null);
        await queryClient.invalidateQueries({ queryKey: ["admin-monthly", selected] });
        await invalidatePublicPeriodQueries(queryClient);
      }
    } catch (e) { setError(e instanceof Error ? e.message : "Operação não confirmada."); }
    finally { setBusy(false); }
  }
  return <div className="space-y-6 text-foreground">
    <AdminPageHeader title="Fechamento Mensal" description="Conferência administrativa de noites, fontes e versões mensais." complement="Prévia, aprovação e publicação são etapas independentes. Nenhum mês real será fechado nesta etapa." />
    <form className="flex flex-wrap items-end gap-3" onSubmit={e => { e.preventDefault(); clearPreview(); setError(null); setSelected(month); if (month === selected) void query.refetch(); }}>
      <label className="grid gap-1 text-sm">Mês<input type="month" aria-label="Mês" required value={month} onChange={e => { setMonth(e.target.value); setSelected(""); clearPreview(); }} className="rounded border border-border bg-background px-3 py-2 text-foreground" /></label>
      <Button type="submit" disabled={!month || busy || query.isFetching}><RefreshCw className="mr-2 size-4" />Consultar situação</Button>
    </form>
    {query.isFetching && <p role="status">Consultando fontes do mês…</p>}
    {query.isError && <p role="alert" className="text-destructive">Não foi possível consultar o mês. Verifique seu acesso e tente novamente.</p>}
    {query.data && !query.data.available && <div role="alert" className="border-l-4 border-destructive bg-muted p-4"><h2 className="font-semibold">Dependência de homologação</h2><p className="mt-2 text-sm">{query.data.dependency}</p></div>}
    {selected && !query.isFetching && <p className="flex items-center gap-2 text-sm text-muted-foreground"><Lock className="size-4" />{writable ? "Homologação isolada autorizada." : "Geração, aprovação e publicação bloqueadas: homologação isolada não configurada ou não autorizada."}</p>}
    {status && <>
      <section className="space-y-4 border-t border-border pt-4">
        <h2 className="flex items-center gap-2 text-lg font-semibold"><CalendarDays className="size-5" />{selected} · {labels[status.state]}</h2>
        <dl className="grid grid-cols-2 gap-4 md:grid-cols-4">{[["Noites elegíveis", status.eligible], ["Fechadas e aprovadas", status.closed], ["Sem partidas", status.withoutMatches], ["Operações em execução", status.running], ["Operações com falha", status.failed], ["Operações pendentes", status.pending], ["Versão estatística", status.statsVersion]].map(([label, value]) => <div key={String(label)}><dt className="text-xs text-muted-foreground">{label}</dt><dd className="mt-1 text-lg font-semibold">{value}</dd></div>)}</dl>
        <h3 className="font-semibold">Pendências de integridade</h3>
        {status.issues.length ? <ul className="space-y-1 text-sm text-destructive">{status.issues.map((i, index) => <li key={`${index}:${i}`}>{i}</li>)}</ul> : <p className="text-sm text-muted-foreground">Nenhuma pendência identificada{status.eligible ? "." : "; mês sem noites elegíveis."}</p>}
        <div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead><tr className="border-b border-border"><th className="py-2">Noite</th><th>Partidas</th><th>Fechamento</th><th>Integridade</th></tr></thead><tbody>{status.nights.map(n => <tr key={n.id} className="border-b border-border"><td className="py-2">{n.date.split("-").reverse().join("/")}</td><td>{n.eligible ? "Com partidas" : "Sem partidas"}</td><td>{n.closed ? "Fechada" : "Aberta"}</td><td>{n.issues.length ? "Pendente" : n.eligible ? "Conferida" : "Não elegível"}</td></tr>)}</tbody></table></div>
      </section>
      {status.state === "not_provisioned" && <div role="alert" className="border-l-4 border-destructive bg-muted p-4 text-sm">O controle deste mês ainda não foi provisionado. Ele não está aberto nem pronto; prévia, aprovação e publicação permanecem bloqueadas.{writable && <div className="mt-3"><Button type="button" variant="outline" disabled={busy} onClick={() => void action("provision")}>Provisionar controle do mês</Button></div>}</div>}
      {status.controlStatus === "closed" && <section className="space-y-3 border-t border-border pt-4"><h2 className="text-lg font-semibold">Reabertura mensal</h2>
        <p className="text-sm text-muted-foreground">Reabrir o mês não reabre automaticamente suas noites. Depois, quando autorizado: reabra a noite necessária, corrija, feche a noite e gere uma nova prévia para publicar outra versão. Todas as versões anteriores serão preservadas.</p>
        <label className="grid gap-1 text-sm">Justificativa obrigatória<textarea aria-label="Justificativa da reabertura" required minLength={3} maxLength={2000} value={reopenReason} onChange={e => setReopenReason(e.target.value)} className="min-h-24 rounded border border-border bg-background px-3 py-2 text-foreground" /></label>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={reopenConfirmed} disabled={busy || !writable} onChange={e => setReopenConfirmed(e.target.checked)} />Confirmo a reabertura somente no ambiente isolado autorizado.</label>
        <Button variant="outline" disabled={busy || !writable || !reopenConfirmed || reopenReason.trim().length < 3} onClick={() => void action("reopen")}>Reabrir mês fechado</Button>
      </section>}
      <section className="space-y-3 border-t border-border pt-4"><h2 className="text-lg font-semibold">Prévia mensal</h2>
        <Button disabled={busy || !writable || status.state !== "ready"} onClick={() => void action("generate")}><Eye className="mr-2 size-4" />Gerar prévia</Button>
        {preview && <>
          <p className="font-semibold">{published ? "Publicada em homologação" : approval ? "Prévia aprovada" : "Prévia provisória"} · {preview.period.period.label}</p>
          <dl className="grid grid-cols-2 gap-3 md:grid-cols-3">{Object.entries(preview.period.totals).map(([k, v]) => <div key={k}><dt className="text-xs text-muted-foreground">{{ nights: "Noites", maps: "Mapas", rounds: "Partidas", players: "Jogadores", kills: "Matou", team_kills: "Matou Amigo", captures: "Bandeiras", capblocks: "Bloqueios", conquests: "Conquistas" }[k]}</dt><dd>{v}</dd></div>)}</dl>
          <div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead><tr><th>Posição</th><th>Jogador</th><th>Pontos</th><th>K/D</th></tr></thead><tbody>{preview.period.players.map((p, i) => <tr key={p.player_id} className="border-b border-border"><td className="py-2">{i + 1}</td><td>{p.nickname}</td><td>{p.ranking_points}</td><td>{p.kd.toLocaleString("pt-BR", { minimumFractionDigits: 3, maximumFractionDigits: 3 })}</td></tr>)}</tbody></table></div>
          {[ ["Exércitos", preview.period.teams], ["Mapas", preview.period.maps], ["Detalhes por mapa", preview.details], ["Evolução", preview.period.pointsSeries], ["Tendência", preview.period.trend], ["Humilhações", preview.period.humiliations], ["Conquistadores", preview.period.conquerors] ].map(([name, value]) => <details key={String(name)} className="border-b border-border py-2"><summary className="cursor-pointer font-medium">{String(name)}</summary><pre className="mt-2 max-h-96 overflow-auto whitespace-pre-wrap break-all bg-muted p-3 text-xs">{JSON.stringify(value, null, 2)}</pre></details>)}
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={confirmed} disabled={busy || Boolean(approval) || published} onChange={e => setConfirmed(e.target.checked)} />Conferi todos os resultados desta prévia.</label>
          <Button variant="outline" disabled={busy || !writable || !confirmed || Boolean(approval) || published} onClick={() => void action("approve")}><CheckCheck className="mr-2 size-4" />Aprovar prévia</Button>
        </>}
      </section>
      <section className="space-y-3 border-t border-border pt-4"><h2 className="text-lg font-semibold">Publicação em homologação</h2>
        {approval && <p className="text-sm">Aprovação confirmada. Válida até {new Date(approval.expiresAt).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" })}.</p>}
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={publishConfirmed} disabled={!approval || busy || !writable} onChange={e => setPublishConfirmed(e.target.checked)} />Confirmo a publicação apenas no ambiente isolado autorizado.</label>
        <Button variant="outline" disabled={busy || !writable || !approval || !publishConfirmed} onClick={() => void action("publish")}><Lock className="mr-2 size-4" />Publicar fechamento</Button>
        {published && <p role="status">Publicação confirmada em homologação.</p>}
      </section>
      <section className="space-y-3 border-t border-border pt-4"><h2 className="text-lg font-semibold">Histórico de versões</h2>{status.versions.length ? status.versions.map(v => <p key={v.id} className="text-sm">Versão {v.version} · {v.stats_version} · {v.total_nights} noites</p>) : <p className="text-sm text-muted-foreground">Nenhuma versão mensal publicada.</p>}{status.history.map((h, i) => <p key={i} className="text-sm text-muted-foreground">{h.created_at} · {h.operation}{h.reason ? ` · ${h.reason}` : ""}</p>)}</section>
    </>}
    {busy && <p role="status">Aguardando confirmação do servidor…</p>}
    {error && <p role="alert" className="text-destructive">{error}</p>}
  </div>;
}