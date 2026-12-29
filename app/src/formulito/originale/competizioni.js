// Versione di Pronò! del registro dei Gran Premi di Formulito: l'elenco arriva dall'archivio, non dal codice.
let elenco = [];
let attuale = null;

/** @param {object[]} gp  i Gran Premi del descrittore della competizione */
export function impostaGranPremi(gp) {
  elenco = gp.map((g, i) => ({ ...g, ordine: g.ordine ?? i + 1, dbFile: g.id }));
  if (!elenco.some(c => c.id === attuale)) attuale = elenco.at(-1)?.id ?? null;
}

export const getCompetizioni = () => [...elenco].sort((a, b) => a.ordine - b.ordine);
export const getCompetizione = (id) => elenco.find(c => c.id === id) || getCompetizioni()[0];
export const competizioneAttuale = () => attuale;
export function setCompetizioneAttuale(id) {
  if (!elenco.some(c => c.id === id) || id === attuale) return false;
  attuale = id;
  return true;
}
export const haScuderie = (id = attuale) => getCompetizione(id).scuderie === true;
export const haSprint = (id = attuale) => getCompetizione(id).sprint === true;
export const edizioneSpeciale = (id) => { const c = getCompetizione(id); return c.tema ? c : null; };

/** Il "file del GP" di Formulito (piloti, sessioni), ricostruito dall'archivio. */
export function datiEvento(id) {
  const c = getCompetizione(id);
  return { evento: c.nomeEsteso, piloti: c.piloti, sessioni: c.sessioni || {}, bonus: c.bonus || [] };
}
