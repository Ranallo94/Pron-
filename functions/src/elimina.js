/**
 * Cancellazione dell'account: toglie tutto ciò che è legato all'utente e poi l'accesso.
 * I client non possono cancellare profilo, nickname o pronostici chiusi (vedi le regole): lo fa solo il server.
 *
 * @param {FirebaseFirestore.Firestore} db
 * @param {{ deleteUser(uid: string): Promise<void> }} auth
 * @param {string} uid
 * @returns {Promise<string[]>} le competizioni in cui l'utente aveva una scheda (la classifica va ricalcolata)
 */
export async function eliminaAccount(db, auth, uid) {
  if (!uid) throw new Error('uid mancante');
  const conScheda = [];

  for (const comp of await db.collection('competizioni').listDocuments()) {
    const [schede, abbinamenti] = await Promise.all([
      comp.collection('schede').where('uid', '==', uid).get(),
      comp.collection('abbinamenti').where('uid', '==', uid).get(),
    ]);
    if (!schede.empty) conScheda.push(comp.id);
    await Promise.all([
      ...schede.docs.map(d => d.ref.delete()),
      ...abbinamenti.docs.map(d => d.ref.delete()),
      comp.collection('iscrizioni').doc(uid).delete(),
      comp.collection('miei').doc(uid).delete(),
      comp.collection('admins').doc(uid).delete(),
    ]);
  }

  const nickname = await db.collection('nicknames').where('uid', '==', uid).get();
  const appartenenze = await db.collection('leghe').listDocuments();
  await Promise.all([
    ...nickname.docs.map(d => d.ref.delete()),
    ...appartenenze.map(l => l.collection('membri').doc(uid).delete()),
    db.doc(`profili/${uid}`).delete(),
    db.doc(`abbonamenti/${uid}`).delete(),
    db.recursiveDelete(db.doc(`utenti/${uid}`)),
  ]);

  await auth.deleteUser(uid);
  return conScheda;
}
