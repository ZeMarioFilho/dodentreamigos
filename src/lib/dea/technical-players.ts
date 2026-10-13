/**
 * Entidades técnicas presentes nos logs que NÃO são jogadores do DEA.
 * Escopo atual: somente o espectador de gravação "SourceTV".
 * Jogadores reais sem UserID continuam sendo importados normalmente.
 */
const TECHNICAL_PLAYER_NAMES = new Set(["sourcetv"]);

export function isTechnicalPlayerName(name: string | null | undefined): boolean {
  if (!name) return false;
  return TECHNICAL_PLAYER_NAMES.has(name.trim().toLowerCase());
}
