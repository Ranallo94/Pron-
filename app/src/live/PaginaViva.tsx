import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { messaggioErrore } from '../auth/servizio';
import { leggiClassifica, leggiRisultati, sonoAdmin, type Competizione, type Risultati, type VoceClassifica } from '../archivio/dati';
import { TabPronosticiTennis, TabTabellone } from '../archivio/Tennis';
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
      {iscr === 'approvato' && !chiusa && <Compilazione comp={comp} uid={uid} chiusa={false} />}
      {(iscr === 'approvato' || admin) && chiusa && comp.descrittore.draw?.length
        ? <Torneo comp={comp} uid={uid} admin={admin} iscritto={iscr === 'approvato'} />
        : iscr === 'approvato' && chiusa && <p className="muto">I pronostici non sono ancora aperti.</p>}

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

type Vista = 'classifica' | 'tabellone' | 'pronostici' | 'mio' | 'risultati';

/** A pronostici chiusi: classifica, tabellone reale, schede di tutti, la propria e (admin) i risultati. */
function Torneo({ comp, uid, admin, iscritto }: { comp: Competizione; uid: string; admin: boolean; iscritto: boolean }) {
  const [vista, setVista] = useState<Vista>('classifica');
  const [voci, setVoci] = useState<VoceClassifica[]>([]);
  const [ris, setRis] = useState<Risultati | null>(null);
  const [scelto, setScelto] = useState<string | null>(null);
  const [errore, setErrore] = useState('');

  // Si rilegge a ogni cambio di vista: dopo un risultato inserito la classifica è già aggiornata
  useEffect(() => {
    Promise.all([leggiClassifica(comp.id), leggiRisultati(comp.id)])
      .then(([v, r]) => { setVoci(v); setRis(r); }).catch(e => setErrore(messaggioErrore(e)));
  }, [comp.id, vista]);

  const risultati = ris ?? ({ bracket: {} } as Risultati);
  const viste: [Vista, string][] = [['classifica', 'Classifica'], ['tabellone', 'Tabellone'], ['pronostici', 'Pronostici']];
  if (iscritto) viste.push(['mio', 'Il mio']);
  if (admin) viste.push(['risultati', 'Risultati']);

  return (
    <>
      <div className="viste" role="tablist">
        {viste.map(([k, n]) => (
          <button key={k} role="tab" aria-selected={vista === k} className={'turno-voce' + (vista === k ? ' attiva' : '')} onClick={() => setVista(k)}>{n}</button>
        ))}
      </div>
      {errore && <p className="errore" role="alert">{errore}</p>}

      {vista === 'classifica' && (voci.length === 0
        ? <p className="muto">La classifica compare con i primi risultati.</p>
        : (
          <ol className="classifica">
            {voci.map(v => (
              <li key={v.sid} className={'voce' + (v.sid === uid ? ' mia' : '')}>
                <span className="pos">{v.posizione}</span>
                <button className="nome link-nudo" onClick={() => { setScelto(v.sid); setVista('pronostici'); }}>{v.nickname}</button>
                <span className="punti">{v.totale}</span>
              </li>
            ))}
          </ol>
        ))}
      {vista === 'tabellone' && <TabTabellone comp={comp} ris={risultati} />}
      {vista === 'pronostici' && (voci.length === 0
        ? <p className="muto">Le schede di tutti compaiono con i primi risultati.</p>
        : <TabPronosticiTennis comp={comp} ris={risultati} voci={voci} mio={iscritto ? uid : null} scelto={scelto} setScelto={setScelto} />)}
      {vista === 'mio' && <Compilazione comp={comp} uid={uid} chiusa />}
      {vista === 'risultati' && <Compilazione comp={comp} uid={uid} chiusa={false} risultati />}
    </>
  );
}
