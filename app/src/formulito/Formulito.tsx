import { useEffect, useRef, useState } from 'react';
import { collection, getDocs } from 'firebase/firestore';
import { db } from '../firebase';
import { messaggioErrore } from '../auth/servizio';
import { abbinati, leggiRisultatoGP, leggiScheda, togliAbbinamento, type Competizione, type VoceClassifica } from '../archivio/dati';
import { montaFormulito } from './monta.js';
import './originale/stile.css';
import './pronò.css';

/** La stagione di Formulito dentro Pronò!, con le schermate dell'app originale. */
export function PaginaFormulito({ comp, voci, mio, uid, ricarica }: {
  comp: Competizione; voci: VoceClassifica[]; mio: string | null; uid: string; ricarica: () => Promise<void>;
}) {
  const contenitore = useRef<HTMLDivElement>(null);
  const [dati, setDati] = useState<{ risultati: Record<string, unknown>; caschi: Record<string, unknown>; partecipanti: { id: string; nome: string }[] } | null>(null);
  const [errore, setErrore] = useState('');

  useEffect(() => {
    let vivo = true;
    (async () => {
      const gp = comp.descrittore.gp ?? [];
      const [ris, storici] = await Promise.all([
        Promise.all(gp.map(g => leggiRisultatoGP(comp.id, g.id))),
        getDocs(collection(db(), 'competizioni', comp.id, 'storici')),
      ]);
      if (!vivo) return;
      setDati({
        risultati: Object.fromEntries(gp.map((g, i) => [g.id, ris[i] ?? {}])),
        caschi: Object.fromEntries(storici.docs.filter(d => d.data().casco).map(d => [d.id, d.data().casco])),
        partecipanti: storici.docs.map(d => ({ id: d.id, nome: String(d.data().nickname) })),
      });
    })().catch(e => { if (vivo) setErrore(messaggioErrore(e)); });
    return () => { vivo = false; };
  }, [comp]);

  useEffect(() => {
    if (!dati || !contenitore.current || !voci.length) return;
    const cache = new Map<string, Promise<unknown>>();
    return montaFormulito(contenitore.current, {
      granPremi: comp.descrittore.gp ?? [],
      ...dati,
      voci,
      io: { id: mio ?? '', nickname: voci.find(v => v.sid === mio)?.nickname ?? '' },
      // Copia a ogni richiesta: le schermate originali modificano l'oggetto che ricevono
      leggiScheda: async (gpId, sid) => {
        const k = `${sid}__${gpId}`;
        if (!cache.has(k)) cache.set(k, leggiScheda(comp.id, sid, gpId).catch(() => null));
        const s = await cache.get(k);
        return s ? JSON.parse(JSON.stringify(s)) : null;
      },
    });
  }, [dati, voci, mio, comp]);

  const esegui = (fn: () => Promise<void>) => {
    setErrore('');
    fn().then(ricarica).catch(e => setErrore(messaggioErrore(e)));
  };

  return (
    <>
      <div className="scheda">
        {mio ? (
          <span>Sei abbinato a <strong>{voci.find(v => v.sid === mio)?.nickname}</strong>.{' '}
            <button className="link" onClick={() => esegui(() => togliAbbinamento(comp.id, uid, mio))}>Non sono io</button></span>
        ) : (
          <label className="modulo">Eri tra i partecipanti? Scegli il tuo nickname
            <select value="" onChange={e => { const sid = e.target.value; if (sid) esegui(() => abbinati(comp.id, uid, sid)); }}>
              <option value="">Sono io…</option>
              {voci.map(v => <option key={v.sid} value={v.sid}>{v.nickname}</option>)}
            </select>
          </label>
        )}
      </div>
      {errore && <p className="errore" role="alert">{errore}</p>}
      {!dati && !errore && <p className="muto">Caricamento della stagione…</p>}
      <div ref={contenitore} />
    </>
  );
}
