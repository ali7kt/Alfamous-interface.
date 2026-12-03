// Onglet Sons (chantier 2, docs/SONS.md) : #/sons (liste filtrée des sons) et #/sons/<son>[?v=<voyelle>] (fiche).
// Les fiches viennent de sons-donnees.js ; les nombres et premiers exemples du Coran de donnees/syllabes.json ;
// « Plus d'exemples » parcourt le mot à mot (donnees/mots) sourate par sourate. Les commentaires d'un son sont des
// commentaires de type « son » (clé = identifiant du son), avec le même code que ceux des versets et du lexique.
// Voix (chantier 4) : 🔊 sur chaque syllabe (la voix d'un membre si elle existe, sinon la voix de l'appareil),
// 🎙 pour enregistrer la sienne, et la liste « Voix des membres » de ce son (banque-voix.js).
import * as D from './donnees.js';
import { echapper, messageErreur } from './commentaires-format.js';
import { compteFiltre } from './aides.js';
import { afficherCommentaires } from './commentaires.js';
import { SONS, LANGUES, VOYELLES_AR } from './sons-donnees.js';
import {
  SON_PAR_ID, filtrerSons, syllabesDuSon, motDecoupe, occurrencesDansSourate, lettresFrancaisesDuSon, fiche,
} from './sons-outils.js';
import { vueClavierParlant, ICONE_PARLANT, dire } from './clavier-parlant.js';
import { session } from './compte.js';
import { chargerVoix, jouer, arreterVoix, fenetreEnregistrer, supprimerVoix, ligneVoix, cleVoix } from './banque-voix.js';
import { indexerVoix } from './banque-voix-outils.js';
import { normaliserArabe } from './arabe.js';
import { fenetreSerie } from './serie-voix.js';

export const lienSon = (id, v = null) => `#/sons/${encodeURIComponent(id)}${v ? `?v=${v}` : ''}`;
const nombre = (n) => n.toLocaleString('fr-CA');
const ar = (t) => `<span class="ar" lang="ar">${echapper(t)}</span>`;
const vide = '<span class="discret">—</span>';
const lettreDe = (son) => (son.arabe === false ? son.fr ?? son.id : son.ar);
const NOM_VOYELLE = Object.fromEntries(VOYELLES_AR.map((v) => [v.code, v.nom]));

// ---------- Liste ----------
let saisie = '';
let groupe = 'tous';

async function vueListe(contenu) {
  contenu.innerHTML = '<p class="message">Chargement des sons…</p>';
  const index = await D.syllabes();
  const totaux = Object.fromEntries(SONS.map((s) => [s.id, syllabesDuSon(s.id, index).total]));
  contenu.innerHTML = `<div class="titre"><h1>Sons</h1><span class="resume">${SONS.length} lettres (${SONS.filter((s) => s.arabe !== false).length} de l'alphabet coranique + ${SONS.filter((s) => s.arabe === false).length} d'autres langues) · ${Object.keys(index.cles).length} syllabes (sons) du Coran · ${nombre(index.syllabes)} syllabes prononcées</span></div>
    <p class="sons-intro">Une syllabe = une lettre suivie de fatha (a), kasra (i), damma (ou) ou soukoun. Chaque son relie ses écritures :
      arabe, translittération, français, anglais, kabyle et tifinagh.</p>
    <div class="barre-outils">
      <input id="filtre-sons" class="filtre-lexique" type="search" dir="auto" autocomplete="off" spellcheck="false" data-aide="filtre-sons"
        placeholder="ح, ḥ, ħ, ⵃ, kh, ba, bou, clavier…" value="${echapper(saisie)}" aria-label="Chercher un son">
      <a class="btn bouton-parlant" href="#/apprendre"><span aria-hidden="true">🎒</span><span>Apprendre à lire</span></a>
      <a class="btn bouton-parlant" href="#/sons/clavier">${ICONE_PARLANT}<span>Clavier parlant</span></a>
      ${membre() ? '<button type="button" class="btn bouton-parlant" data-sons="serie" title="Les 196 syllabes, les mots du Coran, ou ce que vous voulez">🎙 Enregistrer ma voix</button>' : ''}
    </div>
    <div class="barre-outils"><div class="filtres">${[['tous', 'Tous'], ['arabe', 'Sons de l\'arabe'], ['autres', 'Absents de l\'arabe']]
      .map(([k, l]) => `<button type="button" data-filtre-sons="${k}" class="${groupe === k ? 'actif' : ''}">${l}</button>`).join('')}</div></div>
    <div class="sons-grille" id="sons-grille"></div>`;

  const dessiner = () => {
    let liste = filtrerSons(saisie);
    if (groupe === 'arabe') liste = liste.filter((x) => SON_PAR_ID[x.son].arabe !== false);
    else if (groupe === 'autres') liste = liste.filter((x) => SON_PAR_ID[x.son].arabe === false);
    compteFiltre(contenu.querySelector('#filtre-sons'), liste.length, SONS.length);
    contenu.querySelector('#sons-grille').innerHTML = liste.map(({ son: id, voyelle }) => {
      const son = SON_PAR_ID[id];
      const etranger = son.arabe === false;
      const syl = voyelle ? syllabesDuSon(id, index).lignes.find((l) => l.v === voyelle && !l.long) : null;
      return `<a class="son-carte" href="${lienSon(id, voyelle)}">
        <span class="son-lettre${etranger ? '' : ' ar'}" ${etranger ? '' : 'lang="ar"'}>${echapper(lettreDe(son))}</span>
        <span class="son-nom"><b>${echapper(id)}</b> ${echapper(son.nomFr)}${etranger ? ' <span class="etiquette">absent de l\'arabe</span>' : ''}</span>
        <span class="son-ecritures">${[son.fr, son.kab, son.tfng].filter(Boolean).map((g, i) => `<span${i === 2 ? ' class="tf"' : ''}>${echapper(g)}</span>`).join(' · ')}${etranger ? ` · ≈ ${ar(son.arApprox)}` : ''}</span>
        ${syl ? `<span class="son-syl">${ar(syl.cle)} ${echapper(syl.din)} · ${nombre(syl.n)} fois</span>` : ''}
        <span class="son-nb">${etranger ? '' : `${nombre(totaux[id])} syllabes`}</span></a>`;
    }).join('') || '<p class="vide">Aucun son ne correspond.</p>';
  };
  dessiner();
  const champ = contenu.querySelector('#filtre-sons');
  champ.addEventListener('input', () => { saisie = champ.value; dessiner(); });
  contenu.querySelectorAll('[data-filtre-sons]').forEach((b) => b.addEventListener('click', () => {
    groupe = b.dataset.filtreSons;
    contenu.querySelectorAll('[data-filtre-sons]').forEach((x) => x.classList.toggle('actif', x === b));
    dessiner();
  }));
}

// ---------- Fiche d'un son ----------

// Un mot du Coran, la syllabe cherchée surlignée, avec sa lecture et sa référence. Le clic cherche ce mot dans tout le
// Coran, et la liste des versets s'ouvre sur celui-ci (#/q/m:…?v=s:v, demande de l'auteur du 2 déc. 2026).
function exempleHtml(ref, mot, cle) {
  const d = motDecoupe(mot, cle);
  const arabe = d.map((x) => (x.cible && x.ar ? `<mark>${echapper(x.ar)}</mark>` : echapper(x.ar))).join('');
  const lecture = d.filter((x) => x.din).map((x) => (x.cible ? `<b>${echapper(x.din)}</b>` : echapper(x.din))).join('·');
  const [s, v] = ref.split(':');
  const recherche = `#/q/${encodeURIComponent(`m:${normaliserArabe(mot)}`)}?v=${s}:${v}`;
  return `<a class="son-ex" href="${recherche}" title="Chercher ce mot ; la liste s'ouvre sur ${s}:${v}"><span class="ar" lang="ar">${arabe}</span><small>${lecture}</small><small class="discret">${s}:${v}</small></a>`;
}

// ---------- Navigateur de mots (un mot à la fois sous chaque syllabe) ----------
// Mots chargés à la demande, dans l'ordre du Coran : d'abord les exemples de l'index, puis une sourate à la fois.
// clé de syllabe → { mots: [{ ref, mot }], vus: Set(ref), sourate (suivante à lire), reste: [à ajouter], fini }
const listes = new Map();

async function listeMots(cle, exemples) {
  if (listes.has(cle)) return listes.get(cle);
  const etat = { mots: [], vus: new Set(), sourate: 1, reste: [], fini: false };
  for (const ref of exemples) {
    const [s, v, m] = ref.split(':');
    const mot = (await D.mots(Number(s))).versets[v]?.[Number(m) - 1]?.[2];
    if (mot) { etat.mots.push({ ref, mot }); etat.vus.add(ref); }
  }
  listes.set(cle, etat);
  return etat;
}

// Charge jusqu'à avoir le mot de rang k (ou la fin du Coran).
async function chargerJusqua(cle, etat, k) {
  while (etat.mots.length <= k && !etat.fini) {
    if (!etat.reste.length) {
      if (etat.sourate > 114) { etat.fini = true; break; }
      etat.reste = occurrencesDansSourate(await D.mots(etat.sourate), cle);
      etat.sourate++;
      continue;
    }
    const o = etat.reste.shift();
    if (!etat.vus.has(o.ref)) { etat.vus.add(o.ref); etat.mots.push(o); }
  }
}

async function afficherMot(ligne, k, index) {
  const cle = ligne.dataset.cle;
  const total = index.cles[cle]?.nm ?? index.cles[cle]?.n ?? 0; // n : index d'avant nm (cache)
  const nav = ligne.querySelector('.son-mots');
  if (!nav || !total) return;
  nav.classList.add('charge');
  try {
    const etat = await listeMots(cle, index.cles[cle]?.ex ?? []);
    await chargerJusqua(cle, etat, k);
    const i = Math.max(0, Math.min(k, etat.mots.length - 1));
    const { ref, mot } = etat.mots[i] ?? {};
    if (!mot) return;
    nav.dataset.k = String(i);
    nav.querySelector('.son-mot-zone').innerHTML = exempleHtml(ref, mot, cle);
    nav.querySelector('.son-mot-rang').textContent = `${nombre(i + 1)} / ${nombre(total)}`;
    nav.querySelector('[data-sons="mot-prec"]').disabled = i === 0;
    nav.querySelector('[data-sons="mot-suiv"]').disabled = i + 1 >= total || (etat.fini && i + 1 >= etat.mots.length);
    nav.querySelectorAll('[data-terme-act]').forEach((b) => { b.dataset.terme = mot; b.setAttribute('aria-label', `${b.dataset.termeAct === 'ecouter' ? 'Écouter' : 'Enregistrer'} ${mot}`); });
  } catch (e) {
    nav.querySelector('.son-mot-zone').innerHTML = `<span class="discret">Mots indisponibles : ${echapper(messageErreur(e))}</span>`;
  } finally { nav.classList.remove('charge'); }
}

let indexFiche = null;
function blocSyllabes(son, index, voyelle) {
  indexFiche = index;
  const { lignes, total } = syllabesDuSon(son.id, index);
  return `<section class="bloc"><h2>Syllabes dans le Coran <small>${nombre(total)} au total</small></h2>
    <div class="son-syllabes">${lignes.map((l) => {
      const actif = voyelle && l.v === voyelle && !l.long;
      const nm = index.cles[l.cle]?.nm ?? l.n;
      return `<div class="son-syllabe${actif ? ' actif' : ''}" data-cle="${echapper(l.cle)}" data-n="${l.n}" id="syl-${l.v}${l.long ? 'l' : ''}">
        <div class="son-syl-tete"><span class="ar" lang="ar">${echapper(l.cle)}</span>
          <span><b>${echapper(l.din)}</b>${l.fr !== l.din ? ` · ${echapper(l.fr)}` : ''}${l.tfng ? ` · <span class="tf">${echapper(l.tfng)}</span>` : ''}</span>
          <span class="discret">${l.v === '0' ? 'soukoun' : `${NOM_VOYELLE[l.v]}${l.long ? ' longue' : ''}`}</span>
          <span class="son-syl-nb">${nombre(l.n)} fois</span>
          <span class="son-syl-voix"><button type="button" class="voix-jouer" data-sons="ecouter" title="Écouter" aria-label="Écouter ${echapper(l.cle)}">🔊</button>${membre() ? `<button type="button" class="voix-jouer" data-sons="enregistrer" title="Enregistrer ma voix" aria-label="Enregistrer ma voix pour ${echapper(l.cle)}">🎙</button>` : ''}<small class="discret" data-nb-voix></small></span></div>
        ${nm ? `<div class="son-mots" data-k="0">
          <button type="button" class="btn" data-sons="mot-prec" aria-label="Mot précédent" disabled>◀</button>
          <span class="son-mot-zone"><span class="discret">…</span></span>
          <button type="button" class="btn" data-sons="mot-suiv" aria-label="Mot suivant">▶</button>
          <span class="son-mot-actions"><span class="son-mot-rang discret">1 / ${nombre(nm)}</span>
            <button type="button" class="voix-jouer" data-terme-act="ecouter" data-langue="ar" data-terme="" title="Écouter le mot">🔊</button>${membre() ? '<button type="button" class="voix-jouer" data-terme-act="enregistrer" data-terme="" title="Enregistrer ce mot">🎙</button>' : ''}</span>
        </div>` : ''}
      </div>`;
    }).join('')}</div>
    <p class="legende">◀ ▶ : les mots du Coran qui contiennent la syllabe ; le clic sur un mot le cherche dans tout le Coran et ouvre la liste sur son verset. Shadda = lettre doublée (soukoun puis voyelle) ; tanwin = voyelle puis n.</p></section>`;
}

// Premier mot de chaque syllabe (les mots de l'index sont lus une sourate à la fois).
async function remplirExemples(contenu) {
  await Promise.all([...contenu.querySelectorAll('.son-syllabe')].map((ligne) => afficherMot(ligne, 0, indexFiche)));
}

// ---------- Voix ----------
const membre = () => !!session.utilisateur && session.niveau >= 1;
let voixFiche = { son: null, liste: [], index: new Map() };

function blocVoix(son) {
  const invite = session.utilisateur
    ? (membre() ? '' : '<p class="aide">Vérifiez votre courriel pour enregistrer votre voix.</p>')
    : '<p class="aide"><button type="button" class="lien-bouton" data-compte="connexion">Connectez-vous</button> pour enregistrer votre voix.</p>';
  return `<section class="bloc" id="voix-son"><h2>Voix des membres <small data-voix-total>…</small></h2>
    <ul class="voix-liste"></ul>
    ${membre() ? '<div class="app-barre"><button type="button" class="btn" data-sons="enregistrer-libre" title="Les syllabes de cette lettre et leurs mots, puis la suite">🎙 Enregistrer ma voix</button></div>' : invite}
    <p class="legende">Chaque enregistrement porte le nom de sa langue et un numéro (fr_1, ar_12…). La voix de l'appareil sert quand aucun membre n'a encore enregistré.</p></section>`;
}

async function remplirVoix(contenu, son) {
  const zone = contenu.querySelector('#voix-son');
  if (!zone) return;
  try {
    const liste = await chargerVoix({ son: son.id });
    voixFiche = { son: son.id, liste, index: indexerVoix(liste) };
  } catch (e) {
    zone.querySelector('[data-voix-total]').textContent = '';
    zone.querySelector('.voix-liste').innerHTML = `<li class="aide">Voix indisponibles : ${echapper(messageErreur(e))}</li>`;
    return;
  }
  const { liste, index } = voixFiche;
  zone.querySelector('[data-voix-total]').textContent = liste.length ? `${liste.length} enregistrement${liste.length > 1 ? 's' : ''}` : '';
  zone.querySelector('.voix-liste').innerHTML = liste.length
    ? [...index.values()].flat().map(ligneVoix).join('')
    : '<li class="aide">Aucun enregistrement pour l\'instant.</li>';
  contenu.querySelectorAll('.son-syllabe').forEach((ligne) => {
    const n = index.get(cleVoix('ar', ligne.dataset.cle))?.length ?? 0;
    ligne.querySelector('[data-nb-voix]').textContent = n ? `${n} voix` : '';
  });
}

// 🔊 d'une syllabe : la première voix d'un membre pour cette syllabe, sinon la voix de l'appareil.
async function ecouter(ligne) {
  arreterVoix();
  const cle = ligne.dataset.cle;
  const a = voixFiche.index.get(cleVoix('ar', cle))?.[0];
  if (a) { try { await jouer(a); return; } catch { /* fichier injoignable : voix de l'appareil */ } }
  dire(cle, 'ar');
}

function apresEnregistrement() {
  const contenu = document.querySelector('#voix-son')?.closest('main, #contenu') ?? document;
  const son = SON_PAR_ID[voixFiche.son];
  if (son) remplirVoix(contenu, son);
}

async function actionVoix(b) {
  const li = b.closest('[data-voix-id]');
  const a = voixFiche.liste.find((x) => x.id === li?.dataset.voixId);
  if (!a) return;
  if (b.dataset.voix === 'jouer') { arreterVoix(); jouer(a).catch(() => {}); return; }
  if (b.dataset.voix === 'supprimer') {
    // Deux clics : le premier demande confirmation (3 secondes).
    if (b.dataset.confirmer !== '1') {
      b.dataset.confirmer = '1'; b.textContent = 'Confirmer la suppression';
      setTimeout(() => { if (b.isConnected) { b.dataset.confirmer = ''; b.textContent = 'Supprimer'; } }, 3000);
      return;
    }
    b.disabled = true;
    try { await supprimerVoix(a); apresEnregistrement(); } catch (e) { b.disabled = false; b.textContent = `Erreur : ${messageErreur(e)}`; }
  }
}

function blocLangues(son) {
  const emprunts = (son.emprunts || []).map((x) => `<li><b>${echapper(LANGUES[x.langue] ?? x.langue)}</b> ${echapper(x.g)} — ${echapper(x.mot)}</li>`).join('');
  const exemples = Object.entries(son.exemples || {}).map(([l, m]) => `<li><b>${echapper(LANGUES[l] ?? l)}</b> ${echapper(m)}</li>`).join('');
  const voisins = (son.variantes || []).filter((v) => SON_PAR_ID[v]).map((v) => {
    const s = SON_PAR_ID[v];
    return `<a class="puce-son" href="${lienSon(v)}"><span class="${s.arabe === false ? '' : 'ar'}">${echapper(lettreDe(s))}</span> ${echapper(v)}</a>`;
  }).join('');
  const lettres = lettresFrancaisesDuSon(son.id).map((l) => {
    const f = fiche(l, 'fr');
    const lignes = f.lignes.filter((x) => x.son === son.id);
    return `<div class="son-fr"><h3>${echapper(f.titre.split(' — ')[0])} <span class="discret">« ${echapper(f.titre.match(/« (.+?) »/)?.[1] ?? '')} »</span></h3>
      ${lignes.length ? `<ul>${lignes.map((x) => `<li><b>${echapper(x.syllabe)}</b> <span class="discret">${x.exact ? '=' : '≈'}</span> ${ar(x.ar)} ${echapper(x.din)} · ${echapper(x.mot)}${x.emoji ? ` ${x.emoji}` : ''}</li>`).join('')}</ul>` : ''}
      ${f.note ? `<p class="legende">${echapper(f.note)}</p>` : ''}</div>`;
  }).join('');
  return `<section class="bloc"><h2>Dans les autres langues</h2>
    <div class="son-infos">
      ${emprunts ? `<div><h3>Langues qui ont ce son</h3><ul>${emprunts}</ul></div>` : ''}
      ${exemples ? `<div><h3>Mots-exemples</h3><ul>${exemples}</ul></div>` : ''}
      ${voisins ? `<div><h3>Sons voisins</h3><p class="son-voisins">${voisins}</p></div>` : ''}
    </div>
    ${lettres ? `<h3 class="son-sous-titre">Lettres du français</h3><div class="son-lettres-fr">${lettres}</div>` : ''}</section>`;
}

async function vueFiche(contenu, id, voyelle) {
  const son = SON_PAR_ID[id];
  if (!son) { contenu.innerHTML = `<a class="retour" href="#/sons" data-retour>← Tous les sons</a><p class="message">Son inconnu : « ${echapper(id)} ».</p>`; return; }
  const etranger = son.arabe === false;
  document.title = `${etranger ? son.id : `${son.ar} ${son.nom}`} — Sons — Alfamous`;
  const index = await D.syllabes();
  const graphies = [['API', `[${son.api}]`], ['translitt.', son.id], ['français', son.fr], ['anglais', son.en], ['kabyle', son.kab], ['tifinagh', son.tfng]]
    .map(([k, v]) => `<div><dt>${k}</dt><dd${k === 'tifinagh' ? ' class="tf"' : ''}>${v ? echapper(v) : vide}</dd></div>`).join('');
  contenu.innerHTML = `<a class="retour" href="#/sons" data-retour>← Tous les sons</a>
    <section class="entree-tete son-tete">
      <div class="son-tete-haut">
        <span class="son-grande${etranger ? '' : ' ar'}" ${etranger ? '' : 'lang="ar"'}>${echapper(lettreDe(son))}</span>
        <div><h1>${etranger ? echapper(son.id) : `${ar(son.nomAr)} ${echapper(son.nom)}`}</h1>
          <p class="aide">se dit « ${echapper(son.nomFr)} »${son.arAussi ? ` · aussi écrit ${ar(son.arAussi.join(' '))}` : ''}
            ${etranger ? ` · absent de l'arabe : ≈ ${ar(son.arApprox)}${son.arEtendu ? `, lettre ajoutée par d'autres langues : ${ar(son.arEtendu)}` : ''}` : ''}</p></div>
      </div>
      <dl class="son-graphies">${graphies}</dl>
      ${son.note ? `<p class="rappel">${echapper(son.note)}</p>` : ''}
    </section>
    ${etranger ? '' : blocSyllabes(son, index, voyelle)}
    ${blocVoix(son)}
    ${blocLangues(son)}
    <div class="lexique bloc"><section class="commentaires" data-com-type="son" data-com-cle="${echapper(son.id)}" data-forum="non"><p class="aide">Chargement…</p></section></div>`;
  listes.clear(); // mots rechargés à chaque fiche
  const actif = contenu.querySelector('.son-syllabe.actif');
  await Promise.all([
    remplirExemples(contenu).catch(() => { /* mot à mot injoignable : les références restent */ }),
    remplirVoix(contenu, son),
    afficherCommentaires(contenu.querySelector('.commentaires')),
  ]);
  // Après le retour en haut de page du routeur.
  if (actif) setTimeout(() => actif.scrollIntoView({ block: 'center' }), 0);
}

// ---------- Routage ----------
export async function routeSons(contenu) {
  const [chemin, qs] = location.hash.split('?');
  const m = chemin.match(/^#\/sons(?:\/(.+))?$/);
  if (!m) return false;
  try {
    if (m[1] === 'clavier') await vueClavierParlant(contenu);
    // Anciennes adresses : Apprendre est un onglet (#/apprendre) depuis le 3 déc. 2026.
    else if (m[1] === 'apprendre' || m[1]?.startsWith('apprendre/')) location.replace(location.hash.replace('#/sons/apprendre', '#/apprendre'));
    else if (m[1]) await vueFiche(contenu, decodeURIComponent(m[1]), new URLSearchParams(qs || '').get('v'));
    else { document.title = 'Sons — Alfamous'; await vueListe(contenu); }
  } catch (e) {
    contenu.innerHTML = `<p class="message erreur">Sons indisponibles : ${echapper(messageErreur(e))}</p>`;
  }
  return true;
}

export function initSons() {
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-sons]');
    if (b?.dataset.sons === 'mot-prec' || b?.dataset.sons === 'mot-suiv') {
      const ligne = b.closest('.son-syllabe');
      const k = Number(ligne.querySelector('.son-mots').dataset.k) + (b.dataset.sons === 'mot-suiv' ? 1 : -1);
      afficherMot(ligne, k, indexFiche);
    }
    else if (b?.dataset.sons === 'ecouter') ecouter(b.closest('.son-syllabe'));
    // Un seul enregistreur, prérempli : une syllabe ouvre le mode Syllabes sur elle, avec ses mots proposés.
    else if (b?.dataset.sons === 'enregistrer') fenetreEnregistrer({ syllabe: b.closest('.son-syllabe').dataset.cle, apres: apresEnregistrement });
    else if (b?.dataset.sons === 'serie') fenetreSerie({ apres: null });
    else if (b?.dataset.sons === 'enregistrer-libre') {
      // Fiche d'une lettre arabe : sa 1re syllabe (fatha) ; son étranger à l'arabe : mode Libre sur sa lettre.
      const son = SON_PAR_ID[voixFiche.son];
      fenetreEnregistrer({ syllabe: son?.arabe === false ? son.fr ?? son.id : `${son?.ar ?? ''}َ`, apres: apresEnregistrement });
    }
    const v = e.target.closest('#voix-son [data-voix]');
    if (v) actionVoix(v);
  });
}
