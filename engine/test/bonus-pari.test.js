import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calcolaPunteggioBonus } from '../bonus.js';

const def = [{ id: 'gommaLunga', tipo: 'identico', punti: 5 }];

test('pari merito: vale il valore indicato e ciascuno dei pari', () => {
  const reale = { gommaLunga: 'p04', gommaLungaPari: ['p01', 'p15'] };
  for (const scelto of ['p04', 'p01', 'p15']) assert.equal(calcolaPunteggioBonus({ gommaLunga: scelto }, reale, def).totale, 5, scelto);
  assert.equal(calcolaPunteggioBonus({ gommaLunga: 'p02' }, reale, def).totale, 0);
});

test('senza elenco dei pari vale solo il valore esatto', () => {
  assert.equal(calcolaPunteggioBonus({ gommaLunga: 'p01' }, { gommaLunga: 'p04' }, def).totale, 0);
});
