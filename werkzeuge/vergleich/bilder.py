#!/usr/bin/env python3
"""Bilder und Filme für «Vorher – nachher» (site.js vergleich()) in die Grössen der Website bringen.

Aufruf (aus dem Repository, mit python3 -I):
  python3 -I werkzeuge/vergleich/bilder.py bild <quelle> <name>         quer: <name>-1200.webp und -2000.webp
  python3 -I werkzeuge/vergleich/bilder.py hoch <quelle> <name>         hoch 4:5: <name>-hoch-800.webp und -1200.webp
  python3 -I werkzeuge/vergleich/bilder.py film <quelle.mp4> <name>     quer: <name>.mp4 (1600 breit) und <name>.jpg (erstes Bild)
  python3 -I werkzeuge/vergleich/bilder.py filmhoch <quelle.mp4> <name> hoch: <name>-hoch.mp4 (720 breit)
  python3 -I werkzeuge/vergleich/bilder.py pruefen <name> <name> ...    gleiche Grösse aller Stufen?

Ziel: website-neu/assets/vergleich/. Ohne EXIF, GPS und andere Metadaten. Bilder einer Reihe (Vorher, Rohbau,
Nachher) müssen genau gleich gross sein und denselben Ausschnitt zeigen, sonst passt der Vergleich nicht.
Im Inhalt eine Grösse eintragen, z.B. assets/vergleich/mfh-vorher-1200.webp; site.js setzt die andere dazu.
"""
import os
import subprocess
import sys

from PIL import Image, ImageOps

HIER = os.path.dirname(os.path.abspath(__file__))
ZIEL = os.path.normpath(os.path.join(HIER, '..', '..', 'website-neu', 'assets', 'vergleich'))
QUER = (1200, 2000)
HOCH = (800, 1200)


def fehler(t):
    sys.exit('Fehler: ' + t)


def name_ok(n):
    import re
    if not re.match(r'^[a-z0-9]+(?:-[a-z0-9]+)*$', n):
        fehler('Name nur aus Kleinbuchstaben, Zahlen und Bindestrichen: ' + n)
    return n


def laden(p):
    im = Image.open(p)
    im = ImageOps.exif_transpose(im)          # Drehung aus EXIF übernehmen, dann ohne EXIF speichern
    return im.convert('RGB')


def speichern(im, breite, pfad):
    h = round(im.height * breite / im.width)
    klein = im.resize((breite, h), Image.LANCZOS) if breite != im.width else im.copy()
    klein.save(pfad, 'WEBP', quality=82, method=6)   # ohne exif=, also ohne Metadaten
    print('  %s  %dx%d  %d kB' % (os.path.relpath(pfad), klein.width, klein.height, os.path.getsize(pfad) // 1024))


def bild(quelle, name, hoch=False):
    im = laden(quelle)
    if hoch:
        ziel_v = 4 / 5
        if abs(im.width / im.height - ziel_v) > 0.01:   # mittig auf 4:5 zuschneiden
            if im.width / im.height > ziel_v:
                b = round(im.height * ziel_v); x = (im.width - b) // 2
                im = im.crop((x, 0, x + b, im.height))
            else:
                hh = round(im.width / ziel_v); y = (im.height - hh) // 2
                im = im.crop((0, y, im.width, y + hh))
    groessen = HOCH if hoch else QUER
    if im.width < groessen[-1]:
        print('  Achtung: Quelle nur %d px breit, die grosse Datei wird hochgerechnet.' % im.width)
    for g in groessen:
        speichern(im, g, os.path.join(ZIEL, '%s%s-%d.webp' % (name, '-hoch' if hoch else '', g)))


def film(quelle, name, hoch=False):
    breite = 720 if hoch else 1600
    aus = os.path.join(ZIEL, name + ('-hoch' if hoch else '') + '.mp4')
    subprocess.check_call(['ffmpeg', '-v', 'error', '-y', '-i', quelle, '-map_metadata', '-1', '-map', '0:v:0', '-an',
                           '-vf', 'scale=%d:-2:flags=lanczos,format=yuv420p' % breite, '-c:v', 'libx264', '-preset', 'slow',
                           '-crf', '23', '-movflags', '+faststart', aus])
    print('  %s  %d kB' % (os.path.relpath(aus), os.path.getsize(aus) // 1024))
    if not hoch:
        jpg = os.path.join(ZIEL, name + '.jpg')
        subprocess.check_call(['ffmpeg', '-v', 'error', '-y', '-i', aus, '-map_metadata', '-1', '-frames:v', '1', '-q:v', '5', jpg])
        print('  %s  %d kB' % (os.path.relpath(jpg), os.path.getsize(jpg) // 1024))


def pruefen(namen):
    masse = {}
    for n in namen:
        for g in QUER:
            p = os.path.join(ZIEL, '%s-%d.webp' % (n, g))
            if not os.path.isfile(p):
                fehler('fehlt: ' + p)
            masse.setdefault(g, set()).add(Image.open(p).size)
    for g, m in masse.items():
        if len(m) != 1:
            fehler('Stufen nicht gleich gross (%d): %s' % (g, sorted(m)))
    print('ok: %d Stufen, gleich gross' % len(namen))


def main():
    if len(sys.argv) < 3:
        fehler(__doc__)
    art = sys.argv[1]
    os.makedirs(ZIEL, exist_ok=True)
    if art == 'pruefen':
        pruefen([name_ok(n) for n in sys.argv[2:]])
        return
    if len(sys.argv) != 4:
        fehler(__doc__)
    quelle, name = os.path.abspath(sys.argv[2]), name_ok(sys.argv[3])
    if not os.path.isfile(quelle):
        fehler('Quelle fehlt: ' + quelle)
    if art == 'bild':
        bild(quelle, name)
    elif art == 'hoch':
        bild(quelle, name, hoch=True)
    elif art == 'film':
        film(quelle, name)
    elif art == 'filmhoch':
        film(quelle, name, hoch=True)
    else:
        fehler('unbekannt: ' + art)


if __name__ == '__main__':
    main()
