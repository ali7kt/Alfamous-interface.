// Essai de bout en bout : À propos : sommaire, rubriques, ↑ Sommaire.
// Repris des essais des chantiers (dossier temporaire de Claude) ; lancé par npm run test:e2e.
export const titre = "À propos : sommaire, rubriques, ↑ Sommaire";

export default async function (n) {
  const { evaluer, attendre, capture, pause, verifier, aller, clic, texte } = n;

  await aller('#/apropos');
  await attendre("document.querySelector('.aide-sommaire')", 15000);
  const s = await evaluer("return [...document.querySelectorAll('.aide-sommaire > div > a')].map((a) => a.textContent.trim()).join(' | ');");
  verifier('sommaire : 5 rubriques', (await evaluer("return document.querySelectorAll('.aide-sommaire > div').length;")) === 5, s);
  const sous = await evaluer("return [...document.querySelectorAll('.aide-sommaire .aide-sous')].map((x) => x.textContent).join(' / ');");
  verifier('sous-rubriques (Chercher…, Texte du Coran…)', sous.includes('Chercher · Comprendre · Partager') && sous.includes('Texte du Coran') && sous.includes('Voix des membres'), sous);
  verifier('mot maître au-dessus du sommaire', await evaluer("const m = document.querySelector('.apropos-mot'); return m.nextElementSibling === document.querySelector('.aide-sommaire');"));
  verifier('5 sections, chacune avec « ↑ Sommaire »', await evaluer("const s = document.querySelectorAll('.apropos section.aide-rubrique'); return s.length === 5 && [...s].every((x) => x.querySelector('.aide-haut'));"));
  verifier('« Code ouvert » reste en pied de page', await evaluer("return document.querySelector('.apropos').lastElementChild.classList.contains('discret');"));
  await capture('s1-sommaire');
  // Zones remplies après coup (Garder le Coran, articles et témoignages) : attendre qu'elles le soient, sinon la page
  // s'allonge pendant le défilement et la rubrique visée finit plus bas.
  await attendre("document.querySelector('#hors-ligne [data-garder], #hors-ligne .btn, #hors-ligne p') && document.querySelector('#mesure-vitesse [data-mesurer]')", 15000);
  await pause(500);
  await clic('[data-apropos-vers="apropos-4-2"]');
  // Défilement animé : attendre qu'il soit fini (la page est longue), plutôt qu'une durée fixe.
  await evaluer('let y = -1; for (let i = 0; i < 60 && y !== scrollY; i++) { y = scrollY; await new Promise((r) => setTimeout(r, 150)); } return 1;');
  verifier('clic « Récitation » : défile, adresse inchangée', (await evaluer("const t = document.querySelector('#apropos-4-2').getBoundingClientRect().top; const bas = innerHeight + scrollY >= document.documentElement.scrollHeight - 2; return (Math.abs(t - 120) < 40 || (bas && t > 0 && t < innerHeight)) && location.hash === '#/apropos';")), await evaluer("return document.querySelector('#apropos-4-2').getBoundingClientRect().top + ' ' + location.hash;"));
  await capture('s2-recitation');
  await clic('#apropos-4 [data-apropos-vers="haut"]');
  await pause(1200);
  verifier('↑ Sommaire : remonte', await evaluer("const t = document.querySelector('.aide-sommaire').getBoundingClientRect().top; return t > 0 && t < 200;"));
  await attendre("!document.querySelector('#apropos-voix').classList.contains('discret') || document.querySelector('#apropos-voix').textContent !== '…'", 10000);
  verifier('voix des membres toujours remplies', true, await texte('#apropos-voix'));
}
