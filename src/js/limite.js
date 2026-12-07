// Limite de fréquence (docs/DROITS.md) : 20 publications par heure et par membre.
// Chaque publication (commentaire, note, réponse, signalement) met à jour limites/{uid} dans le même lot ;
// les règles Firestore le vérifient. Modérateurs et admin exemptés.
export const LIMITE_HEURE = 20;

export async function ajouterLimite(lot, db, F, session) {
  if (session.niveau >= 2) return;
  const ref = F.doc(db, `limites/${session.utilisateur.uid}`);
  // Sans réseau (file d'attente, robustesse 7 déc. 2026) : la copie de l'appareil, qui compte aussi les publications
  // encore en attente d'envoi ; un compteur périmé fait refuser l'envoi par les règles (texte gardé, file-attente.js).
  const delai = (p) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('délai')), 4000))]);
  const snap = navigator.onLine === false ? await F.getDocFromCache(ref).catch(() => null)
    : await delai(F.getDocFromServer(ref)).catch(() => F.getDocFromCache(ref).catch(() => null));
  // 'estimate' : une publication encore en attente d'envoi a un début provisoire (heure de l'appareil), pas null.
  const avant = snap?.exists() ? snap.data({ serverTimestamps: 'estimate' }) : null;
  const debut = avant?.debut?.toMillis?.() ?? 0;
  if (avant && debut > Date.now() - 3600e3) {
    if (avant.n >= LIMITE_HEURE) {
      const reprise = new Date(debut + 3600e3).toLocaleTimeString('fr-CA', { hour: '2-digit', minute: '2-digit' });
      throw Object.assign(new Error(`Limite atteinte : ${LIMITE_HEURE} publications par heure. Vous pourrez publier de nouveau vers ${reprise}.`), { code: 'limite' });
    }
    // Même fenêtre : +1 sans réécrire le début (celui du serveur reste ; juste même quand la copie de l'appareil
    // ne connaît encore que l'heure provisoire d'une publication en attente).
    lot.update(ref, { n: F.increment(1), dernier: F.serverTimestamp() });
  } else {
    lot.set(ref, { debut: F.serverTimestamp(), n: 1, dernier: F.serverTimestamp() });
  }
}

// Lue une fois à la connexion (et au retour du réseau) : la copie de l'appareil connaît ainsi la fenêtre en cours,
// pour compter juste les publications écrites ensuite sans réseau (robustesse, 7 déc. 2026).
export async function memoriserLimite(db, F, session) {
  if (!session.utilisateur || session.niveau < 1 || session.niveau >= 2 || navigator.onLine === false) return;
  await F.getDocFromServer(F.doc(db, `limites/${session.utilisateur.uid}`)).catch(() => null);
}
