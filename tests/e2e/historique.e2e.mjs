// Essai de bout en bout : recherches récentes du champ Lecture, retirées une à une (× et touche Suppr, 6 déc. 2026).
export const titre = 'Historique des recherches : retirer une recherche (×, Suppr), visiteur et membre';

export default async function (n) {
  const { aller, attendre, evaluer, verifier, capture, clic, connecter, pause, cmd } = n;
  const chercher = async (q) => { await evaluer(`location.hash = '#/q/${encodeURIComponent(q)}'; return 1;`); await pause(700); };
  const ouvrir = async () => {
    await evaluer("document.querySelector('#requete').blur(); return 1;");
    await pause(250);
    await evaluer("document.querySelector('#requete').focus(); return 1;");
    await attendre("!document.querySelector('#historique').hidden", 5000);
  };
  const recentes = () => evaluer("return [...document.querySelectorAll('#historique .historique-ligne a')].map((a) => a.dataset.historique).join(',');");

  // Chrome sans fenêtre : la page n'a pas le focus ; sans cette émulation, le champ ne le prend pas (liste fermée).
  await cmd('Emulation.setFocusEmulationEnabled', { enabled: true });
  // Visiteur : × retire une recherche, les autres restent ; rien ne revient au rechargement
  await aller('#/');
  await attendre("document.querySelector('#requete')", 15000);
  await evaluer("Object.keys(localStorage).filter((k) => k.startsWith('historique')).forEach((k) => localStorage.removeItem(k)); return 1;");
  for (const q of ['sabr', '2:255', 'kitab']) await chercher(q);
  await ouvrir();
  verifier('trois recherches récentes, chacune avec ×', (await recentes()) === 'kitab,2:255,sabr'
    && (await evaluer("return document.querySelectorAll('#historique [data-historique-retirer]').length;")) === 3, await recentes());
  await capture('h1-liste');
  await clic('#historique [data-historique-retirer="2:255"]');
  await pause(300);
  verifier('× : « 2:255 » retiré, la liste reste ouverte', (await recentes()) === 'kitab,sabr' && !(await evaluer("return document.querySelector('#historique').hidden;")), await recentes());
  await capture('h2-retiree');
  await aller('#/');
  await attendre("document.querySelector('#requete')", 15000);
  await ouvrir();
  verifier('après rechargement : toujours retirée', (await recentes()) === 'kitab,sabr', await recentes());
  // Touche Suppr sur la recherche surlignée (flèche bas)
  await cmd('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'ArrowDown', code: 'ArrowDown', windowsVirtualKeyCode: 40 });
  await cmd('Input.dispatchKeyEvent', { type: 'keyUp', key: 'ArrowDown', code: 'ArrowDown', windowsVirtualKeyCode: 40 });
  await cmd('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'Delete', code: 'Delete', windowsVirtualKeyCode: 46 });
  await cmd('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Delete', code: 'Delete', windowsVirtualKeyCode: 46 });
  await pause(400);
  verifier('Suppr : la recherche surlignée est retirée', (await recentes()) === 'sabr', await recentes());
  // Refaite ensuite : elle revient
  await chercher('2:255');
  await ouvrir();
  verifier('recherche refaite : elle revient en tête', (await recentes()).startsWith('2:255'), await recentes());

  // Membre : le retrait est gardé dans historiques/{uid} (retirees) et ne revient pas à la synchronisation
  await connecter('membre@essai.local');
  await pause(1500);
  for (const q of ['tawba', 'r:شكر']) await chercher(q);
  await pause(2500); // envoi programmé (1,5 s)
  await ouvrir();
  await clic('#historique [data-historique-retirer="tawba"]');
  await pause(2000);
  const doc = await evaluer("const m = await import('./js/firebase.js'); const { db, F, auth } = await m.firebase(); const d = (await F.getDoc(F.doc(db, 'historiques/' + auth.currentUser.uid))).data(); return { r: d.recherches.map((x) => x.q), ret: (d.retirees || []).map((x) => x.q) };");
  verifier('membre : retirée de Firestore et notée dans retirees', !doc.r.includes('tawba') && doc.ret.includes('tawba') && doc.r.includes('r:شكر'), JSON.stringify(doc));
  // Une autre machine qui avait encore « tawba » : sa copie locale ne la ramène pas
  await evaluer("const m = await import('./js/firebase.js'); const { auth } = await m.firebase(); const k = 'historique:' + auth.currentUser.uid; const l = JSON.parse(localStorage.getItem(k)); l.push({ q: 'tawba', t: 1 }); localStorage.setItem(k, JSON.stringify(l)); localStorage.removeItem('historique-retirees:' + auth.currentUser.uid); return 1;");
  await aller('#/');
  await attendre("document.querySelector('#requete')", 15000);
  await pause(2500);
  await ouvrir();
  await pause(1500);
  await ouvrir();
  verifier('autre machine : « tawba » ne revient pas', !(await recentes()).split(',').includes('tawba'), await recentes());
  await capture('h3-membre');
}
