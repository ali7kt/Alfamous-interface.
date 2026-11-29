// Contact et infolettre : fonctions pures des Cloud Functions (functions/contact-outils.js) : npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  compteContact, validerMessage, validerReponse, compterEnvoi, normaliserCourriel, courrielValide, cleAbonne, masquerCourriel,
  piedInfolettre, entetesDesabonnement, courrielInfolettre, courrielReponse, courrielConfirmation, pageSimple, LIMITES_CONTACT,
} from '../functions/contact-outils.js';

const MSG = { nom: 'Yasmine', courriel: ' Yasmine@Example.com ', sujet: 'Question', message: 'Bonjour, une question.' };

test('validerMessage : champs nettoyés, courriel en minuscules ; le compte connecté prime', () => {
  const m = validerMessage({ ...MSG, infolettre: true });
  assert.equal(m.courriel, 'yasmine@example.com');
  assert.equal(m.infolettre, true);
  assert.equal(validerMessage(MSG).infolettre, false, 'case non cochée par défaut');
  const c = validerMessage({ ...MSG, nom: 'Autre', courriel: 'faux@x.org' }, { nom: 'Nom Compte', courriel: 'compte@x.org' });
  assert.deepEqual([c.nom, c.courriel], ['Nom Compte', 'compte@x.org']);
});

test('validerMessage : refus (piège, courriel, vides, trop long)', () => {
  assert.throws(() => validerMessage({ ...MSG, site: 'http://spam' }), /refusé/);
  assert.throws(() => validerMessage({ ...MSG, courriel: 'pas-un-courriel' }), /Courriel/);
  assert.throws(() => validerMessage({ ...MSG, nom: ' ' }), /nom/);
  assert.throws(() => validerMessage({ ...MSG, sujet: '' }), /sujet/);
  assert.throws(() => validerMessage({ ...MSG, message: 'ok' }), /vide/);
  assert.throws(() => validerMessage({ ...MSG, message: 'x'.repeat(LIMITES_CONTACT.message + 1) }), /au plus/);
});

test('validerReponse', () => {
  assert.deepEqual(validerReponse({ id: 'abc', texte: ' Merci ' }), { id: 'abc', texte: 'Merci', traite: true });
  assert.equal(validerReponse({ id: 'abc', texte: 'Merci', traite: false }).traite, false);
  assert.throws(() => validerReponse({ id: '../x', texte: 'Merci' }), /précisé/);
  assert.throws(() => validerReponse({ id: 'abc', texte: '' }), /vide/);
});

test('compterEnvoi : 3 par heure, puis refus ; nouvelle fenêtre après une heure', () => {
  let e = compterEnvoi(null, 0);
  e = compterEnvoi(e, 1000);
  e = compterEnvoi(e, 2000);
  assert.equal(e.n, 3);
  assert.throws(() => compterEnvoi(e, 3000), /une heure/);
  assert.deepEqual(compterEnvoi(e, 3600e3), { debut: 3600e3, n: 1 });
});

test('courriels : normalisation, validité, clé stable, masquage', () => {
  assert.equal(normaliserCourriel(' A@B.CA '), 'a@b.ca');
  assert.ok(courrielValide('a.b+c@exemple.qc.ca'));
  for (const c of ['a@b', 'a b@c.ca', '@c.ca', 'a@c.c']) assert.ok(!courrielValide(c), c);
  assert.equal(cleAbonne('A@B.ca'), cleAbonne(' a@b.CA'));
  assert.equal(cleAbonne('a@b.ca').length, 40);
  assert.equal(masquerCourriel('yasmine@example.com'), 'y•••••e@example.com');
  assert.equal(masquerCourriel('ab@x.org'), 'a@x.org');
});

test('infolettre : pied LCAP (adresse, contact, désabonnement) et en-têtes un clic', () => {
  const lien = 'https://atelier.alfamous.ca/infolettre/desabonner?j=abc';
  const pied = piedInfolettre({ adressePostale: 'C.P. 1, Montréal', contact: 'contact@alfamous.ca', lienDesabonnement: lien, abonneLe: '28 novembre 2026' });
  for (const p of [pied.texte, pied.html]) {
    assert.match(p, /C\.P\. 1, Montréal/);
    assert.match(p, /contact@alfamous\.ca/);
    assert.ok(p.includes(lien.replace(/&/g, '&amp;')));
  }
  const e = entetesDesabonnement(lien, 'contact@alfamous.ca');
  assert.equal(e['List-Unsubscribe-Post'], 'List-Unsubscribe=One-Click');
  assert.match(e['List-Unsubscribe'], /^<https:.*>, <mailto:contact@alfamous\.ca/);
  const c = courrielInfolettre({ articles: [{ titre: 'Le <sabr>', resume: 'R', url: 'https://blog.alfamous.ca/articles/sabr/' }], pied });
  assert.equal(c.sujet, 'Alfamous — Le <sabr>');
  assert.match(c.html, /Le &lt;sabr&gt;/, 'titres échappés dans le HTML');
  assert.match(c.texte, /Se désabonner/);
  assert.match(courrielInfolettre({ articles: [{ titre: 'a', url: 'u' }, { titre: 'b', url: 'v' }], pied }).sujet, /2 nouveaux articles/);
});

test('réponse, confirmation et page simple', () => {
  const r = courrielReponse({ sujet: 'Question', texte: 'Merci', parNom: 'Modo', message: 'Ligne 1\nLigne 2', nom: 'Yasmine' });
  assert.equal(r.sujet, 'Re: Question');
  assert.match(r.texte, /> Ligne 2/);
  assert.equal(courrielReponse({ sujet: 'RE: x', texte: 't', parNom: 'M', message: '', nom: 'N' }).sujet, 'RE: x');
  assert.match(courrielConfirmation({ lienConfirmation: 'https://x/confirmer?j=1' }).html, /confirmer\?j=1/);
  assert.match(pageSimple('<Titre>', '<p>ok</p>'), /&lt;Titre&gt;/);
});

test('lien « Répondre dans Gmail » : destinataire, sujet « Re: », message cité', async () => {
  const { lienReponseGmail } = await import('../src/js/courriel-config.js');
  const l = lienReponseGmail({ courriel: 'y@example.com', sujet: 'Question', nom: 'Yasmine', message: 'Ligne 1\nLigne 2', le: '28 nov.' });
  const p = new URL(l.gmail).searchParams;
  assert.equal(new URL(l.gmail).origin, 'https://mail.google.com');
  assert.deepEqual([p.get('view'), p.get('to'), p.get('su')], ['cm', 'y@example.com', 'Re: Question']);
  assert.match(p.get('body'), /Yasmine a écrit le 28 nov\. :\n> Ligne 1\n> Ligne 2/);
  assert.match(l.mailto, /^mailto:y%40example\.com\?subject=Re%3A%20Question&body=/);
  assert.equal(new URL(lienReponseGmail({ courriel: 'a@b.ca', sujet: 'RE: x', nom: '', message: '' }).gmail).searchParams.get('su'), 'RE: x');
});

test('compteContact : compte au courriel vérifié obligatoire ; nom et courriel du jeton', () => {
  assert.throws(() => compteContact(null), /Connectez-vous/);
  assert.throws(() => compteContact({ token: { email: 'a@b.ca', email_verified: false } }), /Vérifiez/);
  assert.throws(() => compteContact({ token: { email: 'a@b.ca', email_verified: true, niveau: 0 } }), /bloqué/);
  assert.deepEqual(compteContact({ token: { email: 'a@b.ca', email_verified: true, name: 'Amel' } }), { nom: 'Amel', courriel: 'a@b.ca' });
  assert.equal(compteContact({ token: { email: 'amel@b.ca', email_verified: true } }).nom, 'amel');
});

test('lien Gmail : boîte choisie (authuser), sinon compte par défaut', async () => {
  const { lienReponseGmail } = await import('../src/js/courriel-config.js');
  const base = { courriel: 'y@example.com', sujet: 'Q', nom: 'Y', message: 'm' };
  assert.equal(new URL(lienReponseGmail({ ...base, boite: 'contact@alfamous.ca' }).gmail).searchParams.get('authuser'), 'contact@alfamous.ca');
  assert.equal(new URL(lienReponseGmail(base).gmail).searchParams.get('authuser'), null);
});

test('infolettre à la main : sujet, articles, pied LCAP (adresse, contact, désabonnement)', async () => {
  const { texteInfolettreManuelle } = await import('../src/js/courriel-config.js');
  const lien = 'https://atelier.alfamous.ca/infolettre/desabonner';
  const t = texteInfolettreManuelle({ articles: [{ titre: 'Le sabr', resume: 'R', url: 'https://blog.alfamous.ca/articles/le-sabr/' }], adressePostale: '1, rue A, Ville (Québec) H1A 1A1', lienDesabonnement: lien, contact: 'moi@example.org' });
  assert.equal(t.sujet, 'Alfamous — Le sabr');
  for (const x of ['Le sabr', 'https://blog.alfamous.ca/articles/le-sabr/', '1, rue A, Ville (Québec) H1A 1A1', 'moi@example.org', lien]) assert.ok(t.texte.includes(x), x);
  assert.match(texteInfolettreManuelle({ articles: [{ titre: 'a', url: 'u' }, { titre: 'b', url: 'v' }], adressePostale: '', lienDesabonnement: lien }).sujet, /2 nouveaux articles/);
  assert.match(texteInfolettreManuelle({ articles: [], adressePostale: '', lienDesabonnement: lien }).texte, /\[adresse postale\]/);
});
