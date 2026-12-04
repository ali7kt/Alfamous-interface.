// Clavier parlant (chantier 3, docs/SONS.md) : fonctions pures.
//  - quelle fiche pour quelle touche (arabe, français, kabyle, tifinagh) et le texte à insérer « en nouvelle ligne » ;
//  - toutes les fiches d'une écriture ;
//  - découpage d'un texte, à partir du curseur, en unités de lecture : une syllabe parlée pour l'arabe et le tifinagh,
//    un mot pour le latin (la synthèse vocale prononce mal un morceau de mot français isolé).
// Syllabe parlée : syllabe d'écriture (lettre + voyelle) suivie de ses consonnes à soukoun (بِسْ·مِ) ; les lettres non
// prononcées (ٱ de liaison, lām solaire, alif muet) sont surlignées avec la syllabe qui les suit (ou qui les précède,
// en fin de mot). Ce qui est dit = la forme de base des syllabes (cleSyllabe : بَ, بْ, بَا…), lettre doublée comprise.

import { SONS, LETTRES_FR, VOYELLES_KAB } from './sons-donnees.js';
import { fiche, ficheTexte, sonDeTouche, syllabes, cleSyllabe, SON_PAR_ID } from './sons-outils.js';

// Nom arabe d'une lettre isolée en tête de sourate (الٓمٓ : alif, lām, mīm), pour la dire.
const nomArabe = (syl) => (syl.ar.startsWith('ا') ? 'أَلِفْ' : SON_PAR_ID[syl.son]?.nomAr ?? syl.ar);

const ARABE = /[ء-يٱ]/;
const TIFINAGH = /[ⴰ-⵿]/;
const KABYLE = new Set(SONS.map((s) => s.kab).filter(Boolean));

// Langue de la fiche d'une touche, ou null si la touche n'a pas de fiche (voyelle, chiffre, signe…).
export function langueDeTouche(c) {
  const t = String(c || '').normalize('NFC');
  if ([...t].length !== 1) return null;
  if (ARABE.test(t)) return sonDeTouche(t, 'ar') ? 'ar' : null;
  if (TIFINAGH.test(t)) return sonDeTouche(t, 'tfng') ? 'tfng' : null;
  if (LETTRES_FR[t.toLowerCase()]) return 'fr';
  if (KABYLE.has(t.toLowerCase())) return 'kab';
  return null;
}

// Fiche d'une touche en texte, ou null.
export function ficheDeTouche(c, index = null) {
  const langue = langueDeTouche(c);
  return langue ? ficheTexte(fiche(c, langue, index)) : null;
}

// Toutes les fiches d'une écriture, séparées par une ligne vide.
export function toutesLesFiches(langue, index = null) {
  let touches;
  if (langue === 'ar') touches = SONS.filter((s) => s.arabe !== false).map((s) => s.ar);
  else if (langue === 'fr') touches = Object.keys(LETTRES_FR);
  else if (langue === 'kab') touches = SONS.map((s) => s.kab).filter(Boolean);
  else if (langue === 'tfng') touches = SONS.map((s) => s.tfng).filter(Boolean);
  else return '';
  return touches.map((t) => ficheTexte(fiche(t, langue, index))).join('\n\n');
}

// Insertion d'une fiche « en nouvelle ligne » à la position pos : saut de ligne avant si le curseur n'est pas en début
// de ligne, et après. Renvoie le texte à insérer.
export function texteAInserer(valeur, pos, texte) {
  const avant = pos > 0 && valeur[pos - 1] !== '\n' ? '\n' : '';
  const apres = valeur[pos] === '\n' ? '' : '\n';
  return `${avant}${texte}\n${apres}`.replace(/\n\n$/, '\n');
}

// ---------- Lecture ----------

// Positions des syllabes d'un mot arabe dans le texte (le tatwīl est sauté) : [{ debut, fin, syl }].
// On avance lettre par lettre, chaque lettre avec tous ses signes, quel que soit leur ordre : le texte du Coran écrit
// la shadda avant la voyelle (لّ َ), le découpage travaille sur la forme normalisée (لَّ).
const SIGNE_OU_TATWIL = /[ـً-ٰٟۖ-ۭ]/;
// Tatwīl qui porte une hamza (Tanzil : ـَٔ, ـِٔ, ـًٔ) : c'est la lettre ء (sons-outils.js), pas un simple trait.
const HAMZA_SUR_TATWIL = /^ـ[ً-ْٰ]*ٔ/;
const hamzaSurTatwil = (t, i) => t[i] === 'ـ' && HAMZA_SUR_TATWIL.test(t.slice(i, i + 5));
const estLettre = (t, i) => (ARABE.test(t[i]) && (t[i] !== 'ـ' || hamzaSurTatwil(t, i))) || t[i] === 'آ';
function syllabesPlacees(mot, origine) {
  const res = [];
  let p = 0;
  for (const syl of syllabes(mot)) {
    const ecrit = (syl.geminee || (syl.tanwin && syl.v === '0') ? '' : syl.ar).replace(/آ/g, 'ا');
    let lettres = [...ecrit].filter((c, i) => estLettre(ecrit, i)).length;
    while (mot[p] === 'ـ' && !hamzaSurTatwil(mot, p)) p++;
    const debut = p;
    while (lettres > 0 && p < mot.length) {
      if (estLettre(mot, p)) lettres--;
      p++;
      while (p < mot.length && SIGNE_OU_TATWIL.test(mot[p]) && !hamzaSurTatwil(mot, p)) p++;
    }
    res.push({ debut: origine + debut, fin: origine + p, syl });
  }
  return res;
}

// Un mot arabe → syllabes parlées : [{ debut, fin, dire, langue: 'ar' }].
function unitesArabes(mot, origine) {
  const unites = [];
  let enAttente = null; // lettres non prononcées en tête : rattachées à la syllabe suivante
  for (const { debut, fin, syl } of syllabesPlacees(mot, origine)) {
    const cle = cleSyllabe(syl);
    const derniere = unites[unites.length - 1];
    if (!cle) {
      if (syl.type === 'nom') { unites.push({ debut, fin, dire: nomArabe(syl), langue: 'ar' }); continue; } // lettre épelée
      if (derniere) derniere.fin = Math.max(derniere.fin, fin); else enAttente = enAttente ?? debut;
      continue;
    }
    if (syl.v === '0' && derniere) { derniere.dire += cle; derniere.fin = Math.max(derniere.fin, fin); continue; }
    // Soukoun en tête de mot (1re moitié d'une lettre doublée après ٱل) : surligné avec la syllabe suivante, pas dit
    // (le redoublement ne s'entend qu'en liaison avec le mot d'avant).
    if (syl.v === '0') { enAttente = enAttente ?? debut; continue; }
    unites.push({ debut: enAttente ?? debut, fin, dire: cle, langue: 'ar' });
    enAttente = null;
  }
  if (enAttente != null && unites.length) unites[unites.length - 1].fin = origine + mot.length;
  return unites.filter((u) => u.fin > u.debut || u.dire);
}

// Un mot tifinagh → syllabes parlées en arabe (consonne + voyelle) : ⵃⴰ → حَ.
const VOY_TFNG = Object.fromEntries(VOYELLES_KAB.map((v) => [v.tfng, v.ar]));
const SIGNE = { a: 'َ', i: 'ِ', u: 'ُ', 0: 'ْ' };
function unitesTifinagh(mot, origine) {
  const unites = [];
  const lettres = [...mot];
  let pos = origine;
  for (let i = 0; i < lettres.length; i++) {
    const c = lettres[i];
    const son = SONS.find((s) => s.tfng === c);
    if (!son) { pos += c.length; continue; }
    const v = VOY_TFNG[lettres[i + 1]];
    const lettreAr = son.arabe === false ? son.arApprox : son.ar;
    const longueur = c.length + (v ? lettres[i + 1].length : 0);
    unites.push({ debut: pos, fin: pos + longueur, dire: lettreAr + (SIGNE[v ?? '0'] || ''), langue: 'ar' });
    pos += longueur;
    if (v) i++;
  }
  return unites;
}

// Texte → unités de lecture à partir de la position depart (le mot sous le curseur est lu en entier).
// Les nombres et références (1:2:1), la ponctuation et les symboles ne sont pas lus.
export function unitesDeLecture(texte, depart = 0) {
  const t = String(texte || '');
  let d = Math.max(0, Math.min(depart, t.length));
  while (d > 0 && /\S/.test(t[d - 1])) d--; // début du mot sous le curseur (ou collé au curseur)
  const res = [];
  const re = /[ء-يٱً-ٰٟۖ-ۭـ]+|[ⴰ-⵿]+|[\p{L}\p{M}ʾʿ'’-]+/gu;
  re.lastIndex = d;
  let m;
  while ((m = re.exec(t))) {
    const mot = m[0];
    if (ARABE.test(mot)) res.push(...unitesArabes(mot, m.index));
    else if (TIFINAGH.test(mot)) res.push(...unitesTifinagh(mot, m.index));
    else if (/\p{L}/u.test(mot)) res.push({ debut: m.index, fin: m.index + mot.length, dire: mot.replace(/^[-'’]+|[-'’]+$/g, ''), langue: 'fr' });
  }
  return res.filter((u) => u.dire);
}
