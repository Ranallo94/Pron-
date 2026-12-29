// Versione di Pronò! dello stato e della navigazione interna di Formulito.
export const STATE = { utente: { id: '', nickname: '' }, profiloUid: null, competizioneId: null, pronosticiAperti: false };
let naviga = () => {};
export function impostaNavigazione(fn) { naviga = fn; }
export function navigaA(pagina, opzioni = {}) { naviga(pagina, opzioni); }
