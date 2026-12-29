import { useEffect, useState } from 'react';
import { leggiRisultatoGP, leggiScheda, type Competizione as Comp, type GranPremio, type RisultatoGP, type SchedaF1, type VoceClassifica } from './dati';

/** Nome del pilota di quel Gran Premio (l'elenco cambia da GP a GP). */
const nomePilota = (gp: GranPremio, pid?: string | number | null) => {
  if (pid === null || pid === undefined || pid === '') return '—';
  const p = gp.piloti[String(pid)];
  return p ? p.cognome || p.nome : String(pid);
};

const BONUS: [string, string][] = [
  ['giroVeloce', 'Giro più veloce'], ['pitStopVeloce', 'Pit stop più veloce'], ['gommaLunga', 'Gomma più duratura'],
  ['primoRitirato', 'Primo ritirato'], ['maggiorGuadagno', 'Maggior guadagno'], ['safetyCar', 'Safety Car'],
];

function useRisultato(comp: Comp, gpId: string) {
  const [ris, setRis] = useState<RisultatoGP | null | undefined>(undefined);
  useEffect(() => {
    let vivo = true;
    setRis(undefined);
    leggiRisultatoGP(comp.id, gpId).then(r => { if (vivo) setRis(r); }).catch(() => { if (vivo) setRis(null); });
    return () => { vivo = false; };
  }, [comp.id, gpId]);
  return ris;
}

function SceltaGP({ elenco, gpId, scegli }: { elenco: GranPremio[]; gpId: string; scegli: (id: string) => void }) {
  return (
    <select value={gpId} onChange={e => scegli(e.target.value)} aria-label="Gran Premio">
      {elenco.map(g => <option key={g.id} value={g.id}>{g.nome}{g.sprint ? ' · Sprint' : ''}</option>)}
    </select>
  );
}

/** Un Gran Premio: classifica del weekend, scuderie e ordine d'arrivo ufficiale. */
export function TabGranPremi({ comp, apri }: { comp: Comp; apri: (sid: string, gpId: string) => void }) {
  const elenco = comp.descrittore.gp ?? [];
  const [gpId, setGpId] = useState(elenco.at(-1)?.id ?? '');
  const gp = elenco.find(g => g.id === gpId);
  const ris = useRisultato(comp, gpId);
  if (!gp) return null;

  return (
    <>
      <SceltaGP elenco={elenco} gpId={gpId} scegli={setGpId} />
      <p className="muto piccolo">{gp.nomeEsteso}</p>
      {ris === undefined && <p className="muto">Caricamento…</p>}
      {ris === null && <p className="muto">Risultati non disponibili.</p>}
      {ris && (
        <>
          <ol className="classifica">
            {ris.classifica.map(v => (
              <li key={v.sid} className="voce">
                <span className="pos">{v.pos}</span>
                <button className="nome link-nudo" onClick={() => apri(v.sid, gp.id)}>{v.nickname}</button>
                <span className="punti">{v.punti}</span>
              </li>
            ))}
          </ol>

          {ris.scuderie.length > 0 && (
            <div className="scheda">
              <strong>Scuderie</strong>
              {ris.scuderie.map((s, i) => <div key={s.nome} className="riga"><span>{i + 1}. {s.nome}</span><strong>{s.punti}</strong></div>)}
            </div>
          )}

          {([['Gara', ris.gara.arrivo, 10], ['Qualifiche', ris.qualifica.griglia, 10], ['Sprint', ris.sprint?.top8, 8]] as const)
            .map(([titolo, ordine, quanti]) => ordine && (
              <details key={titolo} className="scheda" open={titolo === 'Gara'}>
                <summary><strong>{titolo}</strong> <span className="muto piccolo">primi {quanti}</span></summary>
                {ordine.slice(0, quanti).map((pid, i) => <div key={i} className="partita2"><span>{i + 1}. {nomePilota(gp, pid)}</span></div>)}
              </details>
            ))}

          <div className="scheda">
            <strong>Bonus</strong>
            {BONUS.map(([k, n]) => (
              <span key={k}>{n}: <strong>{k === 'safetyCar' ? ris.gara.bonus?.[k] ?? '—' : nomePilota(gp, ris.gara.bonus?.[k] as string)}</strong></span>
            ))}
          </div>
        </>
      )}
    </>
  );
}

/** La scheda di un partecipante in un GP, confrontata con l'ordine reale. */
export function TabPronosticiF1({ comp, voci, mio, scelto, setScelto, gpScelto, setGp }: {
  comp: Comp; voci: VoceClassifica[]; mio: string | null; scelto: string | null; setScelto: (s: string) => void;
  gpScelto: string | null; setGp: (g: string) => void;
}) {
  const elenco = comp.descrittore.gp ?? [];
  const gpId = gpScelto ?? elenco.at(-1)?.id ?? '';
  const gp = elenco.find(g => g.id === gpId);
  const sid = scelto ?? mio ?? voci[0]?.sid ?? null;
  const ris = useRisultato(comp, gpId);
  const [scheda, setScheda] = useState<SchedaF1 | null | undefined>(undefined);

  useEffect(() => {
    if (!sid || !gpId) return;
    let vivo = true;
    setScheda(undefined);
    leggiScheda(comp.id, sid, gpId).then(s => { if (vivo) setScheda(s as SchedaF1 | null); }).catch(() => { if (vivo) setScheda(null); });
    return () => { vivo = false; };
  }, [comp.id, sid, gpId]);

  if (!gp) return null;
  const riga = ris?.classifica.find(v => v.sid === sid);

  return (
    <>
      <select value={sid ?? ''} onChange={e => setScelto(e.target.value)} aria-label="Partecipante">
        {voci.map(v => <option key={v.sid} value={v.sid}>{v.nickname}{v.sid === mio ? ' (tu)' : ''}</option>)}
      </select>
      <SceltaGP elenco={elenco} gpId={gpId} scegli={setGp} />

      {riga && (
        <div className="scheda">
          <div className="riga"><strong>{riga.nickname}</strong><span className="etichetta">{riga.punti} punti · {riga.pos}º</span></div>
          <div className="dettaglio">{Object.entries(riga.dettaglio).map(([k, v]) => <span key={k} className="chip">{k}: {v}</span>)}</div>
        </div>
      )}

      {(scheda === undefined || ris === undefined) && <p className="muto">Caricamento…</p>}
      {scheda === null && <p className="muto">Nessun pronostico per questo Gran Premio.</p>}
      {scheda && ris && (
        <>
          {([['Gara', scheda.gara?.arrivo, ris.gara.arrivo], ['Qualifiche', scheda.qualifica?.griglia, ris.qualifica.griglia],
            ['Sprint', scheda.sprint?.top8, ris.sprint?.top8]] as const).map(([titolo, mioOrdine, vero]) => mioOrdine && vero && (
            <details key={titolo} className="scheda" open={titolo === 'Gara'}>
              <summary><strong>{titolo}</strong> <span className="muto piccolo">pronostico · verde = posizione esatta</span></summary>
              {mioOrdine.map((pid, i) => {
                const reale = vero.indexOf(pid as string);
                return (
                  <div key={i} className="partita2">
                    <span className={pid && reale === i ? 'ok' : ''}>{i + 1}. {nomePilota(gp, pid)}</span>
                    <span className="muto piccolo">{pid && reale >= 0 && reale !== i ? `arrivato ${reale + 1}º` : ''}</span>
                  </div>
                );
              })}
            </details>
          ))}
          <div className="scheda">
            <strong>Bonus</strong>
            {BONUS.map(([k, n]) => {
              const prev = scheda.gara?.bonus?.[k]; const vero = ris.gara.bonus?.[k];
              const pari = ris.gara.bonus?.[`${k}Pari`] as string[] | undefined;
              const giusto = prev !== undefined && prev !== '' && (String(prev) === String(vero) || !!pari?.includes(prev as string));
              return (
                <span key={k}>{n}: {k === 'safetyCar' ? prev ?? '—' : nomePilota(gp, prev as string)}{' '}
                  <span className={giusto ? 'ok' : 'no'}>{giusto ? '✓' : '✗'}</span></span>
              );
            })}
          </div>
        </>
      )}
    </>
  );
}
