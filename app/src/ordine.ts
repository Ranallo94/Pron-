/** Gli sport preferiti cambiano solo l'ordine: nessun torneo va nascosto. */
export function primaIPreferiti<T>(lista: T[], preferiti: readonly string[] | null, sportDiVoce: (v: T) => string): T[] {
  const peso = (v: T) => (preferiti?.includes(sportDiVoce(v)) ? 0 : 1);
  return [...lista].sort((a, b) => peso(a) - peso(b));
}
