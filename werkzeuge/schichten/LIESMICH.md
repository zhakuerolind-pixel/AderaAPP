# Bodenaufbau echt (Start Haustechnik)

Die Seiten der fünf Schichten im «Bodenaufbau in 3D» zeigen echte Schnitte statt gezeichneter. So sind sie entstanden (26.12.2026):

1. Vorlage aus dem eigenen 3D-Aufbau: Seite lokal starten (`python3 -m http.server 8350` im Ordner `website-neu`), dann
   `NODE_PATH=$(npm root -g) node werkzeuge/schichten/guide.js <ordner>`. Die Schichten stehen weit auseinander, ohne Text,
   auf weissem Grund. Schreibt `guide.png` und `quads.json` (Ecken jeder Fläche).
2. `python3 -I werkzeuge/schichten/vorlage.py <ordner>`: setzt die Vorlage auf 9:16 und trägt den Rand in `quads.json` ein.
3. Higgsfield, Modell Nano Banana (nano_banana_3), 4K, 9:16, 2 Credits pro Bild. Bilder: die Vorlage und die eigenen Fotos
   von Bodenheizung, Platten und Rohdecke (`assets/schichten/*-1000.jpg`). Prompt auf Englisch: die Geometrie der Vorlage
   genau behalten, jede Schicht als echter Schnitt im Material (Feinsteinzeug mit Kleberbett, Zement-Unterlagsboden,
   Systemplatte mit Heizrohren, EPS mit Trittschalldämmung und PE-Folie, Stahlbeton mit Kies, Armierung und blauen
   Lüftungsrohren), Tageslicht, keine Marken, kein Text. Vier Bilder und eine Maske im selben Auftrag sind gescheitert.
4. `python3 -I werkzeuge/schichten/entzerren.py <bild> <ordner>/quads.json <flaechen> 3`: jede Fläche wird ein Rechteck,
   `_umrisse.jpg` zeigt in Rot, ob die Ecken passen.
5. `python3 -I werkzeuge/schichten/fertig.py <flaechen> website-neu/assets/schichten`: schneidet die Kanten weg, flickt
   Fehler im Bild und schreibt `schnitt-<art>-vorn/links.jpg` sowie die neuen Oberflächen `unterlagsboden-echt-*.jpg` und
   `daemmung-echt-*.jpg`. Die Werte gelten für das Bild vom 26.12.2026; bei einem neuen Bild jede Fläche bei 100 % prüfen.
   Dazu kommt für das Handy je `schnitt-<art>-vorn/links-400.webp` (400 px breit). Die von Runde 35 sind aus den fertigen
   JPEG verkleinert (Lanczos, WebP Qualität 80, ohne Metadaten), weil die entzerrten Flächen nicht im Repository liegen.

Oben bleiben die eigenen Fotos von Belag, Bodenheizung und Rohdecke. Die Seiten passen zu den Dicken in `SCHNITT`
(`site.js`). Werden die Dicken geändert, die Schnitte neu rechnen. Hinweis auf der Seite: «Visualisierung auf Basis
eigener Fotos. Beispiel, nicht massstäblich.»
