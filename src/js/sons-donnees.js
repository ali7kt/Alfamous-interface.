// Fiches des sons (onglet Sons, clavier parlant) — données de référence, relues par l'auteur.
// Un « son » est le pivot entre toutes les écritures : lettre arabe, tifinagh, kabyle latin, français, anglais,
// alphabet phonétique international (API) et translittération savante (DIN 31635, celle des données du Coran).
// Décisions de l'auteur (1er déc. 2026, docs/SONS.md) : une syllabe = une lettre + fatha, kasra, damma ou soukoun ;
// shadda = lettre doublée (soukoun puis voyelle) ; tanwin = voyelle + n avec soukoun ; voyelle longue = forme dérivée.
// Ce fichier ne contient que les fiches de base ; commentaires, exemples ajoutés et enregistrements iront dans Firestore.
// Les exemples kabyles sont marqués à vérifier par l'auteur (`aVerifier`) tant qu'il ne les a pas relus.

// Voyelles du Coran : les 4 formes retenues, et la voyelle longue dérivée de chacune.
export const VOYELLES_AR = [
  { code: 'a', signe: 'َ', nom: 'fatha', api: 'a', din: 'a', fr: 'a', tfng: 'ⴰ', long: { lettre: 'ا', din: 'ā', fr: 'â', api: 'aː' } },
  { code: 'i', signe: 'ِ', nom: 'kasra', api: 'i', din: 'i', fr: 'i', tfng: 'ⵉ', long: { lettre: 'ي', din: 'ī', fr: 'î', api: 'iː' } },
  // La damma se prononce « ou » [u] ; « o » est une variante (dialectes, kabyle).
  { code: 'u', signe: 'ُ', nom: 'damma', api: 'u', din: 'u', fr: 'ou', tfng: 'ⵓ', variantes: ['o'], long: { lettre: 'و', din: 'ū', fr: 'oû', api: 'uː' } },
  { code: '0', signe: 'ْ', nom: 'soukoun', api: '', din: '', fr: '', tfng: '' },
];

// Voyelles du français, avec la voyelle arabe la plus proche (exact = même son).
export const VOYELLES_FR = [
  { g: 'a', api: 'a', ar: 'a', exact: true, mot: 'papa' },
  { g: 'i', api: 'i', ar: 'i', exact: true, mot: 'midi' },
  { g: 'ou', api: 'u', ar: 'u', exact: true, mot: 'loup' },
  { g: 'y', api: 'i', ar: 'i', exact: true, mot: 'lys' },
  { g: 'o', api: 'o', ar: 'u', exact: false, mot: 'pot' },
  { g: 'u', api: 'y', ar: 'u', exact: false, mot: 'lune' },
  { g: 'é', api: 'e', ar: 'i', exact: false, mot: 'thé' },
  { g: 'è', api: 'ɛ', ar: 'a', exact: false, mot: 'mère' },
  { g: 'e', api: 'ə', ar: '0', exact: false, mot: 'le' },
  { g: 'eu', api: 'ø', ar: '0', exact: false, mot: 'feu' },
];

// Voyelles du kabyle (latin et tifinagh) ; le e (ə) n'a pas d'équivalent arabe écrit.
export const VOYELLES_KAB = [
  { g: 'a', tfng: 'ⴰ', ar: 'a', exact: true },
  { g: 'i', tfng: 'ⵉ', ar: 'i', exact: true },
  { g: 'u', tfng: 'ⵓ', ar: 'u', exact: true },
  { g: 'e', tfng: 'ⴻ', ar: '0', exact: false },
];

// Sons. Champs :
//   id       clé du son (lettre de la translittération savante) ; api : alphabet phonétique international
//   ar       lettre arabe ; arAussi : autres lettres arabes qui portent ce son (hamza sur alif, waw, ya ; ة)
//   nomAr / nom / nomFr : nom de la lettre arabe (vocalisé, translittéré, à lire en français)
//   fr, en, kab, tfng : graphie du son dans chaque écriture (null = la langue ne l'a pas)
//   emprunts : langues qui ont ce son avec leur lettre (pour les sons de l'arabe absents du français)
//   exemples : mot-exemple par langue ; variantes : sons proches (un v devient b, p…)
//   arabe : false pour les sons étrangers à l'arabe (arApprox = lettre arabe la plus proche, arEtendu = lettre
//           ajoutée à l'alphabet arabe par d'autres langues : persan, maghrébin)
export const SONS = [
  {
    id: 'ʾ', api: 'ʔ', ar: 'ء', arAussi: ['أ', 'إ', 'ؤ', 'ئ'], nomAr: 'هَمْزَة', nom: 'hamza', nomFr: 'hamza',
    fr: null, en: null, kab: null, tfng: null,
    emprunts: [{ langue: 'en', g: '‑', mot: 'uh‑oh (le petit arrêt au milieu)' }, { langue: 'de', g: '‑', mot: 'be‑enden' }],
    exemples: { fr: 'le petit arrêt de « ah ! » prononcé sec' },
    variantes: ['ʿ'],
    note: 'Coup de glotte. L\'écriture arabe le pose sur un support : alif (أ إ), waw (ؤ), ya (ئ), ou seul (ء).',
  },
  {
    id: 'b', api: 'b', ar: 'ب', nomAr: 'بَاء', nom: 'bāʾ', nomFr: 'bâ',
    fr: 'b', en: 'b', kab: 'b', tfng: 'ⴱ',
    exemples: { fr: 'bateau', en: 'book', kab: 'baba' },
    variantes: ['p', 'v', 'f'],
    note: 'Papa se dit baba en arabe et vava en kabyle : p, b et v sont des voisins.',
  },
  {
    id: 't', api: 't', ar: 'ت', arAussi: ['ة'], nomAr: 'تَاء', nom: 'tāʾ', nomFr: 'tâ',
    fr: 't', en: 't', kab: 't', tfng: 'ⵜ',
    exemples: { fr: 'table', en: 'top', kab: 'tala' },
    variantes: ['ṭ', 'ṯ'],
    note: 'La tāʾ marbūṭa (ة) se lit t quand elle porte une voyelle.',
  },
  {
    id: 'ṯ', api: 'θ', ar: 'ث', nomAr: 'ثَاء', nom: 'ṯāʾ', nomFr: 'thâ',
    fr: 'th', en: 'th', kab: 'ṯ', tfng: 'ⵝ',
    emprunts: [{ langue: 'en', g: 'th', mot: 'think' }, { langue: 'es', g: 'z', mot: 'zapato (Espagne)' }, { langue: 'el', g: 'θ', mot: 'θάλασσα' }],
    exemples: { en: 'think', kab: 'tafat (t prononcé ṯ)' },
    variantes: ['t', 's'],
    aVerifier: ['kab'],
  },
  {
    id: 'ǧ', api: 'dʒ', ar: 'ج', nomAr: 'جِيم', nom: 'ǧīm', nomFr: 'djîm',
    fr: 'dj', en: 'j', kab: 'ǧ', tfng: 'ⴵ',
    emprunts: [{ langue: 'en', g: 'j', mot: 'jam' }, { langue: 'it', g: 'gi', mot: 'giorno' }],
    exemples: { fr: 'djellaba', en: 'jam' },
    variantes: ['ž', 'g'],
    note: 'Prononcé j (jour) au Maghreb et g (gare) en Égypte.',
  },
  {
    id: 'ḥ', api: 'ħ', ar: 'ح', nomAr: 'حَاء', nom: 'ḥāʾ', nomFr: 'ḥâ',
    fr: null, en: null, kab: 'ḥ', tfng: 'ⵃ',
    emprunts: [{ langue: 'mt', g: 'ħ', mot: 'ħobż (pain, en maltais)' }, { langue: 'kab', g: 'ḥ', mot: 'ḥemmleɣ' }],
    exemples: { kab: 'ḥemmleɣ (j\'aime)' },
    variantes: ['h', 'ḫ'],
    note: 'Souffle serré au fond de la gorge, sans raclement (le raclement, c\'est ḫ).',
    aVerifier: ['kab'],
  },
  {
    id: 'ḫ', api: 'x', ar: 'خ', nomAr: 'خَاء', nom: 'ḫāʾ', nomFr: 'khâ',
    fr: 'kh', en: null, kab: 'x', tfng: 'ⵅ',
    emprunts: [{ langue: 'de', g: 'ch', mot: 'Bach' }, { langue: 'es', g: 'j', mot: 'jota' }, { langue: 'kab', g: 'x', mot: 'axxam' }],
    exemples: { kab: 'axxam (maison)' },
    variantes: ['ḥ', 'ġ', 'k'],
  },
  {
    id: 'd', api: 'd', ar: 'د', nomAr: 'دَال', nom: 'dāl', nomFr: 'dâl',
    fr: 'd', en: 'd', kab: 'd', tfng: 'ⴷ',
    exemples: { fr: 'dent', en: 'day', kab: 'adrar' },
    variantes: ['ḏ', 'ḍ', 't'],
  },
  {
    id: 'ḏ', api: 'ð', ar: 'ذ', nomAr: 'ذَال', nom: 'ḏāl', nomFr: 'dhâl',
    fr: 'dh', en: 'th', kab: 'ḏ', tfng: 'ⴸ',
    emprunts: [{ langue: 'en', g: 'th', mot: 'this' }, { langue: 'is', g: 'ð', mot: 'blað' }, { langue: 'es', g: 'd', mot: 'nada' }],
    exemples: { en: 'this', kab: 'adrar (d prononcé ḏ)' },
    variantes: ['d', 'z', 'ẓ'],
    aVerifier: ['kab'],
  },
  {
    id: 'r', api: 'r', ar: 'ر', nomAr: 'رَاء', nom: 'rāʾ', nomFr: 'râ',
    fr: 'r', en: 'r', kab: 'r', tfng: 'ⵔ',
    emprunts: [{ langue: 'es', g: 'r', mot: 'pero (r roulé)' }],
    exemples: { fr: 'rat (mais roulé)', en: 'red', kab: 'argaz' },
    variantes: ['ġ', 'l'],
    note: 'R roulé du bout de la langue. Le r grasseyé du français est plus proche de ġ (غ).',
  },
  {
    id: 'z', api: 'z', ar: 'ز', nomAr: 'زَاي', nom: 'zāy', nomFr: 'zây',
    fr: 'z', en: 'z', kab: 'z', tfng: 'ⵣ',
    exemples: { fr: 'zéro', en: 'zoo', kab: 'azul' },
    variantes: ['ẓ', 'ḏ', 's'],
  },
  {
    id: 's', api: 's', ar: 'س', nomAr: 'سِين', nom: 'sīn', nomFr: 'sîn',
    fr: 's', en: 's', kab: 's', tfng: 'ⵙ',
    exemples: { fr: 'sel', en: 'sun', kab: 'asif' },
    variantes: ['ṣ', 'z', 'ṯ'],
  },
  {
    id: 'š', api: 'ʃ', ar: 'ش', nomAr: 'شِين', nom: 'šīn', nomFr: 'chîn',
    fr: 'ch', en: 'sh', kab: 'c', tfng: 'ⵛ',
    exemples: { fr: 'chat', en: 'ship', kab: 'aqcic' },
    variantes: ['s', 'ž'],
  },
  {
    id: 'ṣ', api: 'sˤ', ar: 'ص', nomAr: 'صَاد', nom: 'ṣād', nomFr: 'ṣâd',
    fr: null, en: null, kab: 'ṣ', tfng: 'ⵚ',
    emprunts: [{ langue: 'kab', g: 'ṣ', mot: 'ṣṣber' }],
    exemples: { kab: 'ṣṣber (patience)' },
    variantes: ['s'],
    note: 'S emphatique : la langue s\'élargit et la voix se fait plus grave.',
    aVerifier: ['kab'],
  },
  {
    id: 'ḍ', api: 'dˤ', ar: 'ض', nomAr: 'ضَاد', nom: 'ḍād', nomFr: 'ḍâd',
    fr: null, en: null, kab: 'ḍ', tfng: 'ⴹ',
    emprunts: [{ langue: 'kab', g: 'ḍ', mot: 'aḍar' }],
    exemples: { kab: 'aḍar (pied)' },
    variantes: ['d', 'ẓ'],
    note: 'D emphatique. L\'arabe se nomme parfois « la langue du ḍād ».',
    aVerifier: ['kab'],
  },
  {
    id: 'ṭ', api: 'tˤ', ar: 'ط', nomAr: 'طَاء', nom: 'ṭāʾ', nomFr: 'ṭâ',
    fr: null, en: null, kab: 'ṭ', tfng: 'ⵟ',
    emprunts: [{ langue: 'kab', g: 'ṭ', mot: 'ṭṭes' }],
    exemples: { kab: 'ṭṭes (dormir)' },
    variantes: ['t'],
    aVerifier: ['kab'],
  },
  {
    id: 'ẓ', api: 'ðˤ', ar: 'ظ', nomAr: 'ظَاء', nom: 'ẓāʾ', nomFr: 'ẓâ',
    fr: null, en: null, kab: 'ẓ', tfng: 'ⵥ',
    emprunts: [{ langue: 'kab', g: 'ẓ', mot: 'aẓru' }],
    exemples: { kab: 'aẓru (pierre)' },
    variantes: ['ḏ', 'ḍ', 'z'],
    note: 'ḏ emphatique (le th de « this », grave). Le ẓ kabyle (z emphatique) en est l\'équivalent le plus proche ; tifinagh ⴺ pour le ḏ emphatique.',
    aVerifier: ['kab'],
  },
  {
    id: 'ʿ', api: 'ʕ', ar: 'ع', nomAr: 'عَيْن', nom: 'ʿayn', nomFr: 'ʿayn',
    fr: null, en: null, kab: 'ɛ', tfng: 'ⵄ',
    emprunts: [{ langue: 'kab', g: 'ɛ', mot: 'ɛemmi' }, { langue: 'he', g: 'ע', mot: 'prononciation orientale' }],
    exemples: { kab: 'ɛemmi (mon oncle)' },
    variantes: ['ʾ'],
    note: 'Gorge serrée, voix qui passe : c\'est la voisine « sonore » de ḥ (ح).',
    aVerifier: ['kab'],
  },
  {
    id: 'ġ', api: 'ɣ', ar: 'غ', nomAr: 'غَيْن', nom: 'ġayn', nomFr: 'ghayn',
    fr: 'gh', en: null, kab: 'ɣ', tfng: 'ⵖ',
    emprunts: [{ langue: 'kab', g: 'ɣ', mot: 'aɣrum' }, { langue: 'el', g: 'γ', mot: 'γάλα' }, { langue: 'fr', g: 'r', mot: 'rouge (r grasseyé, approchant)' }],
    exemples: { fr: 'rouge (r grasseyé, approchant)', kab: 'aɣrum (pain)' },
    variantes: ['r', 'ḫ', 'q'],
  },
  {
    id: 'f', api: 'f', ar: 'ف', nomAr: 'فَاء', nom: 'fāʾ', nomFr: 'fâ',
    fr: 'f', en: 'f', kab: 'f', tfng: 'ⴼ',
    exemples: { fr: 'feu', en: 'fish', kab: 'afus' },
    variantes: ['v', 'b'],
  },
  {
    id: 'q', api: 'q', ar: 'ق', nomAr: 'قَاف', nom: 'qāf', nomFr: 'qâf',
    fr: null, en: null, kab: 'q', tfng: 'ⵇ',
    emprunts: [{ langue: 'kab', g: 'q', mot: 'aqcic' }],
    exemples: { kab: 'aqcic (garçon)' },
    variantes: ['k', 'g', 'ʾ'],
    note: 'K pris plus au fond de la gorge. Se dit g (gare) dans beaucoup de parlers, ʾ au Caire.',
  },
  {
    id: 'k', api: 'k', ar: 'ك', nomAr: 'كَاف', nom: 'kāf', nomFr: 'kâf',
    fr: 'k', en: 'k', kab: 'k', tfng: 'ⴽ',
    exemples: { fr: 'clavier', en: 'kite', kab: 'akal' },
    variantes: ['q', 'g'],
  },
  {
    id: 'l', api: 'l', ar: 'ل', nomAr: 'لَام', nom: 'lām', nomFr: 'lâm',
    fr: 'l', en: 'l', kab: 'l', tfng: 'ⵍ',
    exemples: { fr: 'lait', en: 'lamp', kab: 'ul' },
    variantes: ['r', 'n'],
  },
  {
    id: 'm', api: 'm', ar: 'م', nomAr: 'مِيم', nom: 'mīm', nomFr: 'mîm',
    fr: 'm', en: 'm', kab: 'm', tfng: 'ⵎ',
    exemples: { fr: 'maman', en: 'mother', kab: 'aman' },
    variantes: [],
    note: 'Un invariant : le m de maman est le même dans presque toutes les langues.',
  },
  {
    id: 'n', api: 'n', ar: 'ن', nomAr: 'نُون', nom: 'nūn', nomFr: 'noûn',
    fr: 'n', en: 'n', kab: 'n', tfng: 'ⵏ',
    exemples: { fr: 'nez', en: 'name', kab: 'nekk' },
    variantes: ['m', 'l'],
  },
  {
    id: 'h', api: 'h', ar: 'ه', nomAr: 'هَاء', nom: 'hāʾ', nomFr: 'hâ',
    fr: null, en: 'h', kab: 'h', tfng: 'ⵀ',
    emprunts: [{ langue: 'en', g: 'h', mot: 'house' }, { langue: 'de', g: 'h', mot: 'Haus' }],
    exemples: { en: 'house', kab: 'ahat' },
    variantes: ['ḥ', 'ʾ'],
    note: 'Le h que le français écrit sans le prononcer : l\'anglais et l\'allemand le soufflent.',
    aVerifier: ['kab'],
  },
  {
    id: 'w', api: 'w', ar: 'و', nomAr: 'وَاو', nom: 'wāw', nomFr: 'wâw',
    fr: 'w', en: 'w', kab: 'w', tfng: 'ⵡ',
    exemples: { fr: 'oui', en: 'water', kab: 'awal' },
    variantes: ['v', 'b'],
    note: 'Sans voyelle après une damma, و allonge le ou (ū).',
  },
  {
    id: 'y', api: 'j', ar: 'ي', arAussi: ['ى'], nomAr: 'يَاء', nom: 'yāʾ', nomFr: 'yâ',
    fr: 'y', en: 'y', kab: 'y', tfng: 'ⵢ',
    exemples: { fr: 'yeux', en: 'yes', kab: 'yemma' },
    variantes: ['ž'],
    note: 'Sans voyelle après une kasra, ي allonge le i (ī) ; ى (alif maqṣūra) allonge le a.',
  },
  // ----- Sons étrangers à l'arabe -----
  {
    id: 'p', api: 'p', arabe: false, arApprox: 'ب', arEtendu: 'پ', nomFr: 'pé',
    fr: 'p', en: 'p', kab: 'p', tfng: 'ⵒ',
    exemples: { fr: 'papa', en: 'paper' },
    variantes: ['b', 'f'],
    note: 'L\'arabe dit b : papa → baba. پ est la lettre du persan.',
  },
  {
    id: 'v', api: 'v', arabe: false, arApprox: 'ف', arEtendu: 'ڤ', nomFr: 'vé',
    fr: 'v', en: 'v', kab: 'v', tfng: 'ⵠ',
    exemples: { fr: 'vent', en: 'voice', kab: 'vava (b prononcé v)' },
    variantes: ['b', 'f', 'w'],
    note: 'ڤ est la lettre du Maghreb.',
    aVerifier: ['kab'],
  },
  {
    id: 'g', api: 'g', arabe: false, arApprox: 'ق', arEtendu: 'ڨ', nomFr: 'gé',
    fr: 'g', en: 'g', kab: 'g', tfng: 'ⴳ',
    exemples: { fr: 'gare', en: 'go', kab: 'argaz' },
    variantes: ['q', 'k', 'ǧ'],
    note: 'Beaucoup de parlers arabes disent g pour ق (qāf) ; l\'Égypte le dit pour ج.',
  },
  {
    id: 'ž', api: 'ʒ', arabe: false, arApprox: 'ج', arEtendu: 'ژ', nomFr: 'jé',
    fr: 'j', en: 's', kab: 'j', tfng: 'ⵊ',
    exemples: { fr: 'jour', en: 'measure', kab: 'jeddi' },
    variantes: ['ǧ', 'š'],
    aVerifier: ['kab'],
  },
  {
    id: 'č', api: 'tʃ', arabe: false, arApprox: 'تش', arEtendu: 'چ', nomFr: 'tché',
    fr: 'tch', en: 'ch', kab: 'č', tfng: 'ⵞ',
    exemples: { fr: 'tchatche', en: 'chair' },
    variantes: ['š', 't'],
  },
  {
    id: 'ñ', api: 'ɲ', arabe: false, arApprox: 'نْي', nomFr: 'gné',
    fr: 'gn', en: 'ny', kab: null, tfng: null,
    exemples: { fr: 'agneau', en: 'canyon' },
    variantes: ['n', 'y'],
  },
  {
    id: 'ŋ', api: 'ŋ', arabe: false, arApprox: 'نْ', nomFr: 'ng',
    fr: 'ng', en: 'ng', kab: null, tfng: 'ⵑ',
    exemples: { fr: 'parking', en: 'sing' },
    variantes: ['n', 'g'],
    note: 'En arabe, le n devant ك ou ق se rapproche de ce son (iḫfāʾ).',
  },
];

// Noms des langues (codes des fichiers audio : fr_1, kab_1…).
export const LANGUES = {
  ar: 'arabe', fr: 'français', en: 'anglais', kab: 'kabyle', tfng: 'tifinagh',
  de: 'allemand', es: 'espagnol', it: 'italien', el: 'grec', mt: 'maltais', is: 'islandais', he: 'hébreu',
};

// Langues des enregistrements de la banque de voix (nom des fichiers : fr_1, kab_1…) ; le tifinagh est une écriture,
// pas une langue. Même liste que langueAudio() de firestore.rules (vérifié par un test).
export const LANGUES_AUDIO = ['ar', 'fr', 'en', 'kab', 'de', 'es', 'it', 'el', 'mt', 'is', 'he'];

// Fiches des lettres du français : nom de la lettre (prononcé) et syllabes avec un mot-exemple.
// Format d'une syllabe : « syllabe/voyelle/mot[/son][/emoji] » ; le son par défaut est celui de la lettre.
// Les emojis 🐑 (bè) et 😒 (bou) sont ceux de l'auteur.
export const LETTRES_FR = {
  b: { nom: 'bé', son: 'b', syllabes: 'ba/a/bateau|bi/i/bijou|bou/ou/bouder//😒|bo/o/bol|bu/u/bus|bé/é/bébé|bè/è/bêler//🐑|be/e/besoin|beu/eu/beurre|by/y/Byzance' },
  c: { nom: 'cé', son: 'k', syllabes: 'ca/a/café|co/o/col|cou/ou/cou|cu/u/cube|ce/e/cerise/s|ci/i/cinéma/s|cé/é/céleri/s|cè/è/cèdre/s', note: 'c se lit k devant a, o, u et s devant e, i.' },
  d: { nom: 'dé', son: 'd', syllabes: 'da/a/dame|di/i/dire|dou/ou/doux|do/o/dos|du/u/dur|dé/é/dé|dè/è/dès|de/e/demain|deu/eu/deux' },
  f: { nom: 'effe', son: 'f', syllabes: 'fa/a/farine|fi/i/fil|fou/ou/fou|fo/o/fort|fu/u/fumée|fé/é/fée|fè/è/fête|fe/e/fenêtre|feu/eu/feu' },
  g: { nom: 'gé', son: 'g', syllabes: 'ga/a/gare|go/o/gomme|gou/ou/goutte|gui/i/guitare|gué/é/gué|guè/è/guerre|ge/e/genou/ž|gi/i/girafe/ž|gé/é/gélule/ž', note: 'g se lit j devant e, i.' },
  h: { nom: 'ache', son: 'h', syllabes: 'ha/a/hello (en)|hi/i/hit (en)|hou/ou/who (en)|ho/o/hot (en)', note: 'Muet en français ; le son h est celui de l\'anglais house (ه).' },
  j: { nom: 'ji', son: 'ž', syllabes: 'ja/a/jardin|jou/ou/jour|jo/o/joli|ju/u/jupe|je/e/je|jeu/eu/jeu' },
  k: { nom: 'ka', son: 'k', syllabes: 'ka/a/kangourou|ki/i/kilo|ko/o/koala|ké/é/képi' },
  l: { nom: 'elle', son: 'l', syllabes: 'la/a/lait|li/i/lit|lou/ou/loup|lo/o/lot|lu/u/lune|lé/é/légume|lè/è/lèvre|le/e/le|leu/eu/leur' },
  m: { nom: 'emme', son: 'm', syllabes: 'ma/a/maman|mi/i/midi|mou/ou/mouton|mo/o/moto|mu/u/mur|mé/é/médecin|mè/è/mère|me/e/menu|meu/eu/meuble' },
  n: { nom: 'enne', son: 'n', syllabes: 'na/a/nage|ni/i/nid|nou/ou/nous|no/o/note|nu/u/nuage|né/é/nez|nè/è/neige|ne/e/neveu|neu/eu/neuf' },
  p: { nom: 'pé', son: 'p', syllabes: 'pa/a/papa|pi/i/pipe|pou/ou/poule|po/o/pomme|pu/u/purée|pé/é/pépin|pè/è/père|pe/e/petit|peu/eu/peur' },
  q: { nom: 'ku', son: 'k', syllabes: 'qua/a/quatre|qui/i/qui|quo/o/quotidien|quê/è/quête|que/e/que', note: 'q (suivi de u) se lit k ; le q arabe (ق) est celui du kabyle.' },
  r: { nom: 'erre', son: 'r', syllabes: 'ra/a/rat|ri/i/riz|rou/ou/roue|ro/o/robe|ru/u/rue|ré/é/réveil|rè/è/rêve|re/e/renard|reu/eu/heureux', note: 'Le r français (grasseyé) est proche de ġ (غ) ; le r arabe est roulé.' },
  s: { nom: 'esse', son: 's', syllabes: 'sa/a/sac|si/i/six|sou/ou/soupe|so/o/sol|su/u/sucre|sé/é/séance|sè/è/sel|se/e/semaine|seu/eu/seul' },
  t: { nom: 'té', son: 't', syllabes: 'ta/a/table|ti/i/tigre|tou/ou/tout|to/o/tomate|tu/u/tulipe|té/é/télé|tè/è/tête|te/e/tenir' },
  v: { nom: 'vé', son: 'v', syllabes: 'va/a/vache|vi/i/ville|vou/ou/vous|vo/o/vol|vu/u/vue|vé/é/vélo|vè/è/verre|ve/e/venir|veu/eu/veuve' },
  w: { nom: 'double vé', son: 'w', syllabes: 'wa/a/watt|wi/i/week-end|wo/o/wok', note: 'w se lit ou (watt) ou v (wagon).' },
  x: { nom: 'ixe', son: 'k', syllabes: '', note: 'x se lit ks (taxi) ou gz (exemple) : deux sons, k + s.' },
  z: { nom: 'zède', son: 'z', syllabes: 'za/a/zazou|zi/i/zigzag|zou/ou/zoulou|zo/o/zoo|zé/é/zéro|zè/è/zèbre' },
};
