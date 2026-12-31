# Cinci niveluri de luptă cu sabia (concept, 2026-12-31)

**Aprobat de Vlad pe 2026-12-31.** După saltul epic: „adapteaza nivelurile 3,4,5 la aceasta idee si implementeaza-le”. Varianta pentru Vlad, cu imagini: https://claude.ai/artifact/U1Sxkixo6kJmmhaLm6DL5B. Imaginile: `docs/concept/lupte/`.

Cererea lui Vlad, 2026-12-31: modificările dinainte (nivelurile 1-3 și 5 noi) nu sunt ok; nivelul 4 e ok și rămâne; toate nivelurile pot fi lupte cu sabia, cu elemente noi în fiecare; primele se axează pe evitarea obstacolelor, apoi vin atacuri tot mai sofisticate; nivelul 5 poate exploata combourile săritură + atac și ghemuit + atac; camera mereu din spatele eroului.

## Pe scurt
Cinci lupte. Fiecare nivel aduce un singur lucru nou cu sabia, iar ce ai învățat rămâne valabil mai departe.

| Nivel | Ferit / atac | Nou cu sabia | Ce are doar el |
|---|---|---|---|
| 1. Manechinul scăpat de sub control | 75 / 25 | lovești imediat după ce te-ai ferit | obstacolele sunt brațele lui; i le tai unul câte unul |
| 2. Crabul de smarald | 65 / 35 | scutul: oprești perla sau o întorci în el | cobori în viteză pe un tobogan de apă |
| 3. Cărăbușul încăpățânat | 50 / 50 | saltul epic: ghemuit, apoi sărit, doar pe drum | podul se rupe; zbori peste el |
| 4. Scorpionul electric | ca acum | citești atacul și lovești unde e descoperit | gărzile, bateriile, atacul special |
| 5. Dragonul Soarelui | același gest | sari și lovești, te ghemuiești și lovești | trece în zbor pe lângă tine, apoi lupți pe spatele lui |

Procentele spun direcția, nu sunt măsurate.

Reguli comune: camera stă mereu în spatele eroului. Lovești ce are ochi și lumină, te ferești de lucruri. **Doar scutul oprește sau întoarce ce zboară spre tine; sabia lovește numai adversari** (Vlad, 2026-12-31). Fiecare lovitură bună rupe ceva din adversar și ruptura rămâne până la final. Între două mișcări cerute trec cel puțin 1,5 s, ca la Scorpion; tensiunea crește din viteza imaginii, nu din grabă. Fără fente. Semne scurte și discrete.

## Nivelul 1: Manechinul scăpat de sub control
Atelierul, la apus. Manechinul de antrenament a luat-o razna: se învârte în fața ta și mătură cu patru brațe lungi. Aici înveți să te ferești.
Lovitura: una singură, din orice direcție. Fiecare ferire reușită o deschide pe următoarea.
| Ce vezi | Ce faci |
|---|---|
| un braț mătură pe jos | sari |
| un braț trece la înălțimea capului | jos |
| un piston mare coboară deasupra ta | pas |
| brațul se înțepenește după ce te-a ratat | lovești: brațul sare din loc |
1. **Încălzirea**: câte un braț odată, mereu cu loc de lovit după el.
2. **Pistoanele**: coboară din tavan, când pe o parte, când pe cealaltă, printre brațe.
3. **Caruselul**: se învârte tot mai tare și brațele vin sus și jos. Când rămâne fără ele, lovești cât poți până i se oprește motorul.
Primești: scutul de lumină (scânteia din sabie se aprinde și când îți încrucișezi brațele).

## Nivelul 2: Crabul de smarald
Dimineața, un tobogan de apă printre cascade. Aluneci în viteză, iar Crabul fuge cu spatele în fața ta și strică drumul.
Nou: **scutul** (brațele în X). Crabul aruncă perle mari, lucioase, fără ochi. Scutul ridicat la timp întoarce perla în el; ridicat prea devreme, doar o oprește. Lovit de perla lui, Crabul amețește și alunecă aproape de tine: atunci îi spargi o placă cu sabia.
| Ce vezi | Ce faci |
|---|---|
| izbește apa cu ambii clești: val peste tot canalul | sari |
| un clește trece la înălțimea capului | jos |
| un trunchi vine pe o parte a canalului | pas |
| o perlă zboară spre pieptul tău | scutul |
| Crabul amețit, lângă tine | sabia: îi sare o placă |
1. **Toboganul**: valuri, clești și trunchiuri; perlele vin singure și se întorc ușor.
2. **Pragurile**: apa cade în trepte, obstacolele vin legate câte două, apoi o perlă.
3. **Bazinul**: ca la tenis, cu aceeași perlă, de la un scut la un clește, cu pauze destule pentru brațe. A treia oară o ia în nas.
Primești: cleștele de smarald, prins pe scut.

## Saltul epic (ideea lui Vlad, 2026-12-31)
„saritura epica, ghemuit -> sarit, ceva ce jucatorul trebuie sa faca doar de cateva ori pe nivel, de la nivelul 3 in sus”; apoi: „nu as complica boss fights cu mecanica asta (...) hai sa pastram saritura epica pentru obstacole mari din drumurile pana la bossi”.
- **Doar pe drum**, de 2-3 ori pe nivel, de la nivelul 3 în sus. Niciodată la boss, fără lovitură legată de el.
- Obstacolul uriaș se vede de departe. La margine se aprinde un cerc de lumină: acolo te ghemuiești (~0,5 s), apoi sari.
- **Doar peste goluri sau lucruri plate** (Vlad, 2026-12-31): vezi mereu ce e dincolo și unde aterizezi; locul are un al doilea cerc.
- **În cerc, `duck` = încărcare, nu alunecare**; eroul pleacă la sfârșitul ghemuitului (`duck` devine fals), nu la `jump`. În 1296 de probe simulate ghemuitul a fost citit mereu ca `duck` (~0,14-0,23 s), ridicarea mereu la ~0,13 s, `jump` abia la ~0,3 s și pierdut în 13% la sărituri de 8 cm.
- La cerc timpul încetinește până faci gestul. În preajma lui nimic pe sub care să te ghemuiești. Săritură directă, fără ghemuit = treci la limită, eroul se prinde de margine și urcă.
- Nu iese: eroul se prinde de margine și se cațără. Pierzi avântul, nu o inimă.
- 3: podul rupt, canalul cu moara culcată în apă, șanțul din fața porții. 4: prăpastia cu fulgere. 5: golul dintre podurile de nori, deasupra soarelui.
- Camera citește deja ghemuit urmat de săritură (`duck under, jump out of it` în `src/comun/input/body.test.ts`), dar doar cu mișcări simulate.

**Cameră și viteză** (mereu din spate): săritură = camera urcă puțin, o clipă mai lent la vârf, zguduitură mică; ghemuit = coboară odată cu el, obstacolul trece razant, mic impuls după; amândouă fine. Salt epic = se apropie și sunetul scade la ghemuit, țâșnește și se deschide larg la salt, timp mult încetinit sus, cădere repede, aterizare cu praf și undă.

## Nivelul 3: Drumul de seară și Cărăbușul (aprobat)
Podul lung de piatră, seara. Întâi drumul, apoi Cărăbușul la poarta orașului. Nou: **saltul epic**, pe drum.
**Drumul** (~70 s): feririle știute (sari, jos, pas), hoți mici de lovit și cele trei salturi. Cărăbușul fuge în față și strică podul în urma lui, așa că fiecare gol e făcut de el.
1. **Podul rupt**: primul salt, cu timp mult, peste un gol.
2. **Canalul**: lat, cu resturile unei mori culcate în apă, sub nivelul drumului.
3. **Șanțul**: în fața porții, cu Cărăbușul dincolo; aterizezi în fața lui.
**Cărăbușul** (~50 s): doar mișcări știute. Mătură cu coarnele jos / sus (sari / jos), vine în goană (pas, se înfige în poartă și rămâne cu spatele), aruncă pietre (scutul le întoarce). Fiecare greșeală a lui îți dă loc de lovit; armura îi sare placă cu placă.
Ce nu e: fără lasou (respins), fără seria care împinge (respinsă), fără gesturi legate la boss.
De ce nu e drumul din nivelul 4: acolo plăcerea sunt șirurile de hoți; aici sunt golurile uriașe, podul care se rupe sub tine și înălțimea.

## Nivelul 4: Scorpionul electric
Rămâne cum e: drumul, gărzile, Scorpionul. Se schimbă doar:
- **drumul** primește două salturi epice, în locul unor obstacole, nu în plus: prăpastia cu fulgere și strada prăbușită; plate, cu aterizarea vizibilă;
- **Arcașul**: săgeata oprită cu scutul se întoarce singură în el; sabia nu mai trimite săgeți;
- camera din arene, din spate (făcut).
 Aici folosești împreună tot ce ai învățat: feririle și scutul. Nou e atacul special și faptul că trebuie să-l ocolești ca să-l lovești unde e descoperit.

## Nivelul 5: Dragonul Soarelui
**Drumul** (`src/pod`) primește două salturi epice, în locul unor obstacole: golul dintre două poduri de nori și ultimul, peste marea de foc, cu terasa Dragonului dincolo. Lupta nu are salt epic; pe spatele Dragonului se ajunge de la sine, la ultima trecere.

Nou: **ferirea și atacul sunt un singur gest.** La Scorpion te ferești, apoi lovești cât e deschis. Dragonul nu stă: ținta există doar cât trece pe lângă tine. Dacă doar te ferești, scapi, dar pierzi trecerea.
- **Săritură + atac**: ținta e sus. Sari peste foc și tai din aer, de sus în jos. În joc eroul zboară până la creasta lui, iar timpul încetinește o clipă.
- **Ghemuit + atac**: ținta e deasupra ta. Te lași jos și tai lat, iar eroul alunecă pe sub toată burta lui.
- **Dus-întors**: o săritură + atac, apoi, după ce Dragonul se întoarce, o ghemuire + atac. Apare de două-trei ori în toată lupta.
| Ce vezi | Ce faci | Ce se întâmplă |
|---|---|---|
| vine razant, cu un val de foc în față | sari + atac | îi crapi creasta și țâșnește lumină |
| zboară jos, pe deasupra ta | ghemuit + atac | o dâră de scântei îi deschide platoșa |
| aruncă o minge de foc | scutul, la timp: se întoarce în el | se clatină și trecerea următoare e mai lentă |
| suflă foc drept spre tine | scutul | doar scapi |
1. **Primele treceri**: Dragonul vine încet și de departe, câte un singur combo odată.
2. **Vânătoarea**: treceri tot mai spectaculoase, amestecate. Armura cade bucată cu bucată și nu se mai pune la loc.
3. **Pe spatele lui**: la ultima trecere aterizezi pe el. 30-40 s de alergare în zbor, spre soarele închis în colivie. Hoții cu lumină țin lanțurile: unii sus, deasupra crestelor (sari + atac), alții jos, sub aripi (ghemuit + atac). Ultima lovitură nu se poate rata: lanțul se rupe, soarele iese și se face dimineață.
De ce nu seamănă cu Scorpionul: fără arenă în care îl ocolești, fără baterii pe laterale, fără atacuri cu coada. El trece pe lângă tine, apoi tu ajungi pe el.

## Cu corpul
Combourile cer sărit și lovit în fața camerei. Lovitura se ia în seamă și dacă vine puțin după aterizare. Între săritură și ghemuire trece timp de aterizat normal. Punct de pornire: cel mult 6 sărituri cu atac și 6 ghemuiri cu atac pe minut; se reglează la probă.

## Riscul cel mare
Gărzile din nivelul 4 au deja „sari, apoi lovești de sus”. Nivelul 5 ține doar dacă gestul unic se simte altfel. De aceea primul pas, dacă se aprobă conceptul, e o probă mică a celor două combouri, cu forme simple și camera adevărată.
