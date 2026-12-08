// Essai de bout en bout (8 déc. 2026, retour de l'auteur, chantier D) : un article lent à charger, puis l'onglet
// Lexique avant la fin du chargement. Avant la garde de navigation (app.js), l'article finissait par s'afficher dans
// le Lexique, suivi d'une erreur « Service injoignable ». Le chargement de l'article est retardé pour reproduire l'iPhone.
export const titre = 'Navigation : une page lente ne s\'affiche plus par-dessus l\'onglet suivant';

export default async function (n) {
  const { aller, attendre, evaluer, verifier, capture, pause, cmd, ecouter } = n;
  const vers = (h) => evaluer(`location.hash = '${h}'; return 1;`);

  await aller('#/');
  await attendre("document.querySelector('#menu a')", 15000);
  // Page de l'article ralentie : son assainisseur (DOMPurify, chargé à la première lecture d'un article) arrive 6 s
  // plus tard ; le Lexique n'en a pas besoin et s'affiche donc avant, comme sur l'iPhone de l'auteur.
  let retards = 0;
  ecouter((m) => {
    if (m.method !== 'Fetch.requestPaused') return;
    const continuer = () => cmd('Fetch.continueRequest', { requestId: m.params.requestId });
    if (/purify/.test(m.params.request.url)) { retards += 1; setTimeout(continuer, 6000); } else continuer();
  });
  await cmd('Fetch.enable', { patterns: [{ urlPattern: '*purify*' }] });

  // Article lent, puis Lexique 300 ms plus tard (avant la réponse de l'article).
  await vers('#/article/essai-le-mot-ahad');
  await pause(300);
  await vers('#/lexique');
  verifier('changement d\'onglet : l\'ancienne page disparaît tout de suite', await evaluer("return !document.querySelector('#contenu .art-page');"));
  await attendre("/Lexique/.test(document.querySelector('#contenu h1')?.textContent || '')", 30000);
  // Laisser à la requête de l'article le temps d'aboutir (ou d'échouer) : elle ne doit plus rien afficher.
  await pause(9000);
  const etat = JSON.parse(await evaluer(`return JSON.stringify({
    h: location.hash, h1: document.querySelector('#contenu h1')?.textContent || '',
    article: !!document.querySelector('#contenu .art-page'), erreur: document.querySelector('#contenu .erreur')?.textContent || '',
    pages: document.querySelectorAll('#contenu > .vue-page').length });`));
  verifier('Lexique affiché, sans l\'article en retard ni son erreur', etat.h === '#/lexique' && /Lexique/.test(etat.h1) && !etat.article && !etat.erreur, JSON.stringify(etat));
  verifier("le chargement de l'article a bien été retardé", retards > 0, String(retards));
  verifier('une seule zone de page dans #contenu', etat.pages <= 1, JSON.stringify(etat));
  await capture('lente1-lexique');

  // Même chose dans l'autre sens : Lexique lent, puis Articles.
  await vers('#/lexique?x=1');
  await pause(200);
  await vers('#/articles');
  await attendre("document.querySelectorAll('#contenu .art-ligne').length >= 2", 30000);
  await pause(6000);
  verifier('Articles affichés, sans le Lexique en retard', await evaluer("return location.hash === '#/articles' && /Articles/.test(document.querySelector('#contenu h1')?.textContent || '') && !document.querySelector('#contenu .erreur');"));

  await cmd('Fetch.disable');
}
