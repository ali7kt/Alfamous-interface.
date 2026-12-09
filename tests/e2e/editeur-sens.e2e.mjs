// Essai de bout en bout (9 déc. 2026) : sens d'écriture ligne par ligne dans les éditeurs mis en forme (Notes,
// Articles) et dans la note affichée. Chaque bloc suit sa première lettre : arabe à droite, latin à gauche, même si
// le texte entier commence par une autre langue ; une ligne mixte suit sa première lettre.
export const titre = 'Éditeurs Notes et Articles : chaque ligne prend le sens de sa première lettre';
export const options = { largeur: 420 };

// Lignes d'essai : la première est arabe, pour que le sens de la zone entière (dir="auto") soit de droite à gauche.
const HTML = '<p>بسم الله الرحمن</p><p>Le texte français</p><p>Le mot كتاب dans une ligne</p><p>كتاب puis le mot livre</p>';
const ATTENDU = ['droite', 'gauche', 'gauche', 'droite'];

// Côté où s'aligne le texte de chaque bloc (droite / gauche), d'après la place du texte dans le bloc.
const COTES = `(z) => [...z.querySelectorAll(':scope > p')].map((p) => {
  const r = document.createRange(); r.selectNodeContents(p); const t = r.getBoundingClientRect(), b = p.getBoundingClientRect();
  return (b.right - t.right) < (t.left - b.left) ? 'droite' : 'gauche'; })`;
const cotesDe = (sel) => `return (${COTES})(document.querySelector(${JSON.stringify(sel)}));`;

export default async function (n) {
  const { aller, attendre, evaluer, verifier, capture, connecter, pause } = n;
  const remplir = (sel) => evaluer(`const z = document.querySelector(${JSON.stringify(sel)}); z.focus(); z.innerHTML = ${JSON.stringify(HTML)};
    z.dispatchEvent(new Event('input', { bubbles: true })); return 1;`);

  await aller('#/');
  await connecter('modo@essai.local');

  // Notes.
  await aller('#/note/nouvelle');
  await attendre("document.querySelector('#editeur[data-pret] .zone-note')", 15000);
  await remplir('.zone-note');
  await pause(200);
  let cotes = await evaluer(cotesDe('.zone-note'));
  verifier('Notes : arabe à droite, français à gauche, lignes mixtes selon leur première lettre', JSON.stringify(cotes) === JSON.stringify(ATTENDU), cotes.join(' · '));
  await capture('es1-notes');

  // Articles (niveau 2).
  await aller('#/articles/nouveau');
  await attendre("document.querySelector('.zone-ed[contenteditable]')", 15000);
  await remplir('.zone-ed[contenteditable]');
  await pause(200);
  cotes = await evaluer(cotesDe('.zone-ed[contenteditable]'));
  verifier('Articles : arabe à droite, français à gauche, lignes mixtes selon leur première lettre', JSON.stringify(cotes) === JSON.stringify(ATTENDU), cotes.join(' · '));
  await capture('es2-articles');

  // Note affichée (même règle que dans l'éditeur).
  cotes = await evaluer(`const d = document.createElement('div'); d.className = 'com-texte corps-art note-riche'; d.innerHTML = ${JSON.stringify(HTML)};
    document.querySelector('#contenu').append(d); const c = (${COTES})(d); d.remove(); return c;`);
  verifier('note affichée : même sens ligne par ligne', JSON.stringify(cotes) === JSON.stringify(ATTENDU), cotes.join(' · '));
}
