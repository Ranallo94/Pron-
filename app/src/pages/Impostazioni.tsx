import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../auth/AuthProvider';
import { Notifiche } from '../notifiche/Notifiche';
import { SPORT, useSportPreferiti } from '../preferenze';
import type { Sport } from '../design/Campo';
import { cambiaNickname, eliminaAccount, esci, giorniAlCambio, messaggioErrore, MSG_NICKNAME, nicknameLibero, REGEX_NICKNAME } from '../auth/servizio';

function CambiaNickname() {
  const { utente, profilo, aggiorna } = useAuth();
  const [nuovo, setNuovo] = useState('');
  const [errore, setErrore] = useState('');
  const [ok, setOk] = useState('');
  const [occupato, setOccupato] = useState(false);
  if (!utente || !profilo) return null;
  const attesa = giorniAlCambio(profilo);

  const invia = async (e: FormEvent) => {
    e.preventDefault();
    setErrore(''); setOk('');
    const n = nuovo.trim();
    if (!REGEX_NICKNAME.test(n)) { setErrore(MSG_NICKNAME); return; }
    setOccupato(true);
    try {
      if (n.toLowerCase() !== profilo.nicknameLower && !(await nicknameLibero(n))) {
        setErrore('Questo nickname è già preso: scegline un altro.');
        return;
      }
      await cambiaNickname(utente.uid, profilo.nicknameLower, n);
      await aggiorna();
      setNuovo('');
      setOk('Nickname aggiornato.');
    } catch (err) { setErrore(messaggioErrore(err)); }
    finally { setOccupato(false); }
  };

  return (
    <div className="scheda">
      <strong>Nickname: {profilo.nickname}</strong>
      {attesa > 0 ? (
        <span className="muto">Potrai cambiarlo di nuovo tra {attesa} {attesa === 1 ? 'giorno' : 'giorni'}.</span>
      ) : (
        <form onSubmit={e => void invia(e)} className="modulo">
          <label>Nuovo nickname
            <input value={nuovo} maxLength={20} onChange={e => setNuovo(e.target.value)} />
          </label>
          <span className="muto piccolo">Si può cambiare una volta ogni 7 giorni.</span>
          {errore && <p className="errore" role="alert">{errore}</p>}
          {ok && <p className="ok" role="status">{ok}</p>}
          <button type="submit" className="bottone" disabled={occupato || !nuovo.trim()}>Cambia nickname</button>
        </form>
      )}
    </div>
  );
}

/** Cancellazione definitiva: si conferma scrivendo ELIMINA. */
function EliminaAccount() {
  const [conferma, setConferma] = useState('');
  const [aperto, setAperto] = useState(false);
  const [occupato, setOccupato] = useState(false);
  const [errore, setErrore] = useState('');

  const invia = async (e: FormEvent) => {
    e.preventDefault();
    setOccupato(true); setErrore('');
    try {
      await eliminaAccount();
    } catch (err) {
      setErrore((err as { message?: string }).message === 'accesso-non-recente'
        ? 'Per sicurezza, esci, rientra e riprova entro dieci minuti.'
        : 'Non sono riuscito a eliminare l\'account. Riprova, o scrivi al contatto nella privacy.');
      setOccupato(false);
    }
  };

  return (
    <div className="scheda">
      <strong>Eliminare l'account</strong>
      <span className="muto">Cancella account, nickname, iscrizioni e pronostici. Non si può annullare.</span>
      {!aperto ? (
        <div className="azioni"><button type="button" className="bottone secondario" onClick={() => setAperto(true)}>Elimina il mio account</button></div>
      ) : (
        <form onSubmit={e => void invia(e)} className="modulo">
          <label>Per confermare scrivi ELIMINA
            <input value={conferma} autoCapitalize="characters" onChange={e => setConferma(e.target.value)} />
          </label>
          {errore && <p className="errore" role="alert">{errore}</p>}
          <button type="submit" className="bottone" disabled={occupato || conferma.trim().toUpperCase() !== 'ELIMINA'}>
            {occupato ? 'Elimino…' : 'Elimina per sempre'}
          </button>
        </form>
      )}
    </div>
  );
}

/** Si sceglie toccando: la scelta si salva subito. */
function SportPreferiti() {
  const { sport, salva } = useSportPreferiti();
  const [errore, setErrore] = useState('');
  const cambia = (s: Sport) => {
    if (!sport) return;
    setErrore('');
    salva(sport.includes(s) ? sport.filter(x => x !== s) : [...sport, s]).catch(e => setErrore(messaggioErrore(e)));
  };
  return (
    <div className="scheda">
      <strong>I tuoi sport</strong>
      <span className="muto">In Home ed Esplora i tornei di questi sport vengono per primi. Gli altri restano sotto.</span>
      <div className="filtri">
        {SPORT.map(([k, nome]) => (
          <button key={k} type="button" aria-pressed={!!sport?.includes(k)} className={sport?.includes(k) ? 'attivo' : ''} disabled={!sport} onClick={() => cambia(k)}>
            {sport?.includes(k) ? '✓ ' : ''}{nome}
          </button>
        ))}
      </div>
      {errore && <p className="errore" role="alert">{errore}</p>}
    </div>
  );
}

export function Impostazioni() {
  const { stato, utente } = useAuth();
  return (
    <section>
      <h1>Impostazioni</h1>
      {stato === 'pronto' && utente && (
        <>
          <div className="scheda">
            <strong>Account</strong>
            <span className="muto">{utente.email}</span>
            <div className="azioni">
              <button className="bottone secondario" onClick={() => void esci()}>Esci</button>
            </div>
          </div>
          <Notifiche uid={utente.uid} />
          <SportPreferiti />
          <CambiaNickname />
          <EliminaAccount />
        </>
      )}
      <p className="muto piccolo"><Link to="/privacy">Informativa sulla privacy</Link></p>
    </section>
  );
}
