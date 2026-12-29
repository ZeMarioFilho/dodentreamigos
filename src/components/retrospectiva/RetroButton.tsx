import { useEffect, useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { CalendarDays } from "lucide-react";
import { fetchPublicPlayers } from "@/lib/dea/players.queries";
import { rememberedPlayer } from "@/lib/dea/retrospectiva.queries";
import { RETRO_YEAR, bannerVisible, playerSlug } from "@/lib/dea/retrospectiva.rules";

const CLASS =
  "bg-burnt-red hover:bg-burnt-red/85 text-off-white px-8 py-3 rounded-sm font-display text-xl tracking-wide transition-colors border border-burnt-red flex items-center gap-2 shadow-lg";

/**
 * Botão da retrospectiva na abertura da página principal; some sozinho depois de RETRO_BANNER_UNTIL.
 * Quem já se identificou neste aparelho vai direto para o próprio ano; os demais escolhem o nome.
 */
export function RetroButton() {
  const [show] = useState(() => bannerVisible(new Date()));
  const [me, setMe] = useState<string | null>(null);
  useEffect(() => setMe(rememberedPlayer()), []);
  const players = useQuery({
    queryKey: ["public-players"],
    queryFn: fetchPublicPlayers,
    enabled: show && !!me,
  });
  const slug = useMemo(() => {
    const people = (players.data ?? []).map((p) => ({ id: p.id, name: p.identity.name }));
    const person = people.find((p) => p.id === me);
    return person ? playerSlug(person, people) : null;
  }, [players.data, me]);

  if (!show) return null;
  const label = (
    <>
      <CalendarDays className="w-5 h-5" aria-hidden="true" /> RETROSPECTIVA {RETRO_YEAR}
    </>
  );
  return slug ? (
    <Link
      to="/retrospectiva/$ano/$jogador"
      params={{ ano: String(RETRO_YEAR), jogador: slug }}
      className={CLASS}
    >
      {label}
    </Link>
  ) : (
    <Link to="/retrospectiva" className={CLASS}>
      {label}
    </Link>
  );
}
