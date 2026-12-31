# Drumul spre poartă (nivelul 3, prima parte)

Pagina: `punte.html`. Cod: `src/punte`. Lupta care urmează: `docs/CARABUS.md`.

## Ce se întâmplă
Cărăbușul fuge spre poarta orașului și strică drumul în urma lui. Trei porțiuni, fiecare se termină cu un salt epic, tot mai lung:

| Parte | Loc | Ce se cere | Saltul |
|---|---|---|---|
| 1 | Podul vechi, peste o vale cu nori și ruine | hoți, buștean, bolovan, grindă, o făclie | podul se rupe, 13,2 unități gol |
| 2 | Dealul cu mori, mai repede la vale | bolovani, bușteni, hoți, grindă, căruță | canalul cu aripile morii culcate în apă, 17,6 |
| 3 | Drumul cu steaguri | hoți, grindă, buștean, o făclie, (căruță, doar la taste) | șanțul din fața porții, 17,6; aterizează mai departe |

La sfârșit eroul rămâne într-un genunchi în fața Cărăbușului, care tresare.

## Reguli
- Sabia lovește doar hoții. Obiectele se ocolesc. Făclia o întoarce numai scutul, ridicat când e aproape; ridicat prea devreme doar o oprește.
- Înaintea unui cerc sunt 3,2 s libere, după aterizare 2,1 s. La corp, între două cereri diferite sunt cel puțin 1,75 s, iar între doi hoți din același șir 1,5 s.
- La cerc se așteaptă oricât. O săritură fără ghemuit nu costă o inimă: eroul se agață și urcă.
- 5 inimi. Dacă se termină, se reia doar partea, puțin mai încet (cel mult două trepte).
- Cuvintele apar la primele dăți; la primul cerc, „Jos!” de cum începe zona lui, apoi „Sus!”.

Toate numerele: `src/punte/tuning.ts`.

## Cum e făcut
- `sim.ts` regulile; `bot.ts` jucătorul automat; `view/` scena, camera, efectele, sunetul; `art/world.ts` lumea, `art/look.ts` piatra și pavajul, `art/torch.ts` făclia și scutul; `ui/` cuvinte și cartonașe.
- Prin import, nemodificate: saltul (`src/salt/leap.ts`, `src/salt/show`), eroul, hoții, obiectele și muzica drumului (`src/drum-nou`), poarta, cerul și Cărăbușul (`src/carabus`).
- Lumea merge spre +z, lupta spre −z. Poarta stă întoarsă la locul ultimei aterizări, iar `turnBack` din `look.ts` corectează umbrirea, ca pietrele și reflexiile să fie cele din luptă. Lumina, ceața și ultima poziție a camerei sunt cele din `src/carabus/view`. Dacă se schimbă acolo, trebuie schimbate și aici (`view/stage.ts`, `view/camera.ts`).

## Legarea în joc
`BridgeGame` (`game.ts`), `BridgeBot`, `GOOD` (`bot.ts`), `BridgeCards` (`ui/cards.ts`). `begin({ ..., part, seam: true })`: cu `seam` sfârșitul vine imediat la aterizare, iar evenimentul `landing` al luptei continuă cadrul. Fără `seam` craterul se vede 1,5 s, apoi vine cartonașul.

## Verificare
- `npx vitest run src/punte`
- `node scripts/punte/play.mjs [--how keys] [--part 0..2 --only] [--body] [--skill kid|slow] [--shots dir --on tip,tip]`
- Pagina: `?mode=demo&part=0..2&only=1&body=1&skill=good|kid|slow&hand=left&lang=en`
