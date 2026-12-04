// Essai de bout en bout : Clavier à l'écran dans « Enregistrer ma voix » (écran tactile).
// Repris des essais des chantiers (dossier temporaire de Claude) ; lancé par npm run test:e2e.
export const titre = "Clavier à l'écran dans « Enregistrer ma voix » (écran tactile)";

export default async function (n) {
  const { cmd, evaluer, attendre, capture, pause, verifier, texte } = n;
  // Vrai toucher au centre d'un élément (passe par le hit-testing : un élément couvert ne reçoit rien).
  async function toucher(sel) {
    const c = await evaluer(`const r = document.querySelector(${JSON.stringify(sel)}).getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 };`);
    await cmd('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: c.x, y: c.y }] });
    await cmd('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await pause(250);
  }

  await cmd('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  await cmd('Page.navigate', { url: 'http://localhost:5050/#/sons/b' });

  await attendre("document.querySelectorAll('.son-syllabe').length === 7", 15000);
  verifier('écran tactile reconnu (pointer: coarse)', await evaluer("return matchMedia('(pointer: coarse)').matches;"));
  await evaluer("localStorage.setItem('clavierAncre', 'true'); const m = await import('./js/firebase.js'); const { auth, A } = await m.firebase(); await A.signInWithEmailAndPassword(auth, 'membre@essai.local', 'essai123'); return 1;");
  await attendre("document.querySelector('#syl-a [data-sons=\"enregistrer\"]')", 15000);
  await toucher('#syl-a [data-sons="enregistrer"]');
  await attendre("document.querySelector('#fenetre[open] input[name=\"syllabe\"]')");
  await pause(400);
  verifier('fenêtre compacte : plus de paragraphe d\'explication', !(await evaluer("return !!document.querySelector('#fenetre p.aide');")));
  verifier('ampoule (infobulle) à côté des champs', (await evaluer("return document.querySelectorAll('#fenetre .bouton-aide, #fenetre [class*=\"aide\"] svg').length;")) >= 1,
    String(await evaluer("return document.querySelectorAll('#fenetre .bouton-aide, #fenetre [class*=\"aide\"] svg').length;")));
  // Le champ « Ce que je lis » a le focus (clavier du système), puis on touche l'icône du clavier à l'écran.
  // Fenêtre unique (chantier B) : le champ arrive prérempli avec la syllabe ; on le vide pour taper.
  await evaluer("document.querySelector('#fenetre input[name=\"syllabe\"]').value = ''; return 1;");
  await toucher('#fenetre input[name="syllabe"]');
  verifier('champ « Ce que je lis » actif', await evaluer("return document.activeElement === document.querySelector('#fenetre input[name=\"syllabe\"]');"));
  await toucher('#fenetre input[name="syllabe"] + .bouton-clavier');
  await pause(300);
  verifier('clavier ouvert et installé dans la fenêtre', await evaluer("const p = document.querySelector('.clavier-ar'); return !p.hidden && p.parentElement === document.querySelector('#fenetre');"));
  verifier('champ relié : clavier du système masqué (inputmode none), focus rendu', await evaluer("const c = document.querySelector('#fenetre input[name=\"syllabe\"]'); return c.getAttribute('inputmode') === 'none' && document.activeElement === c;"));
  const devant = await evaluer("const t = document.querySelector('.clavier-ar [data-touche=\"ب\"]'); const r = t.getBoundingClientRect(); return document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2) === t;");
  verifier('clavier devant la fenêtre (rien ne le couvre)', devant);
  await toucher('.clavier-ar [data-touche="ب"]');
  await toucher('.clavier-ar [data-touche="ا"]');
  await toucher('.clavier-ar [data-touche="ب"]');
  verifier('touches du clavier : le texte s\'écrit dans le champ de la fenêtre', (await evaluer("return document.querySelector('#fenetre input[name=\"syllabe\"]').value;")) === 'باب');
  verifier('clavier ancré : la fenêtre se raccourcit au-dessus du clavier', await evaluer("const f = document.querySelector('#fenetre').getBoundingClientRect(), k = document.querySelector('.clavier-ar').getBoundingClientRect(); return f.bottom <= k.top + 1;"));
  verifier('boutons Annuler et Envoyer accessibles', await evaluer("const b = document.querySelector('#fenetre [data-serie-act=\"envoyer\"]'); b.scrollIntoView({ block: 'nearest' }); const r = b.getBoundingClientRect(); const el = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return el === b || b.contains(el);"));
  await capture('11-fenetre-clavier');
  await toucher('#fenetre .fenetre-bas [data-fermer]');
  await pause(300);
  verifier('Annuler : fenêtre fermée, clavier fermé et revenu dans la page', await evaluer("const p = document.querySelector('.clavier-ar'); return !document.querySelector('#fenetre').open && p.hidden && p.parentElement === document.body;"));
  // Hors fenêtre, le clavier marche toujours : filtre de l'onglet Sons.
  await evaluer("location.hash = '#/sons'; return 1;");
  await attendre("document.querySelector('#filtre-sons')", 10000);
  await toucher('#filtre-sons + .bouton-clavier');
  await toucher('.clavier-ar [data-touche="ح"]');
  verifier('hors fenêtre : clavier dans la page, frappe dans le filtre', await evaluer("return document.querySelector('.clavier-ar').parentElement === document.body && document.querySelector('#filtre-sons').value === 'ح';"));
}
