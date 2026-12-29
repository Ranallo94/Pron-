/**
 * Crea (o aggiorna) la competizione dal vivo "Australian Open 2027", singolare maschile.
 *
 *   node scripts/competizioni/crea-australian-open.mjs --emulatore --finto        → tabellone finto, per le prove
 *   node scripts/competizioni/crea-australian-open.mjs --produzione               → senza sorteggio: solo iscrizioni
 *   node scripts/competizioni/crea-australian-open.mjs --produzione --sorteggio f.json  → carica il sorteggio e apre i pronostici
 *
 * Il file del sorteggio ha la stessa forma del vecchio usopen_db.json: { giocatori, draw_R128 }.
 * Per --produzione serve GOOGLE_APPLICATION_CREDENTIALS. Aggiorna solo il documento della competizione:
 * iscrizioni e schede restano come sono.
 */
import { readFileSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { medusino, turniKO } from '../../engine/index.js';
import { leggiEnvLocale } from '../importa/comune.mjs';

export const ID = 'australian-open-2027';
/** Inizio del tabellone principale: 17 gennaio 2027, 11:00 a Melbourne = 00:00 UTC. */
export const CHIUSURA = '2027-01-17T00:00:00Z';

const NOMI_TURNI = { R128: '1º turno', R64: '2º turno', R32: '3º turno', R16: 'Ottavi', QF: 'Quarti', SF: 'Semifinali', F: 'Finale' };

/** Sorteggio inventato (Giocatore 1…128), solo per provare l'app. */
export function sorteggioFinto() {
  const giocatori = {};
  for (let i = 1; i <= 128; i++) {
    giocatori[`p${String(i).padStart(3, '0')}`] = { nome: `Giocatore ${i}`, seed: i <= 32 ? i : null, naz: '', rank: i };
  }
  const draw_R128 = Array.from({ length: 64 }, (_, i) => ({
    id: `R128_${String(i + 1).padStart(2, '0')}`,
    slotA: `p${String(i + 1).padStart(3, '0')}`,
    slotB: `p${String(128 - i).padStart(3, '0')}`,
  }));
  return { giocatori, draw_R128 };
}

/** Documento della competizione. `sorteggio` assente = si aprono solo le iscrizioni. */
export function documento(sorteggio) {
  const draw = sorteggio?.draw_R128 || [];
  if (sorteggio) {
    const ids = draw.flatMap(m => [m.slotA, m.slotB]);
    if (draw.length !== 64 || new Set(ids).size !== 128 || ids.some(id => !sorteggio.giocatori?.[id])) {
      throw new Error('Sorteggio non valido: servono 64 partite con 128 giocatori diversi, tutti presenti in "giocatori".');
    }
  }
  const giocatori = Object.fromEntries(Object.entries(sorteggio?.giocatori || {}).map(([id, g]) =>
    [id, { nome: g.nome, seed: g.seed ?? null, naz: g.naz || '', rank: g.rank ?? null }]));
  return {
    // Il nome di gioco è "Cangurito" (come Wimbledino e Medusino): niente marchi nel nome
    nome: 'Cangurito 2027',
    categoria: 'sport',
    sport: 'tennis',
    formato: 'tabellone',
    punteggio: 'medusino',
    stato: sorteggio ? 'pronostici_aperti' : 'iscrizioni_aperte',
    iscrizione: 'approvazione',
    visibilita: 'pubblica',
    archivio: false,
    pronosticiAperti: Boolean(sorteggio),
    descrizione: 'Melbourne · tennis, singolare maschile',
    dataInizio: '2027-01-17',
    dataFine: '2027-01-31',
    tema: { sfondo: '#0a3d85', superficie: '#1253a8', superficie2: '#1763c4', bordo: '#3a82da', accento: '#ffd12e', suAccento: '#04213f', secondario: '#3fd0f5', testo: '#ffffff', muto: '#bfe0ff' },
    descrittore: {
      tipo: 'tennis-ko',
      giocatori,
      turni: turniKO(128).map(t => ({ ...t, nome: NOMI_TURNI[t.id] })),
      draw,
      bonus: [
        { id: 'most_aces', label: 'Tennista con più ace' },
        { id: 'most_breaks', label: 'Tennista con più break ottenuti' },
        { id: 'most_tiebreaks', label: 'Tennista con più tie-break vinti' },
      ],
      regolamento: {
        punteggi: {
          esiti_per_turno: medusino.tabellaPunti.bracket.esiti,
          set_esatti_per_turno: medusino.tabellaPunti.bracket.dettaglio,
          bonus_statistici_ciascuno: medusino.tabellaPunti.bonus[0].punti,
        },
        criteri_spareggio: ['Campione indovinato', 'Finalisti indovinati', 'Semifinalisti indovinati', 'Quarti indovinati',
          'Risultati in set esatti', 'Bonus statistici indovinati'],
      },
    },
    scadenze: { principale: CHIUSURA },
    creataDa: 'script',
  };
}

async function main() {
  const args = process.argv.slice(2);
  const emulatore = args.includes('--emulatore');
  if (!emulatore && !args.includes('--produzione')) {
    console.error('Indica --emulatore oppure --produzione.'); process.exit(1);
  }
  if (!emulatore && args.includes('--finto')) { console.error('Il sorteggio finto non va in produzione.'); process.exit(1); }
  const i = args.indexOf('--sorteggio');
  const sorteggio = args.includes('--finto') ? sorteggioFinto() : i >= 0 ? JSON.parse(readFileSync(args[i + 1], 'utf8')) : null;
  const radice = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
  const progetto = emulatore ? 'demo-prono' : leggiEnvLocale(radice).VITE_FIREBASE_PROJECT_ID;

  const { initializeApp, applicationDefault } = await import('firebase-admin/app');
  const { getFirestore, Timestamp } = await import('firebase-admin/firestore');
  if (emulatore) process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8080';
  initializeApp(emulatore ? { projectId: progetto } : { projectId: progetto, credential: applicationDefault() });
  const ref = getFirestore().doc(`competizioni/${ID}`);
  const prima = await ref.get();
  if (prima.exists && !sorteggio && prima.data().descrittore?.draw?.length) {
    console.error('La competizione ha già un sorteggio: senza --sorteggio lo cancellerei. Non faccio nulla.'); process.exit(1);
  }
  const d = documento(sorteggio);
  await ref.set({
    ...d,
    scadenze: { principale: Timestamp.fromDate(new Date(d.scadenze.principale)) },
    creataIl: prima.data()?.creataIl ?? Timestamp.now(),
  });
  console.log(`${prima.exists ? 'Aggiornata' : 'Creata'} ${ID} su ${progetto}: ${d.stato}.`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main().catch(e => { console.error(e); process.exit(1); });
