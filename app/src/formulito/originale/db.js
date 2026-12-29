// Versione di Pronò! dell'accesso ai dati di Formulito: tutto in sola lettura, dall'archivio già caricato.
import { competizioneAttuale } from './competizioni.js';

let dati = { gp: {}, caschi: {}, partecipanti: [], leggiScheda: async () => null };

/**
 * @param {object} d
 * @param {Record<string, object>} d.gp  per ogni GP il documento dei risultati (con classifica e scuderie)
 * @param {Record<string, object>} d.caschi
 * @param {{id:string, nome:string}[]} d.partecipanti
 * @param {(gpId:string, sid:string)=>Promise<object|null>} d.leggiScheda
 */
export function impostaDati(d) { dati = d; }

const copia = (v) => (v === undefined ? {} : JSON.parse(JSON.stringify(v)));

function classificaDi(gpId) {
  return (dati.gp[gpId]?.classifica || []).map(v => ({
    id: v.sid, nome: v.nickname, totale: v.punti, breakdown: v.dettaglio, spareggio: v.spareggio || [],
  }));
}
function risultatiDi(gpId) {
  const r = dati.gp[gpId] || {};
  return { qualifica: copia(r.qualifica), gara: copia(r.gara), ...(r.sprint ? { sprint: copia(r.sprint) } : {}), updatedAt: r.aggiornatoIl };
}
const subito = (cb, valore) => { queueMicrotask(() => cb(valore())); return () => {}; };

export const getClassifica = async () => classificaDi(competizioneAttuale());
export const onClassificaSnapshot = (cb) => { const id = competizioneAttuale(); return subito(cb, () => classificaDi(id)); };
export const getClassificaUpdatedAt = async () => dati.gp[competizioneAttuale()]?.aggiornatoIl?.toDate?.() ?? null;
export const getRisultati = async () => risultatiDi(competizioneAttuale());
export const onRisultatiSnapshot = (cb) => { const id = competizioneAttuale(); return subito(cb, () => risultatiDi(id)); };
export const getPronostici = async (sid) => (sid ? dati.leggiScheda(competizioneAttuale(), sid) : null);
export const getDatiCompetizione = async (gpId, sid) => ({
  classifica: classificaDi(gpId), risultati: risultatiDi(gpId), pronostico: sid ? await dati.leggiScheda(gpId, sid) : null,
});

export const onScuderieSnapshot = (cb) => {
  const id = competizioneAttuale();
  return subito(cb, () => (dati.gp[id]?.scuderie || []).map(s => ({ id: s.membri[0], nome: s.nome, membri: s.membri, invitato: null })));
};
export const onElencoSnapshot = (cb) => subito(cb, () => dati.partecipanti);
export const getCaschi = async () => dati.caschi;

// Archivio: nessuna scrittura
const chiuso = async () => { throw new Error('Competizione conclusa: non si può più modificare.'); };
export const saveCasco = chiuso;
export const creaScuderia = chiuso;
export const rinominaScuderia = chiuso;
export const invitaInScuderia = chiuso;
export const accettaInvito = chiuso;
export const rifiutaInvito = chiuso;
export const esciDaScuderia = chiuso;
export const eliminaScuderia = chiuso;
