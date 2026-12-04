// Essai de bout en bout : Clavier parlant.
// Repris des essais des chantiers (dossier temporaire de Claude) ; lancé par npm run test:e2e.
export const titre = "Clavier parlant";

export default async function (n) {
  const { cmd, evaluer, attendre, capture, pause, BASE, verifier, clic, texte } = n;
  const valeur = () => evaluer("return document.querySelector('#tableau').value;");
  const touche = (c) => evaluer(`document.querySelector('.clavier-ar [data-touche="${c}"]').click(); return 1;`);

  await cmd('Page.navigate', { url: `${BASE}#/sons` });

  await attendre("document.querySelector('a.bouton-parlant[href=\"#/sons/clavier\"]')", 15000);
  await evaluer("localStorage.removeItem('sonsTableau'); document.querySelector('a.bouton-parlant[href=\"#/sons/clavier\"]').click(); return 1;");
  await attendre("document.querySelector('#tableau') && document.querySelector('.clavier-ar') && !document.querySelector('.clavier-ar').hidden", 10000);
  verifier('bouton « Clavier parlant » → écran, clavier à l\'écran ouvert', true);
  // Le clavier à l'écran se relie au tableau juste après s'être ouvert : attendre (échec aléatoire sur GitHub, 4 déc. 2026).
  await attendre("document.querySelector('#tableau').getAttribute('inputmode') === 'none'", 5000).catch(() => {});
  verifier('tableau relié au clavier (clavier du système masqué)', (await evaluer("return document.querySelector('#tableau').getAttribute('inputmode');")) === 'none');
  verifier('clavier ancré en bas sur cet écran', await evaluer("return document.querySelector('.clavier-ar').classList.contains('ancre');"));
  verifier('mode muet par défaut', /Muet/.test(await evaluer("return document.querySelector('[data-cp=\"mode\"]').textContent;")));
  verifier('titre de l\'onglet', /Clavier parlant/.test(await evaluer('return document.title;')));

  await touche('ب');
  verifier('muet : la touche ب s\'écrit', (await valeur()) === 'ب', JSON.stringify(await valeur()));

  await evaluer("document.querySelector('[data-cp=\"mode\"]').click(); return 1;");
  verifier('bouton → mode parlant', (await evaluer("return document.querySelector('[data-cp=\"mode\"]').getAttribute('aria-pressed');")) === 'true');
  await touche('ح');
  let v = await valeur();
  verifier('parlant : ح insère sa fiche sur une nouvelle ligne', v.startsWith('ب\nح — حَاء') && /حَ {2}ḥa · ḥa · ⵃⴰ · \d+:\d+:\d+/.test(v), JSON.stringify(v.slice(0, 40)));
  await touche('َ');
  verifier('parlant : une voyelle s\'écrit normalement', (await valeur()).endsWith('َ'));
  // Clavier physique : frappe « b » puis « a » dans le tableau.
  await evaluer("const t = document.querySelector('#tableau'); t.focus(); t.setSelectionRange(t.value.length, t.value.length); return 1;");
  await cmd('Input.insertText', { text: 'b' });
  await cmd('Input.insertText', { text: 'a' });
  v = await valeur();
  verifier('clavier physique : « b » insère la fiche de b, « a » s\'écrit', /\nb — « bé » · ب · ⴱ · \[b\]\n/.test(v) && v.endsWith('a'), JSON.stringify(v.slice(-30)));
  await evaluer("const s = document.querySelector('[data-cp=\"toutes\"]'); s.value = 'ar'; s.dispatchEvent(new Event('change')); return 1;");
  v = await valeur();
  verifier('« Toutes les fiches » arabe : 28 fiches', (v.match(/^. — /gmu) || []).length >= 29, `${(v.match(/^. — /gmu) || []).length} titres`);
  verifier('le tableau grandit avec le texte (pas de barre de défilement)', await evaluer("const t = document.querySelector('#tableau'); return t.scrollHeight <= t.clientHeight + 4;"));
  verifier('pas de défilement horizontal', (await evaluer('return document.scrollingElement.scrollWidth;')) <= 420);
  verifier('calque aux mêmes mesures que la zone de texte', await evaluer("const a = document.querySelector('#tableau').getBoundingClientRect(), b = document.querySelector('.tableau-fond').getBoundingClientRect(); return ['top','left','width','height'].every((k) => Math.abs(a[k] - b[k]) < 1.5);"));

  // Lecture depuis le début (curseur au début).
  await evaluer("const t = document.querySelector('#tableau'); t.setSelectionRange(0, 0); document.querySelector('[data-cp=\"lire\"]').click(); return 1;");
  await attendre("document.querySelector('.tableau-fond mark')", 5000);
  const vus = [];
  for (let i = 0; i < 25 && vus.length < 4; i++) {
    const m = await evaluer("return document.querySelector('.tableau-fond mark')?.textContent ?? null;");
    if (m && m !== vus[vus.length - 1]) vus.push(m);
    if (i === 3) await capture('4-lecture');
    await pause(300);
  }
  verifier('lecture : surlignage qui avance (ب, puis la fiche de ح…)', vus.length >= 3, vus.join(' › '));
  verifier('lecture : le bouton devient « Arrêter »', /Arrêter/.test(await evaluer("return document.querySelector('[data-cp=\"lire\"]').textContent;")));
  // Le surlignage tombe sur le même texte que la zone (même position du début du texte surligné).
  verifier('surlignage aligné sur le texte', await evaluer(`
    const fond = document.querySelector('.tableau-fond'), t = document.querySelector('#tableau'), mark = fond.querySelector('mark');
    if (!mark) return false; const r = mark.getBoundingClientRect(), z = t.getBoundingClientRect();
    return r.top >= z.top - 1 && r.bottom <= z.bottom + 1 && r.left >= z.left - 1 && r.right <= z.right + 1;`));
  await evaluer("document.querySelector('[data-cp=\"lire\"]').click(); return 1;");
  await pause(200);
  verifier('« Arrêter » : plus de surlignage, curseur après la dernière unité lue', await evaluer("return !document.querySelector('.tableau-fond mark') && document.querySelector('#tableau').selectionStart > 0 && /Lire/.test(document.querySelector('[data-cp=\"lire\"]').textContent);"));

  // Le texte est gardé dans le navigateur.
  const avant = await valeur();
  await evaluer('location.reload(); return 1;');
  await pause(500);
  await attendre("document.querySelector('#tableau')", 15000);
  verifier('texte retrouvé après rechargement', (await valeur()) === avant);
  verifier('après rechargement : mode muet', /Muet/.test(await evaluer("return document.querySelector('[data-cp=\"mode\"]').textContent;")));
  await evaluer("const b = document.querySelector('[data-cp=\"effacer\"]'); b.click(); return 1;");
  verifier('Effacer : un premier clic demande confirmation', (await valeur()) === avant && /Confirmer/.test(await evaluer("return document.querySelector('[data-cp=\"effacer\"]').textContent;")));
  await evaluer("document.querySelector('[data-cp=\"effacer\"]').click(); return 1;");
  verifier('Effacer : le second clic vide le tableau', (await valeur()) === '');
  await evaluer("document.querySelector('a.retour').click(); return 1;");
  await attendre("location.hash === '#/sons' && document.querySelector('.son-carte')", 8000);
  verifier('← Tous les sons : retour à la liste, clavier fermé, préférence flottante rendue', await evaluer("return document.querySelector('.clavier-ar').hidden && !document.querySelector('.clavier-ar').classList.contains('ancre') && localStorage.getItem('clavierAncre') === null;"));
  await capture('5-liste-bouton');
}
