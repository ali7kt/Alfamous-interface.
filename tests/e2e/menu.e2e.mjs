// Essai de bout en bout : menu regroupé (Communauté : Forum, Témoignages, Contact ; « ? » : Aide, À propos),
// second bandeau du groupe ouvert ; sur téléphone, onglets sur deux lignes (plus de défilement ni de flèches).
export const titre = 'Menu regroupé, second bandeau, deux lignes sur téléphone';

export default async function (n) {
  const { cmd, evaluer, attendre, capture, pause, verifier, aller, clic } = n;

  const etat = () => evaluer("const c = document.querySelector('.menu-cadre'), m = document.querySelector('#menu'); return JSON.stringify({ g: !c.querySelector('.gauche').hidden, d: !c.querySelector('.droite').hidden, s: Math.round(m.scrollLeft), w: m.scrollWidth, cw: m.clientWidth });");
  const actifVisible = () => evaluer("const m = document.querySelector('#menu').getBoundingClientRect(), a = document.querySelector('#menu a.actif').getBoundingClientRect(); return a.left >= m.left - 1 && a.right <= m.right + 1;");
  const sous = () => evaluer("const s = document.querySelector('#sous-menu'); return s.hidden ? '' : [...s.querySelectorAll('a')].map((a) => (a.classList.contains('actif') ? '*' : '') + a.textContent.trim()).join(' | ');");
  const hrefGroupe = (g) => evaluer(`return document.querySelector('#menu a[data-groupe="${g}"]').getAttribute('href');`);

  await aller('#/');
  await attendre("document.querySelector('#menu a[data-groupe=\"aide\"]')", 15000);
  await pause(300);
  const onglets = await evaluer("return [...document.querySelectorAll('#menu a')].map((a) => a.textContent.trim() || a.getAttribute('aria-label')).join(' | ');");
  verifier('menu : 9 onglets, 🎒 iqraʾ, Communauté (icône) puis « ? » en dernier', /^Lecture et recherche \| 🎒 iqraʾ \| .*Biblio \| Communauté : forum, témoignages et messages \| \?$/.test(onglets) && onglets.split(' | ').length === 9
    && await evaluer("return !!document.querySelector('#menu a[data-groupe=\"communaute\"] svg');"), onglets);
  verifier('menu : plus de Forum, Témoignages, Contact, Aide, À propos à part', !(await evaluer("return ['#/temoignages', '#/contact', '#/apropos'].some((h) => document.querySelector(`#menu a[href=\"${h}\"]`));")));
  verifier('accueil : pas de second bandeau', (await sous()) === '');
  let e = JSON.parse(await etat());
  verifier('420 px : onglets sur deux lignes, tous visibles, sans flèches', !e.d && !e.g && e.w <= e.cw + 2
    && await evaluer("const m = document.querySelector('#menu').getBoundingClientRect(); return [...document.querySelectorAll('#menu a')].every((a) => { const r = a.getBoundingClientRect(); return r.left >= m.left - 1 && r.right <= m.right + 1; });"), JSON.stringify(e));
  await capture('menu1-accueil');

  await clic('#menu a[data-groupe="communaute"]');
  await attendre("location.hash === '#/forum' && !document.querySelector('#sous-menu').hidden", 10000);
  verifier('Communauté → Forum, second bandeau Forum · Témoignages · Contact', (await sous()) === '*Forum | Témoignages | Contact', await sous());
  verifier('Communauté actif et visible', await evaluer("return document.querySelector('#menu a.actif')?.dataset.groupe === 'communaute';") && await actifVisible());
  await capture('menu2-communaute');
  await clic('#sous-menu a[href="#/contact"]');
  await attendre("location.hash === '#/contact' && document.querySelector('#sous-menu a.actif[href=\"#/contact\"]')", 10000);
  verifier('Contact : actif dans le second bandeau', (await sous()) === 'Forum | Témoignages | *Contact', await sous());
  await aller('#/');
  await attendre("document.querySelector('#sous-menu').hidden", 10000);
  verifier('retour à l\'accueil : Communauté mène à Contact (dernière page ouverte)', (await hrefGroupe('communaute')) === '#/contact');

  await aller('#/apropos');
  await attendre("document.querySelector('#menu a.actif[data-groupe=\"aide\"]')", 10000);
  await pause(700);
  verifier('#/apropos : « ? » actif et visible', await actifVisible(), await etat());
  verifier('#/apropos : second bandeau Aide · À propos', (await sous()) === 'Aide | *À propos', await sous());
  await capture('menu3-apropos');

  await cmd('Emulation.setDeviceMetricsOverride', { width: 1000, height: 800, deviceScaleFactor: 1, mobile: false });
  await aller('#/');
  await attendre("document.querySelector('#menu a[data-groupe=\"aide\"]')", 15000);
  await pause(500);
  e = JSON.parse(await etat());
  verifier('1000 px : tout le menu tient, sans flèches', !e.d && !e.g && e.w <= e.cw + 2, JSON.stringify(e));
  await capture('menu4-bureau');
}
