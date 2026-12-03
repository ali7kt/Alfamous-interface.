#!/usr/bin/env node
// Lance les essais de bout en bout (tests/e2e/*.e2e.mjs) : à exécuter DANS les émulateurs, ce que fait
// « npm run test:e2e » (scripts/essais-e2e.mjs). Étapes : comptes et données d'essai (emulateurs:peupler),
// serveur local (npm run servir, port 5050), puis chaque scénario dans un Chrome neuf, l'un après l'autre.
// Arguments : noms de scénarios à garder (ex. « menu apropos ») ; aucun = tous.
// Captures d'écran : .e2e-captures/<scénario>/ (non versionné). Code de sortie 1 si une vérification échoue.
import { spawn, execFileSync } from 'node:child_process';
import { readdirSync, rmSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { ouvrirNavigateur, RACINE, BASE, pause } from './navigateur.mjs';

const DOSSIER = join(RACINE, 'tests', 'e2e');
const CAPTURES = join(RACINE, '.e2e-captures');
const DELAI = 180_000; // un scénario bloqué au-delà : échec, on passe au suivant

const filtres = process.argv.slice(2);
const scenarios = readdirSync(DOSSIER).filter((f) => f.endsWith('.e2e.mjs')).map((f) => f.replace(/\.e2e\.mjs$/, ''))
  .filter((nom) => !filtres.length || filtres.some((x) => nom.includes(x))).sort();
if (!scenarios.length) { console.error(`Aucun scénario ne correspond à : ${filtres.join(' ')}`); process.exit(1); }

console.log('Données d\'essai dans les émulateurs…');
execFileSync(process.execPath, [join(RACINE, 'scripts', 'peupler-emulateurs.mjs')], { stdio: ['ignore', 'ignore', 'inherit'], env: process.env });

const serveur = spawn(process.execPath, [join(RACINE, 'scripts', 'servir.mjs')], { stdio: 'ignore', env: process.env });
let pret = false;
for (let i = 0; i < 100 && !pret; i++) { try { pret = (await fetch(BASE)).ok; } catch { await pause(200); } }
if (!pret) { serveur.kill(); console.error(`Le serveur local ne répond pas (${BASE}).`); process.exit(1); }

rmSync(CAPTURES, { recursive: true, force: true });
mkdirSync(CAPTURES, { recursive: true });
// Le rapport va aussi dans .e2e-captures/rapport.txt (les journaux des émulateurs se mêlent à la console).
const rapport = [];
const dire = (ligne) => { console.log(ligne); rapport.push(ligne); };
let total = 0;
const echecs = [];
for (const nom of scenarios) {
  const module = await import(pathToFileURL(join(DOSSIER, `${nom}.e2e.mjs`)).href);
  const debut = Date.now();
  let n;
  try {
    n = await ouvrirNavigateur({ ...module.options, sortie: join(CAPTURES, nom) });
    let minuterie;
    await Promise.race([
      module.default(n),
      new Promise((_, rejeter) => { minuterie = setTimeout(() => rejeter(new Error(`plus de ${DELAI / 1000} s`)), DELAI); }),
    ]).finally(() => clearTimeout(minuterie));
  } catch (err) {
    n?.verifier('déroulement du scénario', false, err.message.split('\n')[0]);
    await n?.capture('erreur').catch(() => {});
    if (!n) { dire(`✘ ${nom} — ${err.message}`); echecs.push(`${nom} : ${err.message}`); }
  }
  if (n) {
    n.verifier('aucune erreur JS dans la page', !n.erreurs.length, n.erreurs.slice(0, 3).join(' | '));
    await n.fermer();
    const ko = n.res.filter((r) => !r.ok);
    total += n.res.length;
    dire(`${ko.length ? '✘' : '✔'} ${nom} — ${module.titre} (${n.res.length - ko.length}/${n.res.length}, ${Math.round((Date.now() - debut) / 1000)} s)`);
    for (const r of ko) { dire(`    ✘ ${r.nom}${r.detail ? ` — ${r.detail}` : ''}`); echecs.push(`${nom} : ${r.nom}`); }
  }
}
serveur.kill();
dire(`\n${scenarios.length} scénario(s), ${total} vérifications, ${echecs.length} échec(s). Captures : .e2e-captures/`);
writeFileSync(join(CAPTURES, 'rapport.txt'), rapport.join('\n') + '\n');
process.exit(echecs.length ? 1 : 0);
