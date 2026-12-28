import { test } from 'node:test';
import assert from 'node:assert/strict';
import { documento, sorteggioFinto, CHIUSURA } from './crea-australian-open.mjs';

test('senza sorteggio si aprono solo le iscrizioni', () => {
  const d = documento(null);
  assert.equal(d.stato, 'iscrizioni_aperte');
  assert.equal(d.pronosticiAperti, false);
  assert.deepEqual(d.descrittore.draw, []);
});

test('con il sorteggio si aprono i pronostici, che chiudono all\'inizio del torneo', () => {
  const d = documento(sorteggioFinto());
  assert.equal(d.stato, 'pronostici_aperti');
  assert.equal(d.descrittore.draw.length, 64);
  assert.equal(d.scadenze.principale, CHIUSURA);
});

test('un sorteggio con un giocatore ripetuto o mancante è rifiutato', () => {
  const s = sorteggioFinto();
  s.draw_R128[0].slotB = s.draw_R128[0].slotA;
  assert.throws(() => documento(s), /Sorteggio non valido/);
});
