// Essai de bout en bout : Enregistreur unique (Libre · Syllabes · Mots du Coran), faux micro.
// Repris des essais des chantiers (dossier temporaire de Claude) ; lancé par npm run test:e2e.
export const titre = "Enregistreur unique (Libre · Syllabes · Mots du Coran), faux micro";
export const options = { micro: true };

export default async function (n) {
  const { cmd, evaluer, attendre, capture, pause, verifier, clic, val, texte, visible } = n;
  const taper = (t) => evaluer(`const c = document.querySelector('#fenetre input[name="syllabe"]'); c.value = ${JSON.stringify(t)}; c.dispatchEvent(new Event('input', { bubbles: true })); return 1;`);
  const fermer = () => clic('#fenetre .fenetre-bas [data-fermer]');
  const ouverte = () => attendre("document.querySelector('#fenetre[open] [data-serie]')", 10000);
  const modeActif = () => evaluer("return document.querySelector('#fenetre [data-serie-mode].actif')?.dataset.serieMode;");
  async function prendre(ms) {
    await clic('#fenetre [data-serie-act="enregistrer"]');
    await pause(ms);
    await clic('#fenetre [data-serie-act="enregistrer"]');
    await attendre("!document.querySelector('#fenetre [data-serie-act=\"envoyer\"]').disabled", 10000);
  }
  const fiche = (id) => evaluer(`const m = await import('./js/firebase.js'); const { db, F } = await m.firebase(); return (await F.getDoc(F.doc(db, 'audios/${id}'))).data();`);

  await cmd('Page.navigate', { url: 'http://localhost:5050/#/sons/b' });

  await attendre("document.querySelectorAll('.son-syllabe').length === 7", 15000);
  await evaluer("const m = await import('./js/firebase.js'); const { auth, A } = await m.firebase(); await A.signInWithEmailAndPassword(auth, 'membre@essai.local', 'essai123'); return 1;");
  await attendre("document.querySelector('#syl-a [data-sons=\"enregistrer\"]')", 15000);

  // 1. 🎙 sur la syllabe بَ : mode Syllabes, la syllabe ET ses mots préremplis (le cas signalé par l'auteur).
  await clic('#syl-a [data-sons="enregistrer"]');
  await ouverte();
  const mots0 = await val('#fenetre input[name="mots"]');
  verifier('🎙 sur بَ : une seule fenêtre « Enregistrer ma voix », mode Syllabes', (await texte('#fenetre h2')) === 'Enregistrer ma voix' && (await modeActif()) === 'syllabes');
  verifier('🎙 sur بَ : syllabe et mots préremplis', (await val('#fenetre input[name="syllabe"]')) === 'بَ' && mots0.split(' ').length === 2, mots0);
  verifier('mode Syllabes : ◀ ▶ visibles, langue masquée', await visible('#fenetre .serie-tete') && !(await visible('#fenetre .serie-langue')));
  await prendre(3800);
  verifier('prise découpée : syllabe + 2 mots', (await evaluer("return document.querySelectorAll('#fenetre .serie-morceaux li').length;")) === 3);
  await clic('#fenetre [data-serie-act="envoyer"]');
  await attendre("/Envoyé : ar_\\d+, ar_\\d+, ar_\\d+/.test(document.querySelector('#fenetre .form-msg[role=alert]').textContent)", 20000);
  const ids = (await texte('#fenetre .form-msg[role=alert]')).match(/ar_\d+/g);
  const f = await Promise.all(ids.map(fiche));
  verifier('envoyé : syllabe (son b) puis 2 mots (nature mot, avec leurs syllabes) ; passage à بَا',
    f[0].nature === 'syllabe' && f[0].son === 'b' && f[1].nature === 'mot' && f[1].mot.length > 0 && f[2].nature === 'mot' && (await val('#fenetre input[name="syllabe"]')) === 'بَا',
    f.map((x) => `${x.syllabe}[${x.nature}] ${x.mot}`).join(' | '));
  await capture('20-unique-syllabes');

  // 2. Même fenêtre, mode Libre : détection.
  await clic('#fenetre [data-serie-mode="libre"]');
  verifier('mode Libre : ◀ ▶ masqués, langue visible', !(await visible('#fenetre .serie-tete')) && await visible('#fenetre .serie-langue'));
  await taper('بِسْمِ');
  verifier('Libre « بِسْمِ » : Mot, arabe, « Ses syllabes » = بِ سْ مِ', (await texte('#fenetre .serie-l1')) === 'Mot' && (await val('#fenetre select[name="langue"]')) === 'ar' && (await val('#fenetre input[name="mots"]')) === 'بِ سْ مِ');
  await taper('ba');
  verifier('Libre « ba » : syllabe, français', (await texte('#fenetre .serie-l1')) === 'Syllabe ou lettre' && (await val('#fenetre select[name="langue"]')) === 'fr');
  await taper('حِ');
  verifier('Libre « حِ » : syllabe arabe, ses mots proposés', (await val('#fenetre select[name="langue"]')) === 'ar' && (await val('#fenetre input[name="mots"]')).split(' ').length === 2);
  await taper('k comme clavier');
  verifier('Libre « k comme clavier » : terme, champ « Note »', /Terme/.test(await texte('#fenetre .serie-l1')) && /Note/.test(await texte('#fenetre .serie-l2')));
  await taper('بِسْمِ');
  await prendre(3800);
  verifier('mot : une seule prise (les 3 sons fusionnés)', (await evaluer("return document.querySelectorAll('#fenetre .serie-morceaux li').length;")) === 1);
  await clic('#fenetre [data-serie-act="envoyer"]');
  await attendre("/Envoyé : ar_\\d+\\./.test(document.querySelector('#fenetre .form-msg[role=alert]').textContent)", 20000);
  const fm = await fiche((await texte('#fenetre .form-msg[role=alert]')).match(/ar_\d+/)[0]);
  verifier('mot envoyé : nature mot, syllabes en champ facultatif', fm.nature === 'mot' && fm.syllabe === 'بِسْمِ' && fm.mot === 'بِ سْ مِ', `${fm.syllabe} | ${fm.mot}`);
  await capture('21-unique-libre');

  // 3. Mots du Coran : depuis la même fenêtre.
  await clic('#fenetre [data-serie-mode="mots"]');
  await attendre("document.querySelector('#fenetre [data-serie-mode=\"mots\"].actif')");
  verifier('mode Mots du Coran : 1:1, بِسْمِ (✓ fait), « Ses syllabes »', /^1:1 · mot 1/.test(await texte('.serie-rang')) && /✓ fait/.test(await texte('.serie-rang')) && (await texte('#fenetre .serie-l2')) === 'Ses syllabes');
  await fermer();
  await pause(300);

  // 4. Fiche de b : « 🎙 Enregistrer ma voix » → mode Syllabes sur بَ (déjà faite, mots préremplis).
  await clic('[data-sons="enregistrer-libre"]');
  await ouverte();
  verifier('fiche : « 🎙 Enregistrer ma voix » ouvre la série sur بَ', (await modeActif()) === 'syllabes' && (await val('#fenetre input[name="syllabe"]')) === 'بَ' && /✓ faite/.test(await texte('.serie-rang')));
  await fermer();
  await pause(300);

  // 5. Terme sélectionné → menu des termes (chantier C, a remplacé la pastille) → « 🎙 Enregistrer » : mode Libre, terme prérempli.
  await evaluer("location.hash = '#/apprendre/4'; return 1;");
  await attendre("document.querySelector('.app-mot .ar')", 15000);
  await evaluer("const u = document.querySelectorAll('.app-mot .ar')[1]; const r = document.createRange(); r.selectNodeContents(u); const s = getSelection(); s.removeAllRanges(); s.addRange(r); return 1;");
  await attendre("document.querySelector('.menu-terme:not([hidden]) [data-menu-act=\"enregistrer\"]')", 5000);
  await clic('.menu-terme [data-menu-act="enregistrer"]');
  await ouverte();
  verifier('menu des termes → mode Libre, mot sélectionné, ses syllabes', (await modeActif()) === 'libre' && (await texte('#fenetre .serie-l1')) === 'Mot' && (await val('#fenetre input[name="mots"]')).length > 0, await val('#fenetre input[name="syllabe"]'));
  // Infobulle au premier plan dans la fenêtre.
  await clic('#fenetre input[name="syllabe"] ~ .bouton-aide');
  await attendre("document.querySelector('.infobulle')");
  verifier('infobulle dans la fenêtre, au premier plan', await evaluer("const b = document.querySelector('.infobulle'); const r = b.getBoundingClientRect(); const e = document.elementFromPoint(r.x + r.width / 2, r.y + 20); return b.parentElement === document.querySelector('#fenetre') && (b === e || b.contains(e));"));
  await clic('.infobulle .fermer-bulle');
  await fermer();
  await pause(300);

  // 6. « 🎙 Enregistrer les mots de ce verset » (Apprendre) : mode Mots du Coran sur 1:1.
  await clic('[data-app-serie]');
  await ouverte();
  verifier('Apprendre : mode Mots du Coran sur le verset', (await modeActif()) === 'mots' && /^1:1/.test(await texte('.serie-rang')));
  await fermer();

  // 7. Page « 🎙 Enregistrer ma voix » du bandeau d'iqraʾ (4 déc. 2026) : l'enregistreur s'ouvre de lui-même ; × le ferme,
  // le bouton de la page le rouvre.
  await cmd('Page.navigate', { url: 'http://localhost:5050/#/voix' });
  await ouverte();
  verifier('page Enregistrer ma voix : enregistreur ouvert d\'office', await evaluer("return document.querySelector('#sous-menu a.actif')?.getAttribute('href') === '#/voix';"));
  await fermer();
  await clic('#contenu [data-sons="serie"]');
  await ouverte();
  verifier('bouton « Ouvrir l\'enregistreur » de la page', true);
  await fermer();
}
