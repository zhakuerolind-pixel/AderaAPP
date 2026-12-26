# Flächen aus dem gerechneten Bild entzerren: jede Fläche (Ecken aus quads.json, Reihenfolge oben links, oben rechts,
# unten rechts, unten links) wird zum Rechteck. Oben 1000 x 1000, Seiten 1000 x (1000 * t / Wp).
# Aufruf: python3 -I entzerren.py <bild> <quads.json> <ziel> [inset_px]
import sys, os, json
import numpy as np
from PIL import Image, ImageDraw

def homographie(rect, quad):
    A, B = [], []
    for (x, y), (u, v) in zip(rect, quad):
        A.append([x, y, 1, 0, 0, 0, -u * x, -u * y]); B.append(u)
        A.append([0, 0, 0, x, y, 1, -v * x, -v * y]); B.append(v)
    return tuple(np.linalg.solve(np.array(A, float), np.array(B, float)))

def main():
    bild, qj, ziel = sys.argv[1:4]
    inset = float(sys.argv[4]) if len(sys.argv) > 4 else 2.0
    im = Image.open(bild).convert('RGB')
    m = json.load(open(qj))
    ox, oy, PW, PH = m['pad']
    sx, sy = im.width / PW, im.height / PH
    os.makedirs(ziel, exist_ok=True)
    over = im.copy(); d = ImageDraw.Draw(over)
    for f in m['flaechen']:
        q = [((x + ox) * sx, (y + oy) * sy) for x, y in f['px']]
        d.line(q + [q[0]], fill=(255, 0, 0), width=max(1, round(sx)))
        W = 1000
        H = W if f['flaeche'] == 'oben' else max(12, round(W * f['h'] / f['w']))
        # Massstab Bildpunkte pro Ausgabepunkt entlang u und v
        su = np.hypot(q[1][0] - q[0][0], q[1][1] - q[0][1]) / W
        sv = np.hypot(q[3][0] - q[0][0], q[3][1] - q[0][1]) / H
        du, dv = inset / su, min(inset / sv, H * 0.08)
        rect = [(du, dv), (W - du, dv), (W - du, H - dv), (du, H - dv)]
        # erst Ausgabe -> eingerücktes Rechteck, dann Rechteck -> Viereck
        h = homographie([(0, 0), (W, 0), (W, H), (0, H)], q)
        Hm = np.array([[h[0], h[1], h[2]], [h[3], h[4], h[5]], [h[6], h[7], 1]])
        S = np.array([[(W - 2 * du) / W, 0, du], [0, (H - 2 * dv) / H, dv], [0, 0, 1]])
        M = Hm @ S; M = M / M[2, 2]
        out = im.transform((W, H), Image.PERSPECTIVE, tuple(M.flatten()[:8]), Image.BICUBIC)
        out.save(os.path.join(ziel, '%s-%s.png' % (f['art'], f['flaeche'])))
    over.resize((round(over.width / 3), round(over.height / 3)), Image.LANCZOS).save(os.path.join(ziel, '_umrisse.jpg'), quality=85)
    print('ok', im.size, round(sx, 4), round(sy, 4))

main()
