# Drumul către dragon (nivelul 5, prima parte)

Vlad, 2026-12-30, după lupta cu dragonul (`docs/SOLAR.md`): „foarte bun, acum fa drumul catre dragon, oarecum similar cu nivelul anterior, cu segmente de mers si mini arene dar pe noua tema.”

Deci: **drumul din nivelul 4 (`docs/DRUM-NOU.md`, `src/drum-nou`), pe tema soarelui, mai iute și mai bogat.** Cod: `src/pod`, pagini `pod.html` (jocul) și `pod-look.html` (atelier). `src/drum-nou`, `src/drum`, `src/garzi`, `src/solar` nu se modifică: se importă din ele sau se copiază.

## Povestea
Dragonul a înghițit lumina orașului de pe nori. Eroul aleargă la apus pe podul cel lung spre terasa lui. Puii de dragon cară bucăți din soarele furat; lovit, puiul se dă peste cap și lumina zboară la lămpile podului, care se aprind în urma eroului. La capăt e poarta terasei: începe lupta din `src/solar`.

## Regula, fără excepții
**Are ochi și o lumină? Lovește-l. E un lucru? Ferește-te. Focul dragonului? Scut.**

| `kind` | Ce e | Răspuns |
|---|---|---|
| `pup` | pui de dragon zburător, cu fața la tine, bucata de soare în brațe; vin în șiruri; `skin` 0/1 două înfățișări | sabia, câte o lovitură |
| `puff` | pui gras umflat ca un balon, în mijloc, care scuipă o perdea de flăcări peste tot podul; lovit, perdeaua se stinge și el zboară ca un balon scăpat | sabia |
| `dragon` | Dragonul cel mare, în ultimul segment: zboară înaintea eroului, deasupra podului, dărâmă lucruri și suflă foc; când coboară aproape îl lovești (de 3 ori) | sabia |
| `wheel` | roata-soare: cerc de bronz cu raze ca niște dinți, smulsă dintr-o poartă, se rostogolește pe banda ei și scapără (cea mare, pe două) | pas |
| `trolley` | antena de aur smulsă de pe soclu: se învârte ca un titirez spre erou, cu jerbă de scântei | pas |
| `column` | turla căzută: obelisc cu inele de bronz și vârf de aur, se rostogolește de-a curmezișul podului, jos | sari |
| `girder` | brațul planetariului: bară de bronz cu trei planete, mișcată de roți dințate, la înălțimea capului, gol dedesubt | jos |
| `blaze` | val de foc auriu suflat de dragon de-a lungul podului, pe toată lățimea | scut |

**Nou față de nivelul 4: focul furat.** Un `blaze` ținut în scut se desparte în două și sare pe sabie (`hero.fire` 1..0, evenimente `ignite`, `cool`): cât arde, o singură lovitură ia tot șirul de pui. După fiecare `blaze` vine un șir mare de pui, ca răsplată. Un `blaze` fără scut: împiedicare, ca la obiecte, fără inimi pierdute.

## Cele trei segmente și mini-arenele
| | Segmentul | Mini-arena de la capăt (piață rotundă, raza 7) |
|---|---|---|
| 0 | **Podul peste nori**: pui și roți, vagonete; primul `blaze` când dragonul trece pe deasupra | un pui-străjer cu suliță |
| 1 | **Orașul soarelui**: printre turnuri și cascade; coloane, grinzi, `puff`, `blaze` | doi pui-străjeri, unul jos, unul sus |
| 2 | **Podul cel mare**: Dragonul însuși zboară înainte; de trei ori coboară și îl lovești | un pui care scuipă foc (`bow`) și unul gras cu clopot de bronz drept platoșă (`hammer`, îl spargi doar cu atacul special) |

Străjerii folosesc loviturile și semnele din `src/garzi` / `src/drum-nou` (aceleași `kind` și `blow`), cu trupuri noi. După ultima arenă: poarta terasei (`at: 'gate'`).
Lovit a treia oară, dragonul nu e învins: scapă lumina, se supără și zboară spre terasa lui; acolo începe lupta adevărată.

## Ritm
Vlad: duelul era „mult prea slow-paced”, lupta din `src/solar` „foarte bun”. Mai iute decât drumul din nivelul 4 cu tastele (viteză, pauze mai scurte, șiruri mai lungi); cu camera rămân marjele de acolo. Tot drumul 100-130 s. Un copil trebuie să-l termine.

## Imaginea
Ținta: `references/02-solar-dragon.png`, `docs/GHID-VIZUAL.md`. Același cer, același oraș, aceeași piatră ca arena din `src/solar/art/arena-*`, ca trecerea la luptă să pară același loc. Culori: albastru deschis `#8FF4FF` = al jucătorului și lumina eliberată; auriu `#FFC02C` / foc = vine spre tine; roșu doar inimile și pelerina (dragonul rămâne vișiniu `#A3243B`).
Reguli de la Vlad: mărime constantă (nimic desenat mai mare de departe), ghiduri discrete (toate valorile în `src/comun/fx/guides.ts`, nu se schimbă), fără voci, camera din spate. Se vede dintr-o privire ce lovești și ce ocolești: obiectele moarte nu au ochi, față sau strălucire; puiul are ochi mari și cea mai luminoasă bucată din imagine.

## Cine scrie ce (runda 2026-12-30)
| Partea | Fișiere |
|---|---|
| Reguli | `src/pod/{sim,tuning,bot,fake}.ts`, `*.test.ts` din `src/pod` |
| Lumea | `src/pod/art/town*.ts`, `src/pod/view/grade.ts`, `blender/pod_town.py` |
| Pui și obiecte | `src/pod/art/things*.ts`, `src/pod/art/cast/`, `blender/pod_cast.py` |
| Străjerii | `src/pod/art/recruit-*.ts`, `blender/pod_recruits.py` |
| Dragonul | `src/pod/art/flyer*.ts`, `src/pod/view/cameo.ts` |
| Efecte, erou, cameră | `src/pod/view/fx/`, `src/pod/art/hero*.ts`, `src/pod/view/camera.ts` |
| Sunet | `src/pod/view/audio*.ts` |
| Scenă, pagini, texte, legătura | restul (`types.ts`, `look.ts`, `view/stage.ts`, `ui/`, `game.ts`, `play.ts`, `src/joc`) |
Modele noi: `public/models/joc/pod/`. Contractele `types.ts` și `look.ts` nu le schimbă nimeni singur.

## Starea, 2026-12-30

Gata și legat: `joc.html?level=5` = drumul, poarta de lumină, lupta din `src/solar`. Singur: `pod.html`. Direct la dragon: `joc.html?level=5&boss=1`. Jocul vechi cu mingea: `joc.html?level=5&minge=1`.
Măsurat: 118 s cu tastatura (jucător automat pe taste adevărate), 122-129 s cu cel bun, 60 de cadre pe secundă, cel mult 101 apeluri de desen și 358 de mii de triunghiuri în rularea finală cu tastatura și planșele ei.
Film: `docs/demo/pod/drum.mp4` (`JOC=http://127.0.0.1:5240/pod.html node scripts/act/play.mjs --page __drum --seed 1 --video F.mp4`).
Verificări: `scripts/pod/joc-level5.mjs way|win|walk`; `DRUM=http://127.0.0.1:5240/pod.html node scripts/drum/play.mjs --frumos --how keys`; planșe cu `LOOK=http://127.0.0.1:5240/pod-look.html node scripts/drum/look.mjs`.
Neîncercat: jucat de om, camera reală, sunetul ascultat. În comentariile din `sim.ts` și `tuning.ts` au rămas nume din nivelul 4 (hoț, butoi, păianjen).

### Rafinarea vizuală, 2026-12-30

Vlad, după primul film: „Început bun, dar mai trebuie rafinare vizual.” și „Cartul cu bolovani nu prea are niciun sens în contextul ăsta.” Regulile, locurile și ritmul au rămas; s-a schimbat doar cum arată.
Ținta: `docs/concept/pod/` (imagini generate: trei segmente, patru obstacole). Varianta dinainte: `arhiva/inainte-de-rafinarea-podului-2026-12-30/` (testele au terminația `.vechi`, ca să nu ruleze), filmele ei în `arhiva/filme-pod-vechi/`. Comparație: `docs/demo/pod/inainte-si-dupa.jpg`.
- Obstacole: `trolley` = antenă solară care se învârte ca un titirez, `wheel` = roată-soare, `column` = turlă căzută (sari), `girder` = brațul unui planetariu (te lași jos). Corpul e închis la culoare și doar conturul e auriu: totul auriu se pierdea pe pod.
- Cer și ape: `art/sky-dome.ts` (și podeaua de nori, `cloudFloor`), `art/sky-clouds.ts`, `art/water.ts`, imagini făcute cu `scripts/pod/sky-art.mjs`. Picioarele insulelor se topesc în culoarea podelei de nori, nu în cea a zării.
- Dragonul: `art/flyer-coat.ts`. Efecte: `view/fx/impact.ts`, `tongues.ts`, `flame-look.ts`. Modele: `blender/pod_*.py`, bucăți comune în `pod_lib.py`.
Slab încă: scânteile sunt mai mici decât în concept, urmele de pe dale aproape nu se văd.

## Saltul epic și focul întors (2026-12-31)

Regulile saltului: `docs/SALT.md`. Sunt două, în locul unor obstacole.

- **Segmentul 1, golul dintre două poduri de nori**: podul se rupe și continuă din norii de dincolo; câteva bucăți plutesc încă între capete.
- **Ultimul, peste marea de foc**: imediat după a treia mini-arenă (nu înaintea ei, ca drumul să se termine cu aterizarea). Poarta se deschide cât aleargă, iar el aterizează pe terasa largă din fața ei; atunci drumul e câștigat. `GATE` în `tuning.ts`: 1,9 s de alergare până la cerc, poarta la 3 unități după aterizare.
- Segmentul 2 nu are salt; șirurile lui au fost scurtate puțin, ca durata totală să rămână apropiată.
- **Doar scutul deviază**: focul lui Scuipici oprit cu scutul se întoarce singur în el, albastru, și e prima lovitură; a doua o dă sabia. Focul de pe drum, prins în scut, aprinde sabia ca înainte.
- **Săritura și ghemuitul obișnuite**: aceleași efecte fine ca în `docs/DRUM-NOU.md`.
- Fișiere: `art/town-gap.ts` (golurile, marea de foc, terasa), `art/town-floor.ts` și `art/town.ts` (ce se dă la o parte), `art/recruit-bow.ts` și `art/recruit-fire.ts` (focul albastru).

Durata întregului drum, mediană pe 24 de jocuri simulate:

| Jucător | înainte | după |
|---|---|---|
| bun, cu taste | 124,6 s | 128,4 s |
| adult, cu corpul | 150,6 s | 157,3 s |
| copil | 159,8 s | 164,3 s |
| lent | 172,9 s | 177,0 s |

Varianta de dinainte: `arhiva/pod-inainte-de-salt-2026-12-31`. Neîncercat cu camera reală.

## Obstacolele, finisate din nou (2026-12-31)

Regulile, momentele și mărimile au rămas; s-au schimbat modelele (`blender/pod_cast.py -- heavy`) și aurul din `art/cast/heavy-mat.ts` (mai cald, înainte bătea în lămâie).
- **`wheel`**: era atât de groasă încât părea un butoi galben. Acum e subțire, cu spițe prin care se vede, dinți ca niște raze și butuc de aur; stă mai pieziș (`ASKEW`). Încercat și cu trup maro: se pierdea pe podul auriu, deci trupul rămâne aproape negru.
- **`column`** (a doua trecere: prima, gri-violet, tot se pierdea): trunchi de piatră deschisă, aproape la fel de gros pe toată lungimea, capitel, vârf și inele de aur, lumină caldă pe muchia de sus, mai mult praf și scântei, dalele luminate dedesubt.
- **`girder`** (a doua trecere): braț de bronz deschis, nu bleumarin; planete portocalie, roșie și violet; o dungă caldă, mereu luminoasă, pe marginea de jos, pe ambele fețe (înainte linia era doar pe una și, la jumătate din apariții, stătea cu spatele la jucător).
- **`trolley`** (a doua trecere): interiorul parabolei e luminos (materialul `glow`), cu buză groasă și picior greu; se apleacă mai mult (`LEAN`) și stă cu fața mai spre erou; jerba de scântei e mai mare. **`blaze`**: neschimbat.
Planșa și varianta dinainte: `arhiva/obstacole-4-5-inainte-2026-12-31/`.
- **Focul, refăcut** (Vlad: „focul nu are nivelul vizual dorit”; părea făcut din cioburi). `art/fire-look.ts` pictează o dată, la pornire, o mică textură cu limbi de foc curbate; foile din `art/things-fire.ts` o lasă să curgă în sus, fiecare cu viteza ei, limbile se subțiază și se rup. În față jos și crem, în spate înalt și roșu-închis; în jur strălucire, deasupra fum subțire. Pavajul rămâne ars, cu crăpături care se răcesc (`Burn`). Aceeași înfățișare au perdeaua lui `puff` și făclia din nivelul 3. Locul, viteza și momentele sunt neschimbate.
- **Focul, runda 4** (Vlad: focul desenat dinainte era mai bun decât limbile mari din runda 3): valul, perdeaua lui `puff` și focul spart pe scut sunt din nou cele vechi, puțin finisate. Pe scut, `art/jet-look.ts` dă jetului din `src/solar` culori mai adânci (roșu închis, portocaliu, auriu, crem), fără granulație la margini; `src/solar` rămâne neschimbat. Poalele valului și ale perdelei sunt moi, lumina de pe drum e mai puternică. Planșa cu cele trei variante: `docs/demo/lupte/foc-runda-4.jpg`.
- Planșa înainte/după, cu lemnele din nivelurile 3 și 4: `docs/demo/lupte/foc-si-lemne-inainte-dupa.jpg`.

## Camera din mini-arene (2026-12-31)

Vlad: în lupte camera stă drept în spatele eroului, nu într-o parte. Înainte era rotită cu 40-60° în timpul semnelor și până la 85° la lovituri; acum ca la nivelul 4 (`docs/DRUM-NOU.md`).
- Drept în spate, ridicată la 3,7-3,9, ca străjerul, arma și semnele lui să se vadă peste capul eroului. Abatere 0° cât așteaptă și cât se pregătește străjerul.
- Pasul lateral: camera îl ajunge din urmă în circa jumătate de secundă (vârf ~29°, apoi ~5°); la fel, mai puțin, când se întoarce spre străjer. Atacul special: cel mult ~15°. Bucuria: privirea cel mult 15°, fără tur în jurul lui.
- `WALL` în `view/camera.ts`: camera poate trece puțin peste parapet, altfel la pasul lateral i se tăiau picioarele.
- Măsoară `src/pod/view/camera.test.ts` (tabelul: `SHOW=1 npx vitest run src/pod/view/camera.test.ts --silent=false --disable-console-intercept`). Lupta finală (`src/zori`) era deja dreaptă: sub 5°, neschimbată.
