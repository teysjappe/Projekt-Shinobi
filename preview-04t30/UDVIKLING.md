# Projekt Shinobi · udviklingsplan

## Spillerens mål

En spiller skal kunne læse en modstanders hensigt, vælge en rute gennem terrænet og bruge timing, håndtegn og præcis bevægelse til at vinde. Den samme teknik kan bruges til kamp, flugt eller samarbejde. Landskabet skal gøre afstand, udsyn og højdeforskelle forståelige. Nye teknikker åbner flere valg uden at låse spilleren til en klasse.

En første sammenhængende mission kan være at bringe en besked gennem en bevogtet skov. Spilleren vælger mellem trækronerne, vandet eller en åben duel. En makker kan aflede vagten eller ændre terrænet. Dette er et forslag til en senere milepæl.

## Nuværende arkitektur

Spillet udgives som statiske filer på [GitHub Pages](https://teysjappe.github.io/Projekt-Shinobi/). Bevar direkte links og relative stier. Der er ingen fælles netværksserver.

| Indgang | Ansvar og grænser |
| --- | --- |
| index.html, arena.js | Canvas-arena med perspektivprojektion. Spiller, bot, træning, parkour, overflader, nærkamp, blok, parering, undvigelse, modangreb og projektiler. Håndtegn, elementreaktioner, kombinationer med en makker, chakra, udmattelse, Dōjutsu, Bijū-reserve, kapper og kontroltab bor hovedsageligt i samme fil. |
| gestures.js, physics.js, weapons.js | Delbare funktioner til otte retninger, stabilitet, impulser, eksplosioner, våbenprofiler, tidsvinduer og kontaktgeometri. Kan køres fra Node. |
| duel.html, duel.js | Seedede AI-dueller med egen kampafvikling og fælles fysik og våben. Brug til reproducerbare eksperimenter. Resultater kan ikke uden videre overføres til spillerens arena. |
| raid.html, raid.js | Lokale bosskampe, terræn, angrebstelegrammer, fastholdelse, forsegling og registrering af vært. Gruppestørrelse simuleres. |
| character.html, character.js | Profilvalg og normalisering, lokal lagring, beklædning, IK og tegning i editor og arena. Bevar profilernes nøgler ved ændringer. |
| shinobi3d.html, shinobi3d.js, controller.mjs | Three.js-skov med kamera, terræn, vejr, kollisioner, tastatur, touch og controller. Den første tilsluttede controller bruges. Venstre og højre stick har hver radial dødzone. Chakra vises som effekt. Arenaens kampsystem er endnu ikke koblet til GLB-modellen. |
| character-engine.js, character-appearance.js, character-motion.js, capture.js | Validering og skalering af GLB, materiale, bevægelsesdata, blanding, balance og fodkontakt. Spilkoden ejer position, hastighed og hopkurve. Animationen følger dem. |
| game.js, Shinobi_0.02e_Netlify.zip | Tidligere træningskode og arkiv med arena, duel og træningsfiler. Ikke en del af den aktive indlæsningskæde. |

## Udviklingsrækkefølge

| Milepæl | Leverance og accepttest |
| --- | --- |
| 1 · styring og regression | Første iteration gennemført. Fasthold retning og hastighed ved diagonaler, genfind controller efter frakobling og hold touchknapper fri. Næste kontrol på fysisk udstyr er åben. |
| 2 · én komplet duel i skoven | Udskil først arenaens pareringsregel som en ren funktion med tests lige før, på og efter tidsgrænsen. Bevar aktuelt vindue på 180 ms, øjenvariant på 300 ms og spærring på 650 ms som reference. Kobl ét varslet slag, blok, parering, undvigelse og modsvar til en 3D-træningsmodstander. Genbrug våbentider og stabilitet. Samme inputtid skal give samme resultat ved 30, 60 og 120 fps. |
| 3 · håndtegn og ressourcer | Genbrug Recognizer og chakraafregning. Vis forberedelse og retning. Afbrydelse, dækning eller undvigelse skal kunne stoppe teknikken. Test ufuldstændig sekvens, afbrydelse, mangel på chakra og dobbeltbetaling. |
| 4 · mobilitet og verden | Genbrug overfladeomkostninger og bevægelsestræning. Forbind to ruter via væg, gren og vand. Test tab af fodfæste, kamera ved vægge, landinger på forskellige højder og tilbagevenden til samme profil. |
| 5 · progression og samarbejde | Indfør alternative sanseevner og risikofyldte transformationer med synlige svagheder. Brug raidets fastholdelse og forsegling som første fælles mål. Test sejre uden sjældne evner, afbrudt forsegling og entydig belønning. Netværk og synkronisering kræver særskilt design. |

## Arbejdsgang ved hver ændring

1. Notér udgangspunkt, forventet spillerfordel, berørte systemer og et reproducerbart fejltilfælde. For angreb noteres også varsel, omkostning, modtræk og efterbevægelse.
2. Genbrug eksisterende funktioner. Adskil input, tidsbaserede regler og grafik, når en regel skal fungere på tværs af scener. Hold tilfældighed reproducerbar i simulationer.
3. Sammenlign samme input, kameravinkler og tidsstempler før og efter. Kør relevante tests nedenfor. Kontrollér fejl i browseren, gentag efter rettelser og behold kun verificerede forbedringer.
4. Registrér ændringer, målinger, resterende usikkerhed og licenser her. Kontrollér de publicerede filer på Pages efter push. Brug særskilte versionsparametre ved ændrede scripts.

## Testjournal · 0.04t.26 revision 3

Udgangspunkt 46cca53. Controllerplads 1 med tom plads 0 gav hastighed 0. Ved separat skalering af akserne ændredes vinklen. Begge sticks bevarer nu vinklen, og afvist Gamepad API blokerer ikke tastaturet. På 844 × 390 dækkede en 213 px menu hoved og bryst. Den starter nu sammenfoldet ved 44 px og kan åbnes via overskriften.

Kør fra projektroden med Node 24, Three.js 0.170.0 og Python-miljøet i README. Vælg en lokal mappe til skærmbilleder uden for repositoryet.

| Kommando | Gennemført kontrol |
| --- | --- |
| `node tests/systems.mjs` | 1.800 stickpositioner, otte håndtegn, våbentider, impuls og 1.024 afsluttede AI-dueller fordelt på 16 øjenkombinationer. Måler ikke retfærdig kampbalance. |
| `node tests/balance.mjs` og `node tests/contact.mjs` | Sideafstand, hovedbevægelse, knævinkelændring og vending. Gennemsnitlig vandret bevægelse af forfoden i målevinduet ved 60 fps var 0,82 mm ved gang og 4,40 mm ved sprint pr. billede. |
| `python tests/platforms.py /tmp/shinobi-ui` | Chromium med 844 × 390 og 820 × 1180 i touchtilstand samt 1280 × 720 desktop. Virtuel controller ved 30, 60 og 120 simulerede fps, hop, kamera, chakraeffekt, gang 1,55 og sprint 7. Touchtræk og slip på begge touchformater. Desktopkontrol af profil efter genindlæsning, auto-arena, duelstart og raid med angreb og undvigelse. |
| `python tests/motion.py /tmp/normal.png` | 2.100 simulationstrin ved 30, 60 og 120 fps med kontrol af fart, ledrotationer, hop og landing. |
| `python tests/motion.py /tmp/lab.png --lab` | 1.446 simulationstrin, nul ugyldige led. Visuel gennemgang af otte tidspunkter fra tre vinkler. |

## Åbne fejl, risici og licenser

- Der er stadig fodglidning. IK følger træningsbakkens højde, men mangler separat hæl- og tåkontakt på kanter og vægge.
- Våbenvisningen på Q/R2 skjules, når den importerede model er aktiv. Modellens håndfæste og kollisionsbane skal verificeres inden 3D-kamp.
- Testene bruger emulering og udvalgte renderede billeder. Verificér fysisk iPad/Safari, mobil, controller, vibration, inputforsinkelse og faktisk billedhastighed. Et længere raid frem til værtsregistrering og kompatibilitet med ældre gemte profiler mangler automatiseret dækning.
- GLB-filens indlejrede ophavsoplysning angiver Innerscene Corp, [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). CMU-data, Bruce Hahnes konvertering og begrænsningen på videresalg er dokumenteret i README. [Three.js r170](https://github.com/mrdoob/three.js/blob/r170/LICENSE) bruger MIT-licensen. Ingen nye eksterne assets i denne revision.
- Eksisterende prototypebetegnelser fra kendte universer skal gennemgås og erstattes med egne navne og udtryk før selvstændig lancering. Registrér kilde, ophav, tilladelse og eventuelle krediteringskrav før nye assets indføres.

## 0.04t.27 · bevægelse og animation

Udgangspunkt cb887c6. Første spilbare del af milepæl 4. Se README for styring og rute. Eksisterende profiler og 2D-systemer anvendes uændret.

- `mobility.mjs` integrerer hastighed, afsæt og tyngde i trin på højst 1/120 sekund. Styresignaler ændrer målhastighed undervejs. Retningsbestemt assistance til grenhop justerer kun afsættet. Ved rul kan retningen ændres, men et hop kan kun afbryde nær starten eller slutningen.
- `character-motion.js` blander jogging fra CMU 02_03 med de tidligere optagelser. Bevægelsesretning, skridtlængde, vejrtrækning, hældning, vægt og træthed korrigerer posituren. Rul, undvigelse, vertikal mobilitet og shinobi-holdning er proceduremæssige. Kropsvægt estimeres ud fra profilens mål. Last vælges manuelt. Chakra og udholdenhed er lokale i 3D og påvirker ikke gemte værdier.
- `forest-motion.mjs` bygger banen, kontrollerer kameraretningen mod simple kollisionsformer og måler animationen. Kameraet følger spillerens bevægelse uafhængigt af rul og skridt. Træer kan stadig dække figuren tæt på en kant. Labscener starter i kendte positioner, og der måles ikke fodbevægelse hen over et sceneskift.
- Banen bruger egen proceduregeometri. Det nye BVH-udsnit har samme kilde og vilkår som de øvrige CMU-klip. Ingen øvrige nye eksterne assets.

### Testjournal

| Test | Resultat i denne iteration |
| --- | --- |
| mobility.mjs og roll.mjs | 30, 60 og 120 simulerede fps. Kontrol af afsæt, højdefald, underlag, træthedsrelateret bevægelse med last, rul, hovedhøjde, dash, to hop, vand, væg, stamme, bom, gren og luftstyring. Desuden en isoleret kamerakollision. |
| contact.mjs, stride.mjs og balance.mjs | Gennemsnitlig forskydning i mm pr. billede ved 60 fps i udvalgte støttevinduer. Gang 0,82, jogging 2,44, sprint 4,40, baglæns 2,50, sidelæns 1,66 og 1,58. Et sideskridt med op til 219 mm blev korrigeret med kortere skridt og højere kadence. |
| motion.py og --lab | 2.100 simulationstrin i normal styring og 1.446 i den tidligere laboratorierunde. Nul ugyldige led i runden. |
| motion.py --course | 18 grafiske kontrolpunkter. Første grenhop nåede ikke landingsfladen. Efter justering landede figuren i 2,60 m højde. I den blandede rute blev der registreret 530 kontaktprøver, 6,94 mm pr. billede, maksimal knæbøjning 128,8 grader og 47 tilstandsskift. |
| platforms.py | Chromium på 844 × 390, 820 × 1180 og 1280 × 720. Touchtræk på de to første, emuleret controller, stop ved væg, fri sprint på separat bane, skulderskift, dash, synsfelt, hop og tastatur. Desuden profil, arena, duel og raid-opstart. |
| systems.mjs | Kontrol af stickretning, tegn, våbentider, impulser og 1.024 afsluttede AI-dueller. |

Målingerne er diagnostik. Kontaktvinduerne er fasebaserede, og den blandede rute indeholder vendinger og skiftende underlag. Maksimal ændring i vandret fart på ca. 367 m/s² medregner hårde sammenstød og dash. Næste trin er at adskille kollisioner fra almindelig acceleration, måle kontakt fra modellen og sikre blødere skift ved vægge. Der er endnu ingen hånd-IK mod bark eller bom, fuld væskefysik eller automatisk vejning af våben. Træningsgrene er forenklede platforme. Kontrol på fysiske enheder og komfort ved længere spil mangler.

## 0.04t.28 · Taijutsu og Combat Test Lab

Målet er at gøre afstand, aflæsning af bevægelser og timing afgørende i en duel. Kampen ligger i en separat 3D-træningsgård fra forsiden og skovmenuen. Skovens styring, hastigheder og 2D-arenaens regler er bevaret.

- `combat.mjs` beskriver 13 angreb i trin ved 60 Hz. Tabellen angiver opstart, aktiv tid, retur, skade, rækkevidde, samlet vinkel i grader, fremdrift, pres, omkostning, kædevindue, afbrydelse og næste angreb. Parering viderefører 2D-arenaens 0,18 s og 0,65 s mellem forsøg. Ved kontakt på trin 10 er pareringen stadig åben, på trin 11 er den lukket. Kontra kræver et nyt input og fysisk kontakt. Lav udholdenhed, sprint og dårlig orientering øger presset.
- `combat-rig.mjs` bruger mobilitetsmotoren, eksisterende CMU-bevægelser og Innerscenes CC0-model beskrevet ovenfor. Kampstillinger er egen procedureanimation med toleddet IK. Gårdens geometri er egen. Ingen nye eksterne assets. Efter animationen måles knoglerne i verdenskoordinater. Inden for afstand og vinkel testes mindste afstand mellem bevægelige kugler over ét trin. Ét angreb kan kun ramme hver rival én gang.
- `dojo.mjs` forbinder UI, controller, touch, modstanderprofiler og simulering. Rød aktiv hitbox, turkis krop og blå blok kan vises med Hitboxes. Inputhistorik angiver simulationstrin.
- Testjournal. Node verificerede kontakt med riggen for alle 13 manuelt startede angreb, afvisning uden for rækkevidde, blokretning, forsinket blok, kontra, guard break, undvigelsens ventetid, afbrydelse, sprintstart, luftkontrol samt slag-, sparke-, blandede og luftkæder. Tre sekunder med to rivaler gav samme syv træffere ved 30, 60 og 120 simulerede billeder/s. Det måler determinisme, ikke grafisk ydelse. De eksisterende tests systems, mobility, contact, balance, stride og roll gennemførte uden fejl.
- Playwright i Chromium med softwaregrafik. Visuel gennemgang af stilling, jab, drejespark, kugler og to rivaler. J → K gav 32 skade. Touch gav 12 skade med ét jab ved 844×390, 390×844 og 820×1180. Controlleren var simuleret. Fysisk gamepad og iPad er ikke afprøvet.
- Begrænsninger og næste trin. Kugler tilnærmer kropsformen, og rækkevidde og vinkel kontrolleres ved trinnets slutning. Hurtige skift i kombinationer kan stadig give skarpe positurskift. Test nærkontakt, afslutninger og kamera med menneskelige spillere før overførsel til ujævnt terræn. Våben og jutsuer er fortsat uden for denne arena.

## 0.04t.29 · Impuls og kropsreaktion

- `impact.mjs` kombinerer målt fart på det aktive lem, relativ løbehastighed, kontaktens højde og side, orientering, fodfæste, styrke og masse. Simuleret våbenmasse og chakra er forsøgsparametre i Hjælp. Våbenmodeller og chakraøkonomi er endnu ikke koblet til denne arena. Den viste m/s-værdi er ændringen i hastighed fra træfferen før dæmpning. Samlet vandret tilbageslag er begrænset til 5 m/s.
- `combat-rig.mjs` blander animation med tyngdekraft på otte ledkædesegmenter ved fald. Kropsstammen er animationsstyret. Hudens yderpunkter korrigeres mod gulvet og den polstrede bagvæg under fald. Væggen reagerer på den indadgående impuls. Landingsreaktion afhænger af faldhastighed, vægt og luftkontrol.
- `dojo.mjs` bruger en kort pause på op til to trin, kontaktpartikler og dæmpet kamerarotation. Systemets indstilling for reduceret bevægelse slår rystelser fra. Bæltebånd og taske følger ændringer i bevægelse med forskellige fjedre. Alle nye visuelle elementer er egen geometri.
- Tre lufttræffere inklusive opadslaget giver højst 100 %, 82 % og 55 % skade. Tredje træffer presser nedad og lukker for flere træffere til landing. Luftparering kræver nyt input, 14 udholdenhed og kontakt inden for seks trin. Luftkontrol efter træf koster 18.
- Testjournal. 729 kombinationer af masse, fart, styrke, retning og forsvar. Yderligere kontrol af udstyr, greb, chakra, parering, luftgrænse og 1.000 gentagne impulser. Drejespark mod en rival på 75 kg gav 0,89 m/s fra stilstand, 1,34 m/s ved sprint mod angrebet og 0,70 m/s ved sprint væk. Syntetisk test med samme kontaktpunkt og lemhastighed. Under fald steg laveste målte led fra −8,2 cm til +0,7 cm efter gulvkorrektion. Hvert syvende hudpunkt blev efterprøvet i 52 trin ved væggen.
- Begrænsninger. Fald bruger delvis ragdoll og et plant gulv. Den runde banegrænse giver ingen vægreaktion. Overlap mellem to figurers lemmer og alle mulige vinkler er ikke udtømmende testet. Måling af hudpunkter under fald bør profileres på fysisk mobilhardware. Balancen skal stadig vurderes i menneskelige dueller.
- Playwright i Chromium viste opadslag, jordtræf, vægtræf med indsat startimpuls og fald ved væggen. Kontrollerede også touch i tre størrelser og simuleret gamepad. Node-testene combat, mobility, roll, balance, systems, contact og stride gennemførte uden fejl. Kampen med to rivaler var ens ved 30, 60 og 120 simulerede billeder/s.

## Bevægelsesrevision · kandidat 0.04t.30

- Retter blanding af gang, jogging og sprint i `character-motion.js`. Sprint har prioritet ved samtidige signaler. Begge vægte dæmpes med eksisterende tidsafhængige faktor; gang bruger restvægten. Det undgår ekstrapolation af ledvinkler ved overlappende signaler.
- Ingen ændringer i styring, hastighed, fysik, parkour, kampregler eller assets.
- Kontrol: matematisk gennemgang af vægtene; browser- og regressionstest er endnu ikke kørt. Kør `node tests/stride.mjs`, `node tests/contact.mjs`, `node tests/balance.mjs`, `node tests/roll.mjs`, `node tests/combat.mjs` og `python tests/motion.py /tmp/motion.png --course`. Kontrollér især skift mellem jog og sprint samt samtidig input ved 30, 60 og 120 fps. Visuel forbedring er ikke verificeret. Kandidaten må ikke flettes før regressionstest.

### Kameraindstillinger · preview
Skulderafstand flyttet til Kamera og grafik, gemmes lokalt. V/R1 fjernet som skulderskift; R1 reserveret til håndtegn, endnu ikke implementeret i 3D. Kun preview ændret. Browser- og controllerprøver afventer.

### R1 håndtegn · preview revision 5
Genbruger gestures.js Recognizer med rå højre stick-akser. R1 holder kameraets stickstyring tilbage, neutral position kræves ved start, højst 16 tegn per sekvens, slip viser resultat. Venstre stick og øvrige knapper uændret. Afbrydes ved blur, skjult side eller controllerskift. Ingen Jutsu, chakraomkostning eller håndanimation endnu. Test manuelt alle otte retninger, gentagne tegn via neutral, kamera efter slip, bevægelse under R1 og frakobling. Browser og fysisk controller ikke testet.

### 0.04t.31 r1 · håndtegn
Otte foreløbige procedurebaserede arm-, håndleds- og fingerstillinger koblet til seneste flick. Overlay dæmpes ved slip og under rul/klatring. Ben og fysik uændret. Kræver anatomisk rig; ingen præcis håndkontakt/IK eller Jutsu endnu. Visuel test, hurtige kombinationer og regressionstest afventer. Preview-mappen beholdes for eksisterende testlinks.

### 0.04t.32 r1 · første Jutsu-test
Præcis sekvens 0,4 (op,ned) ved slip af R1 affyrer en visuel ildkugle i karakterens lokale +Z-retning. Bruger midlertidigt eksisterende mobility.energy (15), 650 ms cooldown, 12 m/s og 1,8 s levetid. Ingen skade, terrænkollision eller særskilt chakrapulje endnu. Retning, browser, controller og regressionstest afventer.
