// Journal des clics (chantier 3 du plan d'ergonomie) : compteurs publics sur chaque contenu.
//   compter(cle)      : la page affiche ce contenu → +1, une seule fois par session de navigation
//                       (sessionStorage ; décision de l'auteur) ; les visiteurs anonymes et l'auteur comptent.
//   compter(cle, { force: true }) : modification enregistrée → +1 à chaque fois, même dans la même session.
//   compteurHtml(cle) : emplacement du compteur (œil + nombre abrégé), rempli tout seul dès qu'il entre dans la page.
// Les demandes d'un même instant sont regroupées en un appel à la Cloud Function « clics » (functions/index.js),
// seule à lire et écrire compteurs/{id}. Si elle ne répond pas, la page reste lisible : le compteur reste caché.
import { firebase } from './firebase.js';
import { abreger, libelleCompteur } from './clics-outils.js';

const echapper = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ICONE_OEIL = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12z"/><circle cx="12" cy="12" r="2.8"/></svg>';
const CLE_SESSION = 'alfamous-clics';
const MAX_LIRE = 60; // comme functions/clics-outils.js
const QUOTAS = { verset: 10, commentaire: 40, autre: 3 }; // clés comptées par appel (functions/clics-outils.js)
const quotaDe = (cle) => { const t = String(cle).split(':')[0]; return t === 'verset' || t === 'commentaire' ? t : 'autre'; };

// Clés déjà comptées pendant cette session (survit au rechargement de la page, pas à la fermeture de l'onglet).
const vus = (() => {
  try { return new Set(JSON.parse(sessionStorage.getItem(CLE_SESSION) || '[]')); } catch { return new Set(); }
})();
function memoriser(cles) {
  cles.forEach((c) => vus.add(c));
  try { sessionStorage.setItem(CLE_SESSION, JSON.stringify([...vus].slice(-2000))); } catch { /* navigation privée */ }
}

const connus = new Map(); // clé → total connu
const aCompter = new Set();
const aLire = new Set();
let minuterie = null;

export function compter(cle, { force = false } = {}) {
  if (!cle) return;
  if (vus.has(cle) && !force) aLire.add(cle); else aCompter.add(cle);
  planifier();
}

export function compteurHtml(cle, classe = '') {
  return `<span class="clics${classe ? ` ${classe}` : ''}" data-clic="${echapper(cle)}" hidden>${ICONE_OEIL}<span class="clics-n"></span></span>`;
}

function afficher(el, n) {
  if (!n) { el.hidden = true; return; }
  const titre = libelleCompteur(el.dataset.clic, n);
  el.querySelector('.clics-n').textContent = abreger(n);
  el.title = titre;
  el.setAttribute('aria-label', titre);
  el.setAttribute('role', 'img');
  el.hidden = false;
}

// Compteurs présents dans la page : remplis depuis la mémoire, sinon demandés au serveur.
function remplir(racine) {
  const els = racine.matches?.('[data-clic]') ? [racine] : [...(racine.querySelectorAll?.('[data-clic]') || [])];
  for (const el of els) {
    const cle = el.dataset.clic;
    if (connus.has(cle) && !aCompter.has(cle)) afficher(el, connus.get(cle));
    else if (!aCompter.has(cle)) { aLire.add(cle); planifier(); }
  }
}

function planifier() {
  if (!minuterie) minuterie = setTimeout(envoyer, 60);
}

async function envoyer() {
  minuterie = null;
  // Lot dans les quotas du serveur ; le reste part au prochain appel.
  const pris = { verset: 0, commentaire: 0, autre: 0 };
  const compterL = [...aCompter].filter((c) => { const q = quotaDe(c); if (pris[q] >= QUOTAS[q]) return false; pris[q]++; return true; });
  const lireL = [...aLire].filter((c) => !compterL.includes(c)).slice(0, MAX_LIRE);
  compterL.forEach((c) => aCompter.delete(c));
  lireL.forEach((c) => aLire.delete(c));
  if (aCompter.size || aLire.size) planifier(); // le reste au prochain appel
  if (!compterL.length && !lireL.length) return;
  try {
    const { fonctions, Fn } = await firebase();
    const { data } = await Fn.httpsCallable(fonctions, 'clics', { timeout: 15000 })({ compter: compterL, lire: lireL });
    memoriser(compterL);
    for (const [cle, n] of Object.entries(data?.comptes || {})) {
      connus.set(cle, n);
      document.querySelectorAll(`[data-clic="${CSS.escape(cle)}"]`).forEach((el) => afficher(el, n));
    }
  } catch (e) {
    console.warn('Compteurs indisponibles :', e?.message || e); // la page reste lisible sans eux
  }
}

// Palmarès « Les plus consultés » (page Statistiques).
export async function chargerPalmares() {
  const { fonctions, Fn } = await firebase();
  const { data } = await Fn.httpsCallable(fonctions, 'palmares', { timeout: 15000 })({});
  return data;
}

// Surveille la zone de contenu : tout compteur qui y entre est rempli.
export function initClics(zone) {
  new MutationObserver((mutations) => {
    for (const m of mutations) m.addedNodes.forEach((n) => { if (n.nodeType === 1) remplir(n); });
  }).observe(zone, { childList: true, subtree: true });
  remplir(zone);
}
