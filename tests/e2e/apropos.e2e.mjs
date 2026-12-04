// Essai de bout en bout : Onglet À propos, sources et remerciements.
// Repris des essais des chantiers (dossier temporaire de Claude) ; lancé par npm run test:e2e.
export const titre = "Onglet À propos, sources et remerciements";

export default async function (n) {
  const { evaluer, attendre, capture, verifier, aller, clic, texte } = n;

  await aller('#/');
  await attendre("document.querySelector('#menu a[href=\"#/apropos\"]')", 15000);
  verifier('menu : onglet « À propos » en dernier', await evaluer("const a = [...document.querySelectorAll('#menu a')]; return a.at(-1).getAttribute('href') === '#/apropos';"));
  verifier('pied de page sans tanzil.net', !(await evaluer("return document.querySelector('footer.pied').innerText.includes('tanzil');")), (await texte('footer.pied')).replace(/\s+/g, ' ').trim());
  await clic('#menu a[href="#/apropos"]');
  await attendre("document.querySelector('.apropos-sources')", 10000);
  verifier('onglet actif', await evaluer("return document.querySelector('#menu a[href=\"#/apropos\"]').classList.contains('actif') && !document.querySelector('#menu a[href=\"#/\"]').classList.contains('actif');"));
  const src = await texte('.apropos-sources');
  verifier('sources : Tanzil, récitateur, EveryAyah, polices, voix, membres', ['Tanzil', 'Muhammad Ayyoub', 'EveryAyah', 'Amiri', 'Voix des membres', 'Les membres'].every((m) => src.includes(m)));
  await attendre("!document.querySelector('#apropos-voix').textContent.includes('…')", 15000);
  verifier('voix des membres : liste remplie', true, await texte('#apropos-voix'));
  verifier('lien tanzil.net dans À propos', await evaluer("return !!document.querySelector('.apropos-sources a[href=\"https://tanzil.net/trans/\"]');"));
  await evaluer("document.querySelector('.apropos-sources').scrollIntoView(); return 1;");
  await capture('p1-sources');
}
