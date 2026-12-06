// Page À propos (#/apropos) : les lignes arabes sont copiées de donnees/texte/, jamais retapées (boîte de dépôt
// claude.ai ⇄ Claude Code, 6 déc. 2026). npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const app = readFileSync(new URL('../src/js/app.js', import.meta.url), 'utf8');
const sourate = (s) => JSON.parse(readFileSync(new URL(`../donnees/texte/${String(s).padStart(3, '0')}.json`, import.meta.url), 'utf8'));
const texteDe = (ref) => { const [s, v] = ref.split(':').map(Number); return sourate(s).versets.find((x) => x.v === v).ar; };

// Les appels verset('s:v', 'arabe', 'français') de vueAPropos
const cites = [...app.matchAll(/verset\('(\d+:\d+)', '([^']*)'/g)].map(([, ref, ar]) => ({ ref, ar }));

test('À propos : les trois versets cités', () => {
  assert.deepEqual(cites.map((c) => c.ref), ['2:152', '14:7', '76:3']);
});

test('À propos : arabe identique, caractère pour caractère, à donnees/texte/', () => {
  for (const { ref, ar } of cites) assert.equal(ar, texteDe(ref), `verset ${ref}`);
});

test('À propos : la référence de chaque verset est un lien vers le verset', () => {
  assert.match(app, /<figcaption>« \$\{fr\} » \(<a href="\$\{lienRequete\(ref\)\}">\$\{ref\}<\/a>\)<\/figcaption>/);
});

test('À propos : les sept versets qui réunissent شكر et كفر', () => {
  const liste = JSON.parse(app.match(/const VERSETS_CHOKR_KOFR = (\[[^\]]*\]);/)[1].replace(/'/g, '"'));
  const attendus = [];
  for (let s = 1; s <= 114; s++) {
    for (const v of sourate(s).versets) if (v.racines.includes('شكر') && v.racines.includes('كفر')) attendus.push(`${s}:${v.v}`);
  }
  assert.deepEqual(liste, attendus);
});
