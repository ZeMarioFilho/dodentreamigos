import { useEffect, useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight } from "lucide-react";
import streetBg from "@/assets/retrospectiva-rua.jpg";
import { fetchPublicPlayers } from "@/lib/dea/players.queries";
import { rememberedPlayer } from "@/lib/dea/retrospectiva.queries";
import { GROUP_SLUG, RETRO_YEAR, bannerVisible, playerSlug } from "@/lib/dea/retrospectiva.rules";

/** Convite da retrospectiva no topo da página principal; some sozinho depois de RETRO_BANNER_UNTIL. */
export function RetroBanner() {
  // Decidido no navegador: a página pode ter sido montada no servidor em outro dia.
  const [show, setShow] = useState(false);
  const [me, setMe] = useState<string | null>(null);
  useEffect(() => {
    setShow(bannerVisible(new Date()));
    setMe(rememberedPlayer());
  }, []);
  const players = useQuery({
    queryKey: ["public-players"],
    queryFn: fetchPublicPlayers,
    enabled: show && !!me,
  });
  const mine = useMemo(() => {
    const people = (players.data ?? []).map((p) => ({ id: p.id, name: p.identity.name }));
    const person = people.find((p) => p.id === me);
    return person ? { name: person.name, slug: playerSlug(person, people) } : null;
  }, [players.data, me]);

  if (!show) return null;
  const ano = String(RETRO_YEAR);
  const cta =
    "inline-flex min-h-12 items-center justify-center gap-2 rounded-sm bg-burnt-red px-7 font-display text-xl tracking-wide text-off-white transition-colors hover:bg-burnt-red/85";
  const second =
    "inline-flex min-h-12 items-center justify-center px-3 font-semibold text-off-white underline underline-offset-4 hover:text-sand";
  return (
    <section
      aria-labelledby="retro-titulo"
      className="relative overflow-hidden border-b border-border"
    >
      <img
        src={streetBg}
        alt=""
        className="absolute inset-0 h-full w-full object-cover object-[60%_35%]"
      />
      <div className="absolute inset-0 bg-gradient-to-t from-coal via-coal/75 to-coal/20 md:bg-gradient-to-r" />
      <div className="relative mx-auto max-w-7xl px-4 pb-8 pt-28 sm:px-6 md:py-16 lg:px-8">
        <h2 id="retro-titulo" className="max-w-xl text-5xl leading-none md:text-6xl">
          {mine
            ? `${mine.name}, seu ${RETRO_YEAR} está pronto`
            : `Seu ${RETRO_YEAR} no DEA está pronto`}
        </h2>
        <p className="mt-4 max-w-md text-lg text-sand">
          Suas kills, sua arma, seus rivais e a sua melhor noite do ano.
        </p>
        <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-2">
          {mine ? (
            <Link
              to="/retrospectiva/$ano/$jogador"
              params={{ ano, jogador: mine.slug }}
              className={cta}
            >
              Ver minha retrospectiva <ArrowRight className="h-5 w-5" aria-hidden="true" />
            </Link>
          ) : (
            <Link to="/retrospectiva" className={cta}>
              Ver minha retrospectiva <ArrowRight className="h-5 w-5" aria-hidden="true" />
            </Link>
          )}
          <Link
            to="/retrospectiva/$ano/$jogador"
            params={{ ano, jogador: GROUP_SLUG }}
            className={second}
          >
            O ano do grupo
          </Link>
          {mine && (
            <Link to="/retrospectiva" className={second}>
              Não sou eu
            </Link>
          )}
        </div>
      </div>
    </section>
  );
}
