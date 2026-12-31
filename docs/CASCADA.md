# Nivelul 2: Crabul de smarald. „Desenează-ți drumul”

Cod: `src/cascada`, pagina `cascada.html`, imagini-țintă `docs/concept/nivelul-2/`.

**O singură idee: trăsătura sabiei devine o rampă de lumină în apa cascadei și urci pe ea. Mergi încotro desenezi.**

## Povestea
Lumina scursă din oraș a rămas prinsă sus, în roțile de apă ale cascadelor. Crabul își lustruiește cleștii în lumina aceea și nu vrea s-o dea. Cascada e singurul drum în sus, iar el vine după tine.

## Cum se joacă
Cascada e un perete de apă înalt, lumea urcă pe verticală; camera urcă odată cu eroul, din spatele lui. Lățimea de joc: x de la -5 la 5.
- **`/`** = rampă care urcă spre dreapta, **`\`** = spre stânga, **`|`** = țâșnitoare, un salt drept în sus, scurt, **`—`** = pod plat: te ține pe loc și oprește ce cade pe tine. Contează linia, nu sensul în care ai tras-o (o linie are două capete). Unghiul adevărat se păstrează: mai culcat = mai departe în lateral, mai drept = mai sus. Sub 20° e pod, peste 72° e țâșnitoare.
- Eroul aleargă singur pe rampa nouă (3,2 unități în 0,45 s) și sare de la capătul ei; ai **0,9 s de plutire** (corp 1,6 s) ca să o desenezi pe următoarea. Dacă nu, alunecă în jos cu apa, tot mai repede, până desenezi: nu cade niciodată de tot. Trăsătura făcută cât încă aleargă se ține minte: cine desenează în ritm urcă fără oprire și prinde viteză (până la +35%).
- Rampele îngheață apa 2,5 s, apoi se topesc în picături.
- La marginea pânzei de apă sunt stânci: rampa se oprește în ele, eroul ricoșează spre mijloc.
- **Tastatură**: A/← desenează `\`, D/→ desenează `/`, W/↑/spațiu `|`, S/↓ `—`; mouse: trasezi linia. Camera: orice lovitură.
- **Scântei** pe trasee curbe: arată un drum bun. **Roțile de apă**: treci prin ele și se pornesc, lumina curge în jos pe cascadă.
- **Crabul și spuma** urcă de jos cu viteză potrivită după tine: niciodată mai departe de 9 unități, te prinde doar dacă stai. Prins: te aruncă în sus cu cleștele (o inimă din 4), râde, coboară puțin.

## Trei părți (~110 s)
| | Partea | Nou |
|---|---|---|
| 0 | **În sus!** (~30 s, 45 u) | doar urci: întâi zigzag larg, apoi prima roată, prima despărțire (drum larg cu puține scântei / drum strâmt cu multe). Crabul apare abia la jumătate, din spumă |
| 1 | **Cleștele** (~40 s, 60 u) | bușteni și ghivece cad pe apă (umbră și stropi cu 1,3 s înainte; corp 1,9): ocolești cu o rampă în partea cealaltă sau îi oprești cu un pod, iar bușteanul se rostogolește în josul rampei **în capul crabului**. Cleștele țâșnește prin apă din lateral (bule aurii cu 1,4 s înainte): rămâi în partea lui și te prinde. Vârtejuri care te trag într-o parte |
| 2 | **Toboganul** (~40 s) | sus, la buza cascadei. Crabul te-a ajuns și se cațără spre roata cea mare, de trei ori, din altă parte. Acum desenezi rampe **sub picioarele lui**: el merge pe ce desenezi. O rampă care coboară departe de roată = crabul alunecă de-a lungul ei, lovește o stâncă, îi sare o placă aurie. O dată are nevoie de două rampe legate, a treia oară de trei: îl trimiți în zigzag prin toate roțile, care se pornesc, până jos, într-un pleoscăit uriaș |
În partea 2 rolurile se schimbă: aceeași unealtă, întoarsă pe dos. Eroul stă pe marginea de sus, iar trăsăturile lui apar în fața crabului. Dacă ajunge la roată, o oprește, stropește (o inimă) și cade înapoi.

## Final
Crabul, ud leoarcă, scoate un ochi din apă, recunoaște că a fost cel mai bun tobogan din viața lui și îți dă un clește lustruit: scutul. Toată cascada curge aurie.

## Ce simți
Viteză în sus, stropi, fiecare rampă îngheață cu un pocnet de cristal și cântă o notă mai sus. Drumul tău rămâne o clipă desenat în spate. Când camera se oprește sus se vede orașul.

## Ce nu are voie să devină
Benzi, obstacole pe care le sari la comandă, sărit din platformă în platformă gata făcută. Drumul îl faci tu. Fără linie arătată „desenează așa”: doar scânteile sugerează.

## Starea (30 decembrie 2026)
**Făcut**: nivelul întreg, de la prima linie la apa aurie: reguli, bot, teste, imagine, efecte, sunet și muzică, carduri în română și engleză, pagina `cascada.html` cu opțiunile de la `zbor.html`. Pentru probe: `node scripts/cascada/play.mjs --how demo|keys|mouse` (la `keys` și `mouse` alege botul, dar fiecare linie trece prin tastatura sau mouse-ul adevărat). Modelele peisajului: `blender/cascada_kit.py`, în `public/models/joc/cascada/`.

**Schimbat față de plan, și de ce**
- `—` e **acoperiș deasupra capului**, nu pod sub picioare: eroul se agață de el, iar ce cade se oprește în el. Un pod sub picioare nu apăra de nimic din ce vine de sus.
- Crabul stă la cel mult **4,5 unități** în urmă (nu 9). La 9 nu se vedea niciodată; acum cleștii și ochii lui sunt aproape mereu în josul imaginii, iar când se apropie, camera coboară și îl arată întreg.
- Toboganul are **patru runde**, cu 1, 2, 2 și 3 rampe legate: cu trei runde partea a treia era prea scurtă. Eroul stă pe o terasă în fața bazinului, puțin mai jos, văzut de la genunchi în sus. Roata cea mare a coborât (9,8 unități de urcat, nu 13,4), așa că roata, crabul și locul unde desenezi încap împreună, de aproape.
- Inimile le ia numai crabul (aruncatul, cleștele, roata). Buștenii și ghivecele doar te dau jos.
- Mouse-ul și tastele trec prin `StrokeInput` (al nivelului), nu prin `KeysInput`: acolo un clic simplu dă un unghi la întâmplare, iar aici unghiul este mișcarea.
- **Combinații noi** în urcare: în partea 1 un stâlp cu două drumuri (doar scântei, sau un vârtej care te trage și o roată chiar deasupra lui); în partea 2 perechi legate, a doua amenințare pornind din mers (buștean apoi clește, clește apoi buștean sau ghiveci), și încă un vârtej cu roată. În fața camerei a doua vine mai târziu.
- **Finalul**: lumina pornește din roata mare și coboară cu apa; aprinde pe rând roțile, ferestrele turnurilor, apoi orașul. Eroul întreg, cu sabia jos, lateral. Crabul își întinde cleștele.
- Când cleștele lovește din lateral, brațul acela lipsește de lângă corpul crabului.
- Durata, măsurată cu boți (10 semințe fiecare, toți termină fără reluare): bun la taste 66–78 s, bun cu corpul 70–81 s, copil la taste 104–119 s, copil cu corpul 90–104 s, încet cu corpul 120–136 s.

**Neîncercat**: camera adevărată și un om adevărat (toate cifrele vin de la boți), sunetul ascultat cu urechea (măsurat doar ca nivel), telefon și ecran îngust.
