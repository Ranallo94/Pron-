/**
 * A chi mandare cosa. `invia(tokens, messaggio)` spedisce e restituisce i recapiti non più validi,
 * che vengono cancellati. Tutto passa dal database, così si prova con l'emulatore senza spedire nulla.
 */
export async function avvisa(db, invia, uids, messaggio) {
  const recapiti = [];
  for (const uid of new Set(uids)) {
    const snap = await db.collection(`utenti/${uid}/dispositivi`).get();
    for (const d of snap.docs) if (d.data().token) recapiti.push({ ref: d.ref, token: d.data().token });
  }
  if (!recapiti.length) return 0;
  const morti = new Set(await invia(recapiti.map(r => r.token), messaggio));
  await Promise.all(recapiti.filter(r => morti.has(r.token)).map(r => r.ref.delete()));
  return recapiti.length - morti.size;
}

const approvati = async (db, comp) =>
  (await db.collection(`competizioni/${comp}/iscrizioni`).where('stato', '==', 'approvato').get()).docs.map(d => d.id);

/** Iscrizione creata o cambiata: richiesta nuova → agli admin; approvazione → all'interessato. */
export async function suIscrizione(db, invia, comp, uid, prima, dopo, proprietari) {
  if (!dopo || prima?.stato === dopo.stato) return 0;
  const [c, profilo] = await Promise.all([db.doc(`competizioni/${comp}`).get(), db.doc(`profili/${uid}`).get()]);
  const nome = c.data()?.nome ?? 'Pronò!';
  const url = `/c/${comp}`;
  if (dopo.stato === 'in_attesa') {
    const admin = (await db.collection(`competizioni/${comp}/admins`).listDocuments()).map(d => d.id);
    return avvisa(db, invia, [...admin, ...await proprietari()],
      { titolo: 'Nuova richiesta di iscrizione', testo: `${profilo.data()?.nickname ?? 'Qualcuno'} vuole entrare in ${nome}.`, url, tag: `richieste-${comp}` });
  }
  // Chi si approva da solo (l'admin) è passato da "in attesa": l'avviso gli arriva comunque, ed è innocuo
  if (dopo.stato === 'approvato') {
    return avvisa(db, invia, [uid], { titolo: 'Sei dentro!', testo: `La tua iscrizione a ${nome} è approvata.`, url, tag: `iscrizione-${comp}` });
  }
  return 0;
}

/** La competizione passa a "pronostici aperti": avviso a tutti gli approvati. */
export async function suCompetizione(db, invia, comp, prima, dopo) {
  if (!dopo || dopo.stato !== 'pronostici_aperti' || prima?.stato === 'pronostici_aperti') return 0;
  return avvisa(db, invia, await approvati(db, comp),
    { titolo: `${dopo.nome}: pronostici aperti`, testo: 'Il tabellone è uscito. Compila la tua scheda.', url: `/c/${comp}`, tag: `apertura-${comp}` });
}

/** Il giorno prima della scadenza, a chi non ha ancora salvato la scheda. Una volta sola per competizione. */
export async function promemoria(db, invia, adesso = Date.now()) {
  let inviati = 0;
  const aperte = await db.collection('competizioni').where('stato', '==', 'pronostici_aperti').get();
  for (const c of aperte.docs) {
    const scadenza = c.data().scadenze?.principale?.toMillis();
    if (!scadenza || scadenza <= adesso || scadenza - adesso > 24 * 3600 * 1000) continue;
    const segno = c.ref.collection('avvisi').doc('promemoria');
    if ((await segno.get()).exists) continue;
    await segno.set({ inviatoIl: new Date(adesso) });
    const conScheda = new Set((await c.ref.collection('schede').get()).docs.map(d => d.data().uid));
    const mancanti = (await approvati(db, c.id)).filter(u => !conScheda.has(u));
    inviati += await avvisa(db, invia, mancanti,
      { titolo: `${c.data().nome}: manca poco`, testo: 'I pronostici chiudono entro 24 ore e la tua scheda è vuota.', url: `/c/${c.id}`, tag: `promemoria-${c.id}` });
  }
  return inviati;
}
