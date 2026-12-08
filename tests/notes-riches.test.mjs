// Tests des notes riches (coller tout le presse-papiers, chantier C du 8 déc. 2026) : npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  cheminDepuisUrl, imagesDuHtml, fichiersOrphelins, fichiersDeNote, imagesIllisibles, texteDeHtml, htmlDeTexte,
  tailleReduite, imageTelleQuelle, nomStockage, tailleLisible, iconePiece, bilanCollage, estImage, fichierInterdit,
} from '../src/js/notes-riches-outils.js';

const url = (c) => `https://firebasestorage.googleapis.com/v0/b/x.appspot.com/o/${encodeURIComponent(c)}?alt=media&token=abc`;

test('cheminDepuisUrl : adresse Firebase (et émulateur) → chemin Storage', () => {
  assert.equal(cheminDepuisUrl(url('notes/u1/n1/images/a b.png')), 'notes/u1/n1/images/a b.png');
  assert.equal(cheminDepuisUrl('http://localhost:5050/v0/b/demo/o/notes%2Fu%2Fn%2Fimages%2Fx.jpg?alt=media'), 'notes/u/n/images/x.jpg');
  assert.equal(cheminDepuisUrl('https://exemple.com/image.png'), null);
});

test('imagesDuHtml : images de notes seulement, sans doublon ; &amp; décodé', () => {
  const html = `<p><img src="${url('notes/u/n/images/a.png').replace(/&/g, '&amp;')}"></p><img alt="" src='${url('notes/u/n/images/a.png')}'>
    <img src="${url('articles/x/images/b.png')}"><img src="https://exemple.com/c.png">`;
  assert.deepEqual(imagesDuHtml(html), ['notes/u/n/images/a.png']);
  assert.deepEqual(imagesDuHtml(''), []);
});

test('fichiersOrphelins et fichiersDeNote : retirés ou envoyés puis abandonnés', () => {
  const avant = ['notes/u/n/images/a.png', 'notes/u/n/fichiers/p.pdf'];
  const envoyes = ['notes/u/n/images/b.png', 'notes/u/n/images/c.png'];
  const apres = ['notes/u/n/images/a.png', 'notes/u/n/images/c.png'];
  assert.deepEqual(fichiersOrphelins({ avant, envoyes, apres }), ['notes/u/n/fichiers/p.pdf', 'notes/u/n/images/b.png']);
  assert.deepEqual(fichiersDeNote({ html: `<img src="${url('notes/u/n/images/a.png')}">`, pieces: [{ chemin: 'notes/u/n/fichiers/p.pdf' }] }), avant);
  assert.deepEqual(fichiersDeNote({ texte: 'ancienne note' }), []);
});

test('imagesIllisibles : images de Word (file:, v:imagedata) et cid:', () => {
  assert.equal(imagesIllisibles('<img src="file:///C:/Temp/msohtml/image001.png"><v:imagedata src="x"><img src="cid:abc"><img src="https://a.b/c.png">'), 3);
  assert.equal(imagesIllisibles('<p>rien</p>'), 0);
});

test('texteDeHtml : blocs sur leurs lignes, entités décodées, tableaux en colonnes', () => {
  assert.equal(texteDeHtml('<p>Un <b>mot</b></p><ul><li>a</li><li>b &amp; c</li></ul><p>x&nbsp;y<br>z</p>'), 'Un mot\na\nb & c\n\nx y\nz');
  assert.equal(texteDeHtml('<table><tr><td>أحد</td><td>85</td></tr></table>'), 'أحد\t85');
  assert.equal(texteDeHtml('<style>p{}</style><script>x</script><p> </p>'), '');
});

test('htmlDeTexte : paragraphes et lignes, caractères échappés', () => {
  assert.equal(htmlDeTexte('Ligne 1\nLigne 2\n\n<b>Suite</b> & fin'), '<p>Ligne 1<br>Ligne 2</p><p>&lt;b&gt;Suite&lt;/b&gt; &amp; fin</p>');
  assert.equal(htmlDeTexte(''), '');
});

test('images : réduction à 1600 px, envoi tel quel si possible', () => {
  assert.deepEqual(tailleReduite(3200, 2400), { largeur: 1600, hauteur: 1200 });
  assert.equal(tailleReduite(1200, 800), null);
  assert.equal(imageTelleQuelle({ type: 'image/png', taille: 300e3, largeur: 1200 }), true);
  assert.equal(imageTelleQuelle({ type: 'image/heic', taille: 300e3, largeur: 1200 }), false, 'HEIC réencodé');
  assert.equal(imageTelleQuelle({ type: 'image/jpeg', taille: 4e6, largeur: 1200 }), false, 'trop lourde');
  assert.equal(imageTelleQuelle({ type: 'image/jpeg', taille: 3e5, largeur: 4000 }), false, 'trop large');
  assert.ok(estImage('image/heic') && !estImage('image/svg+xml') && !estImage('application/pdf'));
});

test('pièces jointes : types interdits, noms, tailles, icônes', () => {
  assert.ok(fichierInterdit('text/html') && fichierInterdit('image/svg+xml') && fichierInterdit('application/javascript'));
  assert.ok(!fichierInterdit('application/pdf') && !fichierInterdit(''));
  assert.equal(nomStockage('Lisān al-ʿArab (tome 1).pdf', 36 ** 3), '1000-Lisan_al-_Arab_tome_1_.pdf');
  assert.equal(tailleLisible(48 * 1024), '48 Ko');
  assert.equal(tailleLisible(1.25 * 1024 * 1024), '1,3 Mo');
  assert.equal(iconePiece('application/pdf'), '📄');
  assert.equal(iconePiece('application/vnd.openxmlformats-officedocument.wordprocessingml.document'), '📝');
  assert.equal(iconePiece('application/octet-stream'), '📎');
});

test('bilanCollage : une phrase claire', () => {
  assert.equal(bilanCollage({ images: 1, tableaux: 1, pieces: 2 }), 'Collé : 1 image, 1 tableau, 2 fichiers joints.');
  assert.match(bilanCollage({ illisibles: 2 }), /^2 images n'ont pas pu être lues \(copiées depuis Word/);
  assert.equal(bilanCollage({ refuses: ['Hors connexion : collez l\'image une fois connecté.'] }), 'Hors connexion : collez l\'image une fois connecté.');
  assert.equal(bilanCollage({}), '');
});
