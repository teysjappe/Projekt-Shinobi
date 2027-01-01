# Projekt Shinobi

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
