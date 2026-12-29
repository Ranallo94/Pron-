/**
 * La cancellazione dell'account (functions/src/elimina.js) contro l'emulatore: toglie TUTTO ciò che è
 * dell'utente e NIENTE di ciò che è degli altri. Usa un progetto a parte, per non disturbare i test delle regole.
 */
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { eliminaAccount } from '../../functions/src/elimina.js';

process.env.FIRESTORE_EMULATOR_HOST ??= '127.0.0.1:8080';
let db;
const cancellati = [];
const auth = { deleteUser: async (uid) => { cancellati.push(uid); } };

const DOCUMENTI = (u) => [
  `profili/${u}`, `nicknames/nick-${u}`, `utenti/${u}`, `utenti/${u}/leghe/l1`, `abbonamenti/${u}`,
  `competizioni/c1/iscrizioni/${u}`, `competizioni/c1/schede/${u}__principale`, `competizioni/c1/miei/${u}`,
  `competizioni/c1/abbinamenti/storico-${u}`, `competizioni/c1/admins/${u}`, `leghe/l1/membri/${u}`,
];

before(async () => {
  initializeApp({ projectId: 'demo-prono-elimina' });
  db = getFirestore();
  await db.doc('competizioni/c1').set({ nome: 'Prova' });
  await db.doc('leghe/l1').set({ nome: 'Lega' });
  for (const u of ['via', 'resta']) for (const p of DOCUMENTI(u)) await db.doc(p).set({ uid: u });
});

test('toglie tutto ciò che è dell\'utente, e l\'accesso', async () => {
  const conScheda = await eliminaAccount(db, auth, 'via');
  assert.deepEqual(conScheda, ['c1']);
  assert.deepEqual(cancellati, ['via']);
  for (const p of DOCUMENTI('via')) assert.equal((await db.doc(p).get()).exists, false, p);
});

test('non tocca i dati degli altri né la competizione', async () => {
  for (const p of DOCUMENTI('resta')) assert.equal((await db.doc(p).get()).exists, true, p);
  assert.equal((await db.doc('competizioni/c1').get()).exists, true);
});

test('senza uid non fa nulla', async () => {
  await assert.rejects(() => eliminaAccount(db, auth, ''));
});
