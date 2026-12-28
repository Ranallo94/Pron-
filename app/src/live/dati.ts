import { collection, doc, getDoc, getDocs, query, serverTimestamp, setDoc, updateDoc, where } from 'firebase/firestore';
import { db } from '../firebase';
import type { Scheda } from '../archivio/dati';

export type StatoIscrizione = 'nessuna' | 'in_attesa' | 'approvato' | 'rifiutato';

export async function leggiIscrizione(comp: string, uid: string): Promise<StatoIscrizione> {
  const s = await getDoc(doc(db(), 'competizioni', comp, 'iscrizioni', uid));
  return s.exists() ? (s.data().stato as StatoIscrizione) : 'nessuna';
}

/** La competizione richiede l'approvazione: la richiesta nasce "in attesa". */
export async function richiediIscrizione(comp: string, uid: string, libera: boolean): Promise<void> {
  await setDoc(doc(db(), 'competizioni', comp, 'iscrizioni', uid), {
    stato: libera ? 'approvato' : 'in_attesa', creataIl: serverTimestamp(),
  });
}

export interface Richiesta { uid: string; nickname: string }

/** Solo admin: chi aspetta di essere approvato, con il nickname. */
export async function richiesteInAttesa(comp: string): Promise<Richiesta[]> {
  const snap = await getDocs(query(collection(db(), 'competizioni', comp, 'iscrizioni'), where('stato', '==', 'in_attesa')));
  return Promise.all(snap.docs.map(async d => {
    const p = await getDoc(doc(db(), 'profili', d.id));
    return { uid: d.id, nickname: p.exists() ? String(p.data().nickname) : d.id };
  }));
}

export async function decidiIscrizione(comp: string, uid: string, stato: 'approvato' | 'rifiutato'): Promise<void> {
  await updateDoc(doc(db(), 'competizioni', comp, 'iscrizioni', uid), { stato, decisoIl: serverTimestamp() });
}

export interface MiaScheda { dati: Scheda; visibile: boolean }

export async function leggiMiaScheda(comp: string, uid: string): Promise<MiaScheda> {
  const s = await getDoc(doc(db(), 'competizioni', comp, 'schede', `${uid}__principale`));
  return s.exists()
    ? { dati: s.data().dati as Scheda, visibile: s.data().visibile === true }
    : { dati: {}, visibile: false };
}

export async function salvaScheda(comp: string, uid: string, { dati, visibile }: MiaScheda): Promise<void> {
  await setDoc(doc(db(), 'competizioni', comp, 'schede', `${uid}__principale`), {
    uid, schedaId: 'principale', dati, visibile, aggiornatoIl: serverTimestamp(),
  });
}

/** Risultati ufficiali, nella stessa forma di una scheda: li scrive solo un admin. */
export async function leggiRisultatiAdmin(comp: string): Promise<MiaScheda> {
  const s = await getDoc(doc(db(), 'competizioni', comp, 'risultati', 'ufficiali'));
  return { dati: s.exists() ? { bracket: s.data().bracket ?? {}, bonus: s.data().bonus ?? {} } : {}, visibile: false };
}

export async function salvaRisultati(comp: string, { dati }: MiaScheda): Promise<void> {
  await setDoc(doc(db(), 'competizioni', comp, 'risultati', 'ufficiali'), {
    bracket: dati.bracket ?? {}, bonus: dati.bonus ?? {}, aggiornatoIl: serverTimestamp(),
  });
}
