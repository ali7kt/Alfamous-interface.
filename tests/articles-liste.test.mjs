// Liste des articles sans colonne Date (8 déc. 2026, demande E) : ligne « Auteur · 8 déc. 2026 ». npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { signeListe } from '../src/js/articles-outils.js';
import { dateCourte, pageListe } from '../scripts/lib/pages-articles.mjs';

const le = new Date(Date.UTC(2026, 11, 8, 12));

test('signeListe : auteur · date courte pour un article publié', () => {
  const h = signeListe({ auteurNom: 'Amha Nathali', statut: 'publie', publieLe: le });
  assert.match(h, /^<span class="art-signe">Amha Nathali · 8 déc\.? 2026<\/span>$/);
});

test('signeListe : brouillon ou retiré → « modifié le », nom échappé, sans nom → date seule', () => {
  assert.match(signeListe({ auteurNom: 'A', statut: 'brouillon', modifieLe: le }), /A · modifié le 8 déc/);
  assert.match(signeListe({ auteurNom: '<b>', statut: 'publie', publieLe: le }), /&lt;b&gt; · /);
  assert.match(signeListe({ statut: 'publie', publieLe: le }), /^<span class="art-signe">8 déc/);
});

test('pages publiques : date courte française et liste sans colonne Date', () => {
  assert.equal(dateCourte(le), '8 déc. 2026');
  assert.equal(dateCourte(new Date(Date.UTC(2025, 6, 1))), '1 juill. 2025');
  assert.equal(dateCourte(null), '');
  const html = pageListe([{ id: 'x', slug: 'un-article', titre: 'Un article', famille: 'racines', resume: 'Résumé.', corps: '<p>Résumé.</p>', auteurNom: 'Amha Nathali', publieLe: le, libelles: [] }],
    { atelier: 'https://atelier.alfamous.ca', site: 'https://atelier.alfamous.ca' });
  const page = typeof html === 'string' ? html : html.html || JSON.stringify(html);
  assert.ok(!page.includes('art-droite'), 'plus de colonne Date');
  assert.match(page, /<span class="art-signe">Amha Nathali · 8 déc\. 2026<\/span><\/a><\/li>/);
});
