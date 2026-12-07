// Site d'essai reconnaissable (6 déc. 2026) : marquage de dist/ pour alfamous-essai et préfixe des titres.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { marquerManifeste, marquerIndex, COULEUR_ESSAI } from '../scripts/lib/site-essai.mjs';
import { titreEssai, initSite } from '../src/js/site.js';

test('manifeste : nom, couleur et icônes d’essai (fichiers présents)', () => {
  const m = JSON.parse(marquerManifeste(readFileSync('src/manifest.webmanifest', 'utf8')));
  assert.match(m.name, /^Alfamous ESSAI/);
  assert.equal(m.short_name, 'Alfamous ESSAI');
  assert.equal(m.theme_color, COULEUR_ESSAI);
  for (const i of m.icons) { assert.match(i.src, /^img\/essai\//); assert.ok(existsSync(`src/${i.src}`), i.src); }
  assert.equal(m.id, './'); // même application : l'installation existante est mise à jour
});

test('index.html : data-site, titre, couleur, icônes, pastille', () => {
  const h = marquerIndex(readFileSync('src/index.html', 'utf8'));
  assert.match(h, /<html lang="fr" data-site="essai">/);
  assert.match(h, /<title>ESSAI · Alfamous/);
  assert.match(h, new RegExp(`theme-color" content="${COULEUR_ESSAI}"`));
  assert.match(h, /rel="icon"[^>]*img\/essai\/logo\.png/);
  assert.match(h, /apple-touch-icon"[^>]*img\/essai\/icone-192\.png/);
  assert.match(h, /class="badge-essai"[^>]*>ESSAI</);
  assert.ok(existsSync('src/img/essai/logo.png'));
});

test('index.html modifié sans repère : erreur plutôt qu’un essai non marqué', () => {
  assert.throws(() => marquerIndex('<html lang="fr"><title>x</title>'));
});

test('titres préfixés une seule fois ; production intacte', () => {
  assert.equal(titreEssai('Aide — Alfamous'), 'ESSAI · Aide — Alfamous');
  assert.equal(titreEssai('ESSAI · Aide'), 'ESSAI · Aide');
  const doc = { documentElement: { dataset: {} }, title: 'Aide', querySelector: () => null };
  initSite(doc);
  assert.equal(doc.title, 'Aide');
  doc.documentElement.dataset.site = 'essai';
  initSite(doc);
  assert.equal(doc.title, 'ESSAI · Aide');
});
