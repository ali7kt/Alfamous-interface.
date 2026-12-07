// Texte du corps et chapeau des articles (7 déc. 2026).
import test from 'node:test';
import assert from 'node:assert/strict';
import { texteDuCorps, chapeauUtile } from '../src/js/articles-outils.js';

test('texte du corps : balises retirées, entités décodées, scripts ignorés', () => {
  assert.equal(texteDuCorps('<p>Le <b>mot</b>&nbsp;maître&#160;: chokr &amp; kofr</p><script>alert(1)</script><style>p{}</style>'), 'Le mot maître : chokr & kofr');
  assert.equal(texteDuCorps('<h2>Titre</h2><p>a&#x2019;b &laquo;c&raquo;</p>'), 'Titre a’b «c»');
  assert.equal(texteDuCorps(null), '');
});

test('chapeau : masqué quand le texte commence par le résumé (Blogger), gardé sinon', () => {
  const corps = '<h2>Intro</h2><p>Dans le Coran, <b>chokr</b> a un contraire&nbsp;: kofr. Sept versets réunissent les deux.</p>';
  assert.equal(chapeauUtile('Dans le Coran, chokr a un contraire : kofr. Sept…', corps), false);
  assert.equal(chapeauUtile('dans le coran chokr a un contraire', corps), false); // casse, ponctuation
  assert.equal(chapeauUtile('Un résumé qui annonce autre chose.', corps), true);
  assert.equal(chapeauUtile('', corps), false);
  assert.equal(chapeauUtile('Résumé seul', ''), true);
});

test('chapeau : un résumé repris loin dans le texte reste affiché', () => {
  const corps = `<p>${'mot '.repeat(200)}</p><p>Phrase de fin reprise.</p>`;
  assert.equal(chapeauUtile('Phrase de fin reprise.', corps), true);
});

test('images à garder : couverture et <img> du texte, https seulement, sans doublon', async () => {
  const { imagesDesArticles } = await import('../src/js/articles-outils.js');
  const urls = imagesDesArticles([
    { image: 'https://ex.org/a.jpg', corps: '<p><img alt="" src="https://ex.org/b.png?x=1&amp;y=2"></p><img src="https://ex.org/a.jpg"><img src=\'http://ex.org/c.gif\'><img src="/v0/b/local.png">' },
    { image: null, corps: '<IMG class="x" SRC="https://ex.org/d.webp">' },
    {},
  ]);
  assert.deepEqual(urls, ['https://ex.org/a.jpg', 'https://ex.org/b.png?x=1&y=2', 'https://ex.org/d.webp']);
});
