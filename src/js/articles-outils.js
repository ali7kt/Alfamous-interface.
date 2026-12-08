// Articles : fonctions pures (testées par npm test, tests/articles.test.mjs). Modèle : docs/ARTICLES.md.
import { echapper, dateCourte } from './commentaires-format.js';

export const FAMILLES = {
  racines: 'Analyses de racines',
  critiques: 'Articles critiques',
  identite: 'Identité amazighe & kabyle',
  reflexions: 'Autres réflexions',
};
export const LIMITES = { titre: 200, resume: 500, libelles: 10, libelle: 40, corps: 300000, versets: 300, slug: 100 };

// Adresse lisible (slug) à partir d'un titre : minuscules sans accents, lettres latines et chiffres, tirets.
// Les lettres arabes et les signes de translittération (ʿ ʾ) sont retirés ; ṣ, ḥ… perdent leur point.
// Un titre sans lettre latine donne '' : l'appelant complète (date, identifiant).
export function slugifier(titre, max = LIMITES.slug) {
  const s = String(titre ?? '')
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '') // accents et points souscrits (décomposés par NFKD)
    .toLowerCase()
    .replace(/[œ]/g, 'oe').replace(/[æ]/g, 'ae').replace(/ß/g, 'ss')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  if (s.length <= max) return s;
  const coupe = s.slice(0, max);
  return (coupe.includes('-') ? coupe.slice(0, coupe.lastIndexOf('-')) : coupe).replace(/-+$/g, '');
}

export const slugValide = (s) => typeof s === 'string' && s.length >= 3 && s.length <= LIMITES.slug
  && /^[a-z0-9]+(-[a-z0-9]+)*$/.test(s);

// Slug d'un article importé de Blogger : chemin « /AAAA/MM/<slug>.html » ; un slug générique (« blog-post »,
// trop court, ou suffixé « _0106756503 ») est complété par l'année et le mois pour rester unique et lisible.
export function slugDepuisBlogger(chemin) {
  const m = String(chemin ?? '').match(/^\/(\d{4})\/(\d{2})\/([^/]+?)\.html$/);
  if (!m) return '';
  const [, annee, mois, brut] = m;
  let s = slugifier(brut.replace(/_\d+$/, ''));
  if (!slugValide(s) || s === 'blog-post') s = `${s && s !== 'blog-post' ? s + '-' : 'article-'}${annee}-${mois}`;
  return s;
}

// Références de versets « s:v » repérées dans un texte (19:26, 19.26, 2 : 183), dans l'ordre d'apparition et
// sans doublon ; seules les références qui existent (sourates = [{ n, versets }]) sont gardées.
// Avec un point, la référence doit être sûre (option prudent, utilisée par l'import) : sourate ou verset ≥ 10, ou
// « verset », « sourate », « Coran », « v. », « S. » juste avant — sinon « 2.1 » est un numéro de section.
export function versetsDansTexte(texte, sourates, { prudent = false } = {}) {
  const max = new Map((sourates ?? []).map((s) => [s.n, s.versets]));
  const vus = new Set();
  const t = String(texte ?? '');
  // Pas collé à un autre nombre (« 10.11.2024 », « 1.2.3 ») ; une ponctuation finale (« 19.26, ») est acceptée.
  const re = /(?<!\d|\d[.,:/])(\d{1,3})\s?([:.])\s?(\d{1,3})(?!\d|[.,:/]\d)/g;
  for (const m of t.matchAll(re)) {
    const s = Number(m[1]); const v = Number(m[3]);
    if (!max.has(s) || v < 1 || v > max.get(s)) continue;
    if (prudent && m[2] === '.' && s < 10 && v < 10
      && !/(verset|versets|sourate|coran|qur'?an|\bv\.|\bs\.|\()\s*[\w'’ -]{0,12}$/i.test(t.slice(Math.max(0, m.index - 30), m.index))) continue;
    vus.add(`${s}:${v}`);
  }
  return [...vus];
}

// Sourates des versets cités, triées : une seule requête Firestore par sourate affichée (array-contains).
export const souratesDe = (versets) => [...new Set((versets ?? []).map((r) => Number(String(r).split(':')[0])))]
  .filter((n) => n >= 1 && n <= 114).sort((a, b) => a - b);

// Libellés : espaces simples, 40 caractères, sans doublon (casse ignorée), 10 au plus.
export function nettoyerLibelles(liste) {
  const vus = new Set(); const res = [];
  for (const brut of liste ?? []) {
    const l = String(brut ?? '').replace(/\s+/g, ' ').trim().slice(0, LIMITES.libelle);
    const k = l.toLocaleLowerCase('fr');
    if (l && !vus.has(k)) { vus.add(k); res.push(l); }
  }
  return res.slice(0, LIMITES.libelles);
}

// Les versets marqués « cité » du panneau Contexte deviennent les champs publics versets et sourates.
export function champsCites(contexte) {
  const versets = [...new Set((contexte?.versets ?? []).filter((v) => v?.cite).map((v) => v.ref))]
    .filter((r) => /^\d{1,3}:\d{1,3}$/.test(r)).slice(0, LIMITES.versets);
  return { versets, sourates: souratesDe(versets) };
}

// ---------- Texte du corps et chapeau (7 déc. 2026, boîte de dépôt « Recherche et résumé des articles ») ----------
// Texte brut du corps HTML (sans balises, entités courantes décodées) : filtre de la liste et comparaison au résumé.
// Pur (sans DOM) : servi aussi aux pages publiques construites par Node.
const ENTITES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', laquo: '«', raquo: '»', hellip: '…', rsquo: '’', lsquo: '‘', ndash: '–', mdash: '—' };
export function texteDuCorps(html) {
  return String(html ?? '')
    .replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => {
      if (e[0] === '#') { const n = e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : Number(e.slice(1)); return Number.isFinite(n) ? String.fromCodePoint(n) : m; }
      return ENTITES[e.toLowerCase()] ?? m;
    })
    .replace(/\s+/g, ' ')
    .trim();
}

// Forme de comparaison : minuscules, sans accents ni voyelles arabes, lettres et chiffres seulement.
const comparable = (t) => String(t ?? '').normalize('NFD').replace(/[̀-ًͯ-ٰٟ]/g, '')
  .toLocaleLowerCase('fr').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

// Le chapeau (résumé) est-il utile en tête de l'article ? Non quand le texte commence déjà par lui : résumés importés de
// Blogger faits des premiers mots du texte (« … » final ignoré). Le résumé reste pour la liste, la description et
// Open Graph des pages publiques et le Dossier pour Claude.
export function chapeauUtile(resume, corpsHtml) {
  const r = comparable(String(resume ?? '').replace(/(…|\.\.\.)\s*$/, ''));
  if (!r) return false;
  const debut = comparable(texteDuCorps(corpsHtml)).slice(0, r.length + 300);
  return !debut.includes(r);
}

// Images d'articles à garder pour la lecture hors connexion (robustesse, 7 déc. 2026) : image de couverture et <img>
// du texte, adresses https seulement, sans doublon.
export function imagesDesArticles(articles) {
  const vues = new Set();
  for (const a of articles ?? []) {
    if (/^https:\/\//.test(a?.image || '')) vues.add(a.image);
    for (const m of String(a?.corps ?? '').matchAll(/<img\b[^>]*?\ssrc\s*=\s*["']([^"']+)["']/gi)) {
      const url = m[1].replace(/&amp;/g, '&');
      if (/^https:\/\//.test(url)) vues.add(url);
    }
  }
  return [...vues];
}

// Liste des articles (8 déc. 2026, demande E) : plus de colonne Date ; chaque article se termine par une ligne
// discrète « Auteur · 8 déc. 2026 » (brouillon ou retiré : « Auteur · modifié le … »).
export const signeListe = (a) => `<span class="art-signe">${a.auteurNom ? `${echapper(a.auteurNom)} · ` : ''}${a.statut && a.statut !== 'publie' ? `modifié le ${dateCourte(a.modifieLe)}` : dateCourte(a.publieLe)}</span>`;
