// Application installable et lisible sans réseau : préparation de dist/sw.js (scripts/lib/hors-ligne.mjs), manifeste.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { fichiersHorsLigne, versionApplication, preparerServiceWorker, PETITES_DONNEES } from '../scripts/lib/hors-ligne.mjs';

const lire = (c) => readFileSync(new URL(`../${c}`, import.meta.url), 'utf8');

function distEssai() {
  const d = mkdtempSync(join(tmpdir(), 'hors-ligne-'));
  for (const s of ['css', 'js', 'img', 'vendor/firebase', 'vendor/mammoth', 'donnees/texte', 'articles/a']) mkdirSync(join(d, s), { recursive: true });
  for (const [f, t] of [['index.html', '<html>'], ['manifest.webmanifest', '{}'], ['css/app.css', 'a{}'], ['js/app.js', '1'],
    ['img/logo.png', 'png'], ['vendor/firebase/firebase-app.js', 'f'], ['vendor/mammoth/m.js', 'm'], ['donnees/texte/001.json', '{}'],
    ['articles/a/index.html', 'article']]) writeFileSync(join(d, f), t);
  writeFileSync(join(d, 'sw.js'), lire('src/sw.js'));
  return d;
}

test('liste gardée : application + petites données versionnées ; ni mammoth, ni articles, ni le Coran, ni sw.js', () => {
  const l = fichiersHorsLigne(distEssai(), 'abc123');
  for (const f of ['./index.html', './manifest.webmanifest', './css/app.css', './js/app.js', './img/logo.png', './vendor/firebase/firebase-app.js']) assert.ok(l.includes(f), f);
  for (const d of PETITES_DONNEES) assert.ok(l.includes(`./donnees/${d}?d=abc123`), d);
  assert.ok(!l.some((f) => /mammoth|articles|texte|sw\.js/.test(f)), l.join(' '));
});

test('version de l\'application : change avec un octet de l\'application ou la version des données', () => {
  const d = distEssai();
  const v0 = versionApplication(d, 'a');
  assert.match(v0, /^[0-9a-f]{12}$/);
  assert.equal(versionApplication(d, 'a'), v0);
  assert.notEqual(versionApplication(d, 'b'), v0);
  writeFileSync(join(d, 'js/app.js'), '2');
  assert.notEqual(versionApplication(d, 'a'), v0);
});

test('preparerServiceWorker : versions et liste écrites dans sw.js ; refuse un sw.js sans ces lignes', () => {
  const d = distEssai();
  const v = preparerServiceWorker(d, 'donnees1');
  const sw = readFileSync(join(d, 'sw.js'), 'utf8');
  assert.ok(sw.includes(`const VERSION_APP = '${v}';`));
  assert.ok(sw.includes("const VERSION_DONNEES = 'donnees1';"));
  const liste = JSON.parse(sw.match(/^const FICHIERS = (\[.*\]);$/m)[1]);
  assert.ok(liste.includes('./index.html') && liste.includes('./donnees/sourates.json?d=donnees1'));
  writeFileSync(join(d, 'sw.js'), '// vide');
  assert.throws(() => preparerServiceWorker(d, 'x'), /introuvable/);
});

test('src/sw.js reste en mode « dev » ; manifeste : nom, icônes 192 et 512, affichage autonome', () => {
  const sw = lire('src/sw.js');
  assert.match(sw, /^const VERSION_APP = 'dev';$/m);
  assert.match(sw, /^const FICHIERS = \[\];$/m);
  const m = JSON.parse(lire('src/manifest.webmanifest'));
  assert.equal(m.display, 'standalone');
  assert.equal(m.short_name, 'Alfamous');
  assert.deepEqual(m.icons.map((i) => i.sizes), ['192x192', '512x512', '512x512']);
  assert.ok(m.icons.some((i) => i.purpose === 'maskable'));
  assert.ok(lire('src/index.html').includes('<link rel="manifest" href="manifest.webmanifest">'));
});
