// Essai de bout en bout : Onglet Apprendre (🎓).
// Repris des essais des chantiers (dossier temporaire de Claude) ; lancé par npm run test:e2e.
export const titre = "Onglet Apprendre (🎓)";

export default async function (n) {
  const { evaluer, attendre, capture, verifier, aller, clic, texte } = n;

  await aller('#/');
  await attendre("document.querySelector('#menu a[href=\"#/apprendre\"]')", 15000);
  verifier('menu : onglet 🎓 Apprendre après Articles', await evaluer("const a = [...document.querySelectorAll('#menu a')]; const i = a.findIndex((x) => x.getAttribute('href') === '#/apprendre'); return i > 0 && a[i - 1].getAttribute('href') === '#/articles' && a[i].textContent.includes('🎓');"));
  await clic('#menu a[href="#/apprendre"]');
  await attendre("document.querySelectorAll('.app-accueil .app-carte').length === 4", 10000);
  verifier('onglet actif, loupe inactive', await evaluer("return document.querySelector('#menu a[href=\"#/apprendre\"]').classList.contains('actif') && !document.querySelector('#menu a[href=\"#/\"]').classList.contains('actif');"));
  verifier('accueil : 4 cartes illustrées, étoiles 0 / 6', await evaluer("return document.querySelectorAll('.app-carte .app-image').length === 4 && document.querySelector('.app-total .app-etoiles').getAttribute('aria-label') === '0 étoile sur 6';"));
  verifier('titre de page (Iqraʾ)', (await evaluer('return document.title;')) === 'Iqraʾ — Alfamous', await evaluer('return document.title;'));
  await capture('a1-accueil');
  // Étape 1 : lien de retour, adresse
  await clic('.app-carte[href="#/apprendre/1"]');
  await attendre("document.querySelector('.app-alphabet')", 10000);
  verifier('étape 1 : flèche ← de l’en-tête (plus de « ← Iqraʾ ») et étapes', await evaluer(`return !!document.querySelector('.nav-hist [data-nav=\"precedent\"]:not(:disabled)') && !document.querySelector('#contenu a.retour') && document.querySelectorAll('.app-etapes a').length === 4;`));
  // Étape 3 : une partie complète
  await aller('#/apprendre/3');
  await attendre("document.querySelector('[data-app=\"commencer\"]')", 10000);
  await clic('[data-app="commencer"]');
  // Verdict : vert (classe ok) si la réponse est juste, rouge sinon (6 déc. 2026)
  const verdicts = [];
  for (let i = 0; i < 10; i++) {
    await attendre("document.querySelector('[data-app=\"repondre\"]:not(:disabled)')", 8000);
    // Premier choix : juste environ une fois sur quatre, les deux cas sont donc vérifiés au fil de la partie
    await clic('[data-app="repondre"]');
    await attendre("document.querySelector('[data-app=\"suivante\"]')", 5000);
    verdicts.push(await evaluer("const v = document.querySelector('#app-verdict'); const juste = v.textContent.includes('✓ Juste'); const [r, g] = getComputedStyle(v).color.match(/\\d+/g).map(Number); return { juste, ok: v.classList.contains('ok'), vert: g > r };"));
    await clic('[data-app="suivante"]');
  }
  verifier('verdict : vert si juste, rouge sinon', verdicts.every((x) => x.ok === x.juste && x.vert === x.juste), JSON.stringify(verdicts.map((x) => `${x.juste ? 'J' : 'F'}${x.vert ? 'v' : 'r'}`)));
  await attendre("document.querySelector('.app-bravo')", 5000);
  verifier('fin de partie : message et score', true, (await texte('#app-quiz')).replace(/\s+/g, ' ').trim());
  await capture('a2-fin-partie');
  await aller('#/apprendre');
  await attendre("document.querySelector('.app-total .app-etoiles')", 10000);
  const lbl = await evaluer("return document.querySelector('.app-total .app-etoiles').getAttribute('aria-label');");
  verifier('accueil : étoiles gagnées (étapes 1 et 3 ouvertes)', /^[2-4] étoiles sur 6$/.test(lbl), lbl);
  await capture('a3-accueil-etoiles');
  // Anciennes adresses
  await aller('#/sons/apprendre/4?v=1:2');
  await attendre("location.hash === '#/apprendre/4?v=1:2'", 8000);
  await attendre("document.querySelector('.app-etapes a.actif[href=\"#/apprendre/4\"]')", 15000);
  verifier('ancienne adresse #/sons/apprendre/4?v=1:2 → #/apprendre/4?v=1:2', true);
  // Sons : plus de bouton « Apprendre à lire » à droite du filtre (iqraʾ est dans le bandeau, 4 déc. 2026)
  await aller('#/sons');
  await attendre("document.querySelectorAll('.son-carte').length > 0", 15000);
  verifier('Sons : plus de boutons à droite du filtre', !(await evaluer("return !!document.querySelector('.bouton-parlant');")));
  // Aide
  await aller('#/aide');
  await attendre("document.querySelector('#contenu h2, #contenu h3')", 10000);
  verifier('Aide : rubrique 🎓 Apprendre', await evaluer("return document.querySelector('#contenu').innerText.includes('🎓') && document.querySelector('#contenu').innerText.includes('Étoiles');"));
}
