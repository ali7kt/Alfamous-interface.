// Tests de la banque de voix (fonctions pures) : npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { LANGUES_AUDIO, LANGUES } from '../src/js/sons-donnees.js';
import {
  formatEnregistrement, typeDeBase, nomFichier, identifiant, langueProposee, languesAudio, verifierEnregistrement,
  cleVoix, indexerVoix, EXTENSIONS, DUREE_MAX,
} from '../src/js/banque-voix-outils.js';

test('nommage voulu par l\'auteur : code de la langue + compteur, extension selon le format', () => {
  assert.equal(identifiant('fr', 1), 'fr_1');
  assert.equal(nomFichier('kab', 12, 'audio/webm'), 'kab_12.webm');
  assert.equal(nomFichier('ar', 3, 'audio/mp4'), 'ar_3.m4a');
});

test('formatEnregistrement : webm (Chrome, Firefox), sinon mp4 (Safari), sinon rien', () => {
  assert.deepEqual(formatEnregistrement((m) => m.startsWith('audio/webm')), { mime: 'audio/webm;codecs=opus', type: 'audio/webm', ext: 'webm' });
  assert.deepEqual(formatEnregistrement((m) => m === 'audio/mp4'), { mime: 'audio/mp4', type: 'audio/mp4', ext: 'm4a' });
  assert.equal(formatEnregistrement(() => false), null);
  assert.equal(typeDeBase('audio/webm;codecs=opus'), 'audio/webm');
  assert.equal(typeDeBase('video/webm'), null);
});

test('langue proposée, liste des langues (sans le tifinagh, qui est une écriture)', () => {
  assert.equal(langueProposee('بَ'), 'ar');
  assert.equal(langueProposee('ba'), 'fr');
  assert.ok(!LANGUES_AUDIO.includes('tfng'));
  assert.ok(languesAudio().every((l) => LANGUES[l.code] === l.nom));
});

test('verifierEnregistrement : message clair pour chaque oubli', () => {
  const ok = { langue: 'fr', syllabe: 'ba', mot: 'bateau', duree: 2, type: 'audio/webm', taille: 30000 };
  assert.equal(verifierEnregistrement(ok), null);
  assert.match(verifierEnregistrement({ ...ok, langue: 'tfng' }), /langue/);
  assert.match(verifierEnregistrement({ ...ok, syllabe: ' ' }), /syllabe/);
  assert.match(verifierEnregistrement({ ...ok, syllabe: 'x'.repeat(21) }), /20/);
  assert.match(verifierEnregistrement({ ...ok, mot: 'm'.repeat(61) }), /60/);
  assert.match(verifierEnregistrement({ ...ok, type: 'video/mp4' }), /Format/);
  assert.match(verifierEnregistrement({ ...ok, duree: 0 }), /Enregistrez/);
  assert.match(verifierEnregistrement({ ...ok, duree: DUREE_MAX + 2 }), /secondes/);
  assert.match(verifierEnregistrement({ ...ok, taille: 2e6 }), /1 Mo/);
});

test('indexerVoix : par langue et syllabe, la plus ancienne d\'abord', () => {
  const t = (ms) => ({ toMillis: () => ms });
  const m = indexerVoix([
    { id: 'ar_2', langue: 'ar', n: 2, syllabe: 'بَ', creeLe: t(20) },
    { id: 'ar_1', langue: 'ar', n: 1, syllabe: 'بَ', creeLe: t(10) },
    { id: 'fr_1', langue: 'fr', n: 1, syllabe: 'Ba ', creeLe: t(5) },
  ]);
  assert.deepEqual(m.get(cleVoix('ar', 'بَ')).map((a) => a.id), ['ar_1', 'ar_2']);
  assert.deepEqual(m.get(cleVoix('fr', 'ba')).map((a) => a.id), ['fr_1'], 'minuscules, espaces retirés');
});

test('règles : mêmes langues, extensions et sons que les données', () => {
  const regles = readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8');
  const langues = [...regles.match(/function langueAudio\(l\) \{ return l in \[([^\]]+)\]/)[1].matchAll(/'([^']+)'/g)].map((x) => x[1]);
  assert.deepEqual(langues, LANGUES_AUDIO);
  const ext = regles.match(/\{'audio\/webm': 'webm'[^}]+\}/)[0];
  for (const [type, e] of Object.entries(EXTENSIONS)) assert.ok(ext.includes(`'${type}': '${e}'`), type);
  const sons = (s) => [...s.matchAll(/'([^']+)'/g)].map((x) => x[1]);
  const audio = regles.match(/request\.resource\.data\.son in \[([^\]]+)\]/)[1];
  const commentaires = regles.match(/d\.type == 'son' && d\.cle in \[([^\]]+)\]/)[1];
  assert.deepEqual(sons(audio), sons(commentaires));
});
