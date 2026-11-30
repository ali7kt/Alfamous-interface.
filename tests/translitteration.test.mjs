// Tests de la translittération arabe ⇄ latin du clavier (npm test) : table reprise de l'ancienne application.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TABLE, arabeVersLatin, latinVersArabe, lettrePour } from '../src/js/translitteration.js';

test('arabe → latin : première forme de la table, voyelles retirées, shadda gardée', () => {
  assert.equal(arabeVersLatin('كتاب'), 'ktAb');
  assert.equal(arabeVersLatin('رَحْمَة'), 'rhmẗ');
  assert.equal(arabeVersLatin('ٱلصَّلَوٰة'), 'ãlÇ#lwẗ');
  assert.equal(arabeVersLatin('شمس ضرب ظلم عين غيب'), 'chms ddhrb zzlm Eyn ghyb');
  assert.equal(arabeVersLatin('سورة ٢ آية ٢٥٥؟'), 'swrẗ 2 âyẗ 255?');
  assert.equal(arabeVersLatin('Abc 2:255'), 'Abc 2:255', 'le latin passe tel quel');
});

test('latin → arabe : formes longues d\'abord, majuscules indifférentes, chiffres latins gardés', () => {
  assert.equal(latinVersArabe('ktab'), 'كتاب');
  assert.equal(latinVersArabe('KTAB'), 'كتاب');
  assert.equal(latinVersArabe('chms'), 'شمس');
  assert.equal(latinVersArabe('shms'), 'شمس');
  assert.equal(latinVersArabe('ddhrb'), 'ضرب');
  assert.equal(latinVersArabe('dhkr'), 'ذكر');
  assert.equal(latinVersArabe('zzlm'), 'ظلم');
  assert.equal(latinVersArabe('ttlb'), 'طلب');
  assert.equal(latinVersArabe('ssbr'), 'صبر');
  assert.equal(latinVersArabe('çbr'), 'صبر');
  assert.equal(latinVersArabe('ebd'), 'عبد');
  assert.equal(latinVersArabe('ghfr'), 'غفر');
  assert.equal(latinVersArabe('khlq'), 'خلق');
  assert.equal(latinVersArabe('hhdy'), 'هدي');
  assert.equal(latinVersArabe('rhmẗ'), 'رحمة');
  assert.equal(latinVersArabe('ãl#'), 'ٱلّ');
  assert.equal(latinVersArabe('mn ayn? 2:255'), 'من اين؟ 2:255');
  assert.equal(latinVersArabe('كتب'), 'كتب', "l'arabe passe tel quel");
});

test('aller-retour : arabe → latin → arabe redonne le texte (sans voyelles)', () => {
  for (const mot of ['كتاب', 'الصلاة', 'شمس', 'ضرب', 'ظلم', 'عين', 'غيب', 'خلق', 'ذكر', 'ثمر', 'هدى', 'مؤمن', 'سئل', 'أمر', 'إله', 'آمن', 'ءامن', 'ٱلحمد', 'رحمة', 'مدّ']) {
    assert.equal(latinVersArabe(arabeVersLatin(mot)), mot, mot);
  }
  // Limite connue de la table : ط + ه s'écrit « tthh », relu « tth » (ظ) + « h » (ح).
  assert.equal(latinVersArabe(arabeVersLatin('طه')), 'ظح');
});

test('table : chaque forme latine ne donne qu\'une seule lettre', () => {
  const vu = new Map();
  for (const [ar, formes] of Object.entries(TABLE)) {
    for (const f of formes) {
      const m = f.toLowerCase();
      // s/S, h/H… : même lettre en minuscule, ou lettre déjà prise par une forme plus fréquente (S → س).
      if (vu.has(m) && vu.get(m) !== ar) assert.ok(['s'].includes(m), `${f} : ${vu.get(m)} et ${ar}`);
      if (!vu.has(m)) vu.set(m, ar);
    }
  }
  assert.equal(lettrePour('q'), 'ق');
  assert.equal(lettrePour('à'), 'أ');
  assert.equal(lettrePour('ã'), 'ٱ');
  assert.equal(lettrePour('#'), 'ّ');
});
