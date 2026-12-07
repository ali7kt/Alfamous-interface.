// Essai de bout en bout : Coran : mot à mot et récitation mot par mot.
// Repris des essais des chantiers (dossier temporaire de Claude) ; lancé par npm run test:e2e.
export const titre = "Coran : mot à mot et récitation mot par mot";

export default async function (n) {
  const { evaluer, attendre, capture, pause, verifier, aller, clic, texte, visible } = n;
  const fiche = (id) => evaluer(`const m = await import('./js/firebase.js'); const { db, F } = await m.firebase(); return (await F.getDoc(F.doc(db, 'audios/${id}'))).data();`);

  const motDit = () => evaluer("return [...document.querySelectorAll('.app-mot')].findIndex((m) => m.classList.contains('dit'));");
  await aller('#/q/1');
  // Récitation d'EveryAyah : réservée aux membres autorisés (7 déc. 2026) ; le compte admin d'essai l'est.
  await n.connecter('admin@essai.local');
  await n.attendre("document.querySelector('.compte-moi')", 15000);
  await attendre("document.querySelector('.verset[data-cle=\"1:1\"] .bouton-mam')", 15000);
  verifier('verset : bouton 🎓 mot à mot', (await evaluer("return document.querySelector('.verset[data-cle=\"1:1\"] .bouton-mam').getAttribute('href');")) === '#/apprendre/4?v=1:1&lire=mots');
  await capture('m1-carte');
  await clic('.verset[data-cle="1:1"] .bouton-mam');
  await attendre("document.querySelector('.app-mot.dit')", 15000);
  verifier('lecture lancée seule, adresse sans « lire »', (await evaluer('return location.hash;')) === '#/apprendre/4?v=1:1', await evaluer('return location.hash;'));
  verifier('bouton « ⏸ Pause »', (await texte('[data-app="mots"]')).includes('Pause'));
  const i0 = await motDit();
  await attendre(`[...document.querySelectorAll('.app-mot')].findIndex((m) => m.classList.contains('dit')) > ${i0}`, 15000);
  verifier('les mots se suivent', true, `mot ${i0 + 1} → mot ${(await motDit()) + 1}`);
  await capture('m2-lecture');
  // Pause : le mot en cours devient le départ ; Reprendre repart de lui
  const enCours = await motDit();
  await clic('[data-app="mots"]');
  await pause(300);
  const idxDepart = await evaluer("return [...document.querySelectorAll('.app-mot')].findIndex((m) => m.classList.contains('depart'));");
  verifier('pause : « ▶ Reprendre », mot en cours marqué, ⏮ visible', (await texte('[data-app="mots"]')).includes('Reprendre') && idxDepart === enCours && !(await evaluer("return document.querySelector('[data-app=\"debut\"]').hidden;")), `mot ${enCours + 1}`);
  await clic('[data-app="mots"]');
  await attendre("document.querySelector('.app-mot.dit')", 8000);
  verifier('reprise au même mot', (await motDit()) === enCours, `mot ${(await motDit()) + 1}`);
  // Pendant la lecture, toucher le dernier mot : la lecture y saute
  await clic('.app-mot:last-child .app-lecture');
  await pause(400);
  verifier('mot touché pendant la lecture : saut', (await motDit()) === (await evaluer("return document.querySelectorAll('.app-mot').length - 1;")), `mot ${(await motDit()) + 1}`);
  await clic('[data-app="mots"]');
  // ⏮ Du début ; à l'arrêt, toucher le 3e mot le choisit comme départ
  await clic('[data-app="debut"]');
  verifier('⏮ Du début : « ▶ Lire », plus de départ', (await texte('[data-app="mots"]')).includes('▶ Lire') && (await evaluer("return document.querySelector('[data-app=\"debut\"]').hidden && !document.querySelector('.app-mot.depart');")));
  await clic('.app-mot:nth-child(3) .app-lecture');
  await pause(200);
  verifier('à l\'arrêt : mot touché = départ', (await evaluer("return [...document.querySelectorAll('.app-mot')].findIndex((m) => m.classList.contains('depart'));")) === 2);
  await capture('m4-depart');
  await clic('[data-app="mots"]');
  await attendre("document.querySelector('.app-mot.dit')", 8000);
  verifier('▶ part du mot choisi', (await motDit()) === 2, `mot ${(await motDit()) + 1}`);
  await clic('[data-app="mots"]');
  await clic('[data-app="debut"]');
  // Récitateur : pause et reprise
  await clic('[data-app="reciter"]');
  await pause(1500);
  await clic('[data-app="reciter"]');
  verifier('récitateur : pause', (await texte('[data-app="reciter"]')).includes('Reprendre'), await texte('[data-app="reciter"]'));
  await clic('[data-app="reciter"]');
  verifier('récitateur : reprise', (await texte('[data-app="reciter"]')).includes('Pause'), await texte('[data-app="reciter"]'));
  await clic('[data-app="reciter"]');
  verifier('lecture « Normale » par défaut, réglages mot à mot cachés', await evaluer("return document.querySelector('[data-app-lecture=\"normale\"]').classList.contains('actif') && document.querySelector('.app-reglages-mots').hidden;"));
  // Mot à mot avec une pause réglée à 0
  await clic('[data-app-lecture="mots"]');
  verifier('« Mot à mot » : réglages visibles', await evaluer("return !document.querySelector('.app-reglages-mots').hidden;"));
  await evaluer("const r = document.querySelector('[data-app-opt=\"pause\"]'); r.value = 0; r.dispatchEvent(new Event('input')); return 1;");
  verifier('pause réglée à 0 s', (await texte('[data-app-pause]')) === '0,0 s', await texte('[data-app-pause]'));
  await clic('[data-app="mots"]');
  await attendre("document.querySelector('.app-mot.dit')", 8000);
  const j0 = await motDit();
  await attendre(`[...document.querySelectorAll('.app-mot')].findIndex((m) => m.classList.contains('dit')) > ${j0}`, 15000);
  verifier('mot à mot : les mots se suivent', true);
  await clic('[data-app="mots"]');
  await aller('#/apprendre/4?v=1:1');
  await attendre("document.querySelector('[data-app-opt=\"pause\"]')", 10000);
  verifier('réglages gardés (mot à mot, 0 s)', await evaluer("return document.querySelector('[data-app-lecture=\"mots\"]').classList.contains('actif') && document.querySelector('[data-app-opt=\"pause\"]').value === '0';"));
  await capture('m3-reglages');
  await clic('[data-app-lecture="normale"]');
  // Options : continuer au verset suivant (et gardée)
  await evaluer("const c = document.querySelector('[data-app-opt=\"suite\"]'); c.checked = true; c.dispatchEvent(new Event('change')); return 1;");
  await aller('#/apprendre/4?v=1:6&lire=mots');
  await attendre("location.hash === '#/apprendre/4?v=1:7'", 40000);
  await attendre("document.querySelector('.app-mot.dit')", 15000);
  verifier('suite : 1:6 lu puis 1:7 lu seul', true);
  verifier('option « continuer » gardée', await evaluer("return document.querySelector('[data-app-opt=\"suite\"]').checked;"));
  await clic('[data-app="mots"]');
  // Lecture d'un mot touchée : pas d'erreur
  await clic('.app-mot .app-lecture');
  await pause(500);
  // Fiche du mot
  await aller('#/q/1');
  await attendre("document.querySelector('.verset[data-cle=\"1:2\"] .mot[data-ref]')", 15000);
  await clic('.verset[data-cle="1:2"] .mot[data-ref]');
  await attendre("!document.querySelector('#fiche-mot').hidden", 5000);
  verifier('fiche du mot : « 🎓 Lire ce verset mot à mot »', (await evaluer("return [...document.querySelectorAll('#fiche-mot a')].some((a) => a.getAttribute('href') === '#/apprendre/4?v=1:2&lire=mots');")));
}
