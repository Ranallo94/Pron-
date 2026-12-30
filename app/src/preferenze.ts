/** Gli sport scelti in Impostazioni: stanno in utenti/{uid}.sportPreferiti e filtrano Home ed Esplora. */
import { useEffect, useState } from 'react';
import { doc, getDoc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { useAuth } from './auth/AuthProvider';
import { db, firebaseConfigurato } from './firebase';
import type { Sport } from './design/Campo';

export const SPORT: [Sport, string][] = [['tennis', 'Tennis'], ['calcio', 'Calcio'], ['f1', 'Formula 1']];

/** null finché non si è letto; elenco vuoto = nessuna preferenza, si vede tutto. */
export function useSportPreferiti() {
  const { utente } = useAuth();
  const uid = utente?.uid;
  const [sport, setSport] = useState<Sport[] | null>(null);

  useEffect(() => {
    if (!firebaseConfigurato || !uid) { setSport([]); return; }
    let vivo = true;
    getDoc(doc(db(), 'utenti', uid))
      .then(s => { if (vivo) setSport((s.data()?.sportPreferiti as Sport[] | undefined) ?? []); })
      .catch(() => { if (vivo) setSport([]); });
    return () => { vivo = false; };
  }, [uid]);

  const salva = async (nuovi: Sport[]) => {
    if (!uid) return;
    await updateDoc(doc(db(), 'utenti', uid), { sportPreferiti: nuovi, aggiornatoIl: serverTimestamp() });
    setSport(nuovi);
  };

  return { sport, salva };
}
