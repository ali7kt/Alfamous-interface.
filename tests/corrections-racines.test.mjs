// Corrections de racines (donnees/corrections-racines.json) : npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { indexCorrections, racineCorrigee, corrigerTexte, corrigerMots, indexRacines } from '../scripts/lib/corrections-racines.mjs';

const table = { regles: [{ de: 'قلل', vers: 'قول', mots: ['قُلْ', 'قَٰلَ'] }] };
const idx = indexCorrections(table);

test('seuls la forme listée et la racine « de » changent ; le tatweel est ignoré', () => {
  assert.equal(racineCorrigee(idx, 'قلل', 'قُلْ'), 'قول');
  assert.equal(racineCorrigee(idx, 'قلل', 'قَـٰلَ'), 'قول', 'tatweel');
  assert.equal(racineCorrigee(idx, 'قلل', 'قَلِيلًا'), 'قلل', 'qalīl reste sous قلل');
  assert.equal(racineCorrigee(idx, 'أخر', 'قُلْ'), 'أخر', 'autre racine : inchangée');
});

test('texte (racines alignées sur les mots) et mots à mot', () => {
  const t = { sourate: 112, versets: [{ v: 1, ar: 'قُلْ هُوَ ٱللَّهُ أَحَدٌ', racines: ['قلل', 'هو', 'الله', 'أحد'] }] };
  assert.equal(corrigerTexte(idx, t), 1);
  assert.deepEqual(t.versets[0].racines, ['قول', 'هو', 'الله', 'أحد']);
  const m = { versets: { 1: [['qul', 'قلل', 'قُلْ', 'Dis'], ['huwa', 'هو', 'هُوَ', 'Il']] } };
  assert.equal(corrigerMots(idx, m), 1);
  assert.equal(m.versets[1][0][1], 'قول');
  assert.deepEqual(indexRacines([t]), { أحد: ['112:1:4'], الله: ['112:1:3'], قول: ['112:1:1'], هو: ['112:1:2'] });
});

test('données du dépôt : plus aucun qul sous قلل, texte et mot à mot d\'accord', () => {
  const t = JSON.parse(readFileSync(new URL('../donnees/texte/112.json', import.meta.url), 'utf8'));
  const m = JSON.parse(readFileSync(new URL('../donnees/mots/112.json', import.meta.url), 'utf8'));
  assert.equal(t.versets[0].racines[0], 'قول');
  assert.equal(m.versets[1][0][1], 'قول');
  const r = JSON.parse(readFileSync(new URL('../donnees/racines.json', import.meta.url), 'utf8'));
  assert.ok(r['قول'].includes('112:1:1') && !r['قلل'].includes('112:1:1'));
});
