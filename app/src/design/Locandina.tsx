import type { CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import { TEMI_PREDEFINITI, type Tema } from '../archivio/tema';
import { Campo, sportDi } from './Campo';
import type { Vetrina } from './vetrina';

/** La competizione come locandina: i suoi colori, il suo campo, il suo podio. */
export function Locandina({ v }: { v: Vetrina }) {
  const { comp, voci, mia } = v;
  const t = (comp.tema as Tema | undefined)?.accento ? (comp.tema as Tema) : TEMI_PREDEFINITI[comp.id];
  const stile = t ? { '--l-sfondo': t.superficie, '--l-fondo': t.sfondo, '--l-accento': t.accento, '--l-muto': t.muto, '--l-testo': t.testo, '--l-su': t.suAccento } as CSSProperties : undefined;
  // Secondo, primo, terzo: l'ordine dei gradini di un podio
  const podio = [voci[1], voci[0], voci[2]];

  return (
    <Link to={`/c/${comp.id}`} className="locandina" style={stile}>
      <Campo sport={sportDi(comp.sport)} />
      <div className="locandina-testa">
        <h3>{comp.nome}</h3>
        <p>{comp.archivio ? `${comp.numeri?.partecipanti ?? voci.length} in gara` : comp.id === 'australian-open-2027' ? 'Australian Open, singolare maschile' : comp.descrizione}</p>
      </div>
      {voci.length >= 3 && (
        <ol className="gradini">
          {podio.map((p, i) => (
            <li key={p.sid} className={`gradino g${[2, 1, 3][i]}${mia?.sid === p.sid ? ' io' : ''}`}>
              <span className="chi">{p.nickname}</span>
              <span className="base"><b>{p.totale}</b></span>
            </li>
          ))}
        </ol>
      )}
      {mia && <p className="locandina-mia">Tu sei {mia.posizione}º con {mia.totale} punti</p>}
    </Link>
  );
}
