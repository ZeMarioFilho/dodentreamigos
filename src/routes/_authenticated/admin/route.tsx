import { createFileRoute, Outlet, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Loader2 } from "lucide-react";
import { getAdminAccess } from "@/lib/admin/auth.functions";
import { AdminLayout } from "@/components/admin/AdminLayout";

export const Route = createFileRoute("/_authenticated/admin")({
  component: AdminGate,
});

function AdminGate() {
  const fetchAccess = useServerFn(getAdminAccess);
  const { data, isPending, isError } = useQuery({
    queryKey: ["admin-access"],
    queryFn: () => fetchAccess({}),
    retry: false,
  });

  if (isPending) {
    return (
      <div className="flex min-h-svh items-center justify-center bg-slate-950 text-slate-300">
        <Loader2 className="mr-2 size-5 animate-spin" />
        Verificando acesso...
      </div>
    );
  }

  if (isError || !data?.isAdmin) {
    return (
      <div className="flex min-h-svh items-center justify-center bg-slate-950 px-4">
        <div className="max-w-sm text-center">
          <h1 className="text-lg font-semibold text-slate-100">Acesso negado</h1>
          <p className="mt-2 text-sm text-slate-400">
            Sua conta não tem permissão para acessar esta área.
          </p>
          <Link
            to="/"
            className="mt-6 inline-flex items-center justify-center rounded-md border border-slate-700 px-4 py-2 text-sm text-slate-200 hover:bg-slate-800"
          >
            Voltar ao site
          </Link>
        </div>
      </div>
    );
  }

  return (
    <AdminLayout>
      <Outlet />
    </AdminLayout>
  );
}
