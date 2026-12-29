import { useEffect, useState } from 'react';
import { useAuth } from '../auth/AuthProvider';
import { elencoCompetizioni, leggiClassifica, mioAbbinamento, type Competizione, type VoceClassifica } from '../archivio/dati';
import { firebaseConfigurato } from '../firebase';

export interface Vetrina {
  comp: Competizione;
  voci: VoceClassifica[];
  /** La mia riga, se ho collegato il mio nickname ("Sono io") */
  mia: VoceClassifica | null;
}

let memoria: { uid: string; dati: Vetrina[] } | null = null;

/** Competizioni con podio e la mia posizione. Si ricorda l'ultimo risultato, così tornando indietro non lampeggia. */
export function useVetrina(): Vetrina[] | null {
  const { utente } = useAuth();
  const uid = utente?.uid ?? '';
  const [dati, setDati] = useState<Vetrina[] | null>(memoria?.uid === uid ? memoria.dati : null);

  useEffect(() => {
    if (!firebaseConfigurato || !uid) { setDati([]); return; }
    let vivo = true;
    (async () => {
      const comps = await elencoCompetizioni();
      const out = await Promise.all(comps.map(async (comp): Promise<Vetrina> => {
        if (!comp.archivio) return { comp, voci: [], mia: null };
        const [voci, sid] = await Promise.all([leggiClassifica(comp.id), mioAbbinamento(comp.id, uid)]);
        return { comp, voci, mia: voci.find(v => v.sid === sid) ?? null };
      }));
      out.sort((a, b) => (b.comp.dataInizio ?? '').localeCompare(a.comp.dataInizio ?? ''));
      memoria = { uid, dati: out };
      if (vivo) setDati(out);
    })().catch(() => { if (vivo) setDati([]); });
    return () => { vivo = false; };
  }, [uid]);

  return dati;
}
