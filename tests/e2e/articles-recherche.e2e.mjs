// Essai de bout en bout (7 déc. 2026) : filtre des articles dans le texte complet (extrait du passage, surligné) ;
// pas de résumé en double quand le texte commence déjà par lui (articles d'essai : npm run emulateurs:peupler).
export const titre = 'Articles : filtre dans le texte complet, résumé jamais en double';

export default async function (n) {
  const { evaluer, attendre, capture, pause, verifier, aller, cmd } = n;
  const lignes = () => evaluer("return [...document.querySelectorAll('.liste-fils .art-ligne .art-titre')].map((e) => e.textContent.trim()).join(' | ');");

  await aller('#/articles');
  await attendre("document.querySelectorAll('.art-ligne').length >= 2 && document.querySelector('.art-recherche')", 15000);
  const tous = await lignes();

  // Demande E (8 déc. 2026) : plus de colonne Date ; chaque article se termine par « Auteur · 8 déc. 2026 ».
  const signe = `return [...document.querySelectorAll('.liste-fils .art-ligne')].map((l) => {
      const c = l.querySelector('.art-centre'), s = c?.lastElementChild, r = l.getBoundingClientRect(), rs = s?.getBoundingClientRect();
      return !l.querySelector('.art-droite') && s?.classList.contains('art-signe') && /^\\S.* · \\d{1,2} \\S+ \\d{4}$/.test(s.textContent.trim()) && rs.right <= r.right + 1;
    });`;
  const ok = await evaluer(signe);
  verifier('liste : pas de colonne Date, ligne « Auteur · date » à la fin de chaque article', ok.length >= 2 && ok.every(Boolean), JSON.stringify(ok));
  await cmd('Emulation.setDeviceMetricsOverride', { width: 390, height: 800, deviceScaleFactor: 2, mobile: true });
  await pause(300);
  const tel = await evaluer(signe);
  verifier("iPhone 390 px : même ligne auteur · date, dans l'écran", tel.length >= 2 && tel.every(Boolean) && await evaluer('return document.documentElement.scrollWidth <= 391;'), JSON.stringify(tel));
  await capture('a0-liste-auteur-date-390');
  await cmd('Emulation.clearDeviceMetricsOverride', {});

  // « analyse » n'est que dans le texte (ni titre ni résumé) : les deux articles publiés restent, avec un extrait.
  await evaluer("const c = document.querySelector('.art-recherche'); c.value = 'ANALYSE'; c.dispatchEvent(new Event('input', { bubbles: true })); return 1;");
  await pause(400);
  const trouves = await lignes();
  verifier('mot présent seulement dans le texte : articles trouvés', trouves === tous && trouves.includes('aḥad'), `${tous} → ${trouves}`);
  verifier('extrait du passage, mot surligné et visible (pas coupé par les deux lignes)', await evaluer(`const e = [...document.querySelectorAll('.liste-fils .art-extrait')];
    return e.length >= 2 && e.every((x) => { const m = x.querySelector('mark'); if (!m) return false; const r = x.getBoundingClientRect(), rm = m.getBoundingClientRect(); return rm.bottom <= r.bottom + 1 && rm.top >= r.top - 1; });`));
  await capture('a1-filtre-texte');

  // Mot absent partout : aucun article.
  await evaluer("const c = document.querySelector('.art-recherche'); c.value = 'zzzintrouvable'; c.dispatchEvent(new Event('input', { bubbles: true })); return 1;");
  await pause(400);
  verifier('mot absent : aucun article', (await lignes()) === '');
  // Mot du titre : résumé normal, pas d'extrait.
  await evaluer("const c = document.querySelector('.art-recherche'); c.value = 'critique'; c.dispatchEvent(new Event('input', { bubbles: true })); return 1;");
  await pause(400);
  verifier('mot du titre : résumé, pas d\'extrait', /critique/.test(await lignes()) && !(await evaluer("return !!document.querySelector('.liste-fils .art-extrait');")));
  await evaluer("const c = document.querySelector('.art-recherche'); c.value = ''; c.dispatchEvent(new Event('input', { bubbles: true })); return 1;");

  // Résumé = début du texte : pas de chapeau.
  await aller('#/article/essai-article-critique');
  await attendre("document.querySelector('.art-page .corps-art')", 15000);
  verifier('résumé repris du début du texte : pas de chapeau en double', !(await evaluer("return !!document.querySelector('.art-page .chapeau');")));
  await capture('a2-sans-chapeau');
  // Résumé différent du texte : chapeau gardé.
  await aller('#/article/essai-le-mot-ahad');
  await attendre("document.querySelector('.art-page .corps-art')", 15000);
  verifier('résumé distinct : chapeau affiché', await evaluer("return /Résumé de l'article/.test(document.querySelector('.art-page .chapeau')?.textContent || '');"));
  // Ouvert depuis le filtre : le terme est surligné dans le texte.
  await aller('#/article/essai-le-mot-ahad?q=analyse');
  await attendre("document.querySelector('.art-page .corps-art mark')", 15000);
  verifier('ouvert depuis le filtre : terme surligné dans le texte', true);
}
