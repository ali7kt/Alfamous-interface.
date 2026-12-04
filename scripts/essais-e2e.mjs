#!/usr/bin/env node
// Essais de bout en bout : npm run test:e2e [scénario…]
// Démarre des émulateurs neufs (projet demo-alfamous1 : rien ne part vers un vrai projet ; aucune donnée importée ni
// exportée), puis tests/e2e/lancer.mjs pilote Chrome sur le serveur local. Ports occupés par un essai précédent :
// npm run fermer:emulateurs. Exemples : npm run test:e2e        (tous)
//                                     npm run test:e2e -- menu  (scénarios dont le nom contient « menu »)
import { spawn, execSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const RACINE = join(dirname(fileURLToPath(import.meta.url)), '..');
const filtres = process.argv.slice(2);
if (filtres.some((f) => !/^[\w-]+$/.test(f))) { console.error('Noms de scénarios : lettres, chiffres et tirets seulement.'); process.exit(1); }
// Cloud Functions (onglet Membres, noms) : dépendances installées à part, comme npm run emulateurs.
if (!existsSync(join(RACINE, 'functions', 'node_modules'))) execSync('npm ci --prefix functions --no-audit --no-fund', { cwd: RACINE, stdio: 'inherit' });

// dist/ à jour pour les scénarios qui le demandent (service worker, application hors ligne).
execSync('node scripts/construire.mjs', { cwd: RACINE, stdio: 'inherit' });

const commande = `npx firebase emulators:exec --project demo-alfamous1 --only auth,firestore,storage,functions "node tests/e2e/lancer.mjs ${filtres.join(' ')}"`;
const proc = spawn(commande, { cwd: RACINE, stdio: 'inherit', shell: true });
proc.on('exit', (code) => process.exit(code ?? 1));
