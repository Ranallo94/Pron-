/**
 * Monta dentro Pronò! le schermate originali di Formulito (vedi ./originale): selettore del Gran Premio,
 * Classifica (lista, circuito, scuderie, stagione), Risultati, Profilo e Regolamento.
 *
 * Il contenitore si crea UNA volta sola e si riattacca a ogni apertura: i moduli originali legano i loro
 * ascoltatori la prima volta e se li aspettano sempre sugli stessi elementi.
 */
import { STATE, impostaNavigazione } from './originale/app.js';
import { impostaDati } from './originale/db.js';
import {
  impostaGranPremi, getCompetizioni, getCompetizione, competizioneAttuale, setCompetizioneAttuale,
} from './originale/competizioni.js';
import { initClassifica, cleanupClassifica } from './originale/classifica.js';
import { initLive, cleanupLive } from './originale/live.js';
import { initProfilo } from './originale/profilo.js';
import { caricaCaschi, cascoDi, svgCasco } from './originale/caschi.js';
import regolamento from './originale/regolamento.html?raw';
import { TRACCIATI } from '../design/Icone';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const icona = (d) => `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
const PAGINE = [['classifica', TRACCIATI.classifica, 'Classifica'], ['live', TRACCIATI.risultati, 'Risultati'], ['profilo', TRACCIATI.mio, 'Profilo'], ['regolamento', TRACCIATI.regole, 'Regole']];
const medaglia = (p) => ({ 1: '🥇', 2: '🥈', 3: '🥉' }[p] || `${p}°`);

const SCHELETRO = `
  <div class="app-header">
    <div class="header-comp-switch">
      <select id="header-competizione" class="header-comp-select" aria-label="Gran Premio"></select>
      <span id="header-edizione" class="header-edizione" style="display:none"></span>
    </div>
    <div class="header-user"><span id="header-username" class="header-username"></span></div>
  </div>
  <nav class="app-nav" id="app-nav">
    ${PAGINE.map(([p, i, n]) => `<button type="button" class="nav-item" data-page="${p}"><span class="nav-icon">${icona(i)}</span><span class="nav-label">${n}</span></button>`).join('')}
  </nav>
  <div class="app-main">
    <div id="page-classifica" class="page">
      <div class="page-header"><h2 class="page-title">🏅 Classifica</h2><span id="classifica-updated" class="page-subtitle"></span></div>
      <div class="seg" id="classifica-vista" role="tablist">
        <button type="button" class="on" data-cvista="lista">📋 Lista</button>
        <button type="button" data-cvista="circuito">🏎️ Circuito</button>
        <button type="button" data-cvista="scuderie">👥 Scuderie</button>
        <button type="button" data-cvista="stagione">🏆 Stagione</button>
      </div>
      <div id="classifica-circuito" style="display:none"></div>
      <div id="classifica-scuderie" style="display:none"></div>
      <div id="classifica-stagione" style="display:none"></div>
      <div class="classifica-search-wrap" id="classifica-search-wrap">
        <input id="classifica-search" type="text" class="classifica-search-input" placeholder="🔍 Cerca partecipante…" autocomplete="off">
      </div>
      <div id="classifica-container"></div>
    </div>
    <div id="page-live" class="page"></div>
    <div id="page-profilo" class="page">
      <div id="profilo-header-banner"></div>
      <div class="page-header"><h2 class="page-title" id="profilo-page-title">📊 Il mio profilo</h2></div>
      <div id="profilo-bacheca"></div>
      <div class="vista-switch" id="profilo-vista-switch" role="tablist">
        <button type="button" class="vista-btn active" data-vista="gara" role="tab"><span class="vista-btn-top">🏁 Gara attuale</span><span class="vista-btn-sub" id="profilo-vista-gara-nome">GP</span></button>
        <button type="button" class="vista-btn" data-vista="stagione" role="tab"><span class="vista-btn-top">📅 Stagione</span><span class="vista-btn-sub">tutti i GP</span></button>
      </div>
      <div id="profilo-vista-gara" class="vista active">
        <div id="profilo-score-card" class="score-card"></div>
        <div class="inner-tabs" id="profilo-inner-tabs">
          <button type="button" class="tab active" data-tab="tab-profilo-riepilogo">Riepilogo</button>
          <button type="button" class="tab" data-tab="tab-profilo-griglie">Griglie</button>
        </div>
        <div id="tab-profilo-riepilogo" class="tab-content active"><div id="profilo-breakdown"></div><div id="profilo-keypicks"></div></div>
        <div id="tab-profilo-griglie" class="tab-content"><div id="profilo-griglie-container"></div></div>
      </div>
      <div id="profilo-vista-stagione" class="vista"><div id="profilo-stagione"></div></div>
    </div>
    ${'' /* il regolamento è la pagina originale, inserita sotto */}
  </div>
  <div id="toast-container" class="toast-container"></div>
  <div id="modal-overlay" class="modal-overlay" style="display:none">
    <div class="modal-box">
      <div class="modal-header"><h3 id="modal-title"></h3><button type="button" id="modal-close" class="btn-icon">✕</button></div>
      <div id="modal-body" class="modal-body"></div>
      <div id="modal-footer" class="modal-footer"></div>
    </div>
  </div>`;

let radice = null;
let pagina = 'classifica';
let stagione = { voci: [], albo: [] };
let aggiornaStagioneVisibile = () => {};

const $ = (s) => radice.querySelector(s);

function crea() {
  radice = document.createElement('div');
  radice.className = 'formulito';
  radice.innerHTML = SCHELETRO;
  $('.app-main').insertAdjacentHTML('beforeend', regolamento);
  $('#app-nav').addEventListener('click', (e) => {
    const b = e.target.closest('[data-page]');
    if (b) { STATE.profiloUid = null; mostra(b.dataset.page); }
  });
  $('#header-competizione').addEventListener('change', (e) => {
    if (!setCompetizioneAttuale(e.target.value)) return;
    applicaGranPremio();
    mostra(pagina);
  });
  // Vista "Stagione" della classifica: i moduli originali gestiscono le altre tre
  $('#classifica-vista').addEventListener('click', () => queueMicrotask(() => aggiornaStagioneVisibile()));
  aggiornaStagioneVisibile = () => {
    const attiva = $('#classifica-vista [data-cvista="stagione"]').classList.contains('on');
    $('#classifica-stagione').style.display = attiva ? '' : 'none';
    if (attiva) disegnaStagione();
  };
  impostaNavigazione((p, o) => {
    STATE.profiloUid = o.uid && o.uid !== STATE.utente.id ? o.uid : null;
    mostra(p);
    radice.scrollIntoView({ block: 'start' });
  });
}

/** Punti totali della stagione, con le medaglie, e albo d'oro GP per GP. */
function disegnaStagione() {
  const io = STATE.utente.id;
  const righe = stagione.voci.map(v => `
    <div class="classifica-row classifica-row-link${v.sid === io ? ' row-me' : ''} ${v.posizione <= 3 ? `pos-${v.posizione}` : ''}">
      <div class="row-pos">${medaglia(v.posizione)}</div>
      <div class="row-info">
        <span class="row-nome">${svgCasco(cascoDi(v.sid), 'hm-mini')}${esc(v.nickname)}${v.sid === io ? ' <span class="badge-tu">Tu</span>' : ''}</span>
        <div class="row-breakdown"><span class="bd-chip">🥇 <strong>${v.dettaglio.oro?.punti ?? 0}</strong></span><span class="bd-chip">🥈 <strong>${v.dettaglio.argento?.punti ?? 0}</strong></span><span class="bd-chip">🥉 <strong>${v.dettaglio.bronzo?.punti ?? 0}</strong></span><span class="bd-chip">GP: <strong>${v.dettaglio.gp?.punti ?? 0}</strong></span></div>
      </div>
      <div class="row-totale">${v.totale}</div>
    </div>`).join('');
  const albo = stagione.albo.map(g => {
    const per = (n) => g.podio.filter(p => p.pos === n).map(p => `<span class="${p.id === io ? 'st-me' : ''}">${esc(p.nome)}</span> <span class="st-muted">${p.punti}</span>`).join(', ');
    return `<tr class="prof-bd-row"><td class="prof-bd-turno">${esc(g.nome)}</td><td>🥇 ${per(1) || '—'}<div class="st-albo-sub">${[2, 3].map(n => (per(n) ? `${medaglia(n)} ${per(n)}` : '')).filter(Boolean).join(' &nbsp; ')}</div></td></tr>`;
  }).join('');
  $('#classifica-stagione').innerHTML = `
    <div class="classifica-list">
      <div class="classifica-header"><span>Pos.</span><span>Partecipante</span><span>Punti totali</span></div>
      ${righe}
    </div>
    <div class="prof-card" style="margin-top:14px">
      <h3 class="prof-card-title">📜 Albo d'oro</h3>
      <table class="prof-bd-table st-albo"><thead><tr><th>Gran Premio</th><th>Podio</th></tr></thead><tbody>${albo}</tbody></table>
    </div>`;
}

function applicaGranPremio() {
  const c = getCompetizione(competizioneAttuale());
  STATE.competizioneId = c.id;
  if (c.tema) radice.dataset.tema = c.tema; else delete radice.dataset.tema;
  const chip = $('#header-edizione');
  chip.style.display = c.edizione ? '' : 'none';
  chip.textContent = c.edizione ? `⭐ ${c.edizione}` : '';
  $('#header-competizione').value = c.id;
  // Introduzione del regolamento per il GP scelto (come nell'app originale)
  const intro = $('#reg-intro-evento');
  if (intro) {
    const sprint = c.sprint ? ', un ordinamento dei primi 8 per la <strong>Sprint</strong>' : '';
    intro.innerHTML = `Formulito segue più competizioni con lo stesso login: questa scheda è per il <strong>${esc(c.nomeEsteso)}</strong>. Niente tabellone: il pronostico è un <strong>ordinamento di tutti i piloti</strong> per Qualifiche e per Gara${sprint}, più 6 bonus di gara.`;
  }
}

function mostra(p) {
  pagina = p;
  cleanupClassifica();
  cleanupLive();
  radice.querySelectorAll('.page').forEach(el => el.classList.toggle('active', el.id === `page-${p}`));
  radice.querySelectorAll('.nav-item').forEach(el => el.classList.toggle('active', el.dataset.page === p));
  if (p === 'classifica') { void initClassifica(); aggiornaStagioneVisibile(); }
  if (p === 'live') void initLive();
  if (p === 'profilo') {
    if (!STATE.profiloUid && !STATE.utente.id) {
      $('#profilo-bacheca').innerHTML = '<div class="empty-state"><div class="empty-icon">🏁</div><p>Collega il tuo nickname con "Sono io" per vedere il tuo profilo, oppure apri quello di un partecipante dalla classifica.</p></div>';
      ['#profilo-vista-switch', '#profilo-vista-gara', '#profilo-vista-stagione'].forEach(s => { $(s).style.display = 'none'; });
      return;
    }
    ['#profilo-vista-switch', '#profilo-vista-gara', '#profilo-vista-stagione'].forEach(s => { $(s).style.display = ''; });
    void initProfilo();
  }
}

/** Albo d'oro: i primi tre di ogni GP (pari merito compresi), dai risultati dell'archivio. */
function calcolaAlbo(gp) {
  return getCompetizioni().map(c => ({
    nome: c.nome,
    podio: (gp[c.id]?.classifica || []).filter(v => v.pos <= 3 && v.punti > 0).map(v => ({ id: v.sid, nome: v.nickname, pos: v.pos, punti: v.punti })),
  })).filter(g => g.podio.length);
}

/**
 * @param {HTMLElement} contenitore
 * @param {object} p  { granPremi, risultati, voci, caschi, partecipanti, leggiScheda, io:{id,nickname} }
 * @returns {() => void} smonta
 */
export function montaFormulito(contenitore, p) {
  if (!radice) crea();
  impostaGranPremi(p.granPremi);
  impostaDati({ gp: p.risultati, caschi: p.caschi, partecipanti: p.partecipanti, leggiScheda: p.leggiScheda });
  STATE.utente = p.io;
  STATE.profiloUid = null;
  stagione = { voci: p.voci, albo: calcolaAlbo(p.risultati) };
  $('#header-competizione').innerHTML = getCompetizioni().map(c => `<option value="${esc(c.id)}">${esc(c.nome)}</option>`).join('');
  $('#header-username').textContent = p.io.id ? p.io.nickname : '';
  contenitore.appendChild(radice);
  applicaGranPremio();
  void caricaCaschi(true).then(() => mostra(pagina));
  return () => { cleanupClassifica(); cleanupLive(); radice.remove(); };
}
