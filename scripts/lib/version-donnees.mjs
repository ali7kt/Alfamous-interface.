// Version des données, calculée à la construction (npm run construire) au lieu d'être changée à la main.
// Les fichiers de donnees/ sont gardés 24 h par le navigateur (firebase.json) ; l'application ajoute « ?d=<version> »
// à chaque adresse (src/js/donnees.js). La version est l'empreinte de tous les fichiers de dist/donnees : la moindre
// modification (racine corrigée, nouvel index, traduction ajoutée) change l'adresse, et tous les lecteurs relisent.
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

function fichiers(dossier) {
  return readdirSync(dossier, { withFileTypes: true, recursive: true })
    .filter((e) => e.isFile())
    .map((e) => join(e.parentPath ?? e.path, e.name));
}

// Empreinte (12 caractères hexadécimaux) des chemins et contenus de tous les fichiers du dossier, dans un ordre fixe.
export function versionDonnees(dossier) {
  const h = createHash('sha256');
  const liste = fichiers(dossier).map((f) => [relative(dossier, f).split(sep).join('/'), f]).sort(([a], [b]) => (a < b ? -1 : 1));
  for (const [nom, f] of liste) {
    h.update(nom).update('\0');
    h.update(createHash('sha256').update(readFileSync(f)).digest()).update('\0');
  }
  return h.digest('hex').slice(0, 12);
}

// Ligne de src/js/donnees.js remplacée dans dist/js/donnees.js.
export const MOTIF_VERSION = /^const VERSION = '[^']*';/m;

// Écrit la version dans le fichier donnees.js construit ; erreur si la ligne a disparu (rien ne doit partir sans version).
export function estampiller(fichierJs, version) {
  const texte = readFileSync(fichierJs, 'utf8');
  if (!MOTIF_VERSION.test(texte)) throw new Error(`${fichierJs} : ligne « const VERSION = '…'; » introuvable`);
  writeFileSync(fichierJs, texte.replace(MOTIF_VERSION, `const VERSION = '${version}';`));
}
