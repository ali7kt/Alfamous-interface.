// Essai de bout en bout : menu à 6 onglets (4 déc. 2026) : 🎓 iqraʾ (iqraʾ, Sons), Lexique (Lexique, Tafsir), Communauté
// (Articles, Biblio, Forum, Témoignages, Contact), « ? » (Aide, À propos) ; second bandeau du groupe ouvert ;
// sur téléphone, rien de caché, pas de flèches.
export const titre = 'Menu à 6 onglets, second bandeau, tout visible sur téléphone';

export default async function (n) {
  const { cmd, evaluer, attendre, capture, pause, verifier, aller, clic } = n;

  const etat = () => evaluer("const c = document.querySelector('.menu-cadre'), m = document.querySelector('#menu'); return JSON.stringify({ g: !c.querySelector('.gauche').hidden, d: !c.querySelector('.droite').hidden, s: Math.round(m.scrollLeft), w: m.scrollWidth, cw: m.clientWidth });");
  const actifVisible = () => evaluer("const m = document.querySelector('#menu').getBoundingClientRect(), a = document.querySelector('#menu a.actif').getBoundingClientRect(); return a.left >= m.left - 1 && a.right <= m.right + 1;");
  const sous = () => evaluer("const s = document.querySelector('#sous-menu'); return s.hidden ? '' : [...s.querySelectorAll('a')].map((a) => (a.classList.contains('actif') ? '*' : '') + a.textContent.trim()).join(' | ');");
  const hrefGroupe = (g) => evaluer(`return document.querySelector('#menu a[data-groupe="${g}"]').getAttribute('href');`);

  await aller('#/');
  await attendre("document.querySelector('#menu a[data-groupe=\"aide\"]')", 15000);
  await pause(300);
  const onglets = await evaluer("return [...document.querySelectorAll('#menu a')].map((a) => a.textContent.trim() || a.getAttribute('aria-label')).join(' | ');");
  verifier('menu : 6 onglets, Lecture · 🎓 iqraʾ · Lexique · Notes · Communauté (icône) · ?', onglets === 'Lecture et recherche | 🎓 iqraʾ | Lexique | Notes | Communauté : articles, biblio, forum, témoignages et messages | ?'
    && await evaluer("return !!document.querySelector('#menu a[data-groupe=\"communaute\"] svg');"), onglets);
  verifier('menu : plus de Sons, Articles, Biblio, Forum, Témoignages, Contact, Aide, À propos à part', !(await evaluer("return ['#/sons', '#/articles', '#/biblio', '#/forum', '#/temoignages', '#/contact', '#/apropos'].some((h) => document.querySelector(`#menu a:not([data-groupe])[href=\"${h}\"]`));")));
  verifier('accueil : pas de second bandeau', (await sous()) === '');
  let e = JSON.parse(await etat());
  verifier('420 px : tout le menu visible, sans flèches', !e.d && !e.g && e.w <= e.cw + 2
    && await evaluer("const m = document.querySelector('#menu').getBoundingClientRect(); return [...document.querySelectorAll('#menu a')].every((a) => { const r = a.getBoundingClientRect(); return r.left >= m.left - 1 && r.right <= m.right + 1; });"), JSON.stringify(e));
  await capture('menu1-accueil');

  // 🎓 iqraʾ : iqraʾ et Sons
  await clic('#menu a[data-groupe="iqra"]');
  await attendre("location.hash === '#/apprendre' && !document.querySelector('#sous-menu').hidden", 10000);
  verifier('🎓 iqraʾ → iqraʾ, second bandeau iqraʾ · Sons · Clavier parlant · Enregistrer ma voix', (await sous()) === '*🎓 iqraʾ | 🎵 Sons | ⌨️ Clavier parlant | 🎙 Enregistrer ma voix', await sous());
  await clic('#sous-menu a[href="#/clavier"]');
  await attendre("document.querySelector('#tableau')", 15000);
  verifier('Clavier parlant : page du bandeau d\'iqraʾ, avec la flèche ←', (await sous()) === '🎓 iqraʾ | 🎵 Sons | *⌨️ Clavier parlant | 🎙 Enregistrer ma voix'
    && await evaluer("return document.querySelector('#menu a.actif')?.dataset.groupe === 'iqra' && !!document.querySelector('.nav-hist [data-nav=\"precedent\"]:not(:disabled)') && !document.querySelector('#contenu a.retour');"), await sous());
  await aller('#/sons/clavier');
  await attendre("location.hash === '#/clavier'", 10000);
  verifier('ancienne adresse #/sons/clavier → #/clavier', true);
  await clic('#sous-menu a[href="#/voix"]');
  await attendre("document.querySelector('#contenu h1')?.textContent === 'Enregistrer ma voix'", 10000);
  verifier('Enregistrer ma voix (visiteur) : invité à se connecter, flèche ←', (await sous()).includes('*🎙 Enregistrer ma voix')
    && await evaluer("return !!document.querySelector('#contenu [data-compte=\"connexion\"]') && !!document.querySelector('.nav-hist [data-nav=\"precedent\"]:not(:disabled)') && !document.querySelector('#contenu a.retour');"), await sous());
  await clic('#sous-menu a[href="#/sons"]');
  await attendre("document.querySelectorAll('.son-carte').length > 0", 15000);
  verifier('Sons : onglet 🎓 iqraʾ actif, Sons actif dans le bandeau', (await sous()) === '🎓 iqraʾ | *🎵 Sons | ⌨️ Clavier parlant | 🎙 Enregistrer ma voix'
    && await evaluer("return document.querySelector('#menu a.actif')?.dataset.groupe === 'iqra';"), await sous());

  // Lexique : Lexique et Tafsir (page d'attente, avec la flèche ←)
  await clic('#menu a[data-groupe="lexique"]');
  await attendre("location.hash === '#/lexique' && !document.querySelector('#sous-menu').hidden", 10000);
  verifier('Lexique → Lexique, second bandeau Lexique · Tafsir', (await sous()) === '*Lexique | Tafsir', await sous());
  await clic('#sous-menu a[href="#/tafsir"]');
  await attendre("location.hash === '#/tafsir' && document.querySelector('#contenu h1')?.textContent === 'Tafsir'", 10000);
  verifier('Tafsir : page d\'attente avec la flèche ←, champ de recherche caché', (await sous()) === 'Lexique | *Tafsir'
    && await evaluer("return !!document.querySelector('.nav-hist [data-nav=\"precedent\"]:not(:disabled)') && !document.querySelector('#contenu a.retour') && document.documentElement.dataset.vue === 'autre';"), await sous());
  await capture('menu2-tafsir');

  // Communauté : Articles, Biblio, Forum, Témoignages, Contact (Membres : admin seulement)
  await clic('#menu a[data-groupe="communaute"]');
  await attendre("location.hash === '#/articles' && !document.querySelector('#sous-menu').hidden", 10000);
  verifier('Communauté → Articles, second bandeau Articles · Biblio · Forum · Témoignages · Contact', (await sous()) === '*Articles | Biblio | Forum | Témoignages | Contact', await sous());
  verifier('Communauté actif et visible', await evaluer("return document.querySelector('#menu a.actif')?.dataset.groupe === 'communaute';") && await actifVisible());
  await capture('menu3-communaute');
  await clic('#sous-menu a[href="#/contact"]');
  await attendre("location.hash === '#/contact' && document.querySelector('#sous-menu a.actif[href=\"#/contact\"]')", 10000);
  verifier('Contact : actif dans le second bandeau', (await sous()) === 'Articles | Biblio | Forum | Témoignages | *Contact', await sous());
  await aller('#/');
  await attendre("document.querySelector('#sous-menu').hidden", 10000);
  verifier('retour à l\'accueil : Communauté mène à Contact, 🎓 iqraʾ à Sons, Lexique à Tafsir (dernières pages ouvertes)',
    (await hrefGroupe('communaute')) === '#/contact' && (await hrefGroupe('iqra')) === '#/sons' && (await hrefGroupe('lexique')) === '#/tafsir');

  await aller('#/apropos');
  await attendre("document.querySelector('#menu a.actif[data-groupe=\"aide\"]')", 10000);
  await pause(700);
  verifier('#/apropos : « ? » actif et visible', await actifVisible(), await etat());
  verifier('#/apropos : second bandeau Aide · À propos', (await sous()) === 'Aide | *À propos', await sous());
  await capture('menu3-apropos');

  await cmd('Emulation.setDeviceMetricsOverride', { width: 1000, height: 800, deviceScaleFactor: 1, mobile: false });
  await aller('#/');
  await attendre("document.querySelector('#menu a[data-groupe=\"aide\"]')", 15000);
  await pause(500);
  e = JSON.parse(await etat());
  verifier('1000 px : tout le menu tient, sans flèches', !e.d && !e.g && e.w <= e.cw + 2, JSON.stringify(e));
  await capture('menu4-bureau');
}
