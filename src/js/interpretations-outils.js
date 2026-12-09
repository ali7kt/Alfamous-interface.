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

// ---------- Import et export au format tanzil (chantier Tafsir 3, 4 déc. 2026) ----------
// Format des fichiers de tanzil.net : « sourate|verset|texte », une ligne par verset ; lignes vides et lignes
// commençant par « # » ignorées. Import partiel accepté (décision de l'auteur) : le fichier peut ne couvrir que
// quelques versets ; une interprétation existante est remplacée par une nouvelle version, après un aperçu.
export const TEXTE_MAX_INTERPRETATION = 4000;
export const uneLigne = (t) => String(t ?? '').replace(/\s*[\r\n]+\s*/g, ' ').replace(/[ \t]{2,}/g, ' ').trim();
const cleTri = (k) => k.split(':').map(Number);
export const comparerCles = (a, b) => { const [s1, v1] = cleTri(a); const [s2, v2] = cleTri(b); return s1 - s2 || v1 - v2; };

// Texte d'un fichier → { entrees: [{ cle, texte, ligne }] triées, erreurs: [{ ligne, raison, extrait }],
// doublons: [{ cle, lignes }] } ; nbVersets(s) = nombre de versets de la sourate s (0 si elle n'existe pas).
// Un verset présent deux fois : la dernière ligne l'emporte (signalé dans l'aperçu).
export function lireFichierTanzil(texte, nbVersets) {
  const parCle = new Map();
  const erreurs = [];
  const vues = new Map(); // cle → numéros de ligne
  String(texte ?? '').replace(/^﻿/, '').split(/\r\n|\r|\n/).forEach((brute, i) => {
    const ligne = i + 1;
    const l = brute.trim();
    if (!l || l.startsWith('#')) return;
    const extrait = l.length > 80 ? `${l.slice(0, 77)}…` : l;
    const m = l.match(/^(\d{1,3})\s*\|\s*(\d{1,3})\s*\|(.*)$/);
    if (!m) { erreurs.push({ ligne, raison: 'format attendu : sourate|verset|texte', extrait }); return; }
    const s = Number(m[1]); const v = Number(m[2]);
    if (!(s >= 1 && v >= 1 && v <= (nbVersets(s) || 0))) { erreurs.push({ ligne, raison: `verset ${s}:${v} inexistant`, extrait }); return; }
    const t = uneLigne(m[3]);
    if (!t) { erreurs.push({ ligne, raison: 'texte vide', extrait }); return; }
    if (t.length > TEXTE_MAX_INTERPRETATION) { erreurs.push({ ligne, raison: `${t.length} caractères (${TEXTE_MAX_INTERPRETATION} au plus)`, extrait }); return; }
    const cle = `${s}:${v}`;
    vues.set(cle, [...(vues.get(cle) || []), ligne]);
    parCle.set(cle, { cle, texte: t, ligne });
  });
  const entrees = [...parCle.values()].sort((a, b) => comparerCles(a.cle, b.cle));
  const doublons = [...vues].filter(([, l]) => l.length > 1).map(([cle, lignes]) => ({ cle, lignes }));
  return { entrees, erreurs, doublons };
}

// Plan d'import : entrées du fichier comparées aux interprétations existantes du membre ([{ id, cle, texte, masque }]).
// Identique = même texte, aux espaces et retours à la ligne près (l'export met chaque interprétation sur une ligne).
// Une interprétation masquée par un modérateur n'est pas modifiable par son auteur : ignorée.
export function planImport(entrees, existantes) {
  const parCle = new Map(existantes.map((x) => [x.cle, x]));
  const plan = { nouvelles: [], remplacees: [], identiques: [], masquees: [] };
  for (const e of entrees) {
    const avant = parCle.get(e.cle);
    if (!avant) plan.nouvelles.push(e);
    else if (avant.masque) plan.masquees.push({ ...e, avant });
    else if (uneLigne(avant.texte) === e.texte) plan.identiques.push({ ...e, avant });
    else plan.remplacees.push({ ...e, avant });
  }
  return plan;
}

// Interprétations d'un membre → fichier au format tanzil (masquées et vides exclues), trié par verset.
export function fichierTanzil(docs, { nom, date }) {
  const lignes = docs.filter((d) => !d.masque && d.texte)
    .sort((a, b) => comparerCles(a.cle, b.cle))
    .map((d) => `${d.cle.replace(':', '|')}|${uneLigne(d.texte)}`);
  return [
    `# Interprétations de ${uneLigne(nom)} (Alfamous) — format tanzil : sourate|verset|texte, une ligne par verset.`,
    `# Exporté le ${date} : ${lignes.length} verset${lignes.length > 1 ? 's' : ''}. Réimportable dans la page Versets (onglet Tafsir) d'Alfamous.`,
    ...lignes, '',
  ].join('\n');
}

// Nom du fichier exporté : « Interpretations-Amha-Nathali.txt » (sans accents ni caractères interdits).
export function nomFichierTanzil(nom) {
  const base = String(nom ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[^A-Za-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  return `Interpretations-${base || 'membre'}.txt`;
}

// Découpe en lots (écritures groupées : les règles limitent les lectures de documents par requête).
export const enLots = (liste, n) => Array.from({ length: Math.ceil(liste.length / n) }, (_, i) => liste.slice(i * n, i * n + n));

// ---------- Liste Tafsir et fiche du verset (chantier Tafsir 4, 4 déc. 2026) ----------
// Décision de l'auteur : la liste montre « mes versets » par défaut (membre connecté), avec un filtre par auteur.

// Adresse de la fiche d'un verset : « #/tafsir/2:255 » (aussi « 2.255 ») → « 2:255 » ; null sinon.
export function cleFiche(hash) {
  const m = String(hash ?? '').match(/^#\/tafsir\/(\d{1,3})[:.](\d{1,3})\/?$/);
  return m ? `${Number(m[1])}:${Number(m[2])}` : null;
}
export const lienFiche = (cle) => `#/tafsir/${cle}`;
// Liste des versets interprétés (page Versets du groupe Tafsir, 7 déc. 2026) ; l'ancienne adresse #/tafsir y renvoie.
export const LISTE_VERSETS = '#/tafsir/versets';

const ms = (d) => (d?.toMillis ? d.toMillis() : d instanceof Date ? d.getTime() : typeof d === 'number' ? d : 0);

// Interprétations → une ligne par verset : { cle, s, v, auteurs: [{ uid, nom, texte, masque, le }], le }, triées dans
// l'ordre du Coran (ordre « recent » : la plus récente d'abord). Une interprétation masquée n'apparaît que pour un
// modérateur (voirMasquees) ; le = date de la dernière publication ou modification du verset.
export function versetsInterpretes(docs, { voirMasquees = false, ordre = 'coran' } = {}) {
  const parCle = new Map();
  for (const d of docs) {
    if (!d?.cle || (d.masque && !voirMasquees) || (!d.masque && !d.texte)) continue;
    const le = Math.max(ms(d.modifieLe), ms(d.creeLe));
    let l = parCle.get(d.cle);
    if (!l) { const [s, v] = d.cle.split(':').map(Number); l = { cle: d.cle, s, v, auteurs: [], le: 0 }; parCle.set(d.cle, l); }
    l.auteurs.push({ uid: d.auteurUid, nom: d.auteurNom || '', texte: d.texte || '', masque: !!d.masque, le });
    l.le = Math.max(l.le, le);
  }
  const lignes = [...parCle.values()];
  for (const l of lignes) l.auteurs.sort((a, b) => b.le - a.le || a.nom.localeCompare(b.nom, 'fr'));
  return lignes.sort(ordre === 'recent' ? (a, b) => b.le - a.le || comparerCles(a.cle, b.cle) : (a, b) => comparerCles(a.cle, b.cle));
}

// Filtre de la liste : « 2 » (sourate), « 2:255 » ou « 2.255 » (verset), sinon le terme est cherché dans le nom de la
// sourate, les noms des auteurs et le texte des interprétations (plier : comparaison sans accents ni majuscules).
export function filtrerVersetsTafsir(lignes, saisie, { nomSourate = () => '', plier = (c) => c.toLowerCase() } = {}) {
  const q = String(saisie ?? '').trim();
  if (!q) return lignes;
  const ref = q.match(/^(\d{1,3})(?:\s*[:.]\s*(\d{1,3}))?$/);
  if (ref) return lignes.filter((l) => l.s === Number(ref[1]) && (!ref[2] || l.v === Number(ref[2])));
  const p = (t) => [...String(t ?? '')].map(plier).join('');
  const terme = p(q);
  return lignes.filter((l) => p(nomSourate(l.s)).includes(terme)
    || l.auteurs.some((a) => p(a.nom).includes(terme) || (!a.masque && p(a.texte).includes(terme))));
}

// Filtre qui désigne un seul verset (« 3:5 », « 3.5 ») absent de la liste affichée : ce verset (« 3:5 »), pour proposer
// de l'interpréter (demande de l'auteur, 9 déc. 2026) ; sinon null. nbVersets(s) : nombre de versets de la sourate s.
export function versetAInterpreter(saisie, liste, nbVersets) {
  const m = String(saisie ?? '').trim().match(/^(\d{1,3})\s*[:.]\s*(\d{1,3})$/);
  if (!m) return null;
  const s = Number(m[1]), v = Number(m[2]);
  if (s < 1 || s > 114 || v < 1 || v > (nbVersets(s) || 0)) return null;
  const cle = `${s}:${v}`;
  return liste.some((l) => l.cle === cle) ? null : cle;
}
