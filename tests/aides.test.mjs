// Infobulles des champs et compteur des filtres (maquette docs/maquettes/champs-alleges.html) : npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { AIDES, aideDe, iconeDe, texteCompte, ampouleTitre } from '../src/js/aides-outils.js';

const dom = new JSDOM(`<!DOCTYPE html><body>
  <form class="recherche"><div class="champ"><input id="requete" type="text" dir="auto"></div></form>
  <span class="avec-clavier"><input id="filtre" type="search" data-aide="filtre-lexique"></span>
  <div class="avec-clavier zone"><textarea id="com" name="texte" data-aide="commentaire"></textarea></div>
  <textarea id="autre" name="motif"></textarea>
  <input id="non" type="search" data-aide="non">
</body>`, { pretendToBeVisual: true });
for (const k of ['window', 'document', 'Event']) globalThis[k] = dom.window[k];
const { equiperAide, compteFiltre, initAides } = await import('../src/js/aides.js');
initAides();
const $ = (s) => document.querySelector(s);

test('aideDe : attribut data-aide, sinon déduite du champ', () => {
  assert.equal(aideDe({ tag: 'INPUT', type: 'search', aide: 'filtre-biblio' }), 'filtre-biblio');
  assert.equal(aideDe({ tag: 'INPUT', type: 'search', aide: 'non' }), null);
  assert.equal(aideDe({ tag: 'INPUT', type: 'search', aide: 'inconnue' }), null);
  assert.equal(aideDe({ tag: 'INPUT', type: 'text', id: 'requete' }), 'recherche');
  assert.equal(aideDe({ tag: 'INPUT', type: 'search' }), 'filtre');
  assert.equal(aideDe({ tag: 'TEXTAREA', name: 'texte' }), 'ecrire');
  assert.equal(aideDe({ tag: 'TEXTAREA', name: 'motif' }), null);
  assert.equal(aideDe({ tag: 'INPUT', type: 'text', name: 'titre' }), null);
});

test("iconeDe : l'ampoule partout, recherche principale comprise (6 déc. 2026)", () => {
  assert.equal(iconeDe('filtre-lexique'), 'ampoule');
  assert.equal(iconeDe('filtre'), 'ampoule');
  assert.equal(iconeDe('recherche'), 'ampoule');
  assert.equal(iconeDe('commentaire'), 'ampoule');
  assert.equal(iconeDe('biblio-liens'), 'ampoule');
});

test('texteCompte : affichés / total, actif seulement si le filtre retire des éléments', () => {
  assert.deepEqual(texteCompte(357, 357), { texte: '357 / 357', actif: false, titre: '357 affichés sur 357' });
  assert.deepEqual(texteCompte(12, 357), { texte: '12 / 357', actif: true, titre: '12 affichés sur 357' });
  assert.deepEqual(texteCompte(1, 20, { plus: true }), { texte: '1 / 20+', actif: true, titre: '1 affiché sur 20+' });
  assert.equal(texteCompte(0, 0).actif, false);
});

test('chaque data-aide posé dans les écrans a son texte', () => {
  const src = ['app', 'lexique', 'commentaires', 'notes', 'articles', 'temoignages', 'biblio', 'contact', 'membres', 'articles-contexte', 'sons', 'clavier-parlant', 'banque-voix', 'serie-voix']
    .map((f) => readFileSync(new URL(`../src/js/${f}.js`, import.meta.url), 'utf8')).join('\n');
  const cles = new Set();
  for (const m of src.matchAll(/data-aide="([^"$]+)"/g)) cles.add(m[1]);
  for (const m of src.matchAll(/data-aide="\$\{[^}]*\? '([^']+)' : '([^']+)'\}"/g)) { cles.add(m[1]); cles.add(m[2]); }
  cles.delete('non');
  assert.ok(cles.size >= 15, [...cles].join(', '));
  for (const k of cles) assert.ok(AIDES[k], `aide manquante : ${k}`);
});

test('chaque écran qui appelle compteFiltre l\'importe', async () => {
  const { readdirSync } = await import('node:fs');
  const dossier = new URL('../src/js/', import.meta.url);
  for (const f of readdirSync(dossier).filter((x) => x.endsWith('.js') && x !== 'aides.js')) {
    const code = readFileSync(new URL(f, dossier), 'utf8');
    if (/compteFiltre\(/.test(code)) assert.match(code, /import \{[^}]*\bcompteFiltre\b[^}]*\} from '\.\/aides\.js'/, f);
  }
});

test('plus de « définition » affichée dans le lexique et les commentaires', () => {
  for (const f of ['lexique', 'commentaires', 'membres', 'articles-contexte']) {
    const code = readFileSync(new URL(`../src/js/${f}.js`, import.meta.url), 'utf8')
      .split('\n').filter((l) => !/^\s*\/\//.test(l)).join('\n'); // commentaires du code exclus
    const textes = [...code.matchAll(/(['`"])((?:(?!\1).)*?[Dd]éfinition(?:(?!\1).)*?)\1/g)].map((m) => m[2]);
    assert.deepEqual(textes, [], `${f}.js`);
  }
});

test('equiperAide : ampoule et ? à côté du clavier ; aucune sur data-aide="non"', () => {
  equiperAide($('#filtre'));
  equiperAide($('#com'));
  equiperAide($('#requete'));
  equiperAide($('#non'));
  equiperAide($('#autre'));
  const f = $('#filtre').parentElement;
  assert.equal(f.lastElementChild.className, 'bouton-aide ampoule');
  assert.equal(f.querySelector('.bouton-aide').title, 'Comment filtrer ?');
  assert.ok($('#filtre').classList.contains('a-aide'));
  assert.ok($('#com').parentElement.querySelector('.bouton-aide.ampoule'));
  assert.ok($('.recherche .champ > .bouton-aide.ampoule'));
  assert.equal($('#non').parentElement.tagName, 'BODY', 'pas d\'enveloppe pour data-aide="non"');
  assert.equal(document.querySelectorAll('.bouton-aide').length, 3);
  equiperAide($('#filtre')); // deux fois : rien de plus
  assert.equal(document.querySelectorAll('.bouton-aide').length, 3);
});

test('infobulle : ouverte par l\'icône, fermée par ×, Échap ou un clic ailleurs ; une seule à la fois', () => {
  const loupe = $('#filtre').parentElement.querySelector('.bouton-aide');
  loupe.click();
  assert.equal(document.querySelectorAll('.infobulle').length, 1);
  assert.equal(loupe.getAttribute('aria-expanded'), 'true');
  assert.match($('.infobulle h4').textContent, /Filtrer le lexique/);
  $('#com').parentElement.querySelector('.bouton-aide').click();
  assert.equal(document.querySelectorAll('.infobulle').length, 1);
  assert.match($('.infobulle h4').textContent, /Écrire un commentaire/);
  assert.equal(loupe.getAttribute('aria-expanded'), 'false');
  $('.infobulle .fermer-bulle').click();
  assert.equal($('.infobulle'), null);
  loupe.click();
  document.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: 'Escape' }));
  assert.equal($('.infobulle'), null);
  loupe.click();
  document.body.click();
  assert.equal($('.infobulle'), null);
  loupe.click(); loupe.click(); // deuxième clic : referme
  assert.equal($('.infobulle'), null);
});

test('un exemple de la recherche remplit le champ', () => {
  let saisies = 0;
  $('#requete').addEventListener('input', () => { saisies++; });
  $('.bouton-aide.ampoule').click();
  $('.infobulle [data-exemple="p 50"]').click();
  assert.equal($('#requete').value, 'p 50');
  assert.equal(saisies, 1);
  $('.bouton-aide.ampoule').click();
  assert.ok($('.infobulle [data-exemple="3.1-2"]'), 'exemple 3.1-2');
  assert.match($('.infobulle').textContent, /3\.1-2/);
  $('.infobulle .fermer-bulle').click();
  assert.equal($('.infobulle'), null);
});

test('compteFiltre : au bout du champ, avant ou après l\'équipement', () => {
  compteFiltre($('#filtre'), 12, 357);
  const s = $('#filtre').parentElement.querySelector('.compteur-filtre');
  assert.equal(s.textContent, '12 / 357');
  assert.ok(s.classList.contains('actif'));
  compteFiltre($('#filtre'), 357, 357);
  assert.equal(s.textContent, '357 / 357');
  assert.ok(!s.classList.contains('actif'));
  // Champ redessiné : le compte est posé avant que champs.js l'équipe.
  const env = document.createElement('span');
  env.className = 'avec-clavier';
  env.innerHTML = '<input id="neuf" type="search" data-aide="filtre-articles">';
  document.body.append(env);
  compteFiltre($('#neuf'), 3, 40, { plus: true });
  assert.equal(env.querySelector('.compteur-filtre'), null);
  equiperAide($('#neuf'));
  assert.equal(env.querySelector('.compteur-filtre').textContent, '3 / 40+');
});

// Ampoule d'un titre de page (6 déc. 2026 : toujours une ampoule plutôt qu'un long descriptif).
test('ampouleTitre : bouton à côté du titre, bulle avec le texte, refermée au second clic', () => {
  const zone = document.createElement('div');
  zone.innerHTML = `<div class="titre"><h1>Sons</h1>${ampouleTitre('Sons', 'Une syllabe = une <b>lettre</b> + une voyelle.')}<span class="resume">r</span></div>`;
  document.body.append(zone);
  const b = zone.querySelector('.titre > h1 + .ampoule-titre[data-ampoule]');
  assert.ok(b);
  assert.equal(b.getAttribute('aria-label'), 'À savoir : Sons');
  assert.equal(zone.textContent.includes('syllabe'), false, 'le texte ne s\'affiche pas dans la page');
  b.click();
  assert.equal($('.infobulle h4').textContent, 'Sons');
  assert.match($('.infobulle').innerHTML, /une <b>lettre<\/b>/);
  assert.equal(b.getAttribute('aria-expanded'), 'true');
  b.click();
  assert.equal($('.infobulle'), null);
  zone.remove();
});

test('pages : plus de paragraphes d\'introduction sous les titres, ni de « Bienvenue » pliable', () => {
  const lire = (f) => readFileSync(new URL(`../src/js/${f}`, import.meta.url), 'utf8');
  for (const f of ['app.js', 'apprendre.js', 'biblio.js', 'clavier-parlant.js', 'contact.js', 'sons.js', 'tafsir.js', 'temoignages.js']) {
    const t = lire(f);
    assert.ok(!/class="(sons-intro|app-bienvenue|tafsir-intro|aide tafsir-intro)"|<details class="bienvenue"/.test(t), f);
    assert.ok(!/<div class="titre"><h1>[^<]*<\/h1>[^\n]*<\/div>\r?\n\s*<p class="aide">/.test(t), `${f} : descriptif sous le titre`);
  }
  assert.equal((lire('apprendre.js').match(/ampouleTitre\(/g) || []).length, 5);
  assert.ok(/<h1>Contact<\/h1>\$\{bienvenue\(\)\}/.test(lire('contact.js')));
});
