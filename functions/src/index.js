/**
 * Funzioni server di Pronò!. Scrivono i dati che nessun client può scrivere (vedi firebase/firestore.rules).
 */
import { initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { getAuth } from 'firebase-admin/auth';
import { getMessaging } from 'firebase-admin/messaging';
import { onSchedule } from 'firebase-functions/v2/scheduler';
import { onDocumentWritten } from 'firebase-functions/v2/firestore';
import { HttpsError, onCall } from 'firebase-functions/v2/https';
import { eliminaAccount } from './elimina.js';
import { avvisa, promemoria, suCompetizione, suIscrizione } from './notifiche.js';
import { ricalcola } from './ricalcola.js';

initializeApp();

/** A ogni modifica dei risultati ufficiali ricalcola la classifica. Una sola istanza: i calcoli non si accavallano. */
export const ricalcolaClassifica = onDocumentWritten(
  { document: 'competizioni/{c}/risultati/ufficiali', region: 'europe-west8', maxInstances: 1, concurrency: 1, memory: '256MiB' },
  (evento) => ricalcola(getFirestore(), evento.params.c),
);

/** L'utente cancella il proprio account. Serve un accesso recente: un telefono lasciato aperto non basta. */
export const elimina = onCall({ region: 'europe-west8', maxInstances: 2 }, async (richiesta) => {
  const uid = richiesta.auth?.uid;
  if (!uid) throw new HttpsError('unauthenticated', 'Devi accedere.');
  if (Date.now() / 1000 - richiesta.auth.token.auth_time > 10 * 60) {
    throw new HttpsError('failed-precondition', 'accesso-non-recente');
  }
  const db = getFirestore();
  const competizioni = await eliminaAccount(db, getAuth(), uid);
  await Promise.all(competizioni.map(c => ricalcola(db, c)));
  return { ok: true };
});

// ── Notifiche push ─────────────────────────────────────────────────────────

/** Spedisce (solo dati: a mostrarla pensa il service worker) e restituisce i recapiti non più validi. */
async function invia(tokens, { titolo, testo, url, tag = '' }) {
  const morti = [];
  for (let i = 0; i < tokens.length; i += 500) {
    const gruppo = tokens.slice(i, i + 500);
    const esito = await getMessaging().sendEachForMulticast({
      tokens: gruppo, data: { titolo, testo, url, tag }, webpush: { headers: { Urgency: 'high', TTL: '86400' } },
    });
    esito.responses.forEach((r, j) => {
      if (['messaging/registration-token-not-registered', 'messaging/invalid-registration-token'].includes(r.error?.code)) morti.push(gruppo[j]);
    });
  }
  return morti;
}

/** Chi ha il claim `owner`: in Beta gli utenti sono pochi, si possono scorrere. */
async function proprietari() {
  const uids = [];
  let pagina;
  do {
    pagina = await getAuth().listUsers(1000, pagina?.pageToken);
    uids.push(...pagina.users.filter(u => u.customClaims?.owner).map(u => u.uid));
  } while (pagina.pageToken);
  return uids;
}

const EUROPA = { region: 'europe-west8', maxInstances: 2 };

export const avvisoIscrizione = onDocumentWritten({ ...EUROPA, document: 'competizioni/{c}/iscrizioni/{uid}' },
  (e) => suIscrizione(getFirestore(), invia, e.params.c, e.params.uid, e.data.before.data(), e.data.after.data(), proprietari));

export const avvisoApertura = onDocumentWritten({ ...EUROPA, document: 'competizioni/{c}' },
  (e) => suCompetizione(getFirestore(), invia, e.params.c, e.data.before.data(), e.data.after.data()));

export const avvisoScadenza = onSchedule({ region: 'europe-west1', schedule: 'every 60 minutes', maxInstances: 1 },
  () => promemoria(getFirestore(), invia));

export const provaNotifica = onCall(EUROPA, async (richiesta) => {
  const uid = richiesta.auth?.uid;
  if (!uid) throw new HttpsError('unauthenticated', 'Devi accedere.');
  return { inviati: await avvisa(getFirestore(), invia, [uid], { titolo: 'Pronò!', testo: 'Le notifiche funzionano.', url: '/impostazioni', tag: 'prova' }) };
});
