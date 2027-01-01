# Nivelul 5: Dragonul Soarelui (lupta)

Pagina: `zori.html` · cod: `src/zori` · stare: jucabil cap-coadă, **nejucat încă de Vlad**, nelegat în jocul principal.

**Regula:** ferirea și atacul sunt un singur gest. Dragonul nu stă: trece în zbor pe lângă tine, iar ținta există doar cât trece.

| Ce vine | Cum se vede | Ce faci | Taste |
|---|---|---|---|
| razant, cu val de foc | jos, capul la nivelul podului, foc pe toată lățimea | sari + lovești | W, J / clic |
| pe deasupra | sus, burta la vedere, podul liber sub el | jos + lovești | S, J / clic |
| minge de foc | stă în aer, i se aprinde gura | scutul la timp o întoarce, el amețește și vine mai târziu | K |
| jet de foc | la fel, dar suflă lung | scutul, doar scapi | K |
| hoț cu aripi, după creste | sus, deasupra colților | sari + lovești | W, J |
| hoț sub lanț | jos, sub lanțul întins | jos + lovești | S, J |

Doar ferire = scapi, dar pierzi trecerea. Fără ferire = o inimă. Scut prea devreme = mingea e doar oprită. Sabia nu întoarce nimic.

**La corp:** dacă lovitura a fost la timp, dar camera n-a citit săritura sau ghemuitul, nu se pierde inima: sabia despică focul, eroul se clatină, dragonul nu pățește nimic și trecerea vine din nou (evenimentul `spared`). La taste rămâne regula simplă.

## Când contează lovitura
| | taste | corp |
|---|---|---|
| înainte de ferire, cel mult | 0,35 s | 0,6 s |
| după începutul săriturii | 1,25 s | 1,45 s |
| după ridicarea din ghemuit | 0,55 s | 0,8 s |

Ordinea și direcția nu contează. Între două treceri la corp: 4,7–5,1 s, la „dus-întors” 3,5 s. Același combo de cel mult 6 ori pe minut.

## Părțile
1. **Primele treceri**: patru combouri, câte unul, ultimul cu întoarcere.
2. **Vânătoarea**: cinci treceri, două mingi, un jet; armura cade în 9 bucăți pe primele două părți și nu se pune la loc. Ultima trecere îl urcă pe erou pe spinare.
3. **Pe spatele lui**: alergare spre soarele din colivie, hoți care țin lanțurile. Ultimul lanț se rupe și singur după 7 s. Soarele iese, se face dimineață, Dragonul rămâne prieten.

5 inimi. La pierdere continui de la trecerea la care ai căzut (armura ruptă rămâne ruptă), cu toate inimile și mai lent. După două treceri nelovite la rând, bucata cade singură.

## Camera
`tuning.ts`: `MOVES` (sărit și ghemuit fin, ca la Manechin; `ride` mai puternic pentru combo) și `RIDE` (încetinirea). Încetinirea pornește după ce ferirea a fost judecată.

**Clipa de la sărit + atac:** eroul rămâne mereu în același loc în aer (`HANG_AT` în `art/hero.ts`), iar dragonul este oprit în fața lui, cu placa lovită deasupra (`BEFORE` și `halt` în `art/dragon.ts`), apoi aruncat în sus și în lateral. Sabia stă 0,15 s în placă, coboară până la 0,34 s (`CLEAVE_AT` în `art/hero-rig.ts`), iar arcul întreg e desenat peste tot (`whole` în `view/fx.ts`). De aceea plăcile lovite din săritură stau pe cap și pe piept, nu pe umeri. `still.mjs --row "v.ride?.ask==='skim'"` face câte un cadru la 83 ms.

**Începutul:** eroul e în genunchi 0,95 s, apoi se ridică, ca după saltul de la capătul drumului.

## Fișiere
- `tuning.ts` numere, traseu (`COURSE`), replici; `sim.ts` regulile; `bot.ts` GOOD, KID, SLOW.
- `art/` dragonul (poze, armură), focul, spinarea și colivia, hoții, orașul, eroul; `view/` scena, camera, efectele, sunetul; `ui/` textele și cardurile.
- **Focul** (`art/flames.ts`, mișcat de `art/fire.ts`): foi plate cu limbi de foc mari, aceeași înfățișare ca pe drum (`src/pod/art/fire-look.ts`), nu volume. Valul razant rămâne jos; jetul (`src/pod/art/fire-breath.ts`, comun cu drumul) se rupe în două aripi în jurul scutului; mingea întoarsă arde albastru. Înainte/după: `docs/demo/lupte/foc-runda-3.jpg`.
- Copiate și adaptate: `art/world.ts` din `src/pod/art/town.ts`, `art/hero-rig.ts` din `src/garzi/art/hero.ts`. Restul se importă; nimic modificat în alte foldere.
- `node scripts/zori/play.mjs` joacă pagina (`--how demo|keys`, `--part`, `--only`, `--skill`, `--body`, `--shots dir`, `--cards`); `scripts/zori/still.mjs` face cadre la un moment ales; `scripts/zori/lose.mjs` verifică pierderea și reluarea.
- Pagina: `?mode=demo|mouse|camera`, `&auto=1`, `&part=0..2`, `&only=1`, `&body=1`, `&skill=good|kid|slow`, `&hand=left`, `&lang=en`.

## Durate (30 de jocuri simulate, mediana)
| | bun | copil | lent |
|---|---|---|---|
| taste | 95 s | 124 s | 157 s |
| corp | 109 s | 132 s | 157 s |

## Recunoașterea combo-ului (corp simulat, cititorul real de mișcare)
Vezi și „Slab”. 36 de încercări pe fiecare moment al loviturii.

| Gestul | Recunoscut | Cel mai slab moment |
|---|---|---|
| sărit 20 cm + tăietură | 100% (144/144) | 36/36, lovitura la 0 s |
| sărit 13 cm + tăietură | 92% (231/252) | 17/36, lovitura la -0,1 s |
| sărit 13 cm + sabia aruncată în sus | 94% (101/108) | 32/36, lovitura la 0,4 s |
| sărit 8 cm + tăietură | 91% (131/144) | 28/36, lovitura la 0 s |
| ghemuit mediu + tăietură lată | 98% (212/216) | 32/36, lovitura la 0,1 s |
| ghemuit mic + tăietură lată | 96% (207/216) | 27/36, lovitura la 0,1 s |
| ghemuit adânc + tăietură în sus | 96% (104/108) | 34/36, lovitura la 0,6 s |

Până la capăt, cu regulile luptei la corp (corp simulat, 108 încercări pe moment):

| Gestul | lovește | trecere pierdută, fără inimă | o inimă |
|---|---|---|---|
| sărit 20 cm + tăietură | 432/432 | 0 | 0 |
| sărit 13 cm + tăietură | 468/540 | 59 | 13 |
| sărit 8 cm + tăietură | 234/432 | 186 | 12 |
| ghemuit mic + tăietură lată | 432/432 | 0 | 0 |

## Slab
- O lovitură începută cu 0,1 s înaintea unei sărituri de 13 cm ascunde săritura de cititorul de mișcare (`src/comun`): trecerea se pierde și revine, dar fără inimă pierdută.

## Neîncercat
Camera reală, un om la taste, sunetul ascultat cu urechea.
