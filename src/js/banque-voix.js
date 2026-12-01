// Banque de voix (chantier 4, docs/SONS.md) : enregistrer sa voix sur un son, écouter les voix des membres.
// Fiche Firestore audios/{langue}_{n} + fichier Storage sons/{langue}_{n}.{ext} (règles : firestore.rules, storage.rules).
// Le numéro n vient de compteursAudio/{langue}, augmenté dans la même transaction que la fiche ; le fichier est
// envoyé ensuite (la règle Storage vérifie la fiche) ; s'il échoue, la fiche est retirée.
import { firebase, stockage, avecDelai } from './firebase.js';
import { session, ouvrirFenetre, fermerFenetre } from './compte.js';
import { echapper, messageErreur } from './commentaires-format.js';
import { ajouterLimite } from './limite.js';
import {
  DUREE_MAX, EXTENSIONS, formatEnregistrement, typeDeBase, identifiant, nomFichier, langueProposee, languesAudio,
  verifierEnregistrement, indexerVoix, cleVoix, SYLLABE_MAX, MOT_MAX,
} from './banque-voix-outils.js';

// ---------- Lecture des voix ----------
const caches = new Map(); // « son:b » ou « langue:ar » → Promise<[fiches]>

export function chargerVoix(filtre) {
  const [champ, valeur] = Object.entries(filtre)[0];
  const k = `${champ}:${valeur}`;
  if (!caches.has(k)) {
    caches.set(k, (async () => {
      const { db, F } = await firebase();
      const snap = await avecDelai(F.getDocsFromServer(F.query(F.collection(db, 'audios'), F.where(champ, '==', valeur))));
      return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    })().catch((e) => { caches.delete(k); throw e; }));
  }
  return caches.get(k);
}
const oublier = () => caches.clear();

// Voix des membres d'une langue, rangées par syllabe (clavier parlant).
export async function voixParSyllabe(langue) {
  return indexerVoix(await chargerVoix({ langue }));
}
export { cleVoix };

// Joue un enregistrement ; la promesse se résout à la fin (ou en cas d'erreur, ou après 15 s).
let enCours = null;
export async function jouer(a) {
  enCours?.pause();
  const { st, S } = await stockage();
  const url = await S.getDownloadURL(S.ref(st, `sons/${a.fichier}`));
  return new Promise((fini) => {
    const audio = new Audio(url);
    enCours = audio;
    const minuterie = setTimeout(fini, 15000);
    const terminer = () => { clearTimeout(minuterie); if (enCours === audio) enCours = null; fini(); };
    audio.onended = terminer;
    audio.onerror = terminer;
    audio.play().catch(terminer);
  });
}
export function arreterVoix() { enCours?.pause(); enCours = null; }

// ---------- Enregistrer ----------
let micro = null; // { flux, enregistreur, morceaux, debut, minuterie }

function couperMicro() {
  if (!micro) return;
  clearTimeout(micro.minuterie); clearInterval(micro.chrono);
  if (micro.enregistreur?.state === 'recording') micro.enregistreur.stop();
  micro.flux?.getTracks().forEach((t) => t.stop());
  micro = null;
}

// Fenêtre d'enregistrement. { son, syllabe, langue, apres } : syllabe et langue proposées ; apres() à la fin.
export function fenetreEnregistrer({ son = null, syllabe = '', langue = null, apres = null } = {}) {
  if (!session.utilisateur || session.niveau < 1) return;
  const lg = langue || langueProposee(syllabe);
  const pris = typeof MediaRecorder !== 'undefined' && navigator.mediaDevices?.getUserMedia;
  const format = pris ? formatEnregistrement((m) => MediaRecorder.isTypeSupported(m)) : null;
  ouvrirFenetre(`<h2>Enregistrer ma voix</h2>
    <form data-voix-form class="form-voix">
      <p class="aide">Dites la syllabe (ou la lettre), puis un mot où on l'entend : « k comme dans clavier ». ${DUREE_MAX} secondes au plus.
        Votre enregistrement sera public, signé « ${echapper(session.nom)} ».</p>
      <div class="voix-champs">
        <label>Langue <select name="langue">${languesAudio().map((l) => `<option value="${l.code}"${l.code === lg ? ' selected' : ''}>${echapper(l.nom)} (${l.code})</option>`).join('')}</select></label>
        <label>Syllabe ou lettre <input name="syllabe" required maxlength="${SYLLABE_MAX}" dir="auto" value="${echapper(syllabe)}"></label>
        <label>Dans le mot (facultatif) <input name="mot" maxlength="${MOT_MAX}" dir="auto" placeholder="clavier, بَاب…"></label>
      </div>
      <div class="voix-enreg">
        ${format ? `<button type="button" class="btn principal" data-voix="enregistrer">● Enregistrer</button>
          <span class="voix-temps" aria-live="polite"></span>
          <audio controls hidden></audio>` : '<p class="form-msg">Ce navigateur ne sait pas enregistrer le son (essayez Chrome, Edge, Firefox ou Safari récent).</p>'}
      </div>
      <p class="form-msg" role="alert"></p>
      <div class="fenetre-bas"><button type="button" class="btn" data-fermer>Annuler</button>
        <button class="btn principal" data-voix="envoyer" disabled>Envoyer</button></div>
    </form>`);
  const f = document.querySelector('#fenetre');
  const form = f.querySelector('[data-voix-form]');
  const msg = form.querySelector('.form-msg[role="alert"]');
  const temps = form.querySelector('.voix-temps');
  const lecteur = form.querySelector('audio');
  const bouton = form.querySelector('[data-voix="enregistrer"]');
  const envoyer = form.querySelector('[data-voix="envoyer"]');
  let prise = null; // { blob, duree, type }
  f.addEventListener('close', couperMicro, { once: true });

  const arreter = () => { if (micro?.enregistreur?.state === 'recording') micro.enregistreur.stop(); };
  bouton?.addEventListener('click', async () => {
    if (micro) { arreter(); return; }
    msg.textContent = '';
    let flux;
    try { flux = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch {
      msg.textContent = 'Micro refusé ou absent : autorisez le micro pour ce site, puis réessayez.'; return;
    }
    const enregistreur = new MediaRecorder(flux, { mimeType: format.mime });
    micro = { flux, enregistreur, morceaux: [], debut: Date.now() };
    enregistreur.ondataavailable = (e) => { if (e.data.size) micro?.morceaux.push(e.data); };
    enregistreur.onstop = () => {
      const m = micro;
      if (!m) return;
      const duree = Math.round((Date.now() - m.debut) / 100) / 10;
      const blob = new Blob(m.morceaux, { type: format.type });
      m.flux.getTracks().forEach((t) => t.stop());
      clearInterval(m.chrono); clearTimeout(m.minuterie);
      micro = null;
      prise = { blob, duree, type: format.type };
      lecteur.src = URL.createObjectURL(blob);
      lecteur.hidden = false;
      bouton.textContent = '● Recommencer';
      temps.textContent = `${String(duree).replace('.', ',')} s`;
      envoyer.disabled = false;
    };
    enregistreur.start();
    micro.minuterie = setTimeout(arreter, DUREE_MAX * 1000);
    micro.chrono = setInterval(() => { if (micro) temps.textContent = `${Math.floor((Date.now() - micro.debut) / 1000)} s / ${DUREE_MAX} s`; }, 250);
    bouton.textContent = '■ Arrêter';
    envoyer.disabled = true;
    lecteur.hidden = true;
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!prise) return;
    const donnees = {
      langue: form.langue.value, syllabe: form.syllabe.value.trim().normalize('NFC'), mot: form.mot.value.trim().normalize('NFC'),
      duree: prise.duree, type: prise.type, taille: prise.blob.size,
    };
    const erreur = verifierEnregistrement(donnees);
    if (erreur) { msg.textContent = erreur; return; }
    envoyer.disabled = true; envoyer.textContent = 'Envoi…'; msg.textContent = '';
    try {
      const id = await publierVoix({ ...donnees, son }, prise.blob);
      fermerFenetre();
      apres?.(id);
    } catch (err) {
      msg.textContent = messageErreur(err);
      envoyer.disabled = false; envoyer.textContent = 'Envoyer';
    }
  });
}

// Fiche (avec son numéro) puis fichier. Renvoie l'identifiant (fr_12).
export async function publierVoix({ langue, syllabe, mot, duree, type, son }, blob) {
  const { db, F } = await firebase();
  const base = typeDeBase(type);
  const compteur = F.doc(db, `compteursAudio/${langue}`);
  const id = await avecDelai(F.runTransaction(db, async (tx) => {
    const c = await tx.get(compteur);
    const n = (c.exists() ? c.data().n : 0) + 1;
    tx.set(compteur, { n });
    tx.set(F.doc(db, `audios/${identifiant(langue, n)}`), {
      langue, n, son: son ?? null, syllabe, mot, fichier: nomFichier(langue, n, base), type: base,
      duree: Math.min(duree, 15), auteurUid: session.utilisateur.uid, auteurNom: session.nom, creeLe: F.serverTimestamp(),
    });
    await ajouterLimite(tx, db, F, session);
    return identifiant(langue, n);
  }), 15000);
  try {
    const { st, S } = await stockage();
    await avecDelai(S.uploadBytes(S.ref(st, `sons/${id}.${EXTENSIONS[base]}`), blob, { contentType: base }), 30000);
  } catch (e) {
    await F.deleteDoc(F.doc(db, `audios/${id}`)).catch(() => {});
    throw e;
  } finally {
    oublier();
  }
  return id;
}

// Supprimer : le fichier d'abord (la règle Storage lit la fiche), puis la fiche.
export async function supprimerVoix(a) {
  const { db, F } = await firebase();
  const { st, S } = await stockage();
  await S.deleteObject(S.ref(st, `sons/${a.fichier}`)).catch((e) => { if (e?.code !== 'storage/object-not-found') throw e; });
  await avecDelai(F.deleteDoc(F.doc(db, `audios/${a.id}`)));
  oublier();
}

// ---------- Bloc « Voix des membres » d'une fiche de son ----------
export const peutSupprimer = (a) => !!session.utilisateur && (session.niveau >= 2 || (session.niveau >= 1 && a.auteurUid === session.utilisateur.uid));

export function ligneVoix(a) {
  return `<li class="voix-ligne" data-voix-id="${echapper(a.id)}">
    <button type="button" class="voix-jouer" data-voix="jouer" aria-label="Écouter ${echapper(a.id)}">▶</button>
    <span class="voix-quoi"><b dir="auto">${echapper(a.syllabe)}</b>${a.mot ? ` <span class="discret">comme dans</span> <span dir="auto">${echapper(a.mot)}</span>` : ''}</span>
    <span class="voix-qui discret">${echapper(a.auteurNom)} · ${echapper(a.id)}</span>
    ${peutSupprimer(a) ? '<button type="button" class="lien-bouton danger" data-voix="supprimer">Supprimer</button>' : ''}</li>`;
}
