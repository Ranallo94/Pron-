/**
 * Notifiche push (Firebase Cloud Messaging) lato telefono. Ogni dispositivo che accetta salva il proprio
 * recapito in utenti/{uid}/dispositivi/{id}: lo legge solo l'interessato, e il server per spedire.
 */
import { deleteDoc, doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';
import { db, funzioni, appFirebase } from '../firebase';

const VAPID = import.meta.env.VITE_FIREBASE_VAPID_KEY as string | undefined;
const MEMORIA = 'prono-notifiche';

export type StatoNotifiche = 'non_disponibili' | 'da_installare' | 'da_attivare' | 'attive' | 'bloccate';

const supportate = () => !!VAPID && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

/** iPhone e iPad danno le notifiche solo all'app aggiunta alla schermata Home (da iOS 16.4). */
function iosNelBrowser(): boolean {
  const ios = /iPad|iPhone|iPod/.test(navigator.userAgent)
    || (navigator.userAgent.includes('Macintosh') && navigator.maxTouchPoints > 1);
  const installata = (navigator as Navigator & { standalone?: boolean }).standalone === true
    || window.matchMedia('(display-mode: standalone)').matches;
  return ios && !installata;
}

export function statoNotifiche(uid: string): StatoNotifiche {
  if (VAPID && iosNelBrowser()) return 'da_installare';
  if (!supportate()) return 'non_disponibili';
  if (Notification.permission === 'denied') return 'bloccate';
  return Notification.permission === 'granted' && localStorage.getItem(MEMORIA)?.startsWith(uid + ':') ? 'attive' : 'da_attivare';
}

async function identificativo(token: string): Promise<string> {
  const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token));
  return [...new Uint8Array(h)].map(b => b.toString(16).padStart(2, '0')).join('').slice(0, 40);
}

export async function attivaNotifiche(uid: string): Promise<StatoNotifiche> {
  if (!supportate()) return 'non_disponibili';
  if (await Notification.requestPermission() !== 'granted') return statoNotifiche(uid);
  await navigator.serviceWorker.register('/sw.js');
  const registrazione = await navigator.serviceWorker.ready;
  const { getMessaging, getToken } = await import('firebase/messaging');
  const token = await getToken(getMessaging(appFirebase()), { vapidKey: VAPID, serviceWorkerRegistration: registrazione });
  const id = await identificativo(token);
  await setDoc(doc(db(), 'utenti', uid, 'dispositivi', id), { token, aggiornatoIl: serverTimestamp() });
  localStorage.setItem(MEMORIA, `${uid}:${id}`);
  return 'attive';
}

/** Toglie il recapito di questo telefono (anche all'uscita: un altro account non deve ricevere i tuoi avvisi). */
export async function disattivaNotifiche(uid: string): Promise<void> {
  const [chi, id] = localStorage.getItem(MEMORIA)?.split(':') ?? [];
  if (chi !== uid || !id) return;
  localStorage.removeItem(MEMORIA);
  await deleteDoc(doc(db(), 'utenti', uid, 'dispositivi', id));
}

export async function provaNotifica(): Promise<void> {
  await httpsCallable(funzioni(), 'provaNotifica')();
}
