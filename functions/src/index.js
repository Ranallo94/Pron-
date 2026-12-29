/**
 * Funzioni server di Pronò!. Scrivono i dati che nessun client può scrivere (vedi firebase/firestore.rules).
 */
import { initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { getAuth } from 'firebase-admin/auth';
import { onDocumentWritten } from 'firebase-functions/v2/firestore';
import { HttpsError, onCall } from 'firebase-functions/v2/https';
import { eliminaAccount } from './elimina.js';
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
