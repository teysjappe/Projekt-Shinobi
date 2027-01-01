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

- Der er stadig fodglidning. IK antager fladt underlag. Mål hæl og tå mod faktisk terræn inden vertikal bevægelse.
- Våbenvisningen på Q/R2 skjules, når den importerede model er aktiv. Modellens håndfæste og kollisionsbane skal verificeres inden 3D-kamp.
- Testene bruger emulering og udvalgte renderede billeder. Verificér fysisk iPad/Safari, mobil, controller, vibration, inputforsinkelse og faktisk billedhastighed. Et længere raid frem til værtsregistrering og kompatibilitet med ældre gemte profiler mangler automatiseret dækning.
- GLB-filens indlejrede ophavsoplysning angiver Innerscene Corp, [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). CMU-data, Bruce Hahnes konvertering og begrænsningen på videresalg er dokumenteret i README. [Three.js r170](https://github.com/mrdoob/three.js/blob/r170/LICENSE) bruger MIT-licensen. Ingen nye eksterne assets i denne revision.
- Eksisterende prototypebetegnelser fra kendte universer skal gennemgås og erstattes med egne navne og udtryk før selvstændig lancering. Registrér kilde, ophav, tilladelse og eventuelle krediteringskrav før nye assets indføres.
