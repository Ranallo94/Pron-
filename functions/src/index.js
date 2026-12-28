/**
 * Funzioni server di Pronò!. Scrivono i dati che nessun client può scrivere (vedi firebase/firestore.rules).
 */
import { initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { onDocumentWritten } from 'firebase-functions/v2/firestore';
import { ricalcola } from './ricalcola.js';

initializeApp();

/** A ogni modifica dei risultati ufficiali ricalcola la classifica. Una sola istanza: i calcoli non si accavallano. */
export const ricalcolaClassifica = onDocumentWritten(
  { document: 'competizioni/{c}/risultati/ufficiali', region: 'europe-west8', maxInstances: 1, concurrency: 1, memory: '256MiB' },
  (evento) => ricalcola(getFirestore(), evento.params.c),
);
