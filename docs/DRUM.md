# Drumul spre gărzi

> Din 2026-12-29 drumul principal e cel cu regula nouă: `docs/DRUM-NOU.md`. Pagina asta descrie povestea, arenele (neschimbate) și drumul vechi, șters pe 2026-12-29 la cererea lui Vlad (copie: `arhiva/inainte-de-refactorizare-2026-12-29`).

O singură întrebare: **e distractiv, și învață mișcările fără să pară o lecție?** Forme simple, fără modele. Doar dacă Vlad spune „da" se face frumos. Codul: `src/drum`, pagina: `drum.html`. Vine înaintea gărzilor (docs/GARZI.md). Cererea lui Vlad, 2026-12-28: un drum cu obstacole ușoare, fără benzi desenate, întrerupt de mini-arene cu gărzi slabe: te ferești o dată, dai de două-trei ori, gata; câte 1-2 adversari, pe rând. În loc de lăzi, ceva interesant de tăiat.

## Povestea
Scorpionul a furat lumina orașului. Drumul până la poarta lui e stins. Eroul aleargă singur; tu eliberezi lumina cu sabia și felinarele se aprind în urma ta și înainte. La capăt, drumul întreg e luminat.

## Trei bucăți, trei feluri de a elibera lumina (Vlad alege jucând)
| | Pe drum, 15-20 s | Ce tai | Mini-arena |
|---|---|---|---|
| 1. **Felinarele** | pas în lături: scarabeul cu ghemul de lămpi furate, căruțul scăpat al hoților, plin cu felinare furate | felinare de sticlă atârnate peste stradă, adormite; atins unul, scânteia sare în lanț la cele de lângă el; nu se sparg, rămân aprinse | un recrut cu lance: împunge (pas), 2 lovituri |
| 2. **Plasele** | sări peste miriapodul lung cât strada, ghemuit sub molia uriașă și sub scara cărată de doi gândăcei | plase de păianjen din cablu furat, de-a latul drumului; se desfac exact pe direcția tăieturii tale, capetele biciuiesc în lături, casele se aprind | doi recruți, pe rând: unul mătură jos (sari), altul sus (jos); câte 2 lovituri |
| 3. **Hoțul** | oale de cupru furate, aruncate în piept (scut), apoi toate mișcările amestecate | un roboțel zburător fuge în fața ta cu felinarul furat; aruncă oale sau cheamă creaturi, mereu un singur lucru odată; când te-ai ferit obosește și vine aproape: îl lovești; de 3 ori și scapă lumina. Când vine altceva, se dă la o parte și râde | un recrut cu arc (scut, 2 lovituri), apoi unul mare, cu platoșă: doar atacul special o sparge |

La sfârșit poarta gărzilor se deschide.

## Reguli
- Nu există benzi desenate. Eroul stă unde stai tu: stânga, mijloc, dreapta; te întorci la mijloc, se întoarce și el. De la tastatură: apeși = salt în partea aceea și înapoi după 0,8 s; ții apăsat = rămâi.
- Pe drum nu se pierd inimi: te împiedici 0,6 s, se vede și se aude, mergi mai departe. Nimic nu te oprește. O plasă netăiată se rupe de tine și te încetinește.
- Mereu o singură mișcare cerută odată. Fiecare se vede cu cel puțin 3 s înainte. Între două cereri: cel puțin 2,2 s cu camera (1,5 s la taste); după săritură sau ghemuire cu camera 2,6 s. Cel mult 2 sărituri și 2 ghemuiri la rând pe bucată.
- Fiecare mișcare nouă apare întâi singură, cu cuvântul mare (SARI!, JOS!, PAS!, SCUT!, TAIE!; la felinare APRINDE!, la hoț LOVEȘTE!); a doua oară cuvântul apare doar dacă întârzii sau ai greșit.
- Tăietura e largă: orice lovitură prinde tot ce e la îndemână în față (cam 4 m), indiferent de partea în care stai. Prea devreme = nu se pierde, se ține minte 0,5 s.
- Mini-arena: drumul se lățește, eroul încetinește, recrutul sare de pe zid în fața lui. Avertizare 2,2 s (camera) / 1,6 s (taste). Te-ai ferit: e descoperit 3 s, primește 2 lovituri și zboară înapoi peste zid. Ai dat doar una: următoarea rundă îi mai trebuie una. Lovit de el: o inimă; la zero reiei doar mini-arena, cu toate inimile. O arenă: 8-20 s.
- Lumina adunată umple sabia. La ultimul recrut e mereu plină: timpul îl așteaptă pe jucător, atacul special nu se poate rata.
- Tot drumul: 1:45-2:30. Un copil de 7 ani îl termină din prima, fără să piardă o arenă.

## De ce nu e alergarea respinsă
Sabia are treabă tot timpul, fiecare bucată se schimbă, după 15-20 s vine o luptă, iar lumea se aprinde din ce faci tu.

## Varianta frumoasă (2026-12-28)
Vlad a jucat prototipul: „e ok, implementează-l, mega polish". Rămân toate trei bucățile și toate regulile. Contracte: `src/drum-nou/look.ts`; imagini țintă: `docs/concept/drum`. Prototipul rămâne în `drum-simplu.html`.
- **Orașul**: un oraș vechi de munte, de jucărie, noaptea, pe furtună; case strâmbe cu burlane de bronz, felinare înalte. La început e luminat, apoi lumina e furată din el în val; se reaprinde din ce atingi cu sabia. Cerul trece de la furtună la primii zori.
- **Recruții** sunt ucenicii celor trei gărzi: un felinar mic cu flacără speriată și coif prea mare, un greieraș cu vioară, un cărăbuș îndesat într-o oală de fontă. Cine a văzut ucenicul recunoaște apoi garda.
- **Hoțul**: roboțel rotund cu elice și eșarfă, cu felinarul în brațe.
- **Nivelul 4**: drumul, apoi gărzile, apoi Scorpionul, fără pagină nouă. Cine l-a terminat o dată poate sări direct la gărzi sau la Scorpion.

## Obstacolele (2026-12-28, după ce a jucat Vlad)
Vlad: „obstacolele … sunt foarte slabe. fulgerele sunt prea mult telegrafiate grafic … felinarele sunt bune dar le distrugi. restul obstacolelor au foarte puțin sens.” Aspectul orașului și al eroului îi place.

**Povestea lor:** în noaptea asta insectele-robot ale Scorpionului jefuiesc lumina orașului. Eroul aleargă prin mijlocul jafului. Pentru fiecare lucru de pe drum: cine e, ce face acolo, ce mișcare cere forma lui. **Un personaj = o siluetă = o singură mișcare, mereu.**

| Cine | Ce face | Răspuns | Surpriza de mai târziu |
|---|---|---|---|
| Scarabeul (`ball`) | smulge un felinar din cârligul de la bordură, îl lipește de un ghem rotund de cablu plin cu felinare și împinge ghemul spre tine | pas | doi împing împreună un singur ghem uriaș, cât două benzi: rămâne o bandă |
| Căruțul (`cart`) | o căruță joasă, cu roți mari și un singur rând de felinare furate, a scăpat (funia e ruptă) și vine hurducând pe banda ei; gândăcelul verde se agață țipând de frână și sar scântei la roată; dacă te ferești, se răstoarnă peste bordură și felinarele zboară înapoi la stâlpii lor | pas | unul lung, de-a latul, pe două benzi |
| Miriapodul (`centipede`) | iese din rigolă și traversează, o omidă rotundă cu picioare încălțate și câte un felinar mic pe fiecare al doilea segment | sari | doi se ciocnesc cap în cap |
| Molia (`moth`) | ia felinarul din cârligul de la marginea drumului și vine cu el sub burtă, la înălțimea capului; te ferești și felinarul se întoarce la locul lui, aprins | ghemuit | trei, în V |
| Scara (`ladder`) | doi gândăcei mici cară o scară lungă | ghemuit | |
| Oala (`loot`) | hoțul aruncă din sac; sare de două ori pe caldarâm | scut (sau pas) | se întoarce în capul hoțului |
| Felinarele (`lantern`) | dorm agățate peste stradă; sabia le APRINDE, nu le taie: sticla se umple cu lumină caldă, clinchet moale, merg o clipă înaintea eroului; fără steluțe, cioburi, fulger sau oprire a imaginii | sabia | |
| Plasa (`web`) | un păianjen o țese din cablu furat | sabia | |

- **Avertizarea e în lume, nu pe ecran:** poza, apropierea, umbra, sunetul. Fără benzi, coloane de lumină, inele sau săgeți. Aurul e doar un accent mic pe creaturi.
- Pictograma mare apare la prima întâlnire cu fiecare creatură, apoi doar dacă întârzii sau ai greșit.
- Căruțul e pe banda lui din prima clipă în care se vede și nu o schimbă; se rostogolește spre erou ca ghemul (`ROLL`). Miriapodul ține toată strada de la jumătate (`SPAN`).
- Timpii și distanțele dintre cereri au rămas cele de dinainte (`tuning.ts`).
- Codul: regulile în `sim.ts` și `tuning.ts`, câte un fișier pentru fiecare creatură în `src/drum-nou/art/cast`, contractul în `cast/kit.ts`. Prototipul, cu regulile lui vechi, e înghețat în `src/drum/simplu`.
- Varianta de dinainte: `arhiva/drum-inainte-de-obstacole-2026-12-28`.

## Rafinarea (2026-12-29, noaptea)
Vlad: „tot pare că distruge luminile”, apoi „caut să fie foarte bine rafinat”. Reguli și imagini noi:
- **Hoțul apare chiar la început** (`view/cameo.ts`, doar imagine, 2,7 s): ridică felinarul, luminile din jur intră în el, râde și fuge; strada se stinge în urma lui.
- **Felinarul atins** se umple cu lumină caldă și rămâne întreg și aprins până trece de cameră; aproape de cameră halo-ul scade, ca să se vadă sticla și colivia.
- **Cine se ferește bine de o creatură primește lumină înapoi:** un felinar de stradă se aprinde în față (`dropped`), iar creatura pățește ceva: scarabeul se răstoarnă, miriapodul se face roată amețită, molia pierde felinarul furat.
- **După o împiedicare**, următoarele 3 obstacole sunt mai ușoare (`EASE`), doar cu camera; luminile ratate mai vin o dată.
- **În urmărire**, hoțul lovit scapă 2-3 felinare peste drum. La fiecare lovitură se spune cât mai e: „Lovit! Încă 2!”.
- Camera din alergare e puțin mai jos și coboară privirea când eroul se ghemuiește. Cuvântul mare stă mai aproape de benzi.
- Varianta de dinainte: `arhiva/drum-inainte-de-rafinare-2026-12-29`.
- **Strada din față e întunecată** până o aprinde sabia: ferestre, felinare de stradă și case se aprind în val, în vreo 0,8 s (`art/town.ts`).
- **De departe** creaturile sunt mai mari și mai colorate (molia și ghemurile coral); aproape au culorile și mărimea lor.
- Poze: `docs/concept/drum/obstacole`; cele vechi în `arhiva/drum-poze-inainte-de-rafinare-2026-12-29` , `arhiva/drum-poze-inainte-de-runda-7-2026-12-29` și `arhiva/drum-poze-inainte-de-carut-2026-12-29`.

### Rundele 7-8 (aceeași noapte)
Privitori care nu știau jocul s-au încurcat când pe drum erau mai multe lucruri odată. De atunci:
- **În urmărire: un singur lucru viu odată**, apoi drum gol înainte ca hoțul să cadă în fața ta (`THROWS`, `THIEF.pause`). Hoțul stă deoparte, în dreapta, și nu cere nimic.
- **În primele două bucăți: cel mult două lucruri**, iar al doilea apare abia când primul e aproape de răspuns. Molia și scara nu mai vin chiar înaintea unei plase. Regula e păzită de teste (`sim.test.ts`).
- **Sfârșitul urmăririi:** ultima lovitură, felinarul îi zboară din mâini, hoțul se rostogolește cu mâinile goale peste zid, abia apoi „Lumina e liberă!”, sunetul și valul de lumină până la poartă (`LAST`).
- **Ce ai ocolit pleacă repede:** gluma fiecărei creaturi se termină în cel mult 0,9 s, în afara drumului.
- **Furtul se vede:** molia fură sub ochii tăi un felinar (`art/cast/plunder.ts`).
- O ceață joasă de amurg la capătul străzii desprinde siluetele de departe de case (`art/town*.ts`).
- Varianta de dinainte: `arhiva/drum-inainte-de-runda-7-2026-12-29` (testele au numele `.test.ts.txt`).
- **Coșul a dispărut** (nota cea mai mică de trei ori: nu se înțelegea de ce stă un gândăcel pe un coș). În locul lui vine căruța cu felinare furate (`art/cast/cart.ts`). Ghemul scarabeului e făcut clar din lămpi, iar oala hoțului e mai mare, cu arc înalt.
- Varianta cu coșul: `arhiva/drum-inainte-de-carut-2026-12-29`.
- **Fiecare creatură are culoarea ei**, ca să nu se confunde mișcările: scarabeul roșu rubiniu cu cap negru, miriapodul verde-turcoaz, cei cu scara portocalii, gândăcelul de pe căruță verde aprins. Încercate și respinse la o comparație fără etichete: miriapodul albastru-turcoaz și gândăceii cu scara verzi (se pierdeau în stradă).
- Varianta dinaintea culorilor: `arhiva/drum-inainte-de-culori-2026-12-29`.
- **Nimic nu se citește prin altceva** (`COVER`, 29 dec. dimineața): după scară nu vine niciodată miriapodul, iar ce urmează după plasă sau felinare se arată abia când acestea s-au deschis. Doi scarabei împing același ghem uriaș: fără gol între ei care să pară drum liber.
- **Glumele hoțului** (își îmbrățișează felinarul, numără, scoate limba) încap numai în drumul gol dintre aruncări (`THIEF.pause` 0,85 s) și nu cer nimic.
- **Jucătorul lent** reia o arenă în circa 26 din 200 de partide simulate, în toate variantele drumului (măsurat pe 4000 de partide); cele 19 de aseară au fost noroc. Numărul depinde de lupte, nu de drum.
- **Felinarele de aprins par stinse până le atinge sabia:** ramă cenușie și sticlă fumurie, cu un jar albastru care se înviorează când se apropie lama; la atingere devin aurii și se ridică în 0,4 s, ca să nu acopere ce vine. Înainte aveau ramă aurie și păreau premii.
- Varianta dinaintea acestei runde: `arhiva/drum-inainte-de-puncte-slabe-2026-12-29`. Imaginile-țintă: `docs/concept/drum/obstacole/tinte`.
