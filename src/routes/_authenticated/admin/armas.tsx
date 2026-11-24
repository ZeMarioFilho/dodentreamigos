import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { listWeapons, saveWeapon, listWeaponUsage } from "@/lib/admin/cadastros.functions";
import { WEAPON_CATEGORIES, WEAPON_ARMIES, COMBAT_CLASSES } from "@/lib/admin/cadastros";
import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import { AdminTable, Th, Td, Tr } from "@/components/admin/AdminTable";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { AdminModal, Field, inputCls } from "@/components/admin/AdminModal";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_authenticated/admin/armas")({
  head: () => ({ meta: [
    { title: "Armas — DEA Admin" }, { name: "description", content: "Cadastro e consulta administrativa das armas do DEA." },
    { property: "og:title", content: "Armas — DEA Admin" }, { property: "og:description", content: "Cadastro e consulta administrativa das armas do DEA." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }),
  component: ArmasPage,
});

function ArmasPage() {
  const fetchWeapons = useServerFn(listWeapons);
  const q = useQuery({ queryKey: ["admin-weapons"], queryFn: () => fetchWeapons({}), retry: false });
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState<any | null>(null);
  const rows = useMemo(() => {
    const s = search.trim().toLowerCase();
    return (q.data || []).filter((w: any) => !s || w.dod_name.toLowerCase().includes(s) || w.dea_name.toLowerCase().includes(s));
  }, [q.data, search]);

  return (
    <div className="max-w-5xl space-y-5">
      <AdminPageHeader
        title="Cadastro de Armas"
        description="Relaciona o nome técnico da arma vindo dos logs do DOD (ex.: punch) a um nome amigável do DEA (ex.: Soquinho). Os eventos e dados históricos continuam com o nome original."
        complement="Sem cadastro, o site continua mostrando o nome original da arma."
        actions={
          <Button size="sm" onClick={() => setEditing({ dod_name: "", dea_name: "", image_url: "", category: "Outros", army: "Ambos", combat_class: null, is_active: true, sort_order: 0 })}>
            Nova arma
          </Button>
        }
      />
      <input className={`${inputCls} max-w-sm`} placeholder="Buscar arma" value={search} onChange={(e) => setSearch(e.target.value)} />
      {q.isPending && <p className="text-sm text-slate-400">Carregando armas...</p>}
      {q.isError && <p className="text-sm text-red-300">{(q.error as Error).message}</p>}
      {q.data && rows.length === 0 && <p className="text-sm text-slate-400">Nenhuma arma cadastrada ainda.</p>}
      {rows.length > 0 && (
        <AdminTable
          head={
            <tr>
              <Th>Imagem</Th>
              <Th>Nome DOD</Th>
              <Th>Nome DEA</Th>
              <Th>Categoria</Th>
              <Th>Exército</Th>
              <Th>Classe</Th>
              <Th>Ordem</Th>
              <Th>Status</Th>
              <Th>Ações</Th>
            </tr>
          }
        >
          {rows.map((w: any) => (
            <Tr key={w.id}>
              <Td>{w.image_url ? <img src={w.image_url} alt={w.dea_name} className="h-8 w-14 object-contain" /> : "—"}</Td>
              <Td className="font-mono">{w.dod_name}</Td>
              <Td>{w.dea_name}</Td>
              <Td>{w.category}</Td>
              <Td>{w.army ?? "—"}</Td>
              <Td>{w.combat_class ?? <StatusBadge tone="warning">Pendente</StatusBadge>}</Td>
              <Td>{w.sort_order}</Td>
              <Td>{w.is_active ? <StatusBadge tone="success">Ativa</StatusBadge> : <StatusBadge>Inativa</StatusBadge>}</Td>
              <Td>
                <Button size="sm" variant="outline" onClick={() => setEditing(w)}>
                  Editar
                </Button>
              </Td>
            </Tr>
          ))}
        </AdminTable>
      )}
      <WeaponUsagePanel
        registered={(q.data || []) as any[]}
        onRegister={(dod) => setEditing({ dod_name: dod, dea_name: "", image_url: "", category: "Outros", army: "Ambos", combat_class: null, is_active: true, sort_order: 0 })}
      />
      {editing && <WeaponEditor weapon={editing} onClose={() => setEditing(null)} />}
    </div>
  );
}

function WeaponEditor({ weapon, onClose }: { weapon: any; onClose: () => void }) {
  const qc = useQueryClient();
  const save = useServerFn(saveWeapon);
  const [f, setF] = useState<any>({ ...weapon, image_url: weapon.image_url ?? "" });
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit() {
    setBusy(true);
    setErr(null);
    try {
      await save({
        data: {
          ...(f.id ? { id: f.id } : {}),
          dod_name: f.dod_name,
          dea_name: f.dea_name,
          image_url: f.image_url.trim() || null,
          category: f.category,
          army: f.army || null,
          combat_class: f.combat_class || null,
          is_active: f.is_active,
          sort_order: Number(f.sort_order) || 0,
        },
      });
      await qc.invalidateQueries({ queryKey: ["admin-weapons"] });
      onClose();
    } catch (e: any) {
      setErr(e?.message || "Falha ao salvar.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <AdminModal title={f.id ? "Editar arma" : "Nova arma"} onClose={onClose}>
      <div className="space-y-3">
        <Field label="Nome DOD (técnico)" hint="Exatamente como aparece nos logs.">
          <input className={`${inputCls} font-mono`} value={f.dod_name} onChange={(e) => setF({ ...f, dod_name: e.target.value })} />
        </Field>
        <Field label="Nome DEA">
          <input className={inputCls} value={f.dea_name} onChange={(e) => setF({ ...f, dea_name: e.target.value })} />
        </Field>
        <Field label="URL da imagem">
          <input className={inputCls} value={f.image_url} onChange={(e) => setF({ ...f, image_url: e.target.value })} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Categoria">
            <select className={inputCls} value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })}>
              {WEAPON_CATEGORIES.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </Field>
          <Field label="Exército">
            <select className={inputCls} value={f.army ?? ""} onChange={(e) => setF({ ...f, army: e.target.value || null })}>
              <option value="">—</option>
              {WEAPON_ARMIES.map((a) => (
                <option key={a}>{a}</option>
              ))}
            </select>
          </Field>
          <Field label="Classe" hint="Vazio = pendente de classificação.">
            <select className={inputCls} value={f.combat_class ?? ""} onChange={(e) => setF({ ...f, combat_class: e.target.value || null })}>
              <option value="">Pendente</option>
              {COMBAT_CLASSES.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </Field>
          <Field label="Ordem">
            <input type="number" className={inputCls} value={f.sort_order} onChange={(e) => setF({ ...f, sort_order: e.target.value })} />
          </Field>
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={f.is_active} onChange={(e) => setF({ ...f, is_active: e.target.checked })} /> Ativa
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

function WeaponUsagePanel({ registered, onRegister }: { registered: any[]; onRegister: (dod: string) => void }) {
  const fetchUsage = useServerFn(listWeaponUsage);
  const [open, setOpen] = useState(false);
  const q = useQuery({ queryKey: ["admin-weapon-usage"], queryFn: () => fetchUsage({}), enabled: open, retry: false });
  const byDod = new Map(registered.map((w) => [w.dod_name.trim().toLowerCase(), w]));
  return (
    <section className="rounded border border-slate-800 p-4 space-y-3">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-slate-100">Armas encontradas nos logs</h2>
          <p className="text-xs text-slate-400">Consulta somente leitura dos nomes técnicos exatamente como aparecem nos eventos. Nada é cadastrado automaticamente.</p>
        </div>
        {!open && <Button size="sm" variant="outline" onClick={() => setOpen(true)}>Consultar logs</Button>}
      </div>
      {open && q.isPending && <p className="text-sm text-slate-400">Lendo eventos...</p>}
      {q.isError && <p className="text-sm text-red-300">{(q.error as Error).message}</p>}
      {q.data && q.data.length === 0 && <p className="text-sm text-slate-400">Nenhuma arma encontrada nos eventos.</p>}
      {q.data && q.data.length > 0 && (
        <AdminTable head={<tr><Th>Nome no log</Th><Th>Ocorrências</Th><Th>Cadastro</Th><Th>Ações</Th></tr>}>
          {q.data.map((r) => {
            const w = byDod.get(r.nome_no_log.trim().toLowerCase());
            return (
              <Tr key={r.nome_no_log}>
                <Td className="font-mono">{r.nome_no_log}</Td>
                <Td className="font-mono">{r.ocorrencias.toLocaleString("pt-BR")}</Td>
                <Td>{w ? (w.is_active ? <StatusBadge tone="success">{w.dea_name}</StatusBadge> : <StatusBadge>Inativa</StatusBadge>) : <span className="text-slate-500">Sem cadastro</span>}</Td>
                <Td>{!w && <Button size="sm" variant="outline" onClick={() => onRegister(r.nome_no_log)}>Cadastrar</Button>}</Td>
              </Tr>
            );
          })}
        </AdminTable>
      )}
    </section>
  );
}
