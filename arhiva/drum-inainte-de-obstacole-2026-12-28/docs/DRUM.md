# Drumul spre gărzi

O singură întrebare: **e distractiv, și învață mișcările fără să pară o lecție?** Forme simple, fără modele. Doar dacă Vlad spune „da" se face frumos. Codul: `src/drum`, pagina: `drum.html`. Vine înaintea gărzilor (docs/GARZI.md). Cererea lui Vlad, 2026-12-28: un drum cu obstacole ușoare, fără benzi desenate, întrerupt de mini-arene cu gărzi slabe: te ferești o dată, dai de două-trei ori, gata; câte 1-2 adversari, pe rând. În loc de lăzi, ceva interesant de tăiat.

## Povestea
Scorpionul a furat lumina orașului. Drumul până la poarta lui e stins. Eroul aleargă singur; tu eliberezi lumina cu sabia și felinarele se aprind în urma ta și înainte. La capăt, drumul întreg e luminat.

## Trei bucăți, trei feluri de a elibera lumina (Vlad alege jucând)
| | Pe drum, 15-20 s | Ce tai | Mini-arena |
|---|---|---|---|
| 1. **Globurile** | pas în lături: fulgere care cad pe o fâșie marcată din timp | globuri de sticlă cu fulgere captive, plutesc spre tine; tăiat unul, fulgerul sare în lanț la cele de lângă el și aprinde felinarele | un recrut cu lance: împunge (pas), 2 lovituri |
| 2. **Firele** | sări peste cablul care mătură jos, ghemuit sub elicea de moară căzută | plase de fire sub curent, de-a latul drumului; se desfac exact pe direcția tăieturii tale, capetele biciuiesc în lături, casele se aprind | doi recruți, pe rând: unul mătură jos (sari), altul sus (jos); câte 2 lovituri |
| 3. **Hoțul** | scântei în piept (scut), apoi toate mișcările amestecate | un roboțel zburător fuge în fața ta cu felinarul furat și aruncă obstacole; după fiecare două ferite obosește și vine aproape: îl lovești; de 3 ori și scapă lumina | un recrut cu arc (scut, 2 lovituri), apoi unul mare, cu platoșă: doar atacul special o sparge |

La sfârșit poarta gărzilor se deschide.

## Reguli
- Nu există benzi desenate. Eroul stă unde stai tu: stânga, mijloc, dreapta; te întorci la mijloc, se întoarce și el. De la tastatură: apeși = salt în partea aceea și înapoi după 0,8 s; ții apăsat = rămâi.
- Pe drum nu se pierd inimi: te împiedici 0,6 s, se vede și se aude, mergi mai departe. Nimic nu te oprește. O plasă netăiată se rupe de tine și te încetinește.
- Mereu o singură mișcare cerută odată. Fiecare se vede cu cel puțin 3 s înainte. Între două cereri: cel puțin 2,2 s cu camera (1,5 s la taste); după săritură sau ghemuire cu camera 2,6 s. Cel mult 2 sărituri și 2 ghemuiri la rând pe bucată.
- Fiecare mișcare nouă apare întâi singură, cu cuvântul mare (SARI!, JOS!, PAS!, SCUT!, TAIE!); a doua oară cuvântul apare doar dacă întârzii sau ai greșit.
- Tăietura e largă: orice lovitură prinde tot ce e la îndemână în față (cam 4 m), indiferent de partea în care stai. Prea devreme = nu se pierde, se ține minte 0,5 s.
- Mini-arena: drumul se lățește, eroul încetinește, recrutul sare de pe zid în fața lui. Avertizare 2,2 s (camera) / 1,6 s (taste). Te-ai ferit: e descoperit 3 s, primește 2 lovituri și zboară înapoi peste zid. Ai dat doar una: următoarea rundă îi mai trebuie una. Lovit de el: o inimă; la zero reiei doar mini-arena, cu toate inimile. O arenă: 8-20 s.
- Lumina adunată umple sabia. La ultimul recrut e mereu plină: timpul îl așteaptă pe jucător, atacul special nu se poate rata.
- Tot drumul: 1:45-2:30. Un copil de 7 ani îl termină din prima, fără să piardă o arenă.

## De ce nu e alergarea respinsă
Sabia are treabă tot timpul, fiecare bucată se schimbă, după 15-20 s vine o luptă, iar lumea se aprinde din ce faci tu.

## Varianta frumoasă (2026-12-28)
Vlad a jucat prototipul: „e ok, implementează-l, mega polish". Rămân toate trei bucățile și toate regulile. Contracte: `src/drum/look.ts`; imagini țintă: `docs/concept/drum`. Prototipul rămâne în `drum-simplu.html`.
- **Orașul**: un oraș vechi de munte, de jucărie, noaptea, pe furtună; case strâmbe cu burlane de bronz, felinare înalte. La început e luminat, apoi lumina e furată din el în val; se reaprinde din ce tai. Cerul trece de la furtună la primii zori.
- **Recruții** sunt ucenicii celor trei gărzi: un felinar mic cu flacără speriată și coif prea mare, un greieraș cu vioară, un cărăbuș îndesat într-o oală de fontă. Cine a văzut ucenicul recunoaște apoi garda.
- **Hoțul**: roboțel rotund cu elice și eșarfă, cu felinarul în brațe.
- **Nivelul 4**: drumul, apoi gărzile, apoi Scorpionul, fără pagină nouă. Cine l-a terminat o dată poate sări direct la gărzi sau la Scorpion.
