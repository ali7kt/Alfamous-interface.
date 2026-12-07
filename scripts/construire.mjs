#!/usr/bin/env node
// Prépare le dossier dist/ que Firebase Hosting met en ligne.
// Copie : src/ (l'application) et les données publiques de donnees/.
// Ne copie JAMAIS import/ (commentaires à importer dans Firestore) ni scripts/.
//
// Pages publiques des articles (docs/ARTICLES.md § 8) : ajouter --articles et la cible.
//   npm run construire -- --articles                  émulateurs du PC (pages pour http://localhost:5050)
//   npm run construire -- --articles --projet essai   alfamous-essai (pages non indexées par les moteurs)
//   npm run construire -- --articles --projet prod    alfamous-atelier (pages de blog.alfamous.ca, indexées)
// Lecture des articles publiés avec la clé de service HORS du dépôt (GOOGLE_APPLICATION_CREDENTIALS),
// comme npm run importer:articles. deployerAlfamous1.bat s'en charge.
import { cpSync, rmSync, mkdirSync, existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { MODULES_SDK, lireModuleSdk } from './lib/sdk-firebase.mjs';
import { VENDOR, cheminVendor } from './lib/vendor.mjs';
import { versionDonnees, estampiller } from './lib/version-donnees.mjs';
import { preparerServiceWorker } from './lib/hors-ligne.mjs';
import { marquerManifeste, marquerIndex } from './lib/site-essai.mjs';

const RACINE = join(dirname(fileURLToPath(import.meta.url)), '..');
const DIST = join(RACINE, 'dist');

rmSync(DIST, { recursive: true, force: true });
cpSync(join(RACINE, 'src'), DIST, { recursive: true, filter: (f) => !f.startsWith(join(RACINE, 'src', 'config')) });

const D = join(DIST, 'donnees');
mkdirSync(join(D, 'traductions'), { recursive: true });
for (const dossier of ['texte', 'mots']) cpSync(join(RACINE, 'donnees', dossier), join(D, dossier), { recursive: true });
for (const f of ['racines.json', 'sourates.json', 'syllabes.json']) cpSync(join(RACINE, 'donnees', f), join(D, f));
cpSync(join(RACINE, 'donnees/traductions/langues.json'), join(D, 'traductions/langues.json'));

// Traductions tanzil présentes sur ce poste (téléchargées par « npm run traductions »).
const traductions = readdirSync(join(RACINE, 'donnees/traductions')).filter((f) => f.endsWith('.txt'));
for (const f of traductions) cpSync(join(RACINE, 'donnees/traductions', f), join(D, 'traductions', f));
// Liste des traductions réellement déployées, lue par l'application.
writeFileSync(join(D, 'traductions/disponibles.json'), JSON.stringify(traductions.map((f) => f.replace(/\.txt$/, ''))) + '\n');

// Version des données (adresses « ?d=… ») : empreinte de dist/donnees, écrite dans dist/js/donnees.js.
const VERSION_DONNEES = versionDonnees(D);
estampiller(join(DIST, 'js', 'donnees.js'), VERSION_DONNEES);

// SDK Firebase (comptes, commentaires) servi par l'application.
mkdirSync(join(DIST, 'vendor/firebase'), { recursive: true });
for (const m of MODULES_SDK) writeFileSync(join(DIST, 'vendor/firebase', m), lireModuleSdk(RACINE, m));

// Bibliothèques tierces (articles) : DOMPurify, mammoth.js.
for (const nom of Object.keys(VENDOR)) {
  mkdirSync(dirname(join(DIST, 'vendor', nom)), { recursive: true });
  cpSync(cheminVendor(RACINE, nom), join(DIST, 'vendor', nom));
}

// Cible (--projet essai | prod) ; l'essai est marqué « ESSAI » (nom, icônes, couleur, titres) avant le calcul de la
// version de l'application, pour que les appareils reçoivent le changement.
const args = process.argv.slice(2);
const iProjet = args.indexOf('--projet');
const alias = iProjet >= 0 ? args[iProjet + 1] : null;
if (alias === 'essai') {
  for (const [f, marquer] of [['manifest.webmanifest', marquerManifeste], ['index.html', marquerIndex]]) {
    writeFileSync(join(DIST, f), marquer(readFileSync(join(DIST, f), 'utf8')));
  }
} else rmSync(join(DIST, 'img', 'essai'), { recursive: true, force: true });

// Application installable et lisible sans réseau : versions et liste des fichiers gardés dans dist/sw.js.
const VERSION_APP = preparerServiceWorker(DIST, VERSION_DONNEES);

// ---------- Pages publiques des articles ----------
let pagesArticles = '';
if (args.includes('--articles')) {
  const { construirePagesArticles } = await import('./lib/construire-articles.mjs');
  const { nb, site } = await construirePagesArticles({ racine: RACINE, dist: DIST, alias });
  pagesArticles = ` ${nb} pages d'articles (${site.base}${site.indexer ? '' : ', non indexées'}).`;
}

writeFileSync(join(DIST, 'version.json'), JSON.stringify({ construit: new Date().toISOString() }) + '\n');
if (existsSync(join(DIST, 'import'))) throw new Error('import/ ne doit pas être publié');
console.log(`dist/ prêt : application, données (version ${VERSION_DONNEES}), application ${VERSION_APP}, ${traductions.length} traduction(s) tanzil (${traductions.join(', ') || 'aucune'}).${pagesArticles}`);
