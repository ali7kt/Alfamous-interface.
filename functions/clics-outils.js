// Journal des clics (chantier 3 du plan d'ergonomie) : fonctions pures, testées par npm test (tests/clics.test.mjs).
// Décisions de l'auteur (30 nov. 2026) : les visiteurs anonymes comptent ; compteurs publics sur chaque contenu ;
// une même personne compte une fois par session (dédoublonnage dans le navigateur, src/js/clics.js) ; l'auteur compte
// aussi, et chaque modification enregistrée compte (« ça prouve un intérêt »).
//
// Une clé désigne ce qui est compté :
//   article:<id>       lecture d'un article publié
//   fil:<id>           ouverture d'un fil du forum
//   profil:<uid>       visite d'un profil « Qui suis-je »
//   verset:<s>:<v>     verset consulté par sa référence (ex. 2:255, ou une plage de 10 versets au plus)
//   recherche:<q>      recherche de mots ou de racines (forme canonique de la requête)
//   lexique:<clé>      ouverture d'une entrée du lexique (mot, racine ou expression ; clé enregistrée, sans voyelles)
//   temoignage:<id>    lecture d'un témoignage non masqué
//   biblio:<id>        ouverture d'une ressource publiée de la Biblio
//   commentaire:<id>   commentaire (verset, lexique, article) affiché quand on ouvre les commentaires
// Les listes (articles, forum, lexique, témoignages, Biblio) affichent les compteurs sans rien compter.
// Les compteurs vivent dans compteurs/{id} { type, cle, n, maj } : écrits et lus seulement par le serveur
// (Cloud Functions clics et palmares), fermés au navigateur par les règles.
import { createHash } from 'node:crypto';
import { ErreurMembres } from './membres-outils.js';

export const TYPES = ['article', 'fil', 'profil', 'verset', 'recherche', 'lexique', 'temoignage', 'biblio', 'commentaire'];
// Clés comptées par appel : au plus 10 versets, 40 commentaires et 3 autres objets (contenu, recherche, entrée).
export const QUOTAS = { verset: 10, commentaire: 40, autre: 3 };
export const MAX_COMPTER = QUOTAS.verset + QUOTAS.commentaire + QUOTAS.autre;
export const quotaDe = (type) => (type === 'verset' || type === 'commentaire' ? type : 'autre');
export const MAX_LIRE = 60; // clés lues par appel (une page de 50 versets + quelques contenus)
export const RECHERCHE_MAX = 80;
export const LEXIQUE_MAX = 200; // comme les clés du lexique (src/js/lexique-outils.js)
export const SEUIL_RECHERCHE_PALMARES = 5; // une recherche n'est montrée au palmarès qu'à partir de 5 sessions

// Nombre de versets de chaque sourate (index 0 = sourate 1), pour refuser un verset qui n'existe pas.
export const NB_VERSETS = [7, 286, 200, 176, 120, 165, 206, 75, 129, 109, 123, 111, 43, 52, 99, 128, 111, 110, 98, 135,
  112, 78, 118, 64, 77, 227, 93, 88, 69, 60, 34, 30, 73, 54, 45, 83, 182, 88, 75, 85, 54, 53, 89, 59, 37, 35, 38, 29, 18,
  45, 60, 49, 62, 55, 78, 96, 29, 22, 24, 13, 14, 11, 11, 18, 12, 12, 30, 52, 52, 44, 28, 28, 20, 56, 40, 31, 50, 40, 46,
  42, 29, 19, 36, 25, 22, 17, 19, 26, 30, 20, 15, 21, 11, 8, 8, 19, 5, 8, 8, 11, 11, 8, 3, 9, 5, 4, 7, 3, 6, 3, 5, 4, 5, 6];

const ID = /^[A-Za-z0-9_-]{1,64}$/;
const UID = /^[A-Za-z0-9_-]{1,128}$/;

// Forme canonique d'une recherche : NFC, espaces regroupées, minuscules (« Salat » et « salat » comptent ensemble).
export function normaliserRecherche(q) {
  return String(q ?? '').normalize('NFC').replace(/\s+/g, ' ').trim().toLowerCase();
}

// Clé validée et normalisée → { type, cle, id } (id = identifiant du document compteurs/{id}).
// Lève ErreurMembres('invalid-argument') pour toute clé mal formée.
export function analyserCle(brute) {
  const refus = () => new ErreurMembres('invalid-argument', 'Clé de compteur invalide.');
  if (typeof brute !== 'string' || brute.length > 200) throw refus();
  const i = brute.indexOf(':');
  const type = i > 0 ? brute.slice(0, i) : '';
  const reste = brute.slice(i + 1);
  if (type === 'article' || type === 'fil' || type === 'temoignage' || type === 'biblio' || type === 'commentaire') {
    if (!ID.test(reste)) throw refus();
    return { type, cle: `${type}:${reste}`, id: `${type}-${reste}` };
  }
  if (type === 'profil') {
    if (!UID.test(reste)) throw refus();
    return { type, cle: `profil:${reste}`, id: `profil-${reste}` };
  }
  if (type === 'verset') {
    const m = reste.match(/^(\d{1,3}):(\d{1,3})$/);
    const s = m ? Number(m[1]) : 0; const v = m ? Number(m[2]) : 0;
    if (!m || s < 1 || s > 114 || v < 1 || v > NB_VERSETS[s - 1]) throw refus();
    return { type, cle: `verset:${s}:${v}`, id: `verset-${s}-${v}` };
  }
  if (type === 'recherche') {
    const q = normaliserRecherche(reste);
    if (!q || q.length > RECHERCHE_MAX || /[\p{Cc}<>]/u.test(q)) throw refus();
    // La requête peut contenir « / » ou de l'arabe : l'identifiant du document est une empreinte.
    const id = `recherche-${createHash('sha256').update(q).digest('hex').slice(0, 32)}`;
    return { type, cle: `recherche:${q}`, id };
  }
  if (type === 'lexique') {
    // Clé telle qu'enregistrée (pas de minuscules : la clé du lexique est déjà normalisée par le site).
    const k = reste.normalize('NFC').replace(/\s+/g, ' ').trim();
    if (!k || k.length > LEXIQUE_MAX || /[\p{Cc}<>]/u.test(k)) throw refus();
    return { type, cle: `lexique:${k}`, id: `lexique-${createHash('sha256').update(k).digest('hex').slice(0, 32)}` };
  }
  throw refus();
}

// Demande du navigateur { compter: [clés], lire: [clés] } → listes validées, sans doublon
// (une clé comptée est aussi renvoyée : inutile de la lire en plus).
export function validerDemande(data) {
  const liste = (x, max, nom) => {
    if (x == null) return [];
    if (!Array.isArray(x) || x.length > max) throw new ErreurMembres('invalid-argument', `Liste « ${nom} » invalide (${max} clés au plus).`);
    const vus = new Map();
    for (const c of x) { const k = analyserCle(c); vus.set(k.cle, k); }
    return [...vus.values()];
  };
  const compter = liste(data?.compter, MAX_COMPTER, 'compter');
  const dejaComptees = new Set(compter.map((k) => k.cle));
  const lire = liste(data?.lire, MAX_LIRE, 'lire').filter((k) => !dejaComptees.has(k.cle));
  for (const [q, max] of Object.entries(QUOTAS)) {
    if (compter.filter((k) => quotaDe(k.type) === q).length > max) throw new ErreurMembres('invalid-argument', 'Trop de clés à compter.');
  }
  return { compter, lire };
}

// Contenu public ? (on ne compte que ce que tout visiteur peut voir : article publié, fil publié non masqué,
// commentaire non masqué, profil existant…). doc : données du document Firestore (ou undefined s'il n'existe pas).
export function comptable(type, doc) {
  if (type === 'verset' || type === 'recherche') return true;
  if (!doc) return false;
  if (type === 'article') return doc.statut === 'publie';
  if (type === 'fil') return doc.publie === true && !doc.masque;
  if (type === 'temoignage' || type === 'commentaire') return !doc.masque;
  if (type === 'biblio') return doc.statut === 'publiee';
  if (type === 'lexique') return doc.existe === true; // au moins une interprétation de cette clé
  return type === 'profil';
}

// Libellé d'une recherche au palmarès : rien de ce qui ressemble à une adresse ou à un numéro de téléphone
// (une requête tapée par erreur ne doit pas être publiée).
export function recherchePubliable(q) {
  return !/@|https?:|www\.|\d{6,}/i.test(q);
}
