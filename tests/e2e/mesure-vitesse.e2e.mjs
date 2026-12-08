// Essai de bout en bout (chantier D, 8 déc. 2026 : lenteur de l'application installée sur iPhone) :
// À propos › « Mesurer la vitesse » parcourt les pages et affiche le rapport (contexte, deux passages, Copier) ;
// téléchargement du Coran « en douceur » (d'office dans l'application installée) : il saute les fichiers déjà gardés.
export const titre = 'Mesurer la vitesse (À propos) ; Coran gardé en douceur';
export const options = { dist: true };

export default async function (n) {
  const { evaluer, attendre, capture, verifier, aller, clic } = n;
  await aller('#/apropos');
  await attendre("navigator.serviceWorker && navigator.serviceWorker.controller && document.querySelector('[data-mesurer]')", 20000);
  await clic('[data-mesurer]');
  await attendre("/Mesure en cours/.test(document.querySelector('.mesure-en-cours')?.textContent)", 10000);
  verifier('mesure : bandeau d\'avancement', /Mesure en cours/.test(await evaluer("return document.querySelector('.mesure-en-cours').textContent;")));
  await attendre("location.hash === '#/apropos' && document.querySelector('.mesure-resultat')", 120000);
  const r = await evaluer("return document.querySelector('.mesure-resultat').textContent;");
  verifier('rapport : contexte (navigateur, service worker actif, Coran)', /Mode : navigateur · service worker : actif/.test(r) && /Coran : \d+ \/ 229/.test(r), r.split('\n').slice(1, 3).join(' | '));
  verifier('rapport : deux passages, huit pages chacun, aucune au-delà de 15 s', /^Passage 1 : total/m.test(r) && /^Passage 2 : total/m.test(r) && !/> 15 s/.test(r) && (r.match(/ ms/g) || []).length === 16, r.split('\n').filter((l) => l.startsWith('Passage')).join(' | '));
  verifier('rapport : bouton Copier', await evaluer("return !!document.querySelector('[data-mesure-copier]');"));
  await capture('m1-rapport');

  // En douceur : après « Garder », une relance ne refait aucune requête de données.
  await evaluer("const m = await import('./js/hors-ligne.js'); await m.garderLeCoran(); return 1;");
  const avant = await evaluer("return performance.getEntriesByType('resource').filter((e) => e.name.includes('/donnees/')).length;");
  const prog = await evaluer("const m = await import('./js/hors-ligne.js'); let p = ''; await m.garderLeCoran((f, t) => { p = f + '/' + t; }, { enDouceur: true }); return p;");
  const apres = await evaluer("return performance.getEntriesByType('resource').filter((e) => e.name.includes('/donnees/')).length;");
  verifier('en douceur : fichiers déjà gardés sautés (aucune requête)', apres === avant, `${apres - avant} requête(s), progrès ${prog || 'aucun'}`);
}
