import { useEffect, type CSSProperties } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { useAuth } from './auth/AuthProvider';
import { TEMI_PREDEFINITI, type Tema } from './archivio/tema';
import type { Competizione } from './archivio/dati';
import cangurito from './design/cangurito.webp';
import { Icona } from './design/Icone';
import { useVetrina } from './design/vetrina';

const SEZIONI = [
  { to: '/', etichetta: 'Home', icona: 'home' as const, fine: true },
  { to: '/esplora', etichetta: 'Esplora', icona: 'esplora' as const },
  { to: '/profilo', etichetta: 'Profilo', icona: 'profilo' as const },
  { to: '/impostazioni', etichetta: 'Impostazioni', icona: 'impostazioni' as const },
];

/** Il colore d'accento della competizione: la riga la riconosci prima di leggerla. */
const accento = (c: Competizione) => (c.tema as Tema | undefined)?.accento ?? TEMI_PREDEFINITI[c.id]?.accento;

/**
 * Menu laterale: è la navigazione dell'app. Si apre toccando il logo in alto a sinistra (che ruota):
 * chi sei, il torneo in corso, le sezioni e l'archivio.
 */
export function Menu({ aperto, chiudi }: { aperto: boolean; chiudi: () => void }) {
  const { profilo } = useAuth();
  const vetrina = useVetrina();
  const { pathname } = useLocation();

  // Si chiude cambiando pagina o premendo Esc
  useEffect(() => { chiudi(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [pathname]);
  useEffect(() => {
    if (!aperto) return;
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') chiudi(); };
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [aperto, chiudi]);

  const attive = (vetrina ?? []).filter(v => !v.comp.archivio && v.comp.stato !== 'conclusa');
  const archivio = (vetrina ?? []).filter(v => v.comp.archivio);

  return (
    <>
      <div className={'menu-velo' + (aperto ? ' aperto' : '')} onClick={chiudi} aria-hidden="true" />
      <aside id="menu-laterale" className={'menu' + (aperto ? ' aperto' : '')} aria-label="Menu" aria-hidden={!aperto}
        {...(aperto ? {} : { inert: true })}>
        {profilo && (
          <Link to="/profilo" className="menu-chi" onClick={chiudi}>
            <span className="iniziale">{profilo.nickname.slice(0, 1).toUpperCase()}</span>
            <span><strong>{profilo.nickname}</strong><small>Il tuo profilo</small></span>
          </Link>
        )}

        {attive.map(({ comp }) => (
          <Link key={comp.id} to={`/c/${comp.id}`} className="menu-torneo" onClick={chiudi}>
            <small>Si gioca</small>
            <strong>{comp.nome}</strong>
            {comp.id === 'australian-open-2027' && <img src={cangurito} alt="" width="628" height="720" />}
          </Link>
        ))}

        <ul className="menu-lista">
          {SEZIONI.map(s => (
            <li key={s.to}>
              <NavLink to={s.to} end={'fine' in s} onClick={chiudi} className={({ isActive }) => 'menu-voce' + (isActive ? ' attiva' : '')}>
                <Icona nome={s.icona} size={22} /> {s.etichetta}
              </NavLink>
            </li>
          ))}
        </ul>

        {archivio.length > 0 && (
          <>
            <h2 className="menu-titolo">Archivio</h2>
            <ul className="menu-lista">
              {archivio.map(({ comp, mia }) => (
                <li key={comp.id}>
                  <NavLink to={`/c/${comp.id}`} onClick={chiudi} className={({ isActive }) => 'menu-voce archivio' + (isActive ? ' attiva' : '')}
                    style={{ '--punto': accento(comp) } as CSSProperties}>
                    {comp.nome}
                    {mia && <span className="menu-pos">{mia.posizione}º</span>}
                  </NavLink>
                </li>
              ))}
            </ul>
          </>
        )}
        <p className="menu-piede"><Link to="/privacy" onClick={chiudi}>Privacy</Link></p>
      </aside>
    </>
  );
}
