import { useState } from 'react';
import { Campo, sportDi, type Sport } from '../design/Campo';
import { Locandina } from '../design/Locandina';
import { useVetrina } from '../design/vetrina';
import { CATALOGO } from '../domain/catalogo';
import { SPORT, useSportPreferiti } from '../preferenze';

type Filtro = Sport | 'tutti' | 'miei';
const FILTRI: [Filtro, string][] = [['tutti', 'Tutti'], ['calcio', 'Calcio'], ['tennis', 'Tennis'], ['f1', 'Motori']];

export function Esplora() {
  const vetrina = useVetrina();
  const { sport: miei } = useSportPreferiti();
  const [scelto, setFiltro] = useState<Filtro | null>(null);
  // Chi ha scelto i suoi sport parte da quelli
  const filtro: Filtro = scelto ?? (miei?.length ? 'miei' : 'tutti');
  const filtri: [Filtro, string][] = miei?.length ? [['miei', 'I tuoi'], ...FILTRI] : FILTRI;
  const passa = (sport?: string) => filtro === 'tutti' || (filtro === 'miei' ? !!miei?.includes(sportDi(sport)) : sportDi(sport) === filtro);
  const elenco = (vetrina ?? []).filter(v => passa(v.comp.sport));
  const attive = elenco.filter(v => !v.comp.archivio);
  const archivi = elenco.filter(v => v.comp.archivio);

  return (
    <section>
      <h1>Esplora</h1>
      <div className="filtri" role="tablist">
        {filtri.map(([k, n]) => (
          <button key={k} role="tab" aria-selected={filtro === k} className={filtro === k ? 'attivo' : ''} onClick={() => setFiltro(k)}>{n}</button>
        ))}
      </div>

      {vetrina === null && <div className="locandina attesa" aria-label="Caricamento" />}
      {attive.length > 0 && <><h2>Si gioca ora</h2><div className="scaffale">{attive.map(v => <Locandina key={v.comp.id} v={v} />)}</div></>}
      {archivi.length > 0 && <><h2>Già disputate</h2><div className="scaffale">{archivi.map(v => <Locandina key={v.comp.id} v={v} />)}</div></>}

      <h2>In cantiere</h2>
      {SPORT.map(([sport, nome]) => {
        const voci = CATALOGO.filter(c => c.sport === sport && passa(c.sport));
        return voci.length > 0 && (
          <div key={sport}>
            <h3 className="cantiere-sport">{nome}</h3>
            <ul className="cantiere">
              {voci.map(c => (
                <li key={c.id}>
                  <Campo sport={c.sport} />
                  <div><strong>{c.nome}</strong><span className="muto">{c.descrizione}</span></div>
                </li>
              ))}
            </ul>
          </div>
        );
      })}
    </section>
  );
}
