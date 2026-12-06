// Menu des termes dans les champs de saisie (6 déc. 2026) : selectionChamp (src/js/selection-voix.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// selection-voix.js charge Firebase et l'audio : on teste la fonction recopiée telle quelle du module.
const source = readFileSync(new URL('../src/js/selection-voix.js', import.meta.url), 'utf8');
const debut = source.indexOf('const TYPES_CHAMP');
const fin = source.indexOf('\nfunction montrer()');
const propre = (t) => String(t).normalize('NFC').trim().replace(/\s+/g, ' ');
const selectionChamp = new Function('propre', `${source.slice(debut, fin).replace('export function', 'function')}; return selectionChamp;`)(propre);

const champ = (tag, type, value, a, b) => ({ tagName: tag, getAttribute: (n) => (n === 'type' ? type : null), value, selectionStart: a, selectionEnd: b, closest: () => null });

test('selectionChamp : texte sélectionné d\'un champ texte, recherche ou zone de texte', () => {
  assert.deepEqual(selectionChamp(champ('INPUT', 'text', 'le kitab ici', 3, 8)).texte, 'kitab');
  assert.equal(selectionChamp(champ('INPUT', 'search', 'كتاب  الله', 0, 10)).texte, 'كتاب الله');
  assert.equal(selectionChamp(champ('INPUT', null, 'abc', 0, 3)).texte, 'abc');
  assert.equal(selectionChamp(champ('TEXTAREA', null, 'a\nsabr\n', 2, 6)).texte, 'sabr');
});

test('selectionChamp : rien sans sélection, ni pour un mot de passe, un courriel ou un nombre', () => {
  assert.equal(selectionChamp(champ('INPUT', 'text', 'abc', 1, 1)), null);
  assert.equal(selectionChamp(champ('INPUT', 'text', 'a   b', 1, 4)), null);
  for (const t of ['password', 'email', 'number', 'url']) assert.equal(selectionChamp(champ('INPUT', t, 'abc', 0, 3)), null, t);
  assert.equal(selectionChamp(null), null);
  assert.equal(selectionChamp({ tagName: 'DIV' }), null);
});
