// Service worker d'Alfamous1 : application installable et lisible sans réseau (chantier 3.2, 4 déc. 2026).
// « npm run construire » remplace les trois lignes VERSION_APP, VERSION_DONNEES et FICHIERS (scripts/lib/hors-ligne.mjs) :
//  - VERSION_APP : empreinte de l'application et des données ; une nouvelle version = un nouveau service worker ;
//  - VERSION_DONNEES : celle de js/donnees.js ; le Coran gardé n'est retéléchargé que si les données changent ;
//  - FICHIERS : l'application (pages, styles, modules, SDK Firebase, icônes) et les petites données, gardées dès
//    l'installation. Le texte du Coran (texte/, mots/, racines.json) est gardé à la lecture, ou en entier par
//    « Garder le Coran sur cet appareil » (À propos), et d'office dans l'application installée.
// En développement (npm run servir, src/), VERSION_APP vaut « dev » : le service worker ne garde rien.
const VERSION_APP = 'dev';
const VERSION_DONNEES = 'dev';
const FICHIERS = [];

const APP = `alfamous-app-${VERSION_APP}`;
const DONNEES = `alfamous-donnees-${VERSION_DONNEES}`;
const POLICES = 'alfamous-polices';
const AUTRES = 'alfamous-pages';
// Images des articles gardées par « Garder les articles et témoignages » (garder-communaute.js, 7 déc. 2026) : la page
// les range elle-même ; le service worker les sert quand le réseau manque.
const IMAGES = 'alfamous-images';
const GARDES = [APP, DONNEES, POLICES, AUTRES, IMAGES];

self.addEventListener('install', (e) => {
  if (VERSION_APP === 'dev') { self.skipWaiting(); return; }
  e.waitUntil(caches.open(APP).then((c) => c.addAll(FICHIERS.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

// Nouvelle version : les caches des versions précédentes sont effacés, la page passe au nouveau service worker.
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((cles) => Promise.all(cles.filter((k) => k.startsWith('alfamous-') && !GARDES.includes(k)).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// Réponse du cache « nom » (adresse exacte, ?d=… compris), sinon du réseau, gardée au passage dans ce cache.
// Recherche dans ce seul cache (lenteur sur iPhone, 8 déc. 2026) : caches.match() sans cacheName parcourt tous les
// caches (application, Coran, pages, images des articles), ce qui coûte cher avec WebKit dans l'application installée.
async function cacheDAbord(requete, nom) {
  const trouve = await caches.match(requete, { cacheName: nom });
  if (trouve) return trouve;
  const r = await fetch(requete);
  if (r.ok || r.type === 'opaque') (await caches.open(nom)).put(requete, r.clone());
  return r;
}

// Réponse du réseau (gardée au passage), sinon du cache.
async function reseauDAbord(requete, nom) {
  const c = await caches.open(nom);
  try {
    const r = await fetch(requete);
    if (r.ok) c.put(requete, r.clone());
    return r;
  } catch (err) {
    const trouve = await c.match(requete);
    if (trouve) return trouve;
    throw err;
  }
}

self.addEventListener('fetch', (e) => {
  if (VERSION_APP === 'dev' || e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  // Polices Google (Amiri, Source Sans 3, Noto Sans Tifinagh) : gardées à la première visite.
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    e.respondWith(cacheDAbord(e.request, POLICES));
    return;
  }
  // Image d'un autre site : réseau, sinon la copie gardée (rien n'est ajouté ici : une image vue en passant serait une
  // réponse « opaque », qui coûte environ 7 Mo d'espace dans Chrome).
  if (url.origin !== self.location.origin && e.request.destination === 'image') {
    e.respondWith(fetch(e.request).catch(async (err) => (await caches.match(e.request.url, { cacheName: IMAGES })) || Promise.reject(err)));
    return;
  }
  // Autres sites (Firebase, récitation, voix des membres) et pages réservées de Firebase (/__/) : réseau seul.
  if (url.origin !== self.location.origin || url.pathname.startsWith('/__/')) return;
  // L'application elle-même (adresse « # » : la page est toujours /) : version gardée, cohérente avec ses modules.
  if (e.request.mode === 'navigate' && (url.pathname === '/' || url.pathname === '/index.html')) {
    e.respondWith(caches.match('./index.html', { cacheName: APP }).then((r) => r || fetch(e.request)));
    return;
  }
  // Données : l'adresse porte la version (?d=…), donc une réponse gardée est toujours la bonne.
  if (url.pathname.startsWith('/donnees/')) { e.respondWith(cacheDAbord(e.request, DONNEES)); return; }
  const chemin = `.${url.pathname}`;
  if (FICHIERS.includes(chemin)) { e.respondWith(caches.match(chemin, { cacheName: APP }).then((r) => r || fetch(e.request))); return; }
  // Pages des articles, sitemap… : réseau, sinon la dernière copie lue.
  e.respondWith(reseauDAbord(e.request, AUTRES));
});

// ---------- Notifications de l'appareil (Web Push, 8 déc. 2026 ; functions/notifs.js) ----------
// Charge : { titre, corps, lien (« #/… »), tag, nb (non lues : pastille de l'icône) }.
self.addEventListener('push', (e) => {
  let d = {};
  try { d = e.data?.json() || {}; } catch { d = { corps: e.data?.text() || '' }; }
  e.waitUntil(Promise.all([
    self.registration.showNotification(d.titre || 'Alfamous', { body: d.corps || '', tag: d.tag, icon: 'img/icone-192.png', badge: 'img/icone-192.png', data: { lien: d.lien || '#/notifications' } }),
    Number.isInteger(d.nb) && self.navigator.setAppBadge ? self.navigator.setAppBadge(d.nb).catch(() => {}) : null,
  ]));
});

// Toucher la notification : Alfamous s'ouvre (ou revient au premier plan) à l'endroit exact.
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const lien = e.notification.data?.lien || '#/notifications';
  const url = new URL(`./${lien}`, self.registration.scope).href;
  e.waitUntil((async () => {
    const fenetres = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const f = fenetres[0];
    if (f) { await f.focus(); return f.navigate(url).catch(() => f.postMessage({ aller: lien })); }
    return self.clients.openWindow(url);
  })());
});
