#!/usr/bin/env python3
"""Runde 43: Liste der grossen Fassungen für die Website (assets/js/groessen.js).

Aufruf (aus dem Repository):  python3 -I werkzeuge/fotos/groessen.py website-neu

Sucht in website-neu/assets nach grossen Fassungen und schreibt window.ADERA_GROESSEN:
  jpg         Stamm -> Breiten über 1200, nur wenn <stamm>-<b>.jpg UND <stamm>-<b>.avif da sind
              (Fotos in assets/img, neben -600/-900/-1200.jpg; -1600 zählt mit, auch wenn es sie schon gab)
  webp        Stamm -> Breiten über 1200 als <stamm>-<b>.webp neben <stamm>.webp (z.B. assets/wuerenlingen-bau)
  ki          Stämme aus werkzeuge/fotos/ki-hochgerechnet.txt (grosse Fassungen mit KI hochgerechnet):
              site.js setzt dort statt «Foto» den Hinweis «Visualisierung auf Basis eigener Fotos»
  filme       Film -> grosse Fassung <name>-gross.mp4 (für grosse Bildschirme, grossFilm() in site.js)
  standbilder Standbild -> [Breite, grosse Fassung <name>-gross.webp, ihre Breite] (srcset)
  breite      Fassung -> echte Breite, wo eine -600/-900/-1200.jpg eines Fotos mit grossen Fassungen schmaler ist als
              ihr Name (Hochformat aus einer kleinen Quelle, z.B. rohbau-steigzone-1200.jpg = 928 px). Sonst wählt der
              Browser die zu kleine Datei statt der nächsten grossen Fassung (echtBreite() in site.js, us_breite() in seite.php)

Die Liste ist klein und wird vor site.js geladen. Das Programm «Adera Website bearbeiten» bekommt eine leere Liste
und keine dieser Dateien (werkzeuge/programm/bauen.py), die Vorschau alle (werkzeuge/vorschau/bauen.py).
Mit --dateien gibt das Skript nur die Pfade aller grossen Fassungen aus (eine pro Zeile), ohne zu schreiben.
"""
import json
import re
import sys
from pathlib import Path

from PIL import Image

KOPF = ('/* Erzeugt von werkzeuge/fotos/groessen.py (Runde 43), nicht von Hand ändern. Grosse Fassungen der Fotos und\n'
        '   Filme für grosse Bildschirme; Beschreibung in groessen.py. */\n')


BREITEN = (1600, 2000, 2400, 3200)   # wie us_gross_set() in seite.php


def breite(p):
    with Image.open(p) as im:
        return im.size[0]


def sammeln(web):
    a = web / 'assets'
    jpg, webp, filme, standbilder, dateien = {}, {}, {}, {}, []
    for p in sorted(a.rglob('*.jpg')):
        m = re.match(r'^(.+)-(\d{4})$', p.stem)
        if not m or int(m.group(2)) not in BREITEN:
            continue
        stamm = p.parent / m.group(1)
        if not (p.parent / (m.group(1) + '-1200.jpg')).is_file() or not p.with_suffix('.avif').is_file():
            continue
        key = stamm.relative_to(web).as_posix()
        jpg.setdefault(key, []).append(int(m.group(2)))
        dateien += [p, p.with_suffix('.avif')]
    for p in sorted(a.rglob('*.webp')):
        m = re.match(r'^(.+)-(\d{4})$', p.stem)
        if not m or int(m.group(2)) not in BREITEN or not (p.parent / (m.group(1) + '.webp')).is_file():
            continue
        if (p.parent / (m.group(1) + '-1200.jpg')).is_file():
            continue   # assets/img/<name>-1920.webp gehört zu den JPEG-Fotos (vbImBild), nicht hierher
        key = (p.parent / m.group(1)).relative_to(web).as_posix()
        webp.setdefault(key, []).append(int(m.group(2)))
        dateien.append(p)
    for p in sorted(a.rglob('*-gross.*')):
        basis = p.with_name(p.name.replace('-gross.', '.'))
        if not basis.is_file():
            continue
        k, g = basis.relative_to(web).as_posix(), p.relative_to(web).as_posix()
        if p.suffix == '.mp4':
            filme[k] = g
        elif p.suffix in ('.webp', '.jpg', '.avif'):
            standbilder[k] = [breite(basis), g, breite(p)]
        else:
            continue
        dateien.append(p)
    for d in (jpg, webp):
        for k in d:
            d[k] = sorted(set(d[k]))
    echt = {}
    for k in jpg:
        for w in (600, 900, 1200):
            f = web / (k + '-%d.jpg' % w)
            if f.is_file() and breite(f) != w:
                echt[k + '-%d' % w] = breite(f)
    return jpg, webp, filme, standbilder, dateien, echt


def ki_liste(web):
    f = web.parent / 'werkzeuge' / 'fotos' / 'ki-hochgerechnet.txt'
    if not f.is_file():
        return []
    out = []
    for z in f.read_text(encoding='utf-8').splitlines():
        z = z.split('#', 1)[0].strip()
        if z:
            out.append(z)
    return out


def main():
    args = [x for x in sys.argv[1:] if not x.startswith('--')]
    web = Path(args[0] if args else 'website-neu').resolve()
    jpg, webp, filme, standbilder, dateien, echt = sammeln(web)
    if '--dateien' in sys.argv:
        for p in dateien:
            print(p.relative_to(web).as_posix())
        return
    ki = [k for k in ki_liste(web) if k in jpg or k in webp]
    daten = {'jpg': jpg, 'webp': webp, 'ki': ki, 'filme': filme, 'standbilder': standbilder, 'breite': echt}
    ziel = web / 'assets' / 'js' / 'groessen.js'
    ziel.write_text(KOPF + 'window.ADERA_GROESSEN = ' + json.dumps(daten, ensure_ascii=False, indent=1) + ';\n', encoding='utf-8')
    print(ziel.relative_to(web.parent), '-', len(jpg), 'Fotos,', len(webp), 'WebP,', len(ki), 'mit KI,', len(filme), 'Filme,',
          len(standbilder), 'Standbilder,', len(echt), 'schmaler als ihr Name,', len(dateien), 'Dateien')


if __name__ == '__main__':
    main()
