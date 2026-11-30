// Tests du profil public « Qui suis-je » (src/js/profil-outils.js, profilInitial des Cloud Functions) : npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  lienProfil, uidDuLien, signatureHtml, cibleCommentaire, extraitCourt, moisAnnee, resumeContributions, PRESENTATION_MAX,
} from '../src/js/profil-outils.js';
import { profilInitial } from '../functions/noms-outils.js';
import { readFileSync } from 'node:fs';

test('adresse du profil : #/profil/<uid>, aller-retour', () => {
  assert.equal(lienProfil('abc123'), '#/profil/abc123');
  assert.equal(uidDuLien(lienProfil('a b/c')), 'a b/c');
  assert.equal(uidDuLien('#/profil/'), null);
  assert.equal(uidDuLien('#/profil/x/y'), null);
  assert.equal(uidDuLien('#/forum'), null);
  assert.equal(uidDuLien('#/profil/%E0%A4%A'), null); // encodage invalide
});

test('signature : lien vers le profil seulement si le contenu a un compte ; nom échappé', () => {
  assert.equal(signatureHtml('Amina', null, 'auteur'), '<span class="auteur">Amina</span>');
  assert.equal(signatureHtml('Amina', ''), '<span>Amina</span>');
  const lien = signatureHtml('A<b>', 'u1', 'auteur');
  assert.match(lien, /^<a class="auteur lien-profil" href="#\/profil\/u1"/);
  assert.ok(!lien.includes('<b>'));
  assert.match(signatureHtml('Amina', 'u1'), /^<a class="lien-profil" href="#\/profil\/u1"/);
});

test('cible d\'un commentaire : verset, lexique, article', () => {
  assert.deepEqual(cibleCommentaire({ type: 'verset', cle: '2:255' }), { href: '#/q/2%3A255', libelle: '2:255', genre: 'Commentaire', arabe: false });
  assert.equal(cibleCommentaire({ type: 'lexique', cle: 'بشر' }).href, `#/lexique/${encodeURIComponent('بشر')}`);
  assert.equal(cibleCommentaire({ type: 'lexique', cle: 'بشر' }).genre, 'Interprétation');
  assert.equal(cibleCommentaire({ type: 'article', cle: 'X1' }).href, '#/article/X1');
  assert.equal(cibleCommentaire({ type: 'autre' }), null);
});

test('extrait, mois et résumé des contributions', () => {
  assert.equal(extraitCourt('  un\n\ndeux  '), 'un deux');
  assert.equal(extraitCourt('x'.repeat(200), 10).length, 10);
  assert.ok(extraitCourt('x'.repeat(200), 10).endsWith('…'));
  assert.match(moisAnnee(new Date(2026, 10, 15)), /novembre 2026/);
  assert.equal(moisAnnee(null), '');
  assert.equal(resumeContributions({ commentaires: 1, interpretations: 0, fils: 2, articles: null }), '1 commentaire · 2 fils du forum');
  assert.equal(resumeContributions({ commentaires: 3, interpretations: 1, fils: 1, articles: 2 }),
    '3 commentaires · 1 interprétation · 1 fil du forum · 2 articles');
  assert.equal(resumeContributions({}), '');
});

test('profil initial : nom, date d\'inscription, présentation vide, jamais de courriel', () => {
  const p = profilInitial({ nom: 'Amina', cle: 'amina', inscritMs: Date.UTC(2026, 0, 2) });
  assert.deepEqual(Object.keys(p).sort(), ['cle', 'efface', 'inscritLe', 'majLe', 'nom', 'presentation']);
  assert.equal(p.inscritLe.getTime(), Date.UTC(2026, 0, 2));
  assert.equal(p.presentation, '');
  assert.ok(profilInitial({ nom: 'x', cle: 'x', inscritMs: NaN }).inscritLe instanceof Date);
});

test('limite de la présentation : la même dans la page et dans les règles', () => {
  const regles = readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8');
  assert.ok(regles.includes(`presentation.size() <= ${PRESENTATION_MAX}`));
});

// Règle de l'auteur (30 nov. 2026) : toute fenêtre ou page a un retour, une croix ou un bouton « Annuler ».
test('retour : messages « introuvable » avec un lien ; profil, Aide et Statistiques avec « ← Retour »', () => {
  const lire = (f) => readFileSync(new URL(`../src/js/${f}`, import.meta.url), 'utf8');
  for (const f of ['articles.js', 'biblio.js', 'contact.js', 'notes.js', 'temoignages.js', 'profil.js', 'lexique.js']) {
    for (const ligne of lire(f).split('\n').filter((l) => /innerHTML = .*(introuvable|n'existe pas)/.test(l))) {
      assert.ok(/<a [^>]*href=|LIEN_RETOUR/.test(ligne), `${f} : ${ligne.trim().slice(0, 120)}`);
    }
  }
  const profil = lire('profil.js');
  assert.equal((profil.match(/\$\{LIEN_RETOUR\}/g) || []).length, 3);
  const app = lire('app.js');
  assert.ok(/\$\{LIEN_RETOUR\}<div class="titre"><h1>Aide/.test(app));
  assert.ok(/\$\{LIEN_RETOUR\}<div class="titre"><h1>Statistiques/.test(app));
  // La fenêtre commune pose toujours sa croix.
  assert.ok(/f\.innerHTML = `<button type="button" class="fermer" data-fermer aria-label="Fermer">×<\/button>\$\{html\}`/.test(lire('compte.js')));
});
