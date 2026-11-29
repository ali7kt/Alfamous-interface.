// Messagerie Contact : logique sans Firebase ni page (testée par tests/messages.test.mjs).
// Maquette validée le 29 nov. 2026 : docs/maquettes/contact-messagerie.html. Règles : firestore.rules (messages).

export const LIMITES_MESSAGE = { objet: 140, texte: 8000, motif: 500 };
// Public d'un message (champ « a ») : niveau minimal du lecteur.
export const POUR = ['Tous les visiteurs', 'Membres connectés', 'Modérateurs', 'Administrateurs'];
export const AIDE_POUR = [
  'Lisible par tous, même sans compte.',
  'Lisible par les membres connectés.',
  'Lisible par les modérateurs et l’administrateur.',
  'Lisible par l’administrateur seulement.',
];
export const AIDE_ANONYME = 'Message anonyme : il s’adresse à tous les visiteurs ; votre nom n’apparaît pas (l’administrateur peut le voir, pour la modération).';
export const NOM_ANONYME = 'Anonyme';
export const NOM_ANONYME_AUTEUR = 'Anonyme (auteur du message)';

const ms = (t) => (t == null ? 0 : typeof t === 'number' ? t : t.toMillis?.() ?? (t instanceof Date ? t.getTime() : 0));

// Signature affichée d'un message ou d'une réponse.
export function signature(x, { reponse = false } = {}) {
  if (x?.anonyme) return reponse ? NOM_ANONYME_AUTEUR : NOM_ANONYME;
  return x?.auteurNom || NOM_ANONYME;
}

// Message prêt à envoyer : texte d'erreur, ou '' si tout va bien. brouillon : objet et texte peuvent être vides.
export function verifierMessage({ objet = '', texte = '', a, anonyme }, { brouillon = false } = {}) {
  if (!Number.isInteger(a) || a < 0 || a > 3) return 'Choisissez à qui s’adresse le message.';
  if (anonyme && a !== 0) return 'Un message anonyme s’adresse à tous les visiteurs.';
  if (objet.length > LIMITES_MESSAGE.objet) return `Objet : ${LIMITES_MESSAGE.objet} caractères au plus.`;
  if (texte.length > LIMITES_MESSAGE.texte) return `Texte : ${LIMITES_MESSAGE.texte} caractères au plus.`;
  if (brouillon) return objet.trim() || texte.trim() ? '' : 'Le brouillon est vide.';
  if (!objet.trim()) return 'Indiquez un objet.';
  if (!texte.trim()) return 'Écrivez un message.';
  return '';
}
export function verifierReponse(texte = '') {
  if (!texte.trim()) return 'Écrivez une réponse.';
  if (texte.length > LIMITES_MESSAGE.texte) return `Réponse : ${LIMITES_MESSAGE.texte} caractères au plus.`;
  return '';
}

// Lu / non lu, propre à chaque membre. lus = { depuis, vus: { id: date } } (document lus/{uid}).
// Non lu : activité (envoi ou nouvelle réponse) plus récente que la première visite (ou « Tout marquer comme lu »)
// et que la dernière ouverture du message. Sans document lus (première visite) : rien n'est non lu.
export function estNonLu(m, lus) {
  if (!lus?.depuis || m.brouillon) return false;
  const act = ms(m.activiteLe);
  return act > ms(lus.depuis) && act > ms(lus.vus?.[m.id]);
}

// Onglets de la liste. ctx = { lus, mien(m) } ; mien : message écrit par la personne connectée (signé ou anonyme).
export const ONGLETS = [
  ['nonlus', 'Non lus'], ['reception', 'Réception'], ['envois', 'Envois'], ['repondus', 'Répondus'], ['tous', 'Tous'],
];
export const ONGLET_SIGNALES = ['signales', 'Signalés'];
export function dansOnglet(onglet, m, { lus, mien }) {
  const a = mien(m);
  switch (onglet) {
    case 'nonlus': return estNonLu(m, lus);
    // Réception : les messages des autres, et les miens qui ont reçu une réponse d'un autre.
    case 'reception': return !m.brouillon && (!a || m.nbReponsesAutrui > 0);
    case 'envois': return a;
    case 'repondus': return !m.brouillon && m.nbReponses > 0;
    case 'signales': return !m.brouillon && m.nbSignalements > 0;
    default: return true;
  }
}

// Modifier ou supprimer : un message tant qu'il n'a aucune réponse ; une réponse tant qu'elle est la dernière écrite.
export const messageModifiable = (m, mien) => !!mien && !m.masque && !m.brouillon && (m.nbReponses || 0) === 0;
export const reponseModifiable = (r, m, mienne) => !!mienne && !r.masque && String(r.id) === String(m.numDerniere);

// Tri : activité la plus récente d'abord (brouillons : date de modification).
export const parActivite = (a, b) => ms(b.activiteLe || b.modifieLe) - ms(a.activiteLe || a.modifieLe);

// Texte cherché par le filtre : signature, objet, texte et réponses déjà lues.
export function texteFiltre(m, reponses = []) {
  return [signature(m), m.objet, m.texte, ...reponses.flatMap((r) => [signature(r, { reponse: true }), r.texte])].join(' \n ');
}
