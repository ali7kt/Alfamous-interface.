// Essai de bout en bout : Termes et sélection à la souris.
// Repris des essais des chantiers (dossier temporaire de Claude) ; lancé par npm run test:e2e.
export const titre = "Termes et sélection à la souris";

export default async function (n) {
  const { cmd, evaluer, attendre, capture, pause, verifier, clic, texte, visible } = n;
  const fermer = () => clic('#fenetre .fenetre-bas [data-fermer]');
  const ouverte = () => attendre("document.querySelector('#fenetre[open] [data-serie]')", 10000);
  const fiche = (id) => evaluer(`const m = await import('./js/firebase.js'); const { db, F } = await m.firebase(); return (await F.getDoc(F.doc(db, 'audios/${id}'))).data();`);

  const coords = (sel) => evaluer(`const r = document.querySelector(${JSON.stringify(sel)}).getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 };`);
  async function souris(sel, n) {
    const { x, y } = await coords(sel);
    for (let c = 1; c <= n; c++) {
      await cmd('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: c });
      await cmd('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: c });
    }
  }
  const actsMenu = () => evaluer("const m = document.querySelector('.menu-terme'); return m && !m.hidden ? [...m.querySelectorAll('[data-menu-act]')].map((b) => b.dataset.menuAct).join(',') : '';");
  const aller = async (url) => { await cmd('Page.navigate', { url: `http://localhost:5050/${url}` }); await pause(800); };
  await aller('#/q/1');
  await attendre("document.querySelector('.mot[data-ref]')", 15000);
  await evaluer("const m = await import('./js/firebase.js'); const { auth, A } = await m.firebase(); await A.signInWithEmailAndPassword(auth, 'membre@essai.local', 'essai123'); return 1;");
  await pause(1500);
  const premier = '.verset[data-cle="1:2"] .mot[data-ref]';
  // 1. Simple clic : fiche du mot enrichie
  await souris(premier, 1);
  await attendre("!document.querySelector('#fiche-mot').hidden", 5000);
  verifier('simple clic : fiche du mot', true);
  verifier('fiche : 🔊 🎙 sur le mot', await evaluer("return document.querySelectorAll('#fiche-mot .fiche-mot-tete [data-terme-act]').length === 2;"));
  const nsyl = await evaluer("return document.querySelectorAll('#fiche-mot .syl-puce').length;");
  const nbt = await evaluer("return document.querySelectorAll('#fiche-mot .syl-puce [data-terme-act]').length;");
  verifier('fiche : syllabes avec 🔊 🎙', nsyl > 1 && nbt === nsyl * 2, `${nsyl} syllabes`);
  const href = await evaluer("return document.querySelector('#fiche-mot .fiche-actions a').getAttribute('href');");
  verifier('fiche : « Chercher ce mot » avec ?v=', /\?v=1:2$/.test(href), decodeURIComponent(href));
  await capture('c1-fiche');
  await clic('#fiche-mot .fermer');
  // 2. Double-clic : menu, pas de fiche
  await souris(premier, 2);
  await attendre("document.querySelector('.menu-terme:not([hidden])')", 5000);
  await pause(500);
  const acts = await actsMenu();
  verifier('double-clic : menu des termes', /chercher.*fiche.*racine.*enregistrer/.test(acts), acts);
  verifier('double-clic : pas de fiche', await evaluer("return document.querySelector('#fiche-mot').hidden;"));
  verifier('menu au premier plan', await evaluer("const m = document.querySelector('.menu-terme'); const r = m.getBoundingClientRect(); return document.elementFromPoint(r.left + r.width / 2, r.top + r.height - 6)?.closest('.menu-terme') === m;"));
  await capture('c2-menu');
  // 3. Rechercher depuis le menu : la liste s'ouvre sur 1:2
  await clic('.menu-terme [data-menu-act="chercher"]');
  await attendre("location.hash.includes('?v=1:2')", 5000);
  verifier('rechercher : adresse', true, decodeURIComponent(await evaluer('return location.hash;')));
  await attendre("document.querySelector('.verset.cible[data-cle=\"1:2\"]')", 15000);
  verifier('rechercher : verset 1:2 ciblé', true);
  // 4. Racine depuis le menu
  await aller('#/q/1');
  await attendre("document.querySelector('.mot[data-ref]')", 15000);
  await souris(premier, 2);
  await attendre("document.querySelector('.menu-terme:not([hidden]) [data-menu-act=\"racine\"]')", 5000);
  await clic('.menu-terme [data-menu-act="racine"]');
  await attendre("location.hash.startsWith('#/q/r%3A')", 8000);
  verifier('racine : adresse', true, decodeURIComponent(await evaluer('return location.hash;')));
  // 5. Plusieurs mots
  await aller('#/q/1');
  await attendre("document.querySelector('.mot[data-ref]')", 15000);
  await evaluer("const ms = document.querySelectorAll('.verset[data-cle=\"1:1\"] .mot[data-ref]'); const r = document.createRange(); r.setStartBefore(ms[0]); r.setEndAfter(ms[1]); const s = getSelection(); s.removeAllRanges(); s.addRange(r); return 1;");
  await attendre("document.querySelector('.menu-terme:not([hidden])')", 5000);
  const libs = await evaluer("return [...document.querySelectorAll('.menu-terme [data-menu-act]')].map((b) => b.textContent).join(' | ');");
  verifier('plusieurs mots : « Rechercher ces mots », sans fiche ni racine', /Rechercher ces mots/.test(libs) && !/Fiche du mot|Racine/.test(libs), libs);
  await capture('c3-plusieurs');
  await clic('.menu-terme [data-menu-act="chercher"]');
  await attendre("location.hash.includes('?v=1:1')", 5000);
  await attendre("document.querySelector('.verset.cible[data-cle=\"1:1\"]')", 15000);
  verifier('plusieurs mots : recherche « m: » ouverte sur 1:1', decodeURIComponent(await evaluer('return location.hash;')).startsWith('#/q/m:بسم الله'), decodeURIComponent(await evaluer('return location.hash;')));
  // 6. Fiche du son : navigateur de mots
  await aller('#/sons/b');
  await attendre("document.querySelector('#syl-a .son-mot-zone a')", 20000);
  const rang = () => texte('#syl-a .son-mot-rang');
  verifier('navigateur : 1 / nm', /^1 \/ 3\D?270$/.test(await rang()), await rang());
  verifier('navigateur : ◀ désactivé au début', await evaluer("return document.querySelector('#syl-a [data-sons=\"mot-prec\"]').disabled;"));
  verifier('navigateur : 🔊 🎙 du mot', await evaluer("const b = document.querySelectorAll('#syl-a .son-mot-actions [data-terme-act]'); return b.length === 2 && !!b[0].dataset.terme;"));
  const mot1 = await texte('#syl-a .son-mot-zone .ar');
  for (let i = 0; i < 6; i++) {
    await clic('#syl-a [data-sons="mot-suiv"]');
    await attendre(`document.querySelector('#syl-a .son-mot-rang').textContent.startsWith('${i + 2} ')`, 15000);
  }
  verifier('navigateur : ▶ jusqu\'au 7ᵉ mot (au-delà des exemples)', true, `${mot1} → ${await texte('#syl-a .son-mot-zone .ar')} (${await rang()})`);
  await clic('#syl-a [data-sons="mot-prec"]');
  await attendre("document.querySelector('#syl-a .son-mot-rang').textContent.startsWith('6 ')", 5000);
  verifier('navigateur : ◀ recule', true);
  await capture('c4-navigateur');
  const lien = await evaluer("return document.querySelector('#syl-a .son-mot-zone a').getAttribute('href');");
  const vref = lien.split('?v=')[1];
  await clic('#syl-a .son-mot-zone a');
  await attendre(`document.querySelector('.verset.cible[data-cle="${vref}"]')`, 20000);
  verifier('clic sur le mot : recherche puis défilement au verset', true, decodeURIComponent(lien));
  verifier('verset ciblé visible à l\'écran', await evaluer("const r = document.querySelector('.verset.cible').getBoundingClientRect(); return r.top < innerHeight && r.bottom > 0;"));
  await capture('c5-cible');
  // 6. Long passage (plus de 40 caractères, 6 déc. 2026) : le menu reste, avec Écouter et Copier
  await aller('#/q/2:255');
  await attendre("document.querySelector('.verset[data-cle=\"2:255\"] p.ar')", 15000);
  await evaluer("const p = document.querySelector('.verset[data-cle=\"2:255\"] p.ar'); const r = document.createRange(); r.selectNodeContents(p); const s = getSelection(); s.removeAllRanges(); s.addRange(r); return 1;");
  await attendre("document.querySelector('.menu-terme:not([hidden])')", 5000);
  verifier('long passage (2:255, 408 caractères) : Écouter, Rechercher, Copier', (await actsMenu()) === 'ecouter,chercher,copier', await actsMenu());
  verifier('long passage : menu dans l\'écran', await evaluer("const r = document.querySelector('.menu-terme').getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight;"));
  await capture('c6-long');
  await clic('.menu-terme [data-menu-act="chercher"]');
  await attendre("location.hash.startsWith('#/q/m') && document.querySelector('.verset[data-cle=\"2:255\"]')", 20000);
  verifier('Rechercher ces mots : le verset 2:255 est trouvé', true, decodeURIComponent(await evaluer('return location.hash;')).slice(0, 60));
  // Plus de 500 caractères (2:282) : pas de menu
  await aller('#/q/2:282');
  await attendre("document.querySelector('.verset[data-cle=\"2:282\"] p.ar')", 15000);
  const n282 = await evaluer("const p = document.querySelector('.verset[data-cle=\"2:282\"] p.ar'); const r = document.createRange(); r.selectNodeContents(p); const s = getSelection(); s.removeAllRanges(); s.addRange(r); return [...s.toString().trim()].length;");
  await pause(700);
  verifier('plus de 500 caractères : pas de menu', n282 > 500 && (await actsMenu()) === '', `${n282} caractères`);
}
