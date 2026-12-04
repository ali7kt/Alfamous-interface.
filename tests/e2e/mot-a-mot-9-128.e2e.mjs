// Essai de bout en bout : 9:128 et 9:129, absents de la feuille 22 du classeur, ont leur mot à mot
// (donnees/complements-mots.json, arabe de Tanzil). Avant : « Verset introuvable » dans Apprendre.
export const titre = 'Mot à mot de 9:128 et 9:129 (complément Tanzil)';

export default async function (n) {
  const { evaluer, attendre, capture, verifier, aller } = n;
  const mots = () => evaluer("return [...document.querySelectorAll('.app-mot')].map((m) => m.querySelector('.discret').textContent);");

  await aller('#/apprendre/4?v=9:128');
  await attendre("document.querySelector('.app-mot') || /introuvable/.test(document.querySelector('.message')?.textContent ?? '')", 15000);
  const m128 = await mots();
  verifier('9:128 : 14 mots, chacun avec un sens', m128.length === 14 && m128.every(Boolean), m128.join(' · '));
  verifier('9:128 : premier mot « لَقَدْ » (En effet)', (await evaluer("return document.querySelector('.app-mot').dataset.mot;")) === 'لَقَدْ' && m128[0] === 'En effet');
  await capture('9-128');

  await aller('#/apprendre/4?v=9:129');
  await attendre("document.querySelector('.app-mot')", 15000);
  const m129 = await mots();
  verifier('9:129 : 15 mots, « إِلَٰهَ » = dieu / divinité', m129.length === 15 && m129[6] === 'dieu / divinité'
    && (await evaluer("return document.querySelectorAll('.app-mot')[6].dataset.mot;")) === 'إِلَٰهَ', m129.join(' · '));
  verifier('aucun « Verset introuvable »', !(await evaluer("return /introuvable/.test(document.body.textContent);")));
  await capture('9-129');
}
