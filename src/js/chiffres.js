// Chiffres arabes (٠-٩) et persans (۰-۹) → 0-9, à la frappe et au collage, dans les champs de texte (9 déc. 2026) :
// les renvois (3:14), les filtres et la recherche ne reconnaissent que les chiffres latins.
const AUTRES_CHIFFRES = /[٠-٩۰-۹]/g;

// Même longueur avant et après : la place du curseur reste valable.
export const chiffresLatins = (texte) => String(texte ?? '').replace(AUTRES_CHIFFRES, (c) => String(c.charCodeAt(0) & 15));
export const aDesChiffresArabes = (texte) => /[٠-٩۰-۹]/.test(texte || '');

// Champs convertis : texte seulement (jamais mot de passe, courriel, adresse), ni code HTML ni dossier pour Claude
// (zones de texte sans correcteur).
function convertible(el) {
  if (el?.tagName === 'TEXTAREA') return el.getAttribute('spellcheck') !== 'false';
  return el?.tagName === 'INPUT' && ['text', 'search'].includes(el.type);
}

export function convertirChamp(champ) {
  if (!convertible(champ) || !aDesChiffresArabes(champ.value)) return false;
  const { selectionStart, selectionEnd } = champ;
  champ.value = chiffresLatins(champ.value);
  if (document.activeElement === champ) champ.setSelectionRange(selectionStart, selectionEnd);
  return true;
}

// À la descente (capture) : les écrans qui écoutent « input » lisent déjà le texte converti.
export function initChiffres() {
  document.addEventListener('input', (e) => { if (!e.isComposing) convertirChamp(e.target); }, true);
  document.addEventListener('compositionend', (e) => {
    if (convertirChamp(e.target)) e.target.dispatchEvent(new Event('input', { bubbles: true }));
  }, true);
  // Éditeurs mis en forme : seulement ce qui est tapé ou collé (le texte déjà écrit n'est pas touché).
  document.addEventListener('beforeinput', (e) => {
    if (!e.target?.isContentEditable || e.inputType !== 'insertText' || !aDesChiffresArabes(e.data)) return;
    e.preventDefault();
    document.execCommand('insertText', false, chiffresLatins(e.data));
  }, true);
}
