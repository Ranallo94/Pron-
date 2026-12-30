import { CIRCUITI } from '../formulito/originale/circuiti.js';

// "f1" raccoglie tutti i motori (Formula 1 e MotoGP): il codice resta quello delle preferenze già salvate
/** Il terreno di gioco di ogni sport, a sole linee: è il disegno che distingue una locandina dall'altra. */
export type Sport = 'calcio' | 'tennis' | 'f1';

export const sportDi = (sport?: string): Sport => {
  const s = sport?.toLowerCase() ?? '';
  return s === 'tennis' ? 'tennis' : s.startsWith('formula') || s.startsWith('moto') || s === 'f1' ? 'f1' : 'calcio';
};

function pista(id: string) {
  const c = (CIRCUITI as Record<string, { pts: number[][]; w: number; h: number }>)[id];
  return { d: `M${c.pts.map(p => p.join(' ')).join('L')}Z`, box: `-40 -40 ${c.w + 80} ${c.h + 80}` };
}

export function Campo({ sport, circuito = 'monza' }: { sport: Sport; circuito?: string }) {
  if (sport === 'f1') {
    const p = pista(circuito);
    return (
      <svg className="campo pista" viewBox={p.box} preserveAspectRatio="xMidYMid meet" aria-hidden="true">
        <path d={p.d} strokeWidth="26" className="asfalto" />
        <path d={p.d} strokeWidth="4" strokeDasharray="16 18" />
      </svg>
    );
  }
  return (
    <svg className="campo" viewBox="0 0 200 130" aria-hidden="true">
      {sport === 'tennis' ? (
        <path d="M8 8H192V122H8ZM8 24H192M8 106H192M50 24V106M150 24V106M50 65H150M100 2V128M8 65H16M184 65H192" />
      ) : (
        <>
          <path d="M8 8H192V122H8ZM100 8V122M8 35H40V95H8M192 35H160V95H192M8 50H20V80H8M192 50H180V80H192" />
          <circle cx="100" cy="65" r="22" />
        </>
      )}
    </svg>
  );
}
