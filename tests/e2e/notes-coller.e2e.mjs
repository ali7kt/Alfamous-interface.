// Essai de bout en bout : notes riches, coller tout le presse-papiers (chantier C, 8 déc. 2026,
// docs/maquettes/notes-coller.html). Membre : collage HTML (gras, liste, tableau, image data:, image de Word illisible),
// collage d'une grande image (réduite à 1600 px), d'un PDF (pièce jointe) ; enregistrer, publier ; le fil montre la mise
// en forme, l'image et la pièce ; visiteur : image et pièce lisibles ; retrait d'une pièce → fichier effacé de Storage.
export const titre = 'Notes : coller tout (HTML, tableau, images réduites, pièce jointe), publier, effacer le retiré';
export const options = { largeur: 1100 };

const PNG1 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

export default async function (n) {
  const { evaluer, attendre, capture, verifier, aller, connecter, pause, cmd } = n;
  const texteDe = (sel) => evaluer(`return document.querySelector(${JSON.stringify(sel)})?.textContent || '';`);
  // Collage simulé : un ClipboardEvent porteur d'un DataTransfer (HTML, texte, fichiers créés dans la page).
  const coller = (code) => evaluer(`const z = document.querySelector('.zone-note'); z.focus();
    const r = document.createRange(); r.selectNodeContents(z); r.collapse(false); const s = getSelection(); s.removeAllRanges(); s.addRange(r);
    const dt = new DataTransfer(); ${code}
    z.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true })); return 1;`);

  await aller('#/');
  await connecter('membre@essai.local');
  await aller('#/note/nouvelle');
  await attendre("document.querySelector('#editeur[data-pret] .zone-note') && document.querySelector('.barre-note')", 15000);
  verifier('éditeur : zone mise en forme, barre (Image, Joindre)', /Joindre/.test(await texteDe('.barre-note')));

  // 1. HTML d'une page ou de Word : gras, liste, tableau, couleur (retirée), image data: (recopiée), image Word (illisible).
  const HTML = `<p style="color:red;font-family:Comic Sans MS">Le mot <b>aḥad</b> dans 112:2</p><ul><li>un</li><li>unique</li></ul>
    <table><tr><th>Racine</th><th>Occ.</th></tr><tr><td>أحد</td><td>85</td></tr></table>
    <p><img src="data:image/png;base64,${PNG1}"></p><p><img src="file:///C:/Temp/msohtml1/image001.png"></p><script>alert(1)</script>`;
  await coller(`dt.setData('text/html', ${JSON.stringify(HTML)}); dt.setData('text/plain', 'Le mot aḥad');`);
  await attendre("/Collé :/.test(document.querySelector('#editeur .form-msg').textContent)", 20000);
  const bilan = await texteDe('#editeur .form-msg');
  verifier('bilan : 1 image, 1 tableau ; 1 image de Word illisible', /1 image, 1 tableau/.test(bilan) && /1 image n'a pas pu être lue/.test(bilan), bilan);
  const zone = await evaluer(`const z = document.querySelector('.zone-note'); return { b: !!z.querySelector('b'), li: z.querySelectorAll('li').length,
    table: !!z.querySelector('table'), img: [...z.querySelectorAll('img')].map((i) => i.getAttribute('src')), style: z.innerHTML.includes('color'), script: z.innerHTML.includes('script') };`);
  verifier('collage HTML : gras, liste, tableau gardés ; couleur et script retirés', zone.b && zone.li === 2 && zone.table && !zone.style && !zone.script, JSON.stringify(zone));
  verifier('image data: recopiée dans Storage (notes/<uid>/<note>/images/)', zone.img.length === 1 && /\/o\/notes%2F[^%]+%2F[^%]+%2Fimages%2F/.test(zone.img[0]), zone.img.join(' '));

  // 2. Grande image (3000 × 1000) collée seule : réduite à 1600 px.
  await coller(`const c = document.createElement('canvas'); c.width = 3000; c.height = 1000; const g = c.getContext('2d'); g.fillStyle = '#36c'; g.fillRect(0, 0, 3000, 1000);
    const blob = await new Promise((ok) => c.toBlob(ok, 'image/png')); dt.items.add(new File([blob], 'grande.png', { type: 'image/png' }));`);
  await attendre("document.querySelectorAll('.zone-note img').length === 2 && !document.querySelector('.img-envoi')", 20000);
  const largeur = await evaluer(`const i = document.querySelectorAll('.zone-note img')[1]; await i.decode().catch(() => null); return i.naturalWidth;`);
  verifier('grande image réduite à 1600 px', largeur === 1600, String(largeur));

  // 3. Un PDF collé : pièce jointe.
  await coller(`dt.items.add(new File([new Uint8Array([37, 80, 68, 70, 45])], 'Lisan-ahad.pdf', { type: 'application/pdf' }));`);
  await attendre("/Lisan-ahad\\.pdf/.test(document.querySelector('.pieces-note')?.textContent || '')", 20000);
  verifier('PDF collé : pièce jointe listée', /1 fichier joint/.test(await texteDe('#editeur .form-msg')));
  // 4. Un fichier HTML : refusé avec un message.
  await coller(`dt.items.add(new File(['<p>x</p>'], 'page.html', { type: 'text/html' }));`);
  await attendre("/ne peuvent pas être joints/.test(document.querySelector('#editeur .form-msg').textContent)", 10000);
  verifier('fichier HTML : refusé, message clair', true);
  await capture('notes1-editeur');

  // Enregistrer puis publier.
  await evaluer("document.querySelector('#editeur').titre.value = 'Le mot aḥad (essai collé)'; document.querySelector('[data-note=publier]').click(); return 1;");
  await attendre("/^#\\/fil\\//.test(location.hash) && document.querySelector('.note-riche')", 20000);
  const fil = await evaluer(`const c = document.querySelector('.note-riche'); return { b: !!c.querySelector('b'), table: !!c.querySelector('table'), imgs: c.querySelectorAll('img').length,
    renvoi: !!c.querySelector('a[href*="112"]'), piece: !!document.querySelector('.message-fil .pieces a') };`);
  verifier('fil : mise en forme, tableau, 2 images, renvoi 112:2 en lien, pièce jointe', fil.b && fil.table && fil.imgs === 2 && fil.renvoi && fil.piece, JSON.stringify(fil));
  const idFil = await evaluer("return location.hash.split('/')[2];");
  await capture('notes2-fil');

  // Visiteur : images et pièce lisibles (note publiée).
  const urlPiece = await evaluer("return document.querySelector('.message-fil .pieces a').href;");
  await evaluer("const m = await import(location.origin + '/js/firebase.js'); const { auth, A } = await m.firebase(); await A.signOut(auth); return 1;");
  await pause(800);
  await aller(`#/fil/${idFil}`);
  await attendre("document.querySelector('.note-riche img')", 15000);
  const vu = await evaluer(`const i = [...document.querySelectorAll('.note-riche img')]; await Promise.all(i.map((x) => x.decode().catch(() => null))); return i.every((x) => x.naturalWidth > 0);`);
  verifier('visiteur : images du fil publié affichées', vu);
  verifier('visiteur : pièce jointe téléchargeable', await evaluer(`return (await fetch(${JSON.stringify(urlPiece)})).ok;`));

  // Retirer la pièce : fichier effacé de Storage à l'enregistrement.
  await connecter('membre@essai.local');
  await aller(`#/fil/${idFil}`);
  // Session prête quand le fil montre « Modifier » (sinon l'éditeur renverrait au fil).
  await attendre(`document.querySelector('.message-fil a[href="#/note/${idFil}"]')`, 15000);
  await evaluer(`document.querySelector('.message-fil a[href="#/note/${idFil}"]').click(); return 1;`);
  await attendre("document.querySelector('[data-piece-retirer]')", 15000);
  await evaluer("document.querySelector('[data-piece-retirer]').click(); document.querySelector('[data-note=enregistrer]').click(); return 1;");
  await attendre("/Enregistré/.test(document.querySelector('#editeur .form-msg')?.textContent || '')", 20000);
  await pause(800);
  verifier('pièce retirée : fichier effacé de Storage', await evaluer(`return (await fetch(${JSON.stringify(urlPiece)})).status === 404;`));
  verifier('pièce retirée : plus listée', !(await evaluer("return !!document.querySelector('.pieces-note li');")));

  // Mes Notes : le filtre trouve un mot du texte collé.
  await aller('#/notes');
  await attendre("document.querySelector('.filtre-notes')", 15000);
  await evaluer("const c = document.querySelector('.filtre-notes'); c.value = 'unique'; c.dispatchEvent(new Event('input', { bubbles: true })); return 1;");
  await pause(300);
  verifier('Mes Notes : filtre sur le texte collé', /essai collé/.test(await texteDe('.liste-fils')));

  // iPhone (390 px) : barre d'outils et zone dans l'écran, sans défilement horizontal.
  await cmd('Emulation.setDeviceMetricsOverride', { width: 390, height: 800, deviceScaleFactor: 2, mobile: true });
  await aller('#/note/nouvelle');
  await attendre("document.querySelector('#editeur[data-pret] .zone-note')", 15000);
  const tel = await evaluer(`const b = document.querySelector('.barre-note').getBoundingClientRect(); const z = document.querySelector('.zone-note').getBoundingClientRect();
    return [b.right <= innerWidth, z.right <= innerWidth, document.documentElement.scrollWidth <= innerWidth];`);
  verifier("iPhone 390 px : barre et zone dans l'écran", tel.every(Boolean), JSON.stringify(tel));
  await capture('notes3-iphone');
  await cmd('Emulation.clearDeviceMetricsOverride', {});
}
