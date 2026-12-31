# Nivelul 1: Prima scânteie. „Taie și construiește”

Cod: `src/atelier`, pagina `atelier.html`, imagini-țintă `docs/concept/nivelul-1/`.

**O singură idee: tu tai, din ce tai se construiește un robot, iar el rămâne exact așa cum l-ai tăiat.** Tăiat strâmb = un robot strâmb, haios, care merge oricum.

## Povestea
Lumina a dispărut din oraș. Șurubel a făcut o sabie, dar nu are cu cine s-o încerce. Aruncă în aer blocuri de cristal; în fiecare se vede, ca o umbră aurie, o piesă de robot. Tai ce e în plus, piesa zboară și se prinde pe robot. La urmă robotul se trezește.

## Cum se joacă
- Un bloc sare în fața eroului și plutește. Pe el sunt 1-3 **linii albe** care despart piesa de rest. O lovitură pe direcția unei linii taie blocul **chiar pe unde ai tăiat** (geometrie adevărată, `src/titan/art/slice.ts`), bucata zboară, fața tăiată luminează albastru.
- Liniile unui bloc se taie **în orice ordine**. Lovitura se potrivește cu cea mai apropiată linie rămasă; sensul nu contează (o linie are două capete).
- Abatere: până la 14° = tăietură curată (se îndreaptă singură pe linie, sunet limpede, „Curat!”); până la 40° = merge, dar rămâne strâmb, iar abaterea se vede pentru totdeauna pe robot; mai mult = sabia alunecă, scântei, fără pedeapsă. Cu camera: 18° / 45°.
- Dacă nu faci nimic, blocul coboară încet, Șurubel îl împinge înapoi sus. După a doua cădere taie el o linie, strâmb. Nu se poate bloca.
- Piesa terminată zboară pe platformă, se înșurubează, robotul reacționează (un picior bate din talpă, o mână salută).
- **Dintr-o suflare**: toate liniile unui bloc în 1,6 s (corp 2,4 s) = artificii și Șurubel aplaudă. Doar pentru frumusețe.

## Trei părți (~100 s)
| | Partea | Ce se întâmplă | Se poate pierde? |
|---|---|---|---|
| 0 | **Piesele** (~35 s) | 5 blocuri: două tălpi (o linie), butoiul (două paralele), un braț (două în unghi), celălalt braț (două). Întâi culcat și în picioare, apoi oblic. | nu |
| 1 | **Banda o ia razna** (~30 s) | Mașina lui Șurubel se grăbește: blocuri care se rotesc încet (linia se rotește cu ele), două deodată (tai la care se potrivește), capul cu trei linii. De două ori trece prin aer **Șurubel** agățat de un cârlig, sau ghiveciul lui: **nu tăia!** Dacă tai, îi zboară antena/planta și se supără haios. | nu |
| 2 | **S-a trezit!** (~40 s) | Robotul clipește, râde și începe să jongleze cu tot ce găsește: lăzi, roți, arcuri. Le aruncă spre tine în arc: le tai în aer, din orice unghi, înainte să ajungă; din când în când una are linie albă și, tăiată curat, se întoarce la el și îl face să se clatine. Ritmul crește: una, două, trei la rând. Apoi arcul din piept îi sare: îngenunchează, ușița se deschide, trei tăieturi pe linii, sabia sus: **scânteia** îi intră în piept. Lămpile atelierului se aprind în val, apoi primele ferestre ale orașului. | 5 inimi; o lovitură = o inimă; reia partea |
Finalul nu se poate rata: după 6 s fără sabie sus, o face eroul singur.

## Ce simți
Tăietura e totul: oprire de 60 ms, bucățile se despart pe unghiul tău, fața tăiată strălucește, așchii, sunet care urcă un ton la fiecare tăietură din același bloc. Obiectele tăiate lângă cameră trec pe lângă ea.
Robotul e modelul `dummy.glb`, desfăcut pe piese (`base foot_L/R spring body arm_L/R hand_L/R head`). Fiecare abatere devine o rotație sau o scurtare a piesei (cel mult 14° / 15%), păstrată până la cartonașul final: „Robotul tău”.

## Ce nu are voie să devină
Șir de comenzi „taie așa!” cu text. Fără blocat pe linie (regula veche). Fără mișcare stânga-dreapta: aici înveți doar sabia.


## Starea (30 dec 2026)
Se joacă de la început la sfârșit la `/atelier.html`: cu mouse și taste, sau privit (`?mode=demo`). `?part=0..2&only=1` = o singură parte. Nejudecat încă de Vlad și nelegat în joc.

**Făcut:** toate cele trei părți, finalul cu scânteia, cartonașele (poveste, pauză, pierdut, câștigat), sunetul și muzica, mâna stângă, română și engleză. Probe în browser: `node scripts/atelier/play.mjs --how demo|keys [--click] [--part n --only]`.

**Măsurat:** 100 de semințe pentru fiecare bot, toate terminate. Mijlocul duratei: 73–101 s pe taste, 87–110 s în ritmul pentru corp. Cel bun nu pierde niciodată; copilul reia cel mult o dată; cel lent reia o dată sau de două ori pe taste, cel mult o dată cu corpul. 60 fps, cel mult 143 de desenări.

**Schimbat față de plan, și de ce:**
- Strâmbătura e mai mare: 80% din greșeală, cel mult 28° (nu 14°), iar tăietura mușcă și din piesă. La 14° nu se vedea de departe. Tălpile, arcul, butoiul și brațele se înclină mai puțin decât greșeala, altfel robotul se desface; mâinile, urechile și capul o arată întreagă.
- O reluare a jocului cu robotul pornește cu două aruncări înainte de locul pierderii și e mai lentă de fiecare dată (cu 25%, de cel mult patru ori). Înainte, un jucător lent relua la nesfârșit.
- O aruncare tăiată curat pe linie și întoarsă la robot dă înapoi o inimă.
- Cu corpul, „dintr-o suflare” are 2,6 s în loc de 2,4.
- Clicul simplu și J taie linia cea mai potrivită, dar vizibil pe lângă: cine doar apasă termină cu o stea și un robot strâmb.
- La final robotul stă lângă erou, nu în fața lui: sabia ridicată îi ascundea pieptul.

**Runda a doua (30 dec), după imaginile-țintă:**
- În timpul jocului doar atelierul e în amurg, cu lămpile stinse; eroul, robotul și blocurile își păstrează lumina. La scânteie lumina pornește de la robot și aprinde pe rând podeaua, rafturile și lămpile. Afară rămâne seară, ca să se vadă ferestrele orașului.
- Aruncările pleacă din mâini, ocolesc larg capul și intră spre erou sub fața robotului. Bucățile tăiate zboară în lături și se micșorează înainte să ajungă la cameră.
- Ce se poate trimite înapoi e mereu o minge albastră cu nituri luminoase, singurul lucru rotund pe care îl aruncă.

**Neîncercat:** camera cu sabia adevărată; sunetul ascultat cu urechea (doar pornit, fără erori); un copil adevărat; un telefon adevărat (doar o fereastră de 844×390).

**Slab încă:** robotul are mâini rotunde, fără degete ca în imaginea-țintă; podeaua nu are luciul din imagini.
