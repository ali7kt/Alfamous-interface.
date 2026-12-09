// Essai de bout en bout (9 déc. 2026) : champs de saisie bien visibles (contraste du bord, clair et sombre) ; clavier à
// l'écran : annuler, rétablir, effacer dans la barre du haut, « : » et « @ » partout ; chiffres arabes convertis.
export const titre = 'Champs contrastés ; clavier : annuler, rétablir, effacer, « : », « @ », chiffres';
export const options = { largeur: 390, hauteur: 844 };

export default async function (n) {
  const { aller, attendre, evaluer, verifier, capture, connecter, pause, cmd, clic, val } = n;
  const action = (a) => clic(`.clavier-ar [data-action="${a}"]`);
  const touche = (c) => clic(`.clavier-ar .clavier-bas [data-touche="${c}"]`);
  // Rapport de contraste (WCAG) entre le bord du champ et la couleur de fond derrière lui.
  const contraste = (sel) => evaluer(`const e = document.querySelector(${JSON.stringify(sel)});
    const rvb = (c) => (c.match(/[\\d.]+/g) || []).map(Number);
    const lum = (c) => { const [r, v, b] = rvb(c).map((x) => { x /= 255; return x <= .03928 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4; }); return .2126 * r + .7152 * v + .0722 * b; };
    let p = e.parentElement; while (p && /rgba\\(.*, 0\\)|transparent/.test(getComputedStyle(p).backgroundColor)) p = p.parentElement;
    const s = getComputedStyle(e); const a = lum(s.borderTopColor), b = lum(getComputedStyle(p || document.body).backgroundColor);
    return s.borderTopWidth === '2px' ? (Math.max(a, b) + .05) / (Math.min(a, b) + .05) : 0;`);

  await aller('#/');
  await connecter('membre@essai.local');
  await attendre("document.querySelector('.filtre-sourates')", 15000);
  for (const theme of ['clair', 'sombre']) {
    for (const [hash, sels, nom] of [['#/', ['#requete', '.filtre-sourates'], 'accueil'], ['#/articles', ['.art-recherche'], 'articles'],
      ['#/lexique/' + encodeURIComponent('أرض'), ['#lex-cle', 'form[data-com-form] textarea'], 'lexique'], ['#/note/nouvelle', ['input[name=titre]', '.zone-note'], 'note'],
      ['#/contact/nouveau', ['textarea[name=texte]'], 'contact']]) {
      await evaluer(`document.documentElement.dataset.theme = '${theme}'; document.activeElement?.blur(); location.hash = ${JSON.stringify(hash)}; return 1;`);
      await pause(400);
      for (const s of sels) {
        await attendre(`document.querySelector(${JSON.stringify(s)})`, 15000);
        await pause(250);
        await evaluer('document.activeElement?.blur(); return 1;');
        const c = await contraste(s);
        verifier(`${theme}, ${nom} : bord de ${s} visible (3:1 au moins)`, c >= 3, c.toFixed(2));
      }
      await pause(300);
      await capture(`champs-${theme}-${nom}`);
      verifier(`${theme}, ${nom} : pas de défilement horizontal`, await evaluer('return document.documentElement.scrollWidth <= innerWidth;'));
    }
  }
  await evaluer("document.documentElement.dataset.theme = 'clair'; return 1;");

  // Filtre des articles : redessiné à chaque frappe.
  await evaluer("location.hash = '#/articles'; return 1;");
  await attendre("document.querySelector('.art-recherche')", 15000);
  await pause(500);
  await clic('.avec-clavier:has(.art-recherche) .bouton-clavier');
  await pause(400);
  for (const p of ['arabe', 'latin', 'symboles', 'signes']) {
    if (p === 'latin') await action('alphabet');
    if (p === 'symboles' || p === 'signes') await clic(`.clavier-ar [data-vers="${p}"]`);
    await pause(150);
    verifier(`clavier, page ${p} : « : » et « @ » visibles, touches de 24 px au moins`, await evaluer(`return !document.querySelector('.clavier-ar [data-page="${p}"]').hidden && [':', '@'].every((c) => { const r = document.querySelector('.clavier-ar .clavier-bas [data-touche="' + c + '"]').getBoundingClientRect(); return r.width >= 24 && r.right <= innerWidth; });`));
    await capture(`clavier-${p}`);
  }
  verifier('plus de chiffres arabes sur le clavier', await evaluer("return !/[٠-٩]/.test(document.querySelector('.clavier-ar').textContent);"));
  verifier('barre du haut : tout tient dans le clavier', await evaluer("const k = document.querySelector('.clavier-ar').getBoundingClientRect(); return [...document.querySelectorAll('.clavier-titre button')].every((b) => { const r = b.getBoundingClientRect(); return r.width >= 30 && r.left >= k.left && r.right <= k.right; });"));
  await touche('@'); await pause(150); await touche(':'); await pause(150);
  verifier('« @ » puis « : » écrits', (await val('.art-recherche')) === '@:', await val('.art-recherche'));
  await action('annuler'); await pause(150);
  verifier('↶ dans un filtre', (await val('.art-recherche')) === '@', await val('.art-recherche'));
  await action('retablir'); await pause(150);
  verifier('↷ dans un filtre', (await val('.art-recherche')) === '@:', await val('.art-recherche'));
  await action('vider'); await pause(150);
  verifier('🗑 dans un filtre', (await val('.art-recherche')) === '');
  await cmd('Input.insertText', { text: '٣:١٤' }); await pause(200);
  verifier('٣:١٤ devient 3:14', (await val('.art-recherche')) === '3:14', await val('.art-recherche'));
  await action('vider'); await pause(150);
  await action('fermer');

  // Interprétation : même historique que la barre de l'éditeur commun.
  const champ = 'form[data-com-form] textarea';
  await evaluer(`location.hash = '#/lexique/' + encodeURIComponent('أرض'); return 1;`);
  await attendre(`document.querySelector('${champ}')`, 15000);
  await pause(500);
  await clic(`.avec-clavier:has(> textarea[name=texte]) .bouton-clavier`);
  await pause(300);
  await touche('@'); await pause(200);
  await action('vider');
  verifier('🗑 dans une interprétation', (await val(champ)) === '');
  await clic('form[data-com-form] [data-ed="annuler"]');
  verifier('↶ de la barre du texte remet ce que le clavier a effacé', (await val(champ)) === '@');
  await action('annuler');
  verifier('↶ du clavier', (await val(champ)) === '');
  await action('fermer');

  // Note (éditeur mis en forme).
  const zone = () => evaluer("return document.querySelector('.zone-note').innerText.trim();");
  await evaluer("location.hash = '#/note/nouvelle'; return 1;");
  await attendre("document.querySelector('.zone-note')", 15000);
  await pause(500);
  await evaluer("document.querySelector('.zone-note').focus(); return 1;");
  await cmd('Input.insertText', { text: 'abc' });
  await clic('.avec-clavier:has(> .zone-note) .bouton-clavier');
  await pause(400);
  await action('vider');
  verifier('🗑 dans une note', (await zone()) === '', await zone());
  await action('annuler');
  verifier('↶ dans une note', (await zone()) === 'abc', await zone());
  await evaluer("const d = new DataTransfer(); d.setData('text/plain', '٢:٢٥٥'); document.querySelector('.zone-note').dispatchEvent(new ClipboardEvent('paste', { clipboardData: d, bubbles: true, cancelable: true })); return 1;");
  await pause(200);
  verifier('note : chiffres arabes collés convertis', /2:255/.test(await zone()), await zone());
  await capture('clavier-note');
}
