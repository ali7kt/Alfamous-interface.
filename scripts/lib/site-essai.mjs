// Site d'essai reconnaissable (6 déc. 2026, demande de l'auteur) : une fois installées, l'application d'essai
// (alfamous-essai) et celle de production (alfamous-atelier) avaient le même nom, la même icône et le même titre.
// À la construction pour l'essai (npm run construire -- --projet essai), on marque dist/ :
//  - manifeste : nom « Alfamous ESSAI », couleur rouge, icônes avec un bandeau « ESSAI » (src/img/essai/) ;
//  - index.html : <html data-site="essai">, titre préfixé, couleur rouge, icônes d'essai, pastille « ESSAI » au logo.
// Le titre de chaque page (document.title) est préfixé dans l'application (src/js/site.js).
// La production n'est jamais touchée.
export const COULEUR_ESSAI = '#c62828';
export const NOM_ESSAI = 'Alfamous ESSAI';

export function marquerManifeste(json) {
  const m = JSON.parse(json);
  m.name = m.name.replace(/^Alfamous\b/, NOM_ESSAI);
  m.short_name = NOM_ESSAI;
  m.theme_color = COULEUR_ESSAI;
  m.icons = m.icons.map((i) => ({ ...i, src: i.src.replace(/^img\//, 'img/essai/') }));
  return JSON.stringify(m, null, 2) + '\n';
}

export function marquerIndex(html) {
  const remplacer = (texte, motif, par) => {
    if (!motif.test(texte)) throw new Error(`site d'essai : motif introuvable dans index.html (${motif})`);
    return texte.replace(motif, par);
  };
  let h = html;
  h = remplacer(h, /<html lang="fr">/, '<html lang="fr" data-site="essai">');
  h = remplacer(h, /<title>/, '<title>ESSAI · ');
  h = remplacer(h, /(<meta name="theme-color" content=")[^"]*/, `$1${COULEUR_ESSAI}`);
  h = remplacer(h, /(<link rel="icon"[^>]*href=")img\//, '$1img/essai/');
  h = remplacer(h, /(<link rel="apple-touch-icon"[^>]*href=")img\//, '$1img/essai/');
  h = remplacer(h, /(<img class="logo-image" src=")img\//, '$1img/essai/');
  h = remplacer(h, /(<span class="logo-sous">[^<]*<\/span><\/span>)/, '$1<span class="badge-essai" title="Site d\'essai (alfamous-essai), pas la production">ESSAI</span>');
  return h;
}
