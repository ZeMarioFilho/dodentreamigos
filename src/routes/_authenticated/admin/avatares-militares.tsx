import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { listMilitaryAvatars, saveMilitaryAvatar } from "@/lib/admin/cadastros.functions";
import { COMBAT_CLASSES, MILITARY_ARMIES } from "@/lib/admin/cadastros";
import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { AdminModal, Field, inputCls } from "@/components/admin/AdminModal";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_authenticated/admin/avatares-militares")({
  head: () => ({ meta: [
    { title: "Avatares Militares — DEA Admin" }, { name: "description", content: "Biblioteca administrativa de avatares militares do DEA." },
    { property: "og:title", content: "Avatares Militares — DEA Admin" }, { property: "og:description", content: "Biblioteca administrativa de avatares militares do DEA." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }),
  component: Page,
});

const EMPTY = { name: "", image_url: "", army: "Allies", combat_class: "Rifleman", is_active: true, sort_order: 0 };

function Page() {
  const fetchAll = useServerFn(listMilitaryAvatars);
  const q = useQuery({ queryKey: ["admin-military-avatars"], queryFn: () => fetchAll({}), retry: false });
  const [army, setArmy] = useState("");
  const [cls, setCls] = useState("");
  const [editing, setEditing] = useState<any | null>(null);
  const rows = useMemo(
    () => ((q.data || []) as any[]).filter((a) => (!army || a.army === army) && (!cls || a.combat_class === cls)),
    [q.data, army, cls],
  );
  const filled = new Set(((q.data || []) as any[]).filter((a) => a.is_active).map((a) => `${a.army}|${a.combat_class}`));

  return (
    <div className="max-w-5xl space-y-5">
      <AdminPageHeader
        title="Avatares Militares"
        description="Personagens usados nos pódios de Estatísticas por Dia, Mês e Ano. Não substituem a imagem do perfil do jogador."
        complement="Biblioteca prevista: 12 personagens — uma classe por exército. Avatares inativos não aparecem para novas escolhas."
        actions={<Button size="sm" onClick={() => setEditing({ ...EMPTY })}>Novo avatar</Button>}
      />
      <div className="flex flex-wrap gap-2">
        <select className={`${inputCls} max-w-[10rem]`} value={army} onChange={(e) => setArmy(e.target.value)}>
          <option value="">Todos os exércitos</option>
          {MILITARY_ARMIES.map((a) => <option key={a}>{a}</option>)}
        </select>
        <select className={`${inputCls} max-w-[12rem]`} value={cls} onChange={(e) => setCls(e.target.value)}>
          <option value="">Todas as classes</option>
          {COMBAT_CLASSES.map((c) => <option key={c}>{c}</option>)}
        </select>
      </div>
      <p className="text-xs text-slate-400">Preenchidos: {filled.size} de 12.</p>
      {q.isPending && <p className="text-sm text-slate-400">Carregando...</p>}
      {q.isError && <p className="text-sm text-red-300">{(q.error as Error).message}</p>}
      {q.data && rows.length === 0 && <p className="text-sm text-slate-400">Nenhum avatar militar cadastrado ainda.</p>}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {rows.map((a) => (
          <button key={a.id} type="button" onClick={() => setEditing(a)} className="rounded border border-slate-800 p-2 text-left hover:border-slate-500">
            <img src={a.image_url} alt={a.name} className={`aspect-square w-full rounded bg-slate-800 object-cover ${a.is_active ? "" : "opacity-40"}`} />
            <p className="mt-2 truncate text-sm text-slate-100">{a.name}</p>
            <p className="text-[11px] text-slate-400">{a.army} · {a.combat_class} · ordem {a.sort_order}</p>
            <div className="mt-1">{a.is_active ? <StatusBadge tone="success">Ativo</StatusBadge> : <StatusBadge>Inativo</StatusBadge>}</div>
          </button>
        ))}
      </div>
      {editing && <Editor avatar={editing} onClose={() => setEditing(null)} />}
    </div>
  );
}

function Editor({ avatar, onClose }: { avatar: any; onClose: () => void }) {
  const qc = useQueryClient();
  const save = useServerFn(saveMilitaryAvatar);
  const [f, setF] = useState<any>({ ...avatar });
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  async function submit() {
    setBusy(true);
    setErr(null);
    try {
      await save({
        data: {
          ...(f.id ? { id: f.id } : {}),
          name: f.name, image_url: String(f.image_url).trim(), army: f.army, combat_class: f.combat_class,
          is_active: f.is_active, sort_order: Number(f.sort_order) || 0,
        },
      });
      await qc.invalidateQueries({ queryKey: ["admin-military-avatars"] });
      onClose();
    } catch (e: any) {
      setErr(e?.message || "Falha ao salvar.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <AdminModal title={f.id ? "Editar avatar militar" : "Novo avatar militar"} onClose={onClose}>
      <div className="space-y-3">
        <Field label="Nome do avatar"><input className={inputCls} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
        <Field label="URL da imagem" hint="Mesmo padrão dos demais cadastros: endereço da imagem aprovada.">
          <input className={inputCls} value={f.image_url} onChange={(e) => setF({ ...f, image_url: e.target.value })} />
        </Field>
        {f.image_url && <img src={f.image_url} alt="" className="h-24 w-24 rounded bg-slate-800 object-cover" />}
        <div className="grid grid-cols-3 gap-3">
          <Field label="Exército">
            <select className={inputCls} value={f.army} onChange={(e) => setF({ ...f, army: e.target.value })}>
              {MILITARY_ARMIES.map((a) => <option key={a}>{a}</option>)}
            </select>
          </Field>
          <Field label="Classe">
            <select className={inputCls} value={f.combat_class} onChange={(e) => setF({ ...f, combat_class: e.target.value })}>
              {COMBAT_CLASSES.map((c) => <option key={c}>{c}</option>)}
            </select>
          </Field>
          <Field label="Ordem"><input type="number" className={inputCls} value={f.sort_order} onChange={(e) => setF({ ...f, sort_order: e.target.value })} /></Field>
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={f.is_active} onChange={(e) => setF({ ...f, is_active: e.target.checked })} /> Ativo
        </label>
      </div>
      {err && <p className="mt-3 text-sm text-red-300">{err}</p>}
      <div className="mt-4 flex justify-end gap-2">
        <Button variant="ghost" onClick={onClose}>Cancelar</Button>
        <Button onClick={submit} disabled={busy}>{busy ? "Salvando..." : "Salvar"}</Button>
      </div>
    </AdminModal>
  );
}
