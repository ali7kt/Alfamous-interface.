// Essai de bout en bout : signatures liées au profil (6 déc. 2026) — bulle d'un message de Contact.
export const titre = 'Signatures liées au profil : message de Contact';

export default async function (n) {
  const { aller, attendre, evaluer, verifier, capture, connecter, pause } = n;
  await aller('#/');
  await connecter('modo@essai.local');
  await pause(1500);
  await aller('#/contact/message/essai-msg-1');
  await attendre("document.querySelectorAll('.bulle .entete-bulle').length >= 2", 15000);
  const liens = await evaluer("return [...document.querySelectorAll('.bulle .entete-bulle b')].map((b) => { const a = b.querySelector('a.lien-profil'); return a ? a.textContent + '→' + a.getAttribute('href').startsWith('#/profil/') : b.textContent; }).join(' | ');");
  verifier('message et réponse : nom lié au profil', /^Membre Essai→true \| Modo Essai→true/.test(liens), liens);
  await capture('l1-message');
  // Message anonyme : pas de lien
  await aller('#/contact/message/essai-msg-2');
  await attendre("document.querySelector('.bulle .entete-bulle')", 15000);
  verifier('message anonyme : sans lien', !(await evaluer("return !!document.querySelector('.bulle .entete-bulle a.lien-profil');")), await evaluer("return document.querySelector('.bulle .entete-bulle b').textContent;"));
}
