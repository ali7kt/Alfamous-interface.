// Essai de bout en bout : étoiles d'iqraʾ liées au compte (point 3.3). Un membre ouvre des étapes ; le navigateur est
// vidé (autre appareil) ; à la reconnexion, ses étoiles reviennent du compte.
export const titre = 'Étoiles d\'iqraʾ liées au compte';

export default async function (n) {
  const { evaluer, attendre, capture, pause, verifier, aller, connecter } = n;
  const total = () => evaluer("return document.querySelector('.app-total .app-etoiles')?.getAttribute('aria-label') ?? '';");

  await aller('#/apprendre');
  await attendre("document.querySelector('.app-accueil')", 15000);
  verifier('visiteur : étoiles gardées dans ce navigateur', /gardées dans ce navigateur/.test(await evaluer("return document.querySelector('.app-accueil .legende').textContent;")));
  await connecter('membre@essai.local');
  await aller('#/apprendre/1');
  await attendre("document.querySelector('.app-etapes')", 15000);
  await aller('#/apprendre/2');
  await attendre("document.querySelector('.app-etapes a.actif')?.textContent.startsWith('2.')", 15000);
  await pause(2500); // envoi au compte après 1,5 s
  await aller('#/apprendre');
  await attendre("document.querySelector('.app-accueil')", 15000);
  verifier('connecté : 2 étoiles, « suivent votre compte »', (await total()).startsWith('2 étoiles') && /suivent votre compte/.test(await evaluer("return document.querySelector('.app-accueil .legende').textContent;")), await total());
  await capture('e1-deux-etoiles');

  // Autre appareil : navigateur vidé, même compte.
  await evaluer("localStorage.clear(); return 1;");
  await aller('#/apprendre');
  await attendre("document.querySelector('.app-accueil')", 15000);
  await attendre("(document.querySelector('.app-total .app-etoiles')?.getAttribute('aria-label') ?? '').startsWith('2 étoiles')", 15000);
  verifier('navigateur vidé : les 2 étoiles reviennent du compte', true, await total());
  await capture('e2-retrouvees');
}
