// Interprétations de versets (tafsīr) : fonctions pures (testées par npm test, tests/interpretations.test.mjs).
// Décisions de l'auteur (4 déc. 2026) : pas de séparation « traduction / interprétation ». Une seule liste, en deux
// catégories : Tanzil (textes de tanzil.net, niveau 1, non vérifiés) et Alfamous (interprétations des membres).
import { echapper } from './commentaires-format.js';

export const CATEGORIES = { tanzil: 'Tanzil', alfamous: 'Alfamous' };
export const MENTION_TANZIL = 'niveau 1 (non vérifié)';
const PREFIXE_MEMBRE = 'm:';

// Identifiant Firestore : une interprétation par membre et par verset (« 2:255 », uid → « 2-255_uid »).
export const idInterpretation = (cle, uid) => `${String(cle).replace(':', '-')}_${uid}`;

// Valeur du menu de l'en-tête → source : '' = aucune ; « fr.hamidullah » = Tanzil ; « m:uid » = membre (Alfamous).
export const valeurMembre = (uid) => `${PREFIXE_MEMBRE}${uid}`;
export function sourceDe(valeur) {
  if (!valeur) return null;
  if (valeur.startsWith(PREFIXE_MEMBRE)) {
    const uid = valeur.slice(PREFIXE_MEMBRE.length);
    return uid ? { categorie: 'alfamous', uid } : null;
  }
  return { categorie: 'tanzil', id: valeur };
}

// Options du menu : « No Comment », puis les groupes Tanzil et Alfamous (membres triés par nom ; vous d'abord).
// tanzil : [{ id, nom, langue }] ; membres : [{ uid, nom }].
export function optionsMenu(tanzil, membres, uidMoi = null) {
  const tries = [...membres].sort((a, b) => (b.uid === uidMoi) - (a.uid === uidMoi) || a.nom.localeCompare(b.nom, 'fr'));
  return [
    '<option value="">No Comment</option>',
    tanzil.length ? `<optgroup label="${CATEGORIES.tanzil}">${tanzil.map((t) => `<option value="${echapper(t.id)}">${echapper(t.nom)} (${echapper(t.langue)})</option>`).join('')}</optgroup>` : '',
    tries.length ? `<optgroup label="${CATEGORIES.alfamous}">${tries.map((m) => `<option value="${echapper(valeurMembre(m.uid))}">${echapper(m.nom)}${m.uid === uidMoi ? ' (vous)' : ''}</option>`).join('')}</optgroup>` : '',
  ].join('');
}

// Ordre des interprétations Alfamous d'un verset : la vôtre, puis celle choisie dans l'en-tête, puis par nom.
export function trierInterpretations(liste, uidMoi = null, uidChoisi = null) {
  const rang = (x) => (x.auteurUid === uidMoi ? 0 : x.auteurUid === uidChoisi ? 1 : 2);
  return [...liste].sort((a, b) => rang(a) - rang(b) || String(a.auteurNom).localeCompare(String(b.auteurNom), 'fr'));
}

// Interprétations d'un membre → carte « s:v » → texte (masquées et vides exclues), pour l'en-tête et la recherche.
export function carteInterpretations(docs) {
  const carte = new Map();
  for (const d of docs) if (!d.masque && d.texte) carte.set(d.cle, d.texte);
  return carte;
}

// Libellé du bouton sous le verset : long (ordinateur) et court (téléphone, nombre seul).
export function libelleBouton(n, ouvert = false) {
  if (ouvert) return { long: 'Fermer', court: '×' };
  if (n === undefined) return { long: 'Interprétations', court: '' };
  if (!n) return { long: 'Interpréter', court: '' };
  return { long: `${n} interprétation${n > 1 ? 's' : ''}`, court: String(n) };
}
