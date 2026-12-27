#!/usr/bin/env python3
"""Runde 38: Retusche ohne KI für das Foto rohbau-decke-fruehling (Unternehmen auf der Fotoseite Haustechnik).
Entfernt die Herstellerschrift auf der grünen Plane und das rote Schild einer fremden Firma am Zaun (Kopierstempel
aus dem Kies darüber), dann speichert es alle Grössen neu (600, 900, 1200 und 1600 px, JPEG und AVIF, ohne EXIF).
1600 ist aus 1200 hochgerechnet (die Originale liegen nicht im Repository).

Aufruf: python3 -I fruehling-retusche.py <rohbau-decke-fruehling-1200.jpg> <ziel ohne Endung> <vorschau.png>
  z. B. ... website-neu/assets/img/rohbau-decke-fruehling-1200.jpg website-neu/assets/img/rohbau-decke-fruehling /tmp/v.png
Eingabe ist das 1200er-Bild aus werkzeuge/fotos/rohbau.py (1200 x 800). Rechnet rohbau.py das Foto neu aus dem
Original, danach dieses Skript wieder laufen lassen, sonst sind Schrift und Schild zurück. Die Vorschau zeigt beide
Stellen vorher und nachher, vierfach vergrössert: ansehen, bevor die Dateien ins Repository kommen.
"""
import sys, cv2, numpy as np
from PIL import Image
src, ziel, vorschau = sys.argv[1], sys.argv[2], sys.argv[3]
img = cv2.imread(src, cv2.IMREAD_COLOR)
h, w = img.shape[:2]
assert (w, h) == (1200, 800), (w, h)
out = img.copy()
# 1) Schrift auf der Plane: Rechteck um die Buchstaben, aus der Umgebung auffüllen
m = np.zeros((h, w), np.uint8)
bx0, by0, bx1, by1 = 856, 403, 905, 416
grau = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY).astype(np.float32)
feld = grau[by0:by1, bx0:bx1]
dunkel = (feld < np.median(feld) - 14).astype(np.uint8) * 255
m[by0:by1, bx0:bx1] = dunkel
m = cv2.dilate(m, np.ones((3, 3), np.uint8), iterations=1)
out = cv2.inpaint(out, m, 3, cv2.INPAINT_TELEA)
# leichtes Korn wie in der Umgebung, damit die Fläche nicht glatt wirkt
rng = np.random.default_rng(7)
ys, xs = np.where(m > 0)
korn = rng.normal(0, 3.0, (len(ys), 3))
out[ys, xs] = np.clip(out[ys, xs].astype(np.float32) + korn, 0, 255).astype(np.uint8)
# 2) Rotes Schild: Kies von oben darüber kopieren, Ränder weich
x0, x1, y0, y1 = 1164, 1200, 369, 390
hp = y1 - y0
quelle = out[y0 - hp - 2:y0 - 2, x0:x1].astype(np.float32)
alpha = np.ones((hp, x1 - x0), np.float32)
r = 4
for i in range(r):
    f = (i + 1) / (r + 1)
    alpha[i, :] = np.minimum(alpha[i, :], f); alpha[-1 - i, :] = np.minimum(alpha[-1 - i, :], f)
    alpha[:, i] = np.minimum(alpha[:, i], f)
alpha = alpha[..., None]
ziel_f = out[y0:y1, x0:x1].astype(np.float32)
out[y0:y1, x0:x1] = np.clip(quelle * alpha + ziel_f * (1 - alpha), 0, 255).astype(np.uint8)
# Reste von Rot im Bereich (Rand des Schilds) entsättigen
reg = out[y0 - 3:y1 + 3, x0 - 6:x1]
hsv = cv2.cvtColor(reg, cv2.COLOR_BGR2HSV)
rot = ((hsv[..., 0] < 10) | (hsv[..., 0] > 170)) & (hsv[..., 1] > 90) & (hsv[..., 2] > 60)
hsv[..., 1] = np.where(rot, (hsv[..., 1] * 0.25).astype(np.uint8), hsv[..., 1])
out[y0 - 3:y1 + 3, x0 - 6:x1] = cv2.cvtColor(hsv, cv2.COLOR_HSV2BGR)

def schaerfen(im, sigma, menge):
    f = im.astype(np.float32)
    d = f - cv2.GaussianBlur(f, (0, 0), sigma)
    mm = (np.abs(d).max(-1, keepdims=True) > 2.0).astype(np.float32)
    return np.clip(f + menge * d * mm, 0, 255).astype(np.uint8)

for b in (600, 900, 1200, 1600):
    if b == 1200:
        rr = out
    elif b < 1200:
        rr = schaerfen(cv2.resize(out, (b, round(h * b / w)), interpolation=cv2.INTER_AREA), 0.7, 0.36)
    else:
        rr = schaerfen(cv2.resize(out, (b, round(h * b / w)), interpolation=cv2.INTER_LANCZOS4), 0.9, 0.22)
    pil = Image.fromarray(cv2.cvtColor(rr, cv2.COLOR_BGR2RGB))
    pil.save('%s-%d.jpg' % (ziel, b), 'JPEG', quality=84 if b != 1200 else 88, optimize=True, progressive=True)
    pil.save('%s-%d.avif' % (ziel, b), 'AVIF', quality=58, speed=4)
# Vorschau: vorher / nachher der beiden Stellen, vierfach
def ausschnitt(a, box, s=4):
    x0_, y0_, x1_, y1_ = box
    c = a[y0_:y1_, x0_:x1_]
    return cv2.resize(c, ((x1_ - x0_) * s, (y1_ - y0_) * s), interpolation=cv2.INTER_NEAREST)
t1 = np.hstack([ausschnitt(img, (830, 380, 940, 440)), ausschnitt(out, (830, 380, 940, 440))])
t2 = np.hstack([ausschnitt(img, (1110, 340, 1200, 420)), ausschnitt(out, (1110, 340, 1200, 420))])
pad = np.full((t2.shape[0], t1.shape[1] - t2.shape[1], 3), 255, np.uint8)
cv2.imwrite(vorschau, np.vstack([t1, np.hstack([t2, pad])]))
print('ok')
