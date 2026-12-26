#!/usr/bin/env python3
"""Schriften verkleinern: Archivo, Geist und Geist Mono nur mit den Zeichen, die die Website braucht.

Aufruf:  python3 -I werkzeuge/schriften/teilen.py

Quelle sind die vollständigen Schriften in diesem Ordner (archivo-voll.woff2 mit den Achsen «wght» 100 bis 900 und
«wdth» 62 bis 125 %, geist-voll.woff2, geist-mono-voll.woff2, alle unter der
SIL Open Font License, siehe website-neu/assets/fonts/OFL.txt). Geschrieben werden website-neu/assets/fonts/geist.woff2
und geist-mono.woff2. Die Achse «wght» (100 bis 900) bleibt ganz, ebenso Kerning und die Funktionen, die der Browser
von sich aus nutzt, dazu «tnum» (font-variant-numeric: tabular-nums).

Zeichen: alles, was in den Inhalten (content.js), in site.js, feinschliff.js, den Formular-Modulen (ht-*.js, immo-*.js),
admin.js, den PHP-Dateien in api/ und den HTML-Seiten
vorkommt, dazu Latin-1 (Deutsch, Französisch, Italienisch) und die üblichen Zeichen für Satz und Zahlen
(« » – — ’ … × ½ ² ³ ° · ± ≤ ≥ € ⌀ und weitere). Kommt im Admin später ein Zeichen dazu, das hier fehlt, zeigt der
Browser es in einer Ersatzschrift. Dann dieses Skript neu laufen lassen.
"""
import glob
import os
import subprocess
import sys

HIER = os.path.dirname(os.path.abspath(__file__))
WEB = os.path.abspath(os.path.join(HIER, '..', '..', 'website-neu'))
SCHRIFTEN = [('geist-voll.woff2', 'geist.woff2'), ('geist-mono-voll.woff2', 'geist-mono.woff2'),
             ('archivo-voll.woff2', 'archivo.woff2')]
# Archivo: nur der Bereich der Achsen, den die Seiten brauchen (Breite 100 bis 125 %, Gewicht 300 bis 800)
AXEN = {'archivo.woff2': {'wdth': (100, 125), 'wght': (300, 800)}}
FUNKTIONEN = ['kern', 'liga', 'calt', 'clig', 'ccmp', 'locl', 'mark', 'mkmk', 'rlig', 'rvrn', 'tnum']

# Grundmenge: ASCII, Latin-1 und Satzzeichen, Zahlen und Masse
GRUND = set(range(0x20, 0x7F)) | set(range(0xA0, 0x100))
GRUND |= {0x152, 0x153, 0x178, 0x160, 0x161, 0x17D, 0x17E, 0x131, 0x2C6, 0x2DA, 0x2DC}
GRUND |= {0x2009, 0x200A, 0x2010, 0x2011, 0x2012, 0x2013, 0x2014, 0x2018, 0x2019, 0x201A, 0x201C, 0x201D, 0x201E,
          0x2022, 0x2026, 0x202F, 0x2030, 0x2032, 0x2033, 0x2039, 0x203A, 0x2044, 0x20AC, 0x2122, 0x2190, 0x2191,
          0x2192, 0x2193, 0x2194, 0x2196, 0x2197, 0x2198, 0x2199, 0x2212, 0x2215, 0x2219, 0x221A, 0x221E, 0x2248,
          0x2260, 0x2264, 0x2265, 0x2300, 0x2153, 0x2154, 0x215B, 0x2116, 0x2713, 0x2715, 0x25CF, 0x25A0, 0x25A1}


def dateien():
    muster = ['content/content.js', 'assets/js/site.js', 'assets/js/feinschliff.js', 'assets/js/ht-*.js',
              'assets/js/immo-*.js', 'assets/js/unterseiten.js', 'admin/admin.js', 'api/*.php', '*.php',
              '*.html', 'domains/*/*.html']
    for m in muster:
        for p in sorted(glob.glob(os.path.join(WEB, m))):
            yield p


def zeichen():
    z = set(GRUND)
    for p in dateien():
        z |= {ord(c) for c in open(p, encoding='utf-8').read() if ord(c) >= 0x20}
    return z


def main():
    try:
        from fontTools.ttLib import TTFont
    except ImportError:
        sys.exit('fonttools fehlt: pip install fonttools brotli')
    z = zeichen()
    for quelle, ziel in SCHRIFTEN:
        q = os.path.join(HIER, quelle)
        cmap = TTFont(q).getBestCmap()
        drin = sorted(c for c in z if c in cmap)
        ziel_pfad = os.path.join(WEB, 'assets', 'fonts', ziel)
        subprocess.check_call(['pyftsubset', q, '--output-file=' + ziel_pfad, '--flavor=woff2',
                               '--unicodes=' + ','.join('U+%04X' % c for c in drin),
                               '--layout-features=' + ','.join(FUNKTIONEN), '--name-IDs=*', '--name-languages=*'])
        if ziel in AXEN:
            from fontTools.varLib import instancer
            f = instancer.instantiateVariableFont(TTFont(ziel_pfad), AXEN[ziel])
            f.flavor = 'woff2'
            f.save(ziel_pfad)
        print('%s: %d Zeichen, %d -> %d Bytes' % (ziel, len(drin), os.path.getsize(q), os.path.getsize(ziel_pfad)))


if __name__ == '__main__':
    main()
