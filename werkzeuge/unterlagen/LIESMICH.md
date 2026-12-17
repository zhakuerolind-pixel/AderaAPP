# Unterlagen neu bauen (Firmenprofile, Referenzblätter, Bautafeln)

Texte und Zahlen kommen aus `website-neu/content/content.js`. Ändern sich dort Zahlen oder Texte, die Unterlagen neu bauen, damit Website und PDF gleich bleiben.

1. HTML-Quellen bauen:
   `python3 -I werkzeuge/unterlagen/bauen.py website-neu <arbeitsordner>`
2. Als PDF drucken (Chromium, Schrift eingebettet):
   `node werkzeuge/unterlagen/drucken.js <arbeitsordner>/html <arbeitsordner>/aus <dateien.html>`
3. Prüfen (Schrift, Ränder, QR-Code, Metadaten):
   `python3 -I werkzeuge/unterlagen/pruefen.py <arbeitsordner>/aus <arbeitsordner>/html <ziel>`

- Dafür braucht es Arial in `<arbeitsordner>/schrift/` (nicht im Repository), Pillow, segno, PyMuPDF, zxing-cpp und Playwright.
- Gestaltung: hell, Arial 10 pt für Text, Titel grösser. Keine Personen, keine fremden Marken.
- Bei Immobilien steht der Satz zur Familie direkt unter den Zahlen.
- Die Festtagskarte baut `festtage/bauen.py` (siehe unten).
- Die Firmenprofile gehören nach `website-neu/assets/downloads/` (Feld `firma.profilPdf`), alles andere nach `unterlagen/pdf/`.

## Festtagskarte (Adera Partner GmbH)

`python3 -I werkzeuge/unterlagen/festtage/bauen.py unterlagen/festtage-2026`

- Die Karte ist gezeichnet, nicht von der KI: ein Weihnachtsbaum aus einem Heizkreis der Fussbodenheizung (Vorlauf als Mäander, Rücklauf als Stamm, Verteiler als Fuss), Plankopf mit den Betriebsferien. Code in `festtage/karte.html`, Daten im Kopf, im Text und im Plankopf.
- Der Text der Mail und die Abwesenheitsnotiz stehen oben in `bauen.py`. Für ein neues Jahr dort und in `karte.html` die Daten ändern und den Zielordner umbenennen.
- Braucht Node mit Playwright, ffmpeg und Pillow. Das GIF in der Mail hat doppelte Auflösung (scharf am Handy), das GIF zum Einfügen 600 px.
- Story 9:16 (1080 × 1920, 12 s, ohne Ton) für Instagram und WhatsApp: `festtage/story.html`, gleiche Zeichnung, grösser. Der Film zeigt die Inbetriebnahme: Das warme Wasser steigt vom Verteiler, die Lichter gehen an, dann der Stern und der Rücklauf. Oben und unten rund 14 % frei für die Leisten der Apps. Nur die Story neu bauen: `--nur-story` anhängen (sonst bekommt die `.eml` neue Trennzeilen).
