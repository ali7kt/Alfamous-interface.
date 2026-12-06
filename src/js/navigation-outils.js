// Historique général de l'application (flèches ← → de l'en-tête et du bas de page) : calculs sans page,
// testés par tests/navigation.test.mjs ; la partie page est dans navigation.js.
//
// Chaque entrée de l'historique du navigateur reçoit sa position (history.state.navI : 0 pour la première page de
// l'application ouverte dans cette fenêtre). La position la plus loin atteinte (max) dit s'il reste une page
// « suivante ». Ainsi la flèche ← ne sort jamais de l'application, et → n'est active qu'après un retour.

// Position portée par l'état d'une entrée de l'historique, ou null (entrée nouvelle, pas encore numérotée).
export function positionDe(etat) {
  const i = etat?.navI;
  return Number.isInteger(i) && i >= 0 ? i : null;
}

// Après un changement d'adresse : pos = { i, max } avant, etat = history.state de l'entrée atteinte.
// Entrée déjà numérotée : retour ou avance (← → de l'application, du navigateur, de la souris ou Alt+flèche).
// Entrée nouvelle : lien suivi ; les pages « suivantes » sont perdues, comme dans le navigateur.
export function apresChangement(pos, etat) {
  const i = positionDe(etat);
  if (i !== null) return { pos: { i, max: Math.max(pos.max, i) }, nouvelle: false };
  return { pos: { i: pos.i + 1, max: pos.i + 1 }, nouvelle: true };
}

// Au chargement (ouverture ou rechargement) : position de l'entrée, max gardé pour la fenêtre (sessionStorage).
export function auChargement(etat, maxGarde) {
  const i = positionDe(etat);
  if (i === null) return { pos: { i: 0, max: 0 }, nouvelle: true };
  const m = Number.parseInt(maxGarde, 10);
  return { pos: { i, max: Number.isInteger(m) && m > i ? m : i }, nouvelle: false };
}

export const peutReculer = (pos) => pos.i > 0;
export const peutAvancer = (pos) => pos.i < pos.max;
