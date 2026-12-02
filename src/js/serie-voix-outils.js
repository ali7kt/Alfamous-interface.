// Enregistrement en série (banque de voix, docs/SONS.md § 4) : fonctions pures.
//  - l'ordre des 196 syllabes : lettre par lettre (alphabet), puis fatha, fatha longue, kasra, kasra longue, damma,
//    damma longue, soukoun ;
//  - le découpage d'une prise « syllabe … mot … mot » sur les silences (énergie par tranches de 20 ms) ;
//  - l'encodage des morceaux en WAV (16 bits, mono, 16 kHz) : découper un fichier compressé n'est pas fiable.
import { ALPHABET } from './apprendre-outils.js';
import { cleSyllabe, lireSyllabe } from './sons-outils.js';
import { analyserTerme } from './banque-voix-outils.js';

const FORMES = [['a', false], ['a', true], ['i', false], ['i', true], ['u', false], ['u', true], ['0', false]];

// [{ cle, son, lettre, lecture }] : 28 lettres (hamza comprise, alif exclu) × 7 formes = 196.
export const SERIE = ALPHABET.filter((x) => x.son).flatMap((x) => FORMES.map(([v, long]) => {
  const syl = { son: x.son, v, long, type: 'syllabe' };
  return { cle: cleSyllabe(syl), son: x.son, lettre: x.lettre, lecture: lireSyllabe(syl, 'din') };
}));

// Rang suivant (sens = 1) ou précédent (-1), en sautant au besoin les syllabes déjà faites (Set de clés).
// Reste sur place s'il n'y a plus rien dans ce sens.
export function rangVoisin(i, sens, faites = new Set(), sauter = false) {
  for (let j = i + sens; j >= 0 && j < SERIE.length; j += sens) {
    if (!sauter || !faites.has(SERIE[j].cle)) return j;
  }
  return i;
}

// Mots du champ « Dans les mots » : séparés par des espaces, virgules ou points médians.
export const motsDuChamp = (texte) => String(texte || '').split(/[\s,·،]+/u).map((m) => m.trim().normalize('NFC')).filter(Boolean);

// ---------- Découpage sur les silences ----------
// echantillons : Float32Array (mono) ; frequence : échantillons par seconde. Renvoie [{ debut, fin }] (en échantillons).
// Le seuil suit le bruit de fond (10e centile des tranches) et le pic de la prise ; un silence doit durer au moins
// silenceMin ; un morceau trop court (clic, souffle) est écarté ; chaque morceau garde une petite marge.
export function decouper(echantillons, frequence, { tranche = 0.02, silenceMin = 0.25, morceauMin = 0.08, marge = 0.05 } = {}) {
  const t = Math.max(1, Math.round(frequence * tranche));
  const energies = [];
  for (let i = 0; i < echantillons.length; i += t) {
    let s = 0;
    const fin = Math.min(echantillons.length, i + t);
    for (let j = i; j < fin; j++) s += echantillons[j] * echantillons[j];
    energies.push(Math.sqrt(s / (fin - i)));
  }
  if (!energies.length) return [];
  const triees = [...energies].sort((a, b) => a - b);
  const fond = triees[Math.floor(triees.length * 0.1)];
  const pic = triees[triees.length - 1];
  if (pic < 0.01) return []; // prise muette
  const seuil = Math.max(fond * 3, pic * 0.08, 0.005);
  const sonore = energies.map((e) => e > seuil);
  const silenceTranches = Math.ceil(silenceMin / tranche);
  const morceaux = [];
  let debut = null, silence = 0;
  sonore.forEach((s, k) => {
    if (s) { if (debut === null) debut = k; silence = 0; }
    else if (debut !== null && ++silence >= silenceTranches) { morceaux.push([debut, k - silence + 1]); debut = null; silence = 0; }
  });
  if (debut !== null) morceaux.push([debut, sonore.length - (silence || 0)]);
  const m = Math.round(marge * frequence);
  return morceaux
    .filter(([a, b]) => (b - a) * tranche >= morceauMin)
    .map(([a, b]) => ({ debut: Math.max(0, a * t - m), fin: Math.min(echantillons.length, b * t + m) }));
}

// Ramène le nombre de morceaux au nombre attendu en fusionnant les plus proches (pause trop longue au milieu
// d'un mot). S'il y en a moins que prévu, on les laisse : la fenêtre le signale.
export function ajusterMorceaux(morceaux, attendu) {
  const m = morceaux.map((x) => ({ ...x }));
  while (m.length > attendu && m.length > 1) {
    let k = 0;
    for (let i = 1; i < m.length - 1; i++) if (m[i + 1].debut - m[i].fin < m[k + 1].debut - m[k].fin) k = i;
    m.splice(k, 2, { debut: m[k].debut, fin: m[k + 1].fin });
  }
  return m;
}

// ---------- Audio ----------
// Rééchantillonnage linéaire (48 kHz → 16 kHz : fichiers trois fois plus petits, assez pour la voix).
export function reechantillonner(echantillons, de, vers) {
  if (de === vers) return echantillons;
  const n = Math.max(1, Math.round(echantillons.length * vers / de));
  const res = new Float32Array(n);
  const pas = de / vers;
  for (let i = 0; i < n; i++) {
    const x = i * pas, a = Math.floor(x), b = Math.min(a + 1, echantillons.length - 1);
    res[i] = echantillons[a] + (echantillons[b] - echantillons[a]) * (x - a);
  }
  return res;
}

// WAV PCM 16 bits mono : Uint8Array (en-tête de 44 octets + données).
export function encoderWav(echantillons, frequence) {
  const n = echantillons.length;
  const tampon = new ArrayBuffer(44 + n * 2);
  const v = new DataView(tampon);
  const ecrire = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  ecrire(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); ecrire(8, 'WAVE');
  ecrire(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, frequence, true); v.setUint32(28, frequence * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
  ecrire(36, 'data'); v.setUint32(40, n * 2, true);
  for (let i = 0; i < n; i++) {
    const s = Math.max(-1, Math.min(1, echantillons[i]));
    v.setInt16(44 + i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }
  return new Uint8Array(tampon);
}

// Mode choisi d'après les arguments : une syllabe arabe de la série ouvre le mode Syllabes sur elle ; un autre terme,
// le mode Libre ; rien du tout, la série des syllabes.
export function modeInitial({ mode = null, terme = '' } = {}) {
  if (mode) return { mode, depart: null };
  if (!String(terme).trim()) return { mode: 'syllabes', depart: null };
  const a = analyserTerme(terme);
  if (a.langue === 'ar' && a.nature === 'syllabe' && SERIE.some((x) => x.cle === a.terme)) return { mode: 'syllabes', depart: a.terme };
  return { mode: 'libre', depart: null };
}
