// Banque de voix (chantier 4, docs/SONS.md) : fonctions pures.
// Un enregistrement = un fichier Storage sons/{langue}_{n}.{ext} et sa fiche Firestore audios/{langue}_{n}
// { langue, n, son, syllabe, mot, fichier, type, duree, auteurUid, auteurNom, creeLe }.
// Nommage voulu par l'auteur : code de la langue + compteur (fr_1, fr_2, kab_1, ar_1…), extension selon le format.
import { LANGUES_AUDIO, LANGUES, LETTRES_FR } from './sons-donnees.js';
import { syllabes, cleSyllabe } from './sons-outils.js';

export const DUREE_MAX = 10;          // secondes d'enregistrement (la règle Firestore tolère jusqu'à 15)
export const TAILLE_MAX = 1024 * 1024; // octets (règle Storage)
// Terme enregistré (champ « syllabe » de la fiche) : une syllabe, un mot (un mot arabe vocalisé dépasse souvent 20
// caractères) ou une courte expression.
export const SYLLABE_MAX = 40;
export const MOT_MAX = 60;
// WAV : morceaux découpés d'une prise (enregistrement en série), encodés dans le navigateur.
export const EXTENSIONS = { 'audio/webm': 'webm', 'audio/mp4': 'm4a', 'audio/ogg': 'ogg', 'audio/mpeg': 'mp3', 'audio/wav': 'wav' };

// Format d'enregistrement que le navigateur sait produire : { mime (pour MediaRecorder), type (enregistré), ext }.
// Chrome, Edge, Firefox : webm (opus) ; Safari : mp4. estPris = MediaRecorder.isTypeSupported.
export function formatEnregistrement(estPris) {
  for (const mime of ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus', 'audio/ogg']) {
    if (estPris(mime)) { const type = mime.split(';')[0]; return { mime, type, ext: EXTENSIONS[type] }; }
  }
  return null;
}

// Type de base d'un Blob enregistré (« audio/webm;codecs=opus » → « audio/webm »), ou null s'il n'est pas accepté.
export function typeDeBase(t) {
  const type = String(t || '').split(';')[0].trim().toLowerCase();
  return EXTENSIONS[type] ? type : null;
}

export const identifiant = (langue, n) => `${langue}_${n}`;
export const nomFichier = (langue, n, type) => `${identifiant(langue, n)}.${EXTENSIONS[type]}`;

// Langue proposée pour une syllabe : arabe si elle contient une lettre arabe, sinon français.
export const langueProposee = (syllabe) => (/[؀-ۿ]/.test(syllabe || '') ? 'ar' : 'fr');

// Liste des langues pour le formulaire : [{ code, nom }].
export const languesAudio = () => LANGUES_AUDIO.map((code) => ({ code, nom: LANGUES[code] ?? code }));

// Vérifie un enregistrement avant l'envoi ; renvoie le message d'erreur, ou null.
export function verifierEnregistrement({ langue, syllabe, mot, duree, type, taille }) {
  if (!LANGUES_AUDIO.includes(langue)) return 'Choisissez la langue de l\'enregistrement.';
  const s = String(syllabe || '').trim();
  if (!s) return 'Indiquez ce que vous lisez : syllabe, lettre, mot ou terme.';
  if (s.length > SYLLABE_MAX) return `Le terme dépasse ${SYLLABE_MAX} caractères.`;
  if (String(mot || '').trim().length > MOT_MAX) return `Le mot-exemple dépasse ${MOT_MAX} caractères.`;
  if (!typeDeBase(type)) return 'Format audio non pris en charge par ce navigateur.';
  if (!(duree > 0)) return 'Enregistrez d\'abord votre voix.';
  if (duree > DUREE_MAX + 1) return `L'enregistrement dépasse ${DUREE_MAX} secondes.`;
  if (taille > TAILLE_MAX) return 'Le fichier dépasse 1 Mo : enregistrez plus court.';
  return null;
}

// Clé de recherche d'une voix : langue + syllabe (NFC, espaces retirés, minuscules pour le latin).
export const cleVoix = (langue, syllabe) => `${langue}|${String(syllabe || '').normalize('NFC').trim().toLowerCase()}`;

// Voix rangées par clé, les plus anciennes d'abord (la première enregistrée sert par défaut) : Map clé → [fiches].
export function indexerVoix(liste) {
  const m = new Map();
  for (const a of [...liste].sort((x, y) => (x.creeLe?.toMillis?.() ?? 0) - (y.creeLe?.toMillis?.() ?? 0) || x.n - y.n)) {
    const k = cleVoix(a.langue, a.syllabe);
    if (!m.has(k)) m.set(k, []);
    m.get(k).push(a);
  }
  return m;
}

// ---------- Formulaire unique : détection de la langue et de la nature ----------
// Un seul champ « ce que je lis » ; on en déduit :
//  - la langue : écriture arabe → ar ; tifinagh → kab ; latin → la langue choisie (français par défaut) ;
//  - la nature : « syllabe » (une seule syllabe dite : بَ, بَا, ba, bou), « mot » (un seul mot : ses syllabes vont
//    dans le champ facultatif quand il est arabe) ou « terme » (plusieurs mots, expression) ;
//  - le son de la syllabe (fiche à laquelle l'enregistrement se rattache), quand il est connu.
// Renvoie { terme, langue, nature, son, syllabes: [clés], facultatif }.
const VOYELLES_LATINES = 'aeiouyàâäéèêëîïôöùûü';
export function analyserTerme(texte, langueLatine = 'fr') {
  const terme = String(texte || '').normalize('NFC').trim().replace(/\s+/g, ' ');
  const vide = { terme, langue: null, nature: null, son: null, syllabes: [], facultatif: '' };
  if (!terme) return vide;
  const plusieurs = terme.includes(' ');
  if (/[؀-ۿ]/.test(terme)) {
    if (plusieurs) return { ...vide, langue: 'ar', nature: 'terme' };
    const dites = syllabes(terme).filter((s) => cleSyllabe(s));
    const cles = dites.map(cleSyllabe);
    // Syllabe : enregistrée sous sa forme de base (أَ → ءَ), celle que 🔊 et le clavier parlant cherchent.
    if (cles.length === 1) return { ...vide, terme: cles[0], langue: 'ar', nature: 'syllabe', son: dites[0].son, syllabes: cles };
    return { ...vide, langue: 'ar', nature: 'mot', son: null, syllabes: cles, facultatif: cles.join(' ') };
  }
  if (/[ⴰ-⵿]/.test(terme)) return { ...vide, langue: 'kab', nature: plusieurs ? 'terme' : [...terme].length <= 2 ? 'syllabe' : 'mot' };
  if (plusieurs) return { ...vide, langue: langueLatine, nature: 'terme' };
  // Syllabe latine : une lettre seule, ou des consonnes puis des voyelles, 4 lettres au plus (ba, bou, cha, tchi).
  const bas = terme.toLowerCase();
  // Une lettre seule (b, k) compte comme une syllabe : la lettre avec soukoun.
  const syllabe = [...bas].length === 1 || bas.length <= 4 && new RegExp(`^[^${VOYELLES_LATINES}]{0,3}[${VOYELLES_LATINES}]{1,3}$`, 'u').test(bas);
  if (syllabe) {
    const lettre = LETTRES_FR[bas[0]];
    return { ...vide, langue: langueLatine, nature: 'syllabe', son: langueLatine === 'fr' && lettre ? lettre.son : null };
  }
  return { ...vide, langue: langueLatine, nature: 'mot' };
}

// Contributeurs de la banque de voix (page À propos) : nom affiché et nombre d'enregistrements, du plus grand au plus petit.
export function contributeursVoix(fiches) {
  const parNom = new Map();
  for (const f of fiches ?? []) {
    const nom = String(f.auteurNom ?? '').trim() || 'membre';
    parNom.set(nom, (parNom.get(nom) ?? 0) + 1);
  }
  return [...parNom].map(([nom, n]) => ({ nom, n })).sort((a, b) => b.n - a.n || a.nom.localeCompare(b.nom, 'fr'));
}
