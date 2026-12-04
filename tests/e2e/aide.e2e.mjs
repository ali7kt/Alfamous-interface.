// Essai de bout en bout : Infobulles et clavier au premier plan ; Aide ; À propos ; menu 🎵.
// Repris des essais des chantiers (dossier temporaire de Claude) ; lancé par npm run test:e2e.
export const titre = "Infobulles et clavier au premier plan ; Aide ; À propos ; menu 🎵";

export default async function (n) {
  const { cmd, evaluer, attendre, capture, pause, verifier, clic, texte, visible } = n;
  async function cliquer(sel) { // vrai clic au centre (passe par le hit-testing)
    const c = await evaluer(`const r = document.querySelector(${JSON.stringify(sel)}).getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 };`);
    for (const type of ['mousePressed', 'mouseReleased']) await cmd('Input.dispatchMouseEvent', { type, x: c.x, y: c.y, button: 'left', clickCount: 1 });
    await pause(250);
  }
  const devant = (sel) => evaluer(`const el = document.querySelector(${JSON.stringify(sel)}); if (!el) return false; const r = el.getBoundingClientRect(); const x = document.elementFromPoint(r.x + r.width / 2, r.y + Math.min(20, r.height / 2)); return el === x || el.contains(x);`);

  await cmd('Page.navigate', { url: 'http://localhost:5050/#/sons/b' });

  await attendre("document.querySelectorAll('.son-syllabe').length === 7", 15000);
  verifier('menu : 🎵 Sons dans le second bandeau de 🎒 iqraʾ', /🎵\s*Sons/.test(await evaluer("return document.querySelector('#sous-menu a.actif[href=\"#/sons\"]')?.textContent || '';")));
  await evaluer("const m = await import('./js/firebase.js'); const { auth, A } = await m.firebase(); await A.signInWithEmailAndPassword(auth, 'membre@essai.local', 'essai123'); return 1;");
  await attendre("document.querySelector('#syl-a [data-sons=\"enregistrer\"]')", 15000);
  await cliquer('#syl-a [data-sons="enregistrer"]');
  await attendre("document.querySelector('#fenetre[open] input[name=\"syllabe\"] ~ .bouton-aide')");
  await cliquer('#fenetre input[name="syllabe"] ~ .bouton-aide');
  await attendre("document.querySelector('.infobulle')");
  verifier('infobulle dans la fenêtre et visible devant elle', await evaluer("return document.querySelector('.infobulle').parentElement === document.querySelector('#fenetre');") && await devant('.infobulle'));
  await capture('13-infobulle-fenetre');
  await cliquer('.infobulle .fermer-bulle');
  // Clavier puis infobulle : la dernière ouverte passe devant.
  await cliquer('#fenetre input[name="syllabe"] ~ .bouton-clavier');
  await attendre("!document.querySelector('.clavier-ar').hidden");
  await cliquer('#fenetre input[name="syllabe"] ~ .bouton-aide');
  await attendre("document.querySelector('.infobulle')");
  const z = await evaluer("return [Number(document.querySelector('.clavier-ar').style.zIndex), Number(document.querySelector('.infobulle').style.zIndex)];");
  verifier('clavier puis infobulle : zmax + 1, l\'infobulle devant le clavier', z[1] > z[0] && await devant('.infobulle'), z.join(' < '));
  await cliquer('.infobulle .fermer-bulle');
  await cliquer('#fenetre .fenetre-bas [data-fermer]');
  await pause(300);
  verifier('fenêtre fermée : infobulle et clavier fermés', await evaluer("return !document.querySelector('.infobulle') && document.querySelector('.clavier-ar').hidden && !document.querySelector('#fenetre').open;"));

  await evaluer("location.hash = '#/aide'; return 1;");
  await attendre("document.querySelector('.aide-sommaire')", 8000);
  const nb = await evaluer("return [document.querySelectorAll('.aide-rubrique').length, document.querySelectorAll('.aide-rubrique h3').length, document.querySelectorAll('.aide-sommaire [data-aide-vers]').length];");
  verifier('Aide : 11 rubriques (une par onglet, Apprendre compris), sous-rubriques, sommaire', nb[0] === 11 && nb[1] >= 25 && nb[2] === nb[0] + nb[1], nb.join(' / '));
  verifier('Aide : réflexion « De la lettre au texte » dans Sons', /proton/.test(await evaluer("return document.querySelector('#aide-sons').textContent;")));
  await cliquer('.aide-sommaire a[data-aide-vers="sons-0"]');
  await pause(1800);
  verifier('sommaire : défile jusqu\'à la sous-rubrique, adresse inchangée', (await evaluer("return location.hash;")) === '#/aide' && await evaluer("const r = document.querySelector('#aide-sons-0').getBoundingClientRect(); return r.top >= 0 && r.top < 400;"));
  verifier('pas de défilement horizontal (Aide)', (await evaluer('return document.scrollingElement.scrollWidth;')) <= 420);
  await capture('14-aide');
  await evaluer("document.querySelector('.titre a[href=\"#/apropos\"]').click(); return 1;");
  await attendre("location.hash === '#/apropos' && document.querySelector('.apropos')", 8000);
  verifier('À propos : chokr et kofr, champ de recherche caché', /chokr/.test(await evaluer("return document.querySelector('.apropos').textContent;")) && (await evaluer("return document.documentElement.dataset.vue;")) === 'autre');
  verifier('pied de page : lien À propos', await evaluer("return !!document.querySelector('footer a[href=\"#/apropos\"]');"));
  await capture('15-apropos');
}
