# Cele cinci niveluri, ca un singur joc

> Pe 2026-12-31 Vlad a respins varianta asta și a cerut un design nou, cu lupte cu sabia: docs/DESIGN-LUPTE.md (concept, neaprobat). Ce urmează descrie ce e acum în joc.

Cererea lui Vlad, 2026-12-30: dificultate progresivă, fiecare nivel cu ceva original, fără repetiție, cu sens împreună. Fiecare nivel are documentul lui; aici e ce le leagă.

## Povestea
Dragonul Soarelui a luat lumina orașului din nori. Eroul pornește din atelier cu o sabie abia aprinsă și merge spre el. Nimeni pe drum nu e rău: fiecare apără ceva sau vrea ceva, iar după ce îl învingi îți dă o piesă și lumea lui se aprinde la loc.

## Un nivel = un verb
| # | Nivelul | Ce faci | Corpul | Ce e nou și nu mai apare nicăieri | Primești |
|---|---|---|---|---|---|
| 1 | **Prima scânteie** (`src/atelier`, ATELIER.md) | **construiești**: tai blocuri după linie, din piese iese un robot | doar brațul | robotul arată așa cum l-ai tăiat și apoi prinde viață | scânteia sabiei |
| 2 | **Crabul de smarald** (`src/cascada`, CASCADA.md) | **desenezi drumul**: fiecare trăsătură e o rampă pe care urci cascada | brațul, repede, cu alegeri | mergi încotro desenezi; pe crab îl învingi cu un tobogan | scutul din clește |
| 3 | **Cărăbușul încăpățânat** (`src/dans`, DANSUL.md) | **dansezi**: duel de ritm pe un pod | tot corpul, în tempo | memorie, îngheț când tace muzica, apoi conduci tu și el se încurcă | coarnele |
| 4 | **Scorpionul electric** (LUPTA.md, GARZI.md, DRUM-NOU.md) | **lupți**: citești atacul, te ferești, lovești | tot corpul, sub presiune | lupta adevărată | coada |
| 5 | **Dragonul Soarelui** (ZBOR.md, ECLIPSA.md) | **zbori** și pictezi cu lumină | tot corpul, în spațiu liber | zborul, raza | aripile |

## De ce ordinea asta
Se adaugă câte o greutate, nu doar viteză:
1. **precizie** fără grabă și fără pedeapsă (nu se poate pierde în primele două părți);
2. **precizie + timp + alegerea drumului** (cineva vine de jos);
3. **tot corpul + tempo + memorie**; aici se învață pasul, săritura, ghemuirea, scutul și sabia sus, în joacă, fără să te lovească nimeni;
4. aceleași mișcări, dar **adversarul alege** și lovește;
5. **spațiu liber**, mai multe scopuri deodată.
Am încercat pe hârtie și Cărăbușul înaintea Crabului: cere cinci mișcări noi deodată, imediat după nivelul în care miști doar brațul. Rămâne al treilea, chiar înaintea Scorpionului, care are nevoie de toate cinci.

## Idei la care am renunțat
- Sabia ca rază și oglinzi (nivelul 2): e mecanica din „Eclipsa”.
- Luptă sumo cu Cărăbușul: se reduce la „ferește-te, apoi lovește”, adică nivelul 4.
- Furișat pe deal cât nu se uită: prea lent. A rămas doar clipa de îngheț din dans.
- „Taie și blochează pe linia arătată”, regula veche a nivelurilor 1-3: același joc de trei ori. Rămâne la `?clasic=1`.

## Reguli comune
- Lumina are sens (GHID-VIZUAL.md): albastru deschis e al tău, auriu vine spre tine, roșu doar inimile și pelerina.
- Camera din spatele eroului, centrată. Perspectivă adevărată, mărime constantă. Semne discrete (`src/comun/fx/guides.ts`). Fără voci. Texte scurte, haioase, în română și engleză, fără „stânga/dreapta”.
- Cu corpul: mișcarea se judecă după `t - ago`; avertizări mai lungi; cel mult 9 sărituri și 9 ghemuiri pe minut.
- Un nivel ține 1:30-2:30 la prima reușită (jucătorul automat „copil”, la taste: 1 ≈ 82 s, 2 ≈ 111 s; cel bun: 73 s, 72 s, 3 ≈ 115 s). Niciodată mai mult de 3 s fără ceva de făcut. Un copil de 8 ani termină. Cine pierde reia partea, nu nivelul.
- Fiecare nivel are trei părți: înveți verbul, îl complici, îl întorci pe dos.

## Starea (30 decembrie 2026)
Toate cinci se joacă din `joc.html`, de pe hartă. Nivelurile 1-3 sunt încercate numai de jucători automați, nu și de un om sau cu camera; ce e slab la fiecare scrie în documentul lui, la „Starea”.
