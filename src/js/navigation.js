// Navigation de l'application installée (6 déc. 2026) : l'application installée n'a ni barre d'adresse, ni boutons
// du navigateur. Elle a donc les siens, pour toutes les pages :
//  - ← et → (en-tête et bas de page) : page précédente et page suivante d'un historique général, celui du
//    navigateur (souris, Alt+flèche et bouton retour du téléphone marchent aussi) ; ← ne sort jamais de l'application ;
//  - ⟳ (en-tête) : actualiser la page, en prenant au passage une nouvelle version d'Alfamous s'il y en a une.
// Ces flèches remplacent les anciens liens « ← Retour » des pages. Les fenêtres gardent leur × ou « Annuler ».
import { apresChangement, auChargement, peutReculer, peutAvancer } from './navigation-outils.js';

const CLE_MAX = 'alfamous-nav-max';
let pos = { i: 0, max: 0 };

function garderMax() { try { sessionStorage.setItem(CLE_MAX, String(pos.max)); } catch { /* stockage indisponible */ } }
function numeroter() { history.replaceState({ ...(history.state ?? {}), navI: pos.i }, ''); }

function majBoutons() {
  const recul = peutReculer(pos), avance = peutAvancer(pos);
  for (const b of document.querySelectorAll('[data-nav="precedent"]')) b.disabled = !recul;
  for (const b of document.querySelectorAll('[data-nav="suivant"]')) b.disabled = !avance;
}

const delai = (ms) => new Promise((ok) => setTimeout(ok, ms));

// Actualiser : cherche d'abord une nouvelle version (service worker) et attend qu'elle soit prête, puis recharge la
// page à la même adresse ; les données (Firestore, Coran) sont relues.
export async function actualiser() {
  for (const b of document.querySelectorAll('[data-nav="actualiser"]')) { b.disabled = true; b.classList.add('tourne'); }
  try {
    const reg = await navigator.serviceWorker?.getRegistration();
    if (reg) {
      await Promise.race([reg.update(), delai(4000)]);
      const sw = reg.installing || reg.waiting;
      if (sw && sw.state !== 'activated') {
        await Promise.race([new Promise((ok) => sw.addEventListener('statechange', () => { if (sw.state === 'activated' || sw.state === 'redundant') ok(); })), delai(20000)]);
      }
    }
  } catch { /* hors ligne ou sans service worker : simple rechargement */ }
  location.reload();
}

export function initNavigation() {
  let max = null;
  try { max = sessionStorage.getItem(CLE_MAX); } catch { /* rien */ }
  const r = auChargement(history.state, max);
  pos = r.pos;
  if (r.nouvelle) numeroter();
  garderMax();
  // Le routeur (app.js) écoute aussi hashchange ; l'ordre n'importe pas, la position ne sert qu'aux flèches.
  window.addEventListener('hashchange', () => {
    const c = apresChangement(pos, history.state);
    pos = c.pos;
    if (c.nouvelle) numeroter();
    garderMax();
    majBoutons();
  });
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-nav]');
    if (!b || b.disabled) return;
    if (b.dataset.nav === 'precedent' && peutReculer(pos)) history.back();
    else if (b.dataset.nav === 'suivant' && peutAvancer(pos)) history.forward();
    else if (b.dataset.nav === 'actualiser') actualiser();
  });
  majBoutons();
}
