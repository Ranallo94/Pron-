import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { giocatoriMatch, idMatch, pulisciPronostico, turniKO } from '@prono/engine';
import { messaggioErrore } from '../auth/servizio';
import type { Competizione, MatchTennis, Scheda } from '../archivio/dati';
import { leggiMiaScheda, leggiRisultatiAdmin, salvaRisultati, salvaScheda, type MiaScheda } from './dati';

const SET = ['3-0', '3-1', '3-2'];
type Salvataggio = 'fermo' | 'attesa' | 'salvato' | 'errore';

/**
 * Compilazione del tabellone da 128: un turno per volta, salvataggio automatico.
 * Con `risultati` è la stessa schermata usata dall'admin per inserire gli esiti veri.
 */
export function Compilazione({ comp, uid, chiusa, risultati = false }: {
  comp: Competizione; uid: string; chiusa: boolean; risultati?: boolean;
}) {
  const giocatori = comp.descrittore.giocatori ?? {};
  const turni = useMemo(() => turniKO(128), []);
  const nomiTurni = useMemo(() => Object.fromEntries((comp.descrittore.turni ?? []).map(t => [t.id, t.nome])), [comp]);
  const primoTurno = useMemo(() => (comp.descrittore.draw ?? []).map(m => ({ a: m.slotA, b: m.slotB })), [comp]);

  const [scheda, setScheda] = useState<MiaScheda | null>(null);
  const [turno, setTurno] = useState('R128');
  const [stato, setStato] = useState<Salvataggio>('fermo');
  const [errore, setErrore] = useState('');
  const daSalvare = useRef<MiaScheda | null>(null);
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => {
    (risultati ? leggiRisultatiAdmin(comp.id) : leggiMiaScheda(comp.id, uid)).then(setScheda).catch(e => setErrore(messaggioErrore(e)));
  }, [comp.id, uid, risultati]);

  const scrivi = useCallback(async () => {
    window.clearTimeout(timer.current);
    const s = daSalvare.current;
    if (!s) return;
    daSalvare.current = null;
    try {
      await (risultati ? salvaRisultati(comp.id, s) : salvaScheda(comp.id, uid, s));
      setErrore('');
      if (!daSalvare.current) setStato('salvato');
    } catch (e) {
      daSalvare.current ??= s; // si ritenta alla prossima modifica
      setStato('errore');
      setErrore(messaggioErrore(e));
    }
  }, [comp.id, uid, risultati]);

  // Uscendo dalla pagina (o mettendo l'app in secondo piano) si salva subito quello che manca
  useEffect(() => {
    const nascosta = () => { if (document.visibilityState === 'hidden') void scrivi(); };
    document.addEventListener('visibilitychange', nascosta);
    return () => { document.removeEventListener('visibilitychange', nascosta); void scrivi(); };
  }, [scrivi]);

  if (!primoTurno.length) return <p className="muto">Il sorteggio non è ancora uscito: il tabellone comparirà qui appena pubblicato.</p>;
  if (!scheda) return errore ? <p className="errore">{errore}</p> : <p className="muto">Caricamento della tua scheda…</p>;

  const bracket = scheda.dati.bracket ?? {};
  const fatte = (id: string) => Object.values(bracket[id] ?? {}).filter(m => m.vincitore && (m.set || risultati)).length;
  const totaleFatte = turni.reduce((n, t) => n + fatte(t.id), 0);
  const bonus = comp.descrittore.bonus ?? [];
  const bonusFatti = bonus.filter(b => scheda.dati.bonus?.[b.id]).length;

  const cambia = (nuova: MiaScheda) => {
    setScheda(nuova);
    daSalvare.current = nuova;
    setStato('attesa');
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => void scrivi(), 1200);
  };

  const scegli = (mid: string, scelta: MatchTennis) => {
    const conScelta: Scheda['bracket'] = { ...bracket, [turno]: { ...bracket[turno], [mid]: scelta } };
    const { bracket: pulito } = pulisciPronostico({ dimensione: 128, primoTurno, bracket: conScelta });
    cambia({ ...scheda, dati: { ...scheda.dati, bracket: pulito as Scheda['bracket'] } });
  };

  const nome = (pid: string) => giocatori[pid]?.nome ?? pid;
  const iTurno = turni.findIndex(t => t.id === turno);
  const finale = bracket.F?.F_01?.vincitore;

  return (
    <>
      <div className="avanzamento" role="status">
        <span><strong>{totaleFatte}</strong>/127 partite · <strong>{bonusFatti}</strong>/{bonus.length} bonus</span>
        <span className={stato === 'errore' ? 'errore' : 'muto'}>
          {chiusa ? 'Pronostici chiusi' : stato === 'attesa' ? 'Salvataggio…' : stato === 'salvato' ? 'Salvato ✓' : stato === 'errore' ? 'Non salvato' : ''}
        </span>
      </div>
      <progress max={127 + bonus.length} value={totaleFatte + bonusFatti} />
      {errore && <p className="errore" role="alert">{errore}</p>}
      {finale && <p>{risultati ? 'Campione' : 'Il tuo campione'}: <strong>{nome(finale)}</strong></p>}
      {risultati && <p className="muto piccolo">Per un ritiro o un walkover scegli chi passa e lascia i set vuoti. La classifica si ricalcola da sola.</p>}

      <div className="turni" role="tablist">
        {turni.map(t => (
          <button key={t.id} role="tab" aria-selected={turno === t.id}
            className={'turno-voce' + (turno === t.id ? ' attiva' : '') + (fatte(t.id) === t.matches ? ' completo' : '')}
            onClick={() => setTurno(t.id)}>
            {nomiTurni[t.id] ?? t.id}<span>{fatte(t.id)}/{t.matches}</span>
          </button>
        ))}
      </div>

      {Array.from({ length: turni[iTurno].matches }, (_, i) => {
        const mid = idMatch(turno, i);
        const { a, b } = giocatoriMatch(turni, primoTurno, bracket as Record<string, unknown>, turno, i);
        const scelta = bracket[turno]?.[mid];
        return (
          <div key={mid} className="match">
            {[a, b].map((pid, lato) => pid ? (
              <button key={pid} type="button" disabled={chiusa} aria-pressed={scelta?.vincitore === pid}
                className={'giocatore' + (scelta?.vincitore === pid ? ' scelto' : '')}
                onClick={() => scegli(mid, { vincitore: pid, set: scelta?.set })}>
                <span>{nome(pid)}</span>
                <span className="muto piccolo">{[giocatori[pid]?.seed ? `n. ${giocatori[pid].seed}` : '', giocatori[pid]?.naz].filter(Boolean).join(' · ')}</span>
              </button>
            ) : <div key={lato} className="giocatore vuoto muto">Da decidere nel turno precedente</div>)}
            {scelta?.vincitore && (
              <div className="set" role="group" aria-label="Punteggio in set">
                <span className="muto piccolo">in set</span>
                {SET.map(s => (
                  <button key={s} type="button" disabled={chiusa} aria-pressed={scelta.set === s}
                    className={'set-voce' + (scelta.set === s ? ' attiva' : '')}
                    onClick={() => scegli(mid, { vincitore: scelta.vincitore, set: s })}>{s}</button>
                ))}
              </div>
            )}
          </div>
        );
      })}

      {iTurno < turni.length - 1 && (
        <button type="button" className="bottone" onClick={() => { setTurno(turni[iTurno + 1].id); window.scrollTo({ top: 0 }); }}>
          Vai a: {nomiTurni[turni[iTurno + 1].id] ?? turni[iTurno + 1].id}
        </button>
      )}

      <div className="scheda">
        <strong>Bonus del torneo</strong>
        {bonus.map(b => (
          <label key={b.id} className="modulo">{b.label}
            <select disabled={chiusa} value={scheda.dati.bonus?.[b.id] ?? ''}
              onChange={e => {
                const nuovi = { ...scheda.dati.bonus };
                if (e.target.value) nuovi[b.id] = e.target.value; else delete nuovi[b.id];
                cambia({ ...scheda, dati: { ...scheda.dati, bonus: nuovi } });
              }}>
              <option value="">Scegli un giocatore</option>
              {Object.entries(giocatori).sort(([, x], [, y]) => x.nome.localeCompare(y.nome, 'it'))
                .map(([pid, g]) => <option key={pid} value={pid}>{g.nome}</option>)}
            </select>
          </label>
        ))}
      </div>

      {!risultati && <label className="casella">
        <input type="checkbox" disabled={chiusa} checked={scheda.visibile} onChange={e => cambia({ ...scheda, visibile: e.target.checked })} />
        <span>Mostra il mio tabellone agli altri iscritti anche prima della chiusura (alla chiusura diventa visibile comunque).</span>
      </label>}
    </>
  );
}
