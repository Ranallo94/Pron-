/**
 * Importazione di Formulito (stagione F1 2026) in Pronò! come ARCHIVIO: una sola competizione con dentro i GP.
 *
 *   node scripts/importa/formulito.mjs                 → scrive il pacchetto in scripts/importa/out/
 *   node scripts/importa/formulito.mjs --emulatore     → lo carica nell'emulatore Firestore
 *   node scripts/importa/formulito.mjs --produzione    → lo carica nel progetto vero (GOOGLE_APPLICATION_CREDENTIALS)
 *
 * Legge l'export fatto con `esporta-formulito.js` e i file f1_db_*.json dalla cartella Formulito.
 * PRIVACY: dei partecipanti entrano solo nickname e casco. Niente contatti né dati di pagamento.
 * PUNTEGGI: ogni GP si ricalcola col motore di Pronò! e si confronta con la classifica salvata dal sito.
 * CLASSIFICA DI STAGIONE: punti totali sui GP; a parità ori, argenti e bronzi.
 */
import { readFileSync, readdirSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { calcolaPunteggioTotale, formulito, formulitoSprint } from '../../engine/index.js';
import { toIso, confrontaSpareggio, leggiEnvLocale, caricaPacchetto } from './comune.mjs';

export const ID = 'formulito-2026';
const MIN_ARRIVO_REALE = 10; // come nel sito: sotto, il GP non è concluso

const ordine = (o) => (Array.isArray(o) ? o.map(x => x || null) : []);

/** Dal documento di Formulito alla forma del motore. */
const perMotore = (d) => ({
  ordinamenti: { qualifica: ordine(d?.qualifica?.griglia), gara: ordine(d?.gara?.arrivo), sprint: d?.sprint?.top8 ? ordine(d.sprint.top8) : undefined },
  bonus: d?.gara?.bonus || {},
});

/** Posizioni con pari merito: per punti e spareggio. */
function posiziona(voci) {
  voci.sort((a, b) => (b.punti - a.punti) || confrontaSpareggio(a.spareggio, b.spareggio) || a.nickname.localeCompare(b.nickname, 'it'));
  voci.forEach((v, i) => {
    const p = voci[i - 1];
    v.pos = p && p.punti === v.punti && confrontaSpareggio(p.spareggio, v.spareggio) === 0 ? p.pos : i + 1;
  });
  return voci;
}

/**
 * Funzione PURA: niente file né rete.
 * @param {object} exp  export di esporta-formulito.js
 * @param {Record<string, object>} db  per ogni GP il suo f1_db_*.json
 */
export function trasformaFormulito(exp, db, registro = []) {
  const part = exp.partecipanti || {};
  const gpOrdinati = Object.entries(exp.competizioni || {}).sort(([, a], [, b]) => a.info.ordine - b.info.ordine);

  const storici = {};
  const schede = {};
  const risultati = {};
  const scadenze = {};
  const gp = [];
  const stagione = new Map();
  const diversi = [];
  let uguali = 0;

  for (const [gpId, c] of gpOrdinati) {
    const ris = c.risultati || {};
    if (ordine(ris.gara?.arrivo).filter(Boolean).length < MIN_ARRIVO_REALE) continue;
    const dati = db[gpId];
    if (!dati) throw new Error(`Manca il file del GP ${gpId}`);
    const sprint = c.info.sprint === true;
    const inizio = dati.sessioni?.qualifica?.data ?? null;
    scadenze[gpId] = (sprint ? dati.sessioni?.sprint?.data : null) ?? inizio;

    const righe = [];
    for (const [sid, pr] of Object.entries(c.pronostici || {})) {
      if (!part[sid] || !ordine(pr.gara?.arrivo).some(Boolean)) continue;
      const nickname = part[sid].nickname || 'Anonimo';
      storici[sid] = { nickname, ...(exp.caschi?.[sid] ? { casco: exp.caschi[sid] } : {}) };
      schede[`${sid}__${gpId}`] = {
        uid: sid, schedaId: gpId, visibile: true, aggiornatoIl: toIso(pr.updatedAt),
        dati: { qualifica: pr.qualifica || {}, gara: pr.gara || {}, ...(sprint && pr.sprint ? { sprint: pr.sprint } : {}) },
      };
      const r = calcolaPunteggioTotale({ pronostico: perMotore(pr), risultato: perMotore(ris), descrittoreTorneo: sprint ? formulitoSprint : formulito });
      righe.push({
        sid, nickname, punti: r.totale, spareggio: r.spareggio,
        dettaglio: Object.fromEntries(Object.entries(r.breakdown).map(([k, v]) => [k, v.totale])),
      });
      const sito = (c.classifica_snapshot?.partecipanti || []).find(x => x.id === sid);
      if (sito) { if (sito.totale === r.totale) uguali++; else diversi.push({ gp: gpId, nickname, motore: r.totale, sito: sito.totale }); }
    }
    posiziona(righe);

    for (const v of righe) {
      const s = stagione.get(v.sid) || { sid: v.sid, nickname: v.nickname, totale: 0, oro: 0, argento: 0, bronzo: 0, giocati: 0 };
      s.totale += v.punti; s.giocati++;
      if (v.pos <= 3 && v.punti > 0) s[['oro', 'argento', 'bronzo'][v.pos - 1]]++;
      stagione.set(v.sid, s);
    }

    // Scuderie (coppie): somma dei punti dei due, solo se complete
    const punti = Object.fromEntries(righe.map(v => [v.sid, v.punti]));
    const scuderie = Object.values(c.scuderie || {})
      .filter(s => (s.membri || []).length === 2 && s.membri.every(m => storici[m]))
      .map(s => ({ nome: s.nome, membri: s.membri, punti: s.membri.reduce((t, m) => t + (punti[m] || 0), 0) }))
      .sort((a, b) => b.punti - a.punti || a.nome.localeCompare(b.nome, 'it'));

    gp.push({
      id: gpId, nome: c.info.nome, nomeEsteso: c.info.nomeEsteso, sprint, data: dati.sessioni?.gara?.data ?? inizio,
      ordine: c.info.ordine, circuito: c.info.circuito ?? null, scuderie: Object.keys(c.scuderie || {}).length > 0,
      sessioni: dati.sessioni || {}, bonus: dati.bonus || [],
      // Edizioni speciali (es. Kimi al GP del Messico): tema grafico ed etichetta, dal registro di Formulito
      ...Object.fromEntries(['tema', 'edizione'].map(k => [k, registro.find(r => r.id === gpId)?.[k]]).filter(([, v]) => v)),
      piloti: Object.fromEntries(Object.entries(dati.piloti).map(([p, x]) => [p, { nome: x.nome, cognome: x.cognome, team: x.team, colore: x.colore || '' }])),
    });
    risultati[gpId] = {
      qualifica: ris.qualifica || {}, gara: ris.gara || {}, ...(sprint ? { sprint: ris.sprint || {} } : {}),
      classifica: righe, scuderie, aggiornatoIl: toIso(ris.updatedAt),
    };
  }

  const voci = [...stagione.values()].map(s => ({
    sid: s.sid, nickname: s.nickname, totale: s.totale, spareggio: [s.totale, s.oro, s.argento, s.bronzo],
    dettaglio: { oro: { punti: s.oro }, argento: { punti: s.argento }, bronzo: { punti: s.bronzo }, gp: { punti: s.giocati } },
    posizione: 0,
  }));
  voci.sort((a, b) => confrontaSpareggio(a.spareggio, b.spareggio) || a.nickname.localeCompare(b.nickname, 'it'));
  voci.forEach((v, i) => {
    const p = voci[i - 1];
    v.posizione = p && confrontaSpareggio(p.spareggio, v.spareggio) === 0 ? p.posizione : i + 1;
  });

  const competizione = {
    nome: 'Formulito 2026', categoria: 'sport', sport: 'Formula 1', formato: 'ordinamento',
    stato: 'conclusa', iscrizione: 'approvazione', visibilita: 'pubblica', archivio: true,
    descrizione: `${gp.length} Gran Premi · qualifiche, gara e bonus`,
    dataInizio: gp[0]?.data?.slice(0, 10) ?? null, dataFine: gp.at(-1)?.data?.slice(0, 10) ?? null,
    tema: { sfondo: '#0d0d0f', superficie: '#1a1a1d', superficie2: '#222226', bordo: '#333338', accento: '#e10600', suAccento: '#ffffff', secondario: '#c9a227', testo: '#f2f2f0', muto: '#9a9a9f' },
    descrittore: {
      tipo: 'f1-stagione',
      gp,
      regolamento: {
        punteggi: {
          qualifica: formulito.tabellaPunti.ordinamenti.qualifica,
          gara: formulito.tabellaPunti.ordinamenti.gara,
          sprint: formulitoSprint.tabellaPunti.ordinamenti.sprint,
          bonus_ciascuno: formulito.tabellaPunti.bonus[0].punti,
        },
        criteri_spareggio: ['Vincitore della gara indovinato', 'Pole indovinata', 'Numero di bonus indovinati'],
      },
    },
    scadenze,
    numeri: { partecipanti: Object.keys(storici).length, schede: Object.keys(schede).length },
    creataDa: 'importazione',
  };

  return {
    id: ID,
    competizione, storici, schede, risultati,
    classifiche: { finale: { voci, fonte: 'ricalcolata-dal-motore', aggiornataIl: toIso(exp._meta?.timestamp) } },
    _stat: { gp: gp.length, partecipanti: Object.keys(storici).length, schede: Object.keys(schede).length, confrontoConSito: { uguali, diversi } },
  };
}

async function main() {
  const args = process.argv.slice(2);
  const radice = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
  const dir = process.env.PRONO_SATELLITI_DIR || leggiEnvLocale(radice).PRONO_SATELLITI_DIR;
  if (!dir) { console.error('PRONO_SATELLITI_DIR non impostata (env o .env.local).'); process.exit(1); }
  const cartella = join(dir, 'Formulito');
  const ultimo = readdirSync(cartella).filter(f => /^esportazione_formulito_.*\.json$/.test(f)).sort().pop();
  if (!ultimo) { console.error(`Nessun esportazione_formulito_*.json in ${cartella}`); process.exit(1); }
  const exp = JSON.parse(readFileSync(join(cartella, ultimo), 'utf8'));
  const db = Object.fromEntries(Object.entries(exp.competizioni).map(([id, c]) =>
    [id, JSON.parse(readFileSync(join(cartella, c.info.dbFile), 'utf8'))]));
  const { COMPETIZIONI } = await import(pathToFileURL(join(cartella, 'js', 'competizioni.js')).href);
  const pacchetto = trasformaFormulito(exp, db, COMPETIZIONI);
  console.log(`Export: ${ultimo}`);
  console.log(JSON.stringify(pacchetto._stat, null, 1));

  const out = join(radice, 'scripts', 'importa', 'out');
  mkdirSync(out, { recursive: true });
  writeFileSync(join(out, `${ID}.json`), JSON.stringify(pacchetto));

  if (args.includes('--emulatore')) {
    console.log(`Caricati ${await caricaPacchetto(pacchetto, { emulatore: true, progetto: 'demo-prono' })} documenti nell'emulatore.`);
  } else if (args.includes('--produzione')) {
    const progetto = process.env.PRONO_FIREBASE_PROJECT || leggiEnvLocale(radice).VITE_FIREBASE_PROJECT_ID;
    console.log(`Caricati ${await caricaPacchetto(pacchetto, { emulatore: false, progetto })} documenti su ${progetto}.`);
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main().catch(e => { console.error(e); process.exit(1); });
