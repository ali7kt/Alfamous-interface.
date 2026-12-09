// Tests du clavier arabe à l'écran (npm test) : champs équipés, frappe, effacement, page chiffres et symboles,
// masquage puis retour du clavier du système (inputmode).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

const dom = new JSDOM(`<!DOCTYPE html><body>
  <form id="f" class="recherche"><div class="champ"><input id="requete" type="text" dir="auto"></div></form>
  <input id="fr" type="text">
  <input id="ar" type="text" dir="auto" inputmode="text" maxlength="5">
  <input id="mail" type="email" dir="auto">
  <textarea id="com"></textarea>
  <textarea id="code" spellcheck="false"></textarea>
  <input id="sanstype">
  <input id="case" type="checkbox">
  <div id="ed" contenteditable="true"></div>
  <div class="lecteur"><input id="lect" type="text" dir="auto"></div>
</body>`, { pretendToBeVisual: true });
for (const k of ['window', 'document', 'Event', 'KeyboardEvent', 'HTMLElement']) globalThis[k] = dom.window[k];
const mod = await import('../src/js/clavier.js');
const { accepteClavier, inserer, effacerArriere, equiperClavier, ouvrir, fermer, RANGEES, SYMBOLES } = mod;
const $ = (s) => document.querySelector(s);

test('champs équipés : tous les champs texte, zones de texte et éditeur', () => {
  assert.equal(accepteClavier($('#requete')), true);
  assert.equal(accepteClavier($('#ar')), true);
  assert.equal(accepteClavier($('#com')), true);
  assert.equal(accepteClavier($('#fr')), true, 'champ texte sans dir=auto');
  assert.equal(accepteClavier($('#sanstype')), true, 'input sans type = texte');
  assert.equal(accepteClavier($('#ed')), true, "éditeur d'article");
  assert.equal(accepteClavier($('#case')), false, 'case à cocher');
  assert.equal(accepteClavier($('#mail')), false, 'courriel');
  assert.equal(accepteClavier($('#code')), false, 'code HTML (spellcheck=false)');
  assert.equal(accepteClavier($('#lect')), false, 'lecteur audio');
});

test('frappe à la place de la sélection, maxlength respecté, effacement', () => {
  const c = $('#ar');
  let saisies = 0;
  c.addEventListener('input', () => { saisies++; });
  c.value = 'رحم'; c.setSelectionRange(1, 2);
  assert.equal(inserer(c, 'ك'), true);
  assert.equal(c.value, 'ركم');
  assert.equal(c.selectionStart, 2);
  assert.equal(inserer(c, 'تب'), true);
  assert.equal(inserer(c, 'ب'), false, 'maxlength 5');
  assert.equal(c.value, 'ركتبم');
  c.setSelectionRange(5, 5);
  assert.equal(effacerArriere(c), true);
  assert.equal(c.value, 'ركتب');
  c.setSelectionRange(0, 0);
  assert.equal(effacerArriere(c), false);
  assert.equal(saisies, 3);
});

test('ouvrir masque le clavier du système ; fermer remet l\'inputmode d\'avant', () => {
  for (const el of document.querySelectorAll('input, textarea')) equiperClavier(el);
  const ar = $('#ar'); const req = $('#requete');
  assert.ok(req.parentElement.querySelector('.bouton-clavier'), 'icône dans le champ de recherche');
  assert.ok(ar.parentElement.classList.contains('avec-clavier'), 'icône collée au champ');
  assert.equal($('#case').parentElement, document.body, 'champ non équipé intact');
  assert.ok($('#com').parentElement.classList.contains('zone'), 'zone de texte : icône collée');

  ouvrir(ar);
  assert.equal(ar.getAttribute('inputmode'), 'none');
  assert.equal(document.activeElement, ar);
  assert.equal($('.clavier-ar').hidden, false);
  assert.equal([...RANGEES, ...SYMBOLES].every((r) => r.length === 12), true);
  for (const c of '0123456789:-(){}|[]\\=*') assert.ok(SYMBOLES.flat().includes(c), `symbole ${c}`);

  ouvrir(req); // passage à un autre champ
  assert.equal(ar.getAttribute('inputmode'), 'text', 'inputmode d\'origine remis');
  assert.equal(req.getAttribute('inputmode'), 'none');

  req.value = '';
  $('.clavier-ar [data-touche="ر"]').click();
  $('.clavier-ar [data-touche="ح"]').click();
  $('.clavier-ar [data-action="page"]').click();
  assert.equal($('.clavier-ar [data-page="symboles"]').hidden, false, 'page chiffres et symboles');
  $('.clavier-ar [data-touche="2"]').click();
  $('.clavier-ar [data-touche=":"]').click();
  assert.equal(req.value, 'رح2:');

  $('.clavier-ar [data-action="fermer"]').click();
  assert.equal(req.hasAttribute('inputmode'), false, 'attribut absent avant : retiré');
  assert.equal($('.clavier-ar').hidden, true);
  assert.equal(document.activeElement, req, 'le champ reprend le focus (clavier du système)');
  fermer();
});

test('clavier compact : trois pages de trois rangées ; ancrer / détacher', () => {
  const { SIGNES: signes } = mod;
  assert.equal(signes.length, 3);
  assert.equal(signes.every((r) => r.length === 12), true);
  ouvrir($('#ar'));
  const p = $('.clavier-ar');
  const versSignes = p.querySelector('[data-vers="signes"]');
  versSignes.click();
  assert.equal(p.querySelector('[data-page="signes"]').hidden, false);
  assert.equal(versSignes.textContent, 'أبج', 'le même bouton ramène aux lettres');
  versSignes.click();
  assert.equal(p.querySelector('[data-page="arabe"]').hidden, false);
  const ancre = p.classList.contains('ancre');
  p.querySelector('[data-action="ancrer"]').click();
  assert.equal(p.classList.contains('ancre'), !ancre);
  p.querySelector('[data-action="ancrer"]').click();
  assert.equal(p.classList.contains('ancre'), ancre);
  fermer(false);
  assert.equal(p.hidden, true);
});

test('clavier latin et bouton de conversion (translittération dans les deux sens)', () => {
  const { LATIN, convertir } = mod;
  assert.equal(LATIN.every((r) => r.length === 12), true);
  const c = $('#fr');
  ouvrir(c);
  const p = $('.clavier-ar');
  const alpha = p.querySelector('[data-action="alphabet"]');
  const conv = p.querySelector('[data-action="convertir"]');
  assert.equal(alpha.textContent, 'abc');
  assert.equal(conv.textContent, 'ع→a');
  alpha.click();
  assert.equal(p.querySelector('[data-page="latin"]').hidden, false, 'page latine');
  assert.equal(p.querySelector('.clavier-nom').textContent, 'Clavier latin');
  assert.equal(p.querySelector('[data-page="latin"] [data-touche="q"] small').textContent, 'ق', 'rappel de la lettre arabe');
  assert.equal(alpha.textContent, 'أبج');
  assert.equal(conv.textContent, 'a→ع');
  // La page des signes ramène aux lettres latines.
  const versSignes = p.querySelector('[data-vers="signes"]');
  versSignes.click();
  assert.equal(versSignes.textContent, 'abc');
  versSignes.click();
  assert.equal(p.querySelector('[data-page="latin"]').hidden, false);

  c.value = '';
  for (const t of 'ktab') p.querySelector(`[data-page="latin"] [data-touche="${t}"]`).click();
  assert.equal(c.value, 'ktab');
  conv.click();
  assert.equal(c.value, 'كتاب', 'latin → arabe');
  assert.equal(p.querySelector('[data-page="arabe"]').hidden, false, 'le clavier passe en arabe');
  conv.click();
  assert.equal(c.value, 'ktAb', 'arabe → latin');
  assert.equal(p.querySelector('[data-page="latin"]').hidden, false, 'le clavier repasse en latin');

  // La langue du texte visé décide du sens (pas le mode du clavier) ; jamais tout le champ.
  c.value = 'chms wa qmr';
  c.setSelectionRange(0, 4);
  assert.equal(convertir(c), 'arabe', 'sélection latine → arabe');
  assert.equal(c.value, 'شمس wa qmr');
  c.setSelectionRange(0, 3);
  assert.equal(convertir(c), 'latin', 'sélection arabe → latin');
  assert.equal(c.value, 'chms wa qmr');
  // Sans sélection : seulement le mot qui touche le curseur (dedans, au début, à la fin).
  c.value = 'le mot ktab et qlm ici';
  c.setSelectionRange(9, 9); // dans « ktab »
  assert.equal(convertir(c), 'arabe');
  assert.equal(c.value, 'le mot كتاب et qlm ici');
  c.setSelectionRange(15, 15); // au début de « qlm » : marche même si le clavier est passé en arabe entre-temps
  conv.click();
  assert.equal(c.value, 'le mot كتاب et قلم ici');
  c.setSelectionRange(11, 11); // à la fin de « كتاب »
  conv.click();
  assert.equal(c.value, 'le mot ktAb et قلم ici');
  assert.equal(p.querySelector('.clavier-nom').textContent, 'Clavier latin', 'clavier dans la langue du mot converti');
  c.value = 'ab  cd';
  c.setSelectionRange(3, 3); // entre deux espaces : collé à aucun mot
  assert.equal(convertir(c), null);
  assert.equal(c.value, 'ab  cd', 'rien ne bouge');
  assert.deepEqual(mod.bornesMot('ab cd', 2), [0, 2]);
  assert.deepEqual(mod.bornesMot('ab cd', 3), [3, 5]);
  c.value = '2:255';
  c.setSelectionRange(0, 0);
  assert.equal(convertir(c), null, 'pas de lettres : rien à convertir');
  assert.equal(mod.langueTexte('kitāb'), 'latin');
  assert.equal(mod.langueTexte('كتاب'), 'arabe');
  assert.equal(mod.langueTexte('كتاب ab'), 'arabe', 'lettres majoritaires');

  // Le clavier suit la langue du mot visé par le curseur.
  c.value = 'qalam قلم';
  c.setSelectionRange(8, 8);
  mod.suivreLangue();
  assert.equal(p.querySelector('[data-page="arabe"]').hidden, false, 'curseur sur un mot arabe : clavier arabe');
  c.setSelectionRange(2, 2);
  mod.suivreLangue();
  assert.equal(p.querySelector('[data-page="latin"]').hidden, false, 'curseur sur un mot latin : clavier latin');
  p.querySelector('[data-vers="symboles"]').click();
  c.setSelectionRange(8, 8);
  mod.suivreLangue();
  assert.equal(p.querySelector('[data-page="symboles"]').hidden, false, 'page des symboles gardée');
  assert.equal(p.querySelector('.clavier-nom').textContent, 'Clavier arabe');
  p.querySelector('[data-vers="symboles"]').click();
  assert.equal(p.querySelector('[data-page="arabe"]').hidden, false, 'retour aux lettres arabes');
  c.value = '';
  fermer(false);
});

test('champ redessiné à chaque frappe (filtre des Articles) : le clavier reste ouvert et suit le nouveau champ', async () => {
  mod.initClavier();
  const zone = document.createElement('div');
  document.body.append(zone);
  const dessiner = (valeur) => {
    zone.innerHTML = `<input class="art-recherche" type="search" value="${valeur}">`;
    const champ = zone.querySelector('input');
    champ.addEventListener('input', () => { const v = champ.value; const pos = champ.selectionStart; dessiner(v); const c = zone.querySelector('input'); c.focus(); c.setSelectionRange(pos, pos); });
    return champ;
  };
  const premier = dessiner('');
  equiperClavier(premier);
  ouvrir(premier);
  $('.clavier-ar [data-touche="ر"]').click();
  $('.clavier-ar [data-touche="ح"]').click();
  await new Promise((r) => setTimeout(r, 10));
  const actuel = zone.querySelector('input');
  assert.notEqual(actuel, premier, 'le champ a bien été remplacé');
  assert.equal(actuel.value, 'رح', 'les deux lettres sont dans le nouveau champ');
  assert.equal($('.clavier-ar').hidden, false, 'le clavier reste ouvert');
  assert.equal(actuel.getAttribute('inputmode'), 'none', 'clavier du système toujours masqué');
  assert.equal(actuel.parentElement.querySelector('.bouton-clavier')?.getAttribute('aria-pressed'), 'true');
  $('.clavier-ar [data-action="fermer"]').click();
  assert.equal(zone.querySelector('input').hasAttribute('inputmode'), false, 'inputmode rendu à la fermeture');
  zone.remove();
});

test('événement « clavier-touche » : un écran peut prendre une touche à sa charge (clavier parlant)', () => {
  const com = $('#com');
  equiperClavier(com);
  ouvrir(com);
  com.value = '';
  const vues = [];
  const prendre = (e) => { vues.push(e.detail.texte); if (e.detail.texte === 'ب') e.preventDefault(); };
  com.addEventListener('clavier-touche', prendre);
  $('.clavier-ar [data-touche="ب"]').click();
  $('.clavier-ar [data-touche="ت"]').click();
  com.removeEventListener('clavier-touche', prendre);
  assert.deepEqual(vues, ['ب', 'ت']);
  assert.equal(com.value, 'ت', 'ب pris par l\'écran, ت écrit');
  fermer(false);
});

test('champ dans une fenêtre (dialog) : le clavier s\'installe dans la fenêtre, puis revient dans la page à la fermeture', () => {
  const dlg = document.createElement('dialog');
  dlg.setAttribute('open', '');
  dlg.innerHTML = '<input id="dans-fenetre" type="text">';
  document.body.append(dlg);
  const champ = dlg.querySelector('input');
  equiperClavier(champ);
  ouvrir(champ);
  const panneau = document.querySelector('.clavier-ar');
  assert.equal(panneau.parentElement, dlg, 'clavier dans la fenêtre (devant et cliquable)');
  champ.value = '';
  panneau.querySelector('[data-touche="ب"]').click();
  assert.equal(champ.value, 'ب');
  dlg.removeAttribute('open');
  dlg.dispatchEvent(new window.Event('close'));
  assert.equal(panneau.parentElement, document.body, 'revenu dans la page');
  assert.equal(panneau.hidden, true, 'fermé avec la fenêtre');
  dlg.remove();
});

test('« : » et « @ » dans toutes les pages ; plus de chiffres arabes', () => {
  ouvrir($('#fr'));
  const bas = $('.clavier-ar .clavier-bas');
  for (const c of [':', '@']) assert.ok(bas.querySelector(`[data-touche="${c}"]`), `${c} dans la rangée du bas`);
  assert.equal(/[٠-٩]/.test($('.clavier-ar').textContent), false);
  fermer(false);
});

test('barre du haut : annuler, rétablir, effacer tout le champ', () => {
  const c = $('#fr');
  c.value = 'abc';
  ouvrir(c);
  const b = (a) => $(`.clavier-ar [data-action="${a}"]`);
  assert.equal(b('annuler').getAttribute('aria-disabled'), 'true', 'rien à annuler au départ');
  c.setSelectionRange(3, 3);
  $('.clavier-ar .clavier-bas [data-touche="@"]').click();
  assert.equal(c.value, 'abc@');
  b('vider').click();
  assert.equal(c.value, '');
  b('annuler').click();
  assert.equal(c.value, 'abc@');
  b('annuler').click();
  assert.equal(c.value, 'abc');
  assert.equal(b('annuler').getAttribute('aria-disabled'), 'true');
  b('retablir').click();
  assert.equal(c.value, 'abc@');
  assert.equal(document.activeElement, c, 'le champ garde le focus');
  c.value = 'changé par la page';
  b('annuler').click();
  assert.equal(c.value, 'changé par la page', 'pas de retour à un texte d\'avant le changement');
  c.value = '';
  fermer(false);
});

test('champ redessiné à chaque frappe : l\'historique suit', () => {
  const zone = document.createElement('div');
  document.body.append(zone);
  const dessiner = (valeur) => {
    zone.innerHTML = `<input type="search" value="${valeur}">`;
    const champ = zone.querySelector('input');
    champ.addEventListener('input', () => { dessiner(champ.value); const n = zone.querySelector('input'); n.focus(); n.setSelectionRange(n.value.length, n.value.length); });
    return champ;
  };
  const premier = dessiner('');
  equiperClavier(premier);
  ouvrir(premier);
  $('.clavier-ar [data-touche="ر"]').click();
  $('.clavier-ar [data-touche="ح"]').click();
  $('.clavier-ar [data-action="annuler"]').click();
  assert.equal(zone.querySelector('input').value, 'ر');
  $('.clavier-ar [data-action="retablir"]').click();
  assert.equal(zone.querySelector('input').value, 'رح');
  fermer(false);
  zone.remove();
});

test('chiffres arabes et persans convertis en 0-9 (pas dans un mot de passe)', async () => {
  const { chiffresLatins, initChiffres } = await import('../src/js/chiffres.js');
  assert.equal(chiffresLatins('٣:١٤ ۰۹ رحم 5'), '3:14 09 رحم 5');
  initChiffres();
  const c = $('#fr');
  c.focus();
  let vu = '';
  c.addEventListener('input', () => { vu = c.value; });
  c.value = '٢:٢٥٥'; c.setSelectionRange(2, 2);
  c.dispatchEvent(new window.Event('input', { bubbles: true }));
  assert.equal(c.value, '2:255');
  assert.equal(vu, '2:255', 'l\'écran lit le texte déjà converti');
  assert.equal(c.selectionStart, 2, 'curseur gardé');
  const mdp = document.createElement('input');
  mdp.type = 'password';
  document.body.append(mdp);
  mdp.value = '١٢٣';
  mdp.dispatchEvent(new window.Event('input', { bubbles: true }));
  assert.equal(mdp.value, '١٢٣');
  mdp.remove();
  c.value = '';
});
