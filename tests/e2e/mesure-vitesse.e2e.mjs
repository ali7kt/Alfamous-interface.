// Essai de bout en bout (chantier D, 8 déc. 2026 : lenteur de l'application installée sur iPhone) :
// À propos › « Mesurer la vitesse » parcourt les pages et affiche le rapport (contexte, deux passages, Copier) ;
// téléchargement du Coran « en douceur » (d'office dans l'application installée) : il saute les fichiers déjà gardés.
export const titre = 'Mesurer la vitesse (À propos) ; Coran gardé en douceur';
export const options = { dist: true };

export default async function (n) {
  const { evaluer, attendre, capture, verifier, aller, clic } = n;
  await aller('#/apropos');
  await attendre("navigator.serviceWorker && navigator.serviceWorker.controller && document.querySelector('[data-mesurer]')", 20000);
  await clic('[data-mesurer]');
  await attendre("/Mesure en cours/.test(document.querySelector('.mesure-en-cours')?.textContent)", 10000);
  verifier('mesure : bandeau d\'avancement', /Mesure en cours/.test(await evaluer("return document.querySelector('.mesure-en-cours').textContent;")));
  await attendre("location.hash === '#/apropos' && document.querySelector('.mesure-resultat')", 120000);
  const r = await evaluer("return document.querySelector('.mesure-resultat').textContent;");
  verifier('rapport : contexte (navigateur, service worker actif, Coran)', /Mode : navigateur · service worker : actif/.test(r) && /Coran : \d+ \/ 229/.test(r), r.split('\n').slice(1, 3).join(' | '));
  verifier('rapport : deux passages, huit pages chacun, aucune au-delà de 15 s', /^Passage 1 : total/m.test(r) && /^Passage 2 : total/m.test(r) && !/> 15 s/.test(r) && r.split('\n').filter((l) => l.startsWith('Passage')).join(' ').match(/ ms/g)?.length === 16, r.split('\n').filter((l) => l.startsWith('Passage')).join(' | '));
  verifier('rapport : diagnostic de la connexion (réglage, IndexedDB, session, lecture SDK)', /^Réglage de connexion : copie onglets · canal continu · session indexeddb$/m.test(r) && /^Connexion : IndexedDB \d+ ms · démarrage \d+ ms · session \d+ ms · lecture SDK \d+ ms · sans copie \d+ ms · sans copie \+ interrogations \d+ ms$/m.test(r), r.split('\n').filter((l) => /^(Réglage|Connexion)/.test(l)).join(' | '));
  verifier('rapport : bouton Copier', await evaluer("return !!document.querySelector('[data-mesure-copier]');"));
  await capture('m1-rapport');

  // Réglage de connexion (diagnostic iPhone) : copie à un onglet (défaut de l'application installée), interrogations, session en stockage local ;
  // après rechargement, Firestore répond (Lexique) et le diagnostic l'indique ; « Par défaut » efface le réglage.
  await evaluer(`const f = document.querySelector('[data-reglage]'); f.cache.value = 'un'; f.canal.value = 'interrogation'; f.session.value = 'local';
    f.querySelector('[data-appliquer]').click(); return 1;`);
  await attendre("document.querySelector('[data-reglage] .etat') && JSON.parse(localStorage.getItem('alfamous-reglage-connexion') || '{}').canal === 'interrogation'", 20000);
  verifier("réglage : gardé sur l'appareil, marqué « modifié »", true);
  const diag = await evaluer(`const { firebase } = await import('./js/firebase.js'); const { db, F, auth } = await firebase(); await auth.authStateReady();
    const t0 = performance.now(); await F.getDocsFromServer(F.query(F.collection(db, 'interpretes'), F.limit(1))); return Math.round(performance.now() - t0);`);
  // Canal relancé (remède du canal coincé sur iPhone) : la lecture suivante répond.
  const apresRelance = await evaluer(`const { firebase, relancerReseau } = await import('./js/firebase.js'); const { db, F } = await firebase(); await relancerReseau();
    const t0 = performance.now(); await F.getDocsFromServer(F.query(F.collection(db, 'interpretes'), F.limit(1))); return Math.round(performance.now() - t0);`);
  verifier('relance du canal : la lecture suivante répond', typeof apresRelance === 'number', String(apresRelance));
  verifier('réglage appliqué : Firestore répond (copie à un onglet qui en prend la propriété, interrogations, stockage local)', typeof diag === 'number', String(diag));
  await aller('#/lexique');
  await attendre("document.querySelector('#filtre-lexique')", 20000);
  verifier("réglage appliqué : le Lexique s'affiche", true);
  await aller('#/apropos');
  await attendre("document.querySelector('[data-reglage] [data-defaut]')", 20000);
  await evaluer("document.querySelector('[data-reglage] [data-defaut]').click(); return 1;");
  await attendre("document.querySelector('[data-reglage]') && !document.querySelector('[data-reglage] .etat')", 20000);
  verifier('« Par défaut » : réglage effacé', await evaluer("return localStorage.getItem('alfamous-reglage-connexion') === null;"));

  // En douceur : après « Garder », une relance ne refait aucune requête de données.
  await evaluer("const m = await import('./js/hors-ligne.js'); await m.garderLeCoran(); return 1;");
  const avant = await evaluer("return performance.getEntriesByType('resource').filter((e) => e.name.includes('/donnees/')).length;");
  const prog = await evaluer("const m = await import('./js/hors-ligne.js'); let p = ''; await m.garderLeCoran((f, t) => { p = f + '/' + t; }, { enDouceur: true }); return p;");
  const apres = await evaluer("return performance.getEntriesByType('resource').filter((e) => e.name.includes('/donnees/')).length;");
  verifier('en douceur : fichiers déjà gardés sautés (aucune requête)', apres === avant, `${apres - avant} requête(s), progrès ${prog || 'aucun'}`);
}
