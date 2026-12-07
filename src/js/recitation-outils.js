// Récitation : EveryAyah sur permission et source personnelle (maquette docs/maquettes/recitation.html, validée
// par l'auteur le 7 déc. 2026). Fonctions pures, testables dans Node (tests/recitation.test.mjs) : choix de la source,
// noms de fichiers reconnus, lien personnel, lecture d'un zip sans le décompresser en entier, MD5.
// Aucun accès au DOM, à IndexedDB ni à Firebase ici (voir recitation-source.js et recitation.js).

// ---------- Messages (texte de l'auteur rédigé sur claude.ai, repris tel quel) ----------
const DEBUT = "L'écoute de la récitation n'est pas encore ouverte. Alfamous attend l'autorisation du Complexe du roi Fahd ou d'EveryAyah pour diffuser la récitation.";
export const MESSAGES_RECITATION = {
  membre: `${DEBUT} En attendant, si vous êtes membre, vous pouvez indiquer votre propre récitation (fichiers de votre appareil ou lien personnel) dans Mon compte.`,
  visiteur: `${DEBUT} Créez un compte pour indiquer votre propre récitation.`,
  horsLigne: 'Pas de connexion : la récitation a besoin du réseau. Pour écouter sans connexion, réglez une récitation sur cet appareil dans Mon compte.',
  secours: 'EveryAyah ne répond pas : lecture depuis votre récitation.',
  sourate: (s) => `Votre récitation n'a qu'un fichier pour la sourate ${s} : lecture depuis son début, sans suivi verset par verset.`,
  absent: (ref) => `Le verset ${ref} manque dans votre récitation (Mon compte › Ma récitation).`,
};

// ---------- Choix de la source ----------
// Ordre décidé par l'auteur (7 déc. 2026) : (1) EveryAyah si le membre en a la permission et que le réseau est là ;
// (2) sinon sa source personnelle : appareil d'abord (sans réseau), puis lien personnel (réseau).
// Visiteur non connecté : jamais de récitation. Renvoie { type: 'everyayah' | 'appareil' | 'lien', secours: [...] }
// ou { bloque: 'visiteur' | 'membre' | 'horsLigne' }.
export function choisirSource({ connecte = false, everyayah = false, enLigne = true, appareil = false, lien = '' } = {}) {
  if (!connecte) return { bloque: 'visiteur' };
  const perso = [];
  if (appareil) perso.push('appareil');
  if (lien && enLigne) perso.push('lien');
  if (everyayah && enLigne) return { type: 'everyayah', secours: perso };
  if (perso.length) return { type: perso[0], secours: perso.slice(1) };
  return { bloque: everyayah || lien ? 'horsLigne' : 'membre' };
}
export const messageBlocage = (bloque) => MESSAGES_RECITATION[bloque] || MESSAGES_RECITATION.membre;

// ---------- Noms de fichiers reconnus ----------
// SSSVVV.mp3 (EveryAyah : 003014.mp3), SSS_VVV.mp3, S_V.mp3, S-V.mp3, dans n'importe quel sous-dossier ;
// SSS.mp3 = un fichier pour toute la sourate. SSS000.mp3 (basmala ou ta'awwudh selon les récitations) est ignoré :
// la basmala est le verset 1:1 dans les données d'Alfamous.
const AUDIO = '(?:mp3|m4a|aac|ogg|opus|wav)';
const RE_VERSET_COLLE = new RegExp(`(?:^|[\\\\/])(\\d{3})(\\d{3})\\.${AUDIO}$`, 'i');
const RE_VERSET_SEPARE = new RegExp(`(?:^|[\\\\/])(\\d{1,3})[_\\-.](\\d{1,3})\\.${AUDIO}$`, 'i');
const RE_SOURATE = new RegExp(`(?:^|[\\\\/])(\\d{1,3})\\.${AUDIO}$`, 'i');
export function lireNomFichier(nom, nbVersets) {
  const n = String(nom || '');
  const m = n.match(RE_VERSET_COLLE) || n.match(RE_VERSET_SEPARE);
  if (m) {
    const s = Number(m[1]);
    const v = Number(m[2]);
    if (s < 1 || s > 114) return null;
    if (v === 0) return { ignore: 'zero', s };
    if (nbVersets && v > nbVersets[s]) return null;
    return { s, v };
  }
  const t = n.match(RE_SOURATE);
  if (t) {
    const s = Number(t[1]);
    return s >= 1 && s <= 114 ? { s, sourate: true } : null;
  }
  return null;
}
const trois = (n) => String(n).padStart(3, '0');
export const cleVerset = (s, v) => `${trois(s)}${trois(v)}`;
export const cleSourate = (s) => trois(s);

// Inventaire d'une liste de noms : { versets: Map(clé → nom), sourates: Map(clé → nom), ignores, inconnus, md5 }.
export function inventaire(noms, nbVersets) {
  const versets = new Map();
  const sourates = new Map();
  let ignores = 0;
  let inconnus = 0;
  let md5 = null;
  for (const nom of noms) {
    if (/(?:^|[\\/])[^\\/]*\.md5$/i.test(nom)) { md5 = nom; continue; }
    if (/(?:^|[\\/])(__MACOSX|\.)/.test(nom) || nom.endsWith('/')) continue; // dossiers et fichiers cachés
    const r = lireNomFichier(nom, nbVersets);
    if (!r) { inconnus += 1; continue; }
    if (r.ignore) { ignores += 1; continue; }
    if (r.sourate) sourates.set(cleSourate(r.s), nom);
    else versets.set(cleVerset(r.s, r.v), nom);
  }
  return { versets, sourates, ignores, inconnus, md5 };
}

// Versets absents (ni fichier du verset ni fichier de sa sourate), regroupés en plages : ['2:255–2:286', '18:1'].
export function plagesManquantes(present, nbVersets, sourates = new Set()) {
  const plages = [];
  let debut = null;
  let fin = null;
  let total = 0;
  const fermer = () => { if (debut) plages.push(debut === fin ? debut : `${debut}–${fin}`); debut = null; };
  for (let s = 1; s <= 114; s++) {
    for (let v = 1; v <= nbVersets[s]; v++) {
      if (present.has(cleVerset(s, v)) || sourates.has(cleSourate(s))) { fermer(); continue; }
      total += 1;
      if (!debut) debut = `${s}:${v}`;
      fin = `${s}:${v}`;
    }
    fermer(); // une plage ne passe pas d'une sourate à l'autre
  }
  return { plages, total };
}

// ---------- Lien personnel ----------
// Modèle : https://…/{SSS}{VVV}.mp3 (3 chiffres) ou {S}/{V} (sans zéros).
export function validerModele(modele) {
  const m = String(modele || '').trim();
  if (!m) return { erreur: 'Indiquez un modèle d\'adresse.' };
  if (m.length > 500) return { erreur: 'Adresse trop longue (500 caractères au plus).' };
  if (!/^https:\/\/[^\s/]+\.[^\s/]+\//i.test(m)) return { erreur: 'L\'adresse doit commencer par https:// et désigner un site.' };
  if (!/\{SSS\}|\{S\}/.test(m) || !/\{VVV\}|\{V\}/.test(m)) return { erreur: 'Le modèle doit contenir la sourate ({SSS} ou {S}) et le verset ({VVV} ou {V}).' };
  if (/\s/.test(m)) return { erreur: 'L\'adresse ne doit pas contenir d\'espace.' };
  return { modele: m };
}
export const urlDepuisModele = (modele, s, v) => modele
  .replaceAll('{SSS}', trois(s)).replaceAll('{VVV}', trois(v)).replaceAll('{S}', String(s)).replaceAll('{V}', String(v));
export const VERSETS_TEMOINS = [[1, 1], [2, 255], [114, 6]];
// Google Drive : chaque fichier a une adresse sans rapport avec son nom ; le modèle ne peut pas marcher.
export const estGoogleDrive = (modele) => /^https:\/\/(drive|docs)\.google\.com\//i.test(String(modele || ''));

// ---------- Fichier 000_checksum.md5 : « empreinte  nom » ou « empreinte *nom » ----------
export function lireSommesMd5(texte) {
  const sommes = new Map();
  for (const ligne of String(texte || '').split(/\r?\n/)) {
    const m = ligne.trim().match(/^([0-9a-f]{32})\s+\*?(.+)$/i);
    if (m) sommes.set(m[2].trim().replace(/^.*[\\/]/, ''), m[1].toLowerCase());
  }
  return sommes;
}

// ---------- MD5 (RFC 1321), pour vérifier les fichiers avec 000_checksum.md5 ----------
const K = new Int32Array(64).map((_, i) => Math.floor(Math.abs(Math.sin(i + 1)) * 2 ** 32) | 0);
const R = [7, 12, 17, 22, 5, 9, 14, 20, 4, 11, 16, 23, 6, 10, 15, 21];
export function md5(octets) {
  const o = octets instanceof Uint8Array ? octets : new Uint8Array(octets);
  const n = o.length;
  const total = (((n + 8) >> 6) + 1) * 64;
  const m = new Uint8Array(total);
  m.set(o);
  m[n] = 0x80;
  const dv = new DataView(m.buffer);
  dv.setUint32(total - 8, (n * 8) >>> 0, true);
  dv.setUint32(total - 4, Math.floor(n / 0x20000000), true);
  let a0 = 0x67452301; let b0 = 0xefcdab89 | 0; let c0 = 0x98badcfe | 0; let d0 = 0x10325476;
  const X = new Int32Array(16);
  for (let i = 0; i < total; i += 64) {
    for (let j = 0; j < 16; j++) X[j] = dv.getInt32(i + j * 4, true);
    let a = a0; let b = b0; let c = c0; let d = d0;
    for (let j = 0; j < 64; j++) {
      let f; let g;
      if (j < 16) { f = (b & c) | (~b & d); g = j; } else if (j < 32) { f = (d & b) | (~d & c); g = (5 * j + 1) % 16; } else if (j < 48) { f = b ^ c ^ d; g = (3 * j + 5) % 16; } else { f = c ^ (b | ~d); g = (7 * j) % 16; }
      const t = d; d = c; c = b;
      const x = (a + f + K[j] + X[g]) | 0;
      const r = R[(j >> 4) * 4 + (j % 4)];
      b = (b + ((x << r) | (x >>> (32 - r)))) | 0;
      a = t;
    }
    a0 = (a0 + a) | 0; b0 = (b0 + b) | 0; c0 = (c0 + c) | 0; d0 = (d0 + d) | 0;
  }
  const sortie = new DataView(new ArrayBuffer(16));
  [a0, b0, c0, d0].forEach((x, i) => sortie.setInt32(i * 4, x, true));
  return [...new Uint8Array(sortie.buffer)].map((x) => x.toString(16).padStart(2, '0')).join('');
}

// ---------- Zip : lire la table des fichiers, puis un fichier à la fois (jamais tout le zip en mémoire) ----------
// blob : Blob ou File (zip de 1,86 Go pour EveryAyah). Zip64 pris en charge (archives de plus de 4 Go).
const lireOctets = async (blob, debut, fin) => new DataView(await blob.slice(debut, fin).arrayBuffer());
export async function lireZip(blob) {
  const taille = blob.size;
  const queue = Math.min(taille, 65557);
  const fin = await lireOctets(blob, taille - queue, taille);
  let p = -1;
  for (let i = queue - 22; i >= 0; i--) if (fin.getUint32(i, true) === 0x06054b50) { p = i; break; }
  if (p < 0) throw new Error('Ce fichier n\'est pas un zip lisible.');
  let nombre = fin.getUint16(p + 10, true);
  let tailleTable = fin.getUint32(p + 12, true);
  let debutTable = fin.getUint32(p + 16, true);
  if (debutTable === 0xffffffff || nombre === 0xffff) { // Zip64 : localisateur juste avant
    const loc = p - 20;
    if (loc >= 0 && fin.getUint32(loc, true) === 0x07064b50) {
      const ou = Number(fin.getBigUint64(loc + 8, true));
      const z = await lireOctets(blob, ou, ou + 56);
      nombre = Number(z.getBigUint64(32, true));
      tailleTable = Number(z.getBigUint64(40, true));
      debutTable = Number(z.getBigUint64(48, true));
    }
  }
  const t = await lireOctets(blob, debutTable, debutTable + tailleTable);
  const decodeur = new TextDecoder();
  const entrees = [];
  let i = 0;
  for (let k = 0; k < nombre && i + 46 <= t.byteLength; k++) {
    if (t.getUint32(i, true) !== 0x02014b50) break;
    const methode = t.getUint16(i + 10, true);
    let compresse = t.getUint32(i + 20, true);
    let taille2 = t.getUint32(i + 24, true);
    const ln = t.getUint16(i + 28, true);
    const le = t.getUint16(i + 30, true);
    const lc = t.getUint16(i + 32, true);
    let local = t.getUint32(i + 42, true);
    const nom = decodeur.decode(new Uint8Array(t.buffer, t.byteOffset + i + 46, ln));
    // Champ supplémentaire Zip64 (0x0001) : tailles et position sur 8 octets.
    let e = i + 46 + ln;
    const finExtra = e + le;
    while (e + 4 <= finExtra) {
      const id = t.getUint16(e, true);
      const lg = t.getUint16(e + 2, true);
      if (id === 1) {
        let q = e + 4;
        if (taille2 === 0xffffffff) { taille2 = Number(t.getBigUint64(q, true)); q += 8; }
        if (compresse === 0xffffffff) { compresse = Number(t.getBigUint64(q, true)); q += 8; }
        if (local === 0xffffffff) { local = Number(t.getBigUint64(q, true)); }
      }
      e += 4 + lg;
    }
    entrees.push({ nom, methode, compresse, taille: taille2, local });
    i += 46 + ln + le + lc;
  }
  return entrees;
}
// Un fichier du zip, en Blob (type audio/mpeg par défaut). Méthodes : 0 (stocké) et 8 (deflate).
export async function extraireZip(blob, entree, type = 'audio/mpeg') {
  const h = await lireOctets(blob, entree.local, entree.local + 30);
  if (h.getUint32(0, true) !== 0x04034b50) throw new Error(`Zip abîmé (${entree.nom}).`);
  const debut = entree.local + 30 + h.getUint16(26, true) + h.getUint16(28, true);
  const donnees = blob.slice(debut, debut + entree.compresse);
  if (entree.methode === 0) return new Blob([donnees], { type });
  if (entree.methode === 8) {
    const flux = donnees.stream().pipeThrough(new DecompressionStream('deflate-raw'));
    return new Blob([await new Response(flux).arrayBuffer()], { type });
  }
  throw new Error(`Compression non prise en charge (${entree.nom}).`);
}

export function typeAudio(nom) {
  const ext = String(nom).split('.').pop().toLowerCase();
  return { mp3: 'audio/mpeg', m4a: 'audio/mp4', aac: 'audio/aac', ogg: 'audio/ogg', opus: 'audio/ogg', wav: 'audio/wav' }[ext] || 'audio/mpeg';
}

// Nom lisible de l'appareil (pour « Ailleurs : ordinateur (Chrome) · réglé le … »), d'après le navigateur.
export function nomAppareil(ua = '') {
  const sys = /iPhone/.test(ua) ? 'iPhone' : /iPad/.test(ua) || (/Macintosh/.test(ua) && /Mobile/.test(ua)) ? 'iPad'
    : /Android/.test(ua) ? 'Android' : /Windows/.test(ua) ? 'ordinateur Windows' : /Macintosh/.test(ua) ? 'Mac' : /Linux/.test(ua) ? 'ordinateur Linux' : 'appareil';
  const nav = /Edg\//.test(ua) ? 'Edge' : /Firefox\//.test(ua) ? 'Firefox' : /CriOS|Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : '';
  return nav ? `${sys} (${nav})` : sys;
}

// Octets lisibles : 1,86 Go ; 950 Mo.
export function octetsLisibles(n) {
  if (n >= 1e9) return `${(n / 1e9).toFixed(2).replace('.', ',')} Go`;
  if (n >= 1e6) return `${Math.round(n / 1e6)} Mo`;
  return `${Math.max(1, Math.round(n / 1e3))} Ko`;
}
