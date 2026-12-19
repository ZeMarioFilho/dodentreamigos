import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  listMapsAdmin,
  updateMapEditorial,
  listMapImages,
  saveMapImage,
  deleteMapImage,
} from "@/lib/admin/cadastros.functions";
import { MAP_IMAGE_TYPES, MAP_SIZE_LABEL } from "@/lib/admin/cadastros";
import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import { AdminTable, Th, Td, Tr } from "@/components/admin/AdminTable";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { AdminModal, Field, ReadOnly, inputCls } from "@/components/admin/AdminModal";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_authenticated/admin/mapas")({
  head: () => ({ meta: [
    { title: "Mapas — DEA Admin" }, { name: "description", content: "Cadastro e consulta administrativa dos mapas do DEA." },
    { property: "og:title", content: "Mapas — DEA Admin" }, { property: "og:description", content: "Cadastro e consulta administrativa dos mapas do DEA." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }),
  component: MapasPage,
});

const TYPE_LABEL: Record<string, string> = { dod: "DOD", ww2: "WW2", current: "Atual" };
const PAGE = 15;

function MapasPage() {
  const fetchMaps = useServerFn(listMapsAdmin);
  const q = useQuery({ queryKey: ["admin-maps"], queryFn: () => fetchMaps({}), retry: false });
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const [editing, setEditing] = useState<any | null>(null);
  const filtered = useMemo(() => {
    const s = search.trim().toLowerCase();
    return (q.data || []).filter((m: any) => !s || [m.code, m.name, m.dea_name].some((v) => v?.toLowerCase().includes(s)));
  }, [q.data, search]);
  const pages = Math.max(1, Math.ceil(filtered.length / PAGE));
  const rows = filtered.slice(page * PAGE, page * PAGE + PAGE);

  return (
    <div className="max-w-6xl space-y-5">
      <AdminPageHeader
        title="Cadastro de Mapas"
        description="Nome de apresentação do mapa no DEA (ex.: 415vire B6 → Vire), descrição e galeria de imagens (DOD, WW2 e atual). O nome técnico usado nos logs é preservado."
      />
      <input
        className={`${inputCls} max-w-sm`}
        placeholder="Buscar mapa"
        value={search}
        onChange={(e) => {
          setSearch(e.target.value);
          setPage(0);
        }}
      />
      {q.isPending && <p className="text-sm text-slate-400">Carregando mapas...</p>}
      {q.isError && <p className="text-sm text-red-300">{(q.error as Error).message}</p>}
      {q.data && filtered.length === 0 && <p className="text-sm text-slate-400">Nenhum mapa encontrado.</p>}
      {rows.length > 0 && (
        <>
          <AdminTable
            head={
              <tr>
                <Th>Código</Th>
                <Th>Nome DOD</Th>
                <Th>Nome DEA</Th>
                <Th>Bandeiras</Th>
                <Th>Tam.</Th>
                <Th>Imagens</Th>
                <Th>Status</Th>
                <Th>Ações</Th>
              </tr>
            }
          >
            {rows.map((m: any) => (
              <Tr key={m.id}>
                <Td className="font-mono text-slate-400">{m.code}</Td>
                <Td>{m.name}</Td>
                <Td>{m.dea_name || "—"}</Td>
                <Td className="font-mono text-xs">
                  {[1, 2, 3, 4].some((n) => m[`flags_${n}`] != null)
                    ? [1, 2, 3, 4].map((n) => m[`flags_${n}`] ?? 0).join(" / ")
                    : "—"}
                  {m.is_tnt && " · TNT"}
                  {m.is_night && " · Noite"}
                </Td>
                <Td>{m.size ?? "—"}</Td>
                <Td>{m.map_images?.length ?? 0}</Td>
                <Td>{m.is_active === false ? <StatusBadge>Inativo</StatusBadge> : <StatusBadge tone="success">Ativo</StatusBadge>}</Td>
                <Td>
                  <Button size="sm" variant="outline" onClick={() => setEditing(m)}>
                    Editar
                  </Button>
                </Td>
              </Tr>
            ))}
          </AdminTable>
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>
              Mostrando {page * PAGE + 1}–{Math.min(filtered.length, (page + 1) * PAGE)} de {filtered.length}
            </span>
            <div className="flex gap-2">
              <Button size="sm" variant="outline" disabled={page === 0} onClick={() => setPage(page - 1)}>Anterior</Button>
              <Button size="sm" variant="outline" disabled={page >= pages - 1} onClick={() => setPage(page + 1)}>Próxima</Button>
            </div>
          </div>
        </>
      )}
      {editing && <MapEditor map={editing} onClose={() => setEditing(null)} />}
    </div>
  );
}

function MapEditor({ map, onClose }: { map: any; onClose: () => void }) {
  const qc = useQueryClient();
  const save = useServerFn(updateMapEditorial);
  const [deaName, setDeaName] = useState(map.dea_name ?? "");
  const [desc, setDesc] = useState(map.description ?? "");
  const [active, setActive] = useState(map.is_active !== false);
  const [flags, setFlags] = useState<string[]>([1, 2, 3, 4].map((n) => (map[`flags_${n}`] ?? "").toString()));
  const [tnt, setTnt] = useState(map.is_tnt === true);
  const [night, setNight] = useState(map.is_night === true);
  const [size, setSize] = useState<string>(map.size ? String(map.size) : "");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit() {
    setBusy(true);
    setErr(null);
    try {
      // Bandeiras: campo vazio = não cadastrado; se alguma contagem for preenchida, as vazias viram 0.
      const anyFlag = flags.some((f) => f.trim() !== "");
      const flagVal = (f: string) => (anyFlag ? Math.max(0, Number.parseInt(f, 10) || 0) : null);
      await save({
        data: {
          id: map.id,
          dea_name: deaName,
          description: desc,
          is_active: active,
          flags_1: flagVal(flags[0] ?? ""),
          flags_2: flagVal(flags[1] ?? ""),
          flags_3: flagVal(flags[2] ?? ""),
          flags_4: flagVal(flags[3] ?? ""),
          is_tnt: tnt,
          is_night: night,
          size: size ? (Number(size) as 1 | 2 | 3) : null,
        },
      });
      await qc.invalidateQueries({ queryKey: ["admin-maps"] });
      onClose();
    } catch (e: any) {
      setErr(e?.message || "Falha ao salvar.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <AdminModal title={`Editar mapa — ${map.name}`} onClose={onClose} wide>
      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-3">
          <ReadOnly label="Código" value={map.code} />
          <ReadOnly label="Nome DOD" value={map.name} />
          <div className="space-y-1">
            <span className="text-[11px] uppercase tracking-wider text-slate-400">Bandeiras por valor</span>
            <div className="grid grid-cols-4 gap-2">
              {flags.map((f, i) => (
                <label key={i} className="text-[11px] text-slate-400">
                  de {i + 1}
                  <input
                    type="number"
                    min={0}
                    max={20}
                    className={inputCls}
                    value={f}
                    onChange={(e) => setFlags(flags.map((v, j) => (j === i ? e.target.value : v)))}
                  />
                </label>
              ))}
            </div>
            <span className="block text-[11px] text-slate-500">Quantas bandeiras de 1, 2, 3 e 4 pontos. Deixe tudo vazio se não souber.</span>
          </div>
          <Field label="Tamanho">
            <select className={inputCls} value={size} onChange={(e) => setSize(e.target.value)}>
              <option value="">Não informado</option>
              {[1, 2, 3].map((n) => (
                <option key={n} value={n}>{n} — {MAP_SIZE_LABEL[n]}</option>
              ))}
            </select>
          </Field>
          <div className="flex gap-6 text-sm">
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={tnt} onChange={(e) => setTnt(e.target.checked)} /> Mapa de TNT
            </label>
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={night} onChange={(e) => setNight(e.target.checked)} /> Mapa à noite
            </label>
          </div>
        </div>
        <div className="space-y-3">
          <Field label="Nome DEA" hint="Se vazio, o site usa o nome DOD.">
            <input className={inputCls} value={deaName} onChange={(e) => setDeaName(e.target.value)} />
          </Field>
          <Field label="Descrição">
            <textarea className={inputCls} rows={3} value={desc} onChange={(e) => setDesc(e.target.value)} />
          </Field>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} /> Ativo
          </label>
        </div>
      </div>
      {err && <p className="mt-3 text-sm text-red-300">{err}</p>}
      <div className="mt-4 flex justify-end gap-2">
        <Button variant="ghost" onClick={onClose}>Fechar</Button>
        <Button onClick={submit} disabled={busy}>{busy ? "Salvando..." : "Salvar mapa"}</Button>
      </div>
      <MapImages mapId={map.id} />
    </AdminModal>
  );
}

function MapImages({ mapId }: { mapId: string }) {
  const qc = useQueryClient();
  const fetchImgs = useServerFn(listMapImages);
  const save = useServerFn(saveMapImage);
  const del = useServerFn(deleteMapImage);
  const key = ["admin-map-images", mapId];
  const q = useQuery({ queryKey: key, queryFn: () => fetchImgs({ data: { mapId } }), retry: false });
  const blank = { image_type: "dod", image_url: "", title: "", description: "", sort_order: 0, is_primary: false, is_active: true };
  const [form, setForm] = useState<any>(blank);
  const [err, setErr] = useState<string | null>(null);

  async function persist(row: any) {
    setErr(null);
    try {
      await save({
        data: {
          ...(row.id ? { id: row.id } : {}),
          map_id: mapId,
          image_type: row.image_type,
          image_url: row.image_url,
          title: row.title ?? null,
          description: row.description ?? null,
          sort_order: Number(row.sort_order) || 0,
          is_primary: Boolean(row.is_primary),
          is_active: row.is_active !== false,
        },
      });
      await qc.invalidateQueries({ queryKey: key });
      await qc.invalidateQueries({ queryKey: ["admin-maps"] });
      setForm(blank);
    } catch (e: any) {
      setErr(e?.message || "Falha ao salvar imagem.");
    }
  }

  async function remove(id: string) {
    if (!window.confirm("Remover esta imagem do mapa? Esta ação não pode ser desfeita.")) return;
    try {
      await del({ data: { id } });
      await qc.invalidateQueries({ queryKey: key });
      await qc.invalidateQueries({ queryKey: ["admin-maps"] });
    } catch (e: any) {
      setErr(e?.message || "Falha ao remover.");
    }
  }

  return (
    <div className="mt-6 border-t border-slate-800 pt-4">
      <h3 className="mb-3 text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-400">Imagens do mapa</h3>
      <div className="grid gap-2 sm:grid-cols-6">
        <select className={inputCls} value={form.image_type} onChange={(e) => setForm({ ...form, image_type: e.target.value })}>
          {MAP_IMAGE_TYPES.map((t) => (
            <option key={t} value={t}>{TYPE_LABEL[t]}</option>
          ))}
        </select>
        <input className={`${inputCls} sm:col-span-2`} placeholder="URL da imagem" value={form.image_url} onChange={(e) => setForm({ ...form, image_url: e.target.value })} />
        <input className={inputCls} placeholder="Título" value={form.title ?? ""} onChange={(e) => setForm({ ...form, title: e.target.value })} />
        <input type="number" className={inputCls} placeholder="Ordem" value={form.sort_order} onChange={(e) => setForm({ ...form, sort_order: e.target.value })} />
        <Button size="sm" onClick={() => persist(form)}>{form.id ? "Salvar" : "Adicionar"}</Button>
        <textarea className={`${inputCls} sm:col-span-6`} rows={2} placeholder="Descrição" value={form.description ?? ""} onChange={(e) => setForm({ ...form, description: e.target.value })} />
      </div>
      {err && <p className="mt-2 text-sm text-red-300">{err}</p>}
      {q.isPending && <p className="mt-3 text-xs text-slate-400">Carregando imagens...</p>}
      {q.data?.length === 0 && <p className="mt-3 text-xs text-slate-400">Nenhuma imagem cadastrada.</p>}
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        {(q.data || []).map((img: any) => (
          <div key={img.id} className="rounded border border-slate-800 p-2">
            <img src={img.image_url} alt={img.title || "Imagem do mapa"} className="h-28 w-full rounded bg-slate-800 object-cover" />
            <div className="mt-2 flex flex-wrap items-center gap-1">
              <StatusBadge tone="info">{TYPE_LABEL[img.image_type]}</StatusBadge>
              {img.is_primary && <StatusBadge tone="success">Principal</StatusBadge>}
              {!img.is_active && <StatusBadge>Inativa</StatusBadge>}
              <span className="text-[11px] text-slate-500">ordem {img.sort_order}</span>
            </div>
            <p className="mt-1 truncate text-xs text-slate-200">{img.title || "—"}</p>
            <div className="mt-2 flex flex-wrap gap-3 text-xs text-slate-300">
              <button className="underline" onClick={() => setForm(img)}>editar</button>
              {!img.is_primary && <button className="underline" onClick={() => persist({ ...img, is_primary: true })}>definir principal</button>}
              <button className="underline" onClick={() => persist({ ...img, is_active: !img.is_active })}>{img.is_active ? "desativar" : "ativar"}</button>
              <button className="text-red-300 underline" onClick={() => remove(img.id)}>remover</button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
