#!/usr/bin/env node
// Texte arabe du Coran : aligne donnees/texte/ et donnees/mots/ sur la dernière version de Tanzil (graphie uthmanie),
// la référence depuis le 3 déc. 2026 (le classeur Lexique-Coran ne l'est plus).
//   npm run tanzil                      à blanc : télécharge Tanzil et dit ce qui changerait
//   npm run tanzil -- --ecrire          met à jour texte/ et mots/, et donnees/TANZIL.md (avis de droits)
//   npm run tanzil -- --fichier <txt>   utilise un fichier déjà téléchargé (format txt-2, « sourate|verset|texte »)
// texte/ : arabe et translittération du verset. mots/ : arabe et translittération de chaque mot ; racine et sens ne
// changent pas. Les racines restent celles d'Alfamous1, une par mot : un verset dont le nombre de mots diffère de
// Tanzil (dans texte/ ou dans mots/) est refusé, à corriger à la main.
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ADRESSE_TANZIL, lireTanzil, versetTanzil } from './lib/tanzil.mjs';
import { translittererVerset, translittererMot } from './lib/translitteration.mjs';

const RACINE = join(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const ecrireVraiment = args.includes('--ecrire');
const i = args.indexOf('--fichier');
const num = (n) => String(n).padStart(3, '0');
const lire = (c) => JSON.parse(readFileSync(join(RACINE, c), 'utf8'));

let brut;
if (i >= 0) brut = readFileSync(args[i + 1], 'utf8');
else {
  const r = await fetch(ADRESSE_TANZIL, { headers: { 'User-Agent': 'Mozilla/5.0 (Alfamous1)' } });
  if (!r.ok) throw new Error(`Tanzil : ${r.status}. Télécharger à la main (Uthmani, txt-2) sur https://tanzil.net/download/ et passer --fichier.`);
  brut = await r.text();
}
const tanzil = lireTanzil(brut);

let versetsChanges = 0;
let motsChanges = 0;
const refus = [];
for (let s = 1; s <= 114; s++) {
  const t = lire(`donnees/texte/${num(s)}.json`);
  const m = lire(`donnees/mots/${num(s)}.json`);
  let nv = 0;
  let nm = 0;
  for (const x of t.versets) {
    const ar = versetTanzil(tanzil, s, x.v, t.basmala);
    if (ar == null) { refus.push(`${s}:${x.v} absent de Tanzil`); continue; }
    const mots = ar.split(' ');
    if (mots.length !== x.racines.length) { refus.push(`${s}:${x.v} : ${mots.length} mots chez Tanzil, ${x.racines.length} racines dans texte/`); continue; }
    if (ar !== x.ar) { x.ar = ar; x.tr = translittererVerset(ar); nv++; }
    const mm = m.versets[x.v] ?? [];
    if (mm.length !== mots.length || mm.some((e) => !e)) { refus.push(`${s}:${x.v} : ${mm.filter(Boolean).length} mots dans mots/, ${mots.length} chez Tanzil`); continue; }
    mots.forEach((w, k) => { if (mm[k][2] !== w) { mm[k][2] = w; mm[k][0] = translittererMot(w); nm++; } });
  }
  versetsChanges += nv;
  motsChanges += nm;
  if (ecrireVraiment && nv) writeFileSync(join(RACINE, `donnees/texte/${num(s)}.json`), JSON.stringify(t) + '\n');
  if (ecrireVraiment && nm) writeFileSync(join(RACINE, `donnees/mots/${num(s)}.json`), JSON.stringify(m) + '\n');
}

const version = tanzil.licence.find((l) => /Tanzil Quran Text/.test(l))?.replace(/^#\s*/, '').trim() ?? 'Tanzil';
if (ecrireVraiment) {
  writeFileSync(join(RACINE, 'donnees/TANZIL.md'), [
    '# Texte du Coran : Tanzil',
    '',
    `Le texte arabe de \`texte/\` et de \`mots/\` est celui de Tanzil (${version}), copié sans modification (seule la`,
    `basmala du verset 1 est rangée à part). Mis à jour par \`npm run tanzil -- --ecrire\` le ${new Date().toISOString().slice(0, 10)}.`,
    '',
    'Avis de droits de Tanzil, reproduit comme il le demande :',
    '',
    '```',
    ...tanzil.licence,
    '```',
    '',
  ].join('\n'));
}
console.log(`${ecrireVraiment ? 'Mis à jour' : 'À blanc'} (${version}) : ${versetsChanges} verset(s) changé(s) dans texte/, `
  + `${motsChanges} mot(s) dans mots/.${ecrireVraiment ? ' donnees/TANZIL.md écrit.' : ' (--ecrire pour appliquer)'}`);
if (refus.length) { console.error(`Refusé (à corriger à la main) : ${refus.length}\n  ${refus.slice(0, 20).join('\n  ')}`); process.exitCode = 1; }
