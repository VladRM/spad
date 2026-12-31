# Garzile Scorpionului: prototip
O singura intrebare: **e distractiv?** Forme simple, fara modele si fara muzica. Doar daca Vlad spune „da" se face frumos. Codul: `src/garzi`, pagina: `garzi.html`. Nu atinge jocul.

**De ce asa.** Drumul pe Titan a plictisit: stateai, incarcai, loveai stalpi. Scorpionul merge pentru ca ataca, te feresti si il prinzi descoperit. Aici ramane doar partea aceea, mult mai des, iar miscarile se leaga.

**Inima jocului: cum te feresti decide lovitura care urmeaza.** Sari, apoi lovesti = il izbesti de sus. Te ghemuiesti, apoi lovesti = ii tai picioarele. Pas lateral, apoi lovesti = il tai din flanc. Scut in fata lancii, apoi lovesti = ii intorci lovitura. **Doar scutul intoarce proiectile, niciodata sabia** (regula lui Vlad, 2026-12-31): sageata oprita cu scutul zboara singura inapoi in Arcas, fara lovitura, si se numara ca legatura. O ferire urmata de o lovitura (sau o sageata intoarsa) = o **legatura**. Trei legaturi = atacul special (sabia sus, apoi jos), care intra oricand.

**Doua feluri de serii, amestecate:**
- *dialog*: atac, ferire, lovitura ta, imediat urmatorul atac (3-4 schimburi);
- *rafala*: 3-5 atacuri repezi unul dupa altul, fara loc de lovit, tot mai iute; daca treci de ea, garda ramane fara suflu si lovesti cat poti.

**Rundele** (cam 30-40 s fiecare):
1. **Lancierul**: jos / sus (sari, ghemuit), apoi si drept in fata (pas).
2. **Ciocanul**: greu si mare; pas la stanga sau la dreapta, cutremur (sari), rotire (ghemuit). Ciocanul ratat ramane infipt.
3. **Arcasul**: departe; sagetile oprite cu scutul se intorc singure in el; in rafala il ating mai slab si nu o opresc; sageata aurie trece prin scut (pas).
4. **Doi odata**: Lancierul si Ciocanul pe rand. Daca te feresti cu un pas la timp, il lovesc pe celalalt: momentul de ras.

**Fair-play cu camera:** miscarea se judeca dupa momentul filmarii (`t - ago`), cu ingaduinta; orice ferire intrerupe orice lovitura; corpul are timp sa revina la mijloc.

## Starea (2026-12-28)

- **Fără voci, deocamdată** (cererea lui Vlad): `SPOKEN = false` în `src/ui/voices.ts` oprește cititul cu voce tare, ciripitul roboților și vocile gărzilor, în tot jocul. Rămân textele, muzica și zgomotele.
- `garzi.html` = varianta frumoasă (`src/garzi/play.ts`, contracte în `look.ts`, ținta în `docs/concept/garzi/`); `garzi.html?simplu=1` = prototipul cu forme simple (`main.ts`, `stage.ts`).
- Cine e cine: Felinarul (lance), Cărăbușul (hammer), Greierele (bow). Modele `blender/garzi_*.py` -> `public/models/joc/garzi/`, mișcare `src/garzi/art/`, scenă și efecte `view/`, ecrane `ui/`, sunet `view/audio.ts`.
- Felinarul (paznicul porții; cap de felinar, flacără vie ca față): model `blender/garzi_lantern.py`, mișcare `src/garzi/art/lantern.ts` + `flame.ts`, ținta `docs/concept/garzi/1-felinarul*.jpg` (`-fete`, `-poze`). Flacăra e portocalie când e calm; auriu doar când vine lovitura. Țânțarul rămâne nefolosit în `art/lance*.ts`.
- Butonul de ecran complet: `src/ui/full.ts`.
- Două ritmuri: tastatura (neschimbată) și corpul (`new Guards({ body: true })`, tabelul `BODY` din `tuning.ts`, mereu pornit cu camera, `&body=1` la probă). Corpul are avertizări de 1,4-2,4 s, serii de cel mult 3 și se adaptează (`FLOW`): mai lent după lovituri primite, puțin mai rapid după un lanț curat.
- **Săgeata și scutul (2026-12-31):** `bounce()` și `home()` din `sim.ts`: săgeata oprită pornește singură înapoi, în arc peste scut, fără fereastră de lovit și fără „LOVEȘTE!”; sabia dată atunci nu strică nimic. Fiindcă nu mai așteaptă o lovitură, Arcașul are ceva mai multă energie (`POINTS`, runda 2), ca runda să rămână aproape la fel de lungă. Copia de dinainte: `arhiva/garzi-inainte-de-scut-2026-12-31`.
- Unelte: `scripts/garzi/play.mjs` (joacă și măsoară), `cards.mjs` (toate ecranele), `film.mjs` (film cu sunet), `garzi-fx.html` (o lovitură sau un efect).
- **Legat de joc:** nivelul 4 din `joc.html` începe cu drumul (docs/DRUM.md), apoi vin gărzile și Scorpionul, în aceeași pagină (`src/garzi/guards.ts`, folosit și de `garzi.html`). Cine le-a învins o dată poate alege „Direct la Scorpion”. Link: `?level=4&guards=1` = de la gărzi, `&boss=1` = doar Scorpionul; `&phase=n` = runda sau faza părții care începe.
- Neîncercat: copil adevărat, cameră și sabie adevărate, difuzoare (nimeni n-a ascultat sunetele).
