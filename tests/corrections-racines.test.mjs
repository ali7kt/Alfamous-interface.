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

test('corrections de sens : seul le mot des versets listés, avec cette racine et ce sens exact', async () => {
  const { corrigerSens } = await import('../scripts/lib/corrections-racines.mjs');
  const table = { sens: [{ racine: 'أم', de: 'on fait confiance', vers: 'ou bien celui qui', versets: ['27:60'] }] };
  const mots = { sourate: 27, versets: { 60: [['amman', 'أم', 'أَمَّنْ', 'on fait confiance'], ['x', 'أمن', 'أَمِنَ', 'on fait confiance']], 61: [['amman', 'أم', 'أَمَّن', 'on fait confiance']] } };
  assert.equal(corrigerSens(table, mots), 1);
  assert.equal(mots.versets[60][0][3], 'ou bien celui qui');
  assert.equal(mots.versets[60][1][3], 'on fait confiance');
  assert.equal(mots.versets[61][0][3], 'on fait confiance');
  assert.equal(corrigerSens(table, { sourate: 10, versets: {} }), 0);
});

test('données du dépôt : أَمَّن (27:60-64) n\'est plus traduit « on fait confiance »', () => {
  const m = JSON.parse(readFileSync('donnees/mots/027.json', 'utf8'));
  for (const v of [60, 61, 62, 63, 64]) {
    const w = m.versets[v].find((x) => x[1] === 'أم');
    assert.equal(w[3], 'ou bien celui qui', `27:${v}`);
  }
});

test('données du dépôt : أُمّ « mère » sous أمم ; أم ne garde que أَمْ et أَمَّن', () => {
  const formes = new Set();
  for (let s = 1; s <= 114; s++) {
    const m = JSON.parse(readFileSync(`donnees/mots/${String(s).padStart(3, '0')}.json`, 'utf8'));
    for (const l of Object.values(m.versets)) for (const w of l) if (w?.[1] === 'أم') formes.add(w[2].normalize('NFC').replace(/[ً-ْ]/g, ''));
  }
  assert.deepEqual([...formes].sort(), ['أم', 'أمن']);
  const m6 = JSON.parse(readFileSync('donnees/mots/006.json', 'utf8'));
  assert.ok(m6.versets[92].some((w) => w[1] === 'أمم' && w[3] === 'la mère (de)'));
});
