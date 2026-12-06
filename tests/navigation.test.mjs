// Historique général de l'application (flèches ← → de l'en-tête et du bas de page, 6 déc. 2026) : src/js/navigation-outils.js.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { positionDe, apresChangement, auChargement, peutReculer, peutAvancer } from '../src/js/navigation-outils.js';

test('positionDe : seulement un entier positif', () => {
  assert.equal(positionDe({ navI: 3 }), 3);
  assert.equal(positionDe({ navI: 0 }), 0);
  for (const e of [null, undefined, {}, { navI: -1 }, { navI: 1.5 }, { navI: '2' }]) assert.equal(positionDe(e), null);
});

test('liens suivis, retours et avances : les flèches suivent le navigateur', () => {
  let { pos, nouvelle } = auChargement(null, null);
  assert.deepEqual(pos, { i: 0, max: 0 });
  assert.ok(nouvelle);
  assert.ok(!peutReculer(pos) && !peutAvancer(pos)); // première page : ← ne sort pas de l'application
  ({ pos } = apresChangement(pos, null)); // lien suivi
  ({ pos } = apresChangement(pos, null));
  assert.deepEqual(pos, { i: 2, max: 2 });
  assert.ok(peutReculer(pos) && !peutAvancer(pos));
  ({ pos, nouvelle } = apresChangement(pos, { navI: 1 })); // ←
  assert.ok(!nouvelle);
  assert.deepEqual(pos, { i: 1, max: 2 });
  assert.ok(peutReculer(pos) && peutAvancer(pos));
  ({ pos } = apresChangement(pos, { navI: 2 })); // →
  assert.deepEqual(pos, { i: 2, max: 2 });
  ({ pos } = apresChangement(pos, { navI: 0 })); // retour à la première page
  ({ pos } = apresChangement(pos, null)); // nouveau lien : les pages suivantes sont perdues
  assert.deepEqual(pos, { i: 1, max: 1 });
  assert.ok(!peutAvancer(pos));
});

test('rechargement (⟳) : position et pages suivantes retrouvées', () => {
  assert.deepEqual(auChargement({ navI: 2 }, '5'), { pos: { i: 2, max: 5 }, nouvelle: false });
  assert.deepEqual(auChargement({ navI: 2 }, null), { pos: { i: 2, max: 2 }, nouvelle: false });
  assert.deepEqual(auChargement({ navI: 4 }, '1'), { pos: { i: 4, max: 4 }, nouvelle: false });
});

test('les replaceState de l\'application gardent la position (history.state)', async () => {
  const { readFileSync, readdirSync } = await import('node:fs');
  const dossier = new URL('../src/js/', import.meta.url);
  for (const f of readdirSync(dossier).filter((x) => x.endsWith('.js'))) {
    for (const l of readFileSync(new URL(f, dossier), 'utf8').split('\n').filter((x) => x.includes('history.replaceState('))) {
      assert.ok(/replaceState\((history\.state|\{ \.\.\.\(history\.state)/.test(l), `${f} : ${l.trim()}`);
    }
  }
});
