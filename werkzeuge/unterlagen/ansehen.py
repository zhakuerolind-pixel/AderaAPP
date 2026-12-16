#!/usr/bin/env python3
"""Rendert PDF-Seiten als PNG (zum Ansehen) und macht einen Bogen mit allen Seiten.
Aufruf: python3 -I ansehen.py <pdf> <ziel-ordner> [dpi] [bogen-dpi]"""
import sys
from pathlib import Path

import pymupdf
from PIL import Image

pdf, ziel = Path(sys.argv[1]), Path(sys.argv[2])
dpi = int(sys.argv[3]) if len(sys.argv) > 3 else 110
bogen_dpi = int(sys.argv[4]) if len(sys.argv) > 4 else 60
ziel.mkdir(parents=True, exist_ok=True)
doc = pymupdf.open(pdf)
kleine = []
for i, p in enumerate(doc):
    pix = p.get_pixmap(dpi=dpi)
    f = ziel / f'{pdf.stem}-s{i + 1}.png'
    pix.save(f)
    k = p.get_pixmap(dpi=bogen_dpi)
    kleine.append(Image.frombytes('RGB', (k.width, k.height), k.samples))
    print(f, pix.width, pix.height)
if len(kleine) > 1:
    rand = 12
    w = sum(k.width for k in kleine) + rand * (len(kleine) + 1)
    h = max(k.height for k in kleine) + 2 * rand
    b = Image.new('RGB', (w, h), (150, 150, 150))
    x = rand
    for k in kleine:
        b.paste(k, (x, rand))
        x += k.width + rand
    b.save(ziel / f'{pdf.stem}-bogen.png')
    print(ziel / f'{pdf.stem}-bogen.png', b.size)
