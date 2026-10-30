import { useState, type ReactNode } from "react";
import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import {
  LayoutDashboard,
  ShieldCheck,
  LogOut,
  Upload,
  Layers,
  RefreshCw,
  FileSearch,

  BarChart3,
  Lock,
  CalendarDays,
  Users,
  Crosshair,
  Map as MapIcon,
  Menu,
  KanbanSquare,
  ListChecks,
  X,
} from "lucide-react";

type AdminRoute =
  | "/admin"
  | "/admin/import"
  | "/admin/importacao-lote"
  | "/admin/rebuild"
  | "/admin/reprocessamento"
  | "/admin/snapshots"
  | "/admin/fechamento"
  | "/admin/fechamento-mensal"
  | "/admin/jogadores"
  | "/admin/armas"
  | "/admin/avatares-militares"
  | "/admin/mapas"
  | "/admin/melhorias"
  | "/admin/melhorias/lista";

const GROUPS: { title: string; items: { to: AdminRoute; label: string; icon: typeof Upload; exact?: boolean }[] }[] = [
  {
    title: "Operação",
    items: [
      { to: "/admin", label: "Painel", icon: LayoutDashboard, exact: true },
      { to: "/admin/import", label: "Importação", icon: Upload },
      { to: "/admin/importacao-lote", label: "Importação em Lote", icon: Layers },
      { to: "/admin/rebuild", label: "Rebuild", icon: RefreshCw },
      { to: "/admin/reprocessamento", label: "Reprocessamento", icon: FileSearch },
    ],
  },

  {
    title: "Estatísticas",
    items: [
      { to: "/admin/snapshots", label: "Consolidação", icon: BarChart3 },
      { to: "/admin/fechamento", label: "Fechamento das Noites", icon: Lock },
      { to: "/admin/fechamento-mensal", label: "Fechamento Mensal", icon: CalendarDays },
    ],
  },
  {
    title: "Cadastros",
    items: [
      { to: "/admin/jogadores", label: "Jogadores", icon: Users },
      { to: "/admin/armas", label: "Armas", icon: Crosshair },
      { to: "/admin/avatares-militares", label: "Avatares Militares", icon: ShieldCheck },
      { to: "/admin/mapas", label: "Mapas", icon: MapIcon },
    ],
  },
  {
    title: "Planejamento",
    items: [
      { to: "/admin/melhorias", label: "Painel de Melhorias", icon: KanbanSquare, exact: true },
      { to: "/admin/melhorias/lista", label: "Todas as Solicitações", icon: ListChecks },
    ],
  },
];

function AdminNav({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <nav className="space-y-4">
      {GROUPS.map((group) => (
        <div key={group.title}>
          <div className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-500">
            {group.title}
          </div>
          <div className="space-y-1">
            {group.items.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                onClick={onNavigate}
                className="flex items-center gap-2 rounded-md px-3 py-2 text-sm text-slate-300 hover:bg-slate-800 hover:text-slate-100"
                activeProps={{ className: "bg-slate-800 text-slate-100" }}
                activeOptions={{ exact: item.exact === true }}
              >
                <item.icon className="size-4 shrink-0" />
                {item.label}
              </Link>
            ))}
          </div>
        </div>
      ))}
    </nav>
  );
}

export function AdminHeader({ onOpenMenu }: { onOpenMenu?: () => void }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  async function handleSignOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  }

  return (
    <header className="flex h-14 items-center justify-between border-b border-slate-800 bg-slate-900 px-4">
      <div className="flex items-center gap-2 text-slate-100">
        <button
          type="button"
          aria-label="Abrir menu administrativo"
          onClick={onOpenMenu}
          className="-ml-1 mr-1 rounded p-1 text-slate-300 hover:bg-slate-800 md:hidden"
        >
          <Menu className="size-5" />
        </button>
        <ShieldCheck className="size-5 text-emerald-400" />
        <span className="text-sm font-semibold tracking-wide">DEA ADMIN</span>
      </div>
      <Button
        variant="ghost"
        size="sm"
        onClick={handleSignOut}
        className="text-slate-300 hover:text-slate-100"
      >
        <LogOut className="mr-2 size-4" />
        Sair
      </Button>
    </header>
  );
}

export function AdminSidebar() {
  return (
    <aside className="hidden w-56 shrink-0 border-r border-slate-800 bg-slate-900 p-3 md:block">
      <AdminNav />
    </aside>
  );
}

export function AdminLayout({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  return (
    <div className="min-h-svh overflow-x-hidden bg-slate-950 text-slate-100">
      <AdminHeader onOpenMenu={() => setOpen(true)} />
      <div className="flex">
        <AdminSidebar />
        <main className="min-w-0 flex-1 p-4 md:p-6">{children}</main>
      </div>

      {open && (
        <div className="fixed inset-0 z-50 md:hidden">
          <button
            type="button"
            aria-label="Fechar menu"
            className="absolute inset-0 bg-black/60"
            onClick={() => setOpen(false)}
          />
          <div className="absolute left-0 top-0 h-full w-64 border-r border-slate-800 bg-slate-900 p-3">
            <div className="mb-4 flex items-center justify-between">
              <span className="text-sm font-semibold text-slate-100">DEA ADMIN</span>
              <button
                type="button"
                aria-label="Fechar menu"
                onClick={() => setOpen(false)}
                className="rounded p-1 text-slate-300 hover:bg-slate-800"
              >
                <X className="size-5" />
              </button>
            </div>
            <AdminNav onNavigate={() => setOpen(false)} />
            <p className="mt-6 px-3 text-[10px] text-slate-600">{pathname}</p>
          </div>
        </div>
      )}
    </div>
  );
}
