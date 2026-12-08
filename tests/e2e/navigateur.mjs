// Harnais des essais de bout en bout : un Chrome sans fenêtre piloté par le protocole DevTools (sans bibliothèque :
// WebSocket et fetch de Node suffisent). Chaque scénario reçoit un Chrome neuf (profil vide : ni compte, ni
// localStorage), une largeur de téléphone (420 px) et, s'il le demande, un faux micro.
// Lancement : npm run test:e2e (tests/e2e/lancer.mjs). Voir tests/e2e/LISEZMOI.md.
import { spawn } from 'node:child_process';
import { writeFileSync, mkdtempSync, mkdirSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const RACINE = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
export const BASE = `http://localhost:${process.env.PORT || 5050}/`;
// Serveur local en mode dist/ (ce qui sera déployé, service worker compris) : scénarios avec « options = { dist: true } ».
export const BASE_DIST = `http://localhost:${process.env.PORT_DIST || 5070}/`;
const CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
export const pause = (ms) => new Promise((r) => setTimeout(r, ms));

// Faux micro : un WAV « son … son … son » (trois sons séparés de silences), lu par Chrome comme la voix de l'utilisateur.
async function fauxMicro(dossier) {
  const { encoderWav } = await import(pathToFileURL(join(RACINE, 'src/js/serie-voix-outils.js')).href);
  const F = 48000;
  const parties = [[0.5, 0], [0.4, 0.5], [0.7, 0], [0.6, 0.4], [0.7, 0], [0.5, 0.45], [3, 0]];
  const x = new Float32Array(parties.reduce((s, [d]) => s + Math.round(d * F), 0));
  let o = 0;
  for (const [d, a] of parties) { for (let i = 0; i < Math.round(d * F); i++) x[o + i] = a * Math.sin(i * 0.06); o += Math.round(d * F); }
  const fichier = join(dossier, 'voix.wav');
  writeFileSync(fichier, encoderWav(x, F));
  return fichier;
}

let portSuivant = 9400;

// Ouvre un Chrome et renvoie les outils du scénario.
// options : { largeur = 420, hauteur = 900, micro = false (true : faux micro WAV), dist = false (true : serveur dist/),
// sortie : dossier des captures }.
export async function ouvrirNavigateur({ largeur = 420, hauteur = 900, micro = false, dist = false, sortie }) {
  const base = dist ? BASE_DIST : BASE;
  const temp = mkdtempSync(join(tmpdir(), 'alfamous1-e2e-'));
  mkdirSync(sortie, { recursive: true });
  const port = portSuivant++;
  const args = [
    '--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${join(temp, 'profil')}`, '--no-first-run',
    `--window-size=${largeur},${hauteur}`, '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream',
    '--autoplay-policy=no-user-gesture-required',
  ];
  if (micro) args.push(`--use-file-for-fake-audio-capture=${await fauxMicro(temp)}`);
  const chrome = spawn(CHROME, [...args, 'about:blank'], { stdio: 'ignore' });

  let cible;
  for (let i = 0; i < 75 && !cible; i++) {
    try { cible = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find((t) => t.type === 'page'); } catch { await pause(200); }
  }
  if (!cible) { chrome.kill(); throw new Error(`Chrome ne répond pas (${CHROME}) ; autre chemin : variable CHROME.`); }
  const ws = new WebSocket(cible.webSocketDebuggerUrl);
  await new Promise((r) => ws.addEventListener('open', r));

  let k = 0;
  const attente = new Map();
  const auditeurs = []; // ecouter(fn) : événements CDP reçus (ex. Fetch.requestPaused), pour un scénario
  const erreurs = []; // erreurs JS de la page (exceptions et console.error) : un scénario sans erreur doit la laisser vide
  ws.addEventListener('message', (e) => {
    const m = JSON.parse(e.data);
    if (m.id && attente.has(m.id)) { attente.get(m.id)(m); attente.delete(m.id); }
    if (m.method) for (const f of auditeurs) f(m);
    if (m.method === 'Runtime.exceptionThrown') erreurs.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text);
    if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') erreurs.push(m.params.args.map((a) => a.value ?? a.description).join(' '));
  });
  const cmd = (method, params = {}) => new Promise((r) => { const id = ++k; attente.set(id, r); ws.send(JSON.stringify({ id, method, params })); });

  // Exécute du code dans la page (corps d'une fonction async : finir par « return … ») ; userGesture : autorise le son.
  const evaluer = async (expr) => {
    const r = await cmd('Runtime.evaluate', { expression: `(async () => { ${expr} })()`, awaitPromise: true, returnByValue: true, userGesture: true });
    if (r.result.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description ?? JSON.stringify(r.result.exceptionDetails));
    return r.result.result.value;
  };
  const attendre = async (cond, ms = 8000) => {
    const fin = Date.now() + ms;
    while (Date.now() < fin) { if (await evaluer(`return !!(${cond});`)) return true; await pause(150); }
    throw new Error(`Délai dépassé : ${cond}`);
  };
  const capture = async (nom) => {
    const r = await cmd('Page.captureScreenshot', { format: 'png' });
    writeFileSync(join(sortie, `${nom}.png`), Buffer.from(r.result.data, 'base64'));
  };
  const res = [];
  const n = {
    cmd, ecouter: (f) => auditeurs.push(f), evaluer, attendre, capture, pause, erreurs, res, BASE, RACINE, SORTIE: sortie,
    verifier: (nom, ok, detail = '') => { res.push({ nom, ok: !!ok, detail: String(detail ?? '') }); },
    aller: async (url) => { await cmd('Page.navigate', { url: `${base}${url}` }); await pause(900); },
    clic: (sel) => evaluer(`document.querySelector(${JSON.stringify(sel)}).click(); return 1;`),
    val: (sel) => evaluer(`return document.querySelector(${JSON.stringify(sel)}).value;`),
    texte: (sel) => evaluer(`return document.querySelector(${JSON.stringify(sel)})?.textContent ?? '';`),
    visible: (sel) => evaluer(`const e = document.querySelector(${JSON.stringify(sel)}); return !!e && !e.closest('[hidden]');`),
    // Comptes d'essai créés par npm run emulateurs:peupler (mot de passe essai123).
    connecter: (email = 'membre@essai.local') => evaluer(`const m = await import('./js/firebase.js'); const { auth, A } = await m.firebase(); await A.signInWithEmailAndPassword(auth, ${JSON.stringify(email)}, 'essai123'); return 1;`),
    // Ferme Chrome proprement (Browser.close ferme aussi ses processus enfants) et attend sa fin : le scénario suivant
    // ne doit pas partager la machine avec un Chrome encore en train de s'arrêter.
    fermer: async () => {
      const fini = new Promise((r) => { if (chrome.exitCode !== null) r(); else chrome.once('exit', r); });
      cmd('Browser.close').catch(() => {});
      await Promise.race([fini, pause(5000)]);
      if (chrome.exitCode === null) chrome.kill();
      ws.close();
      for (let i = 0; i < 5; i++) { try { rmSync(temp, { recursive: true, force: true }); break; } catch { await pause(500); } }
    },
  };
  await cmd('Runtime.enable');
  await cmd('Page.enable');
  await cmd('Emulation.setDeviceMetricsOverride', { width: largeur, height: hauteur, deviceScaleFactor: 1, mobile: largeur < 700 });
  return n;
}
