import {
  collection, doc, getDoc, getDocs, query, serverTimestamp, where, writeBatch,
} from 'firebase/firestore';
import { auth, db } from '../firebase';

/** Tipi dei dati di un ARCHIVIO (competizione conclusa importata dalle vecchie app). Vedi scripts/importa. */
export interface Squadra { id: string; nome: string; girone: string; flag?: string }
export interface PartitaGirone { id: string; giornata: number; casa: string; trasferta: string; data?: string; stadio?: string }
export interface GiocatoreTennis { nome: string; seed: number | null; naz: string; rank: number | null }
export interface Pilota { nome: string; cognome: string; team: string; colore?: string }
export interface GranPremio { id: string; nome: string; nomeEsteso: string; sprint: boolean; data?: string; piloti: Record<string, Pilota> }
export interface SchedaF1 {
  qualifica?: { griglia?: (string | null)[] };
  gara?: { arrivo?: (string | null)[]; bonus?: Record<string, string | number> };
  sprint?: { top8?: (string | null)[] };
}
export interface RisultatoGP {
  qualifica: { griglia?: string[] };
  gara: { arrivo?: string[]; bonus?: Record<string, string | number | string[]> };
  sprint?: { top8?: string[] };
  classifica: { sid: string; nickname: string; punti: number; pos: number; dettaglio: Record<string, number> }[];
  scuderie: { nome: string; membri: string[]; punti: number }[];
}
export interface Descrittore {
  /** Solo stagioni di Formula 1 */
  gp?: GranPremio[];
  tipo: string;
  /** Sorteggio del primo turno (tennis) */
  draw?: { id: string; slotA: string; slotB: string }[];
  squadre: Squadra[];
  gironi: Record<string, { squadre: string[]; partite: PartitaGirone[] }>;
  /** Solo tornei di tennis a tabellone */
  giocatori?: Record<string, GiocatoreTennis>;
  turni?: { id: string; nome: string; matches: number }[];
  bonus?: { id: string; label: string }[];
  sostituiti?: { pid: string; uscito: string; entrato: string }[];
  regolamento?: { punteggi?: Record<string, unknown>; criteri_spareggio?: string[]; vincitori?: Record<string, string> };
}
export interface Competizione {
  id: string;
  nome: string;
  sport?: string;
  formato: string;
  stato: string;
  archivio?: boolean;
  descrizione?: string;
  tema?: unknown;
  /** Solo competizioni dal vivo */
  iscrizione?: 'libera' | 'approvazione';
  scadenze?: Record<string, { toDate(): Date }>;
  riaperte?: Record<string, boolean>;
  pronosticiAperti?: boolean;
  dataInizio?: string;
  dataFine?: string;
  numeri?: { partecipanti: number; schede: number };
  descrittore: Descrittore;
}
export interface VoceClassifica {
  sid: string; nickname: string; totale: number; posizione: number; spareggio: number[];
  dettaglio: Record<string, { punti?: number; corretti?: number; totale?: number; corretto?: boolean; dettaglio?: string }>;
  /** Solo tennis: punti e indovinati per turno */
  perTurno?: Record<string, { esiti: number; dettaglio: number; indovinati: number; dettagliEsatti: number }>;
}
export interface Esito { gol_casa?: number; gol_trasferta?: number }
export interface PartitaKo extends Esito {
  casa?: string; trasferta?: string; vincitore?: string; modalita?: string;
  rig_casa?: number | null; rig_trasferta?: number | null;
}
export interface MatchTennis { vincitore?: string; set?: string }
export interface Risultati {
  gironi: Record<string, Esito>;
  posizioni_finali_gironi: Record<string, string[]>;
  fase_eliminatoria: Record<string, Record<string, PartitaKo>>;
  /** Solo tennis */
  bracket?: Record<string, Record<string, MatchTennis>>;
  bonus?: Record<string, string>;
  classifiche?: Record<string, { pid: string; v: number }[]>;
  capocannoniere_finale?: { primo?: string; secondo?: string; terzo?: string };
  spareggio_terze?: string[];
}
export interface Scheda {
  /** Solo tennis */
  bracket?: Record<string, Record<string, MatchTennis>>;
  bonus?: Record<string, string>;
  gironi?: Record<string, { gol_casa?: number; gol_trasferta?: number; segno?: string }>;
  fase_eliminatoria?: Record<string, Record<string, { vincitore?: string; modalita?: string }>>;
  capocannoniere?: { primo?: string; secondo?: string; terzo?: string };
}

export async function elencoCompetizioni(): Promise<Competizione[]> {
  const snap = await getDocs(query(collection(db(), 'competizioni'), where('visibilita', '==', 'pubblica')));
  return snap.docs.map(d => ({ id: d.id, ...(d.data() as Omit<Competizione, 'id'>) }));
}

export async function leggiCompetizione(id: string): Promise<Competizione | null> {
  const s = await getDoc(doc(db(), 'competizioni', id));
  return s.exists() ? { id: s.id, ...(s.data() as Omit<Competizione, 'id'>) } : null;
}

export async function leggiClassifica(id: string): Promise<VoceClassifica[]> {
  const s = await getDoc(doc(db(), 'competizioni', id, 'classifiche', 'finale'));
  return s.exists() ? (s.data().voci as VoceClassifica[]) : [];
}

export async function leggiRisultati(id: string): Promise<Risultati | null> {
  const s = await getDoc(doc(db(), 'competizioni', id, 'risultati', 'ufficiali'));
  return s.exists() ? (s.data() as Risultati) : null;
}

export async function leggiRisultatoGP(id: string, gpId: string): Promise<RisultatoGP | null> {
  const s = await getDoc(doc(db(), 'competizioni', id, 'risultati', gpId));
  return s.exists() ? (s.data() as RisultatoGP) : null;
}

export async function leggiScheda(id: string, sid: string, schedaId = 'principale'): Promise<Scheda | null> {
  const s = await getDoc(doc(db(), 'competizioni', id, 'schede', `${sid}__${schedaId}`));
  return s.exists() ? (s.data().dati as Scheda) : null;
}

// ── Abbinamento tra account e partecipante storico ────────────────────────────

/** sid → uid dell'account che lo ha rivendicato (pubblico: serve a mostrare "già preso"). */
export async function leggiAbbinamenti(id: string): Promise<Record<string, string>> {
  const snap = await getDocs(collection(db(), 'competizioni', id, 'abbinamenti'));
  const out: Record<string, string> = {};
  snap.forEach(d => { out[d.id] = d.data().uid as string; });
  return out;
}

export async function mioAbbinamento(id: string, uid: string): Promise<string | null> {
  const s = await getDoc(doc(db(), 'competizioni', id, 'miei', uid));
  return s.exists() ? (s.data().sid as string) : null;
}

/** Il partecipante storico `sid` sono io: due documenti scritti insieme (o entrambi o nessuno). */
export async function abbinati(id: string, uid: string, sid: string): Promise<void> {
  const b = writeBatch(db());
  b.set(doc(db(), 'competizioni', id, 'abbinamenti', sid), { uid, creataIl: serverTimestamp() });
  b.set(doc(db(), 'competizioni', id, 'miei', uid), { sid, creataIl: serverTimestamp() });
  await b.commit();
}

/** Toglie l'abbinamento (il proprio, o qualunque se si è admin: serve a risolvere i conflitti). */
export async function togliAbbinamento(id: string, uidAccount: string, sid: string): Promise<void> {
  const b = writeBatch(db());
  b.delete(doc(db(), 'competizioni', id, 'abbinamenti', sid));
  b.delete(doc(db(), 'competizioni', id, 'miei', uidAccount));
  await b.commit();
}

/** Sono admin di questa competizione? (proprietario, oppure presente tra gli admin). Solo per mostrare i comandi: la sicurezza è nelle regole. */
export async function sonoAdmin(id: string, uid: string): Promise<boolean> {
  const t = await auth().currentUser?.getIdTokenResult();
  if (t?.claims.owner === true) return true;
  try {
    return (await getDoc(doc(db(), 'competizioni', id, 'admins', uid))).exists();
  } catch {
    return false;
  }
}
