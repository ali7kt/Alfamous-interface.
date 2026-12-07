// Source de la récitation pour la fenêtre de lecture (lecteur.js) et Apprendre › Lire un verset (apprendre.js).
// Ordre (décision de l'auteur, 7 déc. 2026) : EveryAyah si le membre en a la permission (revendication « everyayah »
// de son jeton, cochée par un admin dans Membres) et que le réseau est là ; sinon sa source personnelle : cet appareil
// (recitation-appareil.js), puis son lien personnel. Visiteur : aucune récitation, aucune requête vers EveryAyah.
// Lien personnel et liste de ses appareils : recitationsPerso/{uid}, privé (lisible et modifiable par lui seul).
import { firebase, avecDelai } from './firebase.js';
import { session, surChangement } from './compte.js';
import { urlAudio } from './lecteur-outils.js';
import { choisirSource, urlDepuisModele, MESSAGES_RECITATION } from './recitation-outils.js';
import { chargerAppareil, appareilRegle, resoudreAppareil } from './recitation-appareil.js';

// Réglages du compte (lien et appareils), gardés aussi sur l'appareil pour écouter sans attendre Firestore.
const CLE_LOCALE = 'alfamousRecitationPerso';
export const perso = { uid: null, lien: '', appareils: {} };
function depuisLocal(uid) {
  try { const d = JSON.parse(localStorage.getItem(CLE_LOCALE) || 'null'); if (d?.uid === uid) return d; } catch { /* rien */ }
  return null;
}
function versLocal() { try { localStorage.setItem(CLE_LOCALE, JSON.stringify(perso)); } catch { /* navigation privée */ } }

export async function chargerPerso() {
  const uid = session.utilisateur?.uid || null;
  if (!uid) { Object.assign(perso, { uid: null, lien: '', appareils: {} }); return perso; }
  Object.assign(perso, { uid, lien: '', appareils: {} }, depuisLocal(uid) || {});
  if (session.niveau < 1) return perso;
  try {
    const d = await avecDelai((async () => {
      const { db, F } = await firebase();
      return (await F.getDoc(F.doc(db, `recitationsPerso/${uid}`))).data() || {};
    })(), 5000);
    Object.assign(perso, { uid, lien: d.lien || '', appareils: d.appareils || {} });
    versLocal();
  } catch { /* hors connexion : la copie locale suffit */ }
  return perso;
}
export async function enregistrerPerso(champs) {
  const uid = session.utilisateur?.uid;
  if (!uid) throw new Error('Connectez-vous.');
  const { db, F } = await firebase();
  await F.setDoc(F.doc(db, `recitationsPerso/${uid}`), { ...champs, majLe: F.serverTimestamp() }, { merge: true });
  Object.assign(perso, champs);
  versLocal();
}

// Identifiant de cet appareil (clé de « appareils » dans le compte) : tiré au hasard une fois, gardé sur l'appareil.
export function idAppareil() {
  try {
    let id = localStorage.getItem('alfamousIdAppareil');
    if (!id) { id = `a${Math.random().toString(36).slice(2, 10)}`; localStorage.setItem('alfamousIdAppareil', id); }
    return id;
  } catch { return 'inconnu'; }
}

let pret = null;
export function initRecitation() {
  pret = Promise.all([chargerAppareil(), chargerPerso()]);
  surChangement(() => { if (session.pret) pret = Promise.all([chargerAppareil(), chargerPerso()]); });
  return pret;
}

// Plan d'écoute au moment du clic (synchrone : la lecture doit partir dans le geste de l'utilisateur).
export function planEcoute() {
  return choisirSource({
    connecte: !!session.utilisateur,
    everyayah: session.everyayah === true && session.verifie,
    enLigne: typeof navigator === 'undefined' || navigator.onLine !== false,
    appareil: appareilRegle(),
    lien: perso.uid === session.utilisateur?.uid && session.niveau >= 1 ? perso.lien : '',
  });
}

// Adresse d'un verset pour une source : chaîne (réseau) ou promesse de { src, sourate? } (appareil).
export function adresseSource(type, s, v) {
  if (type === 'everyayah') return urlAudio(s, v);
  if (type === 'lien') return urlDepuisModele(perso.lien, s, v);
  if (type === 'appareil') return resoudreAppareil(s, v);
  return Promise.reject(Object.assign(new Error(MESSAGES_RECITATION.membre), { lisible: true }));
}
// Pour le moteur de lecture : la source est recalculée à chaque verset (le réseau peut tomber en cours de lecture).
export function adresseVerset(s, v) {
  const p = planEcoute();
  if (p.bloque) return Promise.reject(Object.assign(new Error(MESSAGES_RECITATION[p.bloque]), { lisible: true }));
  return adresseSource(p.type, s, v);
}
// Secours après l'échec d'un verset lu sur le réseau : la source personnelle suivante, ou null.
export function adresseSecours(s, v, dejaEssaye) {
  const p = planEcoute();
  if (p.bloque) return null;
  const suivante = [p.type, ...p.secours].filter((t) => !dejaEssaye.includes(t))[0];
  return suivante ? { type: suivante, adresse: adresseSource(suivante, s, v) } : null;
}

// Nom de la source pour la ligne du bas de la fenêtre de lecture.
export function libelleSource(type) {
  return { everyayah: 'Muhammad Ayyoub · EveryAyah', appareil: 'ma récitation · cet appareil', lien: 'ma récitation · lien personnel' }[type] || '';
}

// Débloque un élément audio dans le geste de l'utilisateur (Safari) quand l'adresse arrive après une attente :
// un play() sur un son vide suffit ; les play() suivants du même élément sont alors permis.
export const SILENCE = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=';
export function debloquer(audio) {
  try { audio.src = SILENCE; const p = audio.play(); if (p?.catch) p.catch(() => {}); } catch { /* rien */ }
}
