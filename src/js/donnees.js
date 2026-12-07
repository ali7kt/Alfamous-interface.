// Chargement des données (fichiers JSON servis par Firebase Hosting), avec mémoire en session.
const BASE = './donnees';
// Version des données, ajoutée à chaque adresse (les fichiers de donnees/ sont gardés 24 h par le navigateur) : calculée
// par « npm run construire » (empreinte de dist/donnees, scripts/lib/version-donnees.mjs), qui remplace « dev » ci-dessous.
// Ne plus la changer à la main. « dev » : serveur local (npm run servir), qui ne garde rien en cache.
const VERSION = 'dev';
export const VERSION_DONNEES = VERSION;
const cache = new Map();
// Adresse d'un fichier de données, version comprise (le service worker garde les réponses à cette adresse exacte).
export const adresseDonnees = (chemin) => `${BASE}/${chemin}${chemin.includes('?') ? '&' : '?'}d=${VERSION}`;
const num = (s) => String(s).padStart(3, '0');

function charger(chemin, type = 'json') {
  if (!cache.has(chemin)) {
    cache.set(chemin, fetch(adresseDonnees(chemin)).then((r) => {
      if (!r.ok) throw new Error(`${chemin} : ${r.status}`);
      return type === 'json' ? r.json() : r.text();
    }).catch((e) => { cache.delete(chemin); throw e; }));
  }
  return cache.get(chemin);
}

export const sourates = () => charger('sourates.json');
export const texte = (s) => charger(`texte/${num(s)}.json`);
export const mots = (s) => charger(`mots/${num(s)}.json`);
// Mot à mot facultatif (le verset s'affiche sans) mais jamais en silence (robustesse, 7 déc. 2026) : un avis le dit.
export const motsSiPossible = (s) => mots(s).catch(async () => {
  try { (await import('./avis.js')).avis('Mot à mot indisponible pour l’instant (réseau ?) : versets affichés sans le mot à mot.', { cle: 'mots-indisponibles' }); } catch { /* hors page */ }
  return null;
});
export const racines = () => charger('racines.json');
export const syllabes = () => charger('syllabes.json'); // index des syllabes du Coran (onglet Sons)
export const langues = () => charger('traductions/langues.json');
export const traductionsDisponibles = () => charger('traductions/disponibles.json').catch(() => []);

async function toutes(fonction) {
  const liste = await Promise.all(Array.from({ length: 114 }, (_, i) => fonction(i + 1)));
  return new Map(liste.map((d) => [d.sourate, d]));
}
export const toutLeTexte = () => toutes(texte);
export const tousLesMots = () => toutes(mots);

// Traduction tanzil : « sourate|verset|texte » par ligne ; lignes « # » = commentaires de licence.
export async function traduction(id) {
  const brut = await charger(`traductions/${id}.txt`, 'text');
  const carte = new Map();
  for (const ligne of brut.split(/\r?\n/)) {
    const m = ligne.match(/^(\d+)\|(\d+)\|(.*)$/);
    if (m) carte.set(`${m[1]}:${m[2]}`, m[3]);
  }
  return carte;
}
