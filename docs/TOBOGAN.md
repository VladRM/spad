# Nivelul 2: Crabul de smarald, pe toboganul de apă

Pagina: `tobogan.html`. Cod: `src/tobogan`. Probă automată: `node scripts/tobogan/play.mjs --how demo|keys [--part 0..2] [--body] [--shots dir]`.

## Regula

Aluneci pe un tobogan lat de apă, iar Crabul fuge cu spatele în fața ta și strică drumul. De valuri, clești și turnuri te ferești. Perla o întoarce **numai scutul**, ridicat chiar înainte să ajungă la tine: îl lovește pe Crab, îl amețește, iar cât e lângă tine îi rupi armura cu sabia.

- Scut la timp: perla se întoarce în Crab.
- Scut ridicat prea devreme: perla doar cade în apă, fără pagubă și fără câștig.
- Sabia nu întoarce niciodată perla.

## Mișcări

| Ce vine | Cum îl recunoști | Ce faci | Taste |
|---|---|---|---|
| Val peste tot canalul | izbește apa cu ambii clești; zid de apă cu creastă aurie și spumă la bază | sari | W, ↑, Spațiu |
| Clește la înălțimea capului | îl trage într-o parte; o dâră groasă de aur, ca o creastă de val, se întinde de la el peste tot canalul, la înălțimea capului | jos | S, ↓ |
| Turn pe o parte (în cod `log`) | smulge o bucată de apeduct de după mal, o ridică în clește și o trimite în picioare pe apă: turn cu capitel de aur, de peste 3 ori cât eroul, coloană ruptă, ciot de arc; trei săgeți scurte de aur pe apă, spre partea liberă | pas în partea liberă, apoi revii | A, D |
| Perlă spre piept | o ridică între clești; un cerc se strânge pe erou | scut, brațele în X | K |
| Crabul amețit, aproape | stele, ochi învârtiți | sabia, până la 3 lovituri (6 la final) | J |

**Semnul pentru „jos”.** Cuvântul din stânga avea deja locul, mărimea și clipa celorlalte; slab era semnul din lume. Acum dâra apare la 12% din avertisment, e întinsă toată la 46% și rămâne până la atingere, la fiecare clește. Cleștele stă pe ecran cât se încarcă. Cuvântul „Jos!” apare la fiecare clește (la celelalte, doar primele două dăți și după o lovitură). În spatele tuturor semnelor din stânga e o umbră discretă, pentru fundalurile deschise.

## Părțile

0. **Toboganul**: pericolele vin unul câte unul, două perle.
1. **Pragurile**: patru căderi de apă (trei praguri și căderea în bazin), obstacole legate câte două, trei perle.
2. **Bazinul**: tenis cu aceeași perlă, cu un val sau un clește între schimburi. A treia oară îl ia în nas; urmează seria finală, care nu se poate rata: dacă nimeni nu lovește, armura cedează singură. Dă un clește lustruit (`crabShield`).

Cinci inimi. La pierdere se reia partea, puțin mai blând; dacă treceai de jumătatea ei, de la jumătate. Armura ruptă rămâne ruptă.

## Numerele (`tuning.ts`)

- Fereastra scutului: 560 ms la taste, 900 ms cu corpul; la primele perle 850 și 1250 ms.
- Cu corpul: 1,8 s între două mișcări legate, cel puțin 2,4 s între două scuturi. La taste: 1,15 s și 1,9 s.
- `FEEL`, senzația mișcărilor: la vârful săriturii timpul merge cu cel mult 16% mai încet; camera urcă 34% din înălțimea eroului; la aterizare o zguduitură mică și stropi. La ghemuit camera coboară 0,42 m, iar după cleștele ferit apa accelerează cu până la 22% pentru 0,55 s. Încetinirea ține de ceasul jocului, deci următoarea cerere vine mai târziu, niciodată mai devreme.

## Fișiere

`sim.ts` reguli pure, `bot.ts` jucătorul automat (GOOD, KID, SLOW), `art/` apă, piatră, lume, Crab, erou, lucruri, `art/pier.ts` turnul și apa care se sparge de el (totul din cod, fără fișiere de model), `art/water.ts` și valul, `view/way.ts` virajele și treptele (aceeași formulă în shader și în JS), `view/camera.ts`, `view/fx.ts`, `view/audio.ts`, `ui/`, `game.ts` pentru jocul principal.

## Obstacolele

- Turnul a înlocuit pe 2026-12-31 trunchiul culcat, care părea de sărit (Vlad). Regula formelor: ce se sare e lat și jos (valul), ce se ocolește e în picioare și mult mai înalt decât eroul. Muchia cea mai înaltă stă lângă partea liberă. Benzile, timpii și loviturile sunt cele ale trunchiului.
- Turnul: după ce trece de erou se apleacă spre mal și se scufundă, ca să nu acopere ecranul. Dacă eroul nu s-a ferit, se oprește în el (doar în imagine) și se scufundă acolo, ca eroul să rămână la vedere.
- Perla se desenează peste lumina scutului și are margine întunecată, apoi aurie (a lui) sau albastră (a ta).
- Trecerea canalului în bazin: stâncile, malurile și cascadele se schimbă treptat, în 0,9 s (`uSwap`), nu dintr-odată.
- Varianta dinainte: `arhiva/tobogan-inainte-de-obstacole-2026-12-31`.

## Locul (refăcut pe 2027-01-01, după `references/03-emerald-crab.png`)

- `art/stone.ts`: forme din cod, fără fișiere de model. `Kit` dă fiecărei bucăți o culoare și un fel (`kind`): piatră tăiată, stâncă în straturi, frunze, zid din blocuri, pavaj lustruit; `rich()` le dă materia în shader (straturi, crăpături, mușchi, rosturi, frunze). `cliff`, `palm`, `bush`, `vine`, `tower`, `city`, `extras` (ghivece, steaguri, iederă pe maluri, pe rând, din trei în trei stâlpi), `terrace`.
- Orașul alb cu inelul mare e tot din cod (`city`), în trei adâncimi, cu ceață mai deasă spre fund; `cascada/top` nu se mai încarcă aici.
- Cascadele trec peste buză în arc, au marginile rupte în șuvițe; în bazin se albesc jos, cu stropi și inele de spumă pe apă (`landings` în `world.ts`).
- Lumina: soare cald dintr-o parte, umbre reci.
- Ce e departe (maluri peste 36 m, stânci peste 44 m) are o variantă ușoară, cu aceeași formă; ce e în spatele camerei nu se desenează. Tot nivelul: sub 400 000 de triunghiuri.

## Neîncercat

- Vlad a jucat varianta de dinainte („în mare parte e ok”); obstacolele și semnul „jos” refăcute pe 2026-12-31 nu le-a jucat încă nimeni.
- Muzica și sunetele nu au fost ascultate de nimeni.
- Legat în jocul principal (`src/joc`), dar obstacolele noi au fost verificate doar în `tobogan.html`.

## Crabul și stropii (1 ianuarie 2027)

- Modelul Crabului: `blender/crab_smarald.py` → `public/models/joc/tobogan/crab.glb`; materialele lui în `art/emerald.ts`. `crab.glb` cel vechi rămâne pentru celelalte pagini.
- Stropii, spuma și inelele de pe apă: `view/drops.ts`, un singur desen pentru toate.
