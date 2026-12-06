// Infobulles des champs et compteur des filtres (maquette docs/maquettes/champs-alleges.html, validée le 30 nov. 2026).
//  - Ampoule (filtres et zones d'écriture) ou « ? » (recherche principale), à côté de
//    l'icône du clavier : un clic ouvre une infobulle ; ×, Échap, un clic ailleurs ou le défilement la ferment.
//  - Compteur « affichés / total » au bout des filtres : compteFiltre(champ, affiches, total).
// Les champs sont équipés par champs.js (MutationObserver), juste après l'icône du clavier : les écrans n'ont qu'à
// poser data-aide="<clé>" (aides-outils.js) ; sans attribut, l'aide est déduite du champ.
import { AIDES, ICONES_AIDE, aideDe, iconeDe, texteCompte } from './aides-outils.js';
import { premierPlan } from './superposition.js';

let bulle = null; // { el, bouton, champ }

function fermer({ rendreFocus = false } = {}) {
  if (!bulle) return;
  bulle.el.remove();
  bulle.bouton.setAttribute('aria-expanded', 'false');
  if (rendreFocus) bulle.bouton.focus();
  bulle = null;
}

// Champ : sous le champ, alignée à droite (sous l'icône). Titre de page (sans champ) : sous l'ampoule, alignée à
// gauche. Au-dessus s'il manque de place en bas.
function placer() {
  const { el, bouton, champ } = bulle;
  const r = champ ? (champ.closest('.avec-clavier, .recherche .champ') || champ).getBoundingClientRect() : bouton.getBoundingClientRect();
  const largeur = Math.min(420, window.innerWidth - 16);
  el.style.width = `${largeur}px`;
  const gauche = champ ? r.right - largeur : r.left - 8;
  el.style.left = `${Math.max(8, Math.min(gauche, window.innerWidth - largeur - 8))}px`;
  const zone = !champ || champ.tagName === 'TEXTAREA' ? bouton.getBoundingClientRect() : r;
  const h = el.offsetHeight;
  const dessous = zone.bottom + 6;
  el.style.top = `${dessous + h > window.innerHeight - 8 && zone.top - h - 6 > 8 ? zone.top - h - 6 : dessous}px`;
}

// aide = { titre, html } ; champ : le champ de l'ampoule (null pour l'ampoule d'un titre de page).
function ouvrir(bouton, champ, aide, plus = '') {
  const deja = bulle?.bouton === bouton;
  fermer();
  if (deja) return;
  const el = document.createElement('div');
  el.className = 'infobulle';
  el.id = 'infobulle-champ';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-label', aide.titre);
  el.innerHTML = `<button type="button" class="fermer-bulle" aria-label="Fermer" title="Fermer">×</button>
    <h4>${aide.titre}</h4>${aide.html}${plus}`;
  premierPlan(el, champ || bouton); // dans la fenêtre du champ s'il y en a une, devant les autres bulles
  bulle = { el, bouton, champ };
  bouton.setAttribute('aria-expanded', 'true');
  placer();
  el.addEventListener('click', (e) => {
    if (e.target.closest('.fermer-bulle')) { fermer({ rendreFocus: true }); return; }
    const ex = e.target.closest('[data-exemple]');
    if (ex && champ) {
      // Un exemple cliqué remplit le champ (sans lancer la recherche : on peut le compléter).
      champ.value = ex.dataset.exemple;
      champ.dispatchEvent(new Event('input', { bubbles: true }));
      fermer();
      champ.focus();
      return;
    }
    if (e.target.closest('a')) fermer();
  });
}

// Enveloppe du champ : celle du clavier (.avec-clavier), le cadre de la recherche principale, ou une nouvelle.
function enveloppe(champ) {
  const p = champ.parentElement;
  if (p?.classList.contains('avec-clavier') || (champ.id === 'requete' && p)) return p;
  const e = document.createElement(champ.tagName === 'INPUT' ? 'span' : 'div');
  e.className = champ.tagName === 'INPUT' ? 'avec-clavier' : 'avec-clavier zone';
  champ.before(e);
  e.append(champ);
  return e;
}

export function equiperAide(champ) {
  if (champ.dataset.aideFaite || champ.closest('.lecteur, .clavier-ar, .infobulle') || champ.hidden) return;
  const cle = aideDe({ tag: champ.tagName, type: champ.type, name: champ.name, aide: champ.dataset.aide, id: champ.id });
  if (!cle) return;
  champ.dataset.aideFaite = '1';
  const actif = document.activeElement === champ;
  const sel = actif ? [champ.selectionStart, champ.selectionEnd] : null;
  const env = enveloppe(champ);
  const icone = iconeDe(cle);
  const b = document.createElement('button');
  b.type = 'button';
  b.className = `bouton-aide ${icone}`;
  const titre = cle === 'recherche' ? 'Comment chercher ?' : cle.startsWith('filtre') ? 'Comment filtrer ?' : 'Conseils pour écrire';
  const plus = cle === 'recherche' ? '<p class="infobulle-plus">Tout le détail : onglet <a href="#/aide">Aide</a>.</p>' : '';
  b.title = titre;
  b.setAttribute('aria-label', titre);
  b.setAttribute('aria-expanded', 'false');
  b.setAttribute('aria-controls', 'infobulle-champ');
  b.innerHTML = ICONES_AIDE[icone];
  b.addEventListener('mousedown', (e) => e.preventDefault()); // le champ garde le focus (et le clavier ouvert)
  b.addEventListener('click', (e) => { e.stopPropagation(); ouvrir(b, champ, AIDES[cle], plus); });
  env.append(b);
  champ.classList.add('a-aide');
  env.classList.add('avec-aide');
  if (actif && document.activeElement !== champ) { champ.focus({ preventScroll: true }); if (sel && champ.setSelectionRange) champ.setSelectionRange(...sel); }
  majCompteur(champ);
}

// Compteur au bout d'un filtre. Peut être appelé avant que le champ soit équipé : la valeur attend dans le champ.
export function compteFiltre(champ, affiches, total, options) {
  if (!champ) return;
  const c = texteCompte(affiches, total, options);
  champ.dataset.compte = c.texte;
  champ.dataset.compteActif = c.actif ? '1' : '';
  champ.dataset.compteTitre = c.titre;
  majCompteur(champ);
}

function majCompteur(champ) {
  if (!champ.dataset.compte || !champ.dataset.aideFaite) return;
  const env = champ.parentElement;
  let s = env.querySelector(':scope > .compteur-filtre');
  if (!s) {
    s = document.createElement('span');
    s.className = 'compteur-filtre';
    s.setAttribute('role', 'status');
    env.append(s);
    champ.classList.add('a-compteur');
  }
  s.textContent = champ.dataset.compte;
  s.title = champ.dataset.compteTitre;
  s.classList.toggle('actif', !!champ.dataset.compteActif);
}

export function initAides() {
  // Ampoule d'un titre de page (ampouleTitre, aides-outils.js) : son texte attend dans le <template> qui la suit.
  document.addEventListener('click', (e) => {
    const b = e.target.closest?.('[data-ampoule]');
    if (!b) return;
    const t = b.nextElementSibling;
    if (!t?.matches('template.ampoule-contenu')) return;
    e.stopImmediatePropagation(); // la fermeture ci-dessous ne doit pas la refermer aussitôt
    ouvrir(b, null, { titre: t.dataset.titre, html: t.innerHTML });
  });
  document.addEventListener('click', (e) => { if (bulle && !bulle.el.contains(e.target)) fermer(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && bulle) fermer({ rendreFocus: true }); });
  // Défilement de la page ou changement de taille : la bulle (position fixe) se fermerait loin du champ.
  window.addEventListener('scroll', (e) => { if (bulle && !bulle.el.contains(e.target)) fermer(); }, true);
  window.addEventListener('resize', () => fermer());
  window.addEventListener('hashchange', () => fermer());
  // Fenêtre fermée : sa bulle aussi (l'événement « close » ne remonte pas : on l'écoute à la descente).
  document.addEventListener('close', (e) => { if (bulle && e.target.contains?.(bulle.el)) fermer(); }, true);
}
