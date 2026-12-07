// Essai de bout en bout : Apprendre : option « à la suite ».
// Repris des essais des chantiers (dossier temporaire de Claude) ; lancé par npm run test:e2e.
export const titre = "Apprendre : option « à la suite »";

export default async function (n) {
  const { evaluer, attendre, pause, verifier, aller, clic, texte } = n;

  await aller('#/apprendre/4?v=1:1');
  // Récitation d'EveryAyah : réservée aux membres autorisés (7 déc. 2026) ; le compte admin d'essai l'est.
  await n.connecter('admin@essai.local');
  await n.attendre("document.querySelector('.compte-moi')", 15000);
  await attendre("document.querySelector('[data-app-opt=\"suite\"]')", 15000);
  await evaluer("const c = document.querySelector('[data-app-opt=\"suite\"]'); c.checked = true; c.dispatchEvent(new Event('change')); return 1;");
  await clic('[data-app="reciter"]');
  await pause(1500);
  verifier('récitateur lancé', (await texte('[data-app="reciter"]')).includes('Pause') || (await texte('[data-app="reciter"]')).includes('injoignable'), await texte('[data-app="reciter"]'));
  await attendre("location.hash === '#/apprendre/4?v=1:2'", 40000);
  await pause(1500);
  verifier('récitateur : passe seul à 1:2 et continue', (await texte('[data-app="reciter"]')).includes('Pause'), await texte('[data-app="reciter"]'));
  await clic('[data-app="reciter"]');
  await aller('#/apprendre/4?v=1:3');
  await attendre("document.querySelector('[data-app=\"lire\"]')", 15000);
  await clic('[data-app="lire"]');
  await attendre("location.hash === '#/apprendre/4?v=1:4'", 60000);
  await attendre("document.querySelector('.app-unite.dite')", 10000);
  verifier('syllabe par syllabe : passe seul à 1:4 et continue', true);
  await clic('[data-app="lire"]');
}
