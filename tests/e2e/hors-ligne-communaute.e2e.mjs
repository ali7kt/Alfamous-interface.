// Essai de bout en bout (7 déc. 2026, robustesse) : articles et témoignages lisibles hors connexion (copie Firestore
// de l'appareil), après les avoir lus ou après « Garder les articles et témoignages » (À propos) ; message clair sinon.
export const titre = 'Hors connexion : articles et témoignages gardés, lisibles en mode avion';
export const options = { dist: true }; // service worker (modules gardés), comme en production

export default async function (n) {
  const { cmd, evaluer, attendre, capture, pause, verifier, aller } = n;
  const avion = (oui) => cmd('Network.emulateNetworkConditions', { offline: oui, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
  const naviguer = async (hash) => { await evaluer(`location.hash = ${JSON.stringify(hash)}; return 1;`); await pause(600); };
  await cmd('Network.enable');

  // En ligne : À propos › Garder les articles et témoignages.
  await aller('#/apropos');
  await attendre("navigator.serviceWorker.controller && document.querySelector('[data-garder-communaute]')", 20000);
  await evaluer("document.querySelector('[data-garder-communaute]').click(); return 1;");
  await attendre("document.querySelector('[data-communaute]').textContent.includes('gardés sur cet appareil')", 20000);
  const etat = await evaluer("return document.querySelector('[data-communaute]').textContent.split(String.fromCharCode(10)).map((x) => x.trim()).join(' ');");
  verifier('À propos : articles et témoignages gardés (nombres affichés)', /Articles \(2\) et témoignages \(\d+\) gardés/.test(etat), etat);
  await capture('h1-garde');

  // Mode avion (sans recharger : la page reste celle de l'application).
  await avion(true);
  await pause(300);
  verifier('mode avion : navigator.onLine faux', !(await evaluer('return navigator.onLine;')));
  await naviguer('#/articles');
  await attendre("document.querySelector('.art-ligne') || document.querySelector('#contenu .erreur')", 15000);
  verifier('Articles hors connexion : liste lue de l\'appareil, bandeau « copie gardée »', await evaluer("return document.querySelectorAll('.liste-fils .art-ligne').length === 2 && !!document.querySelector('.hors-ligne-copie');"),
    await evaluer("return document.querySelector('#contenu').innerText.slice(0, 300);"));
  await capture('h2-articles-avion');
  await naviguer('#/article/essai-le-mot-ahad');
  await attendre("document.querySelector('.art-page .corps-art') || document.querySelector('#contenu .erreur')", 15000);
  verifier('article hors connexion : texte lisible', await evaluer("return /Analyse/.test(document.querySelector('.art-page .corps-art')?.textContent || '') && !!document.querySelector('.hors-ligne-copie');"),
    await evaluer("return document.querySelector('#contenu').innerText.slice(0, 300);"));
  await naviguer('#/temoignages');
  await attendre("document.querySelector('.art-ligne') || document.querySelector('#contenu .erreur')", 15000);
  verifier('Témoignages hors connexion : liste lisible', await evaluer("return document.querySelectorAll('.art-ligne').length > 0 && !!document.querySelector('.hors-ligne-copie');"),
    await evaluer("return document.querySelector('#contenu').innerText.slice(0, 300);"));
  const premier = await evaluer("return document.querySelector('.art-ligne').getAttribute('href');");
  await naviguer(premier);
  await attendre("document.querySelector('.art-page h1') || document.querySelector('#contenu .erreur')", 15000);
  verifier('témoignage hors connexion : lisible', await evaluer("return !!document.querySelector('.art-page h1') && !!document.querySelector('.hors-ligne-copie');"));
  // Page jamais lue ni gardée : message clair (pas de chargement sans fin).
  await naviguer('#/article/inexistant-jamais-lu');
  await attendre("!/Chargement/.test(document.querySelector('#contenu').textContent)", 15000);
  const msg = await evaluer("return document.querySelector('#contenu').innerText;");
  verifier('page jamais gardée : message clair', /introuvable|Pas de connexion/.test(msg), msg.slice(0, 200));
  await capture('h3-jamais-gardee');

  await avion(false);
}
