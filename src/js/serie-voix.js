// Enregistreur unique (banque de voix, docs/SONS.md § 4) : une seule fenêtre « Enregistrer ma voix », préremplie par
// ses arguments (demande de l'auteur, 2 déc. 2026 : fusion de « Enregistrer ma voix » et de « Enregistrer en série »).
// Trois modes :
//  - Libre : on tape ce qu'on lit ; langue, nature (syllabe, mot, terme) et champ facultatif se déduisent (analyserTerme).
//  - Syllabes : ◀ ▶ parcourent les 196 syllabes (lettre par lettre : a, ā, i, ī, u, ū, soukoun), 2 mots du Coran proposés.
//  - Mots du Coran : ◀ ▶ parcourent les mots, verset après verset ; le champ facultatif reçoit leurs syllabes.
// Ce que devient la prise dépend de la nature du terme :
//  - syllabe suivie de mots : la prise « syllabe … mot … mot » est découpée sur les silences (serie-voix-outils.js) ; la
//    syllabe et chaque mot partent comme des enregistrements à part ;
//  - mot ou terme : une seule prise (blancs du début et de la fin retirés).
// Fichiers WAV 16 kHz mono, nommés langue + compteur (ar_12.wav). Après l'envoi, la série passe à l'élément suivant.
import * as D from './donnees.js';
import { session, ouvrirFenetre } from './compte.js';
import { echapper, messageErreur } from './commentaires-format.js';
import { chargerVoix, publierVoix } from './banque-voix.js';
import { verifierEnregistrement, formatEnregistrement, analyserTerme, languesAudio, langueProposee, SYLLABE_MAX, MOT_MAX } from './banque-voix-outils.js';
import { lireMot } from './sons-outils.js';
import { SERIE, rangVoisin, motsDuChamp, decouper, ajusterMorceaux, reechantillonner, encoderWav, modeInitial } from './serie-voix-outils.js';
import { avis } from './avis.js';

const FREQUENCE = 16000;
const PRISE_MAX = 15; // secondes : la syllabe et deux mots, avec les silences
const ETIQUETTES = {
  syllabe: ['Syllabe ou lettre', 'Dans les mots'],
  mot: ['Mot', 'Ses syllabes'],
  terme: ['Terme ou expression', 'Note (facultatif)'],
};

// { enregistreur, morceaux, debut, minuterie, chrono } pendant une prise ; le micro reste ouvert tant que la fenêtre
// l'est (une seule autorisation demandée).
let micro = null;
let flux = null;

function couper() {
  if (micro) { clearTimeout(micro.minuterie); clearInterval(micro.chrono); if (micro.enregistreur.state === 'recording') micro.enregistreur.stop(); }
  micro = null;
  flux?.getTracks().forEach((t) => t.stop());
  flux = null;
}

// Prise (Blob) → morceaux WAV : { entiere: { blob, duree }, morceaux: [{ blob, duree }] }.
async function decouperPrise(blob, attendu) {
  const Ctx = window.AudioContext || window.webkitAudioContext;
  const ctx = new Ctx();
  try {
    const audio = await ctx.decodeAudioData(await blob.arrayBuffer());
    const ech = reechantillonner(audio.getChannelData(0), audio.sampleRate, FREQUENCE);
    const vers = (a, b) => { const x = ech.subarray(a, b); return { blob: new Blob([encoderWav(x, FREQUENCE)], { type: 'audio/wav' }), duree: Math.round((x.length / FREQUENCE) * 10) / 10 }; };
    const decoupe = ajusterMorceaux(decouper(ech, FREQUENCE), attendu);
    return { entiere: vers(0, ech.length), morceaux: decoupe.map((m) => vers(m.debut, m.fin)) };
  } finally { ctx.close?.(); }
}

// Arguments (tous facultatifs) : mode ('libre' | 'syllabes' | 'mots'), terme, facultatif, langue, depart (syllabe de
// départ), verset ('2:255', mode Mots du Coran), apres (appelée à la fermeture).
export async function fenetreSerie({ mode = null, terme = '', facultatif = null, langue = null, depart = null, verset = null, apres = null } = {}) {
  if (!session.utilisateur || session.niveau < 1) return;
  const pris = typeof MediaRecorder !== 'undefined' && navigator.mediaDevices?.getUserMedia && (window.AudioContext || window.webkitAudioContext);
  const format = pris ? formatEnregistrement((m) => MediaRecorder.isTypeSupported(m)) : null;
  const [index, mesVoix, sourates] = await Promise.all([
    D.syllabes(),
    chargerVoix({ langue: 'ar' }).then((l) => l.filter((a) => a.auteurUid === session.utilisateur.uid)).catch(() => { avis('Vos voix déjà enregistrées n’ont pas pu être lues (réseau ?) : la série les propose de nouveau.'); return []; }),
    D.sourates(),
  ]);
  const faites = new Set(mesVoix.map((a) => a.syllabe.normalize('NFC')));
  const choix = modeInitial({ mode, terme });
  let modeCourant = choix.mode;
  const debut = depart ?? choix.depart;
  let i = debut != null ? Math.max(0, SERIE.findIndex((x) => x.cle === debut)) : Math.max(0, SERIE.findIndex((x) => !faites.has(x.cle)));
  let prise = null;
  let lecteur = null;
  let analyse = analyserTerme('');
  // Mots du Coran : position (sourate, verset, rang du mot) et mots du verset en cours.
  let pos = { s: 1, v: 1, k: 0 };
  if (verset && /^\d{1,3}:\d{1,3}$/.test(verset)) { const [s, v] = verset.split(':').map(Number); pos = { s, v, k: 0 }; }
  let motsVerset = [];
  const nbVersets = [0, ...sourates.map((x) => x.versets)];
  async function chargerVerset() { motsVerset = (await D.mots(pos.s)).versets[String(pos.v)]?.map((m) => m[2].normalize('NFC')) ?? []; }
  // Mot voisin (sens = 1 ou -1), d'un verset et d'une sourate à l'autre, en sautant au besoin les mots déjà faits.
  async function motVoisin(sens, sauter) {
    const avant = { ...pos };
    for (let garde = 0; garde < 5000; garde++) {
      pos.k += sens;
      if (pos.k < 0 || pos.k >= motsVerset.length) {
        let { s, v } = pos;
        v += sens;
        if (v < 1) { s -= 1; v = nbVersets[s]; } else if (v > nbVersets[s]) { s += 1; v = 1; }
        if (s < 1 || s > 114) { pos = avant; await chargerVerset(); return; }
        pos = { s, v, k: 0 };
        await chargerVerset();
        if (sens < 0) pos.k = motsVerset.length - 1;
      }
      if (!sauter || !faites.has(motsVerset[pos.k])) return;
    }
  }
  if (modeCourant === 'mots') await chargerVerset();
  const lg = langue || langueProposee(terme);

  ouvrirFenetre(`<h2>Enregistrer ma voix</h2>
    <form data-serie class="form-voix form-serie">
      <div class="filtres serie-modes" role="group" aria-label="Que lire"><button type="button" data-serie-mode="libre">Libre</button><button type="button" data-serie-mode="syllabes">Syllabes</button><button type="button" data-serie-mode="mots">Mots du Coran</button></div>
      <div class="serie-verset" hidden><label>Verset <input name="verset" inputmode="numeric" data-sans-clavier></label><button type="button" class="btn" data-serie-act="aller">Aller</button></div>
      <div class="serie-tete">
        <button type="button" class="btn" data-serie-nav="-1" aria-label="Précédent">◀</button>
        <span class="serie-syl ar" lang="ar"></span>
        <span class="serie-rang"></span>
        <button type="button" class="btn" data-serie-nav="1" aria-label="Suivant">▶</button>
      </div>
      <label class="serie-sauter"><input type="checkbox" name="sauter" checked> Sauter ce que j'ai déjà enregistré</label>
      <div class="voix-champs">
        <label class="voix-terme"><span class="serie-l1">Ce que je lis</span> <input name="syllabe" required maxlength="${SYLLABE_MAX}" dir="auto" placeholder="بَ, بِسْمِ, ba, clavier…" data-aide="voix"></label>
        <p class="voix-nature discret" aria-live="polite"></p>
        <label class="serie-langue">Langue <select name="langue">${languesAudio().map((l) => `<option value="${l.code}"${l.code === lg ? ' selected' : ''}>${echapper(l.nom)} (${l.code})</option>`).join('')}</select></label>
        <label class="voix-mot"><span class="serie-l2">Dans les mots</span> <input name="mots" maxlength="${MOT_MAX}" dir="auto" data-aide="serie"></label>
      </div>
      <div class="voix-enreg">
        ${format ? `<button type="button" class="btn principal" data-serie-act="enregistrer">● Enregistrer</button><span class="voix-temps" aria-live="polite"></span>`
          : '<p class="form-msg">Ce navigateur ne sait pas enregistrer et découper le son (essayez Chrome, Edge, Firefox ou Safari récent).</p>'}
      </div>
      <ol class="serie-morceaux"></ol>
      <p class="form-msg" role="alert"></p>
      <div class="fenetre-bas"><span class="discret voix-signe">Public, signé « ${echapper(session.nom)} »</span>
        <button type="button" class="btn" data-fermer>Fermer</button>
        <button class="btn principal" data-serie-act="envoyer" disabled>Envoyer</button></div>
    </form>`);
  const f = document.querySelector('#fenetre');
  const form = f.querySelector('[data-serie]');
  const msg = form.querySelector('.form-msg[role="alert"]');
  const temps = form.querySelector('.voix-temps');
  const bouton = form.querySelector('[data-serie-act="enregistrer"]');
  const envoyer = form.querySelector('[data-serie-act="envoyer"]');
  const liste = form.querySelector('.serie-morceaux');
  f.addEventListener('close', () => { couper(); lecteur?.pause(); apres?.(); }, { once: true });

  // Mots proposés pour une syllabe arabe (index des syllabes), sinon rien.
  const motsProposes = (cle) => (index.cles[cle]?.mots ?? []).map((m) => m.ar).join(' ');
  // Analyse du champ ; écriture arabe → arabe ; tifinagh → kabyle ; latin → langue choisie (français si le menu était
  // sur l'arabe). Met à jour la nature, les étiquettes et, sauf s'il a été modifié à la main, le champ facultatif.
  function detecter({ remplir = true } = {}) {
    analyse = analyserTerme(form.syllabe.value, form.langue.value === 'ar' ? 'fr' : form.langue.value);
    if (analyse.langue) form.langue.value = analyse.langue;
    const [l1, l2] = ETIQUETTES[analyse.nature] ?? ['Ce que je lis', 'Dans les mots'];
    form.querySelector('.serie-l1').textContent = l1;
    form.querySelector('.serie-l2').textContent = l2;
    form.querySelector('.voix-nature').innerHTML = analyse.nature === 'syllabe' && analyse.terme !== form.syllabe.value.trim().normalize('NFC')
      ? `enregistrée comme <span lang="ar">${echapper(analyse.terme)}</span>` : '';
    if (remplir && form.mots.dataset.main !== '1') {
      form.mots.value = analyse.nature === 'syllabe' && analyse.langue === 'ar' ? motsProposes(analyse.terme) : analyse.facultatif;
    }
  }
  // Ce que la prise doit contenir : une syllabe puis ses mots, ou le seul terme.
  const etiquettes = () => (analyse.nature === 'syllabe' ? [analyse.terme, ...motsDuChamp(form.mots.value)] : [analyse.terme]);

  function reinitialiserPrise() {
    prise = null; liste.innerHTML = ''; envoyer.disabled = true; envoyer.textContent = 'Envoyer';
    msg.classList.remove('ok');
    if (bouton) bouton.textContent = '● Enregistrer';
    if (temps) temps.textContent = '';
  }

  function afficher() {
    form.querySelectorAll('[data-serie-mode]').forEach((b) => b.classList.toggle('actif', b.dataset.serieMode === modeCourant));
    const serie = modeCourant !== 'libre';
    form.querySelector('.serie-verset').hidden = modeCourant !== 'mots';
    form.querySelector('.serie-tete').hidden = !serie;
    form.querySelector('.serie-sauter').hidden = !serie;
    form.querySelector('.serie-langue').hidden = serie; // en série, l'arabe
    form.mots.dataset.main = '';
    if (modeCourant === 'mots') {
      const mot = motsVerset[pos.k] ?? '';
      form.querySelector('.serie-syl').textContent = mot;
      form.querySelector('.serie-rang').innerHTML = `${pos.s}:${pos.v} · mot ${pos.k + 1} / ${motsVerset.length}${faites.has(mot) ? ' · <b>✓ fait</b>' : ''}<br><small class="discret">${echapper(lireMot(mot))}</small>`;
      form.syllabe.value = mot;
      form.verset.value = `${pos.s}:${pos.v}`;
    } else if (modeCourant === 'syllabes') {
      const x = SERIE[i];
      form.querySelector('.serie-syl').textContent = x.cle;
      form.querySelector('.serie-rang').innerHTML = `${echapper(x.lecture)} · ${i + 1} / ${SERIE.length}${faites.has(x.cle) ? ' · <b>✓ faite</b>' : ''}<br><small class="discret">${faites.size} faite${faites.size > 1 ? 's' : ''}</small>`;
      form.syllabe.value = x.cle;
    }
    if (serie) form.langue.value = 'ar';
    detecter();
    msg.textContent = '';
    reinitialiserPrise();
  }

  function montrerMorceaux() {
    const noms = etiquettes();
    const n = prise.morceaux.length;
    const ok = n === noms.length;
    const seul = noms.length === 1;
    liste.innerHTML = (ok ? prise.morceaux : [prise.entiere]).map((m, k) => `<li><button type="button" class="voix-jouer" data-serie-jouer="${k}" aria-label="Écouter">▶</button>
      <b dir="auto">${echapper(ok ? noms[k] : 'Prise entière')}</b> <span class="discret">${String(m.duree).replace('.', ',')} s</span></li>`).join('');
    msg.textContent = ok ? '' : seul ? 'Aucune voix détectée : recommencez plus près du micro, ou envoyez la prise entière.'
      : `${n} morceau${n > 1 ? 'x' : ''} trouvé${n > 1 ? 's' : ''} au lieu de ${noms.length} : recommencez en marquant une pause d'une demi-seconde entre chaque élément, ou envoyez la prise entière comme syllabe.`;
    envoyer.textContent = ok ? (seul ? 'Envoyer' : `Envoyer (${n})`) : seul ? 'Envoyer la prise entière' : 'Envoyer la prise comme syllabe';
    envoyer.disabled = false;
  }

  form.syllabe.addEventListener('input', () => { detecter(); reinitialiserPrise(); });
  form.langue.addEventListener('change', () => detecter());
  form.mots.addEventListener('input', () => { form.mots.dataset.main = '1'; reinitialiserPrise(); });

  form.addEventListener('click', async (e) => {
    const md = e.target.closest('[data-serie-mode]');
    if (md && !micro) {
      modeCourant = md.dataset.serieMode;
      if (modeCourant === 'mots' && !motsVerset.length) await chargerVerset();
      afficher(); return;
    }
    if (e.target.closest('[data-serie-act="aller"]') && !micro) {
      const r = form.verset.value.trim().replace('.', ':');
      const [s, v] = r.split(':').map(Number);
      if (!(s >= 1 && s <= 114 && v >= 1 && v <= nbVersets[s])) { msg.textContent = `Verset introuvable : ${r}.`; return; }
      pos = { s, v, k: 0 }; await chargerVerset(); afficher(); return;
    }
    const nav = e.target.closest('[data-serie-nav]');
    if (nav && !micro) {
      if (modeCourant === 'mots') await motVoisin(Number(nav.dataset.serieNav), form.sauter.checked);
      else i = rangVoisin(i, Number(nav.dataset.serieNav), faites, form.sauter.checked);
      afficher(); return;
    }
    const j = e.target.closest('[data-serie-jouer]');
    if (j && prise) {
      lecteur?.pause();
      const m = prise.morceaux.length === etiquettes().length ? prise.morceaux[Number(j.dataset.serieJouer)] : prise.entiere;
      lecteur = new Audio(URL.createObjectURL(m.blob));
      lecteur.play().catch((err) => { if (err?.name !== 'AbortError') avis('Réécoute impossible sur cet appareil : vérifiez le volume, puis réessayez.'); });
      return;
    }
    if (e.target.closest('[data-serie-act="enregistrer"]')) {
      if (micro) { micro.enregistreur.stop(); return; }
      msg.textContent = '';
      if (!analyse.terme) { msg.textContent = 'Indiquez d\'abord ce que vous lisez.'; return; }
      try { flux = flux ?? await navigator.mediaDevices.getUserMedia({ audio: true }); } catch {
        msg.textContent = 'Micro refusé ou absent : autorisez le micro pour ce site, puis réessayez.'; return;
      }
      const enregistreur = new MediaRecorder(flux, { mimeType: format.mime });
      micro = { enregistreur, morceaux: [], debut: Date.now() };
      enregistreur.ondataavailable = (ev) => { if (ev.data.size) micro?.morceaux.push(ev.data); };
      enregistreur.onstop = async () => {
        const m = micro;
        micro = null;
        if (!m) return;
        clearTimeout(m.minuterie); clearInterval(m.chrono);
        bouton.textContent = '● Recommencer';
        temps.textContent = 'Découpage…';
        try {
          prise = await decouperPrise(new Blob(m.morceaux, { type: format.type }), etiquettes().length);
          temps.textContent = `${String(prise.entiere.duree).replace('.', ',')} s`;
          montrerMorceaux();
        } catch (err) { temps.textContent = ''; msg.textContent = `Découpage impossible : ${messageErreur(err)}`; }
      };
      enregistreur.start();
      micro.minuterie = setTimeout(() => micro?.enregistreur.stop(), PRISE_MAX * 1000);
      micro.chrono = setInterval(() => { if (micro) temps.textContent = `${Math.floor((Date.now() - micro.debut) / 1000)} s / ${PRISE_MAX} s`; }, 250);
      bouton.textContent = '■ Arrêter';
      envoyer.disabled = true; liste.innerHTML = '';
    }
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!prise || micro) return;
    const noms = etiquettes();
    const ok = prise.morceaux.length === noms.length;
    const lgue = form.langue.value;
    const facult = form.mots.value.trim().normalize('NFC');
    // Syllabe : la syllabe (ses mots en contexte), puis chaque mot comme son propre enregistrement (avec ses syllabes).
    // Mot ou terme : une seule prise, le champ facultatif tel quel (syllabes du mot, ou note).
    const envois = analyse.nature === 'syllabe'
      ? ok
        ? noms.map((nom, k) => ({ syllabe: nom, mot: k === 0 ? noms.slice(1).join(' ') : analyserTerme(nom, lgue).facultatif, nature: k === 0 ? 'syllabe' : 'mot', son: k === 0 ? analyse.son : null, ...prise.morceaux[k] }))
        : [{ syllabe: noms[0], mot: noms.slice(1).join(' '), nature: 'syllabe', son: analyse.son, ...prise.entiere }]
      : [{ syllabe: noms[0], mot: facult, nature: analyse.nature, son: null, ...(ok ? prise.morceaux[0] : prise.entiere) }];
    for (const v of envois) {
      const erreur = verifierEnregistrement({ langue: lgue, syllabe: v.syllabe, mot: v.mot, duree: v.duree, type: 'audio/wav', taille: v.blob.size });
      if (erreur) { msg.textContent = `« ${v.syllabe} » : ${erreur}`; return; }
    }
    envoyer.disabled = true; envoyer.textContent = 'Envoi…'; msg.textContent = '';
    const ids = [];
    try {
      for (const v of envois) {
        ids.push(await publierVoix({ langue: lgue, syllabe: v.syllabe, mot: v.mot, nature: v.nature, duree: Math.max(0.1, v.duree), type: 'audio/wav', son: v.son }, v.blob));
      }
    } catch (err) {
      msg.textContent = `${ids.length ? `Envoyé : ${ids.join(', ')}. ` : ''}Erreur : ${messageErreur(err)}`;
      envoyer.disabled = false; envoyer.textContent = 'Réessayer';
      return;
    }
    faites.add(noms[0].normalize('NFC'));
    let fini = false;
    if (modeCourant === 'mots') await motVoisin(1, form.sauter.checked);
    else if (modeCourant === 'syllabes') { const suivant = rangVoisin(i, 1, faites, form.sauter.checked); fini = suivant === i; i = suivant; }
    if (modeCourant === 'libre') reinitialiserPrise(); else afficher();
    msg.textContent = `Envoyé : ${ids.join(', ')}.${fini ? ' C\'était la dernière syllabe.' : ''}`;
    msg.classList.add('ok'); // réussite : couleur des messages de succès, pas celle des erreurs
  });

  // Premier affichage : en mode Libre, le terme et le champ facultatif donnés par l'appelant.
  if (modeCourant === 'libre') {
    form.syllabe.value = terme;
    afficher();
    if (facultatif != null) { form.mots.value = facultatif; form.mots.dataset.main = '1'; }
  } else afficher();
}
