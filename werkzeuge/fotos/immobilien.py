#!/usr/bin/env python3
"""Eigene Fotos für die Immobilien-Seite (Referenzen Würenlingen und Klingnau), klassisch bearbeitet, ohne KI.

- Himmel ruhiger: weniger Blau, der Ton leicht Richtung Cyan (sonst wird entsättigtes Blau lila), etwas heller.
  So wirkt er wie ein normaler Tageshimmel statt wie ein HDR-Bild vom Handy. Gilt auch für Spiegelungen in den Fenstern.
- Belichtung im Wohnraum: Schatten tiefer, Mitten fast gleich, Lichter mit Schulter. Weiss bleibt weiss, der Raum
  bekommt Tiefe (Abdeckung, Fensterrahmen), die Sonnenflecken am Boden brennen weniger aus.
- Senkrechte vorher mit gerade() aus rohbau.py gemessen: bei allen Referenzfotos unter 1 Grad, darum nicht gerichtet.

Aufruf: python3 -I immobilien.py <quelle> <website-neu> [name ...]
<quelle> enthält die bisherigen <name>-1200.jpg (Stand vor Runde 35, zum Beispiel mit «git show» geholt).
Ausgabe: assets/img/<name>-600/-900/-1200.jpg und .avif, ohne EXIF und GPS. Nicht auf die eigene Ausgabe anwenden,
sonst wird alles doppelt gerechnet.
"""
import sys, os
import numpy as np, cv2
from PIL import Image

# Name: (Art, Werte)
FOTOS = {
    'klingnau-gartenseite': ('himmel', {'blau': 0.32, 'drehen': 18.0}),
    'klingnau-dachterrasse': ('himmel', {'blau': 0.32, 'drehen': 18.0}),
    'wuerenlingen-wohnen': ('belichtung', {'kurve': [(0, 0), (0.30, 0.20), (0.55, 0.49), (0.75, 0.72), (0.88, 0.87), (0.95, 0.935), (1, 0.965)]}),
}
BREITEN = (1200, 900, 600)


def band(h, mitte, breite):
    d = np.abs((h - mitte + 180) % 360 - 180)
    return np.clip(1 - d / breite, 0, 1)


def lab_aus(img):
    return cv2.cvtColor(img.astype(np.float32) / 255.0, cv2.COLOR_BGR2LAB)


def lab_zu(L, a, b):
    lab = np.dstack([np.clip(L, 0, 100), a, b]).astype(np.float32)
    return np.clip(cv2.cvtColor(lab, cv2.COLOR_LAB2BGR) * 255 + 0.5, 0, 255).astype(np.uint8)


def himmel(img, blau=0.32, drehen=18.0, satt=0.05, heller=3.0):
    """nur das blaue Band (LAB-Ton um 280 Grad, nicht graue Flächen): Sättigung zurück, Ton zu Cyan, etwas heller"""
    lab = lab_aus(img)
    L, a, b = lab[..., 0], lab[..., 1], lab[..., 2]
    C = np.sqrt(a * a + b * b) + 1e-6
    h = np.degrees(np.arctan2(b, a)) % 360
    w = band(h, 280, 45) * np.clip((C - 12) / 20, 0, 1)
    C2 = C * (1 - blau * w - satt)
    h2 = np.radians(h - drehen * w)
    L2 = L + heller * w * np.clip((L - 35) / 30, 0, 1)
    return lab_zu(L2, C2 * np.cos(h2), C2 * np.sin(h2))


def belichtung(img, kurve, clahe=0.2, satt=1.05):
    """Gradationskurve auf der Helligkeit (LAB), dazu wenig lokaler Kontrast; Farben kaum stärker"""
    lab = lab_aus(img)
    L, a, b = lab[..., 0] / 100.0, lab[..., 1], lab[..., 2]
    Ln = np.interp(L, [p[0] for p in kurve], [p[1] for p in kurve])
    if clahe:
        u = (np.clip(Ln, 0, 1) * 255 + 0.5).astype(np.uint8)
        c = cv2.createCLAHE(clipLimit=1.6, tileGridSize=(6, 6)).apply(u).astype(np.float32) / 255
        Ln = Ln * (1 - clahe) + c * clahe
    return lab_zu(Ln * 100, a * satt, b * satt)


def schaerfen(img, menge, sigma=0.7):
    f = img.astype(np.float32)
    return np.clip(f + menge * (f - cv2.GaussianBlur(f, (0, 0), sigma)), 0, 255).astype(np.uint8)


def speichern(img, basis):
    h, w = img.shape[:2]
    for b in BREITEN:
        r = img if b == w else schaerfen(cv2.resize(img, (b, round(h * b / w)), interpolation=cv2.INTER_AREA), 0.15)
        pil = Image.fromarray(cv2.cvtColor(r, cv2.COLOR_BGR2RGB))   # neue Datei ohne Metadaten (kein EXIF, kein GPS)
        pil.save('%s-%d.jpg' % (basis, b), 'JPEG', quality=86, optimize=True, progressive=True)
        pil.save('%s-%d.avif' % (basis, b), 'AVIF', quality=58, speed=4)


def main():
    quelle, site = sys.argv[1], sys.argv[2]
    for name in sys.argv[3:] or list(FOTOS):
        art, werte = FOTOS[name]
        img = cv2.imread(os.path.join(quelle, name + '-1200.jpg'))
        if img is None:
            raise SystemExit('Quelle fehlt: %s-1200.jpg' % name)
        img = himmel(img, **werte) if art == 'himmel' else belichtung(img, **werte)
        speichern(img, os.path.join(site, 'assets', 'img', name))
        print('ok', name, art, img.shape[1], 'x', img.shape[0])


if __name__ == '__main__':
    main()
