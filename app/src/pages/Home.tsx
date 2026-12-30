import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../auth/AuthProvider';
import { TEMI_PREDEFINITI, type Tema } from '../archivio/tema';
import { firebaseConfigurato } from '../firebase';
import { leggiIscrizione, type StatoIscrizione } from '../live/dati';
import { sportDi } from '../design/Campo';
import { useVetrina, type Vetrina } from '../design/vetrina';
import { useSportPreferiti } from '../preferenze';
import cangurito from '../design/cangurito.webp';

/** Prossimo appuntamento annunciato: il tabellone principale degli Australian Open (11:00 a Melbourne). */
const PROSSIMO = { id: 'australian-open-2027', nome: 'Cangurito', quando: Date.parse('2027-01-17T00:00:00Z') };

function useManca(traguardo: number) {
  const [ora, setOra] = useState(() => Date.now());
  useEffect(() => { const t = setInterval(() => setOra(Date.now()), 30_000); return () => clearInterval(t); }, []);
  const min = Math.max(0, Math.floor((traguardo - ora) / 60_000));
  return { giorni: Math.floor(min / 1440), ore: Math.floor(min / 60) % 24, minuti: min % 60, finito: min === 0 };
}

function useIscrizione(uid?: string) {
  const [stato, setStato] = useState<StatoIscrizione | null>(null);
  useEffect(() => {
    if (!firebaseConfigurato || !uid) return;
    leggiIscrizione(PROSSIMO.id, uid).then(setStato).catch(() => setStato(null));
  }, [uid]);
  return stato;
}

/** La cosa da fare adesso: una frase e un solo pulsante. */
function azione(stato: StatoIscrizione | null, sorteggio: boolean): { frase: string; bottone: string } {
  if (stato === 'in_attesa') return { frase: 'Richiesta inviata: aspetta l\'approvazione.', bottone: 'Guarda il torneo' };
  if (stato === 'approvato') {
    return sorteggio
      ? { frase: 'Sei dentro: il tabellone è uscito.', bottone: 'Compila il tuo tabellone' }
      : { frase: 'Sei dentro. Il tabellone esce verso il 14 gennaio.', bottone: 'Guarda il torneo' };
  }
  return { frase: 'Indovina chi passa ogni turno, fino al campione.', bottone: 'Iscriviti' };
}

export function Home() {
  const { profilo, utente } = useAuth();
  const vetrina = useVetrina();
  const { sport } = useSportPreferiti();
  const manca = useManca(PROSSIMO.quando);
  const iscrizione = useIscrizione(utente?.uid);
  const aperta = vetrina?.find(v => v.comp.id === PROSSIMO.id);
  const altre = vetrina?.filter(v => !v.comp.archivio && v.comp.id !== PROSSIMO.id) ?? [];
  const archivio = vetrina?.filter(v => v.comp.archivio) ?? [];
  const scelte = sport?.length ? archivio.filter(v => sport.includes(sportDi(v.comp.sport))) : archivio;
  const mie = vetrina?.filter(v => v.mia) ?? [];
  const podi = mie.filter(v => v.mia!.posizione <= 3).length;
  const { frase, bottone } = azione(iscrizione, !!aperta?.comp.descrittore.draw?.length);

  return (
    <section className="home">
      <p className="saluto">{profilo ? `Ciao ${profilo.nickname}` : 'Benvenuto'}</p>

      <h2>Si gioca ora</h2>
      {/* Il torneo ha i suoi colori (il blu del campo di Melbourne) e la sua mascotte; il resto dell'app resta Pronò! */}
      <div className="eroe cangurito">
        <img className="mascotte" src={cangurito} alt="" width="628" height="720" />
        <h3>{PROSSIMO.nome}</h3>
        <p className="eroe-luogo">Australian Open<br />Melbourne, dal 17 gennaio</p>
        <p className="eroe-manca">
          {manca.finito ? 'Il torneo è cominciato' : manca.giorni > 0
            ? <><b>{manca.giorni}</b> {manca.giorni === 1 ? 'giorno' : 'giorni'} al via</>
            : <><b>{manca.ore}h {String(manca.minuti).padStart(2, '0')}m</b> al via</>}
        </p>
        <p className="eroe-nota">{aperta ? frase : 'Le iscrizioni aprono presto.'}</p>
        {aperta && <Link className="bottone grande" to={`/c/${PROSSIMO.id}`}>{bottone}</Link>}
      </div>

      {altre.map(v => <Riga key={v.comp.id} v={v} />)}

      {mie.length > 0 && (
        <>
          <h2>I tuoi risultati</h2>
          <Link to="/profilo" className="bacheca-breve">
            <span><b>{mie.length}</b>{mie.length === 1 ? 'torneo' : 'tornei'}</span>
            <span><b>{podi}</b>{podi === 1 ? 'podio' : 'podi'}</span>
            <span><b>{Math.min(...mie.map(v => v.mia!.posizione))}º</b>il tuo meglio</span>
          </Link>
        </>
      )}

      <h2>Chi ha vinto</h2>
      {vetrina === null && <div className="locandina attesa" aria-label="Caricamento" />}
      <ul className="vinti">{scelte.map(v => <li key={v.comp.id}><Riga v={v} /></li>)}</ul>
      {vetrina !== null && scelte.length < archivio.length && (
        <p className="muto piccolo">Vedi solo i tuoi sport. <Link to="/impostazioni">Cambia</Link></p>
      )}
    </section>
  );
}

/** Una competizione in una riga: nome, chi ha vinto, dove sei arrivato. */
function Riga({ v }: { v: Vetrina }) {
  const { comp, voci, mia } = v;
  const colore = (comp.tema as Tema | undefined)?.accento ?? TEMI_PREDEFINITI[comp.id]?.accento;
  return (
    <Link to={`/c/${comp.id}`} className="vinto" style={colore ? { borderLeftColor: colore } : undefined}>
      <span>
        <strong>{comp.nome}</strong>
        <small>{voci[0] ? `Ha vinto ${voci[0].nickname}` : comp.descrizione}</small>
      </span>
      {mia && <b>{mia.posizione}º</b>}
    </Link>
  );
}
