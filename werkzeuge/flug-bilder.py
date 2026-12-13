#!/usr/bin/env python3
"""Kamerafahrt am Anfang: Video in Einzelbilder für die Website zerlegen (assets/flug/<name>/d oder m).

Jedes 2. Bild wird genommen (aus 192 Bildern werden 96). Das erste und das letzte Bild bleiben in voller Grösse
und besserer Qualität, weil sie still stehen (Start und Schluss). Danach flug.json im Ordner anpassen:
  {"bilder": 96, "typ": "webp", "d": [1920, 1080], "m": [1080, 1920]}
Mit Schriftzug hinter dem Haus zusätzlich "vorne": true, "wort": {...} und die Dateien vorne-d.webp, vorne-m.webp
(Ausschnitt vom ersten Bild mit Transparenz, gemacht aus einer Tiefenkarte: werkzeuge/ki-medien.js roh ...).

Aufruf:
  python3 werkzeuge/flug-bilder.py fahrt-pc.mp4    website-neu/assets/flug/haus/d 1920 1080
  python3 werkzeuge/flug-bilder.py fahrt-handy.mp4 website-neu/assets/flug/haus/m 900 1600 --qualitaet 66
  Optionen: --qualitaet 64 (Bilder dazwischen), --zuschnitt 1620:1080:1:0 (ffmpeg crop vor allem anderen)
Braucht ffmpeg, ffprobe und Pillow.
"""
import argparse
import os
import subprocess
from multiprocessing import Pool

import numpy as np
from PIL import Image

ap = argparse.ArgumentParser()
ap.add_argument('video')
ap.add_argument('aus')
ap.add_argument('breite', type=int)
ap.add_argument('hoehe', type=int)
ap.add_argument('--qualitaet', type=int, default=64)
ap.add_argument('--zuschnitt', default='')
A = ap.parse_args()

os.makedirs(A.aus, exist_ok=True)
w, h = subprocess.check_output(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height',
                                '-of', 'csv=p=0', A.video]).decode().strip().split(',')[:2]
SW, SH = int(w), int(h)
vf = []
if A.zuschnitt:
    vf = ['-vf', 'crop=' + A.zuschnitt]
    SW, SH = [int(x) for x in A.zuschnitt.split(':')[:2]]
p = subprocess.Popen(['ffmpeg', '-v', 'error', '-i', A.video] + vf + ['-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], stdout=subprocess.PIPE)
bilder, n = [], 0
while True:
    buf = p.stdout.read(SW * SH * 3)
    if len(buf) < SW * SH * 3:
        break
    if n % 2 == 0:
        bilder.append(np.frombuffer(buf, np.uint8).reshape(SH, SW, 3).copy())
    n += 1


def speichern(arg):
    i, fr = arg
    im = Image.fromarray(fr)
    ziel = os.path.join(A.aus, '%03d.webp' % (i + 1))
    if i == 0 or i == len(bilder) - 1:
        im.save(ziel, 'WEBP', quality=82, method=6)
    else:
        im.resize((A.breite, A.hoehe), Image.LANCZOS).save(ziel, 'WEBP', quality=A.qualitaet, method=6)


with Pool(4) as pool:
    pool.map(speichern, list(enumerate(bilder)))
total = sum(os.path.getsize(os.path.join(A.aus, f)) for f in os.listdir(A.aus))
print('%d von %d Bildern, %s, %.1f MB' % (len(bilder), n, A.aus, total / 1e6))
