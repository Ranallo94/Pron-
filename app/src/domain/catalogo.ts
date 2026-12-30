/**
 * I tornei in cantiere, mostrati in Esplora. Sono solo annunci: le competizioni "vere" le crea
 * l'amministratore e vivono su Firestore (vedi docs/schema-dati.md), con regole prese dal motore.
 */
import type { Sport } from '../design/Campo';

export interface InCantiere {
  id: string;
  nome: string;
  sport: Sport;
  descrizione: string;
}

export const CATALOGO: InCantiere[] = [
  { id: 'roma', nome: 'Internazionali d\'Italia', sport: 'tennis', descrizione: 'Roma, terra rossa: chi passa ogni turno, fino al campione.' },
  { id: 'roland-garros', nome: 'Roland Garros', sport: 'tennis', descrizione: 'Parigi: il tabellone dello Slam sulla terra.' },
  { id: 'championsito', nome: 'Championsito', sport: 'calcio', descrizione: 'La coppa dei campioni: segno e risultato esatto, classifica unica.' },
  { id: 'litaliano', nome: 'L\'Italiano', sport: 'calcio', descrizione: 'La Serie A a giornate: schedina, classifica prevista e speciali.' },
  { id: 'formulito', nome: 'Formulito', sport: 'f1', descrizione: 'Formula 1: qualifiche, ordine di arrivo e bonus di ogni Gran Premio.' },
  { id: 'motogp', nome: 'MotoGP', sport: 'f1', descrizione: 'Le due ruote: chi sale sul podio di ogni Gran Premio.' },
];
