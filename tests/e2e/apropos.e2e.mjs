// Essai de bout en bout : Onglet À propos, sources et remerciements.
// Repris des essais des chantiers (dossier temporaire de Claude) ; lancé par npm run test:e2e.
export const titre = "Onglet À propos, sources et remerciements";

export default async function (n) {
  const { evaluer, attendre, capture, verifier, aller, clic, texte } = n;

  await aller('#/');
  await attendre("document.querySelector('#menu a[data-groupe=\"aide\"]')", 15000);
  verifier('menu : onglet « ? » (Aide, À propos) en dernier', await evaluer("return [...document.querySelectorAll('#menu a')].at(-1).dataset.groupe === 'aide';"));
  verifier('pied de page sans tanzil.net', !(await evaluer("return document.querySelector('footer.pied').innerText.includes('tanzil');")), (await texte('footer.pied')).replace(/\s+/g, ' ').trim());
  await clic('#menu a[data-groupe="aide"]');
  await attendre("document.querySelector('#sous-menu a[href=\"#/apropos\"]')", 10000);
  await clic('#sous-menu a[href="#/apropos"]');
  await attendre("document.querySelector('.apropos-sources')", 10000);
  verifier('onglet actif', await evaluer("return document.querySelector('#menu a[data-groupe=\"aide\"]').classList.contains('actif') && document.querySelector('#sous-menu a[href=\"#/apropos\"]').classList.contains('actif') && !document.querySelector('#menu a[href=\"#/\"]').classList.contains('actif');"));
  const src = await texte('.apropos-sources');
  verifier('sources : Tanzil, récitateur, EveryAyah, polices, voix, membres', ['Tanzil', 'Muhammad Ayyoub', 'EveryAyah', 'Amiri', 'Voix des membres', 'Les membres'].every((m) => src.includes(m)));
  await attendre("!document.querySelector('#apropos-voix').textContent.includes('…')", 15000);
  verifier('voix des membres : liste remplie', true, await texte('#apropos-voix'));
  verifier('lien tanzil.net dans À propos', await evaluer("return !!document.querySelector('.apropos-sources a[href=\"https://tanzil.net/trans/\"]');"));
  await evaluer("document.querySelector('.apropos-sources').scrollIntoView(); return 1;");
  await capture('p1-sources');

  // Versets cités : arabe seul, de droite à gauche ; la référence s:v ouvre le verset dans l'atelier
  const cites = await evaluer("return [...document.querySelectorAll('.apropos-verset')].map((f) => [f.querySelector('blockquote').dir, f.querySelector('figcaption a').getAttribute('href')].join(' ')).join(' | ');");
  verifier('versets cités : rtl, liens 2:152, 14:7, 76:3', cites === 'rtl #/q/2%3A152 | rtl #/q/14%3A7 | rtl #/q/76%3A3', cites);
  const arCite = await evaluer("return document.querySelectorAll('.apropos-verset blockquote')[1].textContent;");
  await clic('.apropos-verset a[href="#/q/14%3A7"]');
  await attendre("location.hash === '#/q/14%3A7' && document.querySelector('article.verset[data-cle=\"14:7\"]')", 15000);
  const arVerset = await evaluer("return document.querySelector('article.verset[data-cle=\"14:7\"] p.ar').textContent;");
  verifier('clic 14:7 : le verset s\'ouvre, même texte arabe', arVerset.includes(arCite), arVerset.slice(0, 60));
  await capture('p2-verset-14-7');
}
