// Texte du Coran de Tanzil (tanzil.net, graphie uthmanie, CC BY 3.0) : la référence du texte arabe d'Alfamous1
// depuis le 3 déc. 2026 (le classeur Lexique-Coran ne l'est plus). Lecture du fichier « txt-2 » (sourate|verset|texte).
export const ADRESSE_TANZIL = 'https://tanzil.net/pub/download/index.php?quranType=uthmani&outType=txt-2&agree=true';

const lettres = (t) => t.normalize('NFC').replace(/[^ء-غف-يٱ]/g, '');

// Rend { versets: Map « s:v » → texte, licence: lignes « # » du fichier (avis de droits, à reproduire) }.
export function lireTanzil(brut) {
  const versets = new Map();
  const licence = [];
  for (const ligne of brut.split(/\r?\n/)) {
    if (ligne.startsWith('#')) { licence.push(ligne); continue; }
    const m = ligne.match(/^(\d+)\|(\d+)\|(.+)$/);
    if (m) versets.set(`${m[1]}:${m[2]}`, m[3].trim());
  }
  if (versets.size !== 6236) throw new Error(`Tanzil : ${versets.size} versets lus au lieu de 6236`);
  return { versets, licence };
}

// Tanzil place la basmala au début du verset 1 des sourates 2 à 114 (sauf 9) ; Alfamous1 la garde à part
// (« basmala: true » sur la sourate). La forme varie (بِّسْمِ en 95 et 97) : comparaison sur les lettres seules.
export function sansBasmala(texte, basmala) {
  const mots = texte.split(' ');
  const b = basmala.split(' ');
  return mots.length > b.length && mots.slice(0, b.length).map(lettres).join(' ') === b.map(lettres).join(' ')
    ? mots.slice(b.length).join(' ')
    : texte;
}

// Texte Tanzil d'un verset tel qu'Alfamous1 le range (basmala retirée si la sourate en a une).
export function versetTanzil(tanzil, s, v, avecBasmala) {
  const t = tanzil.versets.get(`${s}:${v}`);
  if (t == null) return null;
  return v === 1 && avecBasmala ? sansBasmala(t, tanzil.versets.get('1:1')) : t;
}
