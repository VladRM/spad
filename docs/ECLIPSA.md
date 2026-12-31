# Eclipsa: finalul nivelului 5 (prototip)

Vlad, 2026-12-30: „lupta cu dragonul seamana prea mult cu cea cu scorpionul din nivelul anterior (baterie = soare pe lateral, atacurile cu coada si altele). trebuie ceva mai original.”

**O singură idee, dusă până la capăt: sabia e o rază de lumină și îl pictezi pe Dragon înapoi în culori.** Cod: `src/eclipsa`, pagina `eclipsa.html`, imagini-țintă `docs/concept/eclipsa/`. Vine după zbor (`docs/ZBOR.md`). Lupta veche (`src/solar`) rămâne neatinsă până hotărăște Vlad.

## Povestea
Soarele abia s-a întors pe cer. Dragonul, supărat, suflă noapte peste el: eclipsă. Dar umbra îl prinde și pe el; devine negru, cu crăpături de jar. Eroul are în sabie ultima lumină. Când Dragonul e iar tot roșu și auriu, umbra îi iese din piept, soarele iese din eclipsă, iar el își cere scuze și devine prieten.

## Ce nu are voie să devină
Fără mers în cerc pe o arenă, fără baterii / colectoare / puncte slabe pe lateral, fără coadă care mătură, gheară, undă, picaj, fără „ferește-te, apoi serie de trei”. Fără bară de viață. Nici ce era în zbor: nu tăiem lanțuri, nu trecem prin porți.

## Cum se joacă
- Ești călare, plutești în fața unui turn uriaș pe care Dragonul e încolăcit. Te muți liber stânga-dreapta și sus-jos (ca în zbor), iar locul tău dă unghiul din care bate raza. Camera e mereu din spatele tău și se rotește încet în jurul turnului odată cu lupta.
- **Raza e mereu aprinsă** și pleacă încotro ții sabia (unghiul sabiei pe ecran = direcția razei pe ecran; mouse: spre cursor). Pe Dragon lasă culoare: fiecare bucată de corp are propria lumină, 0..1. Lumina stă acolo; doar umbra lui o poate stinge în parte.
- **Vezi cât mai ai pe corpul lui.** Capul se lasă la urmă: ultima pată e pe frunte.
- El nu stă: își trage partea atinsă după turn, se cațără mai sus, se acoperă cu aripa. Când e ascuns, **oglinzile**: antenele de aur ale turnului întorc raza; ținută pe una, ea sare în următoarea și îl prinde din spate. O lovitură de sabie într-o antenă o întoarce spre altă țintă.
- **Rază contra rază**: umflă pieptul, crăpăturile se aprind, suflă foc negru spre tine. Ține raza pe foc: cele două se izbesc la mijloc; loviturile de sabie împing sfera spre el. Câștigat: explozia aprinde o bucată mare din el. Pierdut: un val de umbră, o inimă.
- **Umbrele** (lilieci cu ochi) vin în stoluri din părți și sting lumina de pe Dragon sau te mușcă: le mături cu raza. Se destramă la atingere.
- **Bezna**: o dată, înghite și ultimele lumini; se văd doar ochii lui și raza ta. Îl cauți cu ea; prins în ochi, tresare și rămâne pe loc.
- Stolul de pui ține lumina: fiecare pui de lângă tine face raza mai lată. Lovit: pierzi pui, apoi inimi (3).
- Scutul (brațele în X) oprește ploaia de umbră; se cere rar.

## Patru părți (~100-120 s), mereu ceva nou
| | Partea | Nou |
|---|---|---|
| 0 | **Prima lumină** | îl pictezi; se mută, se acoperă cu aripa; primul stol de umbre; prima ciocnire de raze, blândă |
| 1 | **Oglinzile** | se ascunde după turn; raza sare din antenă în antenă; o întorci cu sabia |
| 2 | **Bezna** | totul se stinge; îl cauți; stoluri mari; ciocnirea a doua, mai grea, cu umbre între timp |
| 3 | **Răsăritul** | mai e doar capul; ciocnirea cea mare, împingi până la gura lui; sabia sus: soarele iese din eclipsă, lumina curge pe tot orașul. Nu se poate rata |

## Reguli de simțire
Nu cere să ții brațul întins la nesfârșit: la fiecare ~8 s o pauză sau o altă mișcare. Raza iartă: conul e mai lat decât se vede, mai ales cu corpul. Avertizare de cel puțin 1,1 s la taste și 1,8 s cu corpul. Niciodată mai mult de 3 s fără ceva de făcut. Un copil termină. Mai greu decât zborul, dar pierderea reia doar partea.
Imagine: noapte indigo, soare negru cu coroană, bezna face ca raza să fie cel mai frumos lucru din joc. Albastru deschis = al tău; violet închis cu margine de jar = umbra; roșu doar inimile, pelerina și solzii treziți ai Dragonului. Fără voci, semne discrete, mărime constantă, texte scurte și haioase.

## Jumătatea a doua, din nou (2026-12-30, noaptea, înainte să o vadă Vlad)
Prima variantă jucată de robot: părțile 1 și 2 sunt noi și clare. De la partea 3 însă dragonul stă pe loc, din față, aproape tot colorat, iar bila ciocnirii îi stă pe față. Se schimbă (imagini: `docs/concept/eclipsa/4.jpg, 5.jpg`):
- **Culoarea spune povestea**: la sfârșitul părții 1 e colorat cam un sfert, după partea 2 jumătate. La începutul Beznei umbra îi înghite aproape tot; în Beznă ajunge la două treimi; capul, gâtul și pieptul rămân negre până la final.
- **Bezna**: își dă drumul de pe turn și **zboară în jurul tău**. Ochii apar departe, aproape, în stânga, în dreapta, o dată trece foarte aproape („Bu!”, doar vânt, fără atac). Îl cauți cu raza ca un reflector. A doua ciocnire: el în aer, într-o parte, pe diagonală.
- **Răsăritul**: aterizează pe vârful turnului, ridicat pe picioarele din spate; apoi urcă în fața soarelui negru, iar camera se uită în sus după el. **Ultima ciocnire e pe verticală**: focul lui în jos, raza ta în sus, bila la jumătate de drum. Trei trepte; fiecare sparge un inel al eclipsei și coroana crește. Apoi sabia sus.
- **Ciocnirea se vede**: gura lui e departe și sus, bila se plimbă pe tot drumul dintre voi, focul lui e la fel de gros ca raza ta.
- Fără nicio mișcare nu se câștigă nimic: raza se stinge și nu mai pictează.

**Starea, 2026-12-30 noaptea:** jucabilă cap-coadă la `eclipsa.html` (o parte: `?act=0..3&only=1`), trimisă lui Vlad cu film (`docs/demo/eclipsa/eclipsa.mp4`), nejudecată. Zborul (`zbor.html`) duce acum în Eclipsa, nu în lupta veche. `joc.html?level=5` deschide încă drumul și lupta vechi; progresul nu se salvează. Neîncercate: camera adevărată, sunetul cu urechea.
De retușat: pe acoperiș stă cam nemișcat ~12 s; pete portocalii pe aripi în beznă; bila acoperă o clipă gura la final.
