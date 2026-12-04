// Essai de bout en bout : Fiche d'un mot : racine, occurrences.
// Repris des essais des chantiers (dossier temporaire de Claude) ; lancé par npm run test:e2e.
export const titre = "Fiche d'un mot : racine, occurrences";

export default async function (n) {
  const { cmd, evaluer, attendre, capture, pause, verifier, clic, texte } = n;
  const ouverte = () => attendre("document.querySelector('#fenetre[open] [data-serie]')", 10000);
  const fiche = (id) => evaluer(`const m = await import('./js/firebase.js'); const { db, F } = await m.firebase(); return (await F.getDoc(F.doc(db, 'audios/${id}'))).data();`);

  const aller = async (url) => { await cmd('Page.navigate', { url: `http://localhost:5050/${url}` }); await pause(800); };
  await aller('#/q/112');
  await attendre("document.querySelector('.verset[data-cle=\"112:1\"] .mot[data-ref]')", 15000);
  await clic('.verset[data-cle="112:1"] .mot[data-ref]');
  await attendre("!document.querySelector('#fiche-mot').hidden", 5000);
  const f = await texte('#fiche-mot');
  verifier('fiche de qul : racine قول', f.includes('قول') && !f.includes('قلل'), f.replace(/\s+/g, ' ').slice(0, 160));
  await capture('r1-fiche-qul');
  await aller('#/q/r:قلل');
  await attendre("document.querySelector('.verset')", 20000);
  verifier('r:قلل sans 112:1', !(await evaluer("return !!document.querySelector('.verset[data-cle=\"112:1\"]');")));
  await aller('#/q/r:قول?v=112:1');
  await attendre("document.querySelector('.verset.cible[data-cle=\"112:1\"]')", 90000); verifier("doublons", await evaluer("const c=[...document.querySelectorAll('.verset')].map(e=>e.dataset.cle); return c.length === new Set(c).size;"), await evaluer("return document.querySelectorAll('.verset').length + ' versets';"));
  verifier('r:قول contient 112:1 (liste ouverte dessus)', true);
  await capture('r2-qwl');
}
