# Lupta cu Scorpionul: nivel de actiune

Un nivel intreg jucat cu corpul: pasi, sarituri, ghemuiri, scut, sabie. Nu urmezi linii si nu asculti comenzi: citesti adversarul, te misti, prinzi momentul, lovesti. Codul: `src/act`. Contractele: `src/act/types.ts`.

Toate numerele stau in `src/act/sim/tuning.ts` (dimensiunile comune cu imaginea in `src/act/frame.ts`). Cele de aici sunt copiate de acolo: daca se contrazic, are dreptate codul.

## Mai usor (decembrie 2026)
Dupa ce a jucat, Vlad a cerut: „fă scorpionul mai ușor, e prea greu acum”. De atunci: avertizari cu cel putin o treime mai lungi, aproape numai atacuri singure, deschideri mai lungi, lovituri din fata care conteaza, o lupta mai scurta, inimi care revin mai repede si cuvantul miscarii aratat de mai multe ori si mai devreme. Cu camera e si mai mult timp decat cu tastele, pentru ca un corp intreg se misca mai greu decat un deget (`PLAYER` in `tuning.ts`).

## Pe scurt
Scorpionul sta in mijlocul unei arene rotunde. Eroul se misca in jurul lui, camera e mereu in spatele eroului si priveste spre scorpion. Din fata scorpionul e blindat. Pe laterale are cate o baterie, in spate radacina cozii: acolo doare. Scorpionul se intoarce spre erou, dar incet, si deloc cat e blocat. Deci: evita, castiga flancul, loveste, pleaca.

O lovitura la baterie intr-o deschidere face de 5-7 ori mai mult decat una data cand e treaz (treaz isi tine placile stranse: ×0,35; dupa evantai, unda sau cleste: ×1,7; coada infipta sau ametit: ×2,3). Armura din fata lasa sa treaca doar o zecime. Cand e descoperit, fata lui valoreaza 40% din baterie: se poate castiga si fara sa-l ocolesti, dar flancul ramane de 2,5 ori mai bun. Asta e tot dansul: deschiderea se castiga cu o miscare buna. Un singur pas lateral intr-o deschidere duce eroul direct la bateria din partea aceea. In faza 1, cine schimba bateria de la o deschidere la alta loveste de 1,9 ori mai tare. Cine opreste toata rafala cu scutul trimite inapoi ultimul fulger.

## Miscarile jucatorului
| Miscare reala | In joc | Tastatura |
|---|---|---|
| pas la stanga / dreapta | salt lateral scurt in jurul scorpionului; daca ramai acolo, alergi in continuare in cerc; inapoi la mijloc = te opresti. Cand scorpionul e deschis, un singur pas = o fuga lunga pana la bateria din partea aceea | A D, sageti |
| saritura | sare peste unde si butoaie; taietura din saritura e mai tare (×1,35), daca nu topai intruna | W, sus, spatiu |
| ghemuire | trece pe sub coada; tine cat stai jos | S, jos |
| antebratele incrucisate intr-un X mare in fata pieptului, mana libera peste cea cu sabia | scut cat il tii: 4,2 s de energie, se reface in 5 s; ridicat cu cel mult 0,35 s (camera: 0,48 s) inainte de fulger il trimite inapoi. Undele si butoaiele trec pe sub el; un atac in linie il sparge | K, clic dreapta |
| orice lovitura cu sabia | atac normal: eroul se arunca spre scorpion si taie; trei la rand = combinatie, a treia mai tare si il impinge | clic, trasatura cu mouse-ul, J |
| sabia deasupra capului 0,3 s, apoi jos | atac epic: o lama uriasa de lumina, trece prin armura. Se incarca in 28 s, mai repede cu eschive perfecte (+10%), fulgere intoarse (+15%) si combinatii (+5%). Intr-o deschidere face dublu si o lungeste; cand e treaz il ameteste 3 s | E, L |

In demonstratie, copilul din colt face miscarea adevarata, iar pictogramele arata acelasi lucru cu robotul. X-ul scutului trebuie recunoscut dintr-o privire: antebratele trec unul peste altul, incheieturile ajung langa obraji, sabia iese in sus si in afara, lumina se naste la mijloc. In demonstratie X-ul ramane cel putin 0,6 s.

## Atacurile scorpionului (toate sunt geometrie adevarata in arena, nu intrebari cu un singur raspuns)
Avertizarea e data pe faze: 1 / 2 / 3, pentru taste. Cu camera e cu 17% mai lunga (de exemplu coada infipta: 2,7 / 2,5 / 2,2 s), iar deschiderile cu 30%. In interiorul unei serii avertizarea e cu 5% mai scurta, dar niciodata sub 1,5 s, si intre doua raspunsuri trec mereu cel putin 1,5 s.

| Atac | Se vede | Avertizare (s) | Raspuns firesc | Ce castigi |
|---|---|---|---|---|
| `stab` coada infipta | cerc auriu care te urmareste, apoi se opreste cu 0,8 s inainte (sau chiar cand faci pasul, daca il faci la timp) | 2,3 / 2,1 / 1,9 | pas lateral | coada ramane infipta 3,9 / 3,7 / 3,7 s: flancheaza |
| `sweep` coada in evantai, sus | coada se trage lateral, arc auriu la inaltimea capului | 2,3 / 2,1 / 1,9 | ghemuire | 3,3 s deschis |
| `wave` unda pe jos (dubla doar in faza 3, cand vine singura) | ridica ambii clesti, inel auriu care se largeste | 2,1 / 1,95 / 1,8 | saritura | 3,3 s deschis |
| `roll` butoi electric rostogolit | apuca un butoi si il lanseaza pe podea | 2 / 1,9 / 1,8 | saritura (sau pas lateral la timp) | 2,9 s deschis |
| `bolt` rafala de 3 fulgere | tunul se incarca, dunga catre piept | 2 / 1,9 / 1,8 | scut X; scut perfect = fulgerul se intoarce si il ameteste | ametit 3,4 s; 2,3 s deschis daca le ocolesti |
| `charge` atac in linie (din faza 2) | se lasa jos, dunga lata pe podea | 2,4 / 2,25 / 2,1 | pas lateral | se loveste de margine: ametit 4,5 s, cu spatele (in faza 3 se roteste cu miezul spre tine) |
| `claw` cleste scurt, doar cand stai mult lipit de fata lui sau lovesti in armura; cel mult o data la 7 s | cleste ridicat | 1,6 / 1,6 / 1,5 | pleaca, scut sau ghemuire | 1 s deschis |

Cine trece cu bine printr-o serie intreaga primeste o deschidere cu 22% mai lunga pentru fiecare atac dinaintea ultimului.

## Faze (sanse de respirat intre ele, puncte de reluare)
1. **Furtuna se trezeste**: atacurile vin cate unul; dupa primele sase, foarte rar (cam 1 din 12) o serie de doua. Pauza dintre atacuri 2 s (dupa o deschidere 1,5 s). Se sparge prima baterie, oricare.
2. **Scurtcircuit**: apare `charge`; cam o data din cinci, o serie de doua (stab + sweep, roll + charge...). Pauza 1,9 s. Se sparge a doua baterie.
3. **Suprasarcina**: cam o data din trei, o serie de doua (sus, jos, lateral), niciodata trei; unda poate fi dubla. Pauza 1,8 s. Miezul din piept se aprinde: cand e ametit, miezul e deschis si primeste mult.
4. **Marea furtuna** (tot in faza 3, cand miezul ajunge la 32%): timpul se opreste o clipa, eroul primeste o inima, titlu mare, muzica urca un ton si isi schimba tema. Scorpionul arunca doua sau trei atacuri unul dupa altul (de obicei unda, evantai, atac in linie), apoi se izbeste de margine: ametit 5 s, cu miezul spre tine. Un atac epic pastrat pentru clipa asta o intrerupe.

Cu camera toate pauzele sunt cu 40% mai lungi, cu tastele cu 20%.

Final: la zero, timpul incetineste, ridici sabia si dai lovitura finala. Nu se poate rata: dupa 5 s ajunge o ridicare scurta, dupa 8 s orice lovitura, dupa 16 s o da eroul singur.

## Reguli de simtire
- Orice atac se poate evita de un copil de 8 ani cu camera: avertizare cel putin 1,5 s (camera 1,65 s), plus indulgenta pentru intarzierea camerei: miscarea conteaza dupa momentul filmarii, lovitura asteapta 0,22 s dovada ca te-ai ferit, o miscare inceputa cu 0,13 s prea tarziu e inca buna, iar o ghemuire, un scut sau o saritura terminate cu 0,3 s prea devreme tot te salveaza.
- Evitare la limita (ultimele 280 ms, cu camera 400) = "PERFECT": o clipa de incetinire (0,26 s) si plus la atacul epic.
- Dupa ce esti lovit: 2,4 s invulnerabil, scorpionul se lauda 1,8-2,6 s cu garda jos (poti lovi inapoi), iar atacul urmator vine cu 1,5 s mai tarziu.
- Jocul se adapteaza: cui ii e greu primeste avertizari cu pana la 20% mai lungi, pauze cu pana la 40% mai lungi si un scorpion mai slab; cine joaca foarte bine primeste cel mult cu 5% mai putin timp, iar scorpionul nu mai devine mai tare.
- Efort: cel mult 9 sarituri si 9 ghemuiri pe minut, niciodata aceeasi miscare mai mult de 3 ori la rand.
- 5 inimi: una inapoi la fiecare baterie sparta, una la marea furtuna, una dupa 3 eschive la rand cand mai ai cel mult 4, si una de la prieten, o data pe faza, cand ramai cu ultima. La zero reiei faza cu toate inimile; 70% din ce ai stricat in ea ramane stricat (cate 5% in plus la fiecare reluare), iar scorpionul e mai slab. Cine pierde in marea furtuna reia cu miezul la cel mult 45%, deci aproape de ea.
- O lupta buna: cam 1:40-2:15; un copil care o joaca prima oara la camera: 3-4 minute, de obicei fara sa reia. Cine doar evita si nu il ocoleste niciodata castiga si el, in cam 2,5 minute. Cine nu face nimic pierde, dar abia dupa un minut. Masuratorile: `src/act/sim/bot.test.ts` (profilul `BEGINNER` e copilul de prima oara).
- Fara lectii: cuvantul miscarii (Fugi, Sari, Jos, Scut) apare la primele trei atacuri de fiecare fel si din nou dupa ce ai fost lovit de el; mic, fara placa, langa erou si in afara semnelor de pe podea (cercul, dunga atacului in linie). Vine cu 0,7 s (camera 1,1 s) inainte ca miscarea sa inceapa sa conteze: cine il citeste si face imediat ce scrie e in siguranta. Cat se vede, insigna atacului epic tace. Drumul spre flanc se arata doar cui nu l-a gasit.
- Fiecare lovitura se simte: oprire de 55-90 ms, scantei, sunet, recul, camera. Urechea aude daca a fost bine: treaz, lama aluneca pe placi (zgarietura, incet); intr-o deschidere, lovitura intra adanc, cu 4-9 dB mai tare.
- Aurul vine spre tine, albastrul e al tau (docs/GHID-VIZUAL.md).
- Energia se vede de la 3 metri: dupa o lovitura apare mare, 2,4 s, bateria (sau miezul) atinsa, cu 5 celule care se crapa pe rand; ce s-a pierdut ramane alb 0,8 s, si pe bara de sus. "×n la rand" numara doar loviturile din deschideri; cele date cand e treaz nu primesc numar.
- Un singur indemn pentru atacul epic odata: intai ajutorul, apoi desenul de langa erou pana la primul atac epic, dupa aceea insigna. Totul tace cum ridici sabia sau lovesti.

## Camera
- Fara buton apasat, mana cu care ai tinut sabia in contur devine mana eroului, a pictogramelor si a scutului.
- X-ul: cand culorile nu se vad (lumina slaba) conteaza unde au stat incheieturile in ultima zecime de secunda, nu un singur cadru; manerul se masoara fata de incheieturi, deci culoarea invatata poate fi chiar manerul. Doua maini care se despart din fata pieptului nu sunt o taietura.
- Daca trece cineva prin fata si urmarirea il ia pe el, eroul sta: fara pasi si taieturi, dupa 0,7 s pauza, apoi iar jucatorul.
- Proba miscarilor: numaratoarea (8 s) sta cat te misti sau ai mainile impreunate, "Incepem!" apare doar la sfarsit. Maini impreunate fara scut: placa X bate si scrie "Mainile mai sus, ca un X mare!".
- "Nu vad sabia" e un card mic, dreapta jos, care nu acopera indemnul de langa erou.
