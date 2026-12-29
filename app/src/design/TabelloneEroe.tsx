/**
 * Il marchio in grande: un tabellone a eliminazione in cui un percorso si accende turno dopo turno
 * fino in cima. È l'unico momento animato della Home.
 */
const Y = [10, 34, 58, 82, 106, 130, 154, 178];

// Ogni incontro: due linee orizzontali che si chiudono in una sola, al turno successivo
function turno(x: number, x2: number, ys: number[]) {
  const d: string[] = [], out: number[] = [];
  for (let i = 0; i < ys.length; i += 2) {
    const m = (ys[i] + ys[i + 1]) / 2;
    d.push(`M${x} ${ys[i]}H${x2}V${ys[i + 1]}H${x}M${x2} ${m}H${x2 + 12}`);
    out.push(m);
  }
  return { d: d.join(''), out };
}

const t1 = turno(4, 70, Y);
const t2 = turno(82, 148, t1.out);
const t3 = turno(160, 226, t2.out);
const BASE = t1.d + t2.d + t3.d;
// Il percorso vincente: dalla sesta linea di partenza fino in cima
const PERCORSO = `M4 ${Y[5]}H70V${t1.out[2]}H148V${t2.out[1]}H226V${t3.out[0]}H266`;

export function TabelloneEroe() {
  return (
    <svg className="tabellone-eroe" viewBox="0 0 300 188" aria-hidden="true">
      <path className="linee" d={BASE} />
      <path className="alone" d={PERCORSO} pathLength={1} />
      <path className="percorso" d={PERCORSO} pathLength={1} />
      <g className="vetta" transform={`translate(276 ${t3.out[0]})`}>
        <circle r="15" />
        <path d="M0-8L2.4-2.6L8.2-2.2L3.8 1.6L5.2 7.4L0 4.2L-5.2 7.4L-3.8 1.6L-8.2-2.2L-2.4-2.6Z" />
      </g>
    </svg>
  );
}
