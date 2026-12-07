// Essai de bout en bout (6 déc. 2026) : onglet 👤 « Moi » ; l'en-tête n'a plus le nom, le statut ni « Se déconnecter ».
// Mon compte (#/moi), Qui suis-je (son profil), Membres (admin, venu de Communauté).
export const titre = 'Onglet 👤 : Mon compte, Qui suis-je, Membres ; en-tête sur une ligne';

export default async function (n) {
  const { evaluer, attendre, capture, pause, verifier, aller, clic, connecter } = n;
  const sous = () => evaluer("const s = document.querySelector('#sous-menu'); return s.hidden ? '' : [...s.querySelectorAll('a')].map((a) => (a.classList.contains('actif') ? '*' : '') + a.textContent.trim()).join(' | ');");
  const hautEntete = () => evaluer("return Math.round(document.querySelector('.entete-haut').getBoundingClientRect().height);");

  // Visiteur : pas d'onglet 👤, « Se connecter » dans l'en-tête.
  await aller('#/');
  await attendre("document.querySelector('#compte [data-compte=\"connexion\"]')", 15000);
  verifier('visiteur : pas d\'onglet 👤, « Se connecter » en haut', !(await evaluer("return !!document.querySelector('#menu a[data-groupe=\"moi\"]');")));

  // Membre : onglet 👤, en-tête sans nom ni « Se déconnecter », sur une ligne.
  await connecter('membre@essai.local');
  await attendre("document.querySelector('#menu a[data-groupe=\"moi\"] svg')", 15000);
  verifier('membre : en-tête sans nom, statut ni « Se déconnecter »', await evaluer("return document.querySelector('#compte').textContent.trim() === '' && !document.querySelector('.entete [data-compte=\"deconnexion\"]');"));
  const h = await hautEntete();
  verifier('en-tête sur une ligne (420 px)', h <= 60, `${h} px`);
  verifier('Communauté : plus de Membres', !(await evaluer("return !!document.querySelector('#sous-menu a[href=\"#/membres\"]');")));
  await clic('#menu a[data-groupe="moi"]');
  await attendre("location.hash === '#/moi' && document.querySelector('.moi-carte')", 10000);
  verifier('👤 → Mon compte : second bandeau Mon compte · Qui suis-je', (await sous()) === '*Mon compte | Qui suis-je', await sous());
  const carte = await evaluer("return document.querySelector('.moi-carte').innerText;");
  verifier('Mon compte : nom, statut « membre », courriel', /membre/.test(carte) && /membre@essai\.local/.test(carte), carte);
  verifier('Mon compte : Nom/courriel/mot de passe, Qui suis-je, Se déconnecter (pas Membres)', await evaluer(`const c = document.querySelector('.moi-carte');
    return !!c.querySelector('[data-compte="moncompte"]') && !!c.querySelector('a[href^="#/profil/"]') && !!c.querySelector('[data-compte="deconnexion"]') && !c.querySelector('a[href="#/membres"]');`));
  verifier('👤 actif dans le menu', await evaluer("return document.querySelector('#menu a.actif')?.dataset.groupe === 'moi';"));
  await capture('moi1-membre');
  await clic('.moi-carte [data-compte="moncompte"]');
  await attendre("document.querySelector('#fenetre[open] h2')?.textContent === 'Mon compte'", 8000);
  verifier('Nom, courriel, mot de passe → fenêtre Mon compte', true);
  await evaluer("document.querySelector('#fenetre [data-fermer]').click(); return 1;");
  await clic('#sous-menu a:nth-child(2)');
  await attendre("location.hash.startsWith('#/profil/') &&document.querySelector('#sous-menu a.actif')", 10000);
  verifier('Qui suis-je : son profil, actif dans le second bandeau', (await sous()) === 'Mon compte | *Qui suis-je', await sous());

  // Se déconnecter : l'onglet disparaît, « Se connecter » revient en haut.
  await aller('#/moi');
  await attendre("document.querySelector('.moi-carte [data-compte=\"deconnexion\"]')", 10000);
  await clic('.moi-carte [data-compte="deconnexion"]');
  await attendre("!document.querySelector('#menu a[data-groupe=\"moi\"]') && document.querySelector('#compte [data-compte=\"connexion\"]')", 10000);
  verifier('Se déconnecter : plus d\'onglet 👤, « Se connecter » en haut', true);
  await pause(500);
  verifier('#/moi déconnecté : invitation à se connecter', await evaluer("return !!document.querySelector('#contenu [data-compte=\"connexion\"]');"));

  // Admin : Membres dans le second bandeau de 👤 ; statut « admin ».
  await connecter('admin@essai.local');
  await attendre("document.querySelector('.moi-carte') && document.querySelector('#sous-menu a[href=\"#/membres\"]')", 15000);
  verifier('admin : Mon compte · Qui suis-je · Membres', (await sous()) === '*Mon compte | Qui suis-je | Membres', await sous());
  verifier('admin : statut « admin » et bouton Membres', await evaluer("return /admin/.test(document.querySelector('.moi-carte .badge-niveau').textContent) && !!document.querySelector('.moi-carte a[href=\"#/membres\"]');"));
  await clic('#sous-menu a[href="#/membres"]');
  await attendre("location.hash === '#/membres' && document.querySelector('#sous-menu a.actif[href=\"#/membres\"]')", 10000);
  verifier('Membres : dans le groupe 👤', await evaluer("return document.querySelector('#menu a.actif')?.dataset.groupe === 'moi';"));
  await capture('moi2-admin');
}
