// « Mesurer la vitesse » (À propos, chantier D du 8 déc. 2026 : lenteur de l'application installée sur iPhone).
// Parcourt huit pages deux fois et chronomètre chacune, du changement d'adresse jusqu'à l'affichage de son contenu ;
// note le contexte (application installée ou navigateur, service worker, Coran gardé ou en téléchargement, espace
// utilisé). L'auteur lance la mesure dans l'application installée puis dans Chrome, et colle les deux résultats.
import { estInstallee, fichiersCoranGardes, telechargementEnCours } from './hors-ligne.js';
import { firebase, reglageConnexion, relancerReseau, essaiVariante, LOCAL } from './firebase.js';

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

// Diagnostic de la connexion (iPhone, application installée : Firestore sans réponse). Chaque étape est chronométrée
// séparément, avec un délai de 8 s : IndexedDB (copie locale et session), démarrage du SDK, session prête, une lecture
// Firestore par le SDK, puis la même lecture directe (REST, sans le SDK). Si la lecture directe répond et pas le SDK,
// le réseau n'y est pour rien : c'est la copie locale, le canal ou la session (réglage ci-dessous dans À propos).
const course = async (promesse, ms = 8000) => {
  const t0 = performance.now();
  try {
    const v = await Promise.race([promesse, attendre(ms).then(() => { throw Object.assign(new Error('délai'), { delai: true }); })]);
    return { ms: Math.round(performance.now() - t0), v };
  } catch (e) { return { ms: Math.round(performance.now() - t0), erreur: e.delai ? `> ${ms / 1000} s` : (e.code || e.message || 'erreur') }; }
};
const dire = (x) => (x.erreur ? x.erreur : `${x.ms} ms`);
async function diagnostic() {
  const r = reglageConnexion();
  const lignes = [`Réglage de connexion : copie ${r.cache} · canal ${r.canal} · session ${r.session}`];
  const idb = await course(new Promise((ok, ko) => {
    const q = indexedDB.open('alfamous-essai-idb', 1);
    q.onsuccess = () => { q.result.close(); ok(); };
    q.onerror = () => ko(q.error || new Error('IndexedDB refusé'));
    q.onblocked = () => ko(new Error('IndexedDB bloqué'));
  }), 5000);
  const demarrage = await course(firebase());
  const parts = [`IndexedDB ${dire(idb)}`, `démarrage ${dire(demarrage)}`];
  if (demarrage.v) {
    const { auth, db, F, projectId } = demarrage.v;
    parts.push(`session ${dire(await course(auth.authStateReady()))}`);
    const lire = () => F.getDocsFromServer(F.query(F.collection(db, 'interpretes'), F.limit(1)));
    const sdk = await course(lire());
    parts.push(`lecture SDK ${dire(sdk)}`);
    // Canal coincé : relancé, puis la même lecture (c'est ce que fait désormais l'application d'elle-même).
    if (sdk.erreur) { await relancerReseau(); parts.push(`après relance ${dire(await course(lire()))}`); }
    // Instances à part, sans copie locale : départagent la copie (IndexedDB) et le canal, sans recharger.
    parts.push(`sans copie ${await essaiVariante()}`);
    parts.push(`sans copie + interrogations ${await essaiVariante({ interrogation: true })}`);
    if (!LOCAL && projectId) {
      const rest = await course(fetch(`https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/interpretes?pageSize=1`, { cache: 'no-store' }));
      parts.push(`lecture directe ${rest.v ? `${rest.ms} ms (${rest.v.status})` : rest.erreur}`);
    }
  }
  lignes.push(`Connexion : ${parts.join(' · ')}`);
  return lignes;
}

// progres(texte) : avancement ; rend le rapport (texte à copier). La page d'arrivée est l'accueil : l'appelant revient
// où il veut.
export async function mesurerVitesse(progres = () => {}) {
  const debut = await contexte();
  progres('diagnostic de la connexion');
  debut.push(...await diagnostic());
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
