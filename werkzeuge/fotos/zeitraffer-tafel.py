#!/usr/bin/env python3
"""Zeitraffer Klingnau: die verwischte Gerüsttafel (unkenntlich gemachte Telefonnummer) klassisch ersetzen, ohne KI.

Runde 42 (27.12.2026). Die Tafel war früher nur unscharf gemacht und stand als weisser Fleck im Bild.
Jetzt kommt an ihre Stelle dasselbe Gerüstfeld ein Stockwerk höher (Gerüst und Fenster liegen genau
übereinander), eingepasst mit Poisson-Überblendung (cv2.seamlessClone). Die genaue Verschiebung wird pro Bild
an der Naht gesucht. Wo die Toilette vor dem Gerüst steht (Filmbilder 47 bis 50), bleibt der untere Rand stehen.

Betroffen: Filmbilder 25 bis 50 (Bildfolge d/ und m/ in assets/filme/klingnau-zeitraffer), die Standbilder der
Zeitlinse Juli bis Oktober 2025 (-1600 und -960) und assets/klingnau-zeitraffer/03-september-2025.webp.
Die bereinigten Dateien sind schon im Repository: das Skript läuft nur auf den alten Dateien sinnvoll.

  python3 -I werkzeuge/fotos/zeitraffer-tafel.py website-neu <ziel>
  danach die Filme aus den Bildfolgen neu bauen (77 Bilder: 1-01..1-20, 2-02..2-20, 3-02..3-20, 4-02..4-20):
  ffmpeg -framerate 12 -i <folge>/%03d.png -an -map_metadata -1 -c:v libx264 -preset slow -crf 26 -pix_fmt yuv420p \
    -profile:v high -g 8 -keyint_min 8 -sc_threshold 0 -bf 0 -movflags +faststart zeitraffer-pc.mp4 (Handy gleich)
"""
import sys, os, numpy as np, cv2
from PIL import Image
# Verwischte Gerüsttafel klassisch ersetzen (ohne KI): dasselbe Gerüstfeld ein Stockwerk höher, Poisson-Einpassung (seamlessClone).
# rect und dy in Bildkoordinaten. dy < 0 = Quelle liegt höher. Die genaue Verschiebung wird pro Bild an der Naht gesucht.
def rundmaske(shape, rect, rund):
    m = np.zeros(shape[:2], np.uint8)
    x0, y0, x1, y1 = rect
    cv2.rectangle(m, (x0 + rund, y0), (x1 - rund, y1), 255, -1)
    cv2.rectangle(m, (x0, y0 + rund), (x1, y1 - rund), 255, -1)
    for cx, cy in ((x0 + rund, y0 + rund), (x1 - rund, y0 + rund), (x0 + rund, y1 - rund), (x1 - rund, y1 - rund)):
        cv2.circle(m, (cx, cy), rund, 255, -1)
    return m
def verschoben(img, dx, dy):
    M = np.float32([[1, 0, -dx], [0, 1, -dy]])
    return cv2.warpAffine(img, M, (img.shape[1], img.shape[0]), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT)
def nahtkosten(img, src, m):
    ring = cv2.dilate(m, np.ones((15, 15), np.uint8)) - cv2.dilate(m, np.ones((5, 5), np.uint8))
    r = ring > 0
    a = img.astype(np.float32)[r]; b = src.astype(np.float32)[r]
    return float(np.mean(np.abs((a - a.mean(0)) - (b - b.mean(0)))))
def fix(img, rect, dy, s=1.0, suche=True):
    rund = max(3, int(round(9 * s)))
    m = rundmaske(img.shape, rect, rund)
    kand = []
    dys = [dy] if not suche else [dy + k * s for k in range(-5, 6)]
    for d in dys:
        for dx in ((0,) if not suche else (-2 * s, 0, 2 * s)):
            src = verschoben(img, dx, d)
            kand.append((nahtkosten(img, src, m), dx, d, src))
    kand.sort(key=lambda t: t[0])
    _, dx, d, src = kand[0]
    x0, y0, x1, y1 = rect
    c = (int((x0 + x1) / 2), int((y0 + y1) / 2))
    mm = cv2.dilate(m, np.ones((3, 3), np.uint8))
    out = cv2.seamlessClone(src, img, mm, c, cv2.NORMAL_CLONE)
    # weicher Übergang an der Kante, damit keine harte Linie bleibt
    a = cv2.GaussianBlur((m > 0).astype(np.float32), (0, 0), 1.2 * s)[..., None]
    out = (out.astype(np.float32) * a + img.astype(np.float32) * (1 - a))
    return np.clip(out, 0, 255).astype(np.uint8), (dx, d)

A = os.path.join(sys.argv[1], 'assets') + '/'
OUT = sys.argv[2]
os.makedirs(OUT, exist_ok=True)


def lese(p): return cv2.cvtColor(np.asarray(Image.open(p).convert('RGB')), cv2.COLOR_RGB2BGR)
def schreibe(p, img, q):
    Image.fromarray(cv2.cvtColor(img, cv2.COLOR_BGR2RGB)).save(p, 'WEBP', quality=q, method=6)
log = []
# Bildfolge: Filmbild f (1..77) -> Dateien (teil-n)
def dateien(f):
    r = []
    for t, start in ((1, 1), (2, 20), (3, 39), (4, 58)):
        n = f - start + 1
        if 1 <= n <= 20: r.append('%d-%02d.webp' % (t, n))
    return r
TOI = range(47, 51)   # Toilette vor dem Gerüst: Rechteck oben lassen
for art, rect, toi_unten, s in (('d', (553, 529, 601, 647), 618, 1.0), ('m', (293, 605, 348, 739), 706, 1.14)):
    os.makedirs(os.path.join(OUT, art), exist_ok=True)
    for f in range(25, 51):
        r = list(rect)
        if f in TOI: r[3] = toi_unten
        for name in dateien(f):
            src = A + 'filme/klingnau-zeitraffer/%s/%s' % (art, name)
            img = lese(src)
            neu, wahl = fix(img, tuple(r), -122 * s, s)
            schreibe(os.path.join(OUT, art, name), neu, 80)
            log.append('%s %s Bild %d Quelle %s' % (art, name, f, wahl))
# Standbilder: Rechteck und Massstab aus dem Bildvergleich
ST = [('zeitlinse/2025-07-1600.webp', (792, 753, 861, 923), 1.44), ('zeitlinse/2025-08-1600.webp', (792, 756, 861, 926), 1.44),
      ('zeitlinse/2025-09-1600.webp', (789, 756, 858, 924), 1.43), ('zeitlinse/2025-10-1600.webp', (788, 755, 857, 923), 1.43),
      ('zeitlinse/2025-07-960.webp', (475, 452, 517, 553), 0.86), ('zeitlinse/2025-08-960.webp', (475, 454, 517, 555), 0.86),
      ('zeitlinse/2025-09-960.webp', (473, 453, 515, 554), 0.86), ('zeitlinse/2025-10-960.webp', (472, 453, 514, 554), 0.86),
      ('klingnau-zeitraffer/03-september-2025.webp', (789, 756, 858, 924), 1.43)]
os.makedirs(os.path.join(OUT, 'st'), exist_ok=True)
for name, rect, s in ST:
    img = lese(A + name)
    # Rand etwas grösser, wie beim Film (der Fleck läuft weich aus)
    neu, wahl = fix(img, rect, -122 * s, s)
    q = 80
    schreibe(os.path.join(OUT, 'st', name.replace('/', '__')), neu, q)
    log.append('st %s Quelle %s' % (name, wahl))
open(os.path.join(OUT, 'log.txt'), 'w').write('\n'.join(log))
print(len(log), 'Bilder')
