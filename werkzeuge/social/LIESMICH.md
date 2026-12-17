# Instagram und WhatsApp

Beiträge für die Adera Partner GmbH und die Adera Immobilien AG: Filme für Story, Reel und WhatsApp-Status (1080 × 1920, 9:16), Karussells und Bilder für den Feed (1080 × 1350, 4:5). Alles ist im Browser gezeichnet, aus eigenen Fotos und den Farben der eigenen Pläne. Ohne KI-Bilder.

## Bauen

```bash
python3 -I werkzeuge/social/bauen.py <ziel> --zip --galerie <ziel>/galerie
```

- `<ziel>/Adera-Partner-Social-Media/` und `<ziel>/Adera-Immobilien-Social-Media/`: Filme (MP4), Titelbilder (PNG), Karussells (Ordner mit 01.png …) und `Texte.txt` (wo brauchen, Text zum Beitrag, Hashtags).
- `--zip`: pro Firma ein ZIP daneben.
- `--galerie`: Seite zum Anschauen (Claude-Artefakt «Instagram und WhatsApp – Adera»), ohne ZIP und ohne `Texte.txt`.
- Nur einzelne Beiträge neu: `--nur partner/Zahlen,immobilien/Verkaufen`. Die anderen bleiben, wie sie sind.
- Filme, Bilder und ZIPs nicht ins Repository (öffentlich und gross).

## Dateien

- `liste.json`: alle Beiträge pro Firma in der Reihenfolge der Nummern, mit Titel, «wo», Text zum Beitrag, Hashtags und Hinweis. Texte hier ändern.
- `basis.js`, `basis.css`: Grundlage (Formate, sichere Ränder, Farben, Abspann mit Logo, Planrahmen, Hinweis).
- `zahlen.js`, `zahlen.css`: Zahlen mit Masslinie.
- `partner/…html`, `immobilien/…html`: die Beiträge. Anschauen im Browser: `seite.html?s=4.5` (Stand nach 4.5 s), `?abspielen`, `?folie=2`, `?zonen` (sichere Ränder).
- `aufnehmen.js`: nimmt eine Seite Bild für Bild auf (Playwright).
- `holen.js`: holt Zeichnungen aus der Website (`node werkzeuge/social/holen.js plan H-01`, `… wand`) nach `partner/daten/`, damit sie gleich bleiben wie auf der Website. Ändert sich ein Planblatt oder die Wand-Zeichnung in `site.js`, neu holen.
- `galerie.html`: Vorlage der Galerie.

## Regeln

- Firmen nie mischen: Partner nur mit info@aderapartner.ch, Immobilien nur mit info@aderaimmobilien.ch.
- Zahlen der Immobilien immer mit dem Satz zur Familie.
- «Haus in 3D» braucht WebGL (Chromium mit SwiftShader, siehe `aufnehmen.js`), die Aufnahme dauert 3 bis 4 Minuten.
- Gezeichnete Beispiele tragen «Beispiel», alles mit KI-Anteil «Visualisierung».
- Keine Gesichter, keine Kennzeichen, keine fremden Logos und Marken.
- Wichtiges innerhalb der sicheren Ränder (`?zonen`): oben 250 px, unten 340 px (Story) oder 420 px (Reel).
- Keine Musik im Film. Musik nur in der App dazunehmen (Firmenkonten: nur freigegebene Musik).
