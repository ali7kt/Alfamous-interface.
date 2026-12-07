#!/usr/bin/env node
// Applique donnees/corrections-racines.json aux données déjà produites (texte/, mots/, racines.json).
//   npm run racines:corriger            à blanc : ce qui changerait
//   npm run racines:corriger -- --ecrire
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { indexCorrections, corrigerTexte, corrigerMots, corrigerSens, indexRacines } from './lib/corrections-racines.mjs';

const RACINE = join(dirname(fileURLToPath(import.meta.url)), '..');
const lire = (c) => JSON.parse(readFileSync(join(RACINE, c), 'utf8'));
const ecrire = (c, d) => writeFileSync(join(RACINE, c), JSON.stringify(d) + '\n');
const num = (n) => String(n).padStart(3, '0');
const ecrireVraiment = process.argv.includes('--ecrire');

const table = lire('donnees/corrections-racines.json');
const index = indexCorrections(table);
const textes = [];
let nt = 0; let nm = 0; let ns = 0;
for (let s = 1; s <= 114; s++) {
  const t = lire(`donnees/texte/${num(s)}.json`);
  const m = lire(`donnees/mots/${num(s)}.json`);
  const a = corrigerTexte(index, t); const b = corrigerMots(index, m); const c = corrigerSens(table, m);
  nt += a; nm += b; ns += c; textes.push(t);
  if (ecrireVraiment && a) ecrire(`donnees/texte/${num(s)}.json`, t);
  if (ecrireVraiment && (b || c)) ecrire(`donnees/mots/${num(s)}.json`, m);
}
if (ecrireVraiment) ecrire('donnees/racines.json', indexRacines(textes));
console.log(`${ecrireVraiment ? 'Corrigé' : 'À blanc'} : ${nt} racines dans texte/, ${nm} dans mots/, ${ns} sens.${ecrireVraiment ? ' racines.json reconstruit.' : ' (--ecrire pour appliquer)'}`);
