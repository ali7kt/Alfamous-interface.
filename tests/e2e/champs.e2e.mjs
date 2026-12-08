// Essai de bout en bout : champs allégés (ampoules, compteurs des filtres, infobulles, suggestions @), écran large puis téléphone.
// Repris des essais des chantiers (dossier temporaire de Claude) ; lancé par npm run test:e2e.
export const titre = 'Champs allégés : ampoules, compteurs, infobulles, suggestions @';
export const options = { largeur: 1100 };

export default async function (n) {
  const { cmd, evaluer, capture, pause, verifier } = n;
  const cdp = cmd;
  // Ici, attendre() prend un sélecteur (et non une condition).
  const attendre = (sel, ms = 15000) => evaluer(`const t0 = Date.now(); while (!document.querySelector(${JSON.stringify(sel)})) { if (Date.now() - t0 > ${ms}) throw new Error('absent : ' + ${JSON.stringify(sel)}); await new Promise((r) => setTimeout(r, 100)); } return true;`);
  const aller = async (hash, sel) => { await evaluer(`location.hash = ${JSON.stringify(hash)}; return true;`); await pause(300); if (sel) await attendre(sel); await pause(400); };
  const taper = (sel, valeur) => evaluer(`const c = document.querySelector(${JSON.stringify(sel)}); c.focus(); c.value = ${JSON.stringify(valeur)}; c.dispatchEvent(new Event('input', { bubbles: true })); return true;`);
  const texte = (sel) => evaluer(`return document.querySelector(${JSON.stringify(sel)})?.textContent ?? null;`);

  await cdp('Page.navigate', { url: 'http://localhost:5050/#/' });
  await pause(1500);
  await attendre('.filtre-sourates');
  await pause(500);

  // 1. Accueil : ampoule, compteur, filtre.
  verifier('accueil : ampoule dans le filtre des sourates', await evaluer(`return !!document.querySelector('.filtre-sourates').parentElement.querySelector('.bouton-aide.ampoule');`));
  verifier('accueil : compteur 114 / 114', (await texte('.compteur-filtre')) === '114 / 114', await texte('.compteur-filtre'));
  await taper('.filtre-sourates', 'kahf');
  verifier('accueil : « kahf » → 1 / 114 en couleur', (await texte('.compteur-filtre')) === '1 / 114' && await evaluer(`return document.querySelector('.compteur-filtre').classList.contains('actif');`), await texte('.compteur-filtre'));
  await capture('1-accueil-filtre');
  await taper('.filtre-sourates', '');

  // 2. Recherche principale : « ? », exemples.
  verifier('recherche : texte court', (await evaluer(`return document.querySelector('#requete').placeholder;`)) === 'Verset, page, mot ou racine…');
  await evaluer(`document.querySelector('.recherche .bouton-aide.ampoule').click(); return true;`);
  await pause(200);
  verifier('recherche : infobulle « Comment chercher » avec exemples, dont 3.1-2', (await texte('.infobulle h4')) === 'Comment chercher' && await evaluer(`return document.querySelectorAll('.infobulle [data-exemple]').length === 11 && !!document.querySelector('.infobulle [data-exemple="3.1-2"]');`));
  const boite = await evaluer(`const r = document.querySelector('.infobulle').getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom, innerWidth, innerHeight];`);
  verifier('recherche : infobulle dans la fenêtre', boite[0] >= 0 && boite[2] <= boite[4] && boite[3] <= boite[5], JSON.stringify(boite));
  await capture('2-recherche-infobulle');
  await evaluer(`document.querySelector('.infobulle [data-exemple="2:255"]').click(); return true;`);
  verifier('recherche : exemple → champ rempli, infobulle fermée', (await evaluer(`return document.querySelector('#requete').value;`)) === '2:255' && !(await evaluer(`return !!document.querySelector('.infobulle');`)));
  await evaluer(`document.querySelector('#requete').value = ''; return true;`);

  // 3. Lexique : vocabulaire et compteur.
  await aller('#/lexique', '#filtre-lexique');
  const resume = await texte('.titre .resume');
  verifier('lexique : « interprétations » dans le titre', /interprétation/.test(resume) && !/définition/i.test(resume), resume);
  const totalLex = (await texte('.compteur-filtre')).split(' / ')[1];
  verifier('lexique : compteur n / n', (await texte('.compteur-filtre')) === `${totalLex} / ${totalLex}` && Number(totalLex) > 0, await texte('.compteur-filtre'));
  await taper('#filtre-lexique', 'بشر');
  const apres = (await texte('.compteur-filtre')).split(' / ');
  verifier('lexique : filtre → moins / même total', apres[1] === totalLex && Number(apres[0]) >= 1 && Number(apres[0]) < Number(totalLex), apres.join(' / '));
  await evaluer(`document.querySelector('#filtre-lexique').parentElement.querySelector('.bouton-aide.ampoule').click(); return true;`);
  await pause(200);
  verifier('lexique : infobulle du filtre', (await texte('.infobulle h4')) === 'Filtrer le lexique');
  await capture('3-lexique-filtre');
  verifier('lexique : compteur à gauche de l ampoule, sans chevauchement', await evaluer(`const e = document.querySelector('#filtre-lexique').parentElement; const c = e.querySelector('.compteur-filtre').getBoundingClientRect(), a = e.querySelector('.bouton-aide').getBoundingClientRect(), i = e.querySelector('input').getBoundingClientRect(); return c.right <= a.left && c.left > i.left + 40;`));
  await evaluer(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })); return true;`);
  verifier('lexique : Échap ferme', !(await evaluer(`return !!document.querySelector('.infobulle');`)));
  verifier('lexique : aucune « définition » affichée', !(await evaluer(`return /définition/i.test(document.querySelector('main, #contenu, body').innerText);`)));
  await taper('#filtre-lexique', '');

  // 4. Autres listes : compteur présent.
  for (const [hash, sel, nom] of [['#/articles', '.art-recherche', 'articles'], ['#/biblio', '.filtre-biblio', 'biblio'],
    ['#/temoignages', '.art-recherche', 'témoignages'], ['#/forum', '.filtre-forum', 'forum'], ['#/contact', '.filtre-contact', 'contact']]) {
    await aller(hash);
    try { await attendre(sel, 8000); } catch { console.log('   page :', (await evaluer('return document.body.innerText.slice(0, 400);')).replace(/\s+/g, ' ')); }
    await pause(800);
    const c = await evaluer(`return document.querySelector(${JSON.stringify(sel)}).parentElement.querySelector('.compteur-filtre')?.textContent ?? null;`);
    const loupe = await evaluer(`return !!document.querySelector(${JSON.stringify(sel)}).parentElement.querySelector('.bouton-aide.ampoule');`);
    verifier(`${nom} : ampoule et compteur`, loupe && /^\d+ \/ \d+\+?$/.test(c || ''), String(c));
  }
  // Articles : le champ est redessiné à chaque frappe ; le compteur doit suivre et le focus rester.
  await aller('#/articles', '.art-recherche');
  await taper('.art-recherche', 'zzzz');
  await pause(400);
  verifier('articles : filtre sans résultat → 0 / n, focus gardé', /^0 \/ \d+/.test(await texte('.compteur-filtre') || '') && await evaluer(`return document.activeElement?.classList.contains('art-recherche');`), await texte('.compteur-filtre'));
  await capture('4-articles-filtre');
  await taper('.art-recherche', '');

  // 5. Connecté (membre) : ampoule dans l'écriture d'un commentaire et d'une interprétation.
  await evaluer(`const m = await import('/js/firebase.js'); const { auth, A } = await m.firebase(); await A.signInWithEmailAndPassword(auth, 'membre@essai.local', 'essai123'); return true;`);
  await pause(1500);
  // أرض : le membre n'y a pas d'interprétation (une par membre et par entrée, 8 déc. 2026), le formulaire est donc là.
  await aller('#/lexique/' + encodeURIComponent('أرض'), 'form[data-com-form] textarea');
  await pause(500);
  verifier('fiche lexique : « Interprétations · 2 »', /^Interprétations · \d+/.test(await texte('.com-entete h3') || ''), await texte('.com-entete h3'));
  verifier('fiche lexique : « Votre interprétation de … »', /^Votre interprétation de/.test(await evaluer(`return document.querySelector('form[data-com-form] textarea').placeholder;`)));
  verifier('fiche lexique : ampoule à côté du clavier', await evaluer(`const e = document.querySelector('form[data-com-form] textarea').parentElement; return !!e.querySelector('.bouton-aide.ampoule') && !!e.querySelector('.bouton-clavier');`));
  verifier('fiche lexique : sous le champ, seulement la signature', /^Signée « Membre Essai »$/.test((await texte('form[data-com-form] .ecrire-bas span')) || ''), await texte('form[data-com-form] .ecrire-bas span'));
  await evaluer(`document.querySelector('form[data-com-form] .bouton-aide.ampoule').click(); return true;`);
  await pause(200);
  verifier('fiche lexique : infobulle « Écrire une interprétation »', (await texte('.infobulle h4')) === 'Écrire une interprétation');
  const rects = await evaluer(`const a = document.querySelector('form[data-com-form] .bouton-aide').getBoundingClientRect(); const k = document.querySelector('form[data-com-form] .bouton-clavier').getBoundingClientRect(); return [a.right, k.left, a.top, k.top];`);
  verifier('fiche lexique : ampoule et clavier ne se chevauchent pas', rects[0] <= rects[1] + 1 && Math.abs(rects[2] - rects[3]) < 2, JSON.stringify(rects));
  await capture('5-lexique-interpretation');
  await evaluer(`document.body.click(); return true;`);

  await aller('#/q/' + encodeURIComponent('112:1'), '.bouton-com[data-com-cle="112:1"]');
  await evaluer(`document.querySelector('.bouton-com[data-com-cle="112:1"]').click(); return true;`);
  await attendre('form[data-com-form] textarea');
  await pause(500);
  verifier('verset : « Votre commentaire sur 112:1… »', /^Votre commentaire sur 112:1…$/.test(await evaluer(`return document.querySelector('form[data-com-form] textarea').placeholder;`)), await evaluer(`return document.querySelector('form[data-com-form] textarea').placeholder;`));
  verifier('verset : ampoule', await evaluer(`return !!document.querySelector('form[data-com-form] .bouton-aide.ampoule');`));
  // Mentions : « @ » + lettre propose toujours les noms (l'ampoule ne gêne pas).
  await taper('form[data-com-form] textarea', 'Voir @Adm');
  await pause(800);
  verifier('verset : suggestions @ toujours proposées', await evaluer(`return [...document.querySelectorAll('.mention-liste li')].some((li) => /Admin Essai/.test(li.textContent));`));
  await capture('6-verset-commentaire');
  await taper('form[data-com-form] textarea', '');

  // Nouvelle note : ampoule.
  // Note riche (8 déc. 2026) : zone mise en forme, avec ampoule et clavier arabe.
  await aller('#/note/nouvelle', '.zone-note');
  await pause(300);
  verifier('note : ampoule et texte court', await evaluer(`const t = document.querySelector('.zone-note'); return t.dataset.placeholder === 'Votre note…' && !!t.parentElement.querySelector('.bouton-aide.ampoule') && !!t.parentElement.querySelector('.bouton-clavier');`));

  // Téléphone : largeur 390 px, infobulle dans l'écran.
  await cdp('Emulation.setDeviceMetricsOverride', { width: 390, height: 800, deviceScaleFactor: 2, mobile: true });
  await aller('#/lexique', '#filtre-lexique');
  await evaluer(`document.querySelector('#filtre-lexique').parentElement.querySelector('.bouton-aide.ampoule').click(); return true;`);
  await pause(200);
  const b2 = await evaluer(`const r = document.querySelector('.infobulle').getBoundingClientRect(); return [r.left, r.right, innerWidth, document.documentElement.scrollWidth];`);
  verifier('téléphone : infobulle dans l\'écran, pas de défilement horizontal', b2[0] >= 0 && b2[1] <= b2[2] && b2[3] <= b2[2], JSON.stringify(b2));
  await capture('7-telephone-lexique');

}
