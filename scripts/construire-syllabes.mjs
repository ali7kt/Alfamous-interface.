// Index des syllabes du Coran : npm run syllabes → donnees/syllabes.json
// Découpe chaque mot de donnees/mots/ en syllabes (src/js/sons-outils.js) et compte, pour chaque syllabe prononcée
// (clé : lettre de base + signe + lettre de prolongation, ex. بَ, بَا, بْ), son nombre d'occurrences et ses premiers
// exemples (« s:v:m » = sourate, verset, rang du mot). Compte aussi les lettres non prononcées par type.
// nm : nombre de mots du Coran qui contiennent la syllabe (un mot la contient parfois deux fois : nm <= n).
// mots : 2 mots proposés pour l'enregistrement en série (banque de voix) : ceux qui commencent par la syllabe
// d'abord, puis les plus fréquents, puis les plus courts ; 20 caractères au plus (limite du champ « syllabe »).
// À relancer si le découpage ou le texte change ; le test tests/sons.test.mjs vérifie que l'index est à jour.

import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { syllabes, cleSyllabe } from '../src/js/sons-outils.js';

const RACINE = join(dirname(fileURLToPath(import.meta.url)), '..');
const EXEMPLES = 5;
const MOTS_PROPOSES = 2;
const MOT_MAX = 20;

export function construireIndex(lireSourate) {
  const cles = {};
  const autres = { liaison: 0, muette: 0, assimilee: 0, nom: 0 };
  let mots = 0, prononcees = 0;
  const formes = {}; // clé → Map(mot écrit → { n, ref, debut })
  for (let s = 1; s <= 114; s++) {
    const d = lireSourate(s);
    for (const [v, liste] of Object.entries(d.versets)) {
      liste.forEach((m, i) => {
        mots++;
        const ref = `${s}:${v}:${i + 1}`;
        const decoupe = syllabes(m[2]);
        const vues = new Set(); // clés déjà comptées pour ce mot (nm)
        const premiere = cleSyllabe(decoupe.find((x) => cleSyllabe(x) && !x.geminee) ?? {}); // 1re syllabe dite (pas la moitié d'une lettre doublée)
        for (const syl of decoupe) {
          const cle = cleSyllabe(syl);
          if (!cle) { autres[syl.type]++; continue; }
          prononcees++;
          const mot = m[2].normalize('NFC');
          if ([...mot].length <= MOT_MAX) {
            const fm = (formes[cle] ??= new Map());
            const x = fm.get(mot) ?? { n: 0, ref, debut: premiere === cle };
            x.n++;
            fm.set(mot, x);
          }
          const e = (cles[cle] ??= { son: syl.son, v: syl.v, long: syl.long, n: 0, nm: 0, ex: [] });
          e.n++;
          if (!vues.has(cle)) { vues.add(cle); e.nm++; }
          if (e.ex.length < EXEMPLES && !e.ex.includes(ref)) e.ex.push(ref);
        }
      });
    }
  }
  // Ordre stable : par nombre décroissant, puis par clé.
  const tri = Object.fromEntries(Object.entries(cles).sort((a, b) => b[1].n - a[1].n || a[0].localeCompare(b[0])));
  for (const [cle, e] of Object.entries(tri)) {
    e.mots = [...(formes[cle] ?? new Map())]
      .sort((a, b) => Number(b[1].debut) - Number(a[1].debut) || b[1].n - a[1].n || [...a[0]].length - [...b[0]].length || a[0].localeCompare(b[0]))
      .slice(0, MOTS_PROPOSES).map(([ar, x]) => ({ ar, ref: x.ref, n: x.n }));
  }
  return { mots, syllabes: prononcees, nonPrononcees: autres, cles: tri };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const lire = (s) => JSON.parse(readFileSync(join(RACINE, 'donnees/mots', `${String(s).padStart(3, '0')}.json`), 'utf8'));
  const index = construireIndex(lire);
  writeFileSync(join(RACINE, 'donnees/syllabes.json'), JSON.stringify(index) + '\n');
  console.log(`${index.mots} mots, ${index.syllabes} syllabes prononcées, ${Object.keys(index.cles).length} syllabes distinctes`,
    index.nonPrononcees);
}
