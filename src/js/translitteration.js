// Translittération arabe ⇄ latin du clavier à l'écran (bouton de conversion, clavier.js).
// Reprise de la table de l'ancienne application (Alfamous, public/jsZC/FR-AR.js) : la première forme latine de chaque
// lettre sert dans le sens arabe → latin ; toutes les formes sont reconnues dans le sens latin → arabe (la plus longue
// d'abord : « ddh » avant « dh » avant « d »), sans tenir compte des majuscules.
// Écarts voulus avec l'ancienne table (pour qu'une forme latine ne donne qu'une seule lettre) :
//   - « à » ne donne plus que أ (plus ء) ; ٱ s'écrit « ã » (« â » reste à آ) ; « ʔi » ne donne plus que ئ ;
//   - ة ajouté : « ẗ » (norme ISO 233) ;
//   - l'espace et « + » ne sont plus échangés (utile seulement pour l'ancienne recherche) ;
//   - les chiffres arabes deviennent latins, mais les chiffres latins restent latins (références « 2:255 ») ;
//   - la shadda est gardée (« # » ou « ~ ») ; les autres voyelles et signes sont retirés vers le latin.

export const TABLE = {
  // Hamza et alif
  'ء': ['ʾ', 'ʔ'],
  'أ': ['à'],
  'آ': ['â', 'ʔā'],
  'ٱ': ['ã'],
  'ا': ['A', 'a'],
  'إ': ['i', 'I', '!'],
  // Lettres simples
  'ب': ['b', 'p', 'v'],
  'ت': ['t'],
  'ث': ['th', 'θ', 'ṯ'],
  'ج': ['j', 'dʒ', 'ʤ', 'ǧ', 'ʒ', 'ž'],
  'ح': ['h', 'ħ', 'H'],
  'خ': ['kh', 'x', 'χ', 'ḫ', 'ĥ'],
  'د': ['d'],
  'ذ': ['dh', 'ð', 'ḏ', 'đ'],
  'ر': ['r', 'R'],
  'ز': ['z'],
  'س': ['s'],
  'ش': ['ch', 'sh', 'ʃ', 'š'],
  // Emphatiques
  'ص': ['Ç', 'sˤ', 'ṣ', 'ç', 'ss', 'S'],
  'ض': ['ddh', 'dˤ', 'ḍ', 'ď'],
  'ط': ['tt', 'tˤ', 'ṭ'],
  'ظ': ['zz', 'ðˤ', 'ẓ', 'zˤ', 'zh', 'tth'],
  // ʿayn et ghayn
  'ع': ['E', 'ʕ', 'ʿ', 'Ɛ', 'e'],
  'غ': ['gh', 'ɣ', 'ʁ', 'ġ', 'ğ'],
  // Labiales, vélaires
  'ف': ['f'],
  'ق': ['q', 'Q', 'g', 'ķ'],
  'ك': ['k', 'K', 'c'],
  // Liquides, nasales
  'ل': ['l', 'L'],
  'م': ['m', 'M'],
  'ن': ['n', 'N'],
  // hāʾ et tāʾ marbūṭa
  'ه': ['hh', 'hː', '&'],
  'ة': ['ẗ'],
  // wāw, yāʾ et hamzas portées
  'و': ['w', 'uː', 'ū', 'ou', 'u'],
  'ؤ': ['ô', 'ʔu', 'ʔo', 'o', 'û'],
  'ى': ['ā'],
  'ي': ['y', 'Y'],
  'ئ': ['î', 'ʔi'],
  // Shadda et ponctuation arabe
  'ّ': ['#', '~'],
  '،': [','],
  '؛': [';'],
  '؟': ['?'],
};
// Chiffres arabes → latins (sens unique).
const CHIFFRES = { '٠': '0', '١': '1', '٢': '2', '٣': '3', '٤': '4', '٥': '5', '٦': '6', '٧': '7', '٨': '8', '٩': '9' };
// Voyelles brèves, tanwīn, soukoun, alif suscrit, signes coraniques et tatwīl : retirés vers le latin (pas la shadda).
const SIGNES = /[ً-ِْٰۖ-ۭـ]/g;

// Table inverse (minuscules), formes les plus longues d'abord.
const INVERSE = new Map();
for (const [ar, formes] of Object.entries(TABLE)) {
  for (const f of formes) { const m = f.toLowerCase(); if (!INVERSE.has(m)) INVERSE.set(m, ar); }
}
const FORMES = [...INVERSE.keys()].sort((a, b) => b.length - a.length);

export function arabeVersLatin(texte) {
  return [...String(texte ?? '').normalize('NFC').replace(SIGNES, '')]
    .map((c) => TABLE[c]?.[0] ?? CHIFFRES[c] ?? c).join('');
}

export function latinVersArabe(texte) {
  const t = String(texte ?? '').normalize('NFC').toLowerCase();
  let sortie = '';
  for (let i = 0; i < t.length;) {
    const f = FORMES.find((x) => t.startsWith(x, i));
    if (f) { sortie += INVERSE.get(f); i += f.length; } else { sortie += t[i]; i += 1; }
  }
  return sortie;
}

// Lettre arabe donnée par une forme latine (rappel sur les touches du clavier latin).
export const lettrePour = (forme) => INVERSE.get(forme.toLowerCase()) || '';
