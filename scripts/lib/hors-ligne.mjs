// Application installable et lisible sans réseau (chantier 3.2, 4 déc. 2026) : préparation de dist/sw.js à la construction.
// Le service worker (src/sw.js) garde dès l'installation la liste FICHIERS (l'application et les petites données) ;
// sa version change avec le moindre octet de ces fichiers ou des données, ce qui déclenche la mise à jour chez les lecteurs.
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

// Dossiers et fichiers de l'application gardés à l'installation (mammoth, l'import .docx des articles, n'en fait pas partie).
const APPLICATION = ['index.html', 'manifest.webmanifest', 'css', 'js', 'img', 'vendor/firebase', 'vendor/dompurify'];
// Petites données lues à l'ouverture (adresses avec ?d=<version>, comme src/js/donnees.js les demande).
export const PETITES_DONNEES = ['sourates.json', 'syllabes.json', 'traductions/langues.json', 'traductions/disponibles.json'];

const versLeWeb = (dist, f) => `./${relative(dist, f).split(sep).join('/')}`;

function lister(dist, chemin) {
  const p = join(dist, chemin);
  if (!existsSync(p)) return [];
  if (statSync(p).isFile()) return [p];
  return readdirSync(p, { withFileTypes: true, recursive: true })
    .filter((e) => e.isFile())
    .map((e) => join(e.parentPath ?? e.path, e.name));
}

// Fichiers de l'application (chemins « ./… », triés), sans les données.
export function fichiersApplication(dist) {
  return APPLICATION.flatMap((c) => lister(dist, c)).map((f) => versLeWeb(dist, f)).sort();
}

// Liste complète gardée à l'installation : application + petites données à la bonne version.
export function fichiersHorsLigne(dist, versionDonnees) {
  return [...fichiersApplication(dist), ...PETITES_DONNEES.map((d) => `./donnees/${d}?d=${versionDonnees}`)];
}

// Empreinte (12 caractères hexadécimaux) de l'application et de la version des données.
export function versionApplication(dist, versionDonnees) {
  const h = createHash('sha256').update(versionDonnees).update('\0');
  for (const f of fichiersApplication(dist)) {
    h.update(f).update('\0').update(createHash('sha256').update(readFileSync(join(dist, f))).digest()).update('\0');
  }
  return h.digest('hex').slice(0, 12);
}

export const MOTIFS_SW = {
  app: /^const VERSION_APP = '[^']*';/m,
  donnees: /^const VERSION_DONNEES = '[^']*';/m,
  fichiers: /^const FICHIERS = \[[^\]]*\];/m,
};

// Écrit versions et liste dans dist/sw.js ; erreur si une des trois lignes a disparu. Rend la version de l'application.
export function preparerServiceWorker(dist, versionDonnees) {
  const sw = join(dist, 'sw.js');
  let texte = readFileSync(sw, 'utf8');
  for (const [nom, motif] of Object.entries(MOTIFS_SW)) if (!motif.test(texte)) throw new Error(`${sw} : ligne ${nom} introuvable`);
  const version = versionApplication(dist, versionDonnees);
  texte = texte
    .replace(MOTIFS_SW.app, `const VERSION_APP = '${version}';`)
    .replace(MOTIFS_SW.donnees, `const VERSION_DONNEES = '${versionDonnees}';`)
    .replace(MOTIFS_SW.fichiers, `const FICHIERS = ${JSON.stringify(fichiersHorsLigne(dist, versionDonnees))};`);
  writeFileSync(sw, texte);
  return version;
}
