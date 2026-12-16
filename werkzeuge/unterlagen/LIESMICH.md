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
- Die Firmenprofile gehören nach `website-neu/assets/downloads/` (Feld `firma.profilPdf`), alles andere nach `unterlagen/pdf/`.
