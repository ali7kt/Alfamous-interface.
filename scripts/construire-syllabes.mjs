// Index des syllabes du Coran : npm run syllabes → donnees/syllabes.json
// Découpe chaque mot de donnees/mots/ en syllabes (src/js/sons-outils.js) et compte, pour chaque syllabe prononcée
// (clé : lettre de base + signe + lettre de prolongation, ex. بَ, بَا, بْ), son nombre d'occurrences et ses premiers
// exemples (« s:v:m » = sourate, verset, rang du mot). Compte aussi les lettres non prononcées par type.
// À relancer si le découpage ou le texte change ; le test tests/sons.test.mjs vérifie que l'index est à jour.

import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { syllabes, cleSyllabe } from '../src/js/sons-outils.js';

const RACINE = join(dirname(fileURLToPath(import.meta.url)), '..');
const EXEMPLES = 5;

export function construireIndex(lireSourate) {
  const cles = {};
  const autres = { liaison: 0, muette: 0, assimilee: 0, nom: 0 };
  let mots = 0, prononcees = 0;
  for (let s = 1; s <= 114; s++) {
    const d = lireSourate(s);
    for (const [v, liste] of Object.entries(d.versets)) {
      liste.forEach((m, i) => {
        mots++;
        const ref = `${s}:${v}:${i + 1}`;
        for (const syl of syllabes(m[2])) {
          const cle = cleSyllabe(syl);
          if (!cle) { autres[syl.type]++; continue; }
          prononcees++;
          const e = (cles[cle] ??= { son: syl.son, v: syl.v, long: syl.long, n: 0, ex: [] });
          e.n++;
          if (e.ex.length < EXEMPLES && !e.ex.includes(ref)) e.ex.push(ref);
        }
      });
    }
  }
  // Ordre stable : par nombre décroissant, puis par clé.
  const tri = Object.fromEntries(Object.entries(cles).sort((a, b) => b[1].n - a[1].n || a[0].localeCompare(b[0])));
  return { mots, syllabes: prononcees, nonPrononcees: autres, cles: tri };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const lire = (s) => JSON.parse(readFileSync(join(RACINE, 'donnees/mots', `${String(s).padStart(3, '0')}.json`), 'utf8'));
  const index = construireIndex(lire);
  writeFileSync(join(RACINE, 'donnees/syllabes.json'), JSON.stringify(index) + '\n');
  console.log(`${index.mots} mots, ${index.syllabes} syllabes prononcées, ${Object.keys(index.cles).length} syllabes distinctes`,
    index.nonPrononcees);
}
