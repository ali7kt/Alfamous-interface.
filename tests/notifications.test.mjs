// Notifications (docs/maquettes/notifications.html, 8 déc. 2026) : fonctions pures du serveur. npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  mentionsDans, nouvellesMentions, extrait, voulu, limiteAuteur, phrase, corpsPush, texteSansBalises, cleChemin,
  MENTIONS_MAX, PAR_HEURE_MAX,
} from '../functions/notifs-outils.js';
import { decouperMentions } from '../src/js/mentions-outils.js';

const AN = [['a', 'Amha Nathali'], ['m', 'Meryem B.'], ['y', 'Yanis'], ['ya', 'Yanis Ait'], ['e', 'Élodie']];

test('mentions : même lecture que l\'affichage (plus long nom, sans accents ni majuscules, pas de courriel)', () => {
  assert.deepEqual(mentionsDans('Merci @amha nathali et @Yanis Ait !', AN), ['a', 'ya']);
  assert.deepEqual(mentionsDans('@Yanis, @elodie.', AN), ['y', 'e']);
  assert.deepEqual(mentionsDans('ecrire a moi@Yanis.ca ; @Yanisse', AN), []);
  assert.deepEqual(mentionsDans('@Yanis @Yanis', AN), ['y']);
  // Les noms reconnus sont ceux que l'affichage colore.
  const t = 'Vu par @Meryem B. et @Inconnu';
  const affiches = decouperMentions(t, AN.map(([, n]) => n)).filter((m) => m.mention).map((m) => m.t);
  assert.deepEqual(affiches, ['@Meryem B.']);
  assert.deepEqual(mentionsDans(t, AN), ['m']);
});

test('nouvelles mentions : seulement celles ajoutées, jamais l\'auteur, 10 au plus', () => {
  assert.deepEqual(nouvellesMentions('@Yanis', '@Yanis et @Élodie', AN, 'a'), ['e']);
  assert.deepEqual(nouvellesMentions('', '@Amha Nathali @Yanis', AN, 'a'), ['y']);
  const beaucoup = Array.from({ length: 15 }, (_, i) => [`u${i}`, `Nom${i}x`]);
  assert.equal(nouvellesMentions('', beaucoup.map(([, n]) => `@${n}`).join(' '), beaucoup, null).length, MENTIONS_MAX);
});

test('extrait : court, centré sur la mention', () => {
  assert.equal(extrait('Court texte'), 'Court texte');
  const long = `${'a '.repeat(100)}voir @Yanis ici ${'b '.repeat(100)}`;
  const e = extrait(long, 'Yanis');
  assert.ok(e.length <= 142 && e.includes('@Yanis') && e.startsWith('…') && e.endsWith('…'), e);
});

test('réglages : défauts (interprétation décochée), « tout couper »', () => {
  assert.equal(voulu(null, 'mention'), true);
  assert.equal(voulu(undefined, 'interpretation'), false);
  assert.equal(voulu({ interpretation: true }, 'interpretation'), true);
  assert.equal(voulu({ reponse: false }, 'reponse'), false);
  assert.equal(voulu({ tout: true }, 'mention'), false);
});

test('limite par auteur : 30 par heure, fenêtre qui repart', () => {
  const t0 = 1_000_000;
  let r = limiteAuteur(null, 5, t0);
  assert.deepEqual(r, { permis: 5, etat: { debut: t0, n: 5 } });
  r = limiteAuteur({ debut: t0, n: 28 }, 5, t0 + 10);
  assert.equal(r.permis, 2);
  assert.equal(limiteAuteur({ debut: t0, n: PAR_HEURE_MAX }, 1, t0 + 60e3).permis, 0);
  assert.equal(limiteAuteur({ debut: t0, n: PAR_HEURE_MAX }, 3, t0 + 3600e3).permis, 3);
});

test('phrases et texte de l\'écran verrouillé', () => {
  assert.equal(phrase('mention', 'dans un commentaire sur 2:255'), 'vous a mentionné dans un commentaire sur 2:255');
  assert.equal(phrase('reponse', 'à votre fil « X »'), 'a répondu à votre fil « X »');
  assert.equal(phrase('reponse', 'à votre fil « X »', 3), '3 nouvelles réponses à votre fil « X »');
  assert.equal(corpsPush({ deNom: 'Yanis', phrase: 'a répondu à votre fil « X »', extrait: 'Merci' }), 'Yanis a répondu à votre fil « X » : « Merci »');
  assert.equal(corpsPush({ deNom: '', phrase: '3 nouvelles réponses au message « X »' }), '3 nouvelles réponses au message « X »');
  assert.equal(corpsPush({ deNom: 'Admin', phrase: 'vous a mentionné dans le message « X »', extrait: 'secret', prive: true }), 'Admin vous a mentionné dans le message « X »');
  assert.ok(corpsPush({ deNom: 'A', phrase: 'x'.repeat(300) }).length <= 160);
});

test('outils : texte d\'un article, clé d\'un chemin', () => {
  assert.equal(texteSansBalises('<p>Bonjour <b>@Yanis</b>&nbsp;!</p><script>x()</script>'), 'Bonjour @Yanis !');
  assert.equal(cleChemin('notes/a/reponses/3'), 'notes~a~reponses~3');
});
