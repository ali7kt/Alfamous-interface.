// « Garder les articles et témoignages sur cet appareil » (robustesse, 7 déc. 2026, boîte de dépôt) :
//  - textes : tous les articles publiés et les témoignages sont lus une fois du serveur ; Firestore en garde la copie
//    locale (firebase.js, persistentLocalCache) et les pages Articles / Témoignages la lisent sans réseau (lireDocs) ;
//  - images : sur demande, après annonce de leur nombre ; chacune est téléchargée (CORS) et rangée dans le cache
//    « alfamous-images », que le service worker sert sans réseau. Une image dont le site refuse la copie est comptée
//    à part (elle ne s'affichera qu'en ligne) ;
//  - mise à jour : au démarrage (au plus toutes les 12 h) et au retour du réseau (au plus toutes les heures), textes et
//    nouvelles images.
import { firebase, avecDelai } from './firebase.js';
import { imagesDesArticles } from './articles-outils.js';

export const CACHE_IMAGES = 'alfamous-images';
const CLE = 'alfamous-communaute-garde';
const HEURE = 3600e3;

export function etatGarde() {
  try { return JSON.parse(localStorage.getItem(CLE) || 'null'); } catch { return null; }
}
function noter(etat) { try { localStorage.setItem(CLE, JSON.stringify(etat)); } catch { /* stockage indisponible */ } }

// Textes : renvoie { articles, temoignages, images: [url…] } et note l'état.
export async function garderTextes() {
  const { db, F } = await firebase();
  const [art, tem] = await Promise.all([
    avecDelai(F.getDocsFromServer(F.query(F.collection(db, 'articles'), F.where('statut', '==', 'publie'))), 60000),
    avecDelai(F.getDocsFromServer(F.query(F.collection(db, 'temoignages'), F.orderBy('creeLe', 'desc'))), 60000),
  ]);
  const images = imagesDesArticles(art.docs.map((d) => d.data()));
  const avant = etatGarde() || {};
  noter({ ...avant, le: Date.now(), articles: art.size, temoignages: tem.size, images: images.length, urls: images });
  return { articles: art.size, temoignages: tem.size, images };
}

// Images : progres(fait, total) ; renvoie { gardees, refusees, octets } (octets des images nouvellement gardées).
export async function garderImages(urls, progres = () => {}) {
  if (!('caches' in window)) throw new Error('Ce navigateur ne peut pas garder les images.');
  const cache = await caches.open(CACHE_IMAGES);
  let fait = 0; let gardees = 0; let refusees = 0; let octets = 0;
  const file = [...urls];
  const ouvrier = async () => {
    while (file.length) {
      const url = file.shift();
      try {
        if (await cache.match(url)) gardees++;
        else {
          const r = await fetch(url, { mode: 'cors' });
          if (!r.ok) throw new Error(String(r.status));
          const b = await r.clone().blob();
          await cache.put(url, r);
          gardees++; octets += b.size;
        }
      } catch { refusees++; /* site qui refuse la copie, ou image disparue : en ligne seulement */ }
      progres(++fait, urls.length);
    }
  };
  await Promise.all(Array.from({ length: 4 }, ouvrier));
  const e = etatGarde() || {};
  noter({ ...e, imagesGardees: gardees, imagesRefusees: refusees, octets: (e.octets || 0) + octets, avecImages: true });
  return { gardees, refusees, octets };
}

// Mise à jour discrète (au démarrage et au retour du réseau), seulement si l'utilisateur a choisi de garder.
let enCours = null;
async function mettreAJour(seuil) {
  const e = etatGarde();
  if (!e || enCours || navigator.onLine === false) return;
  if (Date.now() - (e.le || 0) < seuil) return;
  enCours = (async () => {
    const { images } = await garderTextes();
    if (e.avecImages) await garderImages(images);
  })().catch(() => { /* réseau perdu en route : la prochaine fois */ }).finally(() => { enCours = null; });
}
export function initGardeCommunaute() {
  window.addEventListener('online', () => mettreAJour(HEURE));
  setTimeout(() => mettreAJour(12 * HEURE), 15000); // après le premier affichage
}
