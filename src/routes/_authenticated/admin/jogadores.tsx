import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { listPlayers, listAvatars, updatePlayerProfile, saveAvatar, listMilitaryAvatars } from "@/lib/admin/cadastros.functions";
import { AVATAR_CATEGORIES, selectableMilitaryAvatars } from "@/lib/admin/cadastros";
import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import { AdminTable, Th, Td, Tr, formatDateBR } from "@/components/admin/AdminTable";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { AdminModal, Field, ReadOnly, inputCls } from "@/components/admin/AdminModal";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_authenticated/admin/jogadores")({
  head: () => ({ meta: [
    { title: "Jogadores — DEA Admin" }, { name: "description", content: "Cadastro e consulta administrativa dos jogadores do DEA." },
    { property: "og:title", content: "Jogadores — DEA Admin" }, { property: "og:description", content: "Cadastro e consulta administrativa dos jogadores do DEA." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }),
  component: JogadoresPage,
});

const PAGE = 15;

function Avatar({ src, alt }: { src?: string | null; alt: string }) {
  return src ? (
    <img src={src} alt={alt} className="size-8 rounded-full border border-slate-700 bg-slate-800 object-cover" />
  ) : (
    <div className="flex size-8 items-center justify-center rounded-full border border-slate-700 bg-slate-800 text-[10px] text-slate-400">
      {alt.slice(0, 2).toUpperCase()}
    </div>
  );
}

function JogadoresPage() {
  const fetchPlayers = useServerFn(listPlayers);
  const q = useQuery({ queryKey: ["admin-players"], queryFn: () => fetchPlayers({}), retry: false });
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const [editing, setEditing] = useState<any | null>(null);
  const [avatarsOpen, setAvatarsOpen] = useState(false);

  const filtered = useMemo(() => {
    const s = search.trim().toLowerCase();
    return (q.data || []).filter(
      (p: any) =>
        !s || [p.nickname, p.display_name, p.dea_name, p.steam_id].some((v) => v?.toLowerCase().includes(s)),
    );
  }, [q.data, search]);
  const pages = Math.max(1, Math.ceil(filtered.length / PAGE));
  const rows = filtered.slice(page * PAGE, page * PAGE + PAGE);

  return (
    <div className="max-w-6xl space-y-5">
      <AdminPageHeader
        title="Cadastro de Jogadores"
        description="Informações de apresentação dos jogadores no site: nome DEA, imagem do perfil, avatar militar, bio e situação. A identidade técnica (Steam ID e nickname dos logs) é somente leitura e nunca é alterada aqui."
        complement="Estatísticas e histórico de partidas não são afetados por estas edições."
        actions={
          <Button variant="outline" size="sm" onClick={() => setAvatarsOpen(true)}>
            Biblioteca de imagens do perfil
          </Button>
        }
      />
      <input
        className={`${inputCls} max-w-sm`}
        placeholder="Buscar por nickname, nome ou Steam ID"
        value={search}
        onChange={(e) => {
          setSearch(e.target.value);
          setPage(0);
        }}
      />
      {q.isPending && <p className="text-sm text-slate-400">Carregando jogadores...</p>}
      {q.isError && <p className="text-sm text-red-300">{(q.error as Error).message}</p>}
      {q.data && filtered.length === 0 && <p className="text-sm text-slate-400">Nenhum jogador encontrado.</p>}
      {rows.length > 0 && (
        <>
          <AdminTable
            head={
              <tr>
                <Th>Imagem do perfil</Th>
                <Th>Nickname</Th>
                <Th>Nome DEA</Th>
                <Th>Steam ID</Th>
                <Th>Ativo</Th>
                <Th>Última partida</Th>
                <Th>Ações</Th>
              </tr>
            }
          >
            {rows.map((p: any) => (
              <Tr key={p.id}>
                <Td>
                  <Avatar src={p.player_avatars?.image_url ?? p.avatar_url} alt={p.nickname} />
                </Td>
                <Td className="font-mono">{p.nickname}</Td>
                <Td>{p.dea_name || <span className="text-slate-500">{p.display_name}</span>}</Td>
                <Td className="font-mono text-slate-400">{p.steam_id || "—"}</Td>
                <Td>
                  {p.is_active === false ? (
                    <StatusBadge>Inativo</StatusBadge>
                  ) : (
                    <StatusBadge tone="success">Ativo</StatusBadge>
                  )}
                </Td>
                <Td className="whitespace-nowrap">{formatDateBR(p.last_game)}</Td>
                <Td>
                  <Button size="sm" variant="outline" onClick={() => setEditing(p)}>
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
              <Button size="sm" variant="outline" disabled={page === 0} onClick={() => setPage(page - 1)}>
                Anterior
              </Button>
              <Button size="sm" variant="outline" disabled={page >= pages - 1} onClick={() => setPage(page + 1)}>
                Próxima
              </Button>
            </div>
          </div>
        </>
      )}
      {editing && <PlayerEditor player={editing} onClose={() => setEditing(null)} />}
      {avatarsOpen && <AvatarLibrary onClose={() => setAvatarsOpen(false)} />}
    </div>
  );
}

function useAvatars() {
  const fetchAvatars = useServerFn(listAvatars);
  return useQuery({ queryKey: ["admin-avatars"], queryFn: () => fetchAvatars({}), retry: false });
}

function PlayerEditor({ player, onClose }: { player: any; onClose: () => void }) {
  const qc = useQueryClient();
  const save = useServerFn(updatePlayerProfile);
  const avatars = useAvatars();
  const [deaName, setDeaName] = useState(player.dea_name ?? "");
  const [bio, setBio] = useState(player.bio ?? "");
  const [startYear, setStartYear] = useState<string>(player.dea_start_year ? String(player.dea_start_year) : "");
  const [active, setActive] = useState(player.is_active !== false);
  const [avatarId, setAvatarId] = useState<string | null>(player.avatar_id ?? null);
  const [picking, setPicking] = useState(false);
  const [militaryId, setMilitaryId] = useState<string | null>(player.military_avatar_id ?? null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const chosen = (avatars.data || []).find((a: any) => a.id === avatarId);

  async function submit() {
    setBusy(true);
    setErr(null);
    const year = startYear.trim() ? Number(startYear) : null;
    if (year !== null && (!Number.isInteger(year) || year < 1999 || year > 2100)) {
      setErr("Ano de início inválido (use um ano entre 1999 e 2100).");
      setBusy(false);
      return;
    }
    try {
      await save({ data: { id: player.id, dea_name: deaName, bio, dea_start_year: year, is_active: active, avatar_id: avatarId, military_avatar_id: militaryId } });
      await qc.invalidateQueries({ queryKey: ["admin-players"] });
      onClose();
    } catch (e: any) {
      setErr(e?.message || "Falha ao salvar.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <AdminModal title={`Editar jogador — ${player.nickname}`} onClose={onClose} wide>
      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-3">
          <p className="text-[11px] font-semibold uppercase tracking-widest text-slate-500">Identidade técnica</p>
          <ReadOnly label="Nickname" value={player.nickname} />
          <ReadOnly label="Nome dos logs" value={player.display_name} />
          <ReadOnly label="Steam ID" value={player.steam_id} />
        </div>
        <div className="space-y-3">
          <p className="text-[11px] font-semibold uppercase tracking-widest text-slate-500">Apresentação no site</p>
          <div className="flex items-center gap-3">
            <Avatar src={chosen?.image_url ?? player.avatar_url} alt={player.nickname} />
            <Button size="sm" variant="outline" onClick={() => setPicking(!picking)}>
              Escolher imagem do perfil
            </Button>
            {avatarId && (
              <button className="text-xs text-slate-400 underline" onClick={() => setAvatarId(null)}>
                remover
              </button>
            )}
          </div>
          <MilitaryAvatarPicker value={militaryId} onChange={setMilitaryId} />
          <Field label="Nome DEA" hint="Se vazio, o site usa o nome dos logs.">
            <input className={inputCls} value={deaName} maxLength={80} onChange={(e) => setDeaName(e.target.value)} />
          </Field>
          <Field label="Ano de início no DEA" hint="Ex.: 2006. No site aparece como “Desde 2006”.">
            <input className={inputCls} inputMode="numeric" placeholder="2006" value={startYear} maxLength={4} onChange={(e) => setStartYear(e.target.value.replace(/\D/g, ""))} />
          </Field>
          <Field label="Bio">
            <textarea className={inputCls} rows={3} value={bio} onChange={(e) => setBio(e.target.value)} />
          </Field>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} /> Ativo
          </label>
        </div>
      </div>
      {picking && (
        <div className="mt-4 rounded border border-slate-800 p-3">
          {avatars.isPending && <p className="text-xs text-slate-400">Carregando avatares...</p>}
          {avatars.data?.filter((a: any) => a.is_active).length === 0 && (
            <p className="text-xs text-slate-400">Nenhum avatar ativo na biblioteca.</p>
          )}
          {AVATAR_CATEGORIES.map((cat) => {
            const list = (avatars.data || []).filter((a: any) => a.is_active && a.category === cat);
            if (!list.length) return null;
            return (
              <div key={cat} className="mb-3">
                <p className="mb-2 text-[10px] uppercase tracking-widest text-slate-500">{cat}</p>
                <div className="flex flex-wrap gap-2">
                  {list.map((a: any) => (
                    <button
                      key={a.id}
                      type="button"
                      title={a.name}
                      onClick={() => {
                        setAvatarId(a.id);
                        setPicking(false);
                      }}
                      className={`rounded-full border-2 p-0.5 ${a.id === avatarId ? "border-emerald-400" : "border-transparent hover:border-slate-500"}`}
                    >
                      <img src={a.image_url} alt={a.name} className="size-12 rounded-full bg-slate-800" />
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
      {err && <p className="mt-3 text-sm text-red-300">{err}</p>}
      <div className="mt-4 flex justify-end gap-2">
        <Button variant="ghost" onClick={onClose}>
          Cancelar
        </Button>
        <Button onClick={submit} disabled={busy}>
          {busy ? "Salvando..." : "Salvar"}
        </Button>
      </div>
    </AdminModal>
  );
}

function AvatarLibrary({ onClose }: { onClose: () => void }) {
  const qc = useQueryClient();
  const avatars = useAvatars();
  const save = useServerFn(saveAvatar);
  const empty = { name: "", image_url: "", category: "Diversos", is_active: true, sort_order: 0 };
  const [form, setForm] = useState<any>(empty);
  const [err, setErr] = useState<string | null>(null);

  async function submit(row: any) {
    setErr(null);
    try {
      await save({ data: { ...row, sort_order: Number(row.sort_order) || 0 } });
      await qc.invalidateQueries({ queryKey: ["admin-avatars"] });
      setForm(empty);
    } catch (e: any) {
      setErr(e?.message || "Falha ao salvar avatar.");
    }
  }

  return (
    <AdminModal title="Biblioteca de imagens do perfil" onClose={onClose} wide>
      <div className="grid gap-2 sm:grid-cols-5">
        <input className={inputCls} placeholder="Nome" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        <input className={`${inputCls} sm:col-span-2`} placeholder="URL da imagem" value={form.image_url} onChange={(e) => setForm({ ...form, image_url: e.target.value })} />
        <select className={inputCls} value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
          {AVATAR_CATEGORIES.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
        <Button size="sm" onClick={() => submit(form)}>
          {form.id ? "Salvar" : "Adicionar"}
        </Button>
      </div>
      {err && <p className="mt-2 text-sm text-red-300">{err}</p>}
      <div className="mt-4 grid gap-2 sm:grid-cols-2">
        {(avatars.data || []).map((a: any) => (
          <div key={a.id} className="flex items-center gap-3 rounded border border-slate-800 p-2">
            <img src={a.image_url} alt={a.name} className="size-10 rounded-full bg-slate-800" />
            <div className="min-w-0 flex-1 text-xs">
              <div className="truncate text-slate-100">{a.name}</div>
              <div className="text-slate-500">{a.category}</div>
            </div>
            <button className="text-xs text-slate-300 underline" onClick={() => setForm(a)}>
              editar
            </button>
            <button
              className="text-xs text-slate-300 underline"
              onClick={() => submit({ ...a, is_active: !a.is_active })}
            >
              {a.is_active ? "desativar" : "ativar"}
            </button>
          </div>
        ))}
      </div>
    </AdminModal>
  );
}

function MilitaryAvatarPicker({ value, onChange }: { value: string | null; onChange: (id: string | null) => void }) {
  const fetchMil = useServerFn(listMilitaryAvatars);
  const q = useQuery({ queryKey: ["admin-military-avatars"], queryFn: () => fetchMil({}), retry: false });
  const [open, setOpen] = useState(false);
  const all = (q.data || []) as any[];
  const current = all.find((a) => a.id === value);
  const options = selectableMilitaryAvatars(all, value);
  return (
    <div className="space-y-2 rounded border border-slate-800 p-2">
      <div className="flex items-center gap-3">
        {current ? (
          <img src={current.image_url} alt={current.name} className="h-12 w-12 rounded bg-slate-800 object-cover" />
        ) : (
          <div className="flex h-12 w-12 items-center justify-center rounded bg-slate-800 text-[10px] text-slate-500">—</div>
        )}
        <div className="min-w-0 flex-1 text-xs">
          <p className="text-[11px] font-semibold uppercase tracking-widest text-slate-500">Avatar militar</p>
          <p className="truncate text-slate-200">
            {current ? `${current.name} · ${current.army} · ${current.combat_class}` : "Nenhum"}
            {current && !current.is_active && <span className="ml-1 text-amber-300">(inativo)</span>}
          </p>
        </div>
        <Button size="sm" variant="outline" onClick={() => setOpen(!open)}>{value ? "Trocar" : "Escolher"}</Button>
        {value && <button className="text-xs text-slate-400 underline" onClick={() => onChange(null)}>remover</button>}
      </div>
      {open && (
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
          {q.isPending && <p className="col-span-full text-xs text-slate-400">Carregando...</p>}
          {q.data && options.length === 0 && <p className="col-span-full text-xs text-slate-400">Nenhum avatar militar ativo cadastrado.</p>}
          {options.map((a) => (
            <button
              key={a.id}
              type="button"
              onClick={() => { onChange(a.id); setOpen(false); }}
              className={`rounded border-2 p-1 text-left ${a.id === value ? "border-emerald-400" : "border-slate-800 hover:border-slate-500"}`}
            >
              <img src={a.image_url} alt={a.name} className="aspect-square w-full rounded bg-slate-800 object-cover" />
              <p className="mt-1 truncate text-[11px] text-slate-200">{a.name}</p>
              <p className="truncate text-[10px] text-slate-400">{a.army} · {a.combat_class}</p>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
