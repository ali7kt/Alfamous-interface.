// Menu des termes (chantier C, demandes de l'auteur du 2 déc. 2026).
//  - Sélectionner un terme dans la page (double-clic sur un mot, ou sélection de plusieurs mots) ouvre un menu
//    contextuel près de la sélection ; ses commandes dépendent du terme (syllabe, mot, plusieurs mots, arabe ou latin) :
//    écouter, rechercher (et, depuis un verset, aller au verset dans les résultats), racine, fiche du mot, fiche du son,
//    chercher en arabe (latin converti), enregistrer sa voix (membres), copier.
//  - Partout dans l'application, un bouton data-terme-act="ecouter" ou "enregistrer" (avec data-terme et, au besoin,
//    data-langue) fait entendre le terme (voix d'un membre s'il y en a une, sinon voix de l'appareil) ou ouvre
//    l'enregistreur prérempli.
// Pas dans les champs de saisie (la sélection y sert à écrire). De 41 à 500 caractères (SELECTION_MAX), le menu
// propose Écouter, Rechercher ces mots et Copier ; au-delà, pas de menu (termes-outils.js, 6 déc. 2026).
import * as D from './donnees.js';
import { session } from './compte.js';
import { fenetreEnregistrer, voixParSyllabe, jouer, arreterVoix, cleVoix } from './banque-voix.js';
import { analyserTerme } from './banque-voix-outils.js';
import { dire } from './clavier-parlant.js';
import { premierPlan } from './superposition.js';
import { commandesTerme, versArabeRecherche } from './termes-outils.js';
import { normaliserArabe } from './arabe.js';
import { echapper } from './commentaires-format.js';

const lienRequete = (q, ref = null) => `#/q/${encodeURIComponent(q)}${ref ? `?v=${ref.split(':').slice(0, 2).join(':')}` : ''}`;

// ---------- Écouter et enregistrer un terme ----------
export async function ecouterTerme(terme, langue = null) {
  const lg = langue || (/[؀-ۿ]/.test(terme) ? 'ar' : 'fr');
  arreterVoix();
  try {
    const a = (await voixParSyllabe(lg)).get(cleVoix(lg, analyserTerme(terme).terme || terme))?.[0];
    if (a) { await jouer(a); return; }
  } catch { /* voix des membres injoignables : voix de l'appareil */ }
  dire(terme, lg === 'ar' ? 'ar' : 'fr');
}
export const enregistrerTerme = (terme, apres = null) => fenetreEnregistrer({ syllabe: terme, apres });

// ---------- Menu ----------
let menu = null;
let courant = null; // { texte, ref, analyse }
let minuterie = null;

function cacher() { if (menu) menu.hidden = true; }

// Texte sélectionné hors des champs, dans le contenu principal ; '' sinon.
export function termeSelectionne(sel = window.getSelection?.()) {
  if (!sel || sel.isCollapsed || !sel.rangeCount) return '';
  const noeud = sel.anchorNode?.nodeType === 1 ? sel.anchorNode : sel.anchorNode?.parentElement;
  if (!noeud?.closest?.('#contenu') || noeud.closest('input, textarea, [contenteditable="true"], .clavier-ar, dialog')) return '';
  const t = sel.toString().normalize('NFC').trim().replace(/\s+/g, ' ');
  return t;
}

// Le mot d'un verset sous la sélection (quand elle couvre exactement ce mot) : « s:v:i ». Le double-clic de Windows
// sélectionne aussi l'espace qui suit : on compare donc le texte sélectionné à celui du mot.
function refSelection(sel, texte) {
  const el = (n) => (n?.nodeType === 1 ? n : n?.parentElement);
  for (const n of [sel.anchorNode, sel.focusNode]) {
    const m = el(n)?.closest?.('.mot[data-ref]');
    if (m && m.textContent.normalize('NFC').trim() === texte) return m.dataset.ref;
  }
  return null;
}

function montrer() {
  const sel = window.getSelection();
  const texte = termeSelectionne(sel);
  if (!texte) { cacher(); return; }
  const ref = refSelection(sel, texte);
  const membre = !!session.utilisateur && session.niveau >= 1;
  const commandes = commandesTerme(texte, { ref, membre });
  if (!commandes.length) { cacher(); return; }
  // Verset d'origine, même pour plusieurs mots (la recherche ouvre la liste sur lui).
  const el = (n) => (n?.nodeType === 1 ? n : n?.parentElement);
  const va = el(sel.anchorNode)?.closest?.('.verset[data-cle]');
  const verset = ref || (va && va === el(sel.focusNode)?.closest?.('.verset[data-cle]') ? va.dataset.cle : null);
  courant = { texte, ref, verset, analyse: analyserTerme(texte) };
  if (!menu) {
    menu = document.createElement('div');
    menu.className = 'menu-terme';
    menu.setAttribute('role', 'menu');
    menu.addEventListener('mousedown', (e) => e.preventDefault()); // garder la sélection
    menu.addEventListener('click', (e) => { const b = e.target.closest('[data-menu-act]'); if (b) agir(b.dataset.menuAct); });
  }
  menu.innerHTML = `<span class="menu-terme-titre" dir="auto">${echapper(texte.length > 24 ? `${texte.slice(0, 24)}…` : texte)}</span>
    ${commandes.map((c) => `<button type="button" role="menuitem" data-menu-act="${c.act}">${echapper(c.libelle)}</button>`).join('')}`;
  menu.hidden = false;
  premierPlan(menu, document.body);
  // Sous la sélection (le menu natif du téléphone s'affiche plutôt au-dessus).
  const r = sel.getRangeAt(0).getBoundingClientRect();
  const larg = menu.offsetWidth;
  menu.style.left = `${Math.max(8, Math.min(r.left + r.width / 2 - larg / 2, window.innerWidth - larg - 8))}px`;
  // Long passage qui déborde de l'écran : le menu reste visible (entre 8 px du haut et 8 px du bas).
  menu.style.top = `${Math.max(8, Math.min(r.bottom + 10, window.innerHeight - menu.offsetHeight - 8))}px`;
}

async function agir(act) {
  const { texte, ref, verset, analyse } = courant ?? {};
  if (!texte) return;
  cacher();
  if (act !== 'ecouter' && act !== 'copier') window.getSelection()?.removeAllRanges();
  if (act === 'ecouter') ecouterTerme(texte);
  else if (act === 'enregistrer') enregistrerTerme(texte);
  else if (act === 'copier') { try { await navigator.clipboard.writeText(texte); } catch { /* presse-papiers refusé */ } }
  else if (act === 'son') location.hash = `#/sons/${encodeURIComponent(analyse.son)}`;
  else if (act === 'chercher') {
    // Arabe : chaque mot sans ses voyelles (la recherche les ignore), précédé de « m: » (des mots, jamais des racines) ;
    // plusieurs mots = versets qui les contiennent tous.
    const q = analyse.langue === 'ar' ? `m:${texte.split(' ').map((w) => normaliserArabe(w)).join(' ')}` : texte;
    location.hash = lienRequete(q, verset);
  } else if (act === 'chercher-ar') location.hash = lienRequete(versArabeRecherche(texte));
  else if (act === 'fiche') document.dispatchEvent(new CustomEvent('fiche-mot', { detail: { ref } }));
  else if (act === 'racine') {
    const [s, v, i] = ref.split(':').map(Number);
    const [m, t] = await Promise.all([D.mots(s), D.texte(s)]);
    const racine = t.versets.find((x) => x.v === v)?.racines[i] || m.versets[v]?.[i]?.[1];
    if (racine) location.hash = lienRequete(`r:${racine}`, ref);
  }
}

export function initSelectionVoix() {
  document.addEventListener('selectionchange', () => { clearTimeout(minuterie); minuterie = setTimeout(montrer, 250); });
  window.addEventListener('hashchange', cacher);
  window.addEventListener('scroll', cacher, { passive: true });
  // Boutons 🔊 / 🎙 posés n'importe où : data-terme-act, data-terme, data-langue.
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-terme-act]');
    if (!b) return;
    e.preventDefault();
    if (b.dataset.termeAct === 'ecouter') ecouterTerme(b.dataset.terme, b.dataset.langue || null);
    else if (b.dataset.termeAct === 'enregistrer') enregistrerTerme(b.dataset.terme);
  });
}
