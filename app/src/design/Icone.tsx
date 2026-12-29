/** Icone disegnate con lo stesso tratto del marchio (linee ortogonali da tabellone), al posto delle emoji. */
export type NomeIcona = 'home' | 'esplora' | 'profilo' | 'impostazioni';

const TRACCIATI: Record<NomeIcona, string> = {
  home: 'M3 5H8V9.5H12.5M3 14H8V9.5M3 19H8M12.5 9.5V16.5H8M12.5 13H16.5M21 13A2.2 2.2 0 1 1 16.6 13A2.2 2.2 0 1 1 21 13',
  esplora: 'M11 4A7 7 0 1 1 11 18A7 7 0 1 1 11 4M16 16L21 21M13.5 8.5L12 12L8.5 13.5L10 10Z',
  profilo: 'M3 20V14H9V9H15V16H21V20ZM9 20V14M15 20V16M12 3V5.5',
  impostazioni: 'M4 7H9M15 7H20M4 17H13M19 17H20M9 4.5V9.5H15V4.5ZM13 14.5V19.5H19V14.5Z',
};

export function Icona({ nome, size = 24 }: { nome: NomeIcona; size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={TRACCIATI[nome]} />
    </svg>
  );
}
