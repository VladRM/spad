# Lupta din nivelul 3: Cărăbușul încăpățânat

La poarta orașului, seara. Codul e în `src/carabus`, pagina de probă este `carabus.html`. Încă nejucată de Vlad.

**Regula:** el dă cu capul în orice. Te ferești, el se lovește singur, și abia atunci îl lovești. Fiecare lovitură îi ia o bucată de armură, care rămâne pe jos până la sfârșit.

| Ce face | Cum se vede dinainte | Mișcarea ta | Greșeala lui |
|---|---|---|---|
| Mătură pe jos cu coarnele | corpul întors într-o parte, capul pe podea, scântei, arc pe jos | sari | rămâne cu coarnele în pavaj |
| Mătură la înălțimea capului | ridicat pe picioare, coarnele drepte, bandă în aer | ghemuit | amețește și cade în fund |
| Vine în goană | bate din picior, scoate aburi, te privește | pas | trece pe lângă tine, sare înapoi ca o minge și intră cu capul în poartă |
| Aruncă o piatră din pavaj | o smulge și o ridică deasupra capului | scut, când e aproape | își ia piatra în nas |

- **Scutul:** ridicat la timp, trimite piatra înapoi. Ridicat prea devreme, doar o oprește, iar aruncarea se repetă; după două opriri, următoarea se întoarce oricum. Sabia nu face nimic pietrei.
- Dacă nu lovești deloc într-o deschidere, repetă ultimul atac o dată, apoi bucata cade singură. Lupta nu se poate bloca.
- La sfârșit deschiderea lungă se încheie și fără nicio lovitură.

## Runde

1. **Lăudărosul:** câte un atac: jos, sus, goană, piatră. Poarta crapă prima oară.
2. **Supăratul:** legături de două: jos + sus, piatră + goană. Rămâne în chiloți cu buline.
3. **Fără armură:** mic și iute: sus + jos, apoi ultima goană. Sparge poarta cu capul, cade lat, șase lovituri la rând. Orașul se aprinde, îți dă coarnele (`beetleHorns`).

Pierzi toate cele cinci inimi: continui de la legătura la care ai căzut, puțin mai încet; armura căzută rămâne căzută. Stele: cel mult o inimă pierdută 3, cel mult patru 2, altfel 1.

## Durate (roboți, 40 de partide fiecare, mediana)

| | bun | copil | încet |
|---|---|---|---|
| tastatură | 55 s | 66 s | 81 s |
| tempo pentru corp | 67 s | 83 s | 103 s |

În tempoul pentru corp, între două mișcări cerute sunt cel puțin 1,63 s. Pe tastatură, cel puțin 1,25 s.

## Unde se schimbă

- `tuning.ts`: toate numerele, ordinea atacurilor (`COURSE`), replicile. `sim.ts`: regulile. `bot.ts`: roboții.
- `art/beetle.ts`: pozele și armura. `art/gate.ts`: piața, poarta, orașul. `art/hero.ts`: eroul gărzilor cu scutul-bulă.
- `view/`: imagine, cameră, efecte, sunet. `ui/`: cuvinte și cărți (stilurile vin din `src/manechin/manechin.css`).
- Pagina: `?mode=demo|mouse|camera`, `?part=0..2`, `?only=1`, `?body=1`, `?skill=good|kid|slow`, `?hand=left`, `?lang=en`.
- Probe: `node scripts/carabus/play.mjs [--how keys] [--shots dir]`, `node --experimental-strip-types scripts/carabus/measure.mjs 40`.

## Neîncercat

Camera și sabia adevărate, un copil adevărat, sunetul ascultat de cineva, legarea în jocul mare.
