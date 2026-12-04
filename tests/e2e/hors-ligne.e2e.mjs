// Essai de bout en bout : application installable et lisible sans réseau (chantier 3.2).
// Service worker actif, application gardée ; « Garder le Coran sur cet appareil » ; puis réseau coupé : la page se
// recharge, une sourate, la recherche par racine et iqraʾ s'affichent, bandeau « Hors ligne ».
export const titre = 'Application installable, Coran lisible sans réseau';
export const options = { dist: true }; // service worker : seulement dans dist/ (en développement, il ne garde rien)

export default async function (n) {
  const { cmd, evaluer, attendre, capture, pause, verifier, aller, clic } = n;

  await aller('#/apropos');
  await attendre("navigator.serviceWorker && navigator.serviceWorker.controller", 20000);
  verifier('service worker aux commandes', true);
  verifier('manifeste : nom et icônes', await evaluer("const r = await fetch('manifest.webmanifest'); const m = await r.json(); return m.short_name === 'Alfamous' && m.icons.length === 3;"));
  const app = await evaluer("const k = await caches.keys(); const c = await caches.open(k.find((x) => x.startsWith('alfamous-app-'))); return (await c.keys()).map((r) => new URL(r.url).pathname).join(' ');");
  verifier('application gardée (index, app.js, styles, SDK)', ['/index.html', '/js/app.js', '/css/app.css', '/vendor/firebase/firebase-app.js'].every((f) => app.includes(f)), `${app.split(' ').length} fichiers`);

  await attendre("document.querySelector('#hors-ligne [data-garder]')", 15000);
  verifier('À propos : rubrique « Installer et lire sans réseau »', await evaluer("return [...document.querySelectorAll('.apropos h2')].some((h) => h.textContent.includes('Installer et lire sans réseau'));"));
  await capture('a1-apropos');
  await clic('#hors-ligne [data-garder]');
  await attendre("/gardé sur cet appareil/.test(document.querySelector('#hors-ligne').textContent)", 90000);
  const nb = await evaluer("const k = await caches.keys(); let n = 0; for (const x of k) for (const r of await (await caches.open(x)).keys()) if (/\\/donnees\\/(texte|mots)\\/\\d{3}\\.json/.test(r.url)) n++; return n;");
  verifier('Coran gardé : 228 fichiers (texte et mot à mot des 114 sourates)', nb >= 228, nb);
  await capture('a2-garde');

  // Réseau coupé (page et service worker).
  await cmd('Network.enable');
  await cmd('Network.emulateNetworkConditions', { offline: true, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
  await cmd('Page.reload', { ignoreCache: false });
  await pause(1500);
  await aller('#/q/18');
  await attendre("document.querySelector('.verset-entete')?.textContent.includes('18:1')", 20000);
  verifier('hors ligne : sourate 18 affichée', true, await evaluer("return document.querySelectorAll('.verset-entete').length;"));
  await attendre("document.querySelector('.bandeau-app.hors-ligne')", 5000);
  verifier('bandeau « Hors ligne »', await evaluer("return document.querySelector('.bandeau-app.hors-ligne').textContent.includes('Hors ligne');"));
  await capture('a3-hors-ligne');
  await aller('#/q/r:كتب');
  await attendre("document.querySelectorAll('.verset-entete').length > 3", 30000);
  verifier('hors ligne : recherche par racine كتب', true, await evaluer("return document.querySelectorAll('.verset-entete').length;"));
  await aller('#/apprendre/4?v=112:1');
  await attendre("document.querySelector('.app-mot')", 15000);
  verifier('hors ligne : iqraʾ, mot à mot de 112:1', (await evaluer("return document.querySelectorAll('.app-mot').length;")) === 4);
  await capture('a4-iqra');
  await cmd('Network.emulateNetworkConditions', { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
  // Hors ligne, le SDK Firestore signale (console.error) qu'il ne joint pas le serveur : attendu, pas une erreur de la page.
  const attendues = /Could not reach Cloud Firestore|Failed to get document because the client is offline|net::ERR_INTERNET_DISCONNECTED/;
  n.erreurs.splice(0, n.erreurs.length, ...n.erreurs.filter((e) => !attendues.test(e)));
}
