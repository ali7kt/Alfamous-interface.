// Noms affichés des membres : fonctions pures (testées par npm test, tests/noms.test.mjs).
// Maquette validée le 29 nov. 2026 : docs/maquettes/mon-compte.html.
// - Le nom signe les contenus : il est posé par le serveur dans le jeton (revendication « nom »), jamais par la page.
// - Unique : comparé sans majuscules, accents ni espaces superflues (cleNom).
// - Un changement tous les 30 jours (le premier nom, à l'inscription ou à la migration, ne compte pas).
import { ErreurMembres } from './membres-outils.js';

export const NOM_MAX = 60;
export const DELAI_NOM_JOURS = 30;
const JOUR = 24 * 3600 * 1000;

// Nom nettoyé : espaces regroupées, bords retirés ; refus si vide, trop long, ou s'il contient « @ » (mentions)
// ou des caractères de contrôle.
export function validerNom(brut) {
  if (typeof brut !== 'string') throw new ErreurMembres('invalid-argument', 'Indiquez un nom.');
  const nom = brut.normalize('NFC').replace(/\s+/g, ' ').trim();
  if (!nom) throw new ErreurMembres('invalid-argument', 'Indiquez un nom.');
  if (nom.length > NOM_MAX) throw new ErreurMembres('invalid-argument', `Le nom ne doit pas dépasser ${NOM_MAX} caractères.`);
  if (/[@<>\p{Cc}]/u.test(nom)) throw new ErreurMembres('invalid-argument', 'Le nom ne peut pas contenir @, < ou >.');
  return nom;
}

// Clé de comparaison : minuscules, sans accents (ni voyelles arabes), espaces simples.
export function cleNom(nom) {
  return String(nom || '').normalize('NFD').replace(/[̀-ًͯ-ٰٟ]/g, '')
    .toLowerCase().replace(/\s+/g, ' ').trim();
}

// Date (ms) à partir de laquelle un nouveau changement est permis ; null = tout de suite.
export function prochainChangement(depuisMs, maintenantMs = Date.now()) {
  if (!depuisMs) return null;
  const fin = depuisMs + DELAI_NOM_JOURS * JOUR;
  return fin > maintenantMs ? fin : null;
}

// Changement demandé : vérifie le délai et que le nom change vraiment (même clé = refusé, sauf une simple
// correction de majuscules ou d'accents qui, elle, compte comme un changement).
export function verifierChangement({ actuel, nouveau, depuisMs, maintenantMs = Date.now() }) {
  if (actuel && nouveau === actuel) throw new ErreurMembres('failed-precondition', 'Ce nom est déjà le vôtre.');
  const prochain = actuel ? prochainChangement(depuisMs, maintenantMs) : null;
  if (prochain) {
    const d = new Date(prochain).toLocaleDateString('fr-CA', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'America/Toronto' });
    throw new ErreurMembres('failed-precondition', `Prochain changement de nom possible le ${d} (un tous les ${DELAI_NOM_JOURS} jours).`);
  }
}

// Revendications avec le nouveau nom (les autres, dont « niveau », sont gardées).
export function revendicationsNom(actuelles, nom) {
  return { ...(actuelles || {}), nom };
}

// Journal des noms pour l'onglet Membres : à partir des historiques { uid, nom, anciens: [{ nom, jusqua }] },
// une ligne par changement { le, avant, apres }, plus récents en premier.
export function journalDesNoms(historiques, limite = 50) {
  const lignes = [];
  for (const h of historiques) {
    const anciens = [...(h.anciens || [])].sort((a, b) => (a.jusqua || 0) - (b.jusqua || 0));
    anciens.forEach((a, i) => lignes.push({ le: a.jusqua || null, avant: a.nom, apres: anciens[i + 1]?.nom ?? h.nom }));
  }
  return lignes.sort((a, b) => (b.le || 0) - (a.le || 0)).slice(0, limite);
}

// Profil public « Qui suis-je » (profils/{uid}, lisible par tous) à sa création : nom et date d'inscription posés
// par le serveur, présentation vide (le membre l'écrit lui-même, firestore.rules). Jamais de courriel ici.
// inscritMs : date de création du compte (ms) ; une Date est enregistrée comme horodatage par firebase-admin.
export function profilInitial({ nom, cle, inscritMs }) {
  const ms = Number.isFinite(inscritMs) ? inscritMs : Date.now();
  return { nom, cle, inscritLe: new Date(ms), presentation: '', majLe: null, efface: null };
}

// Migration des comptes plus anciens (scripts/migrer-noms.mjs, aussi utilisée par le peuplement des émulateurs).
// comptes : [{ uid, displayName, email, customClaims }] → [{ uid, nom, cle, poser }] (poser = revendication à écrire).
// Les comptes qui ont déjà la revendication « nom » gardent la leur et la réservent en premier ; les autres prennent
// leur nom de profil nettoyé (à défaut le début de leur courriel), suivi de « (2) », « (3) »… s'il est déjà pris.
export function planMigration(comptes) {
  const pris = new Set();
  const plan = [];
  const nettoyer = (t) => String(t || '').normalize('NFC').replace(/[@<>\p{Cc}]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, NOM_MAX).trim();
  for (const c of comptes.filter((x) => x.customClaims?.nom)) {
    pris.add(cleNom(c.customClaims.nom));
    plan.push({ uid: c.uid, nom: c.customClaims.nom, cle: cleNom(c.customClaims.nom), poser: false });
  }
  for (const c of comptes.filter((x) => !x.customClaims?.nom)) {
    const base = nettoyer(c.displayName) || nettoyer(String(c.email || '').split('@')[0]) || 'Membre';
    let nom = base;
    for (let i = 2; pris.has(cleNom(nom)); i++) nom = `${base.slice(0, NOM_MAX - 5)} (${i})`;
    pris.add(cleNom(nom));
    plan.push({ uid: c.uid, nom, cle: cleNom(nom), poser: true });
  }
  return plan;
}
