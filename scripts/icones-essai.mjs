#!/usr/bin/env node
// Icônes du site d'essai (6 déc. 2026) : celles de l'application, barrées d'un bandeau rouge « ESSAI », pour ne pas
// confondre l'application d'essai installée avec celle de production. À relancer seulement si les icônes changent :
//   node scripts/icones-essai.mjs   → src/img/essai/*.png (dessinées par le Chrome des essais de bout en bout).
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';
import { ouvrirNavigateur } from '../tests/e2e/navigateur.mjs';

const RACINE = join(dirname(fileURLToPath(import.meta.url)), '..');
const SORTIE = join(RACINE, 'src', 'img', 'essai');
mkdirSync(SORTIE, { recursive: true });
const n = await ouvrirNavigateur({ sortie: join(tmpdir(), 'alfamous1-icones') });
try {
  for (const [f, maskable] of [['icone-192.png', false], ['icone-512.png', false], ['icone-maskable-512.png', true], ['logo.png', false]]) {
    const src = `data:image/png;base64,${readFileSync(join(RACINE, 'src', 'img', f)).toString('base64')}`;
    const png = await n.evaluer(`const img = new Image(); img.src = ${JSON.stringify(src)}; await img.decode();
      const w = img.naturalWidth, h = img.naturalHeight, c = document.createElement('canvas'); c.width = w; c.height = h;
      const x = c.getContext('2d'); x.drawImage(img, 0, 0);
      // Bandeau en bas (dans la zone sûre de l'icône « maskable » : 80 % du centre).
      const haut = Math.round(h * ${maskable ? 0.17 : 0.26}), y = Math.round(h * ${maskable ? 0.66 : 0.74});
      x.fillStyle = '#c62828'; x.fillRect(0, y, w, haut);
      x.fillStyle = '#fff'; x.font = 'bold ' + Math.round(haut * 0.72) + 'px Arial, sans-serif';
      x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('ESSAI', w / 2, y + haut / 2 + haut * 0.04);
      return c.toDataURL('image/png').split(',')[1];`);
    writeFileSync(join(SORTIE, f), Buffer.from(png, 'base64'));
    console.log(`src/img/essai/${f}`);
  }
} finally { await n.fermer(); }
