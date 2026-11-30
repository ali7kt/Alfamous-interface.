// Journal des clics : fonctions pures (testées par npm test, tests/clics.test.mjs).
// Grands nombres abrégés (décision de l'auteur, 30 nov. 2026) : 999 · 1,2 k · 12 k · 3,4 M · 1,2 Md.
// On tronque au lieu d'arrondir : 999 999 ne devient jamais « 1 M » avant d'y être.

const ESPACE = ' '; // espace insécable entre le nombre et l'unité

export function abreger(n) {
  const x = Math.max(0, Math.floor(Number(n) || 0));
  if (x < 1000) return String(x);
  const [div, unite] = x < 1e6 ? [1e3, 'k'] : x < 1e9 ? [1e6, 'M'] : [1e9, 'Md'];
  const v = x / div;
  const t = v < 10 ? Math.floor(v * 10) / 10 : Math.floor(v);
  return `${String(t).replace('.', ',')}${ESPACE}${unite}`;
}

// Nombre complet pour l'infobulle : « 1 234 ».
export const nombreComplet = (n) => Math.max(0, Math.floor(Number(n) || 0)).toLocaleString('fr-CA');

// Ce que mesure chaque compteur (infobulle et lecteur d'écran).
const MESURE = {
  article: ['lecture', 'lectures'],
  fil: ['ouverture', 'ouvertures'],
  profil: ['visite', 'visites'],
  verset: ['consultation', 'consultations'],
  recherche: ['recherche', 'recherches'],
  lexique: ['consultation', 'consultations'],
  temoignage: ['lecture', 'lectures'],
  biblio: ['consultation', 'consultations'],
  commentaire: ['lecture', 'lectures'],
};
export function libelleCompteur(cle, n) {
  const [un, plusieurs] = MESURE[typeDeCle(cle)] || ['clic', 'clics'];
  return `${nombreComplet(n)} ${n > 1 ? plusieurs : un}`;
}
export const typeDeCle = (cle) => String(cle).split(':')[0];

// Clé d'une recherche de mots ou de racines (résultat de analyserRequete) : la requête canonique, qui redonne
// la même recherche quand on la relance (« r:… » pour les racines, « m:… » pour les mots arabes).
// Les options (mot entier, contigus) n'en font pas partie : c'est la même recherche.
export function cleRecherche(r) {
  if (!r?.termes?.length) return null;
  const t = r.termes.join(' ');
  if (r.type === 'racines') return `recherche:r:${t}`;
  if (r.type === 'mots') return `recherche:${r.langue === 'ar' ? 'm:' : ''}${t.toLowerCase()}`;
  return null;
}
// Requête à relancer depuis une clé de recherche (palmarès).
export const requeteDeCle = (cle) => String(cle).replace(/^recherche:/, '');

// Versets comptés pour une demande « s:v » ou « s:v-w » : seulement une consultation ciblée (10 versets au plus) ;
// une sourate entière ou une page ne compte pas pour chacun de ses versets.
export const PLAGE_MAX = 10;
export function versetsComptes(s, de, a) {
  if (!(a >= de) || a - de + 1 > PLAGE_MAX) return [];
  return Array.from({ length: a - de + 1 }, (_, i) => `verset:${s}:${de + i}`);
}
