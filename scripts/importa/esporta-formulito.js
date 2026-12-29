/**
 * ESPORTAZIONE per l'importazione in Pronò! — Formulito (tutti i Gran Premi della stagione).
 * ─────────────────────────────────────────────────────────────────────────────────────────
 * COME SI USA
 *   1) Apri il sito di Formulito, da ADMIN e già loggato.
 *   2) F12 → Console.
 *   3) Incolla TUTTO questo file e premi Invio.
 *   4) Si scarica esportazione_formulito_<data>.json: mettilo nella cartella Formulito.
 *
 * COSA FA: SOLA LETTURA. Non scrive nulla su Firestore.
 * COSA ESPORTA: nickname dei partecipanti, caschi, e per ogni GP pronostici, risultati, classifica e scuderie.
 * COSA NON ESPORTA (di proposito): telefoni, email, nomi e cognomi, pagamenti, montepremi e configurazione.
 */
(async () => {
  const fb = window._firebase;
  if (!fb || !fb.db) { alert('Firebase non trovato: sei sul sito di Formulito, da loggato?'); return; }
  const { collection, getDocs, doc, getDoc } =
    await import('https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js');

  try {
    // L'elenco dei GP è quello del sito stesso
    const { COMPETIZIONI } = await import(new URL('./js/competizioni.js', location.href).href);
    const tutti = async (...percorso) => {
      const out = {};
      (await getDocs(collection(fb.db, ...percorso))).forEach(d => { out[d.id] = d.data(); });
      return out;
    };
    const uno = async (...percorso) => {
      const s = await getDoc(doc(fb.db, ...percorso));
      return s.exists() ? s.data() : {};
    };

    const partecipanti = {};
    for (const [id, p] of Object.entries(await tutti('partecipanti'))) {
      // Solo il nickname; se manca, il solo nome di battesimo
      partecipanti[id] = { nickname: String(p.nickname || p.nome || '').trim() };
    }
    const caschi = {};
    for (const [id, c] of Object.entries(await tutti('caschi'))) {
      caschi[id] = { base: c.base, accento: c.accento, visiera: c.visiera, trama: c.trama };
    }

    const competizioni = {};
    for (const c of COMPETIZIONI) {
      const [pronostici, risultati, classifica_snapshot, scuderie] = await Promise.all([
        tutti('competizioni', c.id, 'pronostici'),
        uno('competizioni', c.id, 'risultati', 'ufficiali'),
        uno('competizioni', c.id, 'classifica', 'snapshot'),
        tutti('competizioni', c.id, 'scuderie'),
      ]);
      competizioni[c.id] = {
        info: { nome: c.nome, nomeEsteso: c.nomeEsteso, ordine: c.ordine, sprint: c.sprint === true, dbFile: c.dbFile, circuito: c.circuito },
        pronostici, risultati, classifica_snapshot, scuderie,
      };
      console.log(`${c.nome}: ${Object.keys(pronostici).length} pronostici, classifica ${(classifica_snapshot.partecipanti || []).length} righe`);
    }

    const esportazione = {
      _meta: {
        progetto: fb.app?.options?.projectId || 'formulito',
        timestamp: new Date().toISOString(),
        n_partecipanti: Object.keys(partecipanti).length,
        n_competizioni: Object.keys(competizioni).length,
        generato_da: 'esporta-formulito.js',
      },
      partecipanti, caschi, competizioni,
    };

    const nome = `esportazione_formulito_${new Date().toISOString().slice(0, 10)}.json`;
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(esportazione, null, 2)], { type: 'application/json' }));
    a.download = nome;
    document.body.appendChild(a); a.click(); a.remove();
    console.log(`✅ ${nome} scaricato`);
  } catch (e) {
    console.error('❌ Errore durante l\'esportazione:', e);
  }
})();
