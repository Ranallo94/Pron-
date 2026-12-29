/**
 * Porta dentro Pronò! le schermate ORIGINALI di Formulito (stessa struttura, stesso codice).
 *
 *   node scripts/porta-formulito.mjs
 *
 * Copia in app/src/formulito/originale/ i moduli di Formulito così come sono (circuito, caschi, classifica,
 * risultati, profilo, stagione, scuderie), ne ricava il foglio di stile confinato dentro `.formulito` e il
 * testo del regolamento. I moduli che leggevano Firebase (db.js, app.js, competizioni.js) NON si copiano:
 * in quella cartella ci sono le versioni di Pronò!, scritte a mano, che leggono l'archivio.
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { leggiEnvLocale } from './importa/comune.mjs';

const radice = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const dir = process.env.PRONO_SATELLITI_DIR || leggiEnvLocale(radice).PRONO_SATELLITI_DIR;
const da = join(dir, 'Formulito');
const a = join(radice, 'app', 'src', 'formulito', 'originale');
mkdirSync(a, { recursive: true });

const INTESTAZIONE = '// Copiato da Formulito con scripts/porta-formulito.mjs: non modificare a mano.\n';
const leggi = (f) => readFileSync(join(da, f), 'utf8').replace(/\r\n/g, '\n');
const scrivi = (f, testo) => writeFileSync(join(a, f), testo, 'utf8');

function sostituisci(testo, cerca, con, dove) {
  if (!testo.includes(cerca)) throw new Error(`porta-formulito: non trovo il punto da adattare in ${dove}`);
  return testo.replace(cerca, con);
}

for (const f of ['classifica', 'live', 'profilo', 'stagione', 'circuito', 'circuiti', 'caschi', 'griglia', 'pilota', 'ui', 'punteggi', 'scuderie', 'scuderie-logica', 'evento']) {
  let t = leggi(`js/${f}.js`);
  // I dati del Gran Premio non si scaricano più da un file: arrivano dall'archivio di Pronò!
  if (f === 'evento') t = sostituisci(t, "_inflight[compId] = fetch(file, { cache: 'no-cache' })", "_inflight[compId] = Promise.resolve(datiEvento(file))", f)
    .replace(/\.then\(r => \{\n\s*if \(!r\.ok\)[^\n]*\n\s*return r\.json\(\);\n\s*\}\)/, '')
    .replace("import { competizioneAttuale, getCompetizione } from './competizioni.js';", "import { competizioneAttuale, getCompetizione, datiEvento } from './competizioni.js';");
  // Nessuna richiesta a servizi esterni (privacy): la scheda pilota mostra solo i dati dell'archivio
  if (f === 'pilota') t = sostituisci(t, 'if (!jolpicaId) return Promise.resolve(null);', 'return Promise.resolve(null); // in Pronò! niente richieste a terzi\n  if (!jolpicaId) return Promise.resolve(null);', f);
  scrivi(`${f}.js`, INTESTAZIONE + t);
}

// ── Regolamento (la pagina statica di index.html) ────────────────────────
const html = leggi('index.html');
const inizio = html.indexOf('<div id="page-regolamento"');
const fine = html.indexOf('</main>', inizio);
if (inizio < 0 || fine < 0) throw new Error('porta-formulito: non trovo il regolamento in index.html');
const regolamento = html.slice(inizio, html.lastIndexOf('</div>', fine) + 6).replace(/<!--[\s\S]*?-->/g, '').trim()
  // In Pronò! c'è anche la classifica di stagione a punti totali: quella frase non vale più
  .replace(' (i punti non si sommano tra una gara e l\'altra)', '');
if (/€|montepremi|quota/i.test(regolamento)) throw new Error('porta-formulito: il regolamento contiene riferimenti a denaro');
scrivi('regolamento.html', regolamento + '\n');

// ── Foglio di stile confinato dentro .formulito ──────────────────────────
const SPAZIO = ':is(.formulito, .fh-editor)';
function confina(sel) {
  const s = sel.trim();
  if (/^(:root)$/.test(s)) return '.formulito, .fh-editor';
  if (/^(html|body)$/.test(s)) return '.formulito';
  if (s === '*' || s === '*::before' || s === '*::after') return `${SPAZIO} ${s}`;
  if (/^html\[/.test(s)) return s.replace(/^html/, '.formulito');
  if (/^(html|body)\b/.test(s)) return s.replace(/^(html|body)/, '.formulito');
  if (/^(dialog)?(\.fh-editor|#fh-editor|\.gg-ghost)/.test(s)) return s;
  return `${SPAZIO} ${s}`;
}

function elabora(css) {
  let out = '', i = 0;
  while (i < css.length) {
    const apre = css.indexOf('{', i);
    if (apre < 0) break;
    const testa = css.slice(i, apre).trim();
    let livello = 1, j = apre + 1;
    for (; j < css.length && livello; j++) { if (css[j] === '{') livello++; else if (css[j] === '}') livello--; }
    const corpo = css.slice(apre + 1, j - 1);
    i = j;
    if (testa.startsWith('@media') || testa.startsWith('@supports')) out += `${testa} {\n${elabora(corpo)}}\n`;
    else if (testa.startsWith('@')) out += `${testa} {${corpo}}\n`;
    else {
      // le virgole dentro :is(...) / :not(...) non separano i selettori
      const parti = testa.split(/,(?![^()]*\))/);
      out += `${parti.map(confina).join(',\n')} {${corpo}}\n`;
    }
  }
  return out;
}

const css = leggi('style.css').replace(/\/\*[\s\S]*?\*\//g, '').replace(/@(import|charset)[^;]*;/g, '');
scrivi('stile.css', '/* Copiato da Formulito con scripts/porta-formulito.mjs: non modificare a mano. */\n' + elabora(css));
console.log('Formulito portato in app/src/formulito/originale/');
