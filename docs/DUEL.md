# Nivelul 5, versiunea a doua: duelul cu Dragonul Soarelui

Vlad, 2026-12-30, despre jocul cu mingea (`docs/DRAGON.md`): „dezamăgitor atât grafic cât și gameplay”, „de exemplu, focul cu care trage dragonul”. Părerea lui Codex despre film: `docs/concept/dragon2/parerea-codex.md`. Cod: `src/duel`, pagina `duel.html`. Nivelul 5 din joc rămâne cel vechi până alege Vlad.

## Ideea
Dragonul e un adversar, nu o mașină de aruncat mingi. **Îi citești corpul, răspunzi, îi rămâne o placă descoperită, dai o singură lovitură care contează.** Fiecare lovitură schimbă ceva ce se vede: o placă sare, o gheară se înfige în balustradă, un colector se aprinde.

## Regula dintr-o privire
**Margine de aur = lovește** (ghearele, soarele scăpat, placa deschisă). **Restul = ferește-te**: bolovan (pas), val (sari), coadă (jos), foc (scut).
O gheară poate fi și ocolită cu un pas: ești în siguranță, dar nu se deschide nimic. Curajul e răsplătit, prudența nu e pedepsită.

## Trei locuri
1. **Terasa cuptoarelor**: dragonul a aterizat, aproape și uriaș. Gheare dintr-o parte sau alta, apoi bolovan și coadă. 4 lovituri. La ultima cade peste balustradă, o rupe și își ia zborul.
2. **Podul colectoarelor**: zboară pe lângă pod, trece pe deasupra. Bolovani, valuri de foc, treceri joase cu gheara. După fiecare lovitură eroul înaintează și un colector se aprinde. 3 lovituri, apoi un singur soare trimis înapoi, momentul mare al podului.
3. **Coroana**: s-a înfipt în marginea colectorului uriaș și suflă foc. Scutul desparte jetul și strânge focul, sabia se aprinde, o lovitură îl aruncă înapoi. Coada și valul se amestecă între ele. 3 aruncări.
**Zorii**: ții sabia sus, soarele cel mare iese din colector, o lovitură îl trimite pe cer, lumina coboară peste pod și oraș. Nu se poate rata.

Nimic mărit artificial, indicii discrete, fără voci. Durată: 3 până la 4 minute.

## Un schimb (6 până la 8 secunde)
Corpul spune (1 s și ceva), atacul vine, răspunsul, dragonul dezechilibrat, placa deschisă (1,3 până la 1,5 s), lovitura cu urmare, un moment de respiro. Mai târziu vin serii de două sau trei atacuri înaintea deschiderii.

## Imaginea
Ținta: `references/02-solar-dragon.png`. Dragonul umple cadrul și iese din el, eroul e jos și într-o parte, soare jos, aur cald contra umbre albastre-violet, reflexii lungi pe podea, cer curat în spatele sabiei. Focul: miez alb-galben strâns la gură, două panglici de chihlimbar răsucite, mânecă ruptă roșu-portocalie, vârf care se vede venind; la scut se oprește și se desparte în două, iar în spatele scutului e un buzunar liniștit.

## Stare, 2026-12-30
Jucabil pe `duel.html` (taste, cameră, demonstrație). Regulile cu jucătorul automat, 100 de partide: jucător bun 149 s cu tastele, 164 s cu corpul; copil 181 s și 200 s, 3,7 inimi pierdute în medie; cine nu face nimic pierde în 40 s; cine dă din sabie întruna nu câștigă. Mai multe atacuri pe schimb decât scrie mai sus: seriile lungi durează peste 8 secunde.
Claritatea, din cadre fără cuvinte: la prima probă coada, soarele și focul au fost citite greșit; după reparații, un privitor nou a răspuns corect la toate 8, cu îndoieli la foc și coadă.
Neîncercat: camera adevărată, sunetul ascultat de un om, un om care joacă. Slab: așteptarea de pe terasă e încă modestă, bolovanul de pe pod îi acoperă o clipă fața, 4:3 are jetul mai scurt.
Film: `JOC=http://127.0.0.1:5240/duel.html node scripts/act/play.mjs --page __duel --seed 4 --video F.mp4 --mb 18 --for 260`.
