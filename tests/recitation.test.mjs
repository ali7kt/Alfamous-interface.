// Tests de la récitation personnelle et de la permission EveryAyah (npm test) : choix de la source, noms de fichiers,
// plages manquantes, lien personnel, MD5, lecture d'un zip (stocké et compressé, sans tout décompresser).
// Maquette : docs/maquettes/recitation.html (validée le 7 déc. 2026).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { deflateRawSync, crc32 } from 'node:zlib';
import {
  choisirSource, messageBlocage, MESSAGES_RECITATION, lireNomFichier, inventaire, plagesManquantes, cleVerset,
  validerModele, urlDepuisModele, estGoogleDrive, lireSommesMd5, md5, lireZip, extraireZip, nomAppareil, octetsLisibles,
} from '../src/js/recitation-outils.js';

const sourates = JSON.parse(readFileSync(new URL('../donnees/sourates.json', import.meta.url)));
const nbVersets = [0, ...sourates.map((x) => x.versets)];

test('source : visiteur → rien ; ordre EveryAyah, appareil, lien', () => {
  assert.deepEqual(choisirSource({ connecte: false, everyayah: true, appareil: true }), { bloque: 'visiteur' });
  assert.deepEqual(choisirSource({ connecte: true }), { bloque: 'membre' });
  assert.deepEqual(choisirSource({ connecte: true, everyayah: true, appareil: true, lien: 'x' }), { type: 'everyayah', secours: ['appareil', 'lien'] });
  assert.deepEqual(choisirSource({ connecte: true, appareil: true, lien: 'x' }), { type: 'appareil', secours: ['lien'] });
  assert.deepEqual(choisirSource({ connecte: true, lien: 'x' }), { type: 'lien', secours: [] });
});
test('source hors connexion : seul l\'appareil sert ; sinon « horsLigne » si une source réseau existe', () => {
  assert.deepEqual(choisirSource({ connecte: true, everyayah: true, enLigne: false, appareil: true }), { type: 'appareil', secours: [] });
  assert.deepEqual(choisirSource({ connecte: true, everyayah: true, enLigne: false }), { bloque: 'horsLigne' });
  assert.deepEqual(choisirSource({ connecte: true, lien: 'x', enLigne: false }), { bloque: 'horsLigne' });
});
test('messages de l\'auteur, repris tels quels', () => {
  const debut = "L'écoute de la récitation n'est pas encore ouverte. Alfamous attend l'autorisation du Complexe du roi Fahd ou d'EveryAyah pour diffuser la récitation.";
  assert.equal(messageBlocage('membre'), `${debut} En attendant, si vous êtes membre, vous pouvez indiquer votre propre récitation (fichiers de votre appareil ou lien personnel) dans Mon compte.`);
  assert.equal(messageBlocage('visiteur'), `${debut} Créez un compte pour indiquer votre propre récitation.`);
  assert.match(MESSAGES_RECITATION.horsLigne, /Pas de connexion/);
});

test('noms de fichiers reconnus', () => {
  assert.deepEqual(lireNomFichier('003014.mp3', nbVersets), { s: 3, v: 14 });
  assert.deepEqual(lireNomFichier('Muhammad_Ayyoub_128kbps/114006.mp3', nbVersets), { s: 114, v: 6 });
  assert.deepEqual(lireNomFichier('dossier\\2_255.MP3', nbVersets), { s: 2, v: 255 });
  assert.deepEqual(lireNomFichier('18-4.m4a', nbVersets), { s: 18, v: 4 });
  assert.deepEqual(lireNomFichier('003.mp3', nbVersets), { s: 3, sourate: true });
  assert.deepEqual(lireNomFichier('001000.mp3', nbVersets), { ignore: 'zero', s: 1 });
  assert.equal(lireNomFichier('001008.mp3', nbVersets), null, '1:8 n\'existe pas');
  assert.equal(lireNomFichier('115001.mp3', nbVersets), null);
  assert.equal(lireNomFichier('lisezmoi.txt', nbVersets), null);
});
test('inventaire : versets, sourates, ignorés, md5, fichiers cachés', () => {
  const inv = inventaire(['a/001001.mp3', 'a/001000.mp3', 'a/002.mp3', 'a/000_checksum.md5', '__MACOSX/a/._001001.mp3', 'a/', 'notes.txt'], nbVersets);
  assert.deepEqual([...inv.versets.keys()], ['001001']);
  assert.deepEqual([...inv.sourates.keys()], ['002']);
  assert.equal(inv.ignores, 1);
  assert.equal(inv.inconnus, 1);
  assert.equal(inv.md5, 'a/000_checksum.md5');
});
test('plages manquantes, regroupées, sans passer d\'une sourate à l\'autre', () => {
  const tout = new Set();
  for (let s = 1; s <= 114; s++) for (let v = 1; v <= nbVersets[s]; v++) tout.add(cleVerset(s, v));
  assert.deepEqual(plagesManquantes(tout, nbVersets), { plages: [], total: 0 });
  for (let v = 255; v <= 286; v++) tout.delete(cleVerset(2, v));
  tout.delete(cleVerset(18, 1));
  tout.delete(cleVerset(114, 6));
  assert.deepEqual(plagesManquantes(tout, nbVersets), { plages: ['2:255–2:286', '18:1', '114:6'], total: 34 });
  // Un fichier de sourate couvre ses versets.
  assert.deepEqual(plagesManquantes(tout, nbVersets, new Set(['002', '018', '114'])), { plages: [], total: 0 });
  assert.equal(plagesManquantes(new Set(), nbVersets).total, 6236);
});

test('lien personnel : modèle validé, adresse construite, Google Drive repéré', () => {
  assert.equal(validerModele('https://moi.exemple.ca/coran/{SSS}{VVV}.mp3').modele, 'https://moi.exemple.ca/coran/{SSS}{VVV}.mp3');
  assert.ok(validerModele('http://moi.exemple.ca/{SSS}{VVV}.mp3').erreur, 'https seulement');
  assert.ok(validerModele('https://moi.exemple.ca/{SSS}.mp3').erreur, 'verset obligatoire');
  assert.ok(validerModele('').erreur);
  assert.equal(urlDepuisModele('https://x.ca/{SSS}{VVV}.mp3', 3, 14), 'https://x.ca/003014.mp3');
  assert.equal(urlDepuisModele('https://x.ca/{S}/{V}.mp3', 3, 14), 'https://x.ca/3/14.mp3');
  assert.ok(estGoogleDrive('https://drive.google.com/uc?id={SSS}{VVV}'));
  assert.ok(!estGoogleDrive('https://firebasestorage.googleapis.com/{SSS}{VVV}'));
});

test('MD5 identique à celui de Node ; lecture de 000_checksum.md5', () => {
  for (const t of ['', 'a', 'abc', 'x'.repeat(55), 'x'.repeat(56), 'x'.repeat(64), 'y'.repeat(1000)]) {
    assert.equal(md5(new TextEncoder().encode(t)), createHash('md5').update(t).digest('hex'), `« ${t.slice(0, 10)} » (${t.length})`);
  }
  const s = lireSommesMd5('d41d8cd98f00b204e9800998ecf8427e  001001.mp3\r\n900150983CD24FB0D6963F7D28E17F72 *dossier/001002.mp3\nligne vide\n');
  assert.equal(s.get('001001.mp3'), 'd41d8cd98f00b204e9800998ecf8427e');
  assert.equal(s.get('001002.mp3'), '900150983cd24fb0d6963f7d28e17f72');
  assert.equal(s.size, 2);
});

// Petit zip fait à la main : un fichier stocké (méthode 0) et un fichier compressé (méthode 8).
function faireZip(fichiers) {
  const locaux = [];
  const centraux = [];
  let position = 0;
  for (const { nom, donnees, compresser } of fichiers) {
    const n = Buffer.from(nom);
    const brut = Buffer.from(donnees);
    const corps = compresser ? deflateRawSync(brut) : brut;
    const crc = crc32(brut);
    const h = Buffer.alloc(30);
    h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(20, 4); h.writeUInt16LE(compresser ? 8 : 0, 8);
    h.writeUInt32LE(crc, 14); h.writeUInt32LE(corps.length, 18); h.writeUInt32LE(brut.length, 22); h.writeUInt16LE(n.length, 26);
    const c = Buffer.alloc(46);
    c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(20, 4); c.writeUInt16LE(20, 6); c.writeUInt16LE(compresser ? 8 : 0, 10);
    c.writeUInt32LE(crc, 16); c.writeUInt32LE(corps.length, 20); c.writeUInt32LE(brut.length, 24); c.writeUInt16LE(n.length, 28);
    c.writeUInt32LE(position, 42);
    locaux.push(h, n, corps);
    centraux.push(c, n);
    position += 30 + n.length + corps.length;
  }
  const table = Buffer.concat(centraux);
  const fin = Buffer.alloc(22);
  fin.writeUInt32LE(0x06054b50, 0); fin.writeUInt16LE(fichiers.length, 8); fin.writeUInt16LE(fichiers.length, 10);
  fin.writeUInt32LE(table.length, 12); fin.writeUInt32LE(position, 16);
  return new Blob([...locaux, table, fin]);
}
test('zip : table lue, fichiers stockés et compressés extraits', async () => {
  const zip = faireZip([
    { nom: 'Muhammad_Ayyoub_128kbps/001001.mp3', donnees: 'ID3 bismillah' },
    { nom: 'Muhammad_Ayyoub_128kbps/001002.mp3', donnees: 'alhamdu '.repeat(200), compresser: true },
    { nom: 'Muhammad_Ayyoub_128kbps/000_checksum.md5', donnees: 'abc' },
  ]);
  const entrees = await lireZip(zip);
  assert.deepEqual(entrees.map((e) => e.nom), ['Muhammad_Ayyoub_128kbps/001001.mp3', 'Muhammad_Ayyoub_128kbps/001002.mp3', 'Muhammad_Ayyoub_128kbps/000_checksum.md5']);
  const b1 = await extraireZip(zip, entrees[0]);
  assert.equal(await b1.text(), 'ID3 bismillah');
  assert.equal(b1.type, 'audio/mpeg');
  assert.equal(await (await extraireZip(zip, entrees[1])).text(), 'alhamdu '.repeat(200));
  await assert.rejects(lireZip(new Blob(['pas un zip'])), /zip lisible/);
});

test('nom de l\'appareil et tailles lisibles', () => {
  assert.equal(nomAppareil('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1'), 'iPhone (Safari)');
  assert.equal(nomAppareil('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0 Safari/537.36'), 'ordinateur Windows (Chrome)');
  assert.equal(nomAppareil('Mozilla/5.0 (Windows NT 10.0) AppleWebKit/537.36 Chrome/131.0 Safari/537.36 Edg/131.0'), 'ordinateur Windows (Edge)');
  assert.equal(octetsLisibles(1_860_000_000), '1,86 Go');
  assert.equal(octetsLisibles(950_000_000), '950 Mo');
});
