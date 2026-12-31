# Harta codului

Pentru cine schimbă sau adaugă ceva. Regulile și valorile fiecărei părți sunt în documentul ei (LUPTA, GARZI, DRUM-NOU, TITAN).

## Unde e ce
- `src/comun` – ce folosesc mai multe părți. Nu pune aici ceva folosit într-un singur loc.
  - `part-game.ts` – viața unei părți pe scenă: încărcare, început, pauză, reluare, final, cameră. Drumul, gărzile, Titanul și Scorpionul o moștenesc.
  - `audio/synth.ts` – masa de mixaj și vocile. Melodiile, instrumentele și zgomotele stau la fiecare parte, în `view/audio.ts`.
  - `input` – tastatură, mouse, cameră; toate dau același `Intent` (`types.ts`).
  - `fx` – semne, scântei, ghidurile de mișcare (`guides.ts`: toate valorile lor). `ui` – elemente și texte comune.
  - `load.ts` (modele), `progress.ts` (ce a câștigat), `i18n.ts`, `store.ts`.
- `src/joc` – pagina jocului și nivelurile cu linii. `main.ts` = ce ecran urmează după care; `parts.ts` = părțile nivelului 4.
- `src/drum-nou`, `src/garzi`, `src/act` (Scorpionul), `src/titan` – câte o parte: `sim.ts` sau `sim/` = regulile, fără imagine; `art` = modele; `view` = scenă, efecte, sunet; `ui` = cuvinte și cartonașe.
- `src/track` – citirea camerei. `src/proba` – pagina de probă a sabiei. `src/ui` – butoane și plăci.
- `src/drum/simplu` – prototipul simplu al drumului (`drum-simplu.html`), înghețat. `src/drum-nou` ia din el figurile de rezervă.

## Cum adaugi o parte la nivelul 4
1. Regulile, cu teste, după modelul `src/garzi/sim.ts`.
2. Scena, sunetul (`extends Synth`) și cuvintele.
3. Clasa jocului: `extends PartGame`, după modelul `src/garzi/guards.ts` (vreo 40 de linii).
4. O intrare în `src/joc/parts.ts` și locul ei în `ROUTES`. `main.ts` nu se schimbă.

## Înainte să spui că e gata
`npm test`, `npm run build`, apoi jucătorul automat: `node scripts/drum/joc-level4.mjs`, `node scripts/garzi/play.mjs`, `node scripts/act/play.mjs`.
Copiile din `arhiva/` au testele redenumite `.test.ts.txt`, ca să nu fie rulate.
