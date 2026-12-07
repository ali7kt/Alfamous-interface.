// Récitation « sur cet appareil » (maquette docs/maquettes/recitation.html, vues 3 et 4).
// Rien n'est jamais envoyé à Alfamous : tout reste dans le navigateur de l'appareil.
//   - Ordinateur avec Chrome ou Edge (showDirectoryPicker / showOpenFilePicker) : le dossier ou le zip est LU SUR
//     PLACE ; seul l'accès (« poignée ») et la table des fichiers sont gardés. Le navigateur redemande l'accès une fois
//     par session : la demande part du clic sur « écouter ».
//   - Ailleurs (iPhone, iPad, Firefox, Safari) : les fichiers sont COPIÉS dans IndexedDB (un Blob par verset).
// Base IndexedDB « alfamous-recitation » : magasin « fichiers » (clé SSSVVV ou SSS → Blob, copie) et « etat »
// (clé « etat » → { mode, versets, sourates, octets, le, poignee?, table? }).
import { inventaire, plagesManquantes, cleVerset, cleSourate, lireZip, extraireZip, typeAudio, md5, lireSommesMd5, MESSAGES_RECITATION } from './recitation-outils.js';

const BASE = 'alfamous-recitation';
let base = null;
function ouvrirBase() {
  if (base) return base;
  // Jamais d'attente sans fin (stockage d'une application installée sur iPhone) : erreur lisible après 6 s.
  base = new Promise((ok, ko) => {
    const echec = (e) => { base = null; ko(Object.assign(new Error(`Stockage de l'appareil indisponible (${e?.message || e?.name || 'pas de réponse'}). Fermez puis rouvrez l'application.`), { lisible: true })); };
    const minuterie = setTimeout(() => echec(null), 6000);
    const r = indexedDB.open(BASE, 1);
    r.onupgradeneeded = () => { r.result.createObjectStore('fichiers'); r.result.createObjectStore('etat'); };
    r.onsuccess = () => { clearTimeout(minuterie); ok(r.result); };
    r.onerror = () => { clearTimeout(minuterie); echec(r.error); };
    r.onblocked = () => { clearTimeout(minuterie); echec({ message: 'base occupée par une autre fenêtre' }); };
  });
  return base;
}
function requete(magasin, mode, f) {
  return ouvrirBase().then((db) => new Promise((ok, ko) => {
    const tx = db.transaction(magasin, mode);
    const r = f(tx.objectStore(magasin));
    tx.oncomplete = () => ok(r?.result);
    tx.onerror = () => ko(tx.error);
    tx.onabort = () => ko(tx.error || new Error('Écriture interrompue (place insuffisante ?)'));
  }));
}
const lireEtatBase = () => requete('etat', 'readonly', (m) => m.get('etat'));
const ecrireEtat = (e) => requete('etat', 'readwrite', (m) => m.put(e, 'etat'));

// État en mémoire (lu une fois) : le choix de la source doit être instantané au clic sur « écouter ».
let etat = null;
let charge = null;
export function chargerAppareil() {
  if (!charge) charge = (typeof indexedDB === 'undefined' ? Promise.resolve(null) : lireEtatBase().catch(() => null)).then((e) => { etat = e || null; return etat; });
  return charge;
}
export const etatAppareil = () => etat;
export const appareilRegle = () => !!etat && (etat.versets > 0 || etat.sourates > 0);

// Possibilités du navigateur.
export const peutLireSurPlace = () => typeof window !== 'undefined' && 'showDirectoryPicker' in window;
export const peutOuvrirZipSurPlace = () => typeof window !== 'undefined' && 'showOpenFilePicker' in window;

// ---------- Lecture d'un verset ----------
// Adresses blob: créées pour la lecture ; les plus anciennes sont libérées (lecture + préchargement).
const adresses = [];
function adresse(blob) {
  const u = URL.createObjectURL(blob);
  adresses.push(u);
  while (adresses.length > 6) URL.revokeObjectURL(adresses.shift());
  return u;
}
// Accès au dossier ou au zip (lecture sur place) : demandé au premier verset de la session, dans le geste.
async function acces(poignee) {
  const o = { mode: 'read' };
  if ((await poignee.queryPermission?.(o)) === 'granted') return;
  if ((await poignee.requestPermission?.(o)) !== 'granted') throw new Error('Accès au dossier refusé : autorisez-le pour écouter votre récitation.');
}
async function fichierDansDossier(racine, chemin) {
  const parties = chemin.split('/');
  let d = racine;
  for (const p of parties.slice(0, -1)) d = await d.getDirectoryHandle(p);
  return (await d.getFileHandle(parties.at(-1))).getFile();
}
async function blobDe(cle) {
  if (etat.mode === 'copie') return requete('fichiers', 'readonly', (m) => m.get(cle));
  const chemin = etat.table?.[cle];
  if (!chemin) return null;
  await acces(etat.poignee);
  if (etat.mode === 'dossier') {
    const f = await fichierDansDossier(etat.poignee, chemin);
    return new Blob([f], { type: typeAudio(chemin) });
  }
  // zip lu sur place : chemin = entrée de la table du zip
  return extraireZip(await etat.poignee.getFile(), chemin, typeAudio(chemin.nom));
}
// Renvoie { src } (verset) ou { src, sourate: true } (fichier de toute la sourate) ; erreur lisible si absent.
export async function resoudreAppareil(s, v) {
  await chargerAppareil();
  if (!appareilRegle()) throw Object.assign(new Error(MESSAGES_RECITATION.absent(`${s}:${v}`)), { lisible: true });
  const b = await blobDe(cleVerset(s, v));
  if (b) return { src: adresse(b) };
  const t = await blobDe(cleSourate(s));
  if (t) return { src: adresse(t), sourate: true };
  throw Object.assign(new Error(MESSAGES_RECITATION.absent(`${s}:${v}`)), { lisible: true });
}

// ---------- Réglage ----------
// Sources possibles : { fichiers: File[] } (choix de fichiers, zip compris), { dossier: poignée }, { zip: poignée }.
// progres({ fait, total, texte }) ; arret() → true pour annuler. Vérifie avec 000_checksum.md5 si verifierMd5.
// Renvoie le compte rendu { versets, sourates, octets, manquants: { plages, total }, md5: { verifies, faux: [] } }.
export async function reglerAppareil(source, { nbVersets, progres = () => {}, arret = () => false, verifierMd5 = false } = {}) {
  // 1. Inventaire : liste des fichiers proposés.
  let elements = []; // { nom, lire: async () => Blob, taille }
  let mode = 'copie';
  let poignee = null;
  if (source.dossier) {
    mode = 'dossier'; poignee = source.dossier;
    progres({ texte: 'Lecture du dossier…' });
    const parcourir = async (d, prefixe) => {
      for await (const [nom, h] of d.entries()) {
        if (h.kind === 'directory') await parcourir(h, `${prefixe}${nom}/`);
        else elements.push({ nom: `${prefixe}${nom}`, lire: async () => h.getFile() });
      }
    };
    await parcourir(source.dossier, '');
  } else if (source.zip) {
    mode = 'zip'; poignee = source.zip;
    elements = await elementsZip(await source.zip.getFile());
  } else {
    for (const f of source.fichiers) {
      if (/\.zip$/i.test(f.name)) elements.push(...await elementsZip(f));
      else elements.push({ nom: f.webkitRelativePath || f.name, lire: async () => f, taille: f.size });
    }
  }
  const inv = inventaire(elements.map((e) => e.nom), nbVersets);
  if (!inv.versets.size && !inv.sourates.size) {
    throw Object.assign(new Error('Aucun fichier de récitation reconnu. Noms attendus : 003014.mp3 (sourate 3, verset 14), ou 003.mp3 pour toute une sourate.'), { lisible: true });
  }
  const parNom = new Map(elements.map((e) => [e.nom, e]));
  const retenus = [...inv.versets, ...inv.sourates]; // [clé, nom]

  // 2. Sommes MD5 (facultatif).
  let sommes = null;
  const md5Rapport = { verifies: 0, faux: [] };
  if (verifierMd5 && inv.md5) sommes = lireSommesMd5(await (await parNom.get(inv.md5).lire()).text());

  // 3. Place disponible (copie seulement), puis copie ou vérification.
  const octetsPrevus = retenus.reduce((t, [, nom]) => t + (parNom.get(nom).taille || 0), 0);
  if (mode === 'copie') {
    try { await navigator.storage?.persist?.(); } catch { /* refus : l'appareil décide */ }
    const est = await navigator.storage?.estimate?.().catch(() => null);
    if (est?.quota && octetsPrevus && est.quota - (est.usage || 0) < octetsPrevus * 1.05) {
      throw Object.assign(new Error(`Place insuffisante dans l'espace de l'application : ${Math.round(octetsPrevus / 1e6)} Mo nécessaires, ${Math.round((est.quota - est.usage) / 1e6)} Mo disponibles.`), { lisible: true });
    }
  }
  // Ancienne copie éventuelle : effacée (un réglage remplace le précédent).
  await requete('fichiers', 'readwrite', (m) => m.clear());
  const table = {};
  let octets = 0;
  let fait = 0;
  const lot = [];
  const vider = async () => { if (lot.length) { const l = lot.splice(0); await requete('fichiers', 'readwrite', (m) => { for (const [k, b] of l) m.put(b, k); }); } };
  try {
    for (const [cle, nom] of retenus) {
      if (arret()) throw Object.assign(new Error('Réglage annulé.'), { lisible: true, annule: true });
      const e = parNom.get(nom);
      if (mode === 'zip') table[cle] = e.entree;
      else if (mode === 'dossier') table[cle] = nom;
      if (mode === 'copie' || sommes) {
        const brut = await e.lire();
        const blob = brut.type ? brut : new Blob([brut], { type: typeAudio(nom) });
        octets += blob.size;
        if (sommes) {
          const attendu = sommes.get(nom.replace(/^.*[\\/]/, ''));
          if (attendu) { md5Rapport.verifies += 1; if (md5(new Uint8Array(await blob.arrayBuffer())) !== attendu) md5Rapport.faux.push(nom); }
        }
        if (mode === 'copie') { lot.push([cle, blob]); if (lot.length >= 40) await vider(); }
      } else octets += e.taille || 0;
      fait += 1;
      if (fait % 25 === 0 || fait === retenus.length) progres({ fait, total: retenus.length, texte: mode === 'copie' ? 'Copie sur l\'appareil' : 'Vérification' });
    }
    await vider();
  } catch (e) {
    // Copie interrompue (annulée, place épuisée…) : l'ancienne copie est déjà effacée, on repart de zéro.
    if (mode === 'copie') await retirerAppareil().catch(() => {});
    throw e;
  }
  const present = new Set(inv.versets.keys());
  const souratesPresentes = new Set(inv.sourates.keys());
  const nouvelEtat = {
    mode, versets: inv.versets.size, sourates: inv.sourates.size, octets, le: Date.now(),
    ...(poignee ? { poignee, table } : {}),
    manquants: plagesManquantes(present, nbVersets, souratesPresentes),
  };
  await ecrireEtat(nouvelEtat);
  etat = nouvelEtat;
  return { ...nouvelEtat, md5: inv.md5 && verifierMd5 ? md5Rapport : null, ignores: inv.ignores, inconnus: inv.inconnus };
}
async function elementsZip(fichierZip) {
  const entrees = await lireZip(fichierZip);
  return entrees.filter((e) => !e.nom.endsWith('/')).map((entree) => ({
    nom: entree.nom, taille: entree.compresse, entree,
    lire: async () => extraireZip(fichierZip, entree, typeAudio(entree.nom)),
  }));
}

export async function retirerAppareil() {
  await requete('fichiers', 'readwrite', (m) => m.clear());
  await requete('etat', 'readwrite', (m) => m.delete('etat'));
  etat = null;
}
