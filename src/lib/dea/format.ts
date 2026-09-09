export function formatDuration(seconds?: number | null): string {
  if (seconds === null || seconds === undefined) return "Não disponível";
  if (seconds < 60) return `${seconds}s`;
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}min ${s}s`;
}

export function resultLabel(winner?: string | null): string {
  if (winner === "allies") return "Vitória Allies";
  if (winner === "axis") return "Vitória Axis";
  if (winner === "draw") return "Empate";
  return "Não determinado";
}

export function resultColor(winner?: string | null): string {
  if (winner === "allies") return "text-emerald-500";
  if (winner === "axis") return "text-rose-500";
  if (winner === "draw") return "text-amber-500";
  return "text-muted-foreground";
}

export function participationLabel(result?: string | null): string {
  switch (result) {
    case "win":
      return "Vitória";
    case "loss":
      return "Derrota";
    case "draw":
      return "Empate";
    default:
      return "Não determinado";
  }
}

export function participationColor(result?: string | null): string {
  switch (result) {
    case "win":
      return "text-emerald-500";
    case "loss":
      return "text-rose-500";
    case "draw":
      return "text-amber-500";
    default:
      return "text-muted-foreground";
  }
}

export function teamLabel(team?: string | null): string {
  if (!team || team === "unknown") return "Não determinado";
  return team.charAt(0).toUpperCase() + team.slice(1);
}
