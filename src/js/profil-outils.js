// Profil public « Qui suis-je » : fonctions pures (testées par npm test, tests/profil.test.mjs).
// Décision du 30 nov. 2026 (docs/DECISIONS.md) : profil d'un membre visible par tous les visiteurs ; courriel et
// mot de passe seulement dans « Mon compte », pour le propriétaire. Route : #/profil/<uid> (l'uid ne change jamais,
// le nom peut changer tous les 30 jours).
import { echapper } from './commentaires-format.js';

export const PRESENTATION_MAX = 3000; // même limite que firestore.rules (profils/{uid})

// Retour en arrière des pages ouvertes depuis n'importe où (profil, Aide, Statistiques) : revient à la page
// précédente de l'application (app.js, data-retour) ; arrivé directement par l'adresse, mène à l'accueil.
// Règle de l'auteur (30 nov. 2026) : toute fenêtre ou page a un retour, une croix ou un bouton « Annuler ».
export const LIEN_RETOUR = '<a class="retour" href="#/" data-retour>← Retour</a>';

export const lienProfil = (uid) => `#/profil/${encodeURIComponent(uid)}`;

// uid demandé par l'adresse, ou null si ce n'est pas une adresse de profil.
export function uidDuLien(hash) {
  const m = String(hash || '').match(/^#\/profil\/([^/?#]+)$/);
  if (!m) return null;
  try { return decodeURIComponent(m[1]); } catch { return null; }
}

// Signature d'un contenu : lien vers le profil quand le contenu a un compte (auteurUid), sinon texte simple
// (commentaires importés sans compte, anonymes). classe : classe CSS déjà utilisée par l'écran (« auteur »…).
export function signatureHtml(nom, uid, classe = '') {
  const c = classe ? ` class="${classe}"` : '';
  // Auteur sans compte (interprétations importées : identifiant « import-… ») : pas de lien de profil.
  if (!uid || String(uid).startsWith('import-')) return `<span${c}>${echapper(nom)}</span>`;
  return `<a${c ? ` class="${classe} lien-profil"` : ' class="lien-profil"'} href="${lienProfil(uid)}" title="Profil de ${echapper(nom)}">${echapper(nom)}</a>`;
}

// Lien vers ce qu'un commentaire commente : verset, entrée du lexique ou article ; libellé affiché.
export function cibleCommentaire(c) {
  if (c?.type === 'verset') return { href: `#/q/${encodeURIComponent(c.cle)}`, libelle: c.cle, genre: 'Commentaire', arabe: false };
  if (c?.type === 'lexique') return { href: `#/lexique/${encodeURIComponent(c.cle)}`, libelle: c.cle, genre: 'Interprétation', arabe: true };
  if (c?.type === 'article') return { href: `#/article/${encodeURIComponent(c.cle)}`, libelle: 'un article', genre: 'Commentaire', arabe: false };
  return null;
}

// Extrait d'un texte sur une ligne (aperçu des contributions).
export function extraitCourt(texte, max = 160) {
  const t = String(texte || '').replace(/\s+/g, ' ').trim();
  return t.length > max ? `${t.slice(0, max - 1).trimEnd()}…` : t;
}

// « Membre depuis novembre 2026 ».
export function moisAnnee(date) {
  const d = date?.toDate ? date.toDate() : date instanceof Date ? date : null;
  return d ? d.toLocaleDateString('fr-CA', { month: 'long', year: 'numeric' }) : '';
}

// Ligne des nombres de contributions : seulement ceux qui ne sont pas nuls (null = inconnu, omis).
export function resumeContributions({ commentaires, interpretations, fils, articles }) {
  const p = (n, un, plusieurs) => `${n} ${n > 1 ? plusieurs : un}`;
  return [
    commentaires ? p(commentaires, 'commentaire', 'commentaires') : '',
    interpretations ? p(interpretations, 'interprétation', 'interprétations') : '',
    fils ? p(fils, 'fil du forum', 'fils du forum') : '',
    articles ? p(articles, 'article', 'articles') : '',
  ].filter(Boolean).join(' · ');
}
