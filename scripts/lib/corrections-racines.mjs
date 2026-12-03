// Corrections de racines (donnees/corrections-racines.json) : appliquées après la conversion du classeur
// (scripts/convertir-classeur.mjs) et par npm run racines:corriger sur les données déjà produites.
// Une règle ne change que les mots dont la forme exacte (texte vocalisé, NFC) est listée ET dont la racine est « de ».
// Le tatweel (ـ) d'allongement est ignoré : قَـٰلَ (texte/) = قَٰلَ (mots/).
const nfc = (t) => String(t ?? '').normalize('NFC').replace(/ـ/g, '').trim();

// table : contenu de donnees/corrections-racines.json → Map « racine|mot » → racine juste
export function indexCorrections(table) {
  const index = new Map();
  for (const r of table?.regles ?? []) for (const m of r.mots ?? []) index.set(`${nfc(r.de)}|${nfc(m)}`, nfc(r.vers));
  return index;
}

// Racine corrigée d'un mot (la même si aucune règle ne s'applique).
export const racineCorrigee = (index, racine, mot) => index.get(`${nfc(racine)}|${nfc(mot)}`) ?? racine;

// Applique les corrections à un fichier texte/NNN.json (racines alignées sur les mots de « ar ») et à un fichier
// mots/NNN.json ([translittération, racine, arabe, sens]). Rend le nombre de racines changées.
export function corrigerTexte(index, texte) {
  let n = 0;
  for (const x of texte.versets) {
    const mots = x.ar.split(/\s+/);
    x.racines = x.racines.map((r, i) => { const c = racineCorrigee(index, r, mots[i]); if (c !== r) n++; return c; });
  }
  return n;
}
export function corrigerMots(index, mots) {
  let n = 0;
  for (const liste of Object.values(mots.versets)) {
    for (const w of liste) { if (!w) continue; const c = racineCorrigee(index, w[1], w[2]); if (c !== w[1]) { w[1] = c; n++; } }
  }
  return n;
}

// Index racine → occurrences « s:v:n », reconstruit depuis les fichiers texte (comme convertir-classeur.mjs).
export function indexRacines(textes) {
  const racines = new Map();
  for (const t of [...textes].sort((a, b) => a.sourate - b.sourate)) {
    for (const x of t.versets) x.racines.forEach((r, i) => {
      if (!racines.has(r)) racines.set(r, []);
      racines.get(r).push(`${t.sourate}:${x.v}:${i + 1}`);
    });
  }
  return Object.fromEntries([...racines].sort((a, b) => a[0].localeCompare(b[0], 'ar')));
}
