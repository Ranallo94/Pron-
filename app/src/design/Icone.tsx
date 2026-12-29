/** Icone disegnate con lo stesso tratto del marchio (linee ortogonali da tabellone), al posto delle emoji. */
export type NomeIcona =
  'home' | 'esplora' | 'profilo' | 'impostazioni' | 'classifica' | 'tabellone' | 'pronostici' | 'regole' | 'mio' | 'risultati';

export const TRACCIATI: Record<NomeIcona, string> = {
  home: 'M3 5H8V9.5H12.5M3 14H8V9.5M3 19H8M12.5 9.5V16.5H8M12.5 13H16.5M21 13A2.2 2.2 0 1 1 16.6 13A2.2 2.2 0 1 1 21 13',
  esplora: 'M11 4A7 7 0 1 1 11 18A7 7 0 1 1 11 4M16 16L21 21M13.5 8.5L12 12L8.5 13.5L10 10Z',
  profilo: 'M3 20V14H9V9H15V16H21V20ZM9 20V14M15 20V16M12 3V5.5',
  impostazioni: 'M4 7H9M15 7H20M4 17H13M19 17H20M9 4.5V9.5H15V4.5ZM13 14.5V19.5H19V14.5Z',
  classifica: 'M9 6H20M9 12H20M9 18H20M4 5L5 4.5V8M3.8 11H5.5L3.8 13.5H5.7M3.8 16H5.5L4.5 17.7L5.5 19.3H3.8',
  tabellone: 'M3 4H8V9H13M3 9H8M3 15H8V20H3M8 17.5H13V9M13 13H21',
  pronostici: 'M5 3H19V21H5ZM8.5 9L10 10.5L13 7.5M8.5 16L10 17.5L13 14.5M15 9.5H16M15 16.5H16',
  regole: 'M4 5C7 3.5 10 4 12 6C14 4 17 3.5 20 5V19C17 17.5 14 18 12 20C10 18 7 17.5 4 19ZM12 6V20',
  mio: 'M12 4A4 4 0 1 1 12 12A4 4 0 1 1 12 4M4.5 20C5.5 16 8.5 14.5 12 14.5C15.5 14.5 18.5 16 19.5 20',
  risultati: 'M5 21V4M5 4H19L16 8.5L19 13H5',
};

export function Icona({ nome, size = 24 }: { nome: NomeIcona; size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={TRACCIATI[nome]} />
    </svg>
  );
}
