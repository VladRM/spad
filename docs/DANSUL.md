# Nivelul 3: Cărăbușul încăpățânat. „Duelul de dans”

Cod: `src/dans`, pagina `dans.html`, imagini-țintă `docs/concept/nivelul-3/`.

**O singură idee: podul e al cui dansează mai bine.** El arată o frază, tu o repeți în ritm; fiecare frază bună îl împinge înapoi pe pod, fiecare greșeală te împinge pe tine.

## Povestea
Podul de pe deal are un singur paznic. „Eu întâi împing. Pe urmă mă gândesc.” Nu te lasă să treci, dar are o slăbiciune: burta lui e o tobă și nu poate sta locului când o aude.

## Cum se joacă
- Tempo 100 bătăi pe minut (o măsură de 4 = 2,4 s); partea 2 are 108, partea 3 are 116. Cu corpul: 84 / 88 / 92.
- **Chemare**: el dansează 2-4 mișcări, câte una pe bătaie accentuată (la fiecare 2 bătăi în partea 0 și cu corpul mereu), fiecare cu sunetul ei de tobă. **Răspuns**: aceeași lungime, tu faci aceleași mișcări, în același ritm.
- Mișcările: pas într-o parte / în cealaltă, săritură, ghemuit, scut (X; el își încrucișează coarnele), sabia sus (el ridică coarnele), lovitură (el lovește toba). El te **oglindește**: când se duce spre stânga ecranului, te duci tot spre stânga ecranului.
- **Cum ții minte**: lămpile podului, câte una pe mișcare, se aprind la chemare cu desenul mișcării și rămân până la răspuns; pe rând pulsează pe bătaie. În partea 1 ultima lampă se stinge înainte de răspuns; în partea 2 rămân aprinse doar jumătate. Cui îi e greu îi rămân toate.
- Judecata: ±0,24 s de bătaie = „Perfect”, ±0,42 s = bun (corp ±0,34 / ±0,55), după `t - ago`. O mișcare greșită nu strică restul frazei.
- **Podul e viața amândurora**: poziția 0..1, pornește la 0,4. Frază perfectă +0,12, bună +0,08, jumătate 0, slabă -0,07. Fără inimi. La capătul tău cazi în căruța cu fân și reiei partea de la 0,45.
- **STAI!** Muzica se taie brusc, totul se face albastru, ochii lui sunt două faruri: stai nemișcat 1,6-2,4 s, în poziția în care ești. Orice pas, săritură sau lovitură = „Te-am văzut!”, împins înapoi. Dacă stai, el nu mai rezistă, tremură, strănută, și muzica revine cu un POC pe care îl dai tu cu sabia (+0,1). Se anunță doar prin tobă: două bătăi rare chiar înainte.

## Trei părți (~115 s)
| | Partea | Nou |
|---|---|---|
| 0 | **Eu arăt, tu faci** (~35 s) | fraze de 2, apoi 3: pași, lovituri, sabia sus. Primul STAI, lung și clar |
| 1 | **Tot corpul** (~40 s) | săritură, ghemuit, scut; fraze de 3; STAI în mijlocul frazei; o frază **împreună**, fără chemare: lămpile vin aprinse pe pod spre tine și dansați în același timp |
| 2 | **Acum conduci tu!** (~40 s) | se întoarce regula: **tu** faci ce vrei 4 bătăi, el trebuie să te copieze. Cu cât sunt mișcările mai diferite și mai puțin repetate față de frazele tale dinainte, cu atât se încurcă mai tare în cele șase picioare: se clatină, i se încrucișează ochii, cade pe spate. Trei fraze ale tale, între ele câte una grea de-a lui și un STAI al **lui**: tu tai muzica ridicând sabia, iar el nu reușește să stea |
Ultima lovitură: toba burții, împreună, POC. Coboară de pe pod dansând.

## Final
„M-am gândit. Treci. Dar mâine repetăm.” Felinarele și morile se aprind pe toată valea, orășenii dansează. Primești coarnele. Eroul știe acum toate mișcările de care are nevoie la Scorpion.

## Sunetul
Ceasul regulilor conduce muzica, nu invers: `view.beat` vine din timpul simulării, iar sunetul programează notele cu puțin înainte, după același ceas. Pauza și reluarea păstrează bătaia. Fiecare mișcare are sunetul ei de tobă și nota ei; răspunsul tău bun întregește melodia, greșeala lasă o gaură. Fără voci.

## Ce nu are voie să devină
Săgeți care curg pe ecran ca la jocurile de dans: privești Cărăbușul și lămpile podului, nu o bandă. Fără atacuri și ferit. Nu încetinește: cât cheamă el, tu bați ritmul cu sabia dacă vrei (nu strică nimic).

## Starea (2026-12-30)
Se joacă cap-coadă pe `dans.html`, cu demo și cu taste/mouse adevărate. **Nejucat încă de un om**: nici ritmul, nici gluma părții a treia nu sunt judecate.

**Făcut**
- Reguli, bot, teste: `sim.ts`, `bot.ts`, `sim.test.ts`. Pe 10 semințe: GOOD, KID și SLOW termină 10/10, și cu taste, și cu tempoul pentru corp; GOOD și KID fără nicio cădere. Durata: 113-119 s cu taste, 153-161 s cu corpul. Cine se mișcă la întâmplare trece 4/10 cu taste și 10/10 la tempoul pentru corp (ferestrele sunt mai largi), mereu cu o singură stea; doar lovituri: 0/10. Cine apasă tot continuu trece, dar ia cel mult două stele.
- Muzica: `view/conductor.ts` ține ceasul, `view/song.ts` e partitura, `view/audio.ts` sună. `conductor.test.ts` verifică notele la cel mult 25 ms de bătaie, nicio notă dublată și nicio gaură, și după pauze și schimbări de tempo.
- Imaginea: podul (`art/bridge.ts`), cerul și morile (`art/sky.ts`), lampioanele cu memoria frazei (`art/lamps.ts`), Cărăbușul (`art/beetle.ts`: 7 poze cu anticipare și revenire, 7 feluri de a se încurca), eroul, orășenii.
- `scripts/dans/play.mjs` joacă nivelul; `scripts/dans/poses.mjs <dosar>` fotografiază fiecare poză, ținută pe loc.

**Schimbat față de plan**
- Ferestrele la taste sunt ±0,17 s (Perfect) și ±0,31 s (bun), nu ±0,24 / ±0,42: la 116 bătăi pe minut o fereastră de 0,42 s ajunge peste mișcarea vecină. Cu corpul au rămas ±0,34 / ±0,55.
- O frază fără nicio mișcare bună împinge cu -0,10, nu cu -0,07; altfel cine nu făcea nimic trecea podul.
- Memoria frazei stă în lampioane de hârtie pe o frânghie peste pod, deasupra Cărăbușului, nu în felinarele de pe margini: ochiul rămâne pe el. Felinarele arată altceva: albastre pe partea ta, aurii pe a lui.
- Podul e nou, lung și drept, făcut în cod, în loc de `arena_bridge.glb`: așa se văd ambele capete și cine e mai aproape de al lui. Din `arena_hill.glb` au rămas orașul și morile.
- Ora crește cu părțile: apus, amurg, noapte. În STAI rămân doar farurile lui și sabia.
- Cu mouse-ul, sabia eroului urmează doar puțin unghiul, ca să nu acopere Cărăbușul. Cu corpul îl urmează întreg.

**Neîncercat**
- Camera și corpul adevărat: toleranța din STAI e verificată numai cu zgomotul botului.
- Muzica nu a fost ascultată de nimeni; s-a măsurat doar că sună, că tace în pauză și că revine.
- Legarea în joc (`src/joc/parts.ts`), alte calculatoare.

**Runda a doua (aceeași zi)**
- Cărăbușul are brațe noi, mai lungi, cu plăci mov (`armParts` în `art/beetle.ts`). Cele 7 poze se deosebesc fără lampioane la 320 px lățime: la pas se înclină tot corpul, la săritură picioarele sunt în aer și brațele în lături, la „sabia sus” e o coloană cu brațele drept în sus, la scut coarnele și brațele se încrucișează deasupra eroului.
- Împinsul se vede: cel împins pleacă primul și celălalt vine după el; călcâiele zgârie piatra (urmele rămân), sar praf și scântei. Alunecarea ține 0,75 s, nu 0,5 s.
- Inelele de sunet se sting lin spre podea.
- Jucate în browser: mișcarea în STAI („Te-am văzut!”), „încă un dans” după pierdere, mâna stângă. `play.mjs` are pentru ele `--fidget`, `--idle first`, `--hand left`.

**Mai slab**: la scut brațele îi acoperă o clipă ochii; cu sabia ridicată, lama eroului trece uneori peste brațul Cărăbușului.
