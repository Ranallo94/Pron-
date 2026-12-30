import { test } from 'node:test';
import assert from 'node:assert/strict';
import { primaIPreferiti } from '../src/ordine.ts';

const tornei = [{ n: 'Mondialito', s: 'calcio' }, { n: 'Wimbledino', s: 'tennis' }, { n: 'Formulito', s: 'f1' }, { n: 'Medusino', s: 'tennis' }];
const nomi = l => l.map(t => t.n);

test('gli sport preferiti vanno in cima e non sparisce nessun torneo', () => {
  assert.deepEqual(nomi(primaIPreferiti(tornei, ['tennis'], t => t.s)), ['Wimbledino', 'Medusino', 'Mondialito', 'Formulito']);
});

test('senza preferenze, o mentre si leggono, l\'ordine resta com\'è', () => {
  assert.deepEqual(nomi(primaIPreferiti(tornei, [], t => t.s)), nomi(tornei));
  assert.deepEqual(nomi(primaIPreferiti(tornei, null, t => t.s)), nomi(tornei));
});
