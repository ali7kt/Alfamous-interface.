#!/usr/bin/env node
// Applique donnees/complements-mots.json aux fichiers mots/ déjà produits (sans relancer la conversion du classeur).
//   npm run mots:completer            à blanc : ce qui serait ajouté
//   npm run mots:completer -- --ecrire
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { completerMots } from './lib/complements-mots.mjs';
import { indexCorrections, corrigerMots } from './lib/corrections-racines.mjs';

const RACINE = join(dirname(fileURLToPath(import.meta.url)), '..');
const lire = (c) => JSON.parse(readFileSync(join(RACINE, c), 'utf8'));
const num = (n) => String(n).padStart(3, '0');
const ecrireVraiment = process.argv.includes('--ecrire');

const complements = lire('donnees/complements-mots.json');
const sourates = [...new Set(Object.keys(complements.versets).map((k) => Number(k.split(':')[0])))];
const mots = new Map(sourates.map((s) => [s, lire(`donnees/mots/${num(s)}.json`).versets]));
const textes = new Map(sourates.map((s) => [s, lire(`donnees/texte/${num(s)}.json`)]));
const { ajoutes, ignores } = completerMots(complements, mots, textes);
const corrections = indexCorrections(lire('donnees/corrections-racines.json'));
for (const s of sourates) {
  corrigerMots(corrections, { versets: mots.get(s) });
  if (ecrireVraiment) writeFileSync(join(RACINE, `donnees/mots/${num(s)}.json`), JSON.stringify({ sourate: s, versets: mots.get(s) }) + '\n');
}
console.log(`${ecrireVraiment ? 'Ajouté' : 'À blanc'} : ${ajoutes.join(', ') || 'rien'}${ignores.length ? ` ; déjà dans le classeur : ${ignores.join(', ')}` : ''}.${ecrireVraiment ? '' : ' (--ecrire pour appliquer)'}`);
