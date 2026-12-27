#!/usr/bin/env python3
"""Ausschnitt, der sich im Lauf eines Film-Teils ändert. Ohne KI.

Für etwas, das im Film nicht zu sehen sein soll (z.B. ein Gerät, das nicht zur Geschichte passt):
Der Ausschnitt lässt es weg und geht danach weich auf das ganze Bild zurück. Danach die Teile wie
immer mit «filme.py kette» zusammensetzen.

  python3 -I ausschnitt.py <ein.mp4> <aus.mp4> --punkte 66:1:0.5:0.5,67:2:0.25:0.3,...
                           [--versatz 0] [--groesse 1600x900] [--schaerfe 0.5]

  --punkte   «f:Zoom:Mitte x:Mitte y», f = Bild im fertigen Film (ab 1), Mitte als Anteil von Breite
             und Höhe. Dazwischen weich (Zoom logarithmisch). Vor dem ersten Punkt gilt der erste, nach
             dem letzten der letzte. Zwei Punkte in zwei Bildern hintereinander = harter Wechsel: nur in
             einem schwarzen Bild (sonst springt das Bild).
  --versatz  Bild n dieses Teils (ab 1) ist Bild versatz + n im fertigen Film. Bei «kette» mit Blende
             0.25 s beginnt Teil 2 bei (Dauer Teil 1 - 0.25) * 24.
  --groesse  Grösse der Ausgabe (gleich wie --breite bei kette, so wird nur einmal skaliert).
  --schaerfe Leichtes Nachschärfen der vergrösserten Bilder (0 = aus).

Die Ausgabe ist ein Zwischenteil (crf 10), noch nicht der Film für die Website.
"""
import math
import subprocess
import sys

from PIL import Image, ImageFilter

FPS = 24


def glatt(t):
    t = min(1.0, max(0.0, t))
    return t * t * (3 - 2 * t)


def weg(punkte, f):
    """Zoom und Mitte im Bild f des fertigen Films."""
    if f <= punkte[0][0]:
        return punkte[0][1:]
    if f >= punkte[-1][0]:
        return punkte[-1][1:]
    for (f0, z0, x0, y0), (f1, z1, x1, y1) in zip(punkte, punkte[1:]):
        if f0 <= f <= f1:
            s = glatt((f - f0) / float(f1 - f0))
            z = math.exp(math.log(z0) + s * (math.log(z1) - math.log(z0)))
            return z, x0 + s * (x1 - x0), y0 + s * (y1 - y0)


def groesse(p):
    o = subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height',
                        '-of', 'csv=p=0', p], capture_output=True, text=True, check=True).stdout.strip()
    w, h = o.split(',')[:2]
    return int(w), int(h)


def ausschnitt(ein, aus, punkte, versatz=0, ziel=None, schaerfe=0.5):
    W, H = groesse(ein)
    ZW, ZH = ziel or (W, H)
    lies = subprocess.Popen(['ffmpeg', '-v', 'error', '-i', ein, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'],
                            stdout=subprocess.PIPE)
    schreib = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', '%dx%d' % (ZW, ZH),
                                '-framerate', str(FPS), '-i', '-', '-an', '-map_metadata', '-1', '-c:v', 'libx264',
                                '-crf', '10', '-preset', 'medium', '-pix_fmt', 'yuv420p', aus], stdin=subprocess.PIPE)
    n, zmax = 0, 1.0
    while True:
        roh = lies.stdout.read(W * H * 3)
        if len(roh) < W * H * 3:
            break
        n += 1
        z, mx, my = weg(punkte, versatz + n)
        z = max(1.0, z); zmax = max(zmax, z)
        b, h = W / z, H / z
        l = min(max(mx * W - b / 2, 0.0), W - b)
        o = min(max(my * H - h / 2, 0.0), H - h)
        bild = Image.frombytes('RGB', (W, H), roh)
        if z > 1.0001:
            bild = bild.resize((ZW, ZH), Image.LANCZOS, box=(l, o, l + b, o + h))
            if schaerfe > 0:
                bild = bild.filter(ImageFilter.UnsharpMask(radius=1.2, percent=int(round(100 * schaerfe * min(1.0, z - 1.0))), threshold=2))
        elif (ZW, ZH) != (W, H):
            bild = bild.resize((ZW, ZH), Image.LANCZOS)
        schreib.stdin.write(bild.tobytes())
    schreib.stdin.close(); schreib.wait(); lies.wait()
    print(aus, n, 'Bilder, grösster Zoom %.2f' % zmax)


def main(a):
    if len(a) < 2 or '--punkte' not in a:
        print(__doc__); sys.exit(1)
    def opt(name, std):
        return a[a.index(name) + 1] if name in a else std
    punkte = []
    for p in opt('--punkte', '').split(','):
        f, z, x, y = p.split(':')
        punkte.append((int(f), float(z), float(x), float(y)))
    punkte.sort()
    ziel = opt('--groesse', None)
    ziel = tuple(int(v) for v in ziel.split('x')) if ziel else None
    ausschnitt(a[0], a[1], punkte, int(opt('--versatz', 0)), ziel, float(opt('--schaerfe', 0.5)))


if __name__ == '__main__':
    main(sys.argv[1:])
