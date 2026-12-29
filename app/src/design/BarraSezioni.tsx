import { Icona, type NomeIcona } from './Icone';

export interface Sezione<T extends string> { id: T; nome: string; icona: NomeIcona }

/** La barra in basso appartiene alla competizione aperta: le sue sezioni, sempre sotto il pollice. */
export function BarraSezioni<T extends string>({ voci, attiva, scegli }: { voci: Sezione<T>[]; attiva: T; scegli: (id: T) => void }) {
  return (
    <nav className="tabbar" aria-label="Sezioni della competizione">
      {voci.map(v => (
        <button key={v.id} type="button" className={'tab' + (attiva === v.id ? ' attiva' : '')} aria-current={attiva === v.id}
          onClick={() => { scegli(v.id); window.scrollTo({ top: 0 }); }}>
          <Icona nome={v.icona} size={22} />
          <span>{v.nome}</span>
        </button>
      ))}
    </nav>
  );
}
