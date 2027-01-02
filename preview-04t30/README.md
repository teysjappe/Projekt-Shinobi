# Projekt Shinobi

[Udviklingsplan, arkitektur og testjournal](UDVIKLING.md)

Naruto-inspired RPG prototype.

## Lokal animationstest

Kør fra projektets rod med Node.js og Python 3 i et virtuelt miljø.

```sh
npm install --no-save --package-lock=false three@0.170.0
python -m pip install playwright pillow
python -m playwright install chromium
python tests/motion.py motion.png
```

Playwright indlæser spillet og Three.js fra lokale filer og bruger systemets Chromium, hvis det findes. Testen styrer spillets ur og tegner udvalgte billeder med WebGL uden skygger. Billedet viser hvile, to gangfaser, to sprintfaser og hop fra to vinkler. Ved 30, 60 og 120 simulerede fps kontrolleres leddenes rotationer, modellens højde, hastigheder, hop og landing. Fodglidning og overlap skal vurderes visuelt.

## Motion capture · 0.04t.25

The data used in this project was obtained from [CMU Graphics Lab Motion Capture Database](https://mocap.cs.cmu.edu/). The database was created with funding from NSF EIA-0196217. CMU permits inclusion in commercial products and prohibits direct resale of the data, including converted data. BVH conversion by Bruce Hahne (cgspeed), via [una-dinosauria/cmu-mocap](https://github.com/una-dinosauria/cmu-mocap).

| Optagelse | Anvendelse |
| --- | --- |
| 002/02_01.bvh | Gangcyklus |
| 002/02_03.bvh | Jogging, billede 48–138 efter referenceposen (0.04t.27) |
| 009/09_01.bvh | Løb tilpasset spillets sprint |
| 002/02_04.bvh | Hop, landing og rolig balance efter landing |
| 016/16_41.bvh | Hældning og drejning af skuldre fra et venstresving, spejlet ved højresving |

Hent disse fem filer fra spejlets `data`-mappe til én lokal mappe. Med NumPy og SciPy installeret gendanner `python tests/capture.py /sti/til/mappe` filen `capture.js`. Konverteren er specifik for disse BVH-filers ZYX-kanaler og referencepose. Den beregner ledpositioner gennem hele hierarkiet og gemmer udvalgte vinkler i radianer. Spillet bevarer GLB-modellens knoglelængder og styrer selv hastighed, retning og hopkurve. Fingre, fodkontakt på fladt underlag, vægtforskydning og ekstra knæløft er proceduremæssige.

Kør `python tests/motion.py lab.png --lab` for en hel runde i Animation Test Lab. Kameraerne følger karakterens retning forfra, fra siden og skråt bagfra. Testen skjuler kulisserne under billedoptagelsen, så træer ikke dækker figuren. De otte kolonner viser hvile, gang, to sprintfaser, retningsskift, hop, landing og hvile.

### Kropsbalance · 0.04t.26

Kør `node tests/balance.mjs` med Node 24 og den lokale Three.js-installation.
Testen måler hovedets sidebevægelse og den vandrette sideafstand fra støtteanklen til et referencepunkt mellem bækken (60 %) og bryst (40 %) midt i støttefasen. Målingen gælder ligeudgang og sprint på fladt underlag og er et skøn over kropsplaceringen, ikke en fysisk beregning af massecentrum.

Kør `node tests/contact.mjs` for at teste forfodens vandrette bevægelse i støttefasen ved 60 fps, knæets vinkelændring mellem billeder og fodafstanden ved vending fra hvile ved 30, 60 og 120 fps. Testen måler forfodsknoglen i udvalgte dele af gang- og løbecyklussen. Brug Animation Test Lab til at vurdere hælisæt, tåafsæt og landinger visuelt.

## 0.04t.27 · bevægelse i skoven

[Spil](https://teysjappe.github.io/Projekt-Shinobi/shinobi3d.html?v=04t.27) · [Terræntest fra siden](https://teysjappe.github.io/Projekt-Shinobi/shinobi3d.html?lab=course&view=side)

| Handling | Tastatur | Standardcontroller |
| --- | --- | --- |
| Bevægelse og kamera | WASD og træk med mus | Venstre og højre stick |
| Jog og sprint | Hold J eller Shift | Y eller L3 |
| Fokus | Hold C og bevæg dig sidelæns, baglæns eller drej kameraet i stilstand | L2 |
| Shinobi-sprint | Shift + F | L3 + L1 |
| Undvig eller rul i sprint | R | B |
| Chakra-dash | E | X |
| Hop, ekstra hop eller afsæt fra væg | Mellemrum, slip før næste tryk | A |
| Skift kameraskulder | V | R1 |

På touch bruges knapperne på skærmen. Menuen i øverste venstre hjørne justerer skulderafstand og ekstra last. Ved start ligger bommen til venstre og træningsvæggen til højre. Sprint lige mod bommen. Hold F/L1 mod væg eller stamme for at klatre, og tilføj sprint for at løbe op. Bevæg dig parallelt tæt på væggen med chakra og sprint for at løbe langs den. Hop ud fra væggen. Jog og hop mod den næste gren for et retningsbestemt afsæt. Hold F/L1 på dammen bagved til højre. Bakken ligger bagved til venstre.

Kør `node tests/mobility.mjs`, `node tests/stride.mjs` og `python tests/motion.py /tmp/terrain.png --course` fra projektroden. Testbanen nulstiller positionen mellem øvelser. Vælg kameravinkel i menuen eller med `view=front`, `side` eller `orbit`. De tidligere tests er stadig tilgængelige.

## [Combat Test Lab · 0.04t.29](combat.html)

Åbn `combat.html` på samme lokale webserver som skoven. Vælg et træningsmål, en kampstil eller to rivaler. Auto lader computeren spille begge sider. Nulstil starter samme opstilling forfra.

| Handling | Gamepad | Tastatur |
|---|---|---|
| Bevægelse | Venstre pind | WASD |
| Slag / opadslag | Triangle / R2 + Triangle | J / H |
| Spark | Square | K |
| Hop og dobbelthop | Cross | Mellemrum |
| Undvig eller genvind kontrol i luften | Circle | R |
| Blokér / parér | L2 | L |
| Sprint | L3 | Shift |
| Skift mål / slip lås | R3 | Tab |

Prøv J → J → K. KÆD NU viser det åbne kombinationsvindue. FRI betyder, at du kan afbryde med forsvar på jorden. Spillet husker næste angreb eller undvigelse i op til ni simulationstrin. Efter et opadslag kan du hoppe i kædevinduet og følge med J → J. Parér lige før kontakt, slip blok og tryk slag for kontra. Ved 100 orange balancepres bryder blokeringen. Blå viser udholdenhed.

Kør `node tests/combat.mjs` og `python tests/dojo.py /tmp/shinobi-dojo` med de lokale testafhængigheder. Browserprøven bruger Chromium fra PATH og gemmer billeder i den valgte mappe.

Åbn Hjælp i Combat Test Lab for at variere rivalens masse, egen styrke, simuleret våbenmasse, chakra og gulvets greb. Ændringer starter en ny kamp. Prøv H mod træningsmålet og se efter jordtræf ved landing. Træn luftparering med L2 eller L i seks simulationstrin for 14 udholdenhed. Tryk Circle eller R under rystelse i luften for at genvinde kontrol én gang pr. flyvetur for 18 udholdenhed.

Kør også `node tests/impact.mjs` for at teste impulsmodellen.
