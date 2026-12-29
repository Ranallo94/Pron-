import { useState } from 'react';
import { messaggioErrore } from '../auth/servizio';
import { attivaNotifiche, disattivaNotifiche, provaNotifica, statoNotifiche } from './push';

/** La scheda con cui si accendono gli avvisi su questo telefono. */
export function Notifiche({ uid }: { uid: string }) {
  const [stato, setStato] = useState(() => statoNotifiche(uid));
  const [occupato, setOccupato] = useState(false);
  const [messaggio, setMessaggio] = useState('');

  const esegui = async (fn: () => Promise<void>) => {
    setOccupato(true); setMessaggio('');
    try { await fn(); } catch (e) { setMessaggio(messaggioErrore(e)); } finally { setOccupato(false); }
  };

  return (
    <div className="scheda">
      <strong>Notifiche</strong>
      <span className="muto">Un avviso quando sei approvato, quando si aprono i pronostici e il giorno prima della scadenza.</span>
      {stato === 'non_disponibili' && <span className="muto piccolo">Non ancora disponibili su questo dispositivo.</span>}
      {stato === 'da_installare' && (
        <>
          <span className="piccolo">Su iPhone e iPad serve prima aggiungere Pronò! alla schermata Home (iOS 16.4 o successivo):</span>
          <ol className="piccolo passi">
            <li>apri questo sito in Safari;</li>
            <li>tocca <strong>Condividi</strong>, il quadrato con la freccia in su;</li>
            <li>scegli <strong>Aggiungi alla schermata Home</strong>;</li>
            <li>apri Pronò! dalla nuova icona, accedi e torna qui.</li>
          </ol>
        </>
      )}
      {stato === 'bloccate' && <span className="muto piccolo">Le hai bloccate: riattivale dalle impostazioni del browser per questo sito.</span>}
      {stato === 'da_attivare' && (
        <button type="button" className="bottone" disabled={occupato}
          onClick={() => void esegui(async () => setStato(await attivaNotifiche(uid)))}>Attiva le notifiche</button>
      )}
      {stato === 'attive' && (
        <div className="azioni">
          <button type="button" className="bottone secondario mini" disabled={occupato}
            onClick={() => void esegui(async () => { await provaNotifica(); setMessaggio('Inviata: dovrebbe arrivare tra pochi secondi.'); })}>Mandami una prova</button>
          <button type="button" className="bottone secondario mini" disabled={occupato}
            onClick={() => void esegui(async () => { await disattivaNotifiche(uid); setStato(statoNotifiche(uid)); })}>Disattiva</button>
        </div>
      )}
      {messaggio && <span className="piccolo" role="status">{messaggio}</span>}
    </div>
  );
}
