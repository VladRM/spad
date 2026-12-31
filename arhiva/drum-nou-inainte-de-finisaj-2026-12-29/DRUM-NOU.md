# Drumul, regula nouă (variantă brută, 2026-12-29)

Vlad: „drumul e în continuare foarte slab dpdv gameplay. nu e imediat, vizual, clar ce trebuie să ataci și ce să ocolești. ba chiar contraintuitiv.”
Greșeala: loveai obiecte (felinare) și te fereai de creaturi. Cu o sabie în mână te aștepți la invers.

Joc: `drum.html?nou=1`. Cod: `src/drum-nou` (copie a lui `src/drum`, care rămâne neatins). Copie de siguranță: `arhiva/drum-inainte-de-regula-noua-2026-12-29`.

## Regula, fără excepții
**Are ochi și o lumină? Lovește-l. E un lucru? Ferește-te.**

| | Ce e | Răspuns |
|---|---|---|
| `bug` | hoț mic zburător (gândac sau molie), cu fața la tine, la înălțimea pieptului, cu o lumină furată în brațe; vin în șiruri | sabia, câte o lovitură |
| `spider` | păianjen mare în mijlocul plasei, lumina în brațe; lovit el, cade plasa | sabia |
| `thief` | hoțul-șef; doar când vine aproape, cu lumina aprinsă | sabia |
| `barrel` | bolovan uriaș, mai înalt decât eroul, se rostogolește pe banda lui (cel mai mare, pe două) | pas |
| `cart` | căruță plină cu bolovani, nimeni pe ea | pas |
| `log` | buștean gros, jos, peste toată strada | sari |
| `beam` | buștean gros atârnat pe două frânghii, la înălțimea capului, peste toată strada; cer deasupra, gol dedesubt | jos |

- **Hoții** poartă toți aceeași semnătură: ochi mari, față, și lumina rece alb-albastră din brațe, cel mai luminos lucru din imagine. Lovești hoțul, niciodată lampa: el se dă peste cap, lumina zboară la un stâlp și aprinde strada.
- **Obiectele** nu au ochi, față, lampă sau strălucire. Lemn gros, piatră, fier; un accent auriu discret pe muchii. Forma spune mișcarea.
- **Povestea:** hoții fug cu lumina și răstoarnă lucruri în urma lor, ca să te oprească.
- Un hoț ratat pleacă râzând cu lumina; nu te împiedici. Un obiect atins: te împiedici, fără inimi pierdute. Lovit cu sabia, un obiect doar face „clanc”.
- Pe drum rămân patru mișcări: pas, sari, jos, sabia. Scutul se învață în arenă.
- Sabia e plăcerea principală: șiruri de hoți în ritm, câte o lovitură; feritul e punctuația.
- Fără benzi, săgeți sau cercuri desenate; cuvântul mare apare doar la prima întâlnire. Arenele nu se schimbă.

## Ce a arătat testul de claritate
Privitori noi (modele, nu copii), o singură privire, fără cuvinte pe ecran: „lovești, pas la o parte, sari sau te apleci?”
- Drumul vechi: 22 din 42 (52%).
- Schimbate în urma testului: tăvălugul (păreau butoaie de sărit) → bolovan; grinda (părea gard de sărit) → poartă (75%, „zid închis”) → buștean pe frânghii; hoții din spatele căruței păreau călare pe ea → apar abia când obiectul e aproape trecut.
- Cu poarta: 79 din 88 (90%), poarta 18 din 24 (75%).
- Varianta de acum, cu bușteanul pe frânghii: 8 privitori noi × 11 cadre, 88 din 88; bușteanul 32 din 32. De departe atârnă mai sus decât înălțimea lui adevărată și coboară până la 0,7 s înainte de atingere, altfel pare jos pe stradă.

## Încă brut
Sunetele noi, neascultate; camera reală, neîncercată; bolovanul uriaș umple dreapta imaginii o clipă când trece; cine se ridică prea devreme atinge o clipă bușteanul cu capul, deși jocul îl socotește ferit.
