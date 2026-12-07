// File d'attente hors connexion (robustesse, 7 déc. 2026) — partie sans navigateur, testée par tests/file-attente.test.mjs.
//
// Firestore (copie persistante, firebase.js) garde lui-même les écritures faites sans réseau et les envoie au retour
// de la connexion. Ce registre, sur l'appareil, en garde la trace lisible pour le membre : quoi (libellé, lien), le
// texte écrit, l'état (« attente » ou « refuse » avec le motif). Un refus du serveur ne fait donc jamais perdre le texte.
// Périmètre (décision de l'auteur, 7 déc. 2026) : Notes et commentaires seulement.

export const CLE_REGISTRE = 'alfamous-file-attente';

// stockage : { getItem, setItem } (localStorage dans le navigateur, un objet simple dans les tests).
export function creerRegistre(stockage, cle = CLE_REGISTRE) {
  const lire = () => {
    try { const l = JSON.parse(stockage?.getItem(cle) || '[]'); return Array.isArray(l) ? l : []; } catch { return []; }
  };
  const ecrire = (l) => { try { stockage?.setItem(cle, JSON.stringify(l)); } catch { /* stockage plein ou refusé */ } };
  return {
    lire,
    ajouter(entree, maintenant = Date.now()) {
      const e = { id: `${maintenant.toString(36)}-${Math.random().toString(36).slice(2, 7)}`, le: maintenant, etat: 'attente', ...entree };
      ecrire([...lire(), e]);
      return e;
    },
    retirer(id) { ecrire(lire().filter((e) => e.id !== id)); },
    marquer(id, etat, erreur = null) { ecrire(lire().map((e) => (e.id === id ? { ...e, etat, erreur } : e))); },
    compter() {
      const l = lire();
      return { attente: l.filter((e) => e.etat === 'attente').length, refuses: l.filter((e) => e.etat === 'refuse').length };
    },
  };
}

// Motif d'un refus arrivé après coup (l'envoi s'est fait au retour du réseau, sans le membre devant l'écran).
export function messageRefus(e) {
  const code = e?.code || '';
  if (code === 'permission-denied') {
    return 'refusé par le serveur : droits insuffisants, limite de 20 publications par heure atteinte, ou contenu modifié ailleurs entre-temps.';
  }
  if (code === 'not-found') return 'le contenu visé n’existe plus (supprimé entre-temps).';
  if (code === 'failed-precondition' || code === 'aborted') return 'le contenu a été modifié ailleurs entre-temps.';
  return `échec de l’envoi${e?.message ? ` (${e.message})` : ''}.`;
}

export const NON_CONFIRME = 'envoi non confirmé par le serveur (refusé, ou contenu modifié ailleurs entre-temps).';

// Libellé du compteur affiché dans l'en-tête.
export function libelleCompteur({ attente, refuses }) {
  const parts = [];
  if (attente) parts.push(`${attente} en attente d’envoi`);
  if (refuses) parts.push(`${refuses} refusé${refuses > 1 ? 's' : ''}`);
  return parts.join(' · ');
}
