import { useEffect, useMemo, type ReactNode } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { StoryShell } from "@/components/retrospectiva/StoryKit";
import { playerStories } from "@/components/retrospectiva/playerStories";
import { groupStories } from "@/components/retrospectiva/groupStories";
import { fetchPublicPlayers } from "@/lib/dea/players.queries";
import { fetchRetroGroup, fetchRetroPlayer } from "@/lib/dea/retrospectiva.queries";
import {
  GROUP_SLUG,
  findBySlug,
  partialNote,
  playerSlug,
  validYear,
} from "@/lib/dea/retrospectiva.rules";

export const Route = createFileRoute("/retrospectiva/$ano/$jogador")({
  component: RetroPage,
  head: ({ params }) => {
    const title =
      params.jogador === GROUP_SLUG
        ? `O ano do grupo | Retrospectiva DEA ${params.ano}`
        : `Retrospectiva DEA ${params.ano}`;
    const description = `O ano de ${params.ano} no DEA em números: kills, arma, rivais, dupla e a melhor noite.`;
    return {
      meta: [
        { title },
        { name: "description", content: description },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:type", content: "website" },
        { name: "twitter:card", content: "summary" },
      ],
    };
  },
});

function RetroPage() {
  const { ano, jogador } = Route.useParams();
  const navigate = useNavigate();
  const year = validYear(ano);
  const isGroup = jogador === GROUP_SLUG;
  const players = useQuery({ queryKey: ["public-players"], queryFn: fetchPublicPlayers });
  const group = useQuery({
    queryKey: ["retro-group", year],
    queryFn: () => fetchRetroGroup(year!),
    enabled: year !== null,
    staleTime: 300_000,
  });
  const people = useMemo(
    () => (players.data ?? []).map((p) => ({ id: p.id, name: p.identity.name })),
    [players.data],
  );
  const person = isGroup ? undefined : findBySlug(jogador, people);
  const detail = useQuery({
    queryKey: ["retro-player", person?.id, year],
    queryFn: () => fetchRetroPlayer(person!.id, year!),
    enabled: year !== null && !!person,
    staleTime: 300_000,
  });

  const stories = useMemo(() => {
    if (!group.data) return null;
    const names = new Map(people.map((p) => [p.id, p.name]));
    const note = partialNote(group.data, new Date());
    if (isGroup)
      return players.data
        ? groupStories({
            group: group.data,
            names,
            note,
            path: `/retrospectiva/${year}/${GROUP_SLUG}`,
          })
        : null;
    if (!person || !detail.data) return null;
    return playerStories({
      data: detail.data,
      group: group.data,
      name: person.name,
      names,
      note,
      path: `/retrospectiva/${year}/${playerSlug(person, people)}`,
    });
  }, [group.data, detail.data, people, players.data, person, isGroup, year]);

  useEffect(() => {
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "";
    };
  }, []);

  if (year === null) return <Notice>Essa retrospectiva não existe.</Notice>;
  if (players.isError || group.isError || detail.isError)
    return (
      <Notice>Não foi possível abrir a retrospectiva agora. Tente de novo em instantes.</Notice>
    );
  if (players.data && !isGroup && !person) return <Notice>Jogador não encontrado.</Notice>;
  if (!stories) return <Notice>Abrindo a retrospectiva...</Notice>;
  if (stories.length === 0)
    return (
      <Notice>
        {isGroup
          ? `Ainda não há noites de ${year}.`
          : `${person?.name} não jogou nenhuma noite em ${year}.`}
      </Notice>
    );
  return (
    <StoryShell
      key={`${year}-${jogador}`}
      stories={stories}
      who={isGroup ? "O grupo" : person!.name}
      year={year}
      onExit={() => navigate({ to: "/retrospectiva" })}
    />
  );
}

function Notice({ children }: { children: ReactNode }) {
  return (
    <main
      className="fixed inset-0 grid place-content-center gap-5 bg-coal px-6 text-center"
      aria-live="polite"
    >
      <p className="text-lg text-off-white">{children}</p>
      <Link
        to="/retrospectiva"
        className="inline-flex min-h-11 items-center justify-center font-semibold text-sand underline underline-offset-4"
      >
        Escolher jogador
      </Link>
    </main>
  );
}
