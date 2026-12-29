/**
 * Chi riceve quale avviso (functions/src/notifiche.js), contro l'emulatore e senza spedire nulla.
 */
import { test, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { initializeApp } from 'firebase-admin/app';
import { getFirestore, Timestamp } from 'firebase-admin/firestore';
import { promemoria, suCompetizione, suIscrizione } from '../../functions/src/notifiche.js';

process.env.FIRESTORE_EMULATOR_HOST ??= '127.0.0.1:8080';
let db;
let spediti;
const invia = async (tokens, m) => { spediti.push({ tokens: [...tokens].sort(), ...m }); return tokens.filter(t => t === 'morto'); };
const proprietari = async () => ['capo'];
const ORA = Date.parse('2027-01-16T12:00:00Z');

before(async () => {
  initializeApp({ projectId: 'demo-prono-notifiche' });
  db = getFirestore();
  await db.recursiveDelete(db.collection('competizioni'));
  await db.doc('competizioni/c1').set({ nome: 'Cangurito', stato: 'pronostici_aperti', scadenze: { principale: Timestamp.fromMillis(ORA + 13 * 3600e3) } });
  for (const u of ['capo', 'anna', 'bruno', 'carla']) await db.doc(`utenti/${u}/dispositivi/d`).set({ token: `t-${u}` });
  await db.doc('utenti/anna/dispositivi/vecchio').set({ token: 'morto' });
  await db.doc('profili/bruno').set({ nickname: 'Bruno' });
  for (const u of ['anna', 'bruno']) await db.doc(`competizioni/c1/iscrizioni/${u}`).set({ stato: 'approvato' });
  await db.doc('competizioni/c1/iscrizioni/carla').set({ stato: 'in_attesa' });
  await db.doc('competizioni/c1/schede/bruno__principale').set({ uid: 'bruno' });
});
beforeEach(() => { spediti = []; });

test('richiesta nuova: avvisa gli amministratori, non chi l\'ha fatta', async () => {
  await suIscrizione(db, invia, 'c1', 'bruno', undefined, { stato: 'in_attesa' }, proprietari);
  assert.deepEqual(spediti[0].tokens, ['t-capo']);
  assert.match(spediti[0].testo, /Bruno/);
});

test('approvazione: avvisa l\'interessato e cancella i recapiti morti', async () => {
  await suIscrizione(db, invia, 'c1', 'anna', { stato: 'in_attesa' }, { stato: 'approvato' }, proprietari);
  assert.deepEqual(spediti[0].tokens, ['morto', 't-anna']);
  assert.equal((await db.doc('utenti/anna/dispositivi/vecchio').get()).exists, false);
});

test('nessun cambio di stato o iscrizione cancellata: silenzio', async () => {
  await suIscrizione(db, invia, 'c1', 'anna', { stato: 'approvato' }, { stato: 'approvato' }, proprietari);
  await suIscrizione(db, invia, 'c1', 'anna', { stato: 'approvato' }, undefined, proprietari);
  assert.equal(spediti.length, 0);
});

test('apertura dei pronostici: solo agli approvati, e solo al passaggio', async () => {
  const dopo = { nome: 'Cangurito', stato: 'pronostici_aperti' };
  await suCompetizione(db, invia, 'c1', { stato: 'iscrizioni_aperte' }, dopo);
  assert.deepEqual(spediti[0].tokens, ['t-anna', 't-bruno']);
  await suCompetizione(db, invia, 'c1', dopo, dopo);
  assert.equal(spediti.length, 1);
});

test('promemoria: a chi non ha la scheda, una volta sola', async () => {
  assert.equal(await promemoria(db, invia, ORA - 48 * 3600e3), 0);
  await promemoria(db, invia, ORA);
  await promemoria(db, invia, ORA + 3600e3);
  assert.equal(spediti.length, 1);
  assert.deepEqual(spediti[0].tokens, ['t-anna']);
});
