// Version des données calculée à la construction (scripts/lib/version-donnees.mjs).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, renameSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { versionDonnees, estampiller, MOTIF_VERSION } from '../scripts/lib/version-donnees.mjs';

function dossierEssai() {
  const d = mkdtempSync(join(tmpdir(), 'version-donnees-'));
  mkdirSync(join(d, 'texte'));
  writeFileSync(join(d, 'racines.json'), '{"qwl":[1]}');
  writeFileSync(join(d, 'texte', '001.json'), '{"sourate":1}');
  return d;
}

test('même contenu → même version ; 12 caractères hexadécimaux', () => {
  const a = dossierEssai(), b = dossierEssai();
  assert.match(versionDonnees(a), /^[0-9a-f]{12}$/);
  assert.equal(versionDonnees(a), versionDonnees(b));
});

test('un octet changé, un fichier ajouté ou renommé → autre version', () => {
  const d = dossierEssai();
  const v0 = versionDonnees(d);
  writeFileSync(join(d, 'racines.json'), '{"qwl":[2]}');
  const v1 = versionDonnees(d);
  assert.notEqual(v1, v0);
  writeFileSync(join(d, 'texte', '002.json'), '{}');
  const v2 = versionDonnees(d);
  assert.notEqual(v2, v1);
  renameSync(join(d, 'texte', '002.json'), join(d, 'texte', '003.json'));
  assert.notEqual(versionDonnees(d), v2);
});

test('estampiller remplace la version de donnees.js, et refuse un fichier sans la ligne', () => {
  const d = dossierEssai();
  const f = join(d, 'donnees.js');
  writeFileSync(f, "const BASE = './donnees';\nconst VERSION = 'dev';\nconst cache = new Map();\n");
  estampiller(f, 'abc123def456');
  assert.equal(readFileSync(f, 'utf8'), "const BASE = './donnees';\nconst VERSION = 'abc123def456';\nconst cache = new Map();\n");
  writeFileSync(f, "const BASE = './donnees';\n");
  assert.throws(() => estampiller(f, 'x'), /introuvable/);
});

test('src/js/donnees.js garde la ligne remplacée à la construction, à « dev »', () => {
  const src = readFileSync(new URL('../src/js/donnees.js', import.meta.url), 'utf8');
  assert.match(src, MOTIF_VERSION);
  assert.equal(src.match(MOTIF_VERSION)[0], "const VERSION = 'dev';");
});
