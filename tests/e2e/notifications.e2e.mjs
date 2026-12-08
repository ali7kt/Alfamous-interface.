// Essai de bout en bout : notifications (docs/maquettes/notifications.html, 8 déc. 2026), avec les vraies Cloud
// Functions dans l'émulateur. Mention dans un commentaire → cloche « 1 » ; deux réponses au fil du membre → une seule
// notification « 2 nouvelles réponses » ; page Notifications (Non lues / Toutes), un toucher ouvre l'endroit et marque
// comme lu ; commentaire masqué → notification retirée ; réglage « mention » décoché → plus rien ; jamais à soi-même.
import { initializeApp, getApps } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore, Timestamp } from 'firebase-admin/firestore';

export const titre = 'Notifications : mention, réponses regroupées, page, lu, masquage, réglages';

export default async function (n) {
  const { evaluer, attendre, capture, verifier, aller, clic, connecter, pause } = n;
  process.env.FIREBASE_AUTH_EMULATOR_HOST ||= '127.0.0.1:9099';
  process.env.FIRESTORE_EMULATOR_HOST ||= '127.0.0.1:8085';
  const app = getApps()[0] || initializeApp({ projectId: 'demo-alfamous1' });
  const db = getFirestore(app);
  const uid = async (email) => (await getAuth(app).getUserByEmail(email)).uid;
  const membre = await uid('membre@essai.local');
  const admin = await uid('admin@essai.local');
  const recues = db.collection(`notifications/${membre}/recues`);
  // Départ propre : les données d'essai, écrites fonctions actives, en créent encore un moment ; on vide jusqu'au calme.
  for (let i = 0, calme = 0; i < 30 && calme < 3; i++) {
    const s0 = await recues.get();
    for (const d of s0.docs) await d.ref.delete();
    calme = s0.empty ? calme + 1 : 0;
    await pause(2000);
  }
  const k = Date.now().toString(36); // identifiants propres à ce passage (un 2e essai ne réécrit pas les mêmes documents)
  await db.doc(`reglagesNotifs/${membre}`).delete();
  const maintenant = () => Timestamp.now();
  const commentaire = (id, texte, auteur = admin, nom = 'Admin Essai') => db.doc(`commentaires/${id}`).set({
    type: 'verset', cle: '2:255', auteurUid: auteur, auteurNom: nom, texte, creeLe: maintenant(), modifieLe: null, nbVersions: 1, masque: null,
  });
  const attendreDoc = async (id, test = (d) => !!d, ms = 20000) => {
    const t0 = Date.now();
    for (;;) {
      const d = (await recues.doc(id).get()).data();
      if (test(d) || Date.now() - t0 > ms) return d;
      await pause(300);
    }
  };
  const nonLuesServeur = async () => (await recues.where('lu', '==', false).get()).size;
  const nbCloche = () => evaluer("const p = document.querySelector('#compte .cloche .onglet-nb'); return p && !p.hidden ? p.textContent : '';");

  await aller('#/');
  await connecter('membre@essai.local');
  await attendre("document.querySelector('#compte .cloche')", 15000);
  verifier('membre connecté : cloche à gauche du 👤, sans nombre', await evaluer("const z = document.querySelector('#compte'); return z.firstElementChild.classList.contains('cloche') && z.querySelector('.cloche + .compte-moi') !== null;") && (await nbCloche()) === '');

  // 1. Mention dans un commentaire
  const c1 = `notif-c1-${k}`;
  await commentaire(c1, 'Merci @Membre Essai pour ce rapprochement entre kursī et savoir.');
  const tm = Date.now();
  // Premier passage : l'émulateur des fonctions finit parfois la file des données d'essai ; jusqu'à 60 s.
  const m1 = await attendreDoc(`mention~commentaires~${c1}`, (d) => !!d, 60000);
  verifier('mention : notification écrite par le serveur', m1?.type === 'mention' && m1.deNom === 'Admin Essai' && /rapprochement/.test(m1.extrait), `${m1?.phrase} (${Math.round((Date.now() - tm) / 1000)} s)`);
  await attendre("document.querySelector('#compte .cloche .onglet-nb:not([hidden])')", 15000);
  await pause(800);
  verifier('cloche : nombre des non lues', (await nbCloche()) === String(await nonLuesServeur()), `${await nbCloche()} / ${await nonLuesServeur()}`);
  await capture('n1-cloche');

  // 2. Deux réponses au fil du membre → une seule notification regroupée
  const fil = `fil-${k}`;
  await db.doc(`notes/${fil}`).set({ auteurUid: membre, auteurNom: 'Membre Essai', titre: 'Fil des notifications', texte: "Fil d'essai.", lien: null, publie: true,
    creeLe: maintenant(), modifieLe: maintenant(), publieLe: maintenant(), activiteLe: maintenant(), nbReponses: 0, nbReponsesAutrui: 0, nbVersions: 1, masque: null });
  const reponse = (r, texte) => db.doc(`notes/${fil}/reponses/${r}`).set({ auteurUid: admin, auteurNom: 'Admin Essai', texte, creeLe: maintenant(), modifieLe: null, nbVersions: 1, masque: null });
  await reponse(90, 'Première réponse de la série.');
  await attendreDoc(`reponse~notes~${fil}`);
  await reponse(91, 'Deuxième réponse de la série.');
  const rep = await attendreDoc(`reponse~notes~${fil}`, (d) => d?.nb === 2);
  verifier('réponses : regroupées (« 2 nouvelles réponses à votre fil »)', rep?.nb === 2 && /^2 nouvelles réponses à votre fil/.test(rep.phrase) && rep.deNom === '', rep?.phrase);
  await pause(1000);
  const attendu = String(await nonLuesServeur());
  await attendre(`document.querySelector('#compte .cloche .onglet-nb:not([hidden])')?.textContent === ${JSON.stringify(attendu)}`, 15000);
  verifier('cloche : suit les non lues (réponses regroupées comptent pour une)', Number(attendu) >= 2, attendu);

  // 3. Page Notifications
  await clic('#compte .cloche');
  await attendre(`location.hash === '#/notifications' && document.querySelectorAll('.notif-liste .notif').length === ${attendu}`, 15000);
  const textes = await evaluer("return [...document.querySelectorAll('.notif .quoi')].map((q) => q.textContent.trim()).join(' | ');");
  verifier('page : réponses regroupées et mention, non lues', /2 nouvelles réponses à votre fil/.test(textes) && /Admin Essai vous a mentionné dans un commentaire sur 2:255/.test(textes)
    && (await evaluer("return document.querySelectorAll('.notif.non-lue').length;")) === Number(attendu), textes);
  verifier('page : extrait de la mention, bandeau 👤 avec Notifications actif', /rapprochement entre kursī/.test(await evaluer("return document.querySelector('.notif-liste').textContent;"))
    && await evaluer("return document.querySelector('#sous-menu a.actif')?.textContent === 'Notifications';"));
  await capture('n2-page');
  await clic('.notif[href="#/tafsir/2:255"]');
  await attendre("location.hash === '#/tafsir/2:255'", 10000);
  await attendre(`document.querySelector('#compte .cloche .onglet-nb:not([hidden])')?.textContent === '${Number(attendu) - 1}'`, 15000);
  verifier('toucher : ouvre la fiche du verset et marque comme lu (cloche moins 1)', (await attendreDoc(`mention~commentaires~${c1}`, (d) => d?.lu === true))?.lu === true);
  await aller('#/notifications');
  await attendre(`document.querySelectorAll('.notif-liste .notif').length === ${Number(attendu) - 1}`, 10000);
  verifier('filtre « Non lues » : la mention lue n\'y est plus', true);
  await clic('[data-notif-filtre="toutes"]');
  verifier('filtre « Toutes » : la mention lue y reste', (await evaluer("return document.querySelectorAll('.notif-liste .notif').length;")) === Number(attendu));
  await clic('[data-notif-tout-lu]');
  await attendre("document.querySelector('#compte .cloche .onglet-nb')?.hidden === true", 10000);
  verifier('« Tout marquer comme lu » : cloche sans nombre', (await nbCloche()) === '');

  // 4. Masquage : la notification disparaît
  await db.doc(`commentaires/${c1}`).update({ masque: { par: admin, parNom: 'Admin Essai', le: maintenant() }, texte: '' });
  const encore = await attendreDoc(`mention~commentaires~${c1}`, (d) => !d);
  verifier('commentaire masqué : notification retirée', !encore);

  // 5. Jamais à soi-même ; réglage « mention » décoché
  await commentaire(`notif-c3-${k}`, 'Note pour moi-même @Membre Essai', membre, 'Membre Essai');
  await pause(4000);
  verifier('mention de soi-même : aucune notification', !(await recues.doc(`mention~commentaires~notif-c3-${k}`).get()).exists);
  await aller('#/moi');
  await attendre("document.querySelector('#contenu [data-compte=\"notifications\"]')", 10000);
  await clic('#contenu [data-compte="notifications"]');
  await attendre("document.querySelector('#fenetre .notif-reglages [data-reglage=\"mention\"]')", 15000);
  verifier('réglages : défauts (interprétation décochée) ; appareil : bouton ou explication', await evaluer("const z = document.querySelector('.notif-reglages'); return z.querySelector('[data-reglage=\"mention\"]').checked && !z.querySelector('[data-reglage=\"interpretation\"]').checked && !!z.querySelector('[data-push=\"activer\"], .reg-etat');"));
  await capture('n3-reglages');
  await clic('#fenetre [data-reglage="mention"]');
  const t2 = Date.now();
  let r = null;
  while (Date.now() - t2 < 10000) { r = (await db.doc(`reglagesNotifs/${membre}`).get()).data(); if (r?.mention === false) break; await pause(200); }
  verifier('réglage « mention » décoché : enregistré', r?.mention === false, JSON.stringify(r));
  await commentaire(`notif-c4-${k}`, 'Encore @Membre Essai.');
  await pause(5000);
  verifier('mention décochée : aucune notification', !(await recues.doc(`mention~commentaires~notif-c4-${k}`).get()).exists);
  await db.doc(`reglagesNotifs/${membre}`).delete();
}
