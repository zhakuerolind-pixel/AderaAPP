# Haustechnik-Bad in 7 Bauphasen (Blender/Cycles)
`bad.py` baut ein Bad im Neubau (2.4 × 3.0 m) und rendert eine Phase für die Scroll-Sequenz «Ablauf» – immer mit derselben Kamera.
Phasen: 1 Rohbau, 2 Abwasser, 3 Wasser, 4 Heizung, 5 Lüftung, 6 Ausbau, 7 Fertigmontage. Texturen/HDRI (Poly Haven, CC0) lädt das Skript selbst in den Cache.
Eine Phase rendern (Endung .webp = WebP Qualität 80, sonst PNG; `--preview` = halbe Grösse, wenige Samples):
    blender -b -t 3 -P bad.py -- --phase 3 --out 03.png [--preview] [--cache ~/.cache/adera-bad]
Alle 7 Bilder für die Website:
    for p in 1:rohbau 2:abwasser 3:wasser 4:heizung 5:lueftung 6:ausbau 7:fertigmontage; do n=${p%%:*}; blender -b -t 3 -P bad.py -- --phase $n --out ../../website-neu/assets/adera-haustechnik/0$n-${p#*:}.webp; done

## Fotorealistische Fassung (so sind die Bilder auf der Website entstanden)
Die Blender-Bilder sind die Vorlage. Ein KI-Bildmodell (fal.ai, `werkzeuge/ki-medien.js`) macht daraus ein Foto. Danach legt `werkzeuge/foto-ausrichten.py` das Foto genau auf die Vorlage, damit beim Scrollen nichts springt.
Die Prompts pro Phase liegen in `foto/`. Sie verlangen: gleiche Kamera, nichts hinzufügen oder verschieben, keine Schrift, keine Logos, keine Personen.
Ablauf für eine Phase (Beispiel 3, Wasser), vom Hauptordner aus:
    blender -b -t 3 -P werkzeuge/haustechnik-bad/bad.py -- --phase 3 --out vorlage-03.webp
    node werkzeuge/ki-medien.js bild --bild vorlage-03.webp --prompt-datei werkzeuge/haustechnik-bad/foto/prompt-03-wasser.txt --format 3:2 --aufloesung 2K --aus foto-03.png
    python3 werkzeuge/foto-ausrichten.py --vorlage vorlage-03.webp --foto foto-03.png --aus website-neu/assets/adera-haustechnik/03-wasser.webp --kontrolle kontrolle-03.jpg
- `kontrolle-03.jpg` ansehen: halb Vorlage, halb Foto. Doppelte Kanten heissen schlecht ausgerichtet. Dann ein neues KI-Bild rechnen.
- Alle 7 Bilder mit dem gleichen `--zoom` ausgeben (Standard 1.02).
- Jedes KI-Bild genau anschauen (Rohre, Armaturen, Schrift). Was ein Sanitär sofort als falsch sieht, nicht verwenden.
- Ein Bild kostet bei fal.ai wenige Rappen. Der Schlüssel steht nie im Code, siehe Kopf von `ki-medien.js`.
- Die Bilder bleiben auf der Website als «Visualisierung» beschriftet.
- Vorlagen, KI-Fotos und Kontrollbilder nicht ins Repository legen (zu gross). Nur das fertige WebP.
