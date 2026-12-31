# Nivelul 2: Crabul de smarald, pe toboganul de apă

Pagina: `tobogan.html`. Cod: `src/tobogan`. Probă automată: `node scripts/tobogan/play.mjs --how demo|keys [--part 0..2] [--body] [--shots dir]`.

## Regula

Aluneci pe un tobogan lat de apă, iar Crabul fuge cu spatele în fața ta și strică drumul. De valuri, clești și trunchiuri te ferești. Perla o întoarce **numai scutul**, ridicat chiar înainte să ajungă la tine: îl lovește pe Crab, îl amețește, iar cât e lângă tine îi rupi armura cu sabia.

- Scut la timp: perla se întoarce în Crab.
- Scut ridicat prea devreme: perla doar cade în apă, fără pagubă și fără câștig.
- Sabia nu întoarce niciodată perla.

## Mișcări

| Ce vine | Cum îl recunoști | Ce faci | Taste |
|---|---|---|---|
| Val peste tot canalul | izbește apa cu ambii clești; creastă aurie | sari | W, ↑, Spațiu |
| Clește la înălțimea capului | îl trage într-o parte, linie aurie | jos | S, ↓ |
| Trunchi pe o parte | îl împinge peste mal | pas în partea liberă, apoi revii | A, D |
| Perlă spre piept | o ridică între clești; un cerc se strânge pe erou | scut, brațele în X | K |
| Crabul amețit, aproape | stele, ochi învârtiți | sabia, până la 3 lovituri (6 la final) | J |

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

`sim.ts` reguli pure, `bot.ts` jucătorul automat (GOOD, KID, SLOW), `art/` apă, piatră, lume, Crab, erou, lucruri, `view/way.ts` virajele și treptele (aceeași formulă în shader și în JS), `view/camera.ts`, `view/fx.ts`, `view/audio.ts`, `ui/`, `game.ts` pentru jocul principal.

## Neîncercat

- Jucat de un om, la taste sau cu camera și sabia adevărate.
- Muzica și sunetele nu au fost ascultate de nimeni.
- Nelegat în jocul principal (`src/joc`).
