// Application installable et lisible sans réseau (chantier 3.2, 4 déc. 2026) : côté page.
//  - enregistre le service worker (sw.js) ; une nouvelle version installée → bandeau « Recharger » ;
//  - garde l'invitation à installer du navigateur (Chrome, Edge, Android) pour le bouton « Installer » d'À propos ;
//  - « Garder le Coran sur cet appareil » : texte, mot à mot et racines des 114 sourates passent par le service worker,
//    qui les garde ; fait d'office, en arrière-plan, dans l'application installée ;
//  - bandeau « Hors ligne » quand le réseau manque.
import * as D from './donnees.js';

const NB_FICHIERS_CORAN = 114 * 2 + 1; // texte/ et mots/ de chaque sourate, racines.json
let invitation = null; // événement beforeinstallprompt gardé
const abonnes = new Set(); // fonctions rappelées quand l'état change (zone d'À propos)
const avertir = () => abonnes.forEach((f) => f());

export const estInstallee = () => window.matchMedia?.('(display-mode: standalone)').matches || navigator.standalone === true;
export const peutInstaller = () => !!invitation;
export const surChangementHorsLigne = (f) => { abonnes.add(f); return () => abonnes.delete(f); };

export async function installer() {
  if (!invitation) return false;
  const e = invitation;
  invitation = null;
  await e.prompt();
  const { outcome } = await e.userChoice;
  avertir();
  return outcome === 'accepted';
}

// Nombre de fichiers du Coran gardés pour la version actuelle des données (0 sans service worker).
export async function fichiersCoranGardes() {
  if (!('caches' in window)) return 0;
  let n = 0;
  const motif = new RegExp(`/donnees/(texte/\\d{3}|mots/\\d{3}|racines)\\.json\\?d=${D.VERSION_DONNEES}$`);
  for (const nom of await caches.keys()) {
    if (!nom.startsWith('alfamous-')) continue;
    for (const r of await (await caches.open(nom)).keys()) if (motif.test(r.url)) n++;
  }
  return n;
}

export async function coranGarde() { return (await fichiersCoranGardes()) >= NB_FICHIERS_CORAN; }

// Télécharge tout le Coran ; progres(fait, total). Le service worker garde chaque réponse. « Garder » (bouton) : 8
// fichiers à la fois. D'office (application installée) : 2 à la fois, sans repasser par les fichiers déjà gardés, pour
// ne pas ralentir les pages (lenteur sur iPhone, 8 déc. 2026).
// Requêtes directes (pas la mémoire de session de donnees.js : un fichier lu avant que le service worker prenne la
// main n'est pas gardé).
const num = (s) => String(s).padStart(3, '0');
const lire = async (chemin) => { const r = await fetch(D.adresseDonnees(chemin)); if (!r.ok) throw new Error(`${chemin} : ${r.status}`); await r.arrayBuffer(); };
async function serviceWorkerAuxCommandes() {
  if (!('serviceWorker' in navigator)) throw new Error('Ce navigateur ne peut pas garder le Coran.');
  await navigator.serviceWorker.ready;
  if (!navigator.serviceWorker.controller) await new Promise((ok) => navigator.serviceWorker.addEventListener('controllerchange', ok, { once: true }));
}
let enCours = null;
const cleUrl = (u) => { const x = new URL(u, location.href); return x.pathname + x.search; };
// Fichiers du Coran déjà gardés pour la version actuelle des données (lecture directe du cache, sans requête).
async function dejaGardes() {
  const gardes = new Set();
  if (!('caches' in window)) return gardes;
  for (const nom of await caches.keys()) {
    if (!nom.startsWith('alfamous-donnees-')) continue;
    for (const r of await (await caches.open(nom)).keys()) gardes.add(cleUrl(r.url));
  }
  return gardes;
}
const cheminsCoran = () => ['racines.json', ...Array.from({ length: 114 }, (_, i) => [`texte/${num(i + 1)}.json`, `mots/${num(i + 1)}.json`]).flat()];
export function garderLeCoran(progres = () => {}, { enDouceur = false } = {}) {
  if (enCours) return enCours;
  let fait = 0;
  enCours = (async () => {
    await serviceWorkerAuxCommandes();
    let chemins = cheminsCoran();
    const total = chemins.length;
    if (enDouceur) {
      const gardes = await dejaGardes();
      chemins = chemins.filter((c) => !gardes.has(cleUrl(D.adresseDonnees(c))));
      fait = total - chemins.length;
    }
    const taches = chemins.map((c) => () => lire(c));
    const ouvrier = async () => {
      while (file.length) {
        await file.shift()();
        fait++;
        progres(fait, total);
      }
    };
    const file = [...taches];
    await Promise.all(Array.from({ length: enDouceur ? 2 : 8 }, ouvrier));
    try { localStorage.setItem('alfamous-coran-garde', D.VERSION_DONNEES); } catch { /* stockage indisponible */ }
  })().finally(() => { enCours = null; avertir(); });
  return enCours;
}

function bandeau(classe, html) {
  let b = document.querySelector(`.bandeau-app.${classe}`);
  if (!html) { b?.remove(); return null; }
  if (!b) {
    b = document.createElement('div');
    b.className = `bandeau-app ${classe}`;
    b.setAttribute('role', 'status');
    document.body.append(b);
  }
  b.innerHTML = html;
  return b;
}

// Bandeau court (il ne doit pas cacher le texte sur un téléphone) ; le détail est dans À propos ; × le ferme.
function majHorsLigne() {
  const b = bandeau('hors-ligne', navigator.onLine ? '' : '<span><span aria-hidden="true">📴</span> Hors ligne : Coran, recherche, iqraʾ et les pages déjà gardées restent lisibles.</span> <button type="button" class="fermer" aria-label="Fermer">×</button>');
  b?.querySelector('.fermer').addEventListener('click', () => b.remove());
}

export function initHorsLigne() {
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); invitation = e; avertir(); });
  window.addEventListener('appinstalled', () => { invitation = null; avertir(); });
  window.addEventListener('online', majHorsLigne);
  window.addEventListener('offline', majHorsLigne);
  majHorsLigne();
  if (!('serviceWorker' in navigator)) return;
  const dejaControlee = !!navigator.serviceWorker.controller;
  // Notification touchée alors qu'Alfamous était ouvert (sw.js, notificationclick) : aller à l'endroit indiqué.
  navigator.serviceWorker.addEventListener('message', (e) => { if (typeof e.data?.aller === 'string' && e.data.aller.startsWith('#/')) location.hash = e.data.aller; });
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    // Première installation : rien à dire. Nouvelle version : proposer de recharger (sans couper une saisie en cours).
    if (!dejaControlee) return;
    const b = bandeau('mise-a-jour', 'Nouvelle version d\'Alfamous. <button type="button" class="btn">Recharger</button> <button type="button" class="fermer" aria-label="Fermer">×</button>');
    b.querySelector('.btn').addEventListener('click', () => location.reload());
    b.querySelector('.fermer').addEventListener('click', () => b.remove());
  });
  navigator.serviceWorker.register('./sw.js').then(async (reg) => {
    // L'application installée reste souvent ouverte des jours : nouvelle version cherchée toutes les 30 minutes et
    // à chaque retour dans la fenêtre (au plus toutes les 5 minutes) ; une version trouvée → bandeau « Recharger ».
    let derniere = Date.now();
    const verifier = () => { if (!navigator.onLine || Date.now() - derniere < 5 * 60e3) return; derniere = Date.now(); reg.update().catch(() => {}); };
    setInterval(() => { derniere = 0; verifier(); }, 30 * 60e3);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') verifier(); });
    await navigator.serviceWorker.ready;
    // Application installée : le Coran entier est gardé d'office (une fois par version des données).
    let garde = null;
    try { garde = localStorage.getItem('alfamous-coran-garde'); } catch { /* rien */ }
    // En douceur, et seulement quand l'application est au repos (20 s après l'ouverture, puis au premier moment libre) :
    // le téléchargement ne doit pas disputer le réseau et le service worker aux pages que l'on ouvre.
    if (estInstallee() && garde !== D.VERSION_DONNEES) {
      const lancer = () => { if (navigator.onLine) garderLeCoran(() => {}, { enDouceur: true }).catch(() => {}); };
      setTimeout(() => (window.requestIdleCallback ? requestIdleCallback(lancer, { timeout: 10e3 }) : lancer()), 20e3);
    }
  }).catch(() => { /* navigateur sans service worker utilisable : l'application marche en ligne */ });
}

// Téléchargement du Coran en cours (mesure de la vitesse, À propos).
export const telechargementEnCours = () => !!enCours;
