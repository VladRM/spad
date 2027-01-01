# Drumul, regula nouă (drumul principal din 2026-12-29)

Vlad: „drumul e în continuare foarte slab dpdv gameplay. nu e imediat, vizual, clar ce trebuie să ataci și ce să ocolești. ba chiar contraintuitiv.”
Greșeala: loveai obiecte (felinare) și te fereai de creaturi. Cu o sabie în mână te aștepți la invers.

Vlad, după varianta brută (29 dec): „drumul e mult mai bun acum. Tot nu e perfect, dar e un punct bun de plecare din punct de vedere gameplay și felul în care sunt telegrafiate pericolele.” Apoi a cerut finisaj vizual.

Joc: `drum.html` și nivelul 4 din `joc.html`. Cod: `src/drum-nou`. Drumul vechi a fost șters pe 2026-12-29 la cererea lui Vlad; din `src/drum` a rămas doar prototipul `simplu`, din care vin figurile de rezervă.

Copii de siguranță: `arhiva/drum-inainte-de-regula-noua-2026-12-29` (înainte de regulă) și `arhiva/drum-nou-inainte-de-finisaj-2026-12-29` (regula nouă, înainte de finisaj; testele se numesc acolo `*.test.ts.txt`; `src-joc/main.ts` și `scripts-drum/joc-level4.mjs` sunt cele care legau nivelul 4 de drumul vechi).

## Regula, fără excepții
**Are ochi și o lumină? Lovește-l. E un lucru? Ferește-te.**

| | Ce e | Răspuns |
|---|---|---|
| `bug` | hoț mic zburător (gândac sau molie), cu fața la tine, la înălțimea pieptului, cu o lumină furată în brațe; vin în șiruri | sabia, câte o lovitură |
| `spider` | păianjen mare în mijlocul plasei, lumina în brațe; lovit el, cade plasa | sabia |
| `thief` | hoțul-șef; doar când vine aproape, cu lumina aprinsă | sabia |
| `barrel` | bolovan uriaș, mai înalt decât eroul, se rostogolește pe banda lui (cel mai mare, pe două) | pas |
| `cart` | căruță plină cu bolovani, nimeni pe ea | pas |
| `log` | buștean gros, jos, peste toată strada | sari |
| `beam` | buștean gros atârnat pe două frânghii, la înălțimea capului, peste toată strada; cer deasupra, gol dedesubt | jos |

- **Hoții** poartă toți aceeași semnătură: ochi mari, față, și lumina rece alb-albastră din brațe, cel mai luminos lucru din imagine. Lovești hoțul, niciodată lampa: el se dă peste cap, lumina zboară la un stâlp și aprinde strada.
- **Obiectele** nu au ochi, față, lampă sau strălucire. Lemn gros, piatră, fier; un accent auriu discret pe muchii. Forma spune mișcarea.
- **Povestea:** hoții fug cu lumina și răstoarnă lucruri în urma lor, ca să te oprească.
- Un hoț ratat pleacă râzând cu lumina; nu te împiedici. Un obiect atins: te împiedici, fără inimi pierdute. Lovit cu sabia, un obiect doar face „clanc”.
- Pe drum rămân patru mișcări: pas, sari, jos, sabia. Scutul se învață în arenă.
- Sabia e plăcerea principală: șiruri de hoți în ritm, câte o lovitură; feritul e punctuația.
- Fără benzi, săgeți sau cercuri desenate; cuvântul mare apare doar la prima întâlnire. Arenele nu se schimbă.

## Ce a arătat testul de claritate
Privitori noi (modele, nu copii), o singură privire, fără cuvinte pe ecran: „lovești, pas la o parte, sari sau te apleci?”
- Drumul vechi: 22 din 42 (52%).
- Schimbate în urma testului: tăvălugul (păreau butoaie de sărit) → bolovan; grinda (părea gard de sărit) → poartă (75%, „zid închis”) → buștean pe frânghii; hoții din spatele căruței păreau călare pe ea → apar abia când obiectul e aproape trecut.
- Cu poarta: 79 din 88 (90%), poarta 18 din 24 (75%).
- Varianta de acum, cu bușteanul pe frânghii: 8 privitori noi × 11 cadre, 88 din 88; bușteanul 32 din 32. De departe atârnă mai sus decât înălțimea lui adevărată și coboară până la 0,7 s înainte de atingere, altfel pare jos pe stradă.

## Finisajul vizual (2026-12-29)
Regulile, ritmul, zonele de lovire și testele lor au rămas identice. S-a schimbat doar imaginea: hoți, păianjen, hoțul cel mare, obiecte, erou, lovituri, oraș, caldarâm ud, lumină, cameră, semnele de pe ecran. Țintele desenate: `docs/concept/drum/tinte-finisaj`.

Ce am învățat:
- **Căruța** trebuie să fie o grămadă joasă de pietre pe două roți drepte. Cu o piatră-„cap”, roți înclinate și hulube deschise la culoare părea o făptură și unii voiau s-o lovească.
- **Bolovanul** trebuie să fie întreg și greu: fațete gri neregulate, fără linii care par crăpături, fără pietricele în jur cât se apropie, praf puțin.
- Hoții nu apar dintr-odată: gândacii sar de pe acoperișuri, păianjenul coboară pe fir.

Testul de claritate, toate rundele (privitori-modele, nu copii; grupurile diferă între ele cu câteva procente):

| Runda | Corect | Observații |
|---|---|---|
| 1, 2, 3 | 93%, 94,5%, 96,1% | la runda 3 căruța 14 din 16 |
| 4 | 191 din 192 | trecut |
| 5 | 120 din 128 | bolovanul 12 din 16 |
| 6 | 183 din 192 | o imagine prost aleasă, înlocuită după aceea |
| 7 | 176 din 192 | căruța 27 din 36, bolovanul 20 din 24 |
| 7, pereche | 117 din 128, vechi 123 din 128 | căruța se citea mai slab decât înainte de finisaj |
| 8, pereche | 184 din 192, vechi 124 din 128 | căruța 36 din 36; un privitor lovea bolovanul |
| 9 (varianta de acum) | 128 din 128 | aceleași imagini ca la runda 8, cu bolovanul nou |

Bușteanul atârnat a rămas același între rundele 8 și 9 (30 din 36, apoi 24 din 24): și înainte de finisaj, câte un privitor sare peste el.

## Mărime constantă (2026-12-29, după ce a jucat Vlad)
Regulă: **orice lucru de pe drum are o singură mărime, de la prima apariție până la atingere.** Pe ecran crește doar pentru că se apropie. Înainte, obiectele, hoții și șeful lor erau desenați de până la 2 ori mai mari de departe, ca să atragă atenția; Vlad: „nu are sens”, „arată aiurea”. Nici aruncatele, nici cei care abia apar nu mai cresc pe loc.
- Mărimile alese: bolovan 1; car 1,12 (pe două benzi 1,06); buștean 1,15 grosime, și jos, și pe frânghii; gândac 1,12; păianjen 1,5; șeful 1,4.
- Ce ajută acum la distanță: strada mai liniștită în spatele obiectului, marginea de sus luminată, mișcarea, intrarea dintre case sau pe fir. Un obiect acoperit de altul stă în ceață până se eliberează, altfel pare așezat peste primul.
- Test de claritate cu mărimea constantă: 126 din 128 (șeful 14 din 16, o poză în care un bolovan trecea chiar pe lângă erou), apoi, cu poza schimbată și detaliile reparate, 128 din 128.
- Se verifică singur: `src/drum-nou/art/size.test.ts` (fără browser) și `node scripts/drum/size.mjs` (în jocul adevărat).

## Rămâne de încercat sau de îmbunătățit
Un copil adevărat; camera și sabia reale, stânga; sunetele noi. Bușteanul atârnat acoperă o clipă sfertul de sus al imaginii. Înainte de o împiedicare lumea aproape stă pe loc (așa cer regulile). Cine se ridică prea devreme atinge o clipă bușteanul cu capul, deși jocul îl socotește ferit. „SABIA SUS” și cartonașul de pierdere folosesc încă desenele vechi ale gărzilor.

## Ghidurile de mișcare: discrete, scurte, „Jos!” mai sus (2026-12-29, după ce a jucat Vlad)

Vlad: ghidul de aplecare apărea prea jos („nici dacă te-ai apleca nu reușești să te ferești”), iar toate ghidurile erau „prea in your face” și prea lungi. Valabil pentru drum, mini-arene, gărzi și Scorpion.

- Toate valorile stau într-un singur loc: `src/comun/fx/guides.ts` (`GUIDE`): lumină, grosimea liniilor, strălucire, mărimea și opacitatea cuvântului, cât țin, înălțimile pentru „Jos!”. Regulile, zonele de lovire și timpul de reacție nu se schimbă de aici.
- „Jos!”: marginea de jos a benzii e la 1,37 la gărzi (înainte 1,26 lancea și 1,12 ciocanul) și la 1,43 la Scorpion (înainte 1,25; cercul exterior, care tăia eroul la talie, nu se mai desenează): deasupra căștii eroului ghemuit, la capul celui în picioare. Desenul ciocanului rotit trece și el puțin mai sus, ca să nu atingă casca.
- Durata: ghidul apare când apărea și înainte; se scurtează de la capăt. Cuvântul dispare după 60% din timpul lui inițial (`Brief`). Semnele de pe podea și din aer arată și momentul loviturii: după 60% rămâne doar o urmă slabă până la impact (`fading`).
- Fără clipit, fără fulger alb, fără salt la apariție.
- Copie dinainte: `arhiva/inainte-de-ghiduri-discrete-2026-12-29/` (aceleași căi ca în proiect).
- Runda a doua, aceeași zi (Vlad: „mai discrete vizual și mai scurte ca timp, 25% fiecare”): lumina semnelor 0,72 → 0,58 cu linii mai subțiri, urma de dinaintea loviturii cu un sfert mai slabă, cuvântul 0,76 → 0,70 ca mărime și 0,85 → 0,75 ca opacitate, durata 80% → 60% din cea inițială. Banda „Jos!” are dungi mai calme și o margine închisă dedesubt (contrast, nu lumină). Privitori simulați, doar semnele, fără cuvânt: 30 din 52 (runda întâi 36, varianta inițială 29); „Jos!” 9 din 12 (înainte 11). Copie: `arhiva/inainte-de-ghiduri-si-mai-discrete-2026-12-29/`.

## Camera din spate în arene (2026-12-31, după ce a jucat Vlad)

Vlad: în arenele de dinaintea boss-ului se vedea dintr-o parte; trebuie văzut din spatele jucătorului, ca în restul jocului.

- Mini-arenele drumului (`src/drum-nou/view/camera.ts`): înainte camera sta la 44–59° față de direcția eroului și trecea de 80° la lovitură. Acum stă drept în spate (0°), mai sus și mai departe, cu numerele luptei cu Scorpionul ca model. La pasul lateral se întoarce cu 80% din cât se întoarce eroul, ca pasul să se vadă.
- Gărzile (`src/garzi/view/camera.ts`): înainte era mutată 1,6 unități spre stânga (cam 21°); acum e drept în spate. La doi gardieni privește între ei.
- Dușmanul se vede peste capul eroului fiindcă ochiul e sus (3,7 în mini-arene, 3,4 la gărzi); la lovitură și în săritură urcă și mai mult. Nu muta camera în lateral ca să rezolvi acoperirea.
- La lovitura specială și la bucuria de după se rotește puțin (cel mult vreo 20°), nu în jurul lui.
- `src/drum-nou/view/camera.test.ts` joacă arenele și rundele și măsoară unghiurile; `SHOW=1 npx vitest run src/drum-nou/view/camera.test.ts --reporter=verbose` scrie tabelul.
- Copie dinainte: `arhiva/inainte-de-camera-din-spate-2026-12-31/`.

## Saltul epic și săgeata întoarsă (2026-12-31)

Regulile saltului: `docs/SALT.md`. Aici sunt două, câte unul spre finalul primelor două porțiuni, în locul unor obstacole. Porțiunea a treia nu are.

- **Porțiunea 1, strada prăbușită**: pavajul a căzut în pivnițele caselor; jos se văd bolțile lor, câteva cu lumina aprinsă. Casele rămân pe margini.
- **Porțiunea 2, prăpastia cu fulgere**: taie tot cartierul, deschisă în ambele părți; fulgerele cad pe lături, niciodată în față.
- Golul are 16 unități, inelul e cu 1,5 înainte de margine, aterizarea la 2,6 dincolo. Cu 3 s înainte și 2 s după cerc nu se cere altceva (`LEAPS` în `tuning.ts`). Nimic din gol nu trece de nivelul străzii, iar ceața de la capăt se ridică în apropiere, ca să se vadă aterizarea.
- **Doar scutul deviază**: săgeata arcașului oprită cu scutul se întoarce singură în el, albastră (0,42 s), și e prima lovitură. A doua o dă sabia (`hurt.by === 'return'`).
- **Săritura și ghemuitul obișnuite**: camera se deschide puțin în aer (+5°) și se apropie la ghemuit (−2,5°), cu o încetinire scurtă (`FEEL.fine`). Șirurile își păstrează ritmul.
- Fișiere: `art/town-gap.ts` (golurile), `art/town-road.ts` și `art/town.ts` (ce se dă la o parte), `view/audio-leap.ts` (sunetul; separat, fiindcă `src/punte` și `src/salt` moștenesc `RoadAudio`).

Durata întregului drum, mediană pe 24 de jocuri simulate:

| Jucător | înainte | după |
|---|---|---|
| bun, cu taste | 112,8 s | 119,0 s |
| adult, cu corpul | 137,1 s | 141,1 s |
| copil | 142,0 s | 146,5 s |
| lent | 153,5 s | 158,5 s |

Varianta de dinainte: `arhiva/drum-nou-inainte-de-salt-2026-12-31`. Neîncercat cu camera reală.

## Obstacolele, finisate din nou (2026-12-31)

Vlad: „grafica, în special despre obstacole”. Regulile, momentele și mărimile au rămas; s-au schimbat modelul și vopseaua (`blender/cast_obiecte.py`, `art/cast/heavy-mat.ts`).
- **Căruța** (cea mai slabă): se vedea doar o grămadă gri. Acum e o ladă adâncă din scânduri, cu benzi de fier și nituri; scândura din față rămâne mereu la vedere, pietrele stau în ea.
- **Bolovanul**: părea o minge cu fețe egale, aproape neagră de aproape. Fețe mari și mici neregulate, muchii tocite mai deschise, mușchi în câteva pete mari. Tot fără crăpături.
- **Bușteanul de jos**: coaja și fierul puțin mai deschise, ca să se desprindă de caldarâm de departe.
- **Bușteanul pe frânghii**: neschimbat, era bun.
- **Lemnele, refăcute** (Vlad: „lemnele care apar pe drum”; uneltele în `blender/lemn.py`). Bușteanul de jos: plăci groase de scoarță, locuri jupuite, cioturi, mușchi, două cercuri de fier bătut. Cel atârnat: pe jumătate cojit, crăpături, urme de topor, capete rupte în așchii, frânghii cu nod gros și fire desfăcute. Planșa: `docs/demo/lupte/foc-si-lemne-inainte-dupa.jpg`.
Planșa și varianta dinainte: `arhiva/obstacole-4-5-inainte-2026-12-31/`. Testul de claritate cu privitori nu a fost refăcut.
