import { FieldValue } from 'firebase-admin/firestore';
// Il motore è quello dell'app: entra nella funzione al momento della build (esbuild).
import { classificaTennis, medusino, wimbledino } from '../../engine/index.js';

const DESCRITTORI = { medusino, wimbledino };

/**
 * Ricalcola la classifica di una competizione di tennis dal vivo: solo iscritti approvati, con la loro
 * scheda (anche vuota o assente: 0 punti non compare, chi non ha giocato resta fuori).
 * Gli archivi importati non si toccano mai.
 */
export async function ricalcola(db, id) {
  const comp = db.doc(`competizioni/${id}`);
  const c = (await comp.get()).data();
  if (!c || c.archivio || c.descrittore?.tipo !== 'tennis-ko') return null;

  const [iscritti, risultati] = await Promise.all([
    comp.collection('iscrizioni').where('stato', '==', 'approvato').get(),
    comp.collection('risultati').doc('ufficiali').get(),
  ]);
  const uid = iscritti.docs.map(d => d.id);
  const leggi = async (refs) => (refs.length ? db.getAll(...refs) : []);
  const [schede, profili] = await Promise.all([
    leggi(uid.map(u => comp.collection('schede').doc(`${u}__principale`))),
    leggi(uid.map(u => db.doc(`profili/${u}`))),
  ]);

  const voci = classificaTennis({
    schede: uid.flatMap((u, i) => (schede[i].exists
      ? [{ sid: u, nickname: profili[i].data()?.nickname ?? 'Senza nome', dati: schede[i].data().dati }]
      : [])),
    risultati: risultati.data() ?? {},
    descrittore: DESCRITTORI[c.punteggio] ?? medusino,
    annullati: (c.descrittore.sostituiti ?? []).map(s => s.pid),
  });

  await comp.collection('classifiche').doc('finale').set({
    voci, fonte: 'funzione-server', aggiornataIl: FieldValue.serverTimestamp(),
  });
  await comp.update({ numeri: { partecipanti: voci.length, schede: voci.length } });
  return voci;
}
