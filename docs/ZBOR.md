# Nivelul 5: Zborul (prototip)

Vlad, 2026-12-30, despre drumul din `src/pod`: „the level is way to similar to the previous one in terms of gameplay [...] we can't have such similar levels, upgrade the current one, 5.”

Deci nu mai alergăm. **Eroul zboară pe spatele unui dragon tânăr și îl urmărește pe Dragonul cel mare, care fuge cu soarele prins în lanțuri.** Cod: `src/zbor`, pagina `zbor.html`, imagini-țintă `docs/concept/zbor/`. Întâi prototip jucabil: regulile și senzația de zbor contează, lustrul vine după ce îl joacă Vlad. `src/pod` rămâne neatins; lupta din `src/solar` rămâne finalul („foarte bun”).

## Ce nu are voie sa devină
Fără benzi, fără „pas / sari / jos” la comandă, fără mini-arene, fără străjeri, fără șiruri de dușmani care vin în față și iau câte o lovitură. Nici Titanul (respins): nu stai pe loc, nu încarci sabia ca să lovești stâlpi.

## Cum se joacă
- **Zbori liber**, stânga-dreapta și sus-jos, continuu. Cu camera: unde stai tu, acolo zboară dragonul. Cu tastele: ții apăsat, se duce; lași, rămâne acolo.
- **Te lași jos = picaj**, cât stai jos. **Sari = bate din aripi** și urcă, apoi plutește înapoi.
- **Sabia aruncă o semilună de lumină** înainte, spre ținta cea mai apropiată de direcția zborului. Lovești de departe, când vrei.
- **Unghiul contează doar la lanțuri**: tăiat de-a curmezișul, lanțul se rupe dintr-o lovitură; altfel din două.
- **Puii eliberați zboară cu tine.** Sunt închiși în colivii de aur; semiluna sparge colivia și puiul intră în formație (cel mult 6). La fiecare lovitură a ta, trag și ei. Când ești lovit, fuge speriată jumătate din stol, nu pierzi o inimă. Fără pui, pierzi o inimă (3). Doar „marele foc” (după mult timp fără nicio lovitură, la taste) ia direct o inimă.
- **Scânteile de lumină** stau în trasee curbe prin aer: urmându-le înveți drumul bun. Umplu sabia. Plină + sabia sus = dragonul tău suflă o **rază de lumină** 3 secunde, pe care o îndrepți zburând.
- Sferele de foc ale dragonului se întorc la el dacă le lovești; scutul doar le oprește.

## Trei capitole, fiecare cu alt scop
| | Capitolul | Scopul | Ce se întâmplă |
|---|---|---|---|
| 0 | **Prin oraș** (~35 s) | adună stolul | canioane între turnuri, arcade, cascade; mereu două drumuri (larg și ușor / strâmt și cu mai multe scântei și colivii) |
| 1 | **Urmărirea** (~40-50 s) | taie cele 4 lanțuri | Dragonul e în față cu soarele sub el: mătură cerul cu un jet (treci pe sub, pe peste sau pe lângă), aruncă sfere, dărâmă turnuri peste drum (zbori prin golul rămas); între atacuri un lanț se încinge și îl poți tăia |
| 2 | **Căderea soarelui** (~30 s) | prinde soarele | plasa se rupe, soarele cade prin nori și tu te arunci după el: camera privește în jos; aici alegi viteza: în picaj cazi cu ~55% mai repede și prinzi soarele din urmă, dar acoperișurile și podelele cer momentul potrivit, iar suflul ajunge pentru 1,25 s; Dragonul coboară pe lângă tine și mușcă; la capăt sabia sus prinde soarele. Lumina umple cerul, orașul se aprinde, Dragonul furios aterizează pe terasă: începe lupta |

## Reguli de simțire
Se simte iute (viteză mare, vânt, aproape de ziduri), dar iertător: forma care lovește e mai mică decât cea desenată, atingerea unui zid te împinge înapoi în drum. O avertizare de cel puțin 1,1 s la taste și 1,5 s cu corpul. Cel mult 6 sărituri pe minut. Niciodată mai mult de 3 s fără ceva de făcut sau de ales. Un copil termină. Camera se înclină cel mult 12 grade.
Culori: albastru deschis = al tău și lumina; auriu și foc = vine spre tine; roșu doar inimile și pelerina. Fără voci, semne discrete, mărime constantă.

## Starea, 2026-12-30
Prototip jucabil: `zbor.html` (tastatură, cameră sau demo; capitole separate din meniu), nelegat încă în `joc.html`: întâi îl judecă Vlad. La final trimite la `joc.html?level=5&boss=1`.
Verificat: jucătorul automat și unul cu taste adevărate termină cele trei capitole (~105 s), 60 de cadre pe secundă, cel mult ~100 de apeluri de desen. Film: `docs/demo/zbor/zbor.mp4`.
Unelte: `node scripts/zbor/play.mjs --how keys|demo`, `node scripts/zbor/look.mjs`; film cu `JOC=http://127.0.0.1:5240/zbor.html node scripts/act/play.mjs --page __zbor --seed 4 --video F.mp4`.
Neîncercat: jucat de om, camera reală, sunetul ascultat. De judecat la probă: dacă multele picaje din capitolul 3 obosesc în fața camerei; dacă un adult bun e destul de pus la încercare cu corpul. Progresul nu se salvează încă.

## Capitolul 3, din nou: Turnul Soarelui (2026-12-30, seara)
Vlad, după ce a văzut căderea prin nori: „the fall e foarte slab vizual si gameplay”. De ce: ceață fără loc și fără viteză, bucăți rătăcite, dragonul lipit în colț, soarele mic, și aproape nimic de făcut în afară de picaj. **Se înlocuiește cu totul** (varianta veche: `arhiva/inainte-de-turnul-soarelui-2026-12-30`). Imagini-țintă: `docs/concept/zbor/4.jpg, 5.jpg, 6.jpg`.

Soarele cade în **turnul cu ceas din mijlocul orașului**, un puț rotund uriaș, și topește podea după podea. Te arunci după el, iar Dragonul vrea să-l înghită. Cam 42 s, plus urcarea.
1. **Prin podele (~9 s)**: fiecare podea e închisă, doar gaura topită de soare e liberă, cu margini de aur lichid. Găurile se mută: urmezi soarele. O trecere curată = un salt de viteză. Lângă gaură: spargi podeaua cu capul, pierzi jumătate din stol, dar treci.
2. **Lupta pentru soare (~16 s)**: Dragonul sparge zidul și se repede la soare, de trei ori, de fiecare dată altfel (din stânga, din dreapta, de jos). Fălcile se închid încet în jurul lui: le lovești cu semilunele (stolul ajută) până scapă soarele, care sare în alt perete și topește alt drum. Dacă nu reușești, îl înghite, se umflă, se face roșu și îl scuipă cu un val de foc de care te ferești: pierzi timp, nu capitolul. Între ele: coada lui mătură puțul, podele.
3. **Mecanismul (~9 s)**: brațe și roți uriașe care se învârt; treci prin golul care vine spre tine, nu prin cel care pleacă. La urmă Dragonul se prinde cu coada între roți și rămâne în urmă.
4. **Ultimul picaj (~7 s)**: puț liber, toate ferestrele dungi de lumină, lacul de la fund vine spre tine. Aici te lași jos și ții: mai repede, mai aproape. Sabia sus prinde soarele chiar deasupra apei, care se ridică într-o coroană de lumină.
5. **Urcarea (~6 s, fără pericol)**: țâșnești înapoi în sus, cu soarele în vârful sabiei; ferestrele și lămpile se aprind inel cu inel, stolul se rotește în jur, ieși din turn în cerul deschis și soarele urcă la locul lui. Te poți înclina, iar fiecare lovitură aruncă artificii.
Ghemuirea nu mai e cerută decât la ultimul picaj și cel mult de două ori înainte (corpul obosește).

**Starea, 2026-12-30 seara:** făcut și trimis lui Vlad cu film (`docs/demo/zbor/turnul-soarelui.mp4`), nejudecat încă. Reguli: `src/zbor/sim/tower.ts`; locul: `src/zbor/art/shaft*.ts`; soarele și dragonul din turn: `art/sun.ts`, `art/dragon-tower.ts`. Singur: `zbor.html?part=2&only=1`. Robotul l-a jucat cap-coadă; nimeni cu camera, sunetul neascultat.

La sfârșit, butonul „La Dragon!” duce în `eclipsa.html` (docs/ECLIPSA.md).
