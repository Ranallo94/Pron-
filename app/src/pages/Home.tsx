import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../auth/AuthProvider';
import { Locandina } from '../design/Locandina';
import { TabelloneEroe } from '../design/TabelloneEroe';
import { useVetrina } from '../design/vetrina';
import { Campo } from '../design/Campo';
import cangurito from '../design/cangurito.webp';

/** Prossimo appuntamento annunciato: il tabellone principale degli Australian Open (11:00 a Melbourne). */
const PROSSIMO = { id: 'australian-open-2027', nome: 'Cangurito', quando: Date.parse('2027-01-17T00:00:00Z') };

function useManca(traguardo: number) {
  const [ora, setOra] = useState(() => Date.now());
  useEffect(() => { const t = setInterval(() => setOra(Date.now()), 30_000); return () => clearInterval(t); }, []);
  const min = Math.max(0, Math.floor((traguardo - ora) / 60_000));
  return { giorni: Math.floor(min / 1440), ore: Math.floor(min / 60) % 24, minuti: min % 60, finito: min === 0 };
}

export function Home() {
  const { profilo } = useAuth();
  const vetrina = useVetrina();
  const manca = useManca(PROSSIMO.quando);
  const aperta = vetrina?.find(v => v.comp.id === PROSSIMO.id);
  const attive = vetrina?.filter(v => !v.comp.archivio) ?? [];
  const mie = vetrina?.filter(v => v.mia) ?? [];
  const podi = mie.filter(v => v.mia!.posizione <= 3).length;

  return (
    <section className="home">
      <p className="saluto">{profilo ? `Ciao ${profilo.nickname}` : 'Benvenuto'}</p>
      {/* Il torneo ha i suoi colori (il blu del campo di Melbourne) e la sua mascotte; il resto dell'app resta Pronò! */}
      <div className="eroe cangurito">
        <Campo sport="tennis" />
        <img className="mascotte" src={cangurito} alt="Il canguro di Cangurito con racchetta e coppa" width="628" height="720" />
        <h1>{PROSSIMO.nome}</h1>
        <p className="eroe-luogo">Melbourne, dal 17 gennaio</p>
        {manca.finito ? <p className="eroe-nota">Il torneo è cominciato.</p> : (
          <div className="conto" role="timer" aria-label={`Mancano ${manca.giorni} giorni, ${manca.ore} ore e ${manca.minuti} minuti`}>
            <span><b>{manca.giorni}</b>giorni</span>
            <span><b>{String(manca.ore).padStart(2, '0')}</b>ore</span>
            <span><b>{String(manca.minuti).padStart(2, '0')}</b>minuti</span>
          </div>
        )}
        <TabelloneEroe />
        {aperta
          ? <Link className="bottone grande" to={`/c/${PROSSIMO.id}`}>{aperta.comp.descrittore.draw?.length ? 'Compila il tuo tabellone' : 'Iscriviti a Cangurito'}</Link>
          : <p className="eroe-nota">Le iscrizioni aprono presto. Il tabellone da 128 esce qualche giorno prima del via.</p>}
      </div>

      {attive.filter(v => v.comp.id !== PROSSIMO.id).map(v => <Locandina key={v.comp.id} v={v} />)}

      {mie.length > 0 && (
        <Link to="/profilo" className="bacheca-breve">
          <span><b>{mie.length}</b> {mie.length === 1 ? 'competizione giocata' : 'competizioni giocate'}</span>
          <span><b>{podi}</b> {podi === 1 ? 'podio' : 'podi'}</span>
          <span><b>{Math.min(...mie.map(v => v.mia!.posizione))}º</b> il tuo meglio</span>
        </Link>
      )}

      <h2>Chi ha vinto</h2>
      {vetrina === null && <div className="locandina attesa" aria-label="Caricamento" />}
      <div className="scaffale">
        {vetrina?.filter(v => v.comp.archivio).map(v => <Locandina key={v.comp.id} v={v} />)}
      </div>
    </section>
  );
}
