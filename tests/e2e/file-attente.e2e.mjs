// Essai de bout en bout (7 déc. 2026, robustesse) : Notes et commentaires écrits en mode avion restent sur l'appareil
// (« en attente », compteur ⏳), partent seuls au retour du réseau ; un envoi refusé garde son texte (⚠, fenêtre).
export const titre = 'Écrire hors connexion : note et interprétation en attente, envoyées au retour ; refus gardé';
export const options = { dist: true }; // service worker : l'application s'ouvre en mode avion

export default async function (n) {
  const { cmd, evaluer, attendre, capture, pause, verifier, aller, connecter } = n;
  const avion = (oui) => cmd('Network.emulateNetworkConditions', { offline: oui, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
  const naviguer = async (hash) => { await evaluer(`location.hash = ${JSON.stringify(hash)}; return 1;`); await pause(600); };
  const compteur = () => evaluer("const b = document.querySelector('#file-attente'); return b && !b.hidden ? b.textContent.trim() : '';");
  // Racines que les autres scénarios ne comptent pas (émulateurs partagés). Une interprétation par membre et par entrée :
  // au 2e essai du lanceur, celle du 1er essai occupe la première racine libre ; on prend alors la suivante.
  const RACINES = ['كتب', 'سمع', 'بصر', 'نور'];
  let RACINE = encodeURIComponent(RACINES[0]);
  await cmd('Network.enable');

  // En ligne : connexion, Mes Notes et la fiche du lexique lues une fois (copie de l'appareil).
  await aller('#/notes');
  await attendre('navigator.serviceWorker.controller', 20000);
  await connecter('membre@essai.local');
  await naviguer('#/forum'); await naviguer('#/notes');
  await attendre("document.querySelector('.liste-fils') || document.querySelector('#contenu .erreur')", 20000);
  for (const r of RACINES) {
    RACINE = encodeURIComponent(r);
    await aller(`#/lexique/${RACINE}`, 'form[data-com-form] textarea');
    // Formulaire « nouvelle interprétation » ou « Modifier la vôtre » (racine déjà prise par ce membre) : la suivante.
    await attendre("document.querySelector('form[data-com-form] textarea') || [...document.querySelectorAll('.commentaires button, .commentaires a')].some((b) => /Modifier la vôtre/.test(b.textContent))", 20000);
    if (await evaluer("return !!document.querySelector('form[data-com-form] textarea');")) break;
  }
  await attendre("document.querySelector('form[data-com-form] textarea')", 5000);

  // Mode avion : nouvelle note.
  await avion(true);
  await pause(300);
  await naviguer('#/note/nouvelle');
  await attendre("document.querySelector('#editeur[data-pret] .zone-note')", 10000);
  await evaluer("const f = document.querySelector('#editeur'); f.titre.value = 'Note écrite en avion'; f.querySelector('.zone-note').innerHTML = '<p>Texte de la note hors connexion</p>'; f.querySelector('[data-note=enregistrer]').click(); return 1;");
  await attendre("/^#\\/note\\/[A-Za-z0-9]+$/.test(location.hash) && document.querySelector('#editeur')", 15000);
  // L'avis arrive juste après l'enregistrement : l'attendre (machine lente de GitHub) plutôt que de le lire aussitôt.
  const avisVu = await attendre("(() => { const a = document.querySelector('.avis'); return !!a && !a.hidden && a.textContent.includes('retour du réseau'); })()", 8000).catch(() => false);
  verifier('note en avion : enregistrée sur l’appareil, avis « envoi au retour du réseau »', avisVu,
    await evaluer("return document.querySelector('.avis')?.textContent || '(pas d’avis)';"));
  verifier('compteur ⏳ 1 dans l’en-tête', (await compteur()) === '⏳ 1', await compteur());
  await naviguer('#/notes');
  await attendre("document.querySelector('.liste-fils .fil-ligne') || document.querySelector('#contenu .erreur')", 10000);
  verifier('Mes Notes en avion : la note est listée « en attente d’envoi »',
    await evaluer("return [...document.querySelectorAll('.fil-ligne')].some((l) => l.textContent.includes('Note écrite en avion') && l.querySelector('.en-attente'));"),
    await evaluer("return document.querySelector('#contenu').innerText.slice(0, 300);"));
  await capture('f1-note-en-attente');

  // Mode avion : interprétation sur la fiche du lexique.
  await naviguer(`#/lexique/${RACINE}`);
  await attendre("document.querySelector('form[data-com-form] textarea') || document.querySelector('.commentaires .erreur')", 15000);
  await evaluer("const f = document.querySelector('form[data-com-form]'); f.texte.value = 'Interprétation écrite en avion'; f.querySelector('.principal').click(); return 1;");
  await attendre("[...document.querySelectorAll('.com')].some((c) => c.textContent.includes('Interprétation écrite en avion'))", 15000);
  verifier('interprétation en avion : affichée « en attente d’envoi »',
    await evaluer("return [...document.querySelectorAll('.com')].some((c) => c.textContent.includes('Interprétation écrite en avion') && c.querySelector('.en-attente'));"));
  verifier('compteur ⏳ 2', (await compteur()) === '⏳ 2', await compteur());
  await capture('f2-interpretation-en-attente');

  // Témoignage (pas de file d'attente) : rien n'est envoyé, le texte est gardé et revient en rouvrant la page.
  await naviguer('#/temoignages/nouveau');
  await attendre("document.querySelector('#editeur-tem')", 10000);
  await evaluer("const f = document.querySelector('#editeur-tem'); f.titre.value = 'Témoignage en avion'; f.texte.value = 'Un témoignage assez long, écrit sans aucune connexion au réseau, pour vérifier qu’il est gardé sur l’appareil et jamais perdu.'; f.querySelector('[type=submit]').click(); return 1;");
  await pause(500);
  const mTem = await evaluer("return document.querySelector('#editeur-tem .form-msg').textContent;");
  verifier('témoignage en avion : rien n’est envoyé, texte gardé (message clair)', /rien n’est envoyé/.test(mTem) && /gardé sur cet appareil/.test(mTem), mTem);
  await naviguer('#/notes');
  await naviguer('#/temoignages/nouveau');
  await attendre("document.querySelector('#editeur-tem')", 10000);
  verifier('témoignage : le texte revient en rouvrant la page',
    await evaluer("const f = document.querySelector('#editeur-tem'); return f.titre.value === 'Témoignage en avion' && /jamais perdu/.test(f.texte.value) && /Texte retrouvé/.test(f.querySelector('.form-msg').textContent);"));
  await capture('f2b-temoignage-garde');

  // Un envoi que le serveur refusera (note au nom d'un autre membre) : texte gardé, ⚠ au retour du réseau.
  await evaluer(`const { firebase } = await import('./js/firebase.js'); const { envoyer } = await import('./js/file-attente.js');
    const { db, F } = await firebase(); const lot = F.writeBatch(db); const ref = F.doc(F.collection(db, 'notes'));
    lot.set(ref, { auteurUid: 'quelqu-un-d-autre', texte: 'Texte refusé à garder' });
    await envoyer(lot, { genre: 'note', libelle: 'Note refusée', lien: '#/notes', chemin: 'notes/' + ref.id, texte: 'Texte refusé à garder' }); return 1;`);
  verifier('compteur ⏳ 3', (await compteur()) === '⏳ 3', await compteur());

  // Retour du réseau : envoi automatique.
  await avion(false);
  try { await attendre("document.querySelector('#file-attente') && document.querySelector('#file-attente').textContent.trim() === '⚠ 1'", 45000); }
  catch (e) { console.log('DIAG', await compteur(), await evaluer("return navigator.onLine + ' ' + localStorage.getItem('alfamous-file-attente') + ' AVIS ' + (document.querySelector('.avis')?.textContent || '');")); throw e; }
  verifier('retour du réseau : note et interprétation envoyées, le refus reste (⚠ 1)', (await compteur()) === '⚠ 1', await compteur());
  await evaluer("document.querySelector('#file-attente').click(); return 1;");
  await attendre("document.querySelector('#fenetre .fa-entree.refuse')", 5000);
  verifier('fenêtre ⚠ : motif du refus et texte gardé',
    await evaluer("const e = document.querySelector('#fenetre .fa-entree.refuse'); return /refusé par le serveur/.test(e.textContent) && e.querySelector('.fa-texte').textContent === 'Texte refusé à garder';"));
  await capture('f3-refus-garde');
  await evaluer("document.querySelector('#fenetre [data-fa-act=retirer]').click(); return 1;");
  verifier('Retirer : compteur masqué', (await compteur()) === '', await compteur());

  // Sur le serveur : la note et l'interprétation y sont.
  await naviguer('#/notes');
  await attendre("document.querySelector('.liste-fils .fil-ligne')", 15000);
  verifier('Mes Notes (serveur) : la note est envoyée, plus « en attente »',
    await evaluer("const l = [...document.querySelectorAll('.fil-ligne')].find((x) => x.textContent.includes('Note écrite en avion')); return !!l && !l.querySelector('.en-attente') && !document.querySelector('.hors-ligne-copie');"));
  const surServeur = await evaluer(`const { firebase } = await import('./js/firebase.js'); const { db, F } = await firebase();
    const s = await F.getDocsFromServer(F.query(F.collection(db, 'commentaires'), F.where('type', '==', 'lexique'), F.where('cle', '==', 'كتب')));
    return s.docs.some((d) => d.data().texte === 'Interprétation écrite en avion');`);
  verifier('interprétation présente sur le serveur', surServeur);
}
