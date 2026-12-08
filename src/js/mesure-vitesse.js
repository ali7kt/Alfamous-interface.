// « Mesurer la vitesse » (À propos, chantier D du 8 déc. 2026 : lenteur de l'application installée sur iPhone).
// Parcourt huit pages deux fois et chronomètre chacune, du changement d'adresse jusqu'à l'affichage de son contenu ;
// note le contexte (application installée ou navigateur, service worker, Coran gardé ou en téléchargement, espace
// utilisé). L'auteur lance la mesure dans l'application installée puis dans Chrome, et colle les deux résultats.
import { estInstallee, fichiersCoranGardes, telechargementEnCours } from './hors-ligne.js';

const PAGES = [
  ['#/q/2', '.verset-entete', 'Sourate 2'],
  ['#/q/18', '.verset-entete', 'Sourate 18'],
  ['#/q/r:كتب', '.verset-entete', 'Racine كتب'],
  ['#/lexique', '#filtre-lexique', 'Lexique'],
  ['#/tafsir/versets', '#tafsir-liste .lex-ligne, #tafsir-liste .vide, #tafsir-liste .erreur', 'Versets'],
  ['#/articles', '#contenu h1', 'Articles'],
  ['#/apprendre', '.app-cartes', 'iqraʾ'],
  ['#/', '#contenu a', 'Accueil'],
];
const DELAI = 15000;
const attendre = (ms) => new Promise((r) => setTimeout(r, ms));

async function chronometrer(hash, selecteur) {
  const contenu = document.querySelector('#contenu');
  contenu.innerHTML = '';
  const t0 = performance.now();
  location.hash = hash;
  while (!contenu.querySelector(selecteur)) {
    if (performance.now() - t0 > DELAI) return null;
    await attendre(10);
  }
  return Math.round(performance.now() - t0);
}

async function contexte() {
  const lignes = [];
  const sw = 'serviceWorker' in navigator ? (navigator.serviceWorker.controller ? 'actif' : 'présent, inactif') : 'absent';
  lignes.push(`Mode : ${estInstallee() ? 'application installée' : 'navigateur'} · service worker : ${sw} · ${navigator.onLine ? 'en ligne' : 'hors ligne'}`);
  let coran = '?';
  try { coran = `${await fichiersCoranGardes()} / 229 fichiers gardés`; } catch { /* rien */ }
  lignes.push(`Coran : ${coran}${telechargementEnCours() ? ' (téléchargement en cours)' : ''}`);
  try {
    const e = await navigator.storage?.estimate?.();
    if (e) lignes.push(`Espace utilisé : ${(e.usage / 1e6).toFixed(1)} Mo`);
  } catch { /* rien */ }
  const c = navigator.connection;
  if (c?.effectiveType) lignes.push(`Réseau : ${c.effectiveType}`);
  lignes.push(`Appareil : ${navigator.userAgent}`);
  return lignes;
}

// progres(texte) : avancement ; rend le rapport (texte à copier). La page d'arrivée est l'accueil : l'appelant revient
// où il veut.
export async function mesurerVitesse(progres = () => {}) {
  const debut = await contexte();
  const tours = [];
  for (let t = 1; t <= 2; t++) {
    const res = [];
    for (const [i, [hash, sel, nom]] of PAGES.entries()) {
      progres(`passage ${t} sur 2 · ${nom} (${i + 1}/${PAGES.length})`);
      const ms = await chronometrer(hash, sel);
      res.push([nom, ms]);
      await attendre(150);
    }
    tours.push(res);
  }
  const date = new Date().toLocaleString('fr-CA');
  const ligne = (res, t) => {
    const total = res.reduce((s, [, ms]) => s + (ms ?? DELAI), 0);
    return `Passage ${t} : total ${(total / 1000).toFixed(1)} s — ${res.map(([n, ms]) => `${n} ${ms == null ? '> 15 s' : `${ms} ms`}`).join(' · ')}`;
  };
  return [`Mesure de vitesse Alfamous — ${date}`, ...debut, ...tours.map((res, i) => ligne(res, i + 1))].join('\n');
}
