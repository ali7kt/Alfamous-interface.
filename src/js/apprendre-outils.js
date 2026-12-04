// Apprendre (chantier 5, docs/SONS.md) : fonctions pures du parcours « Apprendre l'arabe par la lecture ».
//  1. l'alphabet et les formes des lettres (seule, début, milieu, fin de mot) ;
//  2. les voyelles (fatha, kasra, damma, soukoun), les voyelles longues, la shadda et le tanwin ;
//  3. « Écouter et choisir » : une syllabe est dite, on la reconnaît parmi quatre ;
//  4. « Lire un verset » : mot à mot, syllabe par syllabe, avec le récitateur.
import { SONS, VOYELLES_AR } from './sons-donnees.js';
import { SON_PAR_ID, cleSyllabe, lireSyllabe } from './sons-outils.js';
import { unitesDeLecture } from './clavier-parlant-outils.js';

export const ETAPES = [
  { n: 1, titre: 'L\'alphabet', resume: 'Les 28 lettres et la hamza, et leurs formes dans le mot.' },
  { n: 2, titre: 'Les voyelles', resume: 'Fatha, kasra, damma, soukoun ; voyelles longues ; shadda et tanwin.' },
  { n: 3, titre: 'Écouter et choisir', resume: 'Une syllabe est dite : reconnaissez-la parmi quatre.' },
  { n: 4, titre: 'Lire un verset', resume: 'Al-Fatiha (ou tout autre verset) syllabe par syllabe, puis avec le récitateur.' },
];

// Alphabet dans l'ordre usuel : alif (support de la hamza, prolongation du a), puis les 27 consonnes, puis la hamza.
const ORDRE = 'ابتثجحخدذرزسشصضطظعغفقكلمنهوي';
export const ALPHABET = [
  { lettre: 'ا', nom: 'alif', nomAr: 'أَلِف', son: null, note: 'Ne se prononce pas seul : il porte la hamza (أ) ou allonge le a (بَا = bā).' },
  ...[...ORDRE.slice(1)].map((l) => {
    const son = SONS.find((s) => s.ar === l);
    return { lettre: l, nom: son.nom, nomAr: son.nomAr, son: son.id };
  }),
  { lettre: 'ء', nom: 'hamza', nomAr: 'هَمْزَة', son: 'ʾ', note: 'Coup de glotte ; écrite seule ou sur alif, waw, ya (أ إ ؤ ئ).' },
];

// Lettres qui ne se lient pas à la lettre suivante (pas de forme de début ni de milieu reliée à gauche).
const NON_LIANTES = new Set('اأإآٱدذرزوؤءة');
const ZWJ = '‍'; // liant invisible : force la forme contextuelle d'une lettre isolée

// Formes d'une lettre : { isolee, debut, milieu, fin, lieApres }. Pour une lettre qui ne se lie pas après elle,
// début = isolée et milieu = fin (la lettre suivante recommence un nouveau groupe). La hamza seule ne se lie pas.
export function formes(l) {
  if (l === 'ء') return { isolee: l, debut: l, milieu: l, fin: l, lieApres: false };
  const lie = !NON_LIANTES.has(l);
  return {
    isolee: l,
    debut: lie ? l + ZWJ : l,
    milieu: lie ? ZWJ + l + ZWJ : ZWJ + l,
    fin: ZWJ + l,
    lieApres: lie,
  };
}

// Tableau des voyelles d'une lettre : brèves, soukoun, longues, shadda, tanwin. [{ ar, lecture, nom, dire }]
// dire = ce qu'on fait prononcer : forme de base (comme le clavier parlant) ; shadda et tanwin tels qu'écrits,
// que la voix de l'appareil prononce mieux que leur décomposition.
export function voyellesDe(l) {
  const son = SON_PAR_ID[ALPHABET.find((x) => x.lettre === l)?.son];
  if (!son) return [];
  const syl = (v, long = false) => ({ son: son.id, v, long, type: 'syllabe' });
  const ligne = (s, nom) => ({ ar: cleSyllabe(s), lecture: lireSyllabe(s, 'din'), fr: lireSyllabe(s, 'fr'), nom, dire: cleSyllabe(s) });
  const V = Object.fromEntries(VOYELLES_AR.map((v) => [v.code, v]));
  return [
    ligne(syl('a'), 'fatha : a'), ligne(syl('i'), 'kasra : i'), ligne(syl('u'), 'damma : ou'), ligne(syl('0'), 'soukoun : sans voyelle'),
    ligne(syl('a', true), 'a long (alif)'), ligne(syl('i', true), 'i long (ya)'), ligne(syl('u', true), 'ou long (waw)'),
    { ar: `${son.ar}${'ّ'}${V.a.signe}`.normalize('NFC'), lecture: `${son.id}·${son.id}a`, fr: `${son.fr ?? son.kab ?? son.id}·${son.fr ?? son.kab ?? son.id}a`, nom: 'shadda : lettre doublée', dire: `${son.ar}${'ّ'}${V.a.signe}`.normalize('NFC') },
    { ar: `${son.ar}${'ٌ'}`, lecture: `${son.id}u·n`, fr: `${son.fr ?? son.kab ?? son.id}ou·n`, nom: 'tanwin : voyelle puis n', dire: `${son.ar}${'ٌ'}` },
  ];
}

// ---------- Écouter et choisir ----------
// Modes : 'voyelle' (même lettre, voyelles différentes), 'lettre' (même voyelle, lettres voisines ou au hasard),
// 'tout' (au hasard). rng() → [0, 1[ (injectable pour les tests). Renvoie { bonne, choix: [4 clés] }.
const pioche = (liste, rng) => liste[Math.floor(rng() * liste.length)];
function melanger(liste, rng) {
  const t = [...liste];
  for (let i = t.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [t[i], t[j]] = [t[j], t[i]]; }
  return t;
}
const SONS_AR = SONS.filter((s) => s.arabe !== false);
const FORMES = [['a', false], ['i', false], ['u', false], ['0', false], ['a', true], ['i', true], ['u', true]];
const cle = (sonId, [v, long]) => cleSyllabe({ son: sonId, v, long, type: 'syllabe' });

export function creerQuestion(mode = 'tout', rng = Math.random) {
  const son = pioche(SONS_AR, rng);
  const forme = pioche(FORMES, rng);
  const bonne = cle(son.id, forme);
  let autres;
  if (mode === 'voyelle') {
    autres = FORMES.filter((f) => cle(son.id, f) !== bonne).map((f) => cle(son.id, f));
  } else if (mode === 'lettre') {
    // Sons voisins d'abord (ح / ه / خ…), complétés au hasard : c'est là que l'oreille se trompe.
    const voisins = (son.variantes || []).filter((v) => SON_PAR_ID[v]?.arabe !== false && SON_PAR_ID[v]);
    const reste = SONS_AR.map((s) => s.id).filter((id) => id !== son.id && !voisins.includes(id));
    autres = [...melanger(voisins, rng), ...melanger(reste, rng)].map((id) => cle(id, forme));
  } else {
    autres = melanger(SONS_AR.flatMap((s) => FORMES.map((f) => cle(s.id, f))).filter((k) => k !== bonne), rng);
  }
  const choix = melanger([bonne, ...(mode === 'lettre' ? autres.slice(0, 3) : melanger(autres, rng).slice(0, 3))], rng);
  return { bonne, choix };
}

// Lecture d'une clé de syllabe (بَ → ba) pour l'afficher sous le choix.
export function lectureCle(k) {
  for (const s of SONS_AR) for (const f of FORMES) if (cle(s.id, f) === k) return lireSyllabe({ son: s.id, v: f[0], long: f[1], type: 'syllabe' }, 'din');
  return '';
}

// ---------- Lire un verset ----------
// Un mot découpé en morceaux pour l'affichage : les unités de lecture (syllabes parlées, cliquables et surlignables)
// et, entre elles, le texte non prononcé à part. Les morceaux, mis bout à bout, redonnent le mot.
// [{ texte, unite: { dire, langue } | null }]
export function morceauxMot(mot) {
  const unites = unitesDeLecture(mot);
  const res = [];
  let p = 0;
  for (const u of unites) {
    if (u.debut > p) res.push({ texte: mot.slice(p, u.debut), unite: null });
    res.push({ texte: mot.slice(u.debut, u.fin), unite: { dire: u.dire, langue: u.langue } });
    p = u.fin;
  }
  if (p < mot.length) res.push({ texte: mot.slice(p), unite: null });
  return res;
}

// Étoiles d'une étape (0 à 3), pour encourager (accueil d'Apprendre) : une étape ouverte vaut une étoile ; « Écouter et
// choisir » en donne selon le meilleur score sur 10 (1 à 6 : une, 7 à 9 : deux, 10 : trois).
export function etoiles(n, avancement = {}) {
  const vue = (avancement.vues ?? []).includes(n);
  if (n !== 3) return vue ? 1 : 0;
  const s = avancement.score;
  if (s == null || s <= 0) return vue ? 1 : 0;
  return s >= 10 ? 3 : s >= 7 ? 2 : 1;
}
export const MAX_ETOILES = 6; // 1 + 1 + 3 + 1

// Avancement d'iqraʾ (étoiles liées au compte, point 3.3, 4 déc. 2026) : fusion de plusieurs copies (navigateur,
// compte) sans rien perdre : étapes ouvertes réunies, meilleur score gardé. Éléments mal formés ignorés.
export const SCORE_MAX = 10;
export function fusionnerAvancements(...copies) {
  const vues = new Set();
  let score = null;
  for (const c of copies) {
    for (const n of Array.isArray(c?.vues) ? c.vues : []) if (Number.isInteger(n) && n >= 1 && n <= ETAPES.length) vues.add(n);
    const s = c?.score;
    if (Number.isInteger(s) && s >= 0 && s <= SCORE_MAX && (score == null || s > score)) score = s;
  }
  return { vues: [...vues].sort((a, b) => a - b), score };
}
export const memeAvancement = (a, b) => JSON.stringify(fusionnerAvancements(a)) === JSON.stringify(fusionnerAvancements(b));

// Verset voisin (« s:v ») d'un verset, dans le Coran entier ; null au bout. sourates : donnees/sourates.json.
export function versetVoisin(s, v, sourates, sens = 1) {
  const nb = (n) => sourates[n - 1]?.versets ?? 0;
  if (sens > 0) return v < nb(s) ? `${s}:${v + 1}` : s < 114 ? `${s + 1}:1` : null;
  return v > 1 ? `${s}:${v - 1}` : s > 1 ? `${s - 1}:${nb(s - 1)}` : null;
}

// Lecture mot à mot : temps laissé pour répéter un mot après l'avoir entendu (ms), selon son nombre de syllabes.
export const dureeRepeter = (syllabes) => Math.max(1200, Math.min(4000, 800 + 450 * Math.max(1, syllabes)));

// Lecture normale (le verset dit d'un trait) : texte dit et position de départ de chaque mot dans ce texte.
export function positionsMots(mots) {
  const debuts = [];
  let i = 0;
  for (const m of mots) { debuts.push(i); i += m.length + 1; }
  return { texte: mots.join(' '), debuts };
}
// Mot prononcé au caractère i (événement « boundary » de la synthèse vocale).
export function motAuCaractere(debuts, i) {
  let k = 0;
  while (k + 1 < debuts.length && debuts[k + 1] <= i) k++;
  return k;
}
// Sans « boundary » : départ estimé de chaque mot (ms), au prorata de ses lettres (voyelles brèves non comptées).
export function calendrierMots(mots, msParLettre = 85) {
  const lettres = (m) => [...m.normalize('NFC').replace(/[ً-ٰٟۖ-ۭـ]/g, '')].length;
  const departs = [];
  let t = 0;
  for (const m of mots) { departs.push(Math.round(t)); t += (lettres(m) + 1) * msParLettre; }
  return { departs, total: Math.round(t) };
}
