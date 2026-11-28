// Contact et infolettre : fonctions pures (testées par npm test, tests/contact.test.mjs).
// Maquette validée le 28 nov. 2026 : docs/maquettes/contact.html. Loi anti-pourriel (LCAP) : consentement exprès
// (case jamais précochée, double confirmation), identité et adresse postale de l'expéditeur, désabonnement en un clic.
import { createHash, randomBytes } from 'node:crypto';

export class ErreurContact extends Error {
  constructor(code, message) { super(message); this.code = code; }
}

export const LIMITES_CONTACT = { nom: 80, courriel: 254, sujet: 150, message: 5000, reponse: 10000, parHeure: 3 };
// Texte de la case, gardé avec le consentement (preuve de ce qui a été accepté).
export const TEXTE_CASE = 'Je veux recevoir l\'infolettre d\'Alfamous (nouveaux articles). Désabonnement en un clic dans chaque envoi.';

export const normaliserCourriel = (c) => String(c ?? '').trim().toLowerCase();
export const courrielValide = (c) => /^[^\s@<>()",;]+@[^\s@<>()",;]+\.[^\s@<>()",;.]{2,}$/.test(c) && c.length <= LIMITES_CONTACT.courriel;
// Identifiant d'un abonné : empreinte du courriel (le courriel n'apparaît pas dans le chemin du document).
export const cleAbonne = (c) => createHash('sha256').update(normaliserCourriel(c)).digest('hex').slice(0, 40);
export const empreinte = (x) => createHash('sha256').update(String(x)).digest('hex').slice(0, 32);
export const nouveauJeton = () => randomBytes(24).toString('hex');
// « yasmine@example.com » → « y•••••e@example.com » (pages publiques, journaux).
export function masquerCourriel(c) {
  const [l, d] = normaliserCourriel(c).split('@');
  if (!d) return '•••';
  return `${l.length <= 2 ? l[0] || '' : `${l[0]}${'•'.repeat(Math.min(l.length - 2, 6))}${l.at(-1)}`}@${d}`;
}

const texte = (v, max) => String(v ?? '').replace(/\r\n?/g, '\n').trim().slice(0, max + 1);

// Règle (décision de l'auteur, 28 nov. 2026) : pour écrire, un compte au courriel vérifié ; nom et courriel viennent
// du jeton (impossible d'écrire au nom d'une adresse qui n'est pas la sienne).
export function compteContact(auth) {
  if (!auth) throw new ErreurContact('unauthenticated', 'Connectez-vous pour écrire.');
  if (auth.token?.email_verified !== true || !auth.token?.email) throw new ErreurContact('permission-denied', 'Vérifiez d’abord le courriel de votre compte.');
  if (auth.token.niveau === 0) throw new ErreurContact('permission-denied', 'Compte bloqué.');
  return { nom: auth.token.name || auth.token.email.split('@')[0], courriel: auth.token.email };
}

// Message du formulaire. compte : { nom, courriel } du jeton (connecté, courriel vérifié) : ils priment sur la saisie.
export function validerMessage(data, compte = null) {
  const L = LIMITES_CONTACT;
  if (data?.site) throw new ErreurContact('invalid-argument', 'Message refusé.'); // champ piège rempli par un robot
  const nom = texte(compte?.nom || data?.nom, L.nom);
  const courriel = normaliserCourriel(compte?.courriel || data?.courriel);
  const sujet = texte(data?.sujet, L.sujet);
  const message = texte(data?.message, L.message);
  if (!nom) throw new ErreurContact('invalid-argument', 'Indiquez votre nom.');
  if (nom.length > L.nom) throw new ErreurContact('invalid-argument', `Nom : ${L.nom} caractères au plus.`);
  if (!courrielValide(courriel)) throw new ErreurContact('invalid-argument', 'Courriel invalide.');
  if (!sujet) throw new ErreurContact('invalid-argument', 'Indiquez un sujet.');
  if (sujet.length > L.sujet) throw new ErreurContact('invalid-argument', `Sujet : ${L.sujet} caractères au plus.`);
  if (message.length < 5) throw new ErreurContact('invalid-argument', 'Le message est vide.');
  if (message.length > L.message) throw new ErreurContact('invalid-argument', `Message : ${L.message} caractères au plus.`);
  return { nom, courriel, sujet, message, infolettre: data?.infolettre === true };
}

export function validerReponse(data) {
  const id = data?.id;
  const t = texte(data?.texte, LIMITES_CONTACT.reponse);
  if (typeof id !== 'string' || !/^[\w-]{1,64}$/.test(id)) throw new ErreurContact('invalid-argument', 'Message non précisé.');
  if (t.length < 2) throw new ErreurContact('invalid-argument', 'La réponse est vide.');
  if (t.length > LIMITES_CONTACT.reponse) throw new ErreurContact('invalid-argument', `Réponse : ${LIMITES_CONTACT.reponse} caractères au plus.`);
  return { id, texte: t, traite: data?.traite !== false };
}

// Fenêtre glissante d'une heure : { debut, n } → nouvel état, ou erreur si la limite est atteinte.
export function compterEnvoi(etat, maintenant, max = LIMITES_CONTACT.parHeure) {
  if (!etat || maintenant - etat.debut >= 3600e3) return { debut: maintenant, n: 1 };
  if (etat.n >= max) throw new ErreurContact('resource-exhausted', 'Trop de messages en peu de temps : réessayez dans une heure.');
  return { debut: etat.debut, n: etat.n + 1 };
}

// ---------- Gabarits de courriels (texte et HTML) ----------
export const echapperHtml = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const paragraphes = (t) => String(t || '').split(/\n\s*\n/).map((b) => `<p>${echapperHtml(b.trim()).replace(/\n/g, '<br>')}</p>`).join('');
const enveloppeHtml = (corps, pied = '') => `<!doctype html><html lang="fr"><body style="margin:0;background:#f7f4ee">
<div style="max-width:600px;margin:0 auto;background:#fff;color:#1f2328;padding:20px 24px;font:16px/1.5 Arial,sans-serif">${corps}
${pied ? `<div style="font-size:12px;color:#666;border-top:1px solid #eee;margin-top:18px;padding-top:10px">${pied}</div>` : ''}</div></body></html>`;

// Pied obligatoire de l'infolettre (LCAP) : identité, adresse postale, contact, désabonnement.
export function piedInfolettre({ adressePostale, contact, lienDesabonnement, abonneLe }) {
  const pourquoi = `Vous recevez ce courriel parce que vous vous êtes abonné(e) à l'infolettre d'Alfamous${abonneLe ? ` le ${abonneLe}` : ''}.`;
  return {
    texte: `--\n${pourquoi}\nAlfamous — Amha NathAli · ${adressePostale} · ${contact}\nSe désabonner en un clic : ${lienDesabonnement}`,
    html: `${echapperHtml(pourquoi)}<br>Alfamous — Amha NathAli · ${echapperHtml(adressePostale)} · ${echapperHtml(contact)}<br>
<a href="${echapperHtml(lienDesabonnement)}" style="color:#8a4b16">Se désabonner en un clic</a>`,
  };
}

// En-têtes de désabonnement en un clic (RFC 8058) : Gmail et les autres messageries affichent leur bouton.
export const entetesDesabonnement = (lien, contact) => ({
  'List-Unsubscribe': `<${lien}>, <mailto:${contact}?subject=desabonnement>`,
  'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
});

export function courrielConfirmation({ lienConfirmation }) {
  const t = 'Bonjour,\n\nPour confirmer votre abonnement à l\'infolettre d\'Alfamous (nouveaux articles), cliquez sur ce lien :\n'
    + `${lienConfirmation}\n\nSi vous n'avez rien demandé, ignorez ce courriel : vous ne recevrez rien.`;
  return {
    sujet: 'Confirmez votre abonnement à l\'infolettre d\'Alfamous',
    texte: t,
    html: enveloppeHtml(`<p>Bonjour,</p><p>Pour confirmer votre abonnement à l'infolettre d'Alfamous (nouveaux articles) :</p>
<p><a href="${echapperHtml(lienConfirmation)}" style="display:inline-block;background:#8a4b16;color:#fff;padding:10px 16px;border-radius:8px;text-decoration:none">Confirmer mon abonnement</a></p>
<p style="color:#666">Si vous n'avez rien demandé, ignorez ce courriel : vous ne recevrez rien.</p>`),
  };
}

export function courrielAvis({ nom, courriel, sujet, message, lien }) {
  return {
    sujet: `[Contact Alfamous] ${sujet}`,
    texte: `Nouveau message de ${nom} <${courriel}> :\n\n${message}\n\nRépondre depuis l'application : ${lien}`,
    html: enveloppeHtml(`<p>Nouveau message de <b>${echapperHtml(nom)}</b> &lt;${echapperHtml(courriel)}&gt; :</p>
<blockquote style="border-left:3px solid #e3ddd2;margin:0;padding-left:12px">${paragraphes(message)}</blockquote>
<p><a href="${echapperHtml(lien)}">Répondre depuis l'application</a></p>`),
  };
}

export function courrielReponse({ sujet, texte: t, parNom, message, nom }) {
  const cite = String(message || '').split('\n').map((l) => `> ${l}`).join('\n');
  return {
    sujet: /^re\s*:/i.test(sujet) ? sujet : `Re: ${sujet}`,
    texte: `${t}\n\n${parNom} — Alfamous\n\n${nom} a écrit :\n${cite}`,
    html: enveloppeHtml(`${paragraphes(t)}<p>${echapperHtml(parNom)} — Alfamous</p>
<blockquote style="border-left:3px solid #e3ddd2;margin:16px 0 0;padding-left:12px;color:#666"><p>${echapperHtml(nom)} a écrit :</p>${paragraphes(message)}</blockquote>`),
  };
}

// Infolettre : nouveaux articles { titre, resume, url }.
export function courrielInfolettre({ articles, pied }) {
  const n = articles.length;
  const intro = n > 1 ? `voici les ${n} articles publiés depuis la dernière infolettre :` : 'voici l\'article publié depuis la dernière infolettre :';
  return {
    sujet: n > 1 ? `Alfamous — ${n} nouveaux articles` : `Alfamous — ${articles[0]?.titre || 'nouvel article'}`,
    texte: `Bonjour,\n${intro}\n\n${articles.map((a) => `${a.titre}\n${a.url}${a.resume ? `\n${a.resume}` : ''}`).join('\n\n')}\n\n${pied.texte}`,
    html: enveloppeHtml(`<p><b>Alfamous — nouveaux articles</b></p><p>Bonjour,<br>${intro}</p>
${articles.map((a) => `<p><a href="${echapperHtml(a.url)}" style="color:#8a4b16;font-weight:bold">${echapperHtml(a.titre)}</a>${a.resume ? `<br><span style="color:#555">${echapperHtml(a.resume)}</span>` : ''}</p>`).join('')}`, pied.html),
  };
}

// Page HTML simple (confirmation, désabonnement), servie par la fonction « infolettre ».
export const pageSimple = (titre, corps) => `<!doctype html><html lang="fr"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1"><title>${echapperHtml(titre)} — Alfamous</title><meta name="robots" content="noindex">
<style>body{margin:0;background:#f7f4ee;color:#1f2328;font:17px/1.55 system-ui,sans-serif}main{max-width:520px;margin:40px auto;padding:20px 24px;background:#fff;border:1px solid #e3ddd2;border-radius:12px;text-align:center}a{color:#8a4b16}button{font:inherit;background:#8a4b16;color:#fff;border:0;border-radius:8px;padding:8px 16px;cursor:pointer}
@media (prefers-color-scheme: dark){body{background:#15171a;color:#e8e6e1}main{background:#1d2024;border-color:#30343a}a{color:#e8b27d}}</style></head>
<body><main><h1>${echapperHtml(titre)}</h1>${corps}<p><a href="https://atelier.alfamous.ca/">Alfamous — l'atelier du codex</a></p></main></body></html>`;
