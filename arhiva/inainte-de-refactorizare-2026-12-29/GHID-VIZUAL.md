# Ghid vizual

Directia aleasa pe 28 decembrie 2026: 3D stilizat, dupa `references/01-04`. Desenul cu creioane din `references/05` ramane pentru harta si povesti.
Cadrele tinta sunt in `docs/concept/cadre/`. Ele arata intentia, nu un rezultat de egalat pixel cu pixel.

## Regula de baza
Jucatorul sta la 2-3 metri de ecran. In fiecare clipa trebuie sa se vada, in ordinea asta:
1. sabia lui;
2. linia pe care o blocheaza sau o taie;
3. fata adversarului;
4. restul.

## Lumina are sens
| Culoare | Ce inseamna | Unde apare |
|---|---|---|
| Albastru deschis, aproape alb `#8FF4FF` | al tau | sabia, scutul, ochii eroului |
| Galben auriu `#FFC02C` | vine spre tine: **blocheaza** | fulger, foc, dara loviturii |
| Alb pe placa aurie | **taie aici** | linia de pe placa |
| Rosu `#E2323A` | inimile si pelerina | niciodata pe un atac |

Blocajul si taietura nu se deosebesc doar prin culoare: blocajul e o dara care se misca, taietura e o linie nemiscata pe o placa cu suruburi.

## Camera
- In spatele eroului, centrata, putin deasupra umerilor. Dreapta jucatorului e dreapta eroului.
- Sabia eroului sta intr-un plan paralel cu ecranul si copiaza unghiul sabiei reale. Nu se inclina spre adversar.
- Eroul ocupa circa o treime din inaltime, jos. Adversarul, doua treimi, sus.
- Sabia din joc e mai lunga si mai groasa decat ar fi firesc.

## Culori de material (aproximate dupa referinte)
| | Principal | Al doilea |
|---|---|---|
| Erou | crem `#EFE3D0` | portocaliu `#F27530`, pelerina `#CA282E` |
| Crabul de smarald | verde `#0E8A78` | crem `#E6DCC8` |
| Carabusul | mov `#6B3FA0` | auriu `#D9A23A` |
| Scorpionul electric | albastru `#4A55B0` | galben `#FDC02C` |
| Dragonul solar | visiniu `#A3243B` | auriu `#E0A040` |
| Lumea | piatra calda `#9789A2` | bronz `#A87B4F` |

## Forme
- Placi mari, tesite, cu suruburi rotunde si articulatii inchise la culoare. Siluete care se recunosc si ca umbra.
- Ochii spun starea: furios, mirat, ametit. Fara dinti ascutiti in prim-plan, fara rani. Se desprind placi, nu bucati de corp.
- Fiecare monstru are o parte care devine echipament: cleste = scut, coada, coarne, aripa.

## Ce se poate face in Blender si three.js
Bugetele de mai jos sunt puncte de plecare, nu masuratori. Se verifica pe laptop cu urmarirea pornita.
- Corp din piese rigide legate de oase, fara piele deformata: usor de animat si ieftin.
- Tinta: erou 15 mii de triunghiuri, monstru 40 de mii, arena 40 de mii, o textura de culori comuna.
- O lumina principala cu umbra, o lumina de contur, restul copt in texturi. Lumina sabiei: o singura lumina punctiforma, fara umbra.
- Stralucirea: straturi aditive pe sabie si pe atacuri. Bloom pe tot ecranul doar daca raman milisecunde libere.
- Podea mata cu o pata de lumina falsa sub sabie, in loc de reflexii adevarate.
- Fundalul: imagine pe cer si doua-trei siluete cu ceata. Cascadele: textura care curge.

## Harta si povestile
Creioane pe foaie cu patratele, contur negru tremurat, urme vizibile. Fara text in imagine; textele vin din joc, in romana si engleza.

## Interfata
Placi si lumina. Un singur set de piese pentru meniu, lupta, calibrare si proba sabiei: `src/ui/kit.css` si `src/ui/kit.ts`. Un ecran nou se face din ele, nu cu stiluri proprii.
- **Placa**: armura bleumarin, colturi tesite, margine luminata. Panouri, cartonase, butoane obisnuite.
- **Placa aurie**: singurul lucru de facut acum. Cel mult una pe ecran; Enter o apasa.
- **Lumina cyan**: ce e al jucatorului. Ales, focalizat, umplut, recunoscut. Nu folosim verde pentru „bine".
- **Crem**: vorbeste Surubel sau ceva inca asteapta. **Portocaliu**: ceva lipseste. **Rosu**: doar inimi si pelerina.
- **Titluri**: groase, inclinate, aurii; peste lupta au contur de cerneala. Un singur font.
- **Hartia si scrisul de mana**: doar pe harta si in pozele insulelor. Butoanele raman din placi si acolo.
- Ecranele-moment (poveste, castigat, pierdut) plutesc peste arena, pe acelasi schelet: supratitlu, titlu, o propozitie, un rand de cartonase, butoane.
- In fata camerei: cuvintele in stanga, imaginea mare in dreapta. Imaginea nu se acopera cu text.
- Sabia cu doua benzi (`src/ui/sword.ts`) si copilul care arata miscarea (`src/ui/coach.ts`) sunt aceleasi peste tot.
- Marimile sunt in `--u` si `em`, ca sa arate la fel pe laptop si pe televizor. Capturi cu toate ecranele: `node scripts/ui/shots.mjs <dosar>`; scrie OUTSIDE cand ceva iese din fereastra.

## Originalitate
Fara forme, nume sau embleme din filme, jocuri sau jucarii cunoscute. Fara cuburi cu iarba si fara piese cu butoni ca la seturile de construit.
