// Banque de voix (chantier 4, docs/SONS.md) : enregistrer sa voix sur un son, écouter les voix des membres.
// Fiche Firestore audios/{langue}_{n} + fichier Storage sons/{langue}_{n}.{ext} (règles : firestore.rules, storage.rules).
// Le numéro n vient de compteursAudio/{langue}, augmenté dans la même transaction que la fiche ; le fichier est
// envoyé ensuite (la règle Storage vérifie la fiche) ; s'il échoue, la fiche est retirée.
import { firebase, stockage, avecDelai } from './firebase.js';
import { session } from './compte.js';
import { echapper } from './commentaires-format.js';
import { ajouterLimite } from './limite.js';
import { signatureHtml } from './profil-outils.js';
import { EXTENSIONS, typeDeBase, identifiant, nomFichier, indexerVoix, cleVoix } from './banque-voix-outils.js';

// ---------- Lecture des voix ----------
const caches = new Map(); // « son:b » ou « langue:ar » → Promise<[fiches]>

export function chargerVoix(filtre) {
  const [champ, valeur] = Object.entries(filtre)[0];
  const k = `${champ}:${valeur}`;
  if (!caches.has(k)) {
    caches.set(k, (async () => {
      const { db, F } = await firebase();
      const snap = await avecDelai(F.getDocsFromServer(F.query(F.collection(db, 'audios'), F.where(champ, '==', valeur))));
      return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    })().catch((e) => { caches.delete(k); throw e; }));
  }
  return caches.get(k);
}
const oublier = () => caches.clear();

// Toutes les voix (page À propos : remerciements), une lecture par visite.
let toutes = null;
export function toutesLesVoix() {
  toutes ??= (async () => {
    const { db, F } = await firebase();
    const snap = await avecDelai(F.getDocs(F.query(F.collection(db, 'audios'), F.limit(5000))));
    return snap.docs.map((d) => d.data());
  })().catch((e) => { toutes = null; throw e; });
  return toutes;
}

// Voix des membres d'une langue, rangées par syllabe (clavier parlant).
export async function voixParSyllabe(langue) {
  return indexerVoix(await chargerVoix({ langue }));
}
export { cleVoix };

// Joue un enregistrement ; la promesse se résout à la fin (ou après 15 s) et est REJETÉE si le fichier ne se lit pas
// (réseau, fichier absent, lecture refusée) : l'appelant passe alors à la voix de l'appareil ou le dit (robustesse,
// 7 déc. 2026 ; avant, l'échec était muet et la voix de l'appareil ne prenait jamais le relais).
let enCours = null;
export async function jouer(a) {
  enCours?.pause();
  if (navigator.onLine === false) throw Object.assign(new Error('hors connexion'), { code: 'hors-ligne' });
  const { st, S } = await stockage();
  const url = await S.getDownloadURL(S.ref(st, `sons/${a.fichier}`));
  return new Promise((fini, echec) => {
    const audio = new Audio(url);
    enCours = audio;
    const minuterie = setTimeout(fini, 15000);
    const finir = (f) => (x) => { clearTimeout(minuterie); if (enCours === audio) enCours = null; f(x); };
    audio.onended = finir(fini);
    audio.onerror = finir(() => echec(new Error('voix injoignable')));
    // AbortError : remplacé par une autre voix (arreterVoix, nouveau jouer) : pas un échec.
    audio.play().catch((e) => (e?.name === 'AbortError' ? finir(fini)() : finir(echec)(e)));
  });
}
export function arreterVoix() { enCours?.pause(); enCours = null; }

// ---------- Enregistrer ----------
// Une seule fenêtre pour tout enregistrer (serie-voix.js, demande de l'auteur du 2 déc. 2026) : on l'appelle avec ce qu'il
// faut pour la préremplir. syllabe = le terme proposé ; une syllabe arabe ouvre le mode Syllabes avec ses mots ; mode
// ('libre' | 'syllabes' | 'mots') force le mode. Chargée à la demande (évite une dépendance circulaire).
export async function fenetreEnregistrer({ syllabe = '', langue = null, mode = null, facultatif = null, verset = null, apres = null } = {}) {
  const { fenetreSerie } = await import('./serie-voix.js');
  return fenetreSerie({ terme: syllabe, langue, mode, facultatif, verset, apres });
}

// Fiche (avec son numéro) puis fichier. Renvoie l'identifiant (fr_12).
export async function publierVoix({ langue, syllabe, mot, duree, type, son, nature = null }, blob) {
  const { db, F } = await firebase();
  const base = typeDeBase(type);
  const compteur = F.doc(db, `compteursAudio/${langue}`);
  const id = await avecDelai(F.runTransaction(db, async (tx) => {
    const c = await tx.get(compteur);
    const n = (c.exists() ? c.data().n : 0) + 1;
    tx.set(compteur, { n });
    tx.set(F.doc(db, `audios/${identifiant(langue, n)}`), {
      langue, n, son: son ?? null, syllabe, mot, ...(nature ? { nature } : {}), fichier: nomFichier(langue, n, base), type: base,
      duree: Math.min(duree, 15), auteurUid: session.utilisateur.uid, auteurNom: session.nom, creeLe: F.serverTimestamp(),
    });
    await ajouterLimite(tx, db, F, session);
    return identifiant(langue, n);
  }), 15000);
  try {
    const { st, S } = await stockage();
    await avecDelai(S.uploadBytes(S.ref(st, `sons/${id}.${EXTENSIONS[base]}`), blob, { contentType: base }), 30000);
  } catch (e) {
    await F.deleteDoc(F.doc(db, `audios/${id}`)).catch(() => {});
    throw e;
  } finally {
    oublier();
  }
  return id;
}

// Supprimer : le fichier d'abord (la règle Storage lit la fiche), puis la fiche.
export async function supprimerVoix(a) {
  const { db, F } = await firebase();
  const { st, S } = await stockage();
  await S.deleteObject(S.ref(st, `sons/${a.fichier}`)).catch((e) => { if (e?.code !== 'storage/object-not-found') throw e; });
  await avecDelai(F.deleteDoc(F.doc(db, `audios/${a.id}`)));
  oublier();
}

// ---------- Bloc « Voix des membres » d'une fiche de son ----------
export const peutSupprimer = (a) => !!session.utilisateur && (session.niveau >= 2 || (session.niveau >= 1 && a.auteurUid === session.utilisateur.uid));

export function ligneVoix(a) {
  return `<li class="voix-ligne" data-voix-id="${echapper(a.id)}">
    <button type="button" class="voix-jouer" data-voix="jouer" aria-label="Écouter ${echapper(a.id)}">▶</button>
    <span class="voix-quoi"><b dir="auto">${echapper(a.syllabe)}</b>${a.mot ? ` <span class="discret">${a.nature === 'mot' ? 'syllabes :' : a.nature === 'terme' ? 'note :' : 'comme dans'}</span> <span dir="auto">${echapper(a.mot)}</span>` : ''}</span>
    <span class="voix-qui discret">${signatureHtml(a.auteurNom, a.auteurUid)} · ${echapper(a.id)}</span>
    ${peutSupprimer(a) ? '<button type="button" class="lien-bouton danger" data-voix="supprimer">Supprimer</button>' : ''}</li>`;
}
