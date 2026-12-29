import { useEffect, useMemo, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Users } from "lucide-react";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { fetchPublicPlayers } from "@/lib/dea/players.queries";
import { fetchRetroGroup, rememberPlayer, rememberedPlayer } from "@/lib/dea/retrospectiva.queries";
import { GROUP_SLUG, RETRO_YEAR, count, playerSlug } from "@/lib/dea/retrospectiva.rules";

const TITLE = `Retrospectiva ${RETRO_YEAR} | DEA — DOD Entre Amigos`;
const DESC = `Escolha seu nome e veja o seu ano de ${RETRO_YEAR} no DEA.`;

export const Route = createFileRoute("/retrospectiva/")({
  component: Picker,
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESC },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESC },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
});

function Picker() {
  const navigate = useNavigate();
  const players = useQuery({ queryKey: ["public-players"], queryFn: fetchPublicPlayers });
  const group = useQuery({
    queryKey: ["retro-group", RETRO_YEAR],
    queryFn: () => fetchRetroGroup(RETRO_YEAR),
    staleTime: 300_000,
  });
  const [me, setMe] = useState<string | null>(null);
  const [remember, setRemember] = useState(true);
  useEffect(() => setMe(rememberedPlayer()), []);

  const people = useMemo(
    () => (players.data ?? []).map((p) => ({ id: p.id, name: p.identity.name })),
    [players.data],
  );
  const list = useMemo(() => {
    const nights = new Map((group.data?.players ?? []).map((p) => [p.player_id, p.nights]));
    return people
      .filter((p) => nights.has(p.id))
      .map((p) => ({ ...p, nights: nights.get(p.id)! }))
      .sort(
        (a, b) =>
          Number(b.id === me) - Number(a.id === me) || a.name.localeCompare(b.name, "pt-BR"),
      );
  }, [people, group.data, me]);

  const pick = (id: string, name: string) => {
    rememberPlayer(remember ? id : null);
    navigate({
      to: "/retrospectiva/$ano/$jogador",
      params: { ano: String(RETRO_YEAR), jogador: playerSlug({ id, name }, people) },
    });
  };

  return (
    <div className="flex min-h-screen flex-col bg-coal">
      <Navbar />
      <main className="mx-auto w-full max-w-2xl flex-grow px-4 pb-20 pt-28">
        <h1 className="text-5xl sm:text-6xl">Quem é você?</h1>
        <p className="mb-8 mt-3 text-sand">
          Escolha seu nome para ver o seu {RETRO_YEAR} no DEA. Não precisa de senha.
        </p>

        {(players.isError || group.isError) && (
          <p className="text-heat-bad">
            Não foi possível carregar a lista agora. Tente de novo em instantes.
          </p>
        )}
        {!group.isError && !players.isError && (!group.data || !players.data) && (
          <p className="text-muted-foreground">Carregando os jogadores...</p>
        )}

        <ul className="grid gap-2 sm:grid-cols-2">
          {list.map((p) => (
            <li key={p.id}>
              <button
                type="button"
                onClick={() => pick(p.id, p.name)}
                className={`flex min-h-12 w-full items-center justify-between gap-3 rounded-sm px-4 text-left font-semibold text-off-white transition-colors ${p.id === me ? "bg-burnt-red hover:bg-burnt-red/85" : "bg-olive-drab hover:bg-military-green"}`}
              >
                <span className="truncate">{p.name}</span>
                <span
                  className={`shrink-0 text-sm font-medium ${p.id === me ? "text-off-white" : "text-sand"}`}
                >
                  {count(p.nights, "noite", "noites")}
                </span>
              </button>
            </li>
          ))}
        </ul>

        {list.length > 0 && (
          <label className="mt-5 flex min-h-11 w-fit cursor-pointer items-center gap-3 text-off-white">
            <input
              type="checkbox"
              checked={remember}
              onChange={(e) => setRemember(e.target.checked)}
              className="h-5 w-5 accent-[#96260f]"
            />
            Lembrar de mim neste aparelho
          </label>
        )}

        <Link
          to="/retrospectiva/$ano/$jogador"
          params={{ ano: String(RETRO_YEAR), jogador: GROUP_SLUG }}
          className="mt-8 flex min-h-16 items-center gap-4 rounded-sm border border-sand/40 px-5 text-off-white transition-colors hover:bg-white/5"
        >
          <Users className="h-6 w-6 shrink-0 text-sand" aria-hidden="true" />
          <span className="flex-1">
            <span className="block font-semibold">O ano do grupo</span>
            <span className="block text-sm text-sand">O {RETRO_YEAR} do DEA inteiro</span>
          </span>
          <ArrowRight className="h-5 w-5 shrink-0" aria-hidden="true" />
        </Link>
      </main>
      <Footer />
    </div>
  );
}
