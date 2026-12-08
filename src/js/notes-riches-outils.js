// Notes riches (coller tout le presse-papiers, chantier C du 8 déc. 2026, docs/maquettes/notes-coller.html) :
// fonctions pures, testées par npm test (tests/notes-riches.test.mjs).

export const LIMITES_NOTE = {
  image: 5 * 1024 * 1024, // après réduction (storage.rules)
  fichier: 10 * 1024 * 1024, // pièce jointe (storage.rules)
  images: 20, // par note
  pieces: 10, // par note (firestore.rules)
  largeur: 1600, // largeur maximale d'une image, en pixels
  html: 300000, // firestore.rules
};

export const TYPES_IMAGE = ['image/png', 'image/jpeg', 'image/gif', 'image/webp'];
// Images que le navigateur sait lire mais que l'on réencode (HEIC de l'iPhone, BMP, TIFF…).
export const estImage = (type) => /^image\//.test(type || '') && !/svg/.test(type);
// Pièce jointe refusée par storage.rules : pages web, SVG, JavaScript (ouverts, ils s'exécuteraient).
export const fichierInterdit = (type) => /^(text\/html|application\/xhtml|image\/svg|.*javascript)/.test(type || '');

// Chemin Storage d'une adresse de téléchargement Firebase (« …/o/notes%2Fuid%2Fid%2Fimages%2Fa.png?alt=media… »).
export function cheminDepuisUrl(url) {
  const m = String(url ?? '').match(/\/o\/([^?#]+)/);
  if (!m) return null;
  try { return decodeURIComponent(m[1]); } catch { return null; }
}

// Chemins Storage des images d'une note (attribut src des <img> du HTML), sans doublon.
export function imagesDuHtml(html) {
  const chemins = new Set();
  for (const m of String(html ?? '').matchAll(/<img\b[^>]*\bsrc\s*=\s*(["'])(.*?)\1/gi)) {
    const c = cheminDepuisUrl(m[2].replace(/&amp;/g, '&'));
    if (c && c.startsWith('notes/')) chemins.add(c);
  }
  return [...chemins];
}

// Fichiers à effacer de Storage après un enregistrement : ceux de la note avant, ou envoyés pendant l'édition, qui ne
// sont plus ni dans le HTML ni dans les pièces jointes (décision de l'auteur, 8 déc. 2026).
export function fichiersOrphelins({ avant = [], envoyes = [], apres = [] }) {
  const garde = new Set(apres);
  return [...new Set([...avant, ...envoyes])].filter((c) => c && !garde.has(c));
}

// Tous les fichiers d'une note : images du HTML et pièces jointes.
export const fichiersDeNote = (n) => [...imagesDuHtml(n?.html), ...(n?.pieces || []).map((p) => p.chemin)].filter(Boolean);

// Images d'un HTML collé que le navigateur ne peut pas lire : copiées de Word sur ordinateur (« file:/// », chemin d'un
// fichier temporaire) ou d'une autre application (« cid: », « blob: » d'une autre page).
export function imagesIllisibles(html) {
  return [...String(html ?? '').matchAll(/<img\b[^>]*\bsrc\s*=\s*(["'])\s*(file:|cid:|blob:)/gi)].length
    + [...String(html ?? '').matchAll(/<v:imagedata\b/gi)].length;
}

// Texte sans balises d'un HTML de note (filtres, extraits, mentions, notifications) : un saut de ligne par bloc.
export function texteDeHtml(html) {
  return String(html ?? '')
    .replace(/<(style|script)[^>]*>[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|li|h[1-6]|blockquote|tr|table|ul|ol)>/gi, '\n')
    .replace(/<\/(td|th)>/gi, '\t')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#0?39;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/[ \t]+\n/g, '\n').replace(/\n[ \t]+/g, '\n').replace(/[ \t]{2,}/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

const echapper = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Texte simple (note d'avant, texte collé sans mise en forme) → HTML : un paragraphe par bloc, <br> par ligne.
export function htmlDeTexte(texte) {
  const blocs = String(texte ?? '').replace(/\r\n?/g, '\n').split(/\n{2,}/).map((b) => b.trim()).filter(Boolean);
  return blocs.map((b) => `<p>${echapper(b).replace(/\n/g, '<br>')}</p>`).join('');
}

// Taille réduite d'une image : largeur ≤ max, proportions gardées ; null si rien à réduire.
export function tailleReduite(largeur, hauteur, max = LIMITES_NOTE.largeur) {
  if (!(largeur > 0 && hauteur > 0) || largeur <= max) return null;
  return { largeur: max, hauteur: Math.round((hauteur * max) / largeur) };
}

// Une image peut-elle partir telle quelle ? (type accepté par Storage, pas trop large, pas trop lourde)
export function imageTelleQuelle({ type, taille, largeur }) {
  return TYPES_IMAGE.includes(type) && largeur <= LIMITES_NOTE.largeur && taille <= 1.5 * 1024 * 1024;
}

// Nom d'un fichier dans Storage : horodatage + nom d'origine sans caractères gênants (60 derniers caractères).
export function nomStockage(nom, maintenant = Date.now()) {
  const propre = String(nom || 'fichier').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\w.-]+/g, '_').slice(-60);
  return `${maintenant.toString(36)}-${propre || 'fichier'}`;
}

// Taille lisible : « 48 Ko », « 1,2 Mo ».
export function tailleLisible(octets) {
  const n = Number(octets) || 0;
  if (n < 1024 * 1024) return `${Math.max(1, Math.round(n / 1024))} Ko`;
  return `${(n / (1024 * 1024)).toLocaleString('fr-CA', { maximumFractionDigits: 1 })} Mo`;
}

// Icône d'une pièce jointe selon son type.
export function iconePiece(type) {
  const t = String(type || '');
  if (/pdf/.test(t)) return '📄';
  if (/word|document|rtf|odt/.test(t)) return '📝';
  if (/sheet|excel|csv/.test(t)) return '📊';
  if (/^audio\//.test(t)) return '🎵';
  if (/^video\//.test(t)) return '🎬';
  if (/^image\//.test(t)) return '🖼';
  if (/zip|compressed|rar|7z/.test(t)) return '🗜';
  return '📎';
}

// Bilan d'un collage, en une phrase : « Collé : 1 image, 1 tableau, 2 fichiers joints. »
export function bilanCollage({ images = 0, tableaux = 0, pieces = 0, illisibles = 0, refuses = [] } = {}) {
  const p = (n, un, plusieurs) => `${n} ${n > 1 ? plusieurs : un}`;
  const faits = [images && p(images, 'image', 'images'), tableaux && p(tableaux, 'tableau', 'tableaux'),
    pieces && p(pieces, 'fichier joint', 'fichiers joints')].filter(Boolean);
  const phrases = [];
  if (faits.length) phrases.push(`Collé : ${faits.join(', ')}.`);
  if (illisibles) {
    phrases.push(`${p(illisibles, 'image n\'a pas pu être lue', 'images n\'ont pas pu être lues')} (copiée${illisibles > 1 ? 's' : ''} depuis Word ou une autre application) : copiez chaque image à part, ou joignez le fichier.`);
  }
  for (const r of refuses) phrases.push(r);
  return phrases.join(' ');
}
