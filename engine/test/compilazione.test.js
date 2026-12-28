import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pulisciPronostico } from '../ko.js';

// Tabellone da 4: g1-g2, g3-g4, poi finale
const primoTurno = [{ a: 'g1', b: 'g2' }, { a: 'g3', b: 'g4' }];
const completo = {
  SF: { SF_01: { vincitore: 'g1', set: '3-0' }, SF_02: { vincitore: 'g3', set: '3-1' } },
  F: { F_01: { vincitore: 'g1', set: '3-2' } },
};

test('un pronostico coerente resta com\'è', () => {
  const r = pulisciPronostico({ dimensione: 4, primoTurno, bracket: completo });
  assert.deepEqual(r.bracket, completo);
  assert.deepEqual([r.fatti, r.totali], [3, 3]);
});

test('cambiando un vincitore, chi non c\'è più nei turni dopo sparisce', () => {
  const cambiato = { ...completo, SF: { ...completo.SF, SF_01: { vincitore: 'g2', set: '3-0' } } };
  const r = pulisciPronostico({ dimensione: 4, primoTurno, bracket: cambiato });
  assert.equal(r.bracket.F, undefined);
  assert.equal(r.fatti, 2);
  assert.equal(completo.F.F_01.vincitore, 'g1', 'il documento di partenza non si tocca');
});

test('un turno successivo senza il match precedente non vale', () => {
  const r = pulisciPronostico({ dimensione: 4, primoTurno, bracket: { F: completo.F } });
  assert.equal(r.fatti, 0);
});
