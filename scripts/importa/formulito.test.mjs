import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { trasformaFormulito } from './formulito.mjs';

const piloti = Array.from({ length: 12 }, (_, i) => `p${String(i + 1).padStart(2, '0')}`);
const arrivo = { griglia: piloti, arrivo: piloti };
const exp = {
  partecipanti: { a: { nickname: 'Alfa', telefono: '+39333', email: 'a@x.it' }, b: { nickname: 'Beta' } },
  caschi: {},
  competizioni: {
    uno: {
      info: { nome: 'GP Uno', ordine: 1, sprint: false },
      pronostici: {
        a: { qualifica: { griglia: piloti }, gara: { arrivo: piloti, bonus: {} } },
        b: { qualifica: { griglia: [...piloti].reverse() }, gara: { arrivo: [...piloti].reverse(), bonus: {} } },
      },
      risultati: { qualifica: { griglia: arrivo.griglia }, gara: { arrivo: arrivo.arrivo, bonus: {} } },
      classifica_snapshot: { partecipanti: [] }, scuderie: { s: { nome: 'Duo', membri: ['a', 'b'] } },
    },
    futuro: { info: { nome: 'GP Futuro', ordine: 2 }, pronostici: {}, risultati: {}, classifica_snapshot: {}, scuderie: {} },
  },
};
const db = { uno: { sessioni: { qualifica: { data: '2026-09-05T16:00:00+02:00' }, gara: { data: '2026-09-06T15:00:00+02:00' } }, piloti: Object.fromEntries(piloti.map(p => [p, { nome: p, cognome: p, team: 't' }])) } };

test('formulito: solo i GP conclusi, solo nickname, classifica di stagione a medaglie', () => {
  const p = trasformaFormulito(exp, db);
  assert.equal(p._stat.gp, 1);
  assert.deepEqual(p.storici.a, { nickname: 'Alfa' });
  const [primo, secondo] = p.classifiche.finale.voci;
  assert.equal(primo.nickname, 'Alfa');
  assert.equal(primo.dettaglio.oro.punti, 1);
  assert.equal(secondo.posizione, 2);
  assert.ok(!JSON.stringify(p).includes('+39333') && !JSON.stringify(p).includes('a@x.it'));
  assert.equal(p.risultati.uno.scuderie[0].punti, primo.totale + secondo.totale);
});

// Sui dati veri (se ci sono): tutti i punteggi ricalcolati uguali a quelli del sito
const dir = process.env.PRONO_SATELLITI_DIR && join(process.env.PRONO_SATELLITI_DIR, 'Formulito');
const file = dir && existsSync(dir) && readdirSync(dir).filter(f => /^esportazione_formulito_.*\.json$/.test(f)).sort().pop();
test('dati veri di Formulito: nessuna differenza con i punteggi del sito', { skip: !file }, () => {
  const reale = JSON.parse(readFileSync(join(dir, file), 'utf8'));
  const dbr = Object.fromEntries(Object.entries(reale.competizioni).map(([id, c]) => [id, JSON.parse(readFileSync(join(dir, c.info.dbFile), 'utf8'))]));
  const p = trasformaFormulito(reale, dbr);
  assert.deepEqual(p._stat.confrontoConSito.diversi, []);
  assert.ok(p._stat.confrontoConSito.uguali > 100);
});
