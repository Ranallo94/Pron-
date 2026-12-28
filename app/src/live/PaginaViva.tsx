import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { messaggioErrore } from '../auth/servizio';
import { sonoAdmin, type Competizione } from '../archivio/dati';
import { Compilazione } from './Compilazione';
import { decidiIscrizione, leggiIscrizione, richiediIscrizione, richiesteInAttesa, type Richiesta, type StatoIscrizione } from './dati';
import './live.css';

const TURNI = ['1º turno', '2º turno', '3º turno', 'Ottavi', 'Quarti', 'Semifinali', 'Finale'];

/** Pagina di una competizione dal vivo (non archivio): iscrizione, approvazioni e tabellone da compilare. */
export function PaginaViva({ comp, uid }: { comp: Competizione; uid: string }) {
  const [iscr, setIscr] = useState<StatoIscrizione | null>(null);
  const [richieste, setRichieste] = useState<Richiesta[]>([]);
  const [admin, setAdmin] = useState(false);
  const [errore, setErrore] = useState('');
  const [occupato, setOccupato] = useState(false);

  const ricarica = useCallback(async () => {
    try {
      const [s, a] = await Promise.all([leggiIscrizione(comp.id, uid), sonoAdmin(comp.id, uid)]);
      setIscr(s); setAdmin(a);
      setRichieste(a ? await richiesteInAttesa(comp.id) : []);
    } catch (e) { setErrore(messaggioErrore(e)); }
  }, [comp.id, uid]);
  useEffect(() => { void ricarica(); }, [ricarica]);

  const esegui = async (fn: () => Promise<void>) => {
    setOccupato(true); setErrore('');
    try { await fn(); await ricarica(); } catch (e) { setErrore(messaggioErrore(e)); } finally { setOccupato(false); }
  };

  const scadenza = comp.scadenze?.principale?.toDate();
  const chiusa = comp.pronosticiAperti === false || comp.stato === 'conclusa'
    || (!!scadenza && Date.now() >= scadenza.getTime() && comp.riaperte?.principale !== true);
  const punti = comp.descrittore.regolamento?.punteggi as
    { esiti_per_turno?: number[]; set_esatti_per_turno?: number[]; bonus_statistici_ciascuno?: number } | undefined;

  return (
    <section>
      <p className="muto piccolo"><Link to="/esplora">← Esplora</Link></p>
      <header className="comp-testa">
        <h1>{comp.nome}</h1>
        <p className="muto">{comp.descrizione}</p>
        {scadenza && (
          <p>{Date.now() >= scadenza.getTime() ? 'Pronostici chiusi: ' : 'Chiusura pronostici: '}
            <strong>{scadenza.toLocaleString('it-IT', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}</strong></p>
        )}
      </header>
      {errore && <p className="errore" role="alert">{errore}</p>}

      {admin && richieste.length > 0 && (
        <div className="scheda">
          <strong>Richieste di iscrizione ({richieste.length})</strong>
          {richieste.map(r => (
            <div key={r.uid} className="riga">
              <span>{r.nickname}</span>
              <span className="azioni">
                <button className="bottone mini" disabled={occupato} onClick={() => void esegui(() => decidiIscrizione(comp.id, r.uid, 'approvato'))}>Approva</button>
                <button className="bottone secondario mini" disabled={occupato} onClick={() => void esegui(() => decidiIscrizione(comp.id, r.uid, 'rifiutato'))}>Rifiuta</button>
              </span>
            </div>
          ))}
        </div>
      )}

      {iscr === null && <p className="muto">Caricamento…</p>}
      {iscr === 'nessuna' && (
        <div className="scheda">
          <strong>Partecipi?</strong>
          <span className="muto">L'iscrizione è gratuita. La tua richiesta viene approvata da un amministratore.</span>
          <button className="bottone" disabled={occupato}
            onClick={() => void esegui(() => richiediIscrizione(comp.id, uid, comp.iscrizione === 'libera'))}>Iscrivimi</button>
        </div>
      )}
      {iscr === 'in_attesa' && <p className="scheda">Richiesta inviata: aspetta l'approvazione di un amministratore.</p>}
      {iscr === 'rifiutato' && <p className="scheda">La tua richiesta non è stata accettata.</p>}
      {iscr === 'approvato' && <Compilazione comp={comp} uid={uid} chiusa={chiusa} />}

      {punti && (
        <details className="scheda">
          <summary><strong>Come si fanno i punti</strong></summary>
          <span className="muto piccolo">Conta chi passa il turno, anche se l'avversario non è quello che avevi previsto.</span>
          {TURNI.map((t, i) => (
            <span key={t}>{t}: <strong>{punti.esiti_per_turno?.[i]}</strong> punti, +{punti.set_esatti_per_turno?.[i]} se indovini i set</span>
          ))}
          <span>Ogni bonus del torneo: <strong>{punti.bonus_statistici_ciascuno}</strong> punti</span>
        </details>
      )}
    </section>
  );
}
