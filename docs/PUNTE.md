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
- `sim.ts` regulile; `bot.ts` jucătorul automat; `view/` scena, camera, efectele, sunetul; `art/world.ts` lumea, `art/look.ts` piatra și pavajul, `art/things.ts` obiectele de ferit, `art/things-mat.ts` vopseaua lor, `art/torch.ts` făclia și scutul; `ui/` cuvinte și cartonașe.
- Prin import, nemodificate: saltul (`src/salt/leap.ts`, `src/salt/show`), eroul, hoții, muzica drumului și mișcarea obiectelor grele: frânarea în fața eroului, izbitura (`src/drum-nou`), poarta, cerul și Cărăbușul (`src/carabus`).
- Lumea merge spre +z, lupta spre −z. Poarta stă întoarsă la locul ultimei aterizări, iar `turnBack` din `look.ts` corectează umbrirea, ca pietrele și reflexiile să fie cele din luptă. Lumina, ceața și ultima poziție a camerei sunt cele din `src/carabus/view`. Dacă se schimbă acolo, trebuie schimbate și aici (`view/stage.ts`, `view/camera.ts`).

## Locurile
- Dealul: pajiște aurie-verde cu lanuri de grâu în rânduri, iarbă, flori și clăi cu paie. Lanurile stau unde spune `wheatAt` (`look.ts`); aceeași regulă e scrisă și în vopseaua `field`, ca pământul de sub grâu să fie auriu. Dacă se schimbă una, se schimbă și cealaltă. Firele au o singură față, spre −z: camera nu se întoarce niciodată.
- Felinarele: flacăra din sticlă e `flame()`, haloul e `haloMat`, lumina de pe zid e în `rock()`, cea de pe drum în `paving()`; toate folosesc `FIRST` și `POST`.
- Canalul: cerul de seară în valuri lungi și calme; spumă puțină lângă maluri și aripi.

## Obiectele de ferit
Se văd dintr-o privire după siluetă; mărimea e aceeași de departe și de aproape.

| Obiect | Ce e aici | Unde | Mișcarea |
|---|---|---|---|
| `log` | osia unei mori: bârnă cioplită în opt muchii, crăpată, două roți dințate, cercuri de bronz cu nituri, fusuri de fier | jos, pe tot drumul | sari |
| `beam` | o aripă ruptă de moară, cu pânză roșie și crem, sfâșiată, pe două frânghii | la înălțimea capului, liber dedesubt | jos |
| `barrel` | un bolovan rupt din pod: pietre închise, mortar deschis, mușchi, praf în urmă | pe o bandă sau două | pas |
| `cart` | căruță cu saci de făină, care pufnesc la hopuri și când trec sau lovesc | pe o bandă sau două | pas |

Formele: `blender/punte_lucruri.py` (uneltele în `blender/punte_unelte.py`, lemnul și frânghiile în `blender/lemn.py`) → `public/models/joc/punte/lucruri.glb`. O singură formă: `/opt/homebrew/bin/blender -b -P blender/punte_lucruri.py -- sail`.

Hoțul lovit cu făclia trece mereu pe zidul din dreapta, fiindcă semnul „Jos!” stă în stânga (`view/stage.ts`).

## Legarea în joc
`BridgeGame` (`game.ts`), `BridgeBot`, `GOOD` (`bot.ts`), `BridgeCards` (`ui/cards.ts`). `begin({ ..., part, seam: true })`: cu `seam` sfârșitul vine imediat la aterizare, iar evenimentul `landing` al luptei continuă cadrul. Fără `seam` craterul se vede 1,5 s, apoi vine cartonașul.

## Verificare
- `npx vitest run src/punte`
- `node scripts/punte/play.mjs [--how keys] [--part 0..2 --only] [--body] [--skill kid|slow] [--shots dir --on tip,tip]`
- `node scripts/punte/look.mjs --out dir [--at 2.4,1.2,.45] [--hit] [--gaps]`: poze la aceleași clipe, pentru înainte și după
- Pagina: `?mode=demo&part=0..2&only=1&body=1&skill=good|kid|slow&hand=left&lang=en`
