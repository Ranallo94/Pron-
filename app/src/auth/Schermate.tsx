import { useEffect, useRef, useState, type FormEvent } from 'react';
import { TabelloneEroe } from '../design/TabelloneEroe';
import { Link } from 'react-router-dom';
import { useAuth } from './AuthProvider';
import {
  accedi, accediConGoogle, creaProfilo, esci, messaggioErrore, MSG_NICKNAME, nicknameLibero,
  recuperaPassword, registrati, REGEX_NICKNAME, reinviaVerifica, salvaDichiarazione,
} from './servizio';

/** Esegue un'azione asincrona mostrando "in corso" ed eventuale errore in italiano. */
function useAzione() {
  const [occupato, setOccupato] = useState(false);
  const [errore, setErrore] = useState('');
  const [info, setInfo] = useState('');
  const esegui = async (fn: () => Promise<string | void>) => {
    setOccupato(true); setErrore(''); setInfo('');
    try { const m = await fn(); if (m) setInfo(m); }
    catch (e) { setErrore(messaggioErrore(e)); }
    finally { setOccupato(false); }
  };
  return { occupato, errore, info, esegui, setErrore };
}

export function Accesso() {
  const [modo, setModo] = useState<'accedi' | 'registrati'>('accedi');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const { occupato, errore, info, esegui, setErrore } = useAzione();
  const nuovo = modo === 'registrati';
  const campoEmail = useRef<HTMLInputElement>(null);

  const invia = (e: FormEvent) => {
    e.preventDefault();
    if (nuovo && password.length < 8) { setErrore('La password deve avere almeno 8 caratteri.'); return; }
    void esegui(() => (nuovo ? registrati(email, password) : accedi(email, password)));
  };

  const dimenticata = () => {
    if (!email.trim()) {
      setErrore('Scrivi la tua email qui sopra, poi tocca di nuovo "Password dimenticata?".');
      campoEmail.current?.focus();
      return;
    }
    void esegui(async () => {
      await recuperaPassword(email);
      return 'Se esiste un account con questa email, ti abbiamo scritto per scegliere una nuova password.';
    });
  };

  const scegli = (m: 'accedi' | 'registrati') => { setModo(m); setErrore(''); };

  return (
    <section className="ingresso">
      <TabelloneEroe />
      <h1>Sfida i tuoi amici</h1>
      <p className="muto">Pronostici su sport e non solo. Gratis, senza soldi e senza pubblicità.</p>

      <div className="pass">
        <div className="scelta" role="tablist">
          <button type="button" role="tab" aria-selected={!nuovo} className={nuovo ? '' : 'attiva'} onClick={() => scegli('accedi')}>Accedi</button>
          <button type="button" role="tab" aria-selected={nuovo} className={nuovo ? 'attiva' : ''} onClick={() => scegli('registrati')}>Registrati</button>
        </div>

        <button type="button" className="bottone google" disabled={occupato} onClick={() => void esegui(accediConGoogle)}>
          <LogoGoogle /> Continua con Google
        </button>
        <p className="separatore"><span>oppure con l'email</span></p>

        <form onSubmit={invia} className="modulo">
          <label>Email
            <input ref={campoEmail} type="email" autoComplete="email" required value={email} onChange={e => setEmail(e.target.value)} />
          </label>
          <label>Password
            <input type="password" autoComplete={nuovo ? 'new-password' : 'current-password'} required
              minLength={nuovo ? 8 : undefined} value={password} onChange={e => setPassword(e.target.value)} />
          </label>
          {!nuovo && (
            <button type="button" className="link recupero" disabled={occupato} onClick={dimenticata}>Password dimenticata?</button>
          )}
          {errore && <p className="errore" role="alert">{errore}</p>}
          {info && <p className="ok" role="status">{info}</p>}
          <button type="submit" className="bottone grande" disabled={occupato}>{nuovo ? 'Crea account' : 'Accedi'}</button>
        </form>
      </div>
      <p className="muto piccolo centro"><Link to="/privacy">Privacy</Link></p>
    </section>
  );
}

const MSG_ETA = 'Per giocare devi dichiarare di avere almeno 14 anni.';

/** La dichiarazione richiesta a tutti, comunque siano entrati. */
function CasellaEta({ spuntata, cambia }: { spuntata: boolean; cambia: (v: boolean) => void }) {
  return (
    <label className="casella">
      <input type="checkbox" checked={spuntata} onChange={e => cambia(e.target.checked)} />
      <span>Dichiaro di avere almeno 14 anni e ho letto l'<Link to="/privacy">informativa sulla privacy</Link>.</span>
    </label>
  );
}

/** Chi aveva già un account senza aver risposto: lo si chiede una volta, poi si prosegue. */
export function DichiaraEta() {
  const { utente, aggiorna } = useAuth();
  const [spuntata, setSpuntata] = useState(false);
  const { occupato, errore, esegui, setErrore } = useAzione();

  const invia = (e: FormEvent) => {
    e.preventDefault();
    if (!spuntata) { setErrore(MSG_ETA); return; }
    void esegui(async () => {
      if (!utente) return;
      await salvaDichiarazione(utente.uid);
      await aggiorna();
    });
  };

  return (
    <section className="ingresso">
      <h1>Una conferma</h1>
      <p className="muto">Te la chiediamo una volta sola, poi torni a giocare.</p>
      <form onSubmit={invia} className="pass modulo">
        <CasellaEta spuntata={spuntata} cambia={setSpuntata} />
        {errore && <p className="errore" role="alert">{errore}</p>}
        <button type="submit" className="bottone grande" disabled={occupato}>Continua</button>
      </form>
      <p className="muto piccolo"><button className="link" onClick={() => void esci()}>Esci</button></p>
    </section>
  );
}

/** Il segno di Google, richiesto sul pulsante di accesso: disegnato qui, senza richieste a terzi. */
function LogoGoogle() {
  return (
    <svg viewBox="0 0 48 48" width="20" height="20" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  );
}

export function VerificaEmail() {
  const { utente, aggiorna } = useAuth();
  const { occupato, errore, info, esegui } = useAzione();

  // Controlla da solo ogni 5 secondi: chi clicca il link in un'altra scheda torna e trova l'app già sbloccata.
  useEffect(() => {
    const t = setInterval(() => { void aggiorna(); }, 5000);
    return () => clearInterval(t);
  }, [aggiorna]);

  return (
    <section className="ingresso">
      <TabelloneEroe />
      <h1>Conferma la tua email</h1>
      <p>Ti abbiamo scritto a <strong>{utente?.email}</strong>. Apri il messaggio e tocca il link per confermare.</p>
      <p className="muto piccolo">Non lo trovi? Guarda anche nella posta indesiderata.</p>
      {errore && <p className="errore" role="alert">{errore}</p>}
      {info && <p className="ok" role="status">{info}</p>}
      <div className="azioni">
        <button className="bottone" disabled={occupato} onClick={() => void esegui(aggiorna)}>Ho confermato</button>
        <button className="bottone secondario" disabled={occupato}
          onClick={() => void esegui(async () => { if (utente) await reinviaVerifica(utente); return 'Email inviata di nuovo.'; })}>
          Reinvia l'email
        </button>
      </div>
      <p className="muto piccolo"><button className="link" onClick={() => void esci()}>Esci</button></p>
    </section>
  );
}

export function ScegliNickname() {
  const { utente, aggiorna } = useAuth();
  const [nickname, setNickname] = useState('');
  const [spuntata, setSpuntata] = useState(false);
  const { occupato, errore, esegui, setErrore } = useAzione();

  const invia = (e: FormEvent) => {
    e.preventDefault();
    const n = nickname.trim();
    if (!REGEX_NICKNAME.test(n)) { setErrore(MSG_NICKNAME); return; }
    if (!spuntata) { setErrore(MSG_ETA); return; }
    void esegui(async () => {
      if (!utente) return;
      if (!(await nicknameLibero(n))) { setErrore('Questo nickname è già preso: scegline un altro.'); return; }
      await creaProfilo(utente.uid, n);
      await aggiorna();
    });
  };

  return (
    <section className="ingresso">
      <h1>Come ti chiami in gioco?</h1>
      <p className="muto">È il nome che vedranno gli altri nelle classifiche. Lo potrai cambiare più avanti.</p>
      {/* Anteprima: così comparirai in classifica */}
      <div className="anteprima" aria-hidden="true">
        <span className="pos">1º</span><span>{nickname.trim() || 'Il tuo nickname'}</span><b>0</b>
      </div>
      <form onSubmit={invia} className="pass modulo">
        <label>Nickname
          <input value={nickname} maxLength={20} autoComplete="nickname" required onChange={e => setNickname(e.target.value)} />
        </label>
        <CasellaEta spuntata={spuntata} cambia={setSpuntata} />
        {errore && <p className="errore" role="alert">{errore}</p>}
        <button type="submit" className="bottone grande" disabled={occupato}>Continua</button>
      </form>
      <p className="muto piccolo"><button className="link" onClick={() => void esci()}>Esci</button></p>
    </section>
  );
}
