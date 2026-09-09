import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/_authenticated/admin/")({
  component: AdminHome,
});

function AdminHome() {
  return (
    <div className="max-w-2xl">
      <h1 className="text-2xl font-semibold">Painel Administrativo DEA</h1>
      <p className="mt-2 text-sm text-slate-400">
        Esta área é protegida: exige sessão autenticada e permissão de
        administrador validada no servidor.
      </p>

      <div className="mt-6 rounded-lg border border-slate-800 bg-slate-900 p-4">
        <h2 className="text-sm font-semibold text-slate-200">Status</h2>
        <ul className="mt-2 space-y-1 text-sm text-slate-400">
          <li>Autenticação: sessão Supabase ativa</li>
          <li>Autorização: verificada no servidor</li>
          <li>Operações administrativas: ainda não habilitadas</li>
        </ul>
      </div>
    </div>
  );
}
