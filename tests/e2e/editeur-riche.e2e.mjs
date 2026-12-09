// Essai de bout en bout (9 déc. 2026) : éditeur commun des Notes et des Articles (historique, collage, icônes), contexte
// d'une note, dossier pour Claude, copie de secours, transformation en article.
export const titre = 'Éditeur commun Notes / Articles : historique, contexte, dossier, transformer en article';
export const options = { largeur: 390, hauteur: 844 };

const PNG1 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

export default async function (n) {
  const { aller, attendre, evaluer, verifier, capture, connecter, pause, cmd, clic, texte } = n;
  let Z = '.zone-note';
  const html = () => evaluer(`return document.querySelector('${Z}').innerHTML;`);
  const ecrit = () => evaluer(`return document.querySelector('${Z}').innerText.trim();`);
  const action = (a) => clic(`.barre-ed [data-action="${a}"]`);
  const aLaFin = () => evaluer(`const z = document.querySelector('${Z}'); z.focus(); const r = document.createRange(); r.selectNodeContents(z); r.collapse(false); const s = getSelection(); s.removeAllRanges(); s.addRange(r); return 1;`);
  const coller = (code) => evaluer(`const z = document.querySelector('${Z}'); const dt = new DataTransfer(); ${code}
    z.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true })); return 1;`);
  const touche = (key, code) => cmd('Input.dispatchKeyEvent', { type: 'keyDown', key, code, modifiers: 2, windowsVirtualKeyCode: key.toUpperCase().charCodeAt(0) });
  const iconesHorsTexte = () => evaluer(`const z = document.querySelector('${Z}'); const b = z.parentElement.querySelectorAll('.bouton-clavier, .bouton-aide'); const t = z.getBoundingClientRect().top;
    return b.length === 2 && [...b].every((x) => x.getBoundingClientRect().bottom <= t + 1);`);

  await aller('#/');
  await connecter('modo@essai.local');
  await aller('#/note/nouvelle');
  await attendre("document.querySelector('#editeur[data-pret] .zone-note')", 15000);
  await pause(400);
  verifier('note : ampoule et clavier au-dessus du texte', await iconesHorsTexte());
  verifier('note : pas de défilement horizontal', await evaluer('return document.documentElement.scrollWidth <= 390;'));

  // ---------- Historique ----------
  await aLaFin();
  await cmd('Input.insertText', { text: 'Un mot' });
  await pause(900);
  await coller("dt.setData('text/html', '<p>Collé <b>gras</b></p><ul><li>un</li></ul>'); dt.setData('text/plain', 'Collé');");
  await pause(200);
  verifier('collage mis en forme', /<b>gras<\/b>/.test(await html()) && /<li>un<\/li>/.test(await html()), await html());
  await action('annuler');
  verifier('↶ défait le collage entier', (await ecrit()) === 'Un mot', await ecrit());
  await action('retablir');
  verifier('↷ le refait', /gras/.test(await ecrit()));
  await action('effacer');
  verifier('🗑 tout effacer', (await ecrit()) === '');
  await touche('z', 'KeyZ'); await pause(150);
  verifier('Ctrl+Z remet le texte', /Un mot[\s\S]*gras/.test(await ecrit()), await ecrit());
  await touche('y', 'KeyY'); await pause(150);
  verifier('Ctrl+Y', (await ecrit()) === '');
  await clic('.avec-clavier:has(> .zone-note) .bouton-clavier');
  await pause(300);
  await clic('.clavier-ar [data-action="annuler"]');
  verifier('clavier : ↶, même historique que la barre', /gras/.test(await ecrit()));
  await clic('.clavier-ar [data-action="fermer"]');
  await pause(200);

  // Blocs au milieu d'un paragraphe : il est coupé au curseur.
  await evaluer(`const z = document.querySelector('${Z}'); z.innerHTML = '<p>avant apres</p>'; z.focus(); getSelection().collapse(z.querySelector('p').firstChild, 6); z.dispatchEvent(new KeyboardEvent('keyup')); z.dispatchEvent(new Event('input', { bubbles: true })); return 1;`);
  await coller("dt.setData('text/html', '<p>A</p><p>B</p>');");
  await pause(150);
  verifier('blocs collés au milieu : paragraphe coupé, rien d’imbriqué', (await html()).replace(/\s*<\/p>/g, '</p>') === '<p>avant</p><p>A</p><p>B</p><p>apres</p>', await html());

  // Mention.
  await aLaFin();
  await action('mention');
  await cmd('Input.insertText', { text: 'Adm' });
  await pause(900);
  verifier('@ : membres proposés dans la note', await evaluer("return [...document.querySelectorAll('.mention-liste li')].some((li) => /Admin Essai/.test(li.textContent));"));
  await cmd('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 });
  await pause(200);
  verifier('@ : nom inséré', /@Admin Essai/.test(await ecrit()), await ecrit());

  // Image (pour la copie vers l'article).
  await aLaFin();
  await coller(`dt.setData('text/html', '<p>Image <img src="data:image/png;base64,${PNG1}"></p>'); dt.setData('text/plain', 'Image');`);
  await attendre("/notes%2F/.test(document.querySelector('.zone-note img')?.src || '')", 20000);

  // ---------- Copie de secours ----------
  await evaluer("const t = document.querySelector('#editeur').titre; t.value = 'Essai éditeur'; t.dispatchEvent(new Event('input', { bubbles: true })); return 1;");
  await pause(1900);
  await aller('#/');
  await aller('#/note/nouvelle');
  await cmd('Page.reload');
  await attendre("document.querySelector('[data-copie=reprendre]') && document.querySelector('#editeur[data-pret]')", 20000);
  await pause(300);
  await clic('[data-copie="reprendre"]');
  verifier('copie de secours reprise', /Admin Essai/.test(await ecrit()) && (await evaluer("return document.querySelector('#editeur').titre.value;")) === 'Essai éditeur');

  // ---------- Contexte ----------
  const sections = await evaluer("return [...document.querySelectorAll('aside.contexte [data-sec]')].map((x) => x.dataset.sec).join(' ');");
  verifier('contexte d’une note : sections', sections === 'versets racines lexique sources verification recherches', sections);
  await evaluer("const c = document.querySelector('[data-ajout=versets]'); c.value = '112:1'; document.querySelector('[data-ajout-ok=versets]').click(); return 1;");
  await attendre("document.querySelector('aside.contexte .ctx-item .ref')", 8000);
  verifier('contexte : pas de case « cité »', !(await evaluer("return !!document.querySelector('aside.contexte [data-cite]');")));
  await clic('[data-inserer-v="0"]');
  await attendre("document.querySelector('.zone-note .verset-bloc')", 8000);
  await evaluer("document.querySelector('aside.contexte [data-sec=verification]').open = true; document.querySelector('[data-ajout=verification]').value = 'secret à vérifier'; document.querySelector('[data-ajout-ok=verification]').click(); return 1;");
  await pause(200);
  await capture('er1-note');

  await clic('[data-note="article"]');
  verifier('transformer : la note doit d’abord être enregistrée', /Enregistrez d'abord/.test(await texte('#editeur .form-msg')), await texte('#editeur .form-msg'));
  await clic('[data-note="publier"]');
  await attendre("/^#\\/fil\\//.test(location.hash) && document.querySelector('.note-riche')", 20000);
  const id = await evaluer("return location.hash.split('/')[2];");
  const lisible = () => evaluer(`const m = await import(location.origin + '/js/firebase.js'); const { db, F } = await m.firebase(); try { return (await F.getDocFromServer(F.doc(db, 'notes/${id}/atelier/contexte'))).exists(); } catch { return false; }`);
  verifier('contexte enregistré, lu par l’auteur', await lisible());
  verifier('contexte absent du fil publié', !(await evaluer("return /secret à vérifier/.test(document.body.innerText);")));
  await connecter('admin@essai.local');
  await pause(800);
  verifier('contexte illisible pour un autre, même admin', !(await lisible()));
  await connecter('modo@essai.local');
  await pause(800);

  // ---------- Dossier et article ----------
  await evaluer(`location.hash = '#/fil/${id}'; return 1;`);
  await attendre(`document.querySelector('.message-fil a[href="#/note/${id}"]')`, 15000);
  await evaluer(`document.querySelector('.message-fil a[href="#/note/${id}"]').click(); return 1;`);
  await attendre("document.querySelector('#editeur[data-pret]') && document.querySelector('aside.contexte .ctx-item .ref')", 15000);
  verifier('contexte relu à l’ouverture', /secret à vérifier/.test(await texte('aside.contexte')));
  await clic('[data-note="dossier"]');
  await attendre("document.querySelector('#fenetre .dossier')", 15000);
  const dossier = await evaluer("return document.querySelector('#fenetre .dossier').value;");
  verifier('dossier : note, verset copié, vérification, sans adresse d’image', /## Note actuelle/.test(dossier) && /### 112:1/.test(dossier) && /secret à vérifier/.test(dossier) && /\[image\]/.test(dossier) && !/notes%2F|Famille/.test(dossier), dossier.slice(0, 300));
  await clic('#fenetre [data-fermer]');
  await clic('[data-note="article"]');
  await attendre("document.querySelector('#fenetre [data-article-ok]')", 5000);
  await evaluer("document.querySelector('#fenetre [name=famille]').value = 'reflexions'; return 1;");
  await capture('er2-transformer');
  await clic('#fenetre [data-article-ok]');
  await attendre("/^#\\/article\\/.+\\/modifier$/.test(location.hash) && document.querySelector('.editeur-article')", 25000);
  Z = '.editeur-article .zone-ed[contenteditable]';
  await pause(500);
  const art = await evaluer(`const f = document.querySelector('.editeur-article'); const img = f.querySelector('.zone-ed img'); return { titre: f.titre.value, famille: f.famille.value, texte: f.querySelector('.zone-ed').innerText, img: img?.getAttribute('src') || '', ctx: document.querySelector('aside.contexte').textContent };`);
  verifier('article : titre, famille, texte', art.titre === 'Essai éditeur' && art.famille === 'reflexions' && /Admin Essai/.test(art.texte), JSON.stringify(art).slice(0, 300));
  verifier('article : image recopiée chez l’article', /articles%2F/.test(art.img), art.img);
  verifier('article : contexte et note liée', /112:1/.test(art.ctx) && /secret à vérifier/.test(art.ctx) && /Essai éditeur/.test(art.ctx));
  verifier('la note existe toujours', await evaluer(`const m = await import(location.origin + '/js/firebase.js'); const { db, F } = await m.firebase(); const s = await F.getDocFromServer(F.doc(db, 'notes/${id}')); return s.exists() && s.data().publie && s.data().titre === 'Essai éditeur' && /notes%2F/.test(s.data().html);`));

  // ---------- Article : icônes, barre, mode HTML ----------
  verifier('article : ampoule et clavier au-dessus du texte', await iconesHorsTexte());
  verifier('article : plus de barre Copier / Effacer sous le code caché', !(await evaluer("return !!document.querySelector('.editeur-article .outils-champ');")));
  verifier('article : pas de défilement horizontal', await evaluer('return document.documentElement.scrollWidth <= 390;'));
  await capture('er3-article');
  const avant = await ecrit();
  await clic('[data-mode="html"]');
  verifier('mode HTML : pas d’icône sur le code', await evaluer("return [...document.querySelectorAll('.avec-clavier:has(> .zone-ed[contenteditable]) > button')].every((b) => b.getBoundingClientRect().height === 0);"));
  await action('effacer');
  verifier('mode HTML : 🗑 vide le code affiché', (await evaluer("return document.querySelector('.zone-html').value;")) === '');
  await action('annuler');
  verifier('mode HTML : ↶ remet le code', /Admin Essai/.test(await evaluer("return document.querySelector('.zone-html').value;")));
  await evaluer("const c = document.querySelector('.zone-html'); c.value += '<p>ajout html</p>'; c.dispatchEvent(new Event('input', { bubbles: true })); return 1;");
  await clic('[data-mode="visuel"]');
  verifier('retour Visuel : code repris', /ajout html/.test(await ecrit()));
  await action('annuler');
  verifier('↶ défait le changement fait en HTML', !/ajout html/.test(await ecrit()) && (await ecrit()) === avant, await ecrit());
  // Verset : annulable d'un coup.
  await aLaFin();
  await evaluer(`document.querySelector('${Z}').dispatchEvent(new KeyboardEvent('keyup')); return 1;`);
  await action('verset');
  await attendre("document.querySelector('[data-verset-form]')", 5000);
  await evaluer("const f = document.querySelector('[data-verset-form]'); f.ref.value = '19:26'; f.requestSubmit(); return 1;");
  await attendre(`document.querySelector('${Z} .verset-bloc[data-ref="19:26"]')`, 8000);
  await action('annuler');
  verifier('article : ↶ retire le verset inséré', !(await evaluer(`return !!document.querySelector('${Z} .verset-bloc[data-ref="19:26"]');`)));
  await clic('[data-act="enregistrer"]');
  await attendre("/enregistré/i.test(document.querySelector('.editeur-article .form-msg')?.textContent || '')", 15000);
  verifier('article : brouillon enregistré', true);

  // Grand écran.
  await cmd('Emulation.setDeviceMetricsOverride', { width: 1200, height: 850, deviceScaleFactor: 1, mobile: false });
  await pause(300);
  await evaluer('scrollTo(0, 0); return 1;');
  await capture('er4-article-large');
  await evaluer(`location.hash = '#/note/${id}'; return 1;`);
  await attendre("document.querySelector('#editeur[data-pret]')", 15000);
  await pause(400);
  await capture('er5-note-large');
}
