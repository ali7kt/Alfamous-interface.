# Sons — cadrage (1er déc. 2026)

Idée de l'auteur : un onglet consacré aux **sons du Coran**, relié à une banque de sons de toutes les langues, avec un
**clavier parlant** et un parcours pour **apprendre l'arabe**. Le travail est découpé en chantiers :

| # | Chantier | Branche | État |
| --- | --- | --- | --- |
| 1 | Fiches des sons, découpage du Coran en syllabes, recherche | `sons/fiches` | en production (1er déc. 2026) |
| 2 | Onglet **Sons** (`#/sons`) : liste, filtre de recherche, fiche, exemples du Coran, commentaires | `sons/onglet` | en production (1er déc. 2026) |
| 3 | **Clavier parlant** : mode muet / parlant, insertion des fiches, lecture surlignée, voix IA | `sons/clavier-parlant` | en production (1er déc. 2026) |
| 4 | **Banque de voix** : enregistrement, nommage, Storage, règles, choix voix IA / humaine | `sons/banque-voix` | en production (1er déc. 2026) |
| 5 | **Apprendre** : alphabet, voyelles, syllabes, Al-Fatiha syllabée, suivi de lecture | `sons/apprendre` | en production (1er déc. 2026) |

## 1. Décisions de l'auteur (1er déc. 2026)

1. **Un son est le pivot** entre toutes les écritures : lettre arabe, tifinagh, kabyle latin, français, anglais,
   alphabet phonétique international (API) et translittération savante (DIN 31635, celle des données du Coran).
   On trouve la fiche par n'importe laquelle de ces écritures.
2. **Syllabe** = une lettre + fatha (a), kasra (i), damma (u) ou soukoun. La damma se lit « ou » ; « o » est une variante.
3. **Shadda** = la lettre doublée : la lettre avec soukoun, puis la lettre avec sa voyelle (رَبِّ → ra·b·bi).
4. **Tanwin** = la voyelle, puis un n avec soukoun (كِتَابٌ → ki·tā·bu·n).
5. **Voyelle longue** = forme dérivée de la brève (بَا = bā, dérivée de بَ = ba).
6. **Hamza** : un seul son ʾ, quel que soit son support (أ إ ؤ ئ ء).
7. Langues de départ : arabe, français, anglais, kabyle latin et tifinagh ; les autres viendront au fil de l'eau
   (les emprunts citent déjà l'allemand, l'espagnol, le grec, le maltais…).
8. Nom de l'onglet : **Sons**.

## 2. Découpage du Coran en syllabes (`syllabes()`, `src/js/sons-outils.js`)

Règles d'écriture (texte uthmani de tanzil.net) en plus des décisions ci-dessus :

| Écrit | Traitement | Exemple |
| --- | --- | --- |
| ا ى après fatha, و après damma, ي ى après kasra, sans signe | allongent la syllabe d'avant | قَالُوا۟ → qā·lū ; فِى → fī |
| alif suscrit ٰ (même porté par و ou ى), petit waw ۥ, petit ya ۦ | allongent la syllabe | ٱلصَّلَوٰةَ → ṣ·ṣa·lā·ta ; لَهُۥ → la·hū |
| madda ٓ | allongement plus long (drapeau `madda`) | جَآءَ → ǧā·ʾa |
| ٱ (alif de liaison) | « liaison » : muet dans la lecture continue | |
| lettre au petit zéro ۟, alif après tanwin | « muette » | كَفَرُوا۟, عَلِيمًا |
| consonne sans signe suivie d'une shadda | « assimilée » (lām solaire, idġām dans le mot) | ٱلشَّمْسِ → š·ša·m·si |
| autre consonne sans signe | syllabe avec soukoun, drapeau `cache` (nūn ou mīm nasalisé) | مِن → mi·n |
| و ou ي sans signe après fatha | diphtongue : consonne avec soukoun | عَصَوا۟ → ʿa·ṣa·w |
| petit mīm ۢ (iqlāb) | le n se dit m | سَمِيعٌۢ → sa·mī·ʿu·m |
| ة | t | |
| nom divin | le ā non écrit est rétabli | ٱللَّهِ → l·lā·hi |
| mot sans voyelle (الٓمٓ) | lettres épelées par leur nom | alif·lām·mīm |

Résultat sur les 77 399 mots (`npm run syllabes` → `donnees/syllabes.json`, 20 ko) : **290 659 syllabes prononcées,
196 syllabes distinctes = 28 sons × 7 formes** (a, i, u, soukoun, ā, ī, ū). Toutes existent dans le Coran ; la plus
fréquente est نْ (14 364), la plus rare غِي (21). Lettres non prononcées : 13 481 liaisons, 7 147 muettes,
5 326 assimilées, 77 lettres épelées. On ne stocke pas les syllabes une à une : l'index garde le nombre et les
5 premiers exemples (`s:v:m`) de chaque syllabe ; la fiche découpe les mots à la volée.

Limites connues : le découpage se fait mot par mot (l'assimilation d'un mot sur le suivant n'est pas vue) ; les
règles fines de tajwīd (durées du madd, qalqala…) ne sont pas codées ; quelques graphies uniques (وَجِا۟ىٓءَ 39:69,
مَجْر-ىٰهَا 11:41) donnent une lettre muette de trop.

## 3. Fiches (`src/js/sons-donnees.js`)

- **35 sons** : les 28 de l'arabe, et 7 sons étrangers à l'arabe (p, v, g, j de « jour », tch, gn, ng) avec la
  lettre arabe la plus proche (≈) et la lettre ajoutée par d'autres langues (پ ڤ ڨ ژ چ).
- Pour chaque son : graphies (API, DIN, arabe, français, anglais, kabyle, tifinagh), nom de la lettre arabe,
  **emprunts** (langues qui ont ce son : maltais ħ pour ح, allemand ch pour خ, anglais th pour ث et ذ, anglais h
  pour ه…), mots-exemples, **variantes** (sons voisins : b ↔ p ↔ v ↔ f), note.
- **Lettres du français** : nom prononcé (« bé ») et syllabes avec un mot-exemple ; chaque syllabe a son
  équivalent arabe, exact ou approchant (≈) : bo ≈ بُ, bè ≈ بَ 🐑.
- **Fiche d'une touche** (`fiche(touche, langue, index)`) en arabe (7 formes et exemples du Coran), français,
  kabyle latin ou tifinagh ; `ficheTexte()` la met en lignes pour le tableau du clavier parlant.
- **Recherche** (`chercherSons`) : « ḥ », « ح », « ħ », « ⵃ », « kh », « ba », « bā », « bou », « clavier »…
- Les exemples kabyles sont à vérifier par l'auteur (champ `aVerifier`).

## 4. Banque de voix (chantier 4)

- **Où** : fiche d'un son (`#/sons/<son>`) : 🔊 sur chaque syllabe (la voix d'un membre s'il y en a une, sinon la
  voix de l'appareil), 🎙 pour enregistrer cette syllabe, section « Voix des membres » (écouter, supprimer la sienne),
  bouton « Enregistrer ma voix » (syllabe libre, n'importe quelle langue). Clavier parlant : option « Voix des membres
  quand il y en a » (la voix de l'appareil reste celle par défaut).
- **Enregistrer** (membre au courriel vérifié) : langue, syllabe ou lettre, mot-exemple facultatif (« k comme dans
  clavier »), 10 secondes au plus, écoute avant l'envoi, « Recommencer ». Format donné par le navigateur : webm
  (Chrome, Edge, Firefox) ou m4a (Safari).
- **Nommage** : code de la langue + compteur (`fr_1.webm`, `kab_3.m4a`, `ar_12.webm`). Le compteur
  `compteursAudio/{langue}` est augmenté dans la même transaction que la fiche `audios/{langue}_{n}` : jamais deux fois
  le même numéro, même après une suppression. Le fichier `sons/{langue}_{n}.{ext}` est envoyé ensuite ; s'il échoue,
  la fiche est retirée.
- **Règles** (testées dans l'émulateur, `tests/regles/audios.test.mjs`) : lecture publique ; création par un membre
  (langues de `LANGUES_AUDIO`, son connu, 10 s, signé de son nom, limite de 20 publications par heure) ; fichier
  envoyé une seule fois par l'auteur de la fiche, au nom et au type de la fiche, audio, 1 Mo au plus ; pas de
  modification ; suppression par l'auteur ou un modérateur (le fichier d'abord, puis la fiche).
- **Enregistrement en série** (proposé par l'auteur, branche `sons/serie-voix`) : bouton « 🎙 En série » (liste des
  sons, et fiche d'une lettre pour commencer par elle). La fenêtre parcourt les 196 syllabes (◀ ▶) : lettre par lettre,
  fatha, fatha longue, kasra, kasra longue, damma, damma longue, soukoun ; syllabe et **2 mots du Coran** préremplis
  (`mots` de `donnees/syllabes.json` : ceux qui commencent par la syllabe, puis les plus fréquents, puis les plus
  courts). On lit d'une traite « syllabe … mot … mot » ; la prise est **découpée sur les silences** (énergie par
  tranches de 20 ms, silence d'au moins 0,25 s, morceaux en trop fusionnés), chaque morceau s'écoute, puis la syllabe
  et chaque mot partent comme des enregistrements à part, en **WAV** 16 kHz mono (`ar_N.wav`). Si le découpage ne
  donne pas le bon nombre de morceaux : message, et la prise entière peut partir comme syllabe. Après l'envoi, la
  fenêtre passe à la syllabe suivante ; « sauter celles déjà faites » (les siennes).
- **Une seule fenêtre « Enregistrer ma voix »** (`serie-voix.js`, fusion demandée par l'auteur le 2 déc. 2026), préremplie par ses
  arguments, en trois modes : Libre, Syllabes, Mots du Coran ; la nature du terme décide du découpage de la prise.
- **Un seul enregistreur** (chantier B, 2 déc. 2026) : un seul champ « ce que je lis » ; la langue (écriture arabe → ar,
  tifinagh → kab, latin → langue choisie), la **nature** (syllabe, mot ou terme) et le champ facultatif se déduisent
  (`analyserTerme`) : pour une syllabe, le mot où on l'entend ; pour un mot arabe, ses syllabes, remplies seules. Une
  syllabe est enregistrée sous sa forme de base (أَ → ءَ). **N'importe quel terme** : le sélectionner dans la page, puis la
  pastille « 🎙 Enregistrer ». Série : mode **Mots du Coran** (verset après verset ; prise = le mot seul, ses syllabes en
  champ facultatif ; bouton « 🎙 Enregistrer les mots de ce verset » dans Apprendre › Lire un verset).
- **Menu des termes** (chantier C, 2 déc. 2026, `selection-voix.js` et `termes-outils.js` → `commandesTerme`) :
  une sélection hors des champs (double-clic sur un mot) ouvre un menu selon le terme (écouter, rechercher, fiche du
  mot, racine, fiche du son, en arabe, enregistrer, copier) ; plusieurs mots → « Rechercher ces mots ». Un simple clic
  sur un mot de verset ouvre sa fiche (🔊 🎙 sur le mot et ses syllabes). Tout bouton `data-terme-act="ecouter|enregistrer"`
  (avec `data-terme`, `data-langue`) fonctionne partout. `#/q/…?v=s:v` ouvre la liste des résultats sur ce verset.
- **Navigateur de mots** (fiche d'un son) : un mot à la fois sous chaque syllabe, ◀ ▶ dans les `nm` mots qui la
  contiennent (index `donnees/syllabes.json`), chargés sourate par sourate ; 🔊 🎙 ; le clic cherche le mot (`?v=`).
- Langues des enregistrements : arabe, français, anglais, kabyle, allemand, espagnol, italien, grec, maltais,
  islandais, hébreu (le tifinagh est une écriture : un enregistrement tifinagh est en kabyle).

## 5. Apprendre (chantier 5)

Onglet **🎒 Apprendre** (`#/apprendre`, depuis le chantier E du 3 déc. 2026 ; avant : bouton de Sons, `#/sons/apprendre`, adresses
redirigées) : quatre étapes, dans l'ordre ou non (`#/apprendre/<n>`), étoiles d'avancement (`etoiles`, apprendre-outils.js).

1. **L'alphabet** : alif, les 27 consonnes et la hamza, de droite à gauche ; le nom de chaque lettre dit au toucher ;
   ses formes en fin, au milieu et en début de mot (liant invisible U+200D) ; les six lettres qui ne se lient pas à la
   suivante (ا د ذ ر ز و) ; lien vers la fiche du son.
2. **Les voyelles** : une lettre au choix avec fatha, kasra, damma, soukoun, les trois voyelles longues, la shadda et le
   tanwin ; chaque forme à écouter.
3. **Écouter et choisir** : 10 syllabes dites, à reconnaître parmi quatre ; « Les voyelles » (même lettre), « Les
   lettres » (même voyelle, sons voisins proposés d'abord : ح / ه / خ, س / ص…), « Tout ». Meilleur score gardé.
4. **Lire un verset** : Al-Fatiha par défaut, tout verset au choix (`?v=2:255`, champ « Aller », ← →) ; sous chaque mot,
   sa lecture et son sens (mot à mot du classeur) ; chaque syllabe parlée se touche pour l'entendre ; « Syllabe par
   syllabe » lit le verset en surlignant ; « Récitateur » fait entendre la récitation du verset (même source que le
   lecteur audio).

Voix : celle des membres quand l'option est choisie dans le clavier parlant, sinon celle de l'appareil. Avancement
(étapes vues, meilleur score) gardé dans le navigateur.
