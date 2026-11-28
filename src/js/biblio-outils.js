// Biblio : fonctions pures (testées par npm test, tests/biblio.test.mjs), mêmes bornes que les règles Firestore.
import { normaliserCle } from './lexique-outils.js';

export const TYPES_BIBLIO = { article: 'Article', livre: 'Livre', audio: 'Audio', video: 'Vidéo', site: 'Site' };
export const LANGUES_BIBLIO = { fr: 'français', en: 'anglais', ar: 'arabe', ber: 'tamazight', autre: 'autre langue' };
export const LIMITES_BIBLIO = {
  titre: 200, auteurs: 200, annee: 20, url: 1000, resumeMin: 300, resumeMax: 3000, utilite: 1000, liens: 20, lien: 100, motif: 500,
};
// Champs du contenu d'une fiche (ceux que l'on modifie, et que garde l'historique versions/{n}).
export const CHAMPS_CONTENU = ['titre', 'type', 'auteurs', 'langue', 'annee', 'url', 'resume', 'utilite', 'liens'];
export const STATUTS_BIBLIO = { proposee: 'proposée', publiee: 'publiée', refusee: 'refusée', masquee: 'masquée' };

// Liens d'une fiche, saisis séparés par « · », virgule, point-virgule ou saut de ligne :
//   « 2:153 » verset ; « r:صبر » ou un mot arabe seul racine ; « l:… » ou « lexique:… » (ou tout autre texte) entrée du lexique.
// Forme enregistrée : « 2:153 », « r:صبر », « l:clé » (doublons retirés, 20 au plus).
export function analyserLiens(texte) {
  const sortie = [];
  for (const brut of String(texte || '').split(/[·,;\n،]+/)) {
    const t = brut.trim();
    if (!t) continue;
    let l;
    const v = t.match(/^(\d{1,3})\s*:\s*(\d{1,3})$/);
    if (v) l = `${Number(v[1])}:${Number(v[2])}`;
    else if (/^r\s*:/i.test(t)) l = `r:${normaliserCle(t.replace(/^r\s*:/i, '')).replace(/\s/g, '')}`;
    else if (/^(l|lexique)\s*:/i.test(t)) l = `l:${normaliserCle(t.replace(/^(l|lexique)\s*:/i, ''))}`;
    else if (/^[ء-يٱً-ٰٟ]+$/.test(t)) l = `r:${normaliserCle(t)}`;
    else l = `l:${normaliserCle(t)}`;
    if (l.length <= 2 || l.length > LIMITES_BIBLIO.lien || sortie.includes(l)) continue;
    sortie.push(l);
    if (sortie.length >= LIMITES_BIBLIO.liens) break;
  }
  return sortie;
}

// Liens enregistrés → texte du champ de saisie (inverse d'analyserLiens).
export const liensEnTexte = (liens = []) => liens.map((l) => (l.startsWith('r:') ? l.slice(2) : l.startsWith('l:') ? `lexique:${l.slice(2)}` : l)).join(' · ');

// Un lien → { href, libelle, arabe } pour l'affichage.
export function cibleLien(l) {
  const q = (x) => `#/q/${encodeURIComponent(x)}`;
  if (l.startsWith('r:')) return { href: q(l), libelle: 'racine', cle: l.slice(2), arabe: true };
  if (l.startsWith('l:')) return { href: `#/lexique/${encodeURIComponent(l.slice(2))}`, libelle: 'lexique', cle: l.slice(2), arabe: /[؀-ۿ]/.test(l) };
  return { href: q(l), libelle: 'verset', cle: l, arabe: false };
}

// Vérification du formulaire ; '' si tout va bien.
export function verifierRessource(d) {
  const L = LIMITES_BIBLIO;
  if (!/^https:\/\/\S+$/.test(d.url || '')) return 'Lien attendu : une adresse qui commence par https://';
  if (d.url.length > L.url) return 'Lien trop long.';
  if (!d.titre) return 'Le titre est vide.';
  if (d.titre.length > L.titre) return `Titre trop long (${L.titre} caractères au plus).`;
  if (!TYPES_BIBLIO[d.type]) return 'Choisissez le type de ressource.';
  if (!LANGUES_BIBLIO[d.langue]) return 'Choisissez la langue.';
  if ((d.auteurs || '').length > L.auteurs) return `Auteur(s) : ${L.auteurs} caractères au plus.`;
  if ((d.annee || '').length > L.annee) return `Année : ${L.annee} caractères au plus.`;
  if ((d.resume || '').length < L.resumeMin) return `Résumé trop court : ${(d.resume || '').length} / ${L.resumeMin} caractères au moins.`;
  if (d.resume.length > L.resumeMax) return `Résumé trop long (${L.resumeMax} caractères au plus).`;
  if ((d.utilite || '').length > L.utilite) return `« Pourquoi c'est utile » : ${L.utilite} caractères au plus.`;
  return '';
}

// Contenu d'une fiche, dans l'ordre des champs (versions, comparaison « aucun changement »).
export const contenuDe = (r) => Object.fromEntries(CHAMPS_CONTENU.map((k) => [k, k === 'liens' ? [...(r[k] || [])] : r[k] ?? '']));
export const memeContenu = (a, b) => JSON.stringify(contenuDe(a)) === JSON.stringify(contenuDe(b));

// Domaine affiché à côté du lien (« archive.org »).
export function domaine(url) {
  try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return ''; }
}
