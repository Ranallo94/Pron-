import { useState } from 'react';
import { Campo, sportDi, type Sport } from '../design/Campo';
import { Locandina } from '../design/Locandina';
import { useVetrina } from '../design/vetrina';
import { CATALOGO } from '../domain/catalogo';

const FILTRI: [Sport | 'tutti', string][] = [['tutti', 'Tutti'], ['calcio', 'Calcio'], ['tennis', 'Tennis'], ['f1', 'Formula 1']];

export function Esplora() {
  const vetrina = useVetrina();
  const [filtro, setFiltro] = useState<Sport | 'tutti'>('tutti');
  const passa = (sport?: string) => filtro === 'tutti' || sportDi(sport) === filtro;
  const elenco = (vetrina ?? []).filter(v => passa(v.comp.sport));
  const attive = elenco.filter(v => !v.comp.archivio);
  const archivi = elenco.filter(v => v.comp.archivio);

  return (
    <section>
      <h1>Esplora</h1>
      <div className="filtri" role="tablist">
        {FILTRI.map(([k, n]) => (
          <button key={k} role="tab" aria-selected={filtro === k} className={filtro === k ? 'attivo' : ''} onClick={() => setFiltro(k)}>{n}</button>
        ))}
      </div>

      {vetrina === null && <div className="locandina attesa" aria-label="Caricamento" />}
      {attive.length > 0 && <><h2>Si gioca ora</h2><div className="scaffale">{attive.map(v => <Locandina key={v.comp.id} v={v} />)}</div></>}
      {archivi.length > 0 && <><h2>Già disputate</h2><div className="scaffale">{archivi.map(v => <Locandina key={v.comp.id} v={v} />)}</div></>}

      <h2>In cantiere</h2>
      <ul className="cantiere">
        {CATALOGO.filter(c => passa(c.sport)).map(c => (
          <li key={c.id}>
            <Campo sport={sportDi(c.sport)} />
            <div><strong>{c.nome}</strong><span className="muto">{c.descrizione}</span></div>
          </li>
        ))}
      </ul>
    </section>
  );
}
