// Profil public « Qui suis-je » (chantier 2 du plan d'ergonomie, décision du 30 nov. 2026, docs/DECISIONS.md).
// Route : #/profil/<uid>, ouverte par une mention « @Nom » ou par la signature d'un contenu.
// Visible par tous, visiteurs compris : nom, date d'inscription, présentation écrite par le membre, contributions
// publiques (commentaires, interprétations, fils du forum, articles). Jamais de courriel : courriel et mot de passe
// restent dans « Mon compte » (compte.js), pour le propriétaire seulement.
// Données : profils/{uid} (docs/MODELE-DONNEES.md) ; le nom et la date sont posés par le serveur (changerNom).
import { firebase, avecDelai } from './firebase.js';
import { compter, compteurHtml } from './clics.js';
import { session, ouvrirFenetre, fermerFenetre } from './compte.js';
import { echapper, enrichir, dateCourte, initiale, messageErreur } from './commentaires-format.js';
import {
  PRESENTATION_MAX, uidDuLien, cibleCommentaire, extraitCourt, moisAnnee, resumeContributions,
} from './profil-outils.js';

const lienRequete = (q) => `#/q/${encodeURIComponent(q)}`;
const DERNIERS = 8;
const erreurHtml = (e) => `<p class="message"><span class="erreur">${echapper(messageErreur(e))}</span></p>`;

export const estRouteProfil = (hash) => /^#\/profil\//.test(hash);

export async function routeProfil(contenu) {
  const uid = uidDuLien(location.hash);
  if (!uid) { contenu.innerHTML = `<p class="message">Adresse de profil invalide.</p>`; return; }
  contenu.innerHTML = '<p class="message">Chargement…</p>';
  let profil;
  try {
    const { db, F } = await firebase();
    const snap = await avecDelai(F.getDocFromServer(F.doc(db, `profils/${uid}`)));
    profil = snap.exists() ? snap.data() : null;
  } catch (e) { contenu.innerHTML = erreurHtml(e); return; }
  if (!profil) {
    document.title = 'Profil introuvable — Alfamous';
    contenu.innerHTML = `<p class="message">Ce profil n'existe pas (ou plus).</p>`;
    return;
  }
  dessiner(contenu, uid, profil);
  compter(`profil:${uid}`); // journal des clics : une visite par session (sa propre visite compte aussi)
  chargerContributions(contenu, uid);
}

function dessiner(contenu, uid, p, edition = false, msg = '') {
  document.title = `${p.nom} — Qui suis-je — Alfamous`;
  const moi = session.utilisateur?.uid === uid;
  const n = session.niveau;
  const presentation = String(p.presentation || '');
  const actions = [];
  if (moi && n >= 1 && !edition) actions.push(`<button type="button" class="btn principal" data-profil="modifier">${presentation ? 'Modifier ma présentation' : 'Écrire ma présentation'}</button>`);
  if (moi) actions.push('<button type="button" class="btn" data-compte="moncompte" title="Nom affiché, courriel, mot de passe">Mon compte</button>');
  if (!moi && n >= 2 && presentation) actions.push('<button type="button" class="btn" data-profil="effacer">Effacer la présentation</button>');

  let qui;
  if (edition) {
    qui = `<form class="ecrire" data-profil-form>
        <textarea name="texte" maxlength="${PRESENTATION_MAX}" rows="8" data-aide="presentation" placeholder="Qui êtes-vous ? Votre parcours, ce qui vous amène au Coran, vos sujets de recherche…">${echapper(presentation)}</textarea>
        <div class="ecrire-bas"><span>Visible par tous, visiteurs compris.</span>
          <span><span data-compteur>${presentation.length}</span> / ${PRESENTATION_MAX.toLocaleString('fr-CA')}
          <button type="button" class="btn" data-profil="annuler">Annuler</button>
          <button class="btn principal">Enregistrer</button></span></div>
        <p class="form-msg" role="alert">${msg}</p>
      </form>`;
  } else if (presentation) {
    qui = `<p class="com-texte profil-presentation" dir="auto">${enrichir(presentation, lienRequete)}</p>`;
  } else {
    qui = `<p class="com-texte placeholder">${moi ? 'Pas encore de présentation : « Écrire ma présentation » pour dire qui vous êtes.' : 'Pas encore de présentation.'}</p>`;
  }
  const efface = p.efface && (moi || n >= 2)
    ? `<p class="aide">Présentation effacée par un modérateur (${echapper(p.efface.parNom || '')}) le ${dateCourte(p.efface.le)}.</p>` : '';

  contenu.innerHTML = `<article class="art-page profil">
      <header class="profil-tete">
        <div class="avatar profil-avatar" aria-hidden="true">${echapper(initiale(p.nom))}</div>
        <div><h1 dir="auto">${echapper(p.nom)}${moi ? ' <span class="toi">vous</span>' : ''}</h1>
          <p class="discret">${p.inscritLe ? `Membre depuis ${moisAnnee(p.inscritLe)}` : 'Membre'} ${compteurHtml(`profil:${uid}`)}</p></div>
      </header>
      ${actions.length ? `<p class="actions-art">${actions.join(' ')}</p>` : ''}
      <section class="profil-section"><h2>Qui suis-je</h2>${efface}${qui}
        ${p.majLe && !edition && presentation ? `<p class="discret petit">Mise à jour le ${dateCourte(p.majLe)}</p>` : ''}</section>
      <section class="profil-section" data-profil-contrib><h2>Contributions</h2><p class="aide">Chargement…</p></section>
      ${moi ? '<p class="aide">Votre courriel et votre mot de passe n\'apparaissent jamais ici : ils restent dans « Mon compte », visible de vous seul.</p>' : ''}
    </article>`;

  contenu.querySelectorAll('[data-profil]').forEach((b) => b.addEventListener('click', () => {
    const a = b.dataset.profil;
    if (a === 'modifier') { dessiner(contenu, uid, p, true); contenu.querySelector('textarea')?.focus(); chargerContributions(contenu, uid); }
    if (a === 'annuler') { dessiner(contenu, uid, p); chargerContributions(contenu, uid); }
    if (a === 'effacer') confirmerEffacement(contenu, uid, p);
  }));
  const form = contenu.querySelector('[data-profil-form]');
  if (form) {
    const zone = form.querySelector('textarea');
    zone.addEventListener('input', () => { form.querySelector('[data-compteur]').textContent = zone.value.length; });
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const bouton = form.querySelector('.principal');
      const sortie = form.querySelector('.form-msg');
      const texte = zone.value.replace(/\s+$/, '');
      bouton.disabled = true; sortie.textContent = '';
      try {
        const { db, F } = await firebase();
        await F.updateDoc(F.doc(db, `profils/${uid}`), { presentation: texte, majLe: F.serverTimestamp(), efface: null });
        compter(`profil:${uid}`, { force: true }); // présentation enregistrée : +1 (journal des clics)
        const maj = (await F.getDocFromServer(F.doc(db, `profils/${uid}`))).data();
        dessiner(contenu, uid, maj); chargerContributions(contenu, uid);
      } catch (err) { sortie.textContent = messageErreur(err); bouton.disabled = false; }
    });
  }
}

function confirmerEffacement(contenu, uid, p) {
  ouvrirFenetre(`<h2>Effacer la présentation</h2>
    <p>La présentation de <b>${echapper(p.nom)}</b> sera effacée. Le membre verra qui l'a effacée et pourra en écrire une autre.</p>
    <p class="form-msg" role="alert"></p>
    <div class="fenetre-bas"><button type="button" class="btn" data-fermer>Annuler</button>
      <button type="button" class="btn danger-plein" data-profil-confirmer>Effacer</button></div>`);
  const f = document.querySelector('#fenetre');
  f.querySelector('[data-profil-confirmer]').addEventListener('click', async (e) => {
    e.target.disabled = true;
    try {
      const { db, F } = await firebase();
      await F.updateDoc(F.doc(db, `profils/${uid}`), {
        presentation: '', majLe: F.serverTimestamp(),
        efface: { par: session.utilisateur.uid, parNom: session.nom, le: F.serverTimestamp() },
      });
      fermerFenetre();
      const maj = (await F.getDocFromServer(F.doc(db, `profils/${uid}`))).data();
      dessiner(contenu, uid, maj); chargerContributions(contenu, uid);
    } catch (err) { f.querySelector('.form-msg').textContent = messageErreur(err); e.target.disabled = false; }
  });
}

// Contributions publiques : nombres (requêtes de comptage) et dernières contributions. Chaque partie échoue seule
// (index pas encore prêt, par exemple) sans empêcher l'affichage du reste.
async function chargerContributions(contenu, uid) {
  const zone = contenu.querySelector('[data-profil-contrib]');
  if (!zone) return;
  const { db, F } = await firebase();
  const col = (c) => F.collection(db, c);
  const compter = (q) => avecDelai(F.getCountFromServer(q)).then((s) => s.data().count).catch(() => null);
  const lire = (q) => avecDelai(F.getDocsFromServer(q)).then((s) => s.docs.map((d) => ({ id: d.id, ...d.data() }))).catch(() => null);
  const [commentaires, interpretations, fils, articles, derniers, derniersFils, derniersArticles] = await Promise.all([
    compter(F.query(col('commentaires'), F.where('auteurUid', '==', uid), F.where('type', 'in', ['verset', 'article']))),
    compter(F.query(col('commentaires'), F.where('auteurUid', '==', uid), F.where('type', '==', 'lexique'))),
    compter(F.query(col('notes'), F.where('auteurUid', '==', uid), F.where('publie', '==', true))),
    compter(F.query(col('articles'), F.where('auteurUid', '==', uid), F.where('statut', '==', 'publie'))),
    lire(F.query(col('commentaires'), F.where('auteurUid', '==', uid), F.orderBy('creeLe', 'desc'), F.limit(DERNIERS))),
    lire(F.query(col('notes'), F.where('auteurUid', '==', uid), F.where('publie', '==', true), F.orderBy('publieLe', 'desc'), F.limit(5))),
    lire(F.query(col('articles'), F.where('auteurUid', '==', uid), F.where('statut', '==', 'publie'), F.orderBy('publieLe', 'desc'), F.limit(5))),
  ]);
  if (!zone.isConnected) return; // page quittée entre-temps
  // Lecture en échec (null) : le dire, plutôt qu'afficher « aucune contribution » (robustesse, 7 déc. 2026).
  if ([commentaires, interpretations, fils, articles].includes(null)) {
    zone.innerHTML = '<p class="aide erreur">Contributions indisponibles pour l’instant : vérifiez la connexion, puis rechargez la page.</p>';
    return;
  }
  const resume = resumeContributions({ commentaires, interpretations, fils, articles });

  const blocs = [];
  const coms = (derniers || []).filter((c) => !c.masque);
  if (coms.length) {
    blocs.push(`<h3>Derniers commentaires et interprétations</h3><ul class="profil-liste">${coms.map((c) => {
      const cible = cibleCommentaire(c);
      if (!cible) return '';
      return `<li><span class="discret">${cible.genre} sur</span> <a href="${cible.href}"${cible.arabe ? ' dir="auto" lang="ar"' : ''}>${echapper(cible.libelle)}</a>
        <span class="discret">· ${dateCourte(c.creeLe)}</span><br><span class="profil-extrait" dir="auto">${echapper(extraitCourt(c.texte))}</span></li>`;
    }).join('')}</ul>`);
  }
  const filsVus = (derniersFils || []).filter((x) => !x.masque);
  if (filsVus.length) {
    blocs.push(`<h3>Fils du forum</h3><ul class="profil-liste">${filsVus.map((x) => `<li><a href="#/fil/${encodeURIComponent(x.id)}" dir="auto">${echapper(x.titre || 'Sans titre')}</a>
      <span class="discret">· ${dateCourte(x.publieLe)}${x.nbReponses ? ` · ${x.nbReponses} réponse${x.nbReponses > 1 ? 's' : ''}` : ''}</span></li>`).join('')}</ul>`);
  }
  if (derniersArticles?.length) {
    blocs.push(`<h3>Articles</h3><ul class="profil-liste">${derniersArticles.map((a) => `<li><a href="#/article/${encodeURIComponent(a.slug || a.id)}" dir="auto">${echapper(a.titre || 'Sans titre')}</a>
      <span class="discret">· ${dateCourte(a.publieLe)}</span></li>`).join('')}</ul>`);
  }
  const echec = [derniers, derniersFils, derniersArticles].some((x) => x === null);
  zone.innerHTML = `<h2>Contributions</h2>${resume ? `<p>${echapper(resume)}</p>` : ''}${blocs.join('')
    || '<p class="aide">Aucune contribution publique pour l\'instant.</p>'}${echec ? '<p class="aide">Une partie des contributions n\'a pas pu être chargée.</p>' : ''}`;
}
