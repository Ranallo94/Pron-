/**
 * Classifica di un torneo di tennis a tabellone, dalle schede salvate e dai risultati ufficiali.
 * Funzione pura, usata sia dall'importazione degli archivi sia dalla funzione server che ricalcola
 * le competizioni dal vivo: stesse regole, stessa forma del risultato.
 */
import { calcolaPunteggioTotale } from './punteggi.js';

// Id dei bonus nei documenti → id nel motore
const BONUS_MOTORE = { most_aces: 'aces', most_breaks: 'breaks', most_tiebreaks: 'tiebreaks' };

/** Da { R128: { R128_01: {vincitore, set} } } alla forma del motore ({ …: {vincitore, dettaglio} }). */
function bracketMotore(bracket) {
  const out = {};
  for (const [turno, partite] of Object.entries(bracket || {})) {
    for (const [mid, m] of Object.entries(partite || {})) {
      if (m && m.vincitore) (out[turno] ||= {})[mid] = { vincitore: m.vincitore, dettaglio: m.set ?? null };
    }
  }
  return out;
}

function bonusMotore(bonus) {
  const out = {};
  for (const [k, v] of Object.entries(bonus || {})) if (BONUS_MOTORE[k] && v) out[BONUS_MOTORE[k]] = v;
  return out;
}

const confronta = (a = [], b = []) => {
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const d = (b[i] ?? 0) - (a[i] ?? 0);
    if (d !== 0) return d;
  }
  return 0;
};

/**
 * @param {object} p
 * @param {Array<{sid:string, nickname:string, dati:{bracket?:object, bonus?:object}}>} p.schede
 * @param {{bracket?:object, bonus?:object}} p.risultati
 * @param {object} p.descrittore  descrittore del motore (wimbledino, medusino…)
 * @param {string[]} [p.annullati]  giocatori sostituiti dopo la chiusura
 * @returns voci ordinate per punti e spareggio, con `posizione` (parità perfetta = stessa posizione)
 */
export function classificaTennis({ schede, risultati, descrittore, annullati = [] }) {
  const reale = { bracketDoc: bracketMotore(risultati?.bracket), bonus: bonusMotore(risultati?.bonus), annullati };
  const voci = schede.map(({ sid, nickname, dati }) => {
    const r = calcolaPunteggioTotale({
      pronostico: { bracketDoc: bracketMotore(dati?.bracket), bonus: bonusMotore(dati?.bonus) },
      risultato: reale,
      descrittoreTorneo: descrittore,
    });
    const bd = r.breakdown.bracketDoc || { esiti: 0, dettaglio: 0, dettagliEsatti: 0, perTurno: {} };
    const bo = r.breakdown.bonus || { totale: 0, indovinati: 0 };
    return {
      sid, nickname, totale: r.totale, spareggio: r.spareggio,
      dettaglio: {
        esiti: { punti: bd.esiti },
        set: { punti: bd.dettaglio, corretti: bd.dettagliEsatti },
        bonus: { punti: bo.totale ?? 0, corretti: bo.indovinati ?? 0 },
      },
      perTurno: bd.perTurno,
      posizione: 0,
    };
  });
  voci.sort((a, b) => (b.totale - a.totale) || confronta(a.spareggio, b.spareggio));
  voci.forEach((v, i) => {
    const prec = voci[i - 1];
    const pari = prec && prec.totale === v.totale && confronta(prec.spareggio, v.spareggio) === 0;
    v.posizione = pari ? prec.posizione : i + 1;
  });
  return voci;
}
