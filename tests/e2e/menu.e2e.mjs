// Essai de bout en bout : menu (7 déc. 2026, décision de l'auteur) : Loupe · Tafsir (Lexique, Versets) · Notes · Articles
// · 🎓 iqraʾ (iqraʾ, Sons…) · Communauté (Biblio, Forum, Témoignages, Contact) · « ? » (Aide, À propos) ; second bandeau du
// groupe ouvert (pas pour Articles, seul) ; ancienne adresse #/tafsir → #/tafsir/versets ; sur téléphone, rien de caché.
export const titre = 'Menu à 7 onglets, second bandeau, une seule ligne sur téléphone';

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
  verifier('menu : 7 onglets, Loupe · Tafsir · Notes · Articles · 🎓 iqraʾ · Communauté (icône) · ?', onglets === 'Lecture et recherche | Tafsir | Notes | Articles | 🎓 iqraʾ | Communauté : biblio, forum, témoignages et messages | ?'
    && await evaluer("return !!document.querySelector('#menu a[data-groupe=\"communaute\"] svg');"), onglets);
  verifier('menu : plus de Sons, Tafsir, Biblio, Forum, Témoignages, Contact, Aide, À propos à part', !(await evaluer("return ['#/sons', '#/tafsir', '#/biblio', '#/forum', '#/temoignages', '#/contact', '#/apropos'].some((h) => document.querySelector(`#menu a:not([data-groupe])[href=\"${h}\"]`));")));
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

  // Tafsir : Lexique et Versets
  await clic('#menu a[data-groupe="tafsir"]');
  await attendre("location.hash === '#/lexique' && !document.querySelector('#sous-menu').hidden", 10000);
  verifier('Tafsir → Lexique, second bandeau Lexique · Versets', (await sous()) === '*Lexique | Versets', await sous());
  await clic('#sous-menu a[href="#/tafsir/versets"]');
  await attendre("location.hash === '#/tafsir/versets' && document.querySelector('#contenu h1')?.textContent === 'Versets'", 10000);
  verifier('Versets : onglet Tafsir actif, flèche ←, champ de recherche caché', (await sous()) === 'Lexique | *Versets'
    && await evaluer("return document.querySelector('#menu a.actif')?.dataset.groupe === 'tafsir' && !!document.querySelector('.nav-hist [data-nav=\"precedent\"]:not(:disabled)') && !document.querySelector('#contenu a.retour') && document.documentElement.dataset.vue === 'autre';"), await sous());
  await capture('menu2-tafsir');
  await aller('#/tafsir');
  await attendre("location.hash === '#/tafsir/versets' && document.querySelector('#contenu h1')?.textContent === 'Versets'", 10000);
  verifier('ancienne adresse #/tafsir → #/tafsir/versets', true);
  await aller('#/tafsir/112:1');
  await attendre("document.querySelector('#contenu h1')?.textContent === 'Tafsir 112:1'", 15000);
  verifier('fiche du verset : Versets actif dans le bandeau', (await sous()) === 'Lexique | *Versets', await sous());

  // Articles : onglet seul, sans second bandeau
  await clic('#menu a[data-groupe="articles"]');
  await attendre("location.hash === '#/articles' && document.querySelector('#menu a.actif[data-groupe=\"articles\"]')", 10000);
  verifier('Articles : onglet actif, pas de second bandeau', (await sous()) === '', await sous());

  // Communauté : Biblio, Forum, Témoignages, Contact (Membres : admin seulement)
  await clic('#menu a[data-groupe="communaute"]');
  await attendre("location.hash === '#/biblio' && !document.querySelector('#sous-menu').hidden", 10000);
  verifier('Communauté → Biblio, second bandeau Biblio · Forum · Témoignages · Contact', (await sous()) === '*Biblio | Forum | Témoignages | Contact', await sous());
  verifier('Communauté actif et visible', await evaluer("return document.querySelector('#menu a.actif')?.dataset.groupe === 'communaute';") && await actifVisible());
  await capture('menu3-communaute');
  await clic('#sous-menu a[href="#/contact"]');
  await attendre("location.hash === '#/contact' && document.querySelector('#sous-menu a.actif[href=\"#/contact\"]')", 10000);
  verifier('Contact : actif dans le second bandeau', (await sous()) === 'Biblio | Forum | Témoignages | *Contact', await sous());
  await aller('#/');
  await attendre("document.querySelector('#sous-menu').hidden", 10000);
  verifier("retour à l'accueil : Communauté mène à Contact, 🎓 iqraʾ à Sons, Tafsir à Versets (dernières pages ouvertes)",
    (await hrefGroupe('communaute')) === '#/contact' && (await hrefGroupe('iqra')) === '#/sons' && (await hrefGroupe('tafsir')) === '#/tafsir/versets');

  await aller('#/apropos');
  await attendre("document.querySelector('#menu a.actif[data-groupe=\"aide\"]')", 10000);
  await pause(700);
  verifier('#/apropos : « ? » actif et visible', await actifVisible(), await etat());
  verifier('#/apropos : second bandeau Aide · À propos', (await sous()) === 'Aide | *À propos', await sous());
  await capture('menu3-apropos');

  // iPhone (390 px) : le menu à 7 onglets tient-il sans défiler ? (sinon flèches ‹ › : acceptable, mais on le note)
  await cmd('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await aller('#/');
  await attendre("document.querySelector('#menu a[data-groupe=\"aide\"]')", 15000);
  await pause(500);
  e = JSON.parse(await etat());
  const uneLigne = () => evaluer("const t = [...document.querySelectorAll('#menu a')].map((a) => Math.round(a.getBoundingClientRect().top)); return Math.max(...t) - Math.min(...t) < 4;");
  verifier('390 px : tout le menu visible, sans flèches, sur une seule ligne', !e.d && !e.g && e.w <= e.cw + 2 && await uneLigne(), JSON.stringify(e));
  await capture('menu4-iphone');
  // iPhone SE et mini (375 px), connecté ou non, avec la pastille de Contact : une seule ligne aussi.
  await cmd('Emulation.setDeviceMetricsOverride', { width: 375, height: 667, deviceScaleFactor: 1, mobile: true });
  await pause(400);
  e = JSON.parse(await etat());
  verifier('375 px : une seule ligne, sans flèches', !e.d && !e.g && e.w <= e.cw + 2 && await uneLigne(), JSON.stringify(e));
  await capture('menu4-iphone-375');
  // Marge pour la pastille des non lus (Communauté, « 99 ») : somme des largeurs naturelles + espaces < largeur.
  const marge = await evaluer("const m = document.querySelector('#menu'); const as = [...m.querySelectorAll('a')]; return Math.round(m.clientWidth - as.reduce((t, a) => t + a.scrollWidth, 0) - 3 * (as.length - 1));");
  verifier("375 px : marge d'au moins 30 px (pastille des non lus)", marge >= 30, `${marge} px`);

  await cmd('Emulation.setDeviceMetricsOverride', { width: 1000, height: 800, deviceScaleFactor: 1, mobile: false });
  await aller('#/');
  await attendre("document.querySelector('#menu a[data-groupe=\"aide\"]')", 15000);
  await pause(500);
  e = JSON.parse(await etat());
  verifier('1000 px : tout le menu tient, sans flèches', !e.d && !e.g && e.w <= e.cw + 2, JSON.stringify(e));
  await capture('menu4-bureau');
}
