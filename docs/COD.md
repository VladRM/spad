# Harta codului

Pentru cine schimbă sau adaugă ceva. Regulile și valorile fiecărei părți sunt în documentul ei (LUPTA, GARZI, DRUM-NOU, TITAN, DRAGON, DUEL, SOLAR).

## Unde e ce
- `src/comun` – ce folosesc mai multe părți. Nu pune aici ceva folosit într-un singur loc.
  - `part-game.ts` – viața unei părți pe scenă: încărcare, început, pauză, reluare, final, cameră. Drumul, gărzile, Titanul, Scorpionul și Dragonul o moștenesc.
  - `audio/synth.ts` – masa de mixaj și vocile. Melodiile, instrumentele și zgomotele stau la fiecare parte, în `view/audio.ts`.
  - `input` – tastatură, mouse, cameră; toate dau același `Intent` (`types.ts`).
  - `fx` – semne, scântei, ghidurile de mișcare (`guides.ts`: toate valorile lor). `ui` – elemente și texte comune.
  - `load.ts` (modele), `progress.ts` (ce a câștigat fiecare jucător), `store.ts` (jucătorii: nume, culoare, mână, sabie, mișcări), `i18n.ts`.
- `src/joc` – pagina jocului și nivelurile cu linii. `main.ts` = ce ecran urmează după care; `parts.ts` = părțile fiecărui nivel. Primele variante ale nivelurilor, cele cu linii, se mai văd cu `?clasic=1`.
- `src/manechin`, `src/tobogan` – nivelurile 1 și 2 din 2026-12-31 (`joc.html?level=1..2`; singure pe `manechin.html`, `tobogan.html`): `docs/MANECHIN.md`, `docs/TOBOGAN.md`, planul în `docs/DESIGN-LUPTE.md`.
- `src/punte` + `src/carabus` – nivelul 3 (`joc.html?level=3`, `&boss=1` direct la luptă): `docs/PUNTE.md`, `docs/CARABUS.md`. `src/zori` – lupta nouă din nivelul 5 (`docs/ZORI.md`); cea veche, `src/solar`, cu `&vechi=1`. `src/salt` – saltul epic, regula în `leap.ts`, imaginea și sunetul în `show/`, folosite de drumurile 3-5 (`docs/SALT.md`, proba `salt.html`). Verificări: `scripts/joc/levels.mjs 1|2|3|3a`, `scripts/drum/joc-level4.mjs`, `scripts/pod/joc-level5.mjs way|win|walk`; filmul: `scripts/joc/clips.mjs`.
- `src/atelier`, `src/cascada`, `src/dans` – nivelurile 1, 2 (acum doar cu `&vechi=1`) și 3 de dinainte (`joc.html?level=1..3`; singure pe `atelier.html`, `cascada.html`, `dans.html`): regulile în `docs/ATELIER.md`, `docs/CASCADA.md`, `docs/DANSUL.md`, planul întregului joc în `docs/NIVELURI.md`. Cascada își citește singură mouse-ul și tastele (`input.ts`), fiindcă acolo unghiul liniei e mișcarea.
- `src/duel` – nivelul 5, versiunea a doua (duelul cu dragonul), doar pe `duel.html`, nelegat încă în `joc.html`: `sim.ts`, `bot.ts`, `tuning.ts` = regulile; `fx` = focul și scutul; `view/places` = cele trei locuri; `art` = dragonul și mișcările lui; `ui` = cuvinte, inimi, cartonașe. Unelte: `duel-look.html`, `duel-fire.html`, `duel-place.html` cu scripturile din `scripts/duel`.
- `src/solar` – nivelul 5, versiunea a treia (lupta cu Dragonul Soarelui, pornită din `src/act`), a doua parte a nivelului 5 din `joc.html` și singură pe `solar.html`: `sim` = regulile și jucătorul automat; `game.ts` + `play.ts` = viața și pagina; `view` = camera, scena, sunetul; `view/fx` = atacuri și semne (`index`, `signs`), urmele loviturilor pe dragon (`wounds*`); `art` = dragonul și arena; `ui` = bare, cartonașe, cuvinte; `like.ts` = privește lupta cu ochii nivelului 4 (eroul e al lui). Imagini: `scripts/solar/look.mjs` (`solar-look.html`), arena: `scripts/solar/arena.mjs`. Arena folosește și `duel_far.glb`, `duel_bridge.glb`. Document: `SOLAR.md`.
- `src/pod` – drumul către dragon, prima parte a nivelului 5 (`joc.html?level=5`, singur pe `pod.html`, atelier `pod-look.html`): copie a drumului din `src/drum-nou` cu lume, dușmani și focul prins în scut ale lui; eroul e cel din `src/drum-nou/art/hero.ts`. Vezi `docs/POD.md`.
- `src/zbor` – zborul, varianta nouă propusă pentru nivelul 5 (prototip, `zbor.html`, atelier `zbor-look.html`), nelegat încă în `joc.html`: `sim/flight.ts` = regulile, `sim/course.ts` = orașul și căderea, `art` + `view` = imaginea, cu bucăți din `src/pod`. Vezi `docs/ZBOR.md`.
- `src/eclipsa` – finalul nou propus pentru nivelul 5 (prototip în lucru): sabia ca rază de lumină, dragonul pictat înapoi în culori. Vezi `docs/ECLIPSA.md`. Principii generale de joc: `docs/PRINCIPII.md`.
- `src/drum-nou`, `src/garzi`, `src/act` (Scorpionul), `src/titan`, `src/dragon` (jocul vechi cu mingea al nivelului 5: `joc.html?level=5&minge=1`, `dragon.html`) – câte o parte: `sim.ts` sau `sim/` = regulile, fără imagine; `art` = modele; `view` = scenă, efecte, sunet; `ui` = cuvinte și cartonașe.
- `src/track` – citirea camerei. `src/proba` – pagina de probă a sabiei. `src/ui` – butoane și plăci.
- `src/drum/simplu` – prototipul simplu al drumului (`drum-simplu.html`), înghețat. `src/drum-nou` ia din el figurile de rezervă.

## Jucători și calibrare
- Totul stă în browser: `cavaler.players.v1` (jucătorii) și `cavaler.joc.v1` (progresul lui `p1`; ceilalți au `cavaler.joc.v1.<id>`). `loadPlayer`, `loadProgress` și `record…` lucrează mereu cu jucătorul ales.
- `src/comun/input/moves.ts` măsoară mișcările: pasul, săritura, ghemuirea și lovitura dau praguri, scutul și sabia sus sunt doar numărate. Ecranul e `src/act/ui/stance.ts`; fără `quick`, el măsoară.
- Pragurile din `TUNE` (`body.ts`) doar coboară, între `LOWEST` și 1. Cine se mișcă normal are exact pragurile de bază.
- Mișcările normale ale altcuiva trebuie să rămână recunoscute la fel: după orice schimbare rulează `body.test.ts` și `moves.test.ts`.

## Cum adaugi o parte la nivelurile 4 și 5
1. Regulile, cu teste, după modelul `src/garzi/sim.ts`.
2. Scena, sunetul (`extends Synth`) și cuvintele.
3. Clasa jocului: `extends PartGame`, după modelul `src/garzi/guards.ts` (vreo 40 de linii).
4. O intrare în `src/joc/parts.ts` și locul ei în `ROUTES`. `main.ts` nu se schimbă; pentru alt nivel, `routeOf` și `firstOf` de acolo spun ce drum are.

## Înainte să spui că e gata
`npm test`, `npm run build`, apoi jucătorul automat: `node scripts/joc/levels.mjs 1|2|3` (nivelurile 1–3 de pe hartă, pot merge deodată), `node scripts/drum/joc-level4.mjs`, `node scripts/garzi/play.mjs`, `node scripts/act/play.mjs`, `node scripts/pod/joc-level5.mjs way|win|walk` (cele trei pot merge deodată). Pentru jucători și calibrare: `UI=http://127.0.0.1:5240/ node scripts/joc/players.mjs`.
Copiile din `arhiva/` au testele redenumite `.test.ts.txt`, ca să nu fie rulate.
