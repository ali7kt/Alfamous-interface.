// Enregistrer n'importe quel terme (chantier B, demande de l'auteur du 2 déc. 2026) : quand un membre sélectionne un
// mot, une syllabe ou une courte expression dans la page (versets, fiches, articles…), une pastille « 🎙 Enregistrer »
// apparaît près de la sélection ; elle ouvre le formulaire unique, prérempli (langue et nature détectées).
// Pas dans les champs de saisie (la sélection y sert à écrire), ni au-delà de 40 caractères.
import { session } from './compte.js';
import { fenetreEnregistrer } from './banque-voix.js';
import { premierPlan } from './superposition.js';
import { SYLLABE_MAX } from './banque-voix-outils.js';

let pastille = null;
let terme = '';
let minuterie = null;

function cacher() { if (pastille) pastille.hidden = true; }

// Texte sélectionné hors des champs, dans le contenu principal ; '' sinon.
export function termeSelectionne(sel = window.getSelection?.()) {
  if (!sel || sel.isCollapsed || !sel.rangeCount) return '';
  const noeud = sel.anchorNode?.nodeType === 1 ? sel.anchorNode : sel.anchorNode?.parentElement;
  if (!noeud?.closest?.('#contenu') || noeud.closest('input, textarea, [contenteditable="true"], .clavier-ar, dialog')) return '';
  const t = sel.toString().normalize('NFC').trim().replace(/\s+/g, ' ');
  return t && t.length <= SYLLABE_MAX ? t : '';
}

function montrer() {
  if (!session.utilisateur || session.niveau < 1) { cacher(); return; }
  const sel = window.getSelection();
  terme = termeSelectionne(sel);
  if (!terme) { cacher(); return; }
  if (!pastille) {
    pastille = document.createElement('button');
    pastille.type = 'button';
    pastille.className = 'pastille-voix btn';
    pastille.addEventListener('mousedown', (e) => e.preventDefault()); // garder la sélection
    pastille.addEventListener('click', () => { const t = terme; cacher(); window.getSelection()?.removeAllRanges(); fenetreEnregistrer({ syllabe: t }); });
  }
  pastille.textContent = `🎙 Enregistrer « ${terme.length > 18 ? `${terme.slice(0, 18)}…` : terme} »`;
  pastille.hidden = false;
  premierPlan(pastille, document.body);
  // Sous la sélection (le menu natif du téléphone s'affiche plutôt au-dessus).
  const r = sel.getRangeAt(0).getBoundingClientRect();
  const larg = pastille.offsetWidth;
  pastille.style.left = `${Math.max(8, Math.min(r.left + r.width / 2 - larg / 2, window.innerWidth - larg - 8))}px`;
  pastille.style.top = `${Math.min(r.bottom + 10, window.innerHeight - 52)}px`;
}

export function initSelectionVoix() {
  document.addEventListener('selectionchange', () => { clearTimeout(minuterie); minuterie = setTimeout(montrer, 250); });
  window.addEventListener('hashchange', cacher);
  window.addEventListener('scroll', cacher, { passive: true });
}
