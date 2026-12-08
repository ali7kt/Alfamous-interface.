// Accès à Firebase (Auth, Firestore, Cloud Functions), chargé seulement quand on en a besoin.
//
// - En local (localhost) : émulateurs, projet fictif demo-alfamous1 (rien ne part vers le nuage).
//   Lancer LANCER_EMULATEURS.bat avant d'essayer les comptes et les commentaires.
// - En ligne : configuration fournie par Firebase Hosting (/__/firebase/init.json), donc
//   automatiquement alfamous-essai ou alfamous-atelier selon le site déployé.
// Le SDK est servi par l'application elle-même (vendor/firebase/, copié depuis node_modules).

export const LOCAL = ['localhost', '127.0.0.1'].includes(location.hostname);
const SDK = '../vendor/firebase';
const REGION = 'northamerica-northeast1'; // Cloud Functions (functions/index.js)
let pret = null;

// Réglage de connexion (diagnostic du chantier D, 8 déc. 2026 : dans l'application installée sur iPhone, Firestore ne
// répondait plus). Gardé sur l'appareil, choisi dans À propos › Mesurer la vitesse ; par défaut, le fonctionnement
// habituel. cache : copie locale de Firestore partagée entre onglets (onglets), réservée à un onglet (un) ou aucune
// (aucune) ; canal : connexion continue (continu) ou par interrogations successives (interrogation, « long polling ») ;
// session : session de connexion gardée dans IndexedDB (indexeddb) ou dans le stockage local (local).
export const CLE_REGLAGE = 'alfamous-reglage-connexion';
// Application installée (une seule fenêtre) : copie réservée à un onglet, dont l'instance qui démarre prend la
// propriété. Mesures de l'auteur sur iPhone (8 déc. 2026, 16 h 27) : après désinstallation et réinstallation, tout
// répond ; avant, la copie « partagée entre onglets » restait bloquée (une instance mise en veille par iOS gardait le
// rôle principal et la nouvelle attendait derrière elle), même après une relance du canal.
const INSTALLEE = typeof matchMedia === 'function' && (matchMedia('(display-mode: standalone)').matches || navigator.standalone === true);
export const REGLAGE_DEFAUT = { cache: INSTALLEE ? 'un' : 'onglets', canal: 'continu', session: 'indexeddb' };
export function reglageConnexion() {
  try { return { ...REGLAGE_DEFAUT, ...JSON.parse(localStorage.getItem(CLE_REGLAGE) || '{}') }; } catch { return { ...REGLAGE_DEFAUT }; }
}

export function firebase() {
  if (!pret) pret = initialiser().catch((e) => { pret = null; throw e; });
  return pret;
}

async function initialiser() {
  const [{ initializeApp }, A, F, Fn] = await Promise.all([
    import(`${SDK}/firebase-app.js`), import(`${SDK}/firebase-auth.js`), import(`${SDK}/firebase-firestore.js`),
    import(`${SDK}/firebase-functions.js`),
  ]);
  const config = LOCAL
    ? { projectId: 'demo-alfamous1', apiKey: 'cle-demo', authDomain: 'localhost', storageBucket: 'demo-alfamous1.appspot.com' }
    : await configurationEnLigne();
  const app = initializeApp(config);
  const r = reglageConnexion();
  const auth = r.session === 'local'
    ? A.initializeAuth(app, { persistence: [A.browserLocalPersistence], popupRedirectResolver: A.browserPopupRedirectResolver })
    : A.getAuth(app);
  // Copie locale de Firestore (robustesse, 7 déc. 2026) : ce qui a été lu (articles, témoignages, notes…) reste
  // lisible sans réseau (lireDocs, lireDoc ci-dessous) ; plusieurs onglets ouverts partagent la copie. Navigateur
  // qui la refuse (navigation privée…) : Firestore sans copie, comme avant.
  const options = {
    localCache: r.cache === 'aucune' ? F.memoryLocalCache()
      : F.persistentLocalCache({ tabManager: r.cache === 'un' ? F.persistentSingleTabManager({ forceOwnership: true }) : F.persistentMultipleTabManager() }),
  };
  if (r.canal === 'interrogation') options.experimentalForceLongPolling = true;
  let db;
  try { db = F.initializeFirestore(app, options); } catch { db = F.getFirestore(app); }
  const fonctions = Fn.getFunctions(app, REGION);
  if (LOCAL) {
    // Émulateurs joints par l'adresse de la page : scripts/servir.mjs relaie vers 9099 (Auth) et 8085 (Firestore).
    A.connectAuthEmulator(auth, location.origin, { disableWarnings: true });
    F.connectFirestoreEmulator(db, location.hostname, Number(location.port) || 80);
    Fn.connectFunctionsEmulator(fonctions, location.hostname, Number(location.port) || 80); // relais vers 5001
  }
  return { auth, db, A, F, fonctions, Fn, projectId: config.projectId, config };
}

// Configuration Web de Firebase (pas un secret) : servie par Hosting ; gardée sur l'appareil pour démarrer sans réseau.
const CLE_CONFIG = 'alfamous-firebase-config';
async function configurationEnLigne() {
  try {
    const r = await fetch('/__/firebase/init.json');
    if (!r.ok) throw new Error('configuration Firebase introuvable');
    const c = await r.json();
    try { localStorage.setItem(CLE_CONFIG, JSON.stringify(c)); } catch { /* stockage indisponible : en ligne seulement */ }
    return c;
  } catch (e) {
    let c = null;
    try { c = JSON.parse(localStorage.getItem(CLE_CONFIG) || 'null'); } catch { /* copie illisible */ }
    if (c) return c;
    throw e;
  }
}

// ---------- Lire en ligne, sinon la copie de l'appareil (robustesse, 7 déc. 2026) ----------
// Réseau absent ou injoignable (hors connexion, délai dépassé) : la copie locale ; le résultat porte horsLigne = true
// (la page le dit). Rien de gardé pour cette lecture : erreur « hors-ligne » au message clair (messageErreur).
const enPanne = (e) => ['unavailable', 'deadline-exceeded', 'hors-ligne'].includes(e?.code) || navigator.onLine === false;
const HORS_LIGNE = "Pas de connexion, et cette page n'est pas encore gardée sur cet appareil. Ouvrez-la une fois en ligne, ou utilisez « Garder les articles et témoignages » (À propos).";
// videPermis : une copie vide est une vraie réponse (ex. réponses d'un fil gardé, qui n'en a pas encore).
export async function lireDocs(requete, ms = 8000, { videPermis = false } = {}) {
  const { F } = await firebase();
  if (navigator.onLine !== false) {
    try { return Object.assign(await avecRelance(() => F.getDocsFromServer(requete), ms), { horsLigne: false }); } catch (e) { if (!enPanne(e)) throw e; }
  }
  const snap = await F.getDocsFromCache(requete).catch(() => null);
  if (!snap || (snap.empty && !videPermis)) throw Object.assign(new Error(HORS_LIGNE), { code: 'hors-ligne' });
  return Object.assign(snap, { horsLigne: true });
}
export async function lireDoc(ref, ms = 8000) {
  const { F } = await firebase();
  if (navigator.onLine !== false) {
    try { return Object.assign(await avecRelance(() => F.getDocFromServer(ref), ms), { horsLigne: false }); } catch (e) { if (!enPanne(e)) throw e; }
  }
  const d = await F.getDocFromCache(ref).catch(() => null);
  if (!d) throw Object.assign(new Error(HORS_LIGNE), { code: 'hors-ligne' });
  return Object.assign(d, { horsLigne: true });
}

// Storage (images et fichiers des articles), chargé à part : seuls les rédacteurs en ont besoin.
let pretStockage = null;
export function stockage() {
  if (!pretStockage) {
    pretStockage = Promise.all([firebase(), import(`${SDK}/firebase-storage.js`)]).then(([{ auth }, S]) => {
      const st = S.getStorage(auth.app);
      if (LOCAL) S.connectStorageEmulator(st, location.hostname, Number(location.port) || 80); // relais vers 9199
      return { st, S };
    }).catch((e) => { pretStockage = null; throw e; });
  }
  return pretStockage;
}

// Promesse limitée dans le temps (émulateurs éteints : Firestore réessaie longtemps sans répondre). Pas de relance du
// canal ici : avecDelai sert aussi aux écritures, et relancer pendant qu'elles attendent les ferait refuser (e2e
// file-attente) ; la relance est réservée aux lectures (avecRelance, retour dans l'application, diagnostic).
export function avecDelai(promesse, ms = 8000) {
  return Promise.race([promesse, new Promise((_, rej) => setTimeout(() => rej(Object.assign(new Error('délai dépassé'), { code: 'unavailable' })), ms))]);
}

// ---------- Canal de Firestore coincé (chantier D, 8 déc. 2026) ----------
// Mesures de l'auteur dans l'application installée sur iPhone : la lecture directe de Firestore (REST) répond en
// 50 ms, mais le SDK reste sans réponse, par moments, jusqu'au prochain démarrage à neuf. iOS met l'application en
// veille quand on la quitte : la connexion continue de Firestore meurt sans prévenir et le SDK l'attend. Remède :
// couper puis rétablir le réseau du SDK (disableNetwork / enableNetwork), qui rouvre le canal ; les lectures en attente
// échouent aussitôt (puis copie locale ou nouvel essai) et les écoutes reprennent d'elles-mêmes.
let relance = null;
export function relancerReseau() {
  if (!pret || relance) return relance || Promise.resolve();
  relance = pret.then(async ({ db, F }) => {
    const borne = (p) => Promise.race([p, new Promise((r) => setTimeout(r, 4000))]);
    await borne(F.disableNetwork(db));
    await borne(F.enableNetwork(db));
  }).catch(() => {}).finally(() => { setTimeout(() => { relance = null; }, 2000); });
  return relance;
}
// Lecture serveur (lectures seulement, jamais d'écriture) : un premier essai court ; s'il dépasse le délai alors que l'appareil est en ligne, relance du canal
// puis second essai.
export async function avecRelance(lire, ms = 8000) {
  try { return await avecDelai(lire(), Math.min(ms, 6000)); } catch (e) {
    if (e?.code !== 'unavailable' || navigator.onLine === false) throw e;
    await relancerReseau();
    return avecDelai(lire(), ms);
  }
}
// Retour dans l'application après une mise en veille (iPhone : application quittée puis rouverte) : canal relancé
// d'office, avant même la première lecture.
let cacheLe = 0;
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') { cacheLe = Date.now(); return; }
  if (cacheLe && Date.now() - cacheLe > 20e3 && navigator.onLine !== false) relancerReseau();
});

// Diagnostic (À propos › Mesurer la vitesse) : une lecture publique faite par une instance de Firebase à part, sans
// copie locale (et, au choix, par interrogations successives), à côté de l'instance normale. Départage sur l'appareil
// même, sans recharger : si la variante répond quand l'instance normale reste muette, c'est la copie locale (IndexedDB)
// qui bloque. L'instance est supprimée après la lecture.
let nVariante = 0;
export async function essaiVariante({ interrogation = false } = {}, ms = 8000) {
  const { config, F } = await firebase();
  const { initializeApp, deleteApp } = await import(`${SDK}/firebase-app.js`);
  const app = initializeApp(config, `diagnostic-${++nVariante}`);
  const t0 = performance.now();
  try {
    const db = F.initializeFirestore(app, { localCache: F.memoryLocalCache(), ...(interrogation ? { experimentalForceLongPolling: true } : {}) });
    if (LOCAL) F.connectFirestoreEmulator(db, location.hostname, Number(location.port) || 80);
    await avecDelai(F.getDocsFromServer(F.query(F.collection(db, 'interpretes'), F.limit(1))), ms);
    return `${Math.round(performance.now() - t0)} ms`;
  } catch (e) {
    return e?.code === 'unavailable' && performance.now() - t0 >= ms - 50 ? `> ${ms / 1000} s` : (e?.code || e?.message || 'erreur');
  } finally { deleteApp(app).catch(() => {}); }
}
