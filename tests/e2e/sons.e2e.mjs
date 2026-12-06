// Essai de bout en bout : Onglet Sons.
// Repris des essais des chantiers (dossier temporaire de Claude) ; lancé par npm run test:e2e.
export const titre = "Onglet Sons";

export default async function (n) {
  const { cmd, evaluer, attendre, capture, pause, BASE, verifier } = n;
  const aller = async (hash) => { await evaluer(`location.hash = ${JSON.stringify(hash)}; return 1;`); await pause(300); };

  await cmd('Page.navigate', { url: `${BASE}#/sons` });
  const largeur = () => evaluer('return document.scrollingElement.scrollWidth;');

  await attendre("document.querySelectorAll('.son-carte').length > 0", 15000);
  verifier('liste : 35 cartes', (await evaluer("return document.querySelectorAll('.son-carte').length;")) === 35);
  verifier('menu : onglet 🎓 iqraʾ actif, Sons actif dans le second bandeau', await evaluer("return !!document.querySelector('#menu a.actif[data-groupe=\"iqra\"]') && !!document.querySelector('#sous-menu a.actif[href=\"#/sons\"]');"));
  verifier('liste : pas de défilement horizontal', (await largeur()) <= 420, `${await largeur()} px`);
  verifier('liste : champ de recherche principal caché', await evaluer("return document.documentElement.dataset.vue === 'autre';"));
  await capture('1-liste');
  const filtrer = async (t) => evaluer(`const c = document.querySelector('#filtre-sons'); c.value = ${JSON.stringify(t)}; c.dispatchEvent(new Event('input')); return [...document.querySelectorAll('.son-carte')].map((a) => a.getAttribute('href'));`);
  let r = await filtrer('ḥa');
  verifier('filtre « ḥa » → ḥ sur la syllabe a', r.length === 1 && decodeURIComponent(r[0]) === '#/sons/ḥ?v=a', r.join(' '));
  r = await filtrer('cl');
  verifier('filtre « cl » → k', r.length === 1 && r[0] === '#/sons/k', r.join(' '));
  r = await filtrer('ⵃ');
  verifier('filtre « ⵃ » → ḥ', r.length === 1, r.join(' '));
  verifier('compteur du filtre', (await evaluer("return document.querySelector('#filtre-sons').dataset.compte;")) === '1 / 35', await evaluer("return document.querySelector('#filtre-sons').dataset.compte;"));
  await filtrer('');
  await evaluer("document.querySelector('[data-filtre-sons=\"autres\"]').click(); return 1;");
  verifier('bouton « Absents de l\'arabe » → 7', (await evaluer("return document.querySelectorAll('.son-carte').length;")) === 7);

  // Fiche de ḥ, syllabe a
  await aller(`#/sons/${encodeURIComponent('ḥ')}?v=a`);
  await attendre("document.querySelectorAll('.son-syllabe').length === 7 && !document.querySelector('[data-a-remplir]')", 15000);
  verifier('fiche ḥ : 7 syllabes, exemples remplis', true);
  verifier('fiche ḥ : syllabe a en évidence', (await evaluer("return document.querySelector('.son-syllabe.actif')?.dataset.cle;")) === 'حَ');
  verifier('fiche ḥ : titre de l\'onglet', /ح ḥāʾ — Sons/.test(await evaluer('return document.title;')), await evaluer('return document.title;'));
  verifier('fiche ḥ : pas de défilement horizontal', (await largeur()) <= 420, `${await largeur()} px`);
  verifier('fiche ḥ : commentaires sans connexion → invitation', await evaluer("return !!document.querySelector('.commentaires .ecrire.connexion');"));
  await capture('2-fiche-h');
  // (Chantier C : la liste « Plus d'exemples » est devenue le navigateur ◀ ▶, essayé dans termes.e2e.mjs.)

  // Son absent de l'arabe
  await aller('#/sons/p');
  await attendre("document.querySelector('.son-tete')");
  verifier('fiche p : pas de syllabes du Coran, lettre française p', await evaluer("return !document.querySelector('.son-syllabe') && /p/.test(document.querySelector('.son-lettres-fr')?.textContent || '');"));
  await aller('#/sons/inconnu');
  await attendre("document.querySelector('.message')");
  verifier('son inconnu : message, plus de « ← Tous les sons »', await evaluer("return /inconnu/.test(document.querySelector('.message').textContent) && !document.querySelector('a.retour');"));

  // Connexion (membre d'essai) puis commentaire sur le son ʿ
  await evaluer("const m = await import('./js/firebase.js'); const { auth, A } = await m.firebase(); await A.signInWithEmailAndPassword(auth, 'membre@essai.local', 'essai123'); return 1;");
  await aller(`#/sons/${encodeURIComponent('ʿ')}`);
  await attendre("document.querySelector('.commentaires form[data-com-form]')", 15000);
  verifier('connecté : formulaire « le son « ʿ » »', /le son « ʿ »/.test(await evaluer("return document.querySelector('.commentaires textarea').placeholder;")));
  const texte = `Essai du ${new Date().toISOString()} : le ʿayn se sent dans la gorge.`;
  await evaluer(`const f = document.querySelector('.commentaires form[data-com-form]'); f.texte.value = ${JSON.stringify(texte)}; f.requestSubmit(); return 1;`);
  await attendre(`[...document.querySelectorAll('.commentaires .com-texte')].some((p) => p.textContent.includes(${JSON.stringify(texte.slice(0, 30))}))`, 15000);
  verifier('commentaire publié et affiché', true);
  await capture('3-fiche-ain-commentaire');

  // Aide
  await aller('#/aide');
  verifier('Aide : section Sons', await evaluer("return [...document.querySelectorAll('h2')].some((h) => /Sons/.test(h.textContent));"));
}
