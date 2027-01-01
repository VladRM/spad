# Saltul epic: proba

Probă jucabilă pentru mecanica nouă de la nivelul 3 în sus (vezi `DESIGN-LUPTE.md`). Pagina: `salt.html`. Pagina nu e legată în joc; saltul e în drumurile nivelurilor 4 (`DRUM-NOU.md`) și 5 (`POD.md`).

## Regula

Eroul aleargă. Înaintea unui gol lat și plat se vede de departe locul aterizării. Un cerc de lumină stă la margine, altul dincolo.

1. **La cerc** (ultimele 0,45 s de alergare) timpul încetinește până faci gestul. Eroul nu cade singur niciodată. După câteva secunde apare un semn mic: „Jos!”.
2. **Te ghemuiești**: aici „jos” înseamnă încărcare, nu alunecare. Dacă erai deja ghemuit când ai ajuns la cerc, se încarcă la fel și e tras repede la cerc, fără așteptare.
3. **Te ridici**: eroul țâșnește în clipa în care se termină ghemuitul. Zborul are trei timpi, vezi mai jos. Săritura citită după aceea nu mai contează, deci o săritură mică sau pierdută de cameră nu strică nimic.
4. Un ghemuit mai scurt de 0,35 s pornește și el, după ce se umple încărcarea minimă.
5. **Săritură directă**, fără ghemuit: ajunge la limită, se agață de margine și urcă. Nu pierde inimă.
6. În zbor și o secundă după aterizare, genunchii îndoiți nu pornesc o alunecare.

Cu 3 s înainte de cerc și 2 s după aterizare nu se cere nimic altceva; între două cereri sunt cel puțin 1,5 s.

### Zborul, în secunde reale

| De la desprindere | Ce se întâmplă |
| --- | --- |
| 0-0,1 s | țâșnește în sus |
| 0,1-0,45 s | **o singură respirație lentă**, deasupra marginii |
| 0,4-1,35 s | **goana peste gol** (`dart`): 17-20 de unități pe secundă, de 2-3 ori cât alergarea |
| 1,35-1,7 s | cade lin din viteză, chiar în cerc |

Tot zborul: 1,7 s (înainte de 31 decembrie 2026: 3,4 s, din care 2,7 lente). Numerele sunt în `LEAP.epic`; `lean` spune cât din drum se face la mijlocul zborului. Săritura directă, fără ghemuit, și-a păstrat timpii.

## Cum o încerci

| Adresa | Ce face |
| --- | --- |
| `salt.html` | meniu: tastatură, cameră, privește |
| `salt.html?mode=camera` | direct cu camera |
| `salt.html?mode=mouse` | taste: `W` sare, `S` jos; la cerc ții `S` și îi dai drumul |
| `salt.html?mode=demo` | se joacă singur; `&direct=1`: la al doilea gol sare fără ghemuit |
| `&gap=1..3` | începe chiar înainte de acel gol (pod rupt, canal cu moară, șanț) |

După fiecare salt, jos pe ecran apare ce a citit camera: cât a ținut ghemuitul, din ce a pornit saltul, când a fost citită săritura și câte confuzii au fost. La poartă apar toate, cu butonul „Încă o dată”; cu camera și în demo, traseul o ia singur de la capăt.

**Confuzii** înseamnă: ghemuit terminat înainte de cerc, ghemuit citit în zbor, genunchi îndoiți luați drept ghemuit la aterizare. Ultimele două sunt oprite de reguli; numărul arată doar cât de des ar fi deranjat.

## Modulul comun (pentru drumurile nivelurilor 3-5)

Un drum are nevoie de cinci piese. Toate sunt independente; proba le folosește exact așa.

**1. Regula și timpul: `src/salt/leap.ts`**, fără imagine.

```ts
const leap = new Leap({ ring, edge, far, land }, { speed });   // z crește înainte; edge = ring + 1.5, land = far + 2.6
if (leap.push(intent)) { /* ghemuitul și săritura din citirea asta sunt ale saltului, nu ale drumului */ }
leap.tick(dt, hero.z, hero.y);          // dt = secunde reale, fără pauze
if (leap.holds) { hero.z = leap.z; hero.y = leap.y; pace = leap.pace; }   // y poate fi negativ, cât atârnă de margine
events.push(...leap.drain());           // LeapEvent; isLeap(e) le recunoaște între evenimentele drumului
view.leap = leap;                       // tipul LeapShow; null când niciun gol nu e aproape
```

`leap.ask` spune ce cuvânt ajută acum (`'duck'`, `'up'` sau `null`). Eroul stă pe mijloc (`x = 0`) cât `holds` e adevărat. `leap.rush` (0..1) spune cât de tare gonește peste gol: vântul, dârele, obiectivul și sunetul îl urmează. Durata toată, de la țâșnire până e iar liber: 2,3 s; toate numerele sunt în `LEAP`.

**2. Pozele: `src/drum-nou/art/hero.ts`** (le are și eroul din `src/pod`). Se pun singure când `RoadView.leap` există; altceva nu trebuie chemat. Pozele sunt în `hero-pose.ts`:

| Poza | Când |
| --- | --- |
| `CHARGE` | ghemuit adânc, se încarcă |
| `ROCKET` | țâșnirea: o singură linie, din vârful piciorului până în vârful sabiei |
| `SOAR` | zborul întins, pelerina în vânt |
| `DIVE` | căderea, picioarele caută pământul |
| `KNEEL` | aterizarea într-un genunchi, cu pumnul în piatră |
| `DANGLE`, `HAUL`, `OVER` | atârnat de margine (mâinile stau chiar pe ea, la `at.far`), tras în sus, genunchiul peste ea |

**3. Camera: `src/salt/show/eye.ts`.** Se așază peste camera drumului, intră și iese lin; fără salt nu schimbă nimic. În goană obiectivul se deschide, eroul scapă puțin înainte, apoi camera îl ajunge; mereu drept în spate.

```ts
const eye = new LeapEye();
eye.onEvent(e);                                  // pentru fiecare LeapEvent
eye.update(view.leap ?? null, hero.z, dt);       // după ce drumul și-a așezat camera
eye.mix(camera);
```

**4. Efectele: `src/salt/show/fx.ts`** (lumina adunată, bubuitura, inelul de aer la `dart`, dârele de la picioare și sabie, liniile de aer care stau în lume și trec pe lângă el, vântul, aterizarea) și **`show/ring.ts`** (cele două cercuri).

```ts
const fx = new LeapFx(); scene.add(fx.root); fx.follow(hero.root);
fx.onEvent(e, view.leap); fx.update(view.leap ?? null, dt, eye, camera.aspect);     // după erou
const rings = makeRings(place); scene.add(rings.root); rings.update(view.leap ?? null, hero.z, time);
```

**5. Sunetul: `src/salt/show/sound.ts`**, peste muzica unui drum care moștenește sau copiază `RoadAudio`.

```ts
private readonly high = new LeapSound(this as unknown as SoundBox);   // hush() îl oprește
high.onEvent(e, view.leap); high.update(view.leap ?? null, view.state === 'play');
```

`rings.place(place)` mută o pereche de inele la alt gol (drumurile își află golurile abia la pornire).

Cine moștenește `RoadAudio` din `src/drum-nou/view/audio.ts` își aduce singur sunetul saltului; nivelul 4 îl are în `view/audio-leap.ts` (`LeapRoadAudio`).

Exemple gata legate: `src/drum-nou` și `src/pod` (`sim.ts`, `view/stage.ts`, `art/town-gap.ts`).

**Golul** (margini, apă, prăpastie) îl face fiecare drum în lumea lui: lat de 15-18 unități, plat, cu aterizarea la vedere.

## Fișierele probei

- `src/salt/walk.ts`: traseul probei și feririle obișnuite. `bot.ts`: jucătorul automat.
- `camera.ts`, `stage.ts`, `world.ts`, `audio.ts`, `hud.ts`, `words.ts`, `play.ts`, `salt.css`: pagina.

## Verificări

- `npx vitest run src/salt`: regulile.
- `node --experimental-transform-types scripts/salt/body.ts`: tot traseul cu un corp simulat (copil și adult, 15-30 de cadre pe secundă).
- `node scripts/salt/play.mjs [--how keys] [--direct] [--gap 1] [--shots dosar]`: pagina adevărată.
