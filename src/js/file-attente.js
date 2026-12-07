// File d'attente hors connexion des Notes et des commentaires (robustesse, 7 déc. 2026).
//
// envoyer(lot, quoi) : en ligne, comme avant (refus immédiat = erreur affichée par la page). Sans réseau, ou réseau
// trop lent (8 s), le lot reste confié à Firestore qui l'enverra au retour de la connexion : la page dit « en attente »,
// le compteur ⏳ de l'en-tête le montre, et un avis dit ensuite « Envoyé » ou « Non envoyé » (motif). En cas de refus,
// le texte reste sur l'appareil (fenêtre ⏳ : Copier, Ouvrir, Retirer). Après un rechargement, les envois de la visite
// précédente sont vérifiés auprès du serveur dès que le réseau revient.
import { firebase, avecDelai } from './firebase.js';
import { session, surChangement, ouvrirFenetre, fermerFenetre } from './compte.js';
import { memoriserLimite } from './limite.js';
import { echapper } from './commentaires-format.js';
import { avis } from './avis.js';
import { creerRegistre, messageRefus, NON_CONFIRME, libelleCompteur } from './file-attente-outils.js';

const registre = creerRegistre(typeof localStorage === 'undefined' ? null : localStorage);
const suivis = new Set(); // envois dont la promesse est suivie pendant cette visite

// quoi : { genre: 'note' | 'commentaire', libelle, lien (adresse #/…), chemin (document à vérifier), texte }
export async function envoyer(lot, quoi, ms = 8000) {
  const envoi = lot.commit();
  if (navigator.onLine !== false) {
    try { await avecDelai(envoi, ms); return { enAttente: false }; } catch (e) {
      if (e?.code !== 'unavailable') throw e; // refus du serveur : la page l'affiche comme avant
    }
  }
  const e = registre.ajouter(quoi);
  suivre(e, envoi);
  majCompteur();
  return { enAttente: true };
}

export const MESSAGE_EN_ATTENTE = 'Enregistré sur cet appareil : envoi automatique au retour du réseau (⏳ en haut).';

function suivre(e, envoi) {
  suivis.add(e.id);
  envoi.then(() => {
    registre.retirer(e.id);
    avis(`Envoyé : ${e.libelle}.`);
  }).catch((err) => {
    registre.marquer(e.id, 'refuse', messageRefus(err));
    avis(`Non envoyé : ${e.libelle} — ${messageRefus(err)} Votre texte est gardé (⏳ en haut).`, { duree: 20000 });
  }).finally(() => { suivis.delete(e.id); majCompteur(); document.dispatchEvent(new CustomEvent('file-attente')); });
}

// Envois d'une visite précédente (promesse perdue au rechargement) : Firestore les a gardés et les envoie ;
// on attend la fin des envois puis on vérifie chaque document sur le serveur.
let verification = null;
async function verifierOrphelins() {
  const orphelins = registre.lire().filter((e) => e.etat === 'attente' && !suivis.has(e.id));
  if (!orphelins.length || navigator.onLine === false || verification) return;
  verification = (async () => {
    const { db, F } = await firebase();
    await avecDelai(F.waitForPendingWrites(db), 60000); // délai dépassé : on réessaiera au prochain retour du réseau
    for (const e of orphelins) {
      const d = await avecDelai(F.getDocFromServer(F.doc(db, e.chemin))).catch(() => null);
      if (!d) continue; // réseau de nouveau absent : plus tard
      if (d.exists() && (e.texte == null || d.data().texte === e.texte)) { registre.retirer(e.id); avis(`Envoyé : ${e.libelle}.`); }
      else registre.marquer(e.id, 'refuse', NON_CONFIRME);
    }
  })().catch(() => { /* réseau perdu en route : nouvelle vérification au prochain retour */ }).finally(() => { verification = null; majCompteur(); });
}

// ---------- Compteur ⏳ de l'en-tête et fenêtre de la file ----------
let bouton = null;
function majCompteur() {
  if (typeof document === 'undefined') return;
  const n = registre.compter();
  if (!bouton) {
    bouton = document.createElement('button');
    bouton.type = 'button';
    bouton.id = 'file-attente';
    bouton.className = 'file-attente';
    bouton.addEventListener('click', ouvrirFile);
    document.querySelector('.entete-actions #compte')?.before(bouton);
  }
  const libelle = libelleCompteur(n);
  bouton.hidden = !libelle;
  bouton.classList.toggle('refus', n.refuses > 0);
  bouton.textContent = `${n.refuses ? '⚠' : '⏳'} ${n.attente + n.refuses}`;
  bouton.title = libelle ? `${libelle} — voir la liste` : '';
  bouton.setAttribute('aria-label', libelle || 'File d’attente vide');
}

function ouvrirFile() {
  const l = registre.lire();
  ouvrirFenetre(`<h2>Envois en attente</h2>
    <p class="aide">Écrits sans réseau (Notes et commentaires) : envoyés automatiquement au retour de la connexion. Un envoi refusé garde son texte ici.</p>
    ${l.map((e) => `<div class="fa-entree${e.etat === 'refuse' ? ' refuse' : ''}" data-fa="${e.id}">
      <div class="fa-tete"><b>${echapper(e.libelle)}</b> <small>${new Date(e.le).toLocaleString('fr-CA', { dateStyle: 'medium', timeStyle: 'short' })}</small></div>
      <div class="fa-etat">${e.etat === 'refuse' ? `⚠ Non envoyé : ${echapper(e.erreur || '')}` : '⏳ En attente d’envoi'}</div>
      ${e.texte ? `<blockquote class="fa-texte" dir="auto">${echapper(e.texte)}</blockquote>` : ''}
      <div class="fa-actions">${e.texte ? '<button type="button" class="btn" data-fa-act="copier">Copier le texte</button>' : ''}
        ${e.lien ? `<a class="btn" href="${echapper(e.lien)}" data-fermer>Ouvrir</a>` : ''}
        ${e.etat === 'refuse' ? '<button type="button" class="btn" data-fa-act="retirer">Retirer de la liste</button>' : ''}</div>
    </div>`).join('') || '<p>Aucun envoi en attente.</p>'}
    <div class="fenetre-bas"><button type="button" class="btn" data-fermer>Fermer</button></div>`);
}

export function initFileAttente() {
  majCompteur();
  document.addEventListener('click', async (ev) => {
    const b = ev.target.closest('[data-fa-act]');
    if (!b) return;
    const id = b.closest('[data-fa]').dataset.fa;
    const e = registre.lire().find((x) => x.id === id);
    if (!e) return;
    if (b.dataset.faAct === 'copier') {
      try { await navigator.clipboard.writeText(e.texte); b.textContent = 'Copié ✓'; } catch { b.textContent = 'Copie impossible : sélectionnez le texte'; }
    } else if (b.dataset.faAct === 'retirer') {
      registre.retirer(id); majCompteur();
      if (registre.lire().length) ouvrirFile(); else fermerFenetre();
    }
  });
  const limite = () => { if (session.utilisateur) firebase().then(({ db, F }) => memoriserLimite(db, F, session)).catch(() => {}); };
  surChangement(limite);
  addEventListener('online', () => { setTimeout(verifierOrphelins, 2000); limite(); });
  setTimeout(verifierOrphelins, 5000);
}
