// Clavier arabe (et latin) à l'écran.
// Une icône collée à chaque champ de saisie de texte (champs texte, zones de texte, éditeur d'article)
// ouvre un clavier arabe compact : flottant et déplaçable par sa barre du haut, ou ancré en bas de l'écran.
// Pages : lettres (arabes ou latines) ; chiffres et symboles ; voyelles et signes. Le bouton « abc / أبج » change
// d'alphabet ; le bouton de conversion translittère le champ (ou la sélection) depuis l'alphabet du clavier vers
// l'autre, puis le clavier passe à cet autre alphabet (translitteration.js). Ancrage, position et alphabet sont gardés
// dans le navigateur. Tant qu'il est ouvert, le clavier du système est masqué (inputmode="none" sur le champ) ;
// à la fermeture, l'attribut d'avant est remis et le champ reprend le focus, ce qui ramène le clavier du système.
// Les champs sont décorés par champs.js (MutationObserver) : appeler equiperClavier(champ) suffit.

const ICONE = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect x="2.5" y="6" width="19" height="12" rx="2"/><path d="M6.5 10h.01M10 10h.01M14 10h.01M17.5 10h.01M8 14h8"/></svg>';
import { arabeVersLatin, latinVersArabe, lettrePour } from './translitteration.js';
import { premierPlan } from './superposition.js';
import { creerHistorique } from './historique-saisie.js';

const ICONE_ANCRER = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect x="4" y="15" width="16" height="5" rx="1"/><path d="M12 4v8M8.5 8.5 12 12l3.5-3.5"/></svg>';
const ICONE_DETACHER = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect x="4" y="4" width="16" height="11" rx="1.5"/><path d="M8 19h8"/></svg>';

// Page des lettres : disposition arabe usuelle (PC) et hamzas portées.
export const RANGEES = [
  ['ض', 'ص', 'ث', 'ق', 'ف', 'غ', 'ع', 'ه', 'خ', 'ح', 'ج', 'د'],
  ['ش', 'س', 'ي', 'ب', 'ل', 'ا', 'ت', 'ن', 'م', 'ك', 'ط', 'ذ'],
  ['ئ', 'ء', 'ؤ', 'ر', 'ى', 'ة', 'و', 'ز', 'ظ', 'أ', 'إ', 'آ'],
];
// Page des lettres latines (translittération) : QWERTY en minuscules, lettres accentuées et signes de la table.
export const LATIN = [
  ['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p', 'à', 'â'],
  ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l', 'ç', 'î', 'ô'],
  ['z', 'x', 'c', 'v', 'b', 'n', 'm', 'ā', 'ẗ', 'ʾ', 'ã', '#'],
];
// Formes de deux ou trois lettres, rappelées sous la page latine.
const DIGRAMMES = ['th', 'dh', 'kh', 'ch', 'gh', 'hh', 'ss', 'ddh', 'tt', 'zz'];
// Page « chiffres et symboles » (de gauche à droite).
export const SYMBOLES = [
  ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '-', '='],
  ['(', ')', '[', ']', '{', '}', '<', '>', '|', '\\', '/', '*'],
  [':', ';', '.', ',', '!', '?', '"', "'", '_', '+', '@', '#'],
];
// Page « voyelles et signes » : voyelles brèves et signes, ponctuation arabe, derniers symboles. Pas de
// chiffres arabes (9 déc. 2026) : ceux d'un autre clavier ou d'un texte collé deviennent 0-9 (chiffres.js).
export const SIGNES = [
  ['َ', 'ُ', 'ِ', 'ً', 'ٌ', 'ٍ', 'ّ', 'ْ', 'ٰ', 'ٱ', 'ـ', 'لا'],
  ['،', '؛', '؟', '«', '»', '…', '·', '%', '٪', '&', '~', '^'],
  ['$', '`', '–', '—', '’', '“', '”', '°', '€', '§', '×', '÷'],
];
const PAGES = { arabe: RANGEES, latin: LATIN, symboles: SYMBOLES, signes: SIGNES };
const LIBELLES = { arabe: ['أبج', 'Lettres arabes'], latin: ['abc', 'Lettres latines (translittération)'], symboles: ['123', 'Chiffres et symboles'], signes: ['◌َ', 'Voyelles et signes'] };
const ALPHABETS = ['arabe', 'latin'];
const MARQUE = /^[ً-ْٰ]$/; // voyelles et signes : montrés sur un cercle pointillé

const TYPES_TEXTE = ['text', 'search'];
const editable = (el) => el.isContentEditable || el.getAttribute?.('contenteditable') === 'true';

// Champs qui reçoivent l'icône : tous les champs texte (pas courriel, mot de passe, nombre…), les zones de texte
// éditables et l'éditeur d'article. Exclus : lecteur audio (références seulement), code HTML et dossier pour Claude
// (spellcheck="false" sur une zone de texte), data-sans-clavier.
export function accepteClavier(el) {
  if (!el?.closest || el.closest('.lecteur, .clavier-ar') || el.hasAttribute('data-sans-clavier')) return false;
  if (el.tagName === 'TEXTAREA') return !el.readOnly && el.getAttribute('spellcheck') !== 'false';
  if (el.tagName === 'INPUT') return TYPES_TEXTE.includes(el.type) && !el.readOnly && !el.hidden;
  return el.getAttribute('contenteditable') === 'true';
}

// Insère du texte à la place de la sélection (respecte maxlength) ; renvoie false si rien n'a changé.
export function inserer(champ, texte) {
  if (editable(champ)) return document.execCommand('insertText', false, texte);
  const debut = champ.selectionStart ?? champ.value.length;
  const fin = champ.selectionEnd ?? debut;
  if (champ.maxLength > 0 && champ.value.length - (fin - debut) + texte.length > champ.maxLength) return false;
  champ.setRangeText(texte, debut, fin, 'end');
  champ.dispatchEvent(new Event('input', { bubbles: true }));
  return true;
}

// Efface la sélection, sinon le caractère avant le curseur.
export function effacerArriere(champ) {
  if (editable(champ)) return document.execCommand('delete');
  let debut = champ.selectionStart ?? champ.value.length;
  const fin = champ.selectionEnd ?? debut;
  if (debut === fin) { if (!debut) return false; debut -= 1; }
  champ.setRangeText('', debut, fin, 'end');
  champ.dispatchEvent(new Event('input', { bubbles: true }));
  return true;
}

// Annuler, rétablir, effacer tout le champ (barre du haut du clavier, 9 déc. 2026). Trois cas :
//  - champ de l'éditeur commun (editeur.js) : son historique (champ._historique), le même que sa barre ;
//  - éditeur mis en forme (Notes, Articles ; editeur-riche.js) : le sien aussi (zone._historique) ;
//  - autre champ : un historique tenu ici, depuis le premier usage du clavier dans ce champ.
const historiques = new WeakMap();
function historiqueDe(champ) {
  if (champ._historique) return champ._historique;
  if (editable(champ)) return null;
  if (!historiques.has(champ)) suivreHistorique(champ, creerHistorique(champ.value));
  return historiques.get(champ);
}
// Champ redessiné à chaque frappe : le nouveau champ reprend l'historique de l'ancien.
function suivreHistorique(champ, histo) {
  let applique = false;
  const appliquer = (etat) => {
    if (!etat) return;
    applique = true;
    champ.value = etat.v;
    champ.setSelectionRange?.(etat.c, etat.c);
    champ.dispatchEvent(new Event('input', { bubbles: true }));
    applique = false;
  };
  const recaler = () => { if (champ.value !== histo.actuel()) histo.rebaser(champ.value); }; // changé par la page
  champ.addEventListener('focus', recaler);
  champ.addEventListener('input', (e) => {
    if (!applique) histo.noter(champ.value, champ.selectionEnd ?? champ.value.length, { regrouper: /^(insertText|insertComposition|delete)/.test(e.inputType || '') });
    majOutils();
  });
  historiques.set(champ, {
    histo,
    annuler() { recaler(); appliquer(histo.annuler()); },
    retablir() { recaler(); appliquer(histo.retablir()); },
    effacer() {
      if (!champ.value) return;
      champ.value = '';
      champ.dispatchEvent(new Event('input', { bubbles: true }));
    },
    peutAnnuler: histo.peutAnnuler,
    peutRetablir: histo.peutRetablir,
  });
}
const HISTORIQUE = {
  annuler: (c) => { const h = historiqueDe(c); if (h) h.annuler(); else document.execCommand('undo'); },
  retablir: (c) => { const h = historiqueDe(c); if (h) h.retablir(); else document.execCommand('redo'); },
  vider: (c) => {
    const h = historiqueDe(c);
    if (h) { h.effacer(); return; }
    document.execCommand('selectAll');
    document.execCommand('delete');
  },
};
// Boutons grisés (sans « disabled » : un bouton désactivé ferait perdre le focus au champ).
function majOutils() {
  if (!panneau || panneau.hidden || !cible) return;
  const h = historiqueDe(cible);
  const griser = (action, oui) => panneau.querySelector(`[data-action="${action}"]`).setAttribute('aria-disabled', String(!!oui));
  griser('annuler', h && !h.peutAnnuler());
  griser('retablir', h && !h.peutRetablir());
  griser('vider', h && (h.vide ? h.vide() : !cible.value));
}

// Préférences d'affichage (par navigateur) : ancré ou flottant, position du clavier flottant.
const pref = {
  lire(cle) { try { return JSON.parse(localStorage.getItem(cle)); } catch { return null; } },
  ecrire(cle, v) { try { localStorage.setItem(cle, JSON.stringify(v)); } catch { /* navigation privée */ } },
};

let panneau = null;
let cible = null; // champ relié au clavier ouvert
let modeAvant = null; // valeur d'inputmode avant l'ouverture (null = absent)
let page = 'arabe';
let alphabet = 'arabe'; // page des lettres : 'arabe' ou 'latin'
let ancre = false;

const boutonDe = (champ) => champ?._boutonClavier || null;

function touche(c, latin = false) {
  const marque = MARQUE.test(c);
  const attr = c.replace(/&/g, '&amp;').replace(/"/g, '&quot;');
  // Page latine : la lettre arabe obtenue à la conversion est rappelée en petit sur la touche.
  const ar = latin ? lettrePour(c) : '';
  const rappel = ar ? `<small lang="ar">${ar === 'ّ' ? '◌ّ' : ar}</small>` : '';
  return `<button type="button" tabindex="-1" data-touche="${attr}" aria-label="${attr}"${marque ? ' class="marque"' : ''}>${marque ? `◌${c}` : c.replace(/&/g, '&amp;').replace(/</g, '&lt;')}${rappel}</button>`;
}

// Mot qui touche la position pos (curseur dedans, au début ou à la fin) : suite de caractères sans espace.
// Renvoie [début, fin], ou null si le curseur n'est collé à aucun mot.
export function bornesMot(texte, pos) {
  let debut = pos;
  let fin = pos;
  while (debut > 0 && !/\s/.test(texte[debut - 1])) debut -= 1;
  while (fin < texte.length && !/\s/.test(texte[fin])) fin += 1;
  return debut < fin ? [debut, fin] : null;
}

// Langue d'un texte : 'arabe' ou 'latin' selon les lettres les plus nombreuses (null : aucune lettre).
const LETTRE_AR = /[ء-يٱ-ۓ]/gu;
const LETTRE_LAT = /[a-zà-ɏḀ-ỿʾʿʔ]/giu;
export function langueTexte(texte) {
  const ar = (String(texte).match(LETTRE_AR) || []).length;
  const lat = (String(texte).match(LETTRE_LAT) || []).length;
  if (!ar && !lat) return null;
  return ar > lat ? 'arabe' : 'latin';
}

// Texte visé dans le champ : la sélection ; sans sélection, le seul mot qui touche le curseur. Jamais tout le champ :
// le texte peut mêler arabe, latin et français. Renvoie { texte, remplacer(nouveau) } ou null.
export function texteVise(champ) {
  if (editable(champ)) {
    const sel = champ.ownerDocument.getSelection();
    if (!sel?.rangeCount || !champ.contains(sel.anchorNode)) return null;
    let r = sel.getRangeAt(0);
    if (r.collapsed) {
      // Curseur entre deux éléments : on prend le nœud de texte qui le touche.
      let noeud = r.startContainer;
      let pos = r.startOffset;
      if (noeud.nodeType !== 3) {
        const avantN = noeud.childNodes[pos - 1];
        const apresN = noeud.childNodes[pos];
        if (avantN?.nodeType === 3) { noeud = avantN; pos = avantN.data.length; } else if (apresN?.nodeType === 3) { noeud = apresN; pos = 0; } else return null;
      }
      const b = bornesMot(noeud.data, pos);
      if (!b) return null;
      r = champ.ownerDocument.createRange();
      r.setStart(noeud, b[0]);
      r.setEnd(noeud, b[1]);
    }
    const texte = r.toString();
    if (!texte) return null;
    return {
      texte,
      remplacer(nouveau) { sel.removeAllRanges(); sel.addRange(r); return document.execCommand('insertText', false, nouveau); },
    };
  }
  let debut = champ.selectionStart ?? champ.value.length;
  let fin = champ.selectionEnd ?? debut;
  if (debut === fin) {
    const b = bornesMot(champ.value, debut);
    if (!b) return null;
    [debut, fin] = b;
  }
  return {
    texte: champ.value.slice(debut, fin),
    remplacer(nouveau) {
      if (champ.maxLength > 0 && champ.value.length - (fin - debut) + nouveau.length > champ.maxLength) return false;
      champ.setRangeText(nouveau, debut, fin, 'end');
      champ.dispatchEvent(new Event('input', { bubbles: true }));
      return true;
    },
  };
}

// Translittère le texte visé dans l'autre alphabet que le sien (sa langue est détectée : arabe → latin,
// latin ou français → arabe). Renvoie la langue du résultat ('arabe' ou 'latin'), ou null si rien n'a changé.
export function convertir(champ) {
  const vise = texteVise(champ);
  const langue = vise && langueTexte(vise.texte);
  if (!langue) return null;
  const apres = langue === 'arabe' ? arabeVersLatin(vise.texte) : latinVersArabe(vise.texte);
  if (apres === vise.texte || !vise.remplacer(apres)) return null;
  return autre(langue);
}

function creerPanneau() {
  panneau = document.createElement('div');
  panneau.className = 'clavier-ar';
  panneau.setAttribute('role', 'group');
  panneau.setAttribute('aria-label', 'Clavier arabe');
  panneau.hidden = true;
  panneau.innerHTML = `<div class="clavier-titre" data-poignee title="Glisser pour déplacer le clavier">
      <span class="clavier-nom">Clavier arabe</span>
      <span class="clavier-poignee" aria-hidden="true"></span>
      <span class="clavier-outils">
        <button type="button" tabindex="-1" data-action="annuler" class="clavier-outil" title="Annuler" aria-label="Annuler">↶</button>
        <button type="button" tabindex="-1" data-action="retablir" class="clavier-outil" title="Rétablir" aria-label="Rétablir">↷</button>
        <button type="button" tabindex="-1" data-action="vider" class="clavier-outil" title="Effacer tout le champ (↶ pour annuler)" aria-label="Effacer tout le champ">🗑</button>
      </span>
      <button type="button" tabindex="-1" data-action="ancrer" class="clavier-outil"></button>
      <button type="button" tabindex="-1" data-action="fermer" class="clavier-outil clavier-fermer" title="Fermer le clavier arabe (retour au clavier du système)" aria-label="Fermer le clavier arabe">×</button>
    </div>
    <div class="clavier-rangees">
      ${Object.entries(PAGES).map(([nom, rangees]) => `<div class="clavier-page ${nom}" data-page="${nom}"${nom === 'arabe' ? ' lang="ar"' : ''}>${rangees.map((r) => `<div class="clavier-rangee">${r.map((c) => touche(c, nom === 'latin')).join('')}</div>`).join('')}${nom === 'latin' ? `<p class="clavier-legende">${DIGRAMMES.map((d) => `<bdi>${d}&nbsp;<span lang="ar">${lettrePour(d)}</span></bdi>`).join(' · ')}</p>` : ''}</div>`).join('')}
      <div class="clavier-rangee clavier-bas">
        <button type="button" tabindex="-1" data-action="page" data-vers="symboles" class="clavier-page-bouton"></button>
        <button type="button" tabindex="-1" data-action="page" data-vers="signes" class="clavier-page-bouton"></button>
        <button type="button" tabindex="-1" data-action="alphabet" class="clavier-page-bouton"></button>
        <button type="button" tabindex="-1" data-action="convertir" class="clavier-convertir"></button>
        <button type="button" tabindex="-1" data-touche=":" title="Deux-points (verset 2:255)">:</button>
        <button type="button" tabindex="-1" data-touche="@" title="Arobase (mentionner un membre)">@</button>
        <button type="button" tabindex="-1" data-touche="+" title="Terme suivant (recherche)">+</button>
        <button type="button" tabindex="-1" data-touche=" " aria-label="Espace">espace</button>
        <button type="button" tabindex="-1" data-action="arriere" title="Effacer" aria-label="Effacer">⌫</button>
        <button type="button" tabindex="-1" data-action="entree" title="Entrée" aria-label="Entrée">↵</button>
      </div></div>`;
  // Garder le focus dans le champ pendant la frappe.
  panneau.addEventListener('mousedown', (e) => e.preventDefault());
  panneau.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b || !cible) return;
    if (!cible.isConnected) {
      // Champ redessiné sans que le focus ait été vu passer : on reprend le champ actif qui l'a remplacé.
      const actif = document.activeElement;
      if (actif && actif !== document.body && accepteClavier(actif) && !actif.disabled) suivre(actif);
      else { fermer(false); return; }
    }
    if (b.dataset.action === 'fermer') { fermer(true); return; }
    if (b.dataset.action === 'ancrer') { ancreForcee = false; ancrer(!ancre); return; } // choix de l'utilisateur : enregistré
    if (b.dataset.action === 'page') { changerPage(page === b.dataset.vers ? alphabet : b.dataset.vers); return; }
    if (b.dataset.action === 'alphabet') { changerAlphabet(autre(alphabet), true, true); return; }
    if (document.activeElement !== cible) cible.focus({ preventScroll: true });
    if (HISTORIQUE[b.dataset.action]) { if (b.getAttribute('aria-disabled') !== 'true') HISTORIQUE[b.dataset.action](cible); majOutils(); return; }
    // Après conversion, le clavier passe à la langue du mot converti.
    if (b.dataset.action === 'convertir') { const l = convertir(cible); if (l) changerAlphabet(l, false); return; }
    if (b.dataset.touche != null) {
      // Un écran peut prendre la touche à sa charge en annulant l'événement (clavier parlant : la fiche de la lettre).
      const Ev = cible.ownerDocument.defaultView.CustomEvent; // celui de la page du champ (jsdom compris)
      const ev = new Ev('clavier-touche', { detail: { texte: b.dataset.touche }, cancelable: true });
      if (cible.dispatchEvent(ev)) inserer(cible, b.dataset.touche);
    } else if (b.dataset.action === 'arriere') effacerArriere(cible);
    else if (b.dataset.action === 'entree') entree(cible);
  });
  brancherDeplacement(panneau.querySelector('[data-poignee]'));
  window.addEventListener('resize', () => { if (!panneau.hidden && !ancre) placer(positionActuelle()); majMarge(); });
  // Le clavier suit la langue du mot visé par le curseur (déplacement, clic, frappe).
  for (const type of ['selectionchange', 'input', 'keyup', 'pointerup']) document.addEventListener(type, planifierSuivi, true);
  document.body.append(panneau);
  const choisi = pref.lire('clavierAlphabet');
  changerAlphabet(ALPHABETS.includes(choisi) ? choisi : 'arabe', false, true);
  ancrer(pref.lire('clavierAncre') === true, false);
}

const autre = (a) => (a === 'arabe' ? 'latin' : 'arabe');

// Suivi de la langue du mot au curseur : regroupé (un seul calcul par série d'évènements).
let suiviPrevu = false;
function planifierSuivi() {
  if (suiviPrevu || !panneau || panneau.hidden || !cible) return;
  suiviPrevu = true;
  setTimeout(() => { suiviPrevu = false; suivreLangue(); majOutils(); }, 0);
}
export function suivreLangue() {
  if (!panneau || panneau.hidden || !cible || document.activeElement !== cible) return;
  const vise = texteVise(cible);
  const langue = vise && langueTexte(vise.texte);
  if (langue && langue !== alphabet) changerAlphabet(langue, false);
}
const etiqueter = (b, texte, titre) => { b.textContent = texte; b.title = titre; b.setAttribute('aria-label', titre); };

// Pages : chacun des deux boutons du bas mène à sa page, ou ramène aux lettres (de l'alphabet choisi) si l'on y est déjà.
function changerPage(nom) {
  page = nom;
  for (const p of panneau.querySelectorAll('[data-page]')) p.hidden = p.dataset.page !== nom;
  for (const b of panneau.querySelectorAll('[data-action="page"]')) {
    const vers = page === b.dataset.vers ? alphabet : b.dataset.vers;
    etiqueter(b, ...LIBELLES[vers]);
  }
}

// Alphabet du clavier : nom de la barre du haut, bouton « abc / أبج » et sens du bouton de conversion.
// Sur la page des symboles ou des signes, on y reste (sauf choix explicite : versLettres).
function changerAlphabet(nom, enregistrer = true, versLettres = false) {
  alphabet = nom;
  if (enregistrer) pref.ecrire('clavierAlphabet', nom);
  const nomClavier = nom === 'arabe' ? 'Clavier arabe' : 'Clavier latin';
  panneau.querySelector('.clavier-nom').textContent = nomClavier;
  panneau.setAttribute('aria-label', nomClavier);
  etiqueter(panneau.querySelector('[data-action="alphabet"]'), ...LIBELLES[autre(nom)]);
  const conv = panneau.querySelector('[data-action="convertir"]');
  if (nom === 'arabe') etiqueter(conv, 'ع→a', "Convertir en latin la sélection, sinon le mot au curseur (sa langue est détectée)");
  else etiqueter(conv, 'a→ع', 'Convertir en arabe la sélection, sinon le mot au curseur (sa langue est détectée)');
  changerPage(versLettres || ALPHABETS.includes(page) ? nom : page);
  if (!panneau.hidden) majMarge();
}

// Ancré : pleine largeur en bas, la page garde de la place dessous. Flottant : petite fenêtre déplaçable.
function ancrer(oui, enregistrer = true) {
  ancre = oui;
  if (enregistrer) pref.ecrire('clavierAncre', oui);
  panneau.classList.toggle('ancre', oui);
  const b = panneau.querySelector('[data-action="ancrer"]');
  b.innerHTML = oui ? ICONE_DETACHER : ICONE_ANCRER;
  b.title = oui ? 'Détacher (clavier flottant, déplaçable)' : 'Ancrer en bas de l\'écran';
  b.setAttribute('aria-label', b.title);
  panneau.querySelector('[data-poignee]').title = oui ? '' : 'Glisser pour déplacer le clavier';
  majMarge();
  if (oui) { panneau.style.left = ''; panneau.style.top = ''; } else if (!panneau.hidden) { placer(pref.lire('clavierPosition')); if (cible) eviter(cible); }
}

function majMarge() {
  const ouvert = !!panneau && !panneau.hidden;
  document.body.classList.toggle('clavier-ouvert', ouvert && ancre);
  if (ouvert) document.documentElement.style.setProperty('--hauteur-clavier', `${panneau.offsetHeight}px`);
}

// Clavier flottant : position ramenée dans la fenêtre ; par défaut, centré en bas.
const positionActuelle = () => (panneau.style.left ? { x: parseFloat(panneau.style.left), y: parseFloat(panneau.style.top) } : pref.lire('clavierPosition'));
function placer(pos) {
  const l = panneau.offsetWidth; const h = panneau.offsetHeight;
  const W = document.documentElement.clientWidth; const H = window.innerHeight;
  const x = pos ? pos.x : (W - l) / 2;
  const y = pos ? pos.y : H - h - 12;
  panneau.style.left = `${Math.round(Math.max(4, Math.min(x, W - l - 4)))}px`;
  panneau.style.top = `${Math.round(Math.max(4, Math.min(y, H - h - 4)))}px`;
}

// Ne pas cacher le champ : si le clavier flottant le recouvre, il se place juste dessous (ou dessus).
function eviter(champ) {
  const c = champ.getBoundingClientRect(); const p = panneau.getBoundingClientRect();
  if (c.bottom <= p.top || c.top >= p.bottom || c.right <= p.left || c.left >= p.right) return;
  const H = window.innerHeight;
  placer({ x: p.left, y: c.bottom + 8 + p.height <= H ? c.bottom + 8 : c.top - 8 - p.height });
}

// Déplacement à la souris ou au doigt par la barre du haut (clavier flottant seulement).
function brancherDeplacement(poignee) {
  let depart = null;
  poignee.addEventListener('pointerdown', (e) => {
    if (ancre || e.target.closest('button') || e.button > 0) return;
    const r = panneau.getBoundingClientRect();
    depart = { dx: e.clientX - r.left, dy: e.clientY - r.top, id: e.pointerId };
    poignee.setPointerCapture?.(e.pointerId);
    panneau.classList.add('deplace');
    e.preventDefault();
  });
  poignee.addEventListener('pointermove', (e) => {
    if (depart?.id === e.pointerId) placer({ x: e.clientX - depart.dx, y: e.clientY - depart.dy });
  });
  const finir = (e) => {
    if (depart?.id !== e.pointerId) return;
    depart = null;
    panneau.classList.remove('deplace');
    pref.ecrire('clavierPosition', positionActuelle());
  };
  poignee.addEventListener('pointerup', finir);
  poignee.addEventListener('pointercancel', finir);
}

function entree(champ) {
  if (editable(champ)) { document.execCommand('insertParagraph'); return; }
  if (champ.tagName === 'TEXTAREA') { inserer(champ, '\n'); return; }
  // Les écrans qui réagissent à Entrée l'écoutent sur keydown ; sinon on envoie le formulaire.
  const ev = new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', bubbles: true, cancelable: true });
  if (champ.dispatchEvent(ev) && champ.form) champ.form.requestSubmit();
}

// Relier le clavier à un champ : clavier du système masqué. Quitter puis reprendre le focus
// oblige le téléphone à relire inputmode.
// Écran tactile (téléphone, tablette) : le clavier du système ne se ferme que si le champ perd vraiment le focus
// (iPhone : quitter et reprendre le focus dans le même instant le laisse ouvert). On rend donc le focus un peu après.
const tactile = () => typeof window !== 'undefined' && !!window.matchMedia?.('(pointer: coarse)').matches;
function relier(champ) {
  cible = champ;
  modeAvant = champ.getAttribute('inputmode');
  const actif = document.activeElement === champ;
  if (actif) champ.blur();
  champ.setAttribute('inputmode', 'none');
  if (actif && tactile()) setTimeout(() => { if (cible === champ && champ.isConnected) champ.focus({ preventScroll: true }); }, 80);
  else champ.focus({ preventScroll: true });
  boutonDe(champ)?.setAttribute('aria-pressed', 'true');
}

// Délier : l'inputmode d'avant est remis ; avec refocus, le clavier du système revient.
function delier(refocus) {
  const champ = cible;
  cible = null;
  if (!champ) return;
  if (modeAvant == null) champ.removeAttribute('inputmode'); else champ.setAttribute('inputmode', modeAvant);
  modeAvant = null;
  boutonDe(champ)?.setAttribute('aria-pressed', 'false');
  if (refocus && champ.isConnected && !champ.disabled) { champ.blur(); champ.focus({ preventScroll: true }); }
}

// options.ancre : ancrer (true) ou faire flotter (false) le clavier le temps de cet écran, sans changer la préférence
// enregistrée (clavier parlant : le tableau au-dessus du clavier) ; la préférence revient à la fermeture.
let ancreForcee = false;
export function ouvrir(champ, options = {}) {
  if (!panneau) creerPanneau();
  if (options.ancre != null && options.ancre !== ancre) { ancrer(options.ancre, false); ancreForcee = true; }
  // Champ dans une fenêtre (dialog modale) : la fenêtre passe au-dessus de tout et rend le reste de la page inactif ;
  // le clavier s'installe donc dans la fenêtre pour rester devant et cliquable. Il revient dans la page à la fermeture.
  premierPlan(panneau, champ);
  if (cible && cible !== champ) delier(false);
  if (cible !== champ) relier(champ);
  const etaitFerme = panneau.hidden;
  if (etaitFerme) changerPage(alphabet);
  panneau.hidden = false;
  majMarge();
  if (!champ.closest('.entete')) champ.scrollIntoView?.({ block: 'nearest' });
  if (!ancre) { if (etaitFerme) placer(pref.lire('clavierPosition')); eviter(champ); }
  suivreLangue();
  majOutils();
}

export function fermer(refocus = true) {
  if (!panneau || panneau.hidden) return;
  panneau.hidden = true;
  if (ancreForcee) { ancreForcee = false; ancrer(pref.lire('clavierAncre') === true, false); }
  majMarge();
  delier(refocus);
}

// Pose l'icône : dans le champ de recherche (déjà positionné), sinon dans une enveloppe autour du champ,
// à droite (champ d'une ligne) ou en haut à droite (zone de texte, éditeur).
export function equiperClavier(champ) {
  if (champ.dataset.clavier || !accepteClavier(champ)) return;
  champ.dataset.clavier = '1';
  // Sens d'écriture d'après le premier caractère (arabe → de droite à gauche) ; ligne par ligne : app.css.
  if (!champ.hasAttribute('dir')) champ.setAttribute('dir', 'auto');
  const bouton = document.createElement('button');
  bouton.type = 'button';
  bouton.className = 'bouton-clavier';
  bouton.title = 'Clavier arabe';
  bouton.setAttribute('aria-label', 'Clavier arabe');
  bouton.setAttribute('aria-pressed', 'false');
  bouton.innerHTML = ICONE;
  champ._boutonClavier = bouton;
  bouton.addEventListener('mousedown', (e) => e.preventDefault());
  bouton.addEventListener('click', () => {
    if (champ.disabled) return;
    if (cible === champ && !panneau.hidden) fermer(true); else ouvrir(champ);
  });
  if (champ.id === 'requete') { champ.parentElement.append(bouton); return; }
  // Déplacer un champ lui fait perdre le focus : on le lui rend, curseur compris.
  const actif = document.activeElement === champ;
  const sel = actif && !editable(champ) ? [champ.selectionStart, champ.selectionEnd] : null;
  const zone = champ.tagName !== 'INPUT';
  champ.classList.add('a-clavier');
  const enveloppe = document.createElement(zone ? 'div' : 'span');
  enveloppe.className = zone ? 'avec-clavier zone' : 'avec-clavier';
  champ.before(enveloppe);
  enveloppe.append(champ, bouton);
  if (actif) { champ.focus({ preventScroll: true }); if (sel) champ.setSelectionRange(...sel); }
}

// Passer au champ qui remplace le champ relié (sans blur/focus : le champ vient d'être activé par l'écran).
export function suivre(nouveau) {
  const ancien = cible && historiques.get(cible);
  if (ancien && !historiques.has(nouveau) && !nouveau._historique && !editable(nouveau)) suivreHistorique(nouveau, ancien.histo);
  delier(false);
  cible = nouveau;
  modeAvant = nouveau.getAttribute('inputmode');
  nouveau.setAttribute('inputmode', 'none');
  setTimeout(() => {
    if (cible !== nouveau) return;
    equiperClavier(nouveau);
    boutonDe(nouveau)?.setAttribute('aria-pressed', 'true');
    if (!ancre && !panneau.hidden) eviter(nouveau);
  }, 0);
}

export function initClavier() {
  // Focus sur un autre champ : le clavier le suit s'il est équipé, sinon il se ferme.
  document.addEventListener('focusin', (e) => {
    if (!cible || e.target === cible || panneau?.contains(e.target) || e.target.closest?.('.bouton-clavier')) return;
    // Un bouton ou un lien qui prend le focus (Annuler, Envoyer, ▶…) ne ferme pas le clavier : sinon la page change de
    // taille sous le doigt et le toucher tombe à côté. Le clavier se ferme avec la fenêtre ou en changeant d'écran.
    if (e.target.matches?.('button, a[href], summary, [role="button"]')) return;
    if (e.target.dataset?.clavier && !e.target.disabled) { ouvrir(e.target); return; }
    // Champ redessiné à chaque frappe (filtres des Articles et des Membres) : l'ancien a disparu et le nouveau
    // reçoit le focus avant d'avoir son icône. Le clavier le suit : clavier du système masqué tout de suite,
    // icône posée juste après (le focus et le curseur sont gardés).
    if (!cible.isConnected && accepteClavier(e.target) && !e.target.disabled) { suivre(e.target); return; }
    fermer(false);
  });
  // Changement d'écran : le clavier se ferme sans rappeler le clavier du système.
  window.addEventListener('hashchange', () => fermer(false));
  // Fenêtre fermée alors que le clavier y était : il se ferme et revient dans la page (l'événement « close » ne
  // remonte pas : on l'écoute à la descente).
  document.addEventListener('close', (e) => {
    if (!panneau || !e.target.contains?.(panneau)) return;
    fermer(false);
    document.body.append(panneau);
  }, true);
}
