# Nivelul 5: Dragonul Soarelui, o partidă de mingi cu soarele

Cerut de Vlad pe 2026-12-29: „începe lucrul la un nivel nou, 3 sau 5, alege tu”. Ales: 5, finalul. Cod: `src/dragon`; pagina de probă: `dragon.html`. În joc: `joc.html?level=5`. Nivelul 5 cu linii (`src/joc/levels/dragon.ts`) rămâne, la `joc.html?level=5&clasic=1`.

## De ce așa
Povestea spune deja că Dragonul a luat lumina „ca să vină cineva până la el”. E singur. Deci lupta e o joacă: îți aruncă un pui de soare, tu i-l trimiți înapoi cu sabia, el îl lovește cu aripa, tot mai repede. Lovitura la momentul potrivit e lucrul cel mai plăcut pe care îl poți face cu o sabie de burete și nicio parte de până acum nu e construită în jurul ei.

## Regula (aceeași ca pe drum)
**Are ochi și lumină? Lovește-l. E un lucru? Ferește-te.**

| | Ce e | Răspuns |
|---|---|---|
| `sun` | pui de soare: rotund, luminos, față veselă | sabia, când ajunge la tine |
| `coal` | bulgăre de cărbune stins, întunecat, mai înalt decât eroul, se rostogolește pe banda ta | pas |
| `wave` | val de foc jos, cât podul de lat | sari |
| `tail` | coada Dragonului, măturată la înălțimea capului | jos |
| `fire` | jet gros de foc, din gură drept spre erou, de la podea până peste cap | scut |

Fără semne pe jos; cuvântul mic apare doar la primele întâlniri (`src/comun/fx/guides.ts`). Mărime constantă, fără voci.

## Cum curge
1. **Schimbul de mingi**: Dragonul servește, tu întorci. Când are și altceva de aruncat, trimite soarele sus, în boltă: te ferești de lucru, apoi lovești soarele care coboară. „Pac, pas, pac, sari, pac.”
2. **Ultima lovitură** a schimbului îl nimerește în piept: e amețit, alergi la el și fiecare lovitură eliberează un soare furat, care se duce pe cer.
3. Destui sori liberi = faza următoare. Faza 3 aduce gemenii: doi sori, unul după altul.
4. **Sfârșitul**: sorii se adună într-unul mare. Ții sabia sus și soarele se ridică odată cu ea, apoi o lovitură îl trimite pe cer. Nu se poate rata. Dragonul are, în sfârșit, un prieten.

Un soare ratat trece râzând pe lângă tine și se întoarce la Dragon: pierzi schimbul, nu o inimă. Doar lucrurile dor. O lovitură perfectă eliberează pe loc un soare furat (niciodată ultimul din fază: acela rămâne pentru lovitura care o câștigă).

## Unde a ajuns (2026-12-29)
- **În joc**: `src/joc/parts.ts` are partea `dragon`, singura din nivelul 5. Victoria păstrează stelele și răsplata pentru jucătorul ales.
- **Durată**, jucători automați, câte 200 de partide, toate câștigate: tastatură bun 147 s, copil 236 s; cu corpul bun 179 s, copil 241 s, stângaci 358 s. Cine nu face nimic pierde în aproximativ un minut.
- **Claritate**, privitori-model care văd poze fără explicații: coada citită „jos” de 30 din 30, cărbunele, valul și soarele corect. Jetul de foc era citit „jos” chiar înainte de atingere, așa că a fost refăcut. Jetul nou, 3 privitori: aproape de atingere „scut” 3 din 3; mai devreme, cât focul e în gură, „scut” 5 din 9 și „pas” 4 din 9 (pasul nu te scapă). La primele întâlniri ajută cuvântul „Scut!”. De urmărit la un om adevărat.
- **Neîncercat**: niciun om nu l-a jucat, nici cu tastatura, nici cu camera și sabia. Sunetul nu a fost ascultat.
- **Slăbiciuni știute**: în ultimele 0,3 s eroul acoperă colțul de jos al cărbunelui; după coadă camera mai urcă o jumătate de secundă; soarele are o față atât de prietenoasă încât la prima vedere poate părea un premiu (cartonașul de poveste spune regula).
