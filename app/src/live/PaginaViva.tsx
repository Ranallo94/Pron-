import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { messaggioErrore } from '../auth/servizio';
import { leggiClassifica, leggiRisultati, sonoAdmin, type Competizione, type Risultati, type VoceClassifica } from '../archivio/dati';
import { TabPronosticiTennis, TabTabellone } from '../archivio/Tennis';
import { Compilazione } from './Compilazione';
import { Notifiche } from '../notifiche/Notifiche';
import { BarraSezioni, type Sezione } from '../design/BarraSezioni';
import cangurito from '../design/cangurito.webp';
import { decidiIscrizione, leggiIscrizione, richiediIscrizione, richiesteInAttesa, type Richiesta, type StatoIscrizione } from './dati';
import './live.css';

const TURNI = ['1º turno', '2º turno', '3º turno', 'Ottavi', 'Quarti', 'Semifinali', 'Finale'];

// I punti per turno sono salvati per nome del turno (R128 … F), in quest'ordine
type PerTurno = Record<string, number>;
type Punti = { esiti_per_turno?: PerTurno; set_esatti_per_turno?: PerTurno; bonus_statistici_ciascuno?: number } | undefined;
const IDS = ['R128', 'R64', 'R32', 'R16', 'QF', 'SF', 'F'];

function Stato({ titolo, children }: { titolo: string; children: string }) {
  return <div className="stato-iscrizione" role="status"><strong>{titolo}</strong><span>{children}</span></div>;
}

/** Il gioco in tre mosse, con i punti turno per turno. */
function ComeFunziona({ punti, chiuso = false }: { punti: Punti; chiuso?: boolean }) {
  return (
    <details className="come" open={!chiuso}>
      <summary>Come funziona</summary>
      <ol className="mosse">
        <li><strong>Compili il tabellone</strong><span>Scegli chi passa ogni partita, fino al campione, e in quanti set.</span></li>
        <li><strong>Aggiungi tre bonus</strong><span>Chi farà più ace, più break e più tie-break.</span></li>
        <li><strong>Sali in classifica</strong><span>Fai punti ogni volta che un tuo giocatore supera il turno, anche se l'avversario è diverso da quello previsto.</span></li>
      </ol>
      {punti && (
        <>
          <table className="punti-turno">
            <thead><tr><th>Turno vinto</th><th>Punti</th><th>Set esatti</th></tr></thead>
            <tbody>
              {TURNI.map((t, i) => (
                <tr key={t}><td>{t}</td><td>{punti.esiti_per_turno?.[IDS[i]]}</td><td>+{punti.set_esatti_per_turno?.[IDS[i]]}</td></tr>
              ))}
            </tbody>
          </table>
          <p className="muto piccolo">Ogni bonus indovinato vale {punti.bonus_statistici_ciascuno} punti.</p>
        </>
      )}
    </details>
  );
}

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
  const punti = comp.descrittore.regolamento?.punteggi as Punti;

  return (
    <section>
      <p className="muto piccolo"><Link to="/esplora">← Esplora</Link></p>
      <header className="torneo-testa">
        {comp.id === 'australian-open-2027' && <img src={cangurito} alt="" width="628" height="720" />}
        <h1>{comp.nome}</h1>
        <p>Australian Open<br />Melbourne, 17–31 gennaio</p>
        {scadenza && (
          <p className="torneo-scadenza">
            {Date.now() >= scadenza.getTime() ? 'Pronostici chiusi' : 'Pronostici entro'}
            <strong>{scadenza.toLocaleString('it-IT', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}</strong>
          </p>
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
        <div className="invito">
          <button className="bottone grande" disabled={occupato}
            onClick={() => void esegui(async () => {
              await richiediIscrizione(comp.id, uid, comp.iscrizione === 'libera');
              // Chi amministra la competizione non deve approvare se stesso
              if (admin && comp.iscrizione !== 'libera') await decidiIscrizione(comp.id, uid, 'approvato');
            })}>Iscrivimi</button>
          <span>{admin ? 'Sei amministratore: entri subito.' : 'Un amministratore approva la tua richiesta.'}</span>
        </div>
      )}
      {iscr === 'in_attesa' && <Stato titolo="Richiesta inviata">Appena un amministratore la approva, qui comparirà il tuo tabellone.</Stato>}
      {iscr === 'rifiutato' && <Stato titolo="Richiesta non accettata">Se pensi sia un errore, scrivi a chi ti ha invitato.</Stato>}
      {iscr === 'approvato' && !comp.descrittore.draw?.length && (
        <Stato titolo="Sei dentro">Il sorteggio esce intorno al 14 gennaio: allora qui comparirà il tabellone da compilare.</Stato>
      )}
      {(iscr === 'in_attesa' || iscr === 'approvato') && !chiusa && !comp.descrittore.draw?.length && <Notifiche uid={uid} />}
      {(iscr === 'nessuna' || iscr === 'in_attesa' || (iscr === 'approvato' && !comp.descrittore.draw?.length)) && <ComeFunziona punti={punti} />}
      {iscr === 'approvato' && !chiusa && !!comp.descrittore.draw?.length && <Compilazione comp={comp} uid={uid} chiusa={false} />}
      {(iscr === 'approvato' || admin) && chiusa && comp.descrittore.draw?.length
        ? <Torneo comp={comp} uid={uid} admin={admin} iscritto={iscr === 'approvato'} />
        : null}

      {!!comp.descrittore.draw?.length && iscr !== 'nessuna' && <ComeFunziona punti={punti} chiuso />}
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
  const viste: Sezione<Vista>[] = [
    { id: 'classifica', nome: 'Classifica', icona: 'classifica' },
    { id: 'tabellone', nome: 'Tabellone', icona: 'tabellone' },
    { id: 'pronostici', nome: 'Schede', icona: 'pronostici' },
  ];
  if (iscritto) viste.push({ id: 'mio', nome: 'La mia', icona: 'mio' });
  if (admin) viste.push({ id: 'risultati', nome: 'Risultati', icona: 'risultati' });

  return (
    <>
      <BarraSezioni voci={viste} attiva={vista} scegli={setVista} />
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
