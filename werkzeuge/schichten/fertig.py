# Fertige Dateien aus den entzerrten Flächen: Oberflächen -echt-400/600/1000.jpg, Schnitte schnitt-<art>-vorn/links.jpg
# und fürs Handy schnitt-<art>-vorn/links-400.webp
# Aufruf: python3 -I fertig.py <flaechen> <ziel>. Zuschnitt (ZU) und Flicken gelten für das Bild vom 26.12.2026:
# bei einem neuen Bild jede Fläche bei 100 % ansehen und die Werte anpassen.
import sys, os
import numpy as np
from PIL import Image
d, ziel = sys.argv[1:3]
os.makedirs(ziel, exist_ok=True)
def lade(n): return Image.open(os.path.join(d, n)).convert('RGB')
def flicken(im, von, bis, verschub, rand=10):
    # Spalten [von, bis) aus [von - verschub, bis - verschub) übernehmen, an beiden Enden weich überblenden
    a = np.asarray(im, float).copy(); q = a[:, von - verschub:bis - verschub].copy()
    w = np.ones(bis - von); w[:rand] = np.linspace(0, 1, rand); w[-rand:] = np.linspace(1, 0, rand)
    a[:, von:bis] = a[:, von:bis] * (1 - w[None, :, None]) + q * w[None, :, None]
    return Image.fromarray(np.clip(a, 0, 255).astype('uint8'))
# Zuschnitt in Anteilen (oben, rechts, unten, links): Kanten zur Oberfläche und zum weissen Grund weg
ZU = {'belag': (0, .004, .04, .004), 'unterlagsboden': (.02, .012, .05, .004), 'bodenheizung': (.08, .004, .03, .004),
      'daemmung': (.03, .006, .04, .004), 'rohdecke': (.06, .006, .045, .004)}
gesamt = 0
for a, (zo, zr, zu, zl) in ZU.items():
    for f in ('vorn', 'links'):
        im = lade('%s-%s.png' % (a, f)); W, H = im.size
        if a == 'bodenheizung' and f == 'vorn':
            # Fitting über der Kante (Mitte) und Reste am linken Ende: aus der Reihe drei Rohre weiter (Abstand 65.4 px)
            im = flicken(im, 455, 650, 196); im = flicken(im, 0, 75, -196, 8)
        box = (round(W * zl), round(H * zo), W - round(W * zr), H - round(H * zu))
        im = im.crop(box).resize((W, H), Image.LANCZOS)
        p = os.path.join(ziel, 'schnitt-%s-%s.jpg' % (a, f))
        im.save(p, quality=80, optimize=True, progressive=True); gesamt += os.path.getsize(p)
        # Handy: 400 px breit als WebP (SCH_ECHT in site.js, dritte und vierte Angabe)
        im.resize((400, max(1, round(H * 400 / W))), Image.LANCZOS).save(os.path.join(ziel, 'schnitt-%s-%s-400.webp' % (a, f)), quality=80, method=6)
for a in ('unterlagsboden', 'daemmung'):
    im = lade('%s-oben.png' % a); W, H = im.size
    im = im.crop((6, 6, W - 6, H - 6)).resize((1000, 1000), Image.LANCZOS)
    for g in (1000, 600, 400):
        p = os.path.join(ziel, '%s-echt-%d.jpg' % (a, g))
        (im if g == 1000 else im.resize((g, g), Image.LANCZOS)).save(p, quality=84, optimize=True, progressive=True)
print('Schnitte zusammen', round(gesamt / 1024), 'KB')
