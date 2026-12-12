#!/usr/bin/env python3
"""KI-Foto genau auf eine Vorlage ausrichten (gleiche Kamera), damit beim Überblenden nichts springt.

Wofür: Die Bauabläufe auf der Website (Haustechnik-Bad, Immobilien) zeigen mehrere Bilder vom
gleichen Standort. Ein KI-Bildmodell verschiebt oder skaliert das Bild beim Bearbeiten oft um
ein paar Pixel. Dieses Skript findet gleiche Punkte in Foto und Vorlage (SIFT), rechnet die
Verschiebung aus (Homographie mit RANSAC) und legt das Foto deckungsgleich auf die Vorlage.

Ablauf Haustechnik-Bad (siehe werkzeuge/haustechnik-bad/README.md):
  1. Phase mit Blender rechnen          -> vorlage-03.webp
  2. Mit ki-medien.js fotografisch machen -> foto-03.png
  3. Ausrichten und für die Website speichern:
     python3 werkzeuge/foto-ausrichten.py --vorlage vorlage-03.webp --foto foto-03.png \\
         --aus website-neu/assets/adera-haustechnik/03-wasser.webp --kontrolle kontrolle-03.jpg

Alle Bilder eines Ablaufs mit dem gleichen --zoom ausgeben (Standard 1.02), sonst springt der Ausschnitt.
Ändert sich im Bild ein grosser Teil (z.B. das Haus beim Immobilien-Ablauf), mit --maske nur die
gleichbleibenden Teile vergleichen (weiss = vergleichen, schwarz = ignorieren).

Braucht: Python 3, pip install opencv-python-headless numpy
"""
import argparse
import os
import sys

try:
    import cv2
    import numpy as np
except ImportError:
    sys.exit('Fehlt: pip install opencv-python-headless numpy')


def lade(pfad, flag=cv2.IMREAD_COLOR):
    bild = cv2.imread(pfad, flag)
    if bild is None:
        sys.exit('Bild fehlt oder ist kaputt: ' + pfad)
    return bild


def homographie(vorlage, foto, maske=None):
    """Homographie vom Foto auf die Vorlage. Gibt (Matrix, Info) oder (None, Grund) zurück."""
    g_foto = cv2.cvtColor(foto, cv2.COLOR_BGR2GRAY)
    g_vorl = cv2.cvtColor(vorlage, cv2.COLOR_BGR2GRAY)
    sift = cv2.SIFT_create(nfeatures=8000)
    k1, d1 = sift.detectAndCompute(g_foto, None)
    k2, d2 = sift.detectAndCompute(g_vorl, maske)
    if d1 is None or d2 is None:
        return None, 'keine Merkmale gefunden'
    paare = cv2.BFMatcher(cv2.NORM_L2).knnMatch(d1, d2, k=2)
    gut = [a for a, b in (p for p in paare if len(p) == 2) if a.distance < 0.75 * b.distance]
    if len(gut) < 40:
        return None, 'zu wenig gleiche Punkte (%d)' % len(gut)
    p1 = np.float32([k1[a.queryIdx].pt for a in gut])
    p2 = np.float32([k2[a.trainIdx].pt for a in gut])
    m, ok = cv2.findHomography(p1, p2, cv2.RANSAC, 3.0, maxIters=5000, confidence=0.999)
    if m is None:
        return None, 'keine Homographie gefunden'
    ok = ok.ravel() == 1
    massstab = float(np.sqrt(abs(np.linalg.det(m[:2, :2]))))
    perspektive = float(abs(m[2, 0]) + abs(m[2, 1]))
    rest = float(np.median(np.linalg.norm(
        cv2.perspectiveTransform(p1[ok].reshape(-1, 1, 2), m).reshape(-1, 2) - p2[ok], axis=1)))
    info = 'Punkte %d, passend %d, Massstab %.3f, Restfehler %.2f px' % (len(gut), int(ok.sum()), massstab, rest)
    # Unplausibel: zu wenig Treffer, starke Verzerrung oder ganz anderer Massstab
    if ok.sum() < 30 or perspektive > 2e-4 or not 0.5 < massstab < 1.5:
        return None, 'unplausibel: ' + info
    return m, info


def main():
    ap = argparse.ArgumentParser(description='KI-Foto deckungsgleich auf eine Vorlage legen.')
    ap.add_argument('--vorlage', required=True, help='Bild mit der richtigen Kamera (z.B. Blender-Rendering)')
    ap.add_argument('--foto', required=True, help='KI-Foto, das ausgerichtet werden soll')
    ap.add_argument('--aus', required=True, help='Ziel (.webp für die Website, sonst .png/.jpg)')
    ap.add_argument('--zoom', type=float, default=1.02, help='leicht hineinzoomen, damit keine leeren Ränder bleiben (Standard 1.02)')
    ap.add_argument('--maske', help='nur diese Bereiche der Vorlage vergleichen (weiss = ja, schwarz = nein)')
    ap.add_argument('--kontrolle', help='JPG halb Vorlage, halb Foto. Doppelte Kanten = schlecht ausgerichtet')
    ap.add_argument('--qualitaet', type=int, default=80, help='WebP-Qualität (Standard 80)')
    a = ap.parse_args()

    vorlage, foto = lade(a.vorlage), lade(a.foto)
    h, w = vorlage.shape[:2]
    maske = None
    if a.maske:
        maske = cv2.resize(lade(a.maske, cv2.IMREAD_GRAYSCALE), (w, h), interpolation=cv2.INTER_NEAREST)
        maske = np.where(maske > 127, 255, 0).astype(np.uint8)

    m, info = homographie(vorlage, foto, maske)
    if m is None:
        sys.exit('Nicht ausgerichtet: ' + info + '. Anderes KI-Bild nehmen oder die Maske anpassen.')

    # Gemeinsamer Zoom um die Bildmitte
    z = np.array([[a.zoom, 0, w / 2 * (1 - a.zoom)], [0, a.zoom, h / 2 * (1 - a.zoom)], [0, 0, 1]], dtype=np.float64)
    gesamt = z @ m
    aus = cv2.warpPerspective(foto, gesamt, (w, h), flags=cv2.INTER_LANCZOS4,
                              borderMode=cv2.BORDER_CONSTANT, borderValue=(0, 0, 0))

    # Bleiben Ränder ohne Bild? Dann reicht der Zoom nicht.
    deckung = cv2.warpPerspective(np.full(foto.shape[:2], 255, np.uint8), gesamt, (w, h),
                                  flags=cv2.INTER_NEAREST, borderMode=cv2.BORDER_CONSTANT, borderValue=0)
    leer = int((deckung == 0).sum())

    os.makedirs(os.path.dirname(os.path.abspath(a.aus)), exist_ok=True)
    if a.aus.lower().endswith('.webp'):
        cv2.imwrite(a.aus, aus, [cv2.IMWRITE_WEBP_QUALITY, a.qualitaet])
    elif a.aus.lower().endswith(('.jpg', '.jpeg')):
        cv2.imwrite(a.aus, aus, [cv2.IMWRITE_JPEG_QUALITY, 90])
    else:
        cv2.imwrite(a.aus, aus)

    if a.kontrolle:
        mix = cv2.addWeighted(cv2.warpPerspective(vorlage, z, (w, h), flags=cv2.INTER_LINEAR), 0.5, aus, 0.5, 0)
        cv2.imwrite(a.kontrolle, mix, [cv2.IMWRITE_JPEG_QUALITY, 85])

    print('%s: %s, %dx%d, %d KB' % (a.aus, info, w, h, os.path.getsize(a.aus) // 1024))
    if leer:
        sys.exit('Achtung: %d Pixel am Rand ohne Bild. --zoom etwas erhöhen (z.B. 1.03) und alle Bilder gleich ausgeben.' % leer)


if __name__ == '__main__':
    main()
