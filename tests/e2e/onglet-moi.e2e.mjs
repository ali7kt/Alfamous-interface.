// Essai de bout en bout (6 déc. 2026) : bouton 👤 en haut à droite (à la place de « Se connecter ») ; l'en-tête n'a
// plus le nom, le statut ni « Se déconnecter » ; le menu ne change pas. Mon compte (#/moi), Qui suis-je (son profil),
// Membres (admin, venu de Communauté).
export const titre = 'Bouton 👤 en haut : Mon compte, Qui suis-je, Membres ; en-tête sur une ligne, menu inchangé';

export default async function (n) {
  const { evaluer, attendre, capture, pause, verifier, aller, clic, connecter } = n;
  const sous = () => evaluer("const s = document.querySelector('#sous-menu'); return s.hidden ? '' : [...s.querySelectorAll('a')].map((a) => (a.classList.contains('actif') ? '*' : '') + a.textContent.trim()).join(' | ');");
  const hautEntete = () => evaluer("return Math.round(document.querySelector('.entete-haut').getBoundingClientRect().height);");
  const bouton = '#compte a.compte-moi';

  // Visiteur : « Se connecter » en haut, pas de 👤.
  await aller('#/');
  await attendre("document.querySelector('#compte [data-compte=\"connexion\"]')", 15000);
  verifier('visiteur : « Se connecter » en haut, pas de 👤', !(await evaluer(`return !!document.querySelector('${bouton}');`)));
  const ongletsVisiteur = await evaluer("return document.querySelectorAll('#menu > a').length;");

  // Membre : 👤 à la place de « Se connecter » ; en-tête sur une ligne ; menu inchangé.
  await connecter('membre@essai.local');
  await attendre(`document.querySelector('${bouton}[href="#/moi"] svg')`, 15000);
  verifier('membre : 👤 à la place de « Se connecter »', !(await evaluer("return !!document.querySelector('#compte [data-compte=\"connexion\"]');")));
  verifier('membre : en-tête sans nom, statut ni « Se déconnecter »', await evaluer("const c = document.querySelector('#compte').cloneNode(true); c.querySelectorAll('.onglet-nb').forEach((e) => e.remove()); return c.textContent.trim() === '' && !document.querySelector('.entete [data-compte=\"deconnexion\"]');"));
  verifier('membre : pas de « ! » (nom choisi, courriel vérifié)', !(await evaluer(`return !!document.querySelector('${bouton} .onglet-nb');`)));
  const nb = await evaluer("return document.querySelectorAll('#menu > a').length;");
  verifier('menu inchangé (pas d\'onglet 👤)', nb === ongletsVisiteur && !(await evaluer("return !!document.querySelector('#menu a[data-groupe=\"moi\"]');")), `${ongletsVisiteur} → ${nb}`);
  const h = await hautEntete();
  verifier('en-tête sur une ligne (420 px)', h <= 60, `${h} px`);
  verifier('Communauté : plus de Membres', !(await evaluer("return !!document.querySelector('#sous-menu a[href=\"#/membres\"]');")));

  await clic(bouton);
  await attendre("location.hash === '#/moi' && document.querySelector('.moi-carte')", 10000);
  verifier('👤 → Mon compte : second bandeau Mon compte · Qui suis-je · Notifications', (await sous()) === '*Mon compte | Qui suis-je | Notifications', await sous());
  const carte = await evaluer("return document.querySelector('.moi-carte').innerText;");
  verifier('Mon compte : nom, statut « membre », courriel', /membre/.test(carte) && /membre@essai\.local/.test(carte), carte);
  verifier('Mon compte : Nom/courriel/mot de passe, Qui suis-je, Se déconnecter (pas Membres)', await evaluer(`const c = document.querySelector('.moi-carte');
    return !!c.querySelector('[data-compte="moncompte"]') && !!c.querySelector('a[href^="#/profil/"]') && !!c.querySelector('[data-compte="deconnexion"]') && !c.querySelector('a[href="#/membres"]');`));
  verifier('👤 actif en haut, aucun onglet du menu actif', await evaluer(`return document.querySelector('${bouton}').classList.contains('actif') && !document.querySelector('#menu a.actif');`));
  await capture('moi1-membre');
  await clic('.moi-carte [data-compte="moncompte"]');
  await attendre("document.querySelector('#fenetre[open] h2')?.textContent === 'Mon compte'", 8000);
  verifier('Nom, courriel, mot de passe → fenêtre Mon compte', true);
  await evaluer("document.querySelector('#fenetre [data-fermer]').click(); return 1;");
  await clic('#sous-menu a:nth-child(2)');
  await attendre("location.hash.startsWith('#/profil/') && document.querySelector('#sous-menu a.actif')", 10000);
  verifier('Qui suis-je : son profil, actif dans le second bandeau, 👤 actif', (await sous()) === 'Mon compte | *Qui suis-je | Notifications'
    && await evaluer(`return document.querySelector('${bouton}').classList.contains('actif');`), await sous());
  await aller('#/');
  await pause(500);
  verifier('accueil : 👤 n\'est plus actif', !(await evaluer(`return document.querySelector('${bouton}').classList.contains('actif');`)));

  // Se déconnecter : « Se connecter » revient à la place de 👤.
  await aller('#/moi');
  await attendre("document.querySelector('.moi-carte [data-compte=\"deconnexion\"]')", 10000);
  await clic('.moi-carte [data-compte="deconnexion"]');
  await attendre(`!document.querySelector('${bouton}') && document.querySelector('#compte [data-compte="connexion"]')`, 10000);
  verifier('Se déconnecter : « Se connecter » revient à la place de 👤', true);
  await pause(500);
  verifier('#/moi déconnecté : invitation à se connecter', await evaluer("return !!document.querySelector('#contenu [data-compte=\"connexion\"]');"));

  // Admin : Membres dans le second bandeau de 👤 ; statut « admin ».
  await connecter('admin@essai.local');
  await attendre("document.querySelector('.moi-carte') && document.querySelector('#sous-menu a[href=\"#/membres\"]')", 15000);
  verifier('admin : Mon compte · Qui suis-je · Notifications · Membres', (await sous()) === '*Mon compte | Qui suis-je | Notifications | Membres', await sous());
  verifier('admin : statut « admin » et bouton Membres', await evaluer("return /admin/.test(document.querySelector('.moi-carte .badge-niveau').textContent) && !!document.querySelector('.moi-carte a[href=\"#/membres\"]');"));
  await clic('#sous-menu a[href="#/membres"]');
  await attendre("location.hash === '#/membres' && document.querySelector('#sous-menu a.actif[href=\"#/membres\"]')", 10000);
  verifier('Membres : 👤 actif en haut', await evaluer(`return document.querySelector('${bouton}').classList.contains('actif');`));
  await capture('moi2-admin');
}
