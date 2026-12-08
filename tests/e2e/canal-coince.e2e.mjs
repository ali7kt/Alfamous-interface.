// Essai de bout en bout (chantier D, 8 déc. 2026) : canal de Firestore coincé, comme dans l'application installée sur
// iPhone après une mise en veille (lecture directe en 50 ms, SDK sans réponse). Les requêtes du canal envoyées pendant
// la « panne » restent sans réponse pour toujours ; ensuite le réseau marche. Sans relance, la lecture attend une
// réponse qui ne viendra jamais ; avec la relance (firebase.js), elle répond.
export const titre = 'Firestore : canal coincé relancé, la lecture répond';

export default async function (n) {
  const { aller, attendre, evaluer, verifier } = n;
  await aller('#/');
  await attendre("document.querySelector('#menu a')", 15000);
  // Firestore démarré et une première lecture faite (canal ouvert).
  await evaluer(`const { firebase } = await import('./js/firebase.js'); const { db, F } = await firebase();
    await F.getDocsFromServer(F.query(F.collection(db, 'interpretes'), F.limit(1))); return 1;`);
  // Panne : toute requête du canal partie maintenant reste sans réponse.
  await evaluer(`window.__panne = true; window.__coincees = 0;
    const f = window.fetch;
    window.fetch = (u, o) => {
      const url = String(u?.url || u);
      if (window.__panne && url.includes('/Listen/channel')) { window.__coincees += 1; return new Promise(() => {}); }
      return f(u, o);
    };
    return 1;`);
  // Une lecture pendant la panne (elle coince le canal), puis la panne cesse.
  await evaluer(`const { firebase } = await import('./js/firebase.js'); const { db, F } = await firebase();
    window.__p1 = F.getDocsFromServer(F.query(F.collection(db, 'articles'), F.where('statut', '==', 'publie'), F.limit(1))).then(() => 'ok', (e) => e.code || 'erreur');
    setTimeout(() => { window.__panne = false; }, 1500);
    return 1;`);
  await new Promise((r) => setTimeout(r, 2000));
  const res = JSON.parse(await evaluer(`const { firebase, lireDocs } = await import('./js/firebase.js'); const { db, F } = await firebase();
    const t0 = performance.now();
    const snap = await lireDocs(F.query(F.collection(db, 'articles'), F.where('statut', '==', 'publie'), F.limit(2)), 8000).catch((e) => ({ erreur: e.code || e.message }));
    return JSON.stringify({ ms: Math.round(performance.now() - t0), horsLigne: snap.horsLigne, n: snap.size, erreur: snap.erreur, coincees: window.__coincees });`));
  verifier('panne simulée : des requêtes du canal sont restées sans réponse', res.coincees > 0, JSON.stringify(res));
  verifier('lecture après la panne : réponse du serveur (canal relancé), pas la copie locale', !res.erreur && res.horsLigne === false && res.n > 0 && res.ms < 16000, JSON.stringify(res));
}
