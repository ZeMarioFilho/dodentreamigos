import type { ReactNode } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { LayoutDashboard, ShieldCheck, LogOut, Upload, RefreshCw, BarChart3 } from "lucide-react";

export function AdminHeader() {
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
      <nav className="space-y-1">
        <Link
          to="/admin"
          className="flex items-center gap-2 rounded-md px-3 py-2 text-sm text-slate-300 hover:bg-slate-800 hover:text-slate-100"
          activeProps={{ className: "bg-slate-800 text-slate-100" }}
          activeOptions={{ exact: true }}
        >
          <LayoutDashboard className="size-4" />
          Painel
        </Link>
        <Link
          to="/admin/import"
          className="flex items-center gap-2 rounded-md px-3 py-2 text-sm text-slate-300 hover:bg-slate-800 hover:text-slate-100"
          activeProps={{ className: "bg-slate-800 text-slate-100" }}
        >
          <Upload className="size-4" />
          Importação
        </Link>
        <Link
          to="/admin/rebuild"
          className="flex items-center gap-2 rounded-md px-3 py-2 text-sm text-slate-300 hover:bg-slate-800 hover:text-slate-100"
          activeProps={{ className: "bg-slate-800 text-slate-100" }}
        >
          <RefreshCw className="size-4" />
          Rebuild
        </Link>
        <Link
          to="/admin/snapshots"
          className="flex items-center gap-2 rounded-md px-3 py-2 text-sm text-slate-300 hover:bg-slate-800 hover:text-slate-100"
          activeProps={{ className: "bg-slate-800 text-slate-100" }}
        >
          <BarChart3 className="size-4" />
          Estatísticas
        </Link>
      </nav>

    </aside>
  );
}

export function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-svh bg-slate-950 text-slate-100">
      <AdminHeader />
      <div className="flex">
        <AdminSidebar />
        <main className="flex-1 p-6">{children}</main>
      </div>
    </div>
  );
}
