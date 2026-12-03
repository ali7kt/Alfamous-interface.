// Essai de bout en bout : Menu : flèches ‹ ›, fondu, onglet ouvert ramené en vue.
// Repris des essais des chantiers (dossier temporaire de Claude) ; lancé par npm run test:e2e.
export const titre = "Menu : flèches ‹ ›, fondu, onglet ouvert ramené en vue";

export default async function (n) {
  const { cmd, evaluer, attendre, capture, pause, verifier, aller, clic, visible } = n;

  const etat = () => evaluer("const c = document.querySelector('.menu-cadre'), m = document.querySelector('#menu'); return JSON.stringify({ g: !c.querySelector('.gauche').hidden, d: !c.querySelector('.droite').hidden, s: Math.round(m.scrollLeft), w: m.scrollWidth, cw: m.clientWidth });");
  const actifVisible = () => evaluer("const m = document.querySelector('#menu').getBoundingClientRect(), a = document.querySelector('#menu a.actif').getBoundingClientRect(); return a.left >= m.left - 1 && a.right <= m.right + 1;");
  await aller('#/');
  await attendre("document.querySelector('#menu a[href=\"#/apropos\"]')", 15000);
  await pause(300);
  let e = JSON.parse(await etat());
  verifier('420 px, accueil : flèche › visible, ‹ cachée', e.d && !e.g, JSON.stringify(e));
  await capture('menu1-accueil');
  await clic('.menu-fleche.droite');
  await pause(700);
  e = JSON.parse(await etat());
  verifier('clic sur › : le menu défile, ‹ apparaît', e.s > 0 && e.g, JSON.stringify(e));
  await aller('#/apropos');
  await attendre("document.querySelector('#menu a.actif[href=\"#/apropos\"]')", 10000);
  await pause(700);
  e = JSON.parse(await etat());
  verifier('#/apropos : onglet « À propos » entièrement visible', await actifVisible(), JSON.stringify(e));
  verifier('#/apropos : ‹ visible, › cachée (bout du menu)', e.g && !e.d, JSON.stringify(e));
  await capture('menu2-apropos');
  await cmd('Emulation.setDeviceMetricsOverride', { width: 1000, height: 800, deviceScaleFactor: 1, mobile: false });
  await aller('#/');
  await attendre("document.querySelector('#menu a[href=\"#/apropos\"]')", 15000);
  await pause(500);
  e = JSON.parse(await etat());
  verifier('1000 px : état cohérent avec le débordement', e.d === (e.w > e.cw + 2) && !e.g, JSON.stringify(e));
  await cmd('Input.dispatchMouseEvent', { type: 'mouseWheel', x: 400, y: (await evaluer("const r = document.querySelector('#menu').getBoundingClientRect(); return r.top + r.height / 2;")), deltaX: 0, deltaY: 300 });
  await pause(700);
  const e2 = JSON.parse(await etat());
  verifier('molette : défilement de côté si débordement', e.w <= e.cw + 2 || e2.s > 0, JSON.stringify(e2));
  await capture('menu3-bureau');
  await aller('#/apropos');
  await attendre("document.querySelector('#menu a.actif[href=\"#/apropos\"]')", 10000);
  await pause(700);
  verifier('1000 px, #/apropos : onglet visible', await actifVisible());
}
