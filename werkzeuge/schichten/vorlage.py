# Vorlage für Higgsfield: guide.png mittig auf weissen Grund im Format 9:16 setzen und den Rand in quads.json als «pad»
# eintragen (x, y, Breite, Höhe), damit entzerren.py die Ecken im gerechneten Bild wiederfindet.
# Aufruf: python3 -I vorlage.py <ordner>   (im Ordner liegen guide.png und quads.json aus guide.js)
import sys, os, json
from PIL import Image
d = sys.argv[1]
g = Image.open(os.path.join(d, 'guide.png')).convert('RGB')
W = max(g.width, round(g.height * 9 / 16)); H = max(g.height, round(W * 16 / 9))
v = Image.new('RGB', (W, H), (255, 255, 255))
ox, oy = (W - g.width) // 2, (H - g.height) // 2
v.paste(g, (ox, oy)); v.save(os.path.join(d, 'vorlage.png'))
q = json.load(open(os.path.join(d, 'quads.json')))
q['pad'] = [ox, oy, W, H]
json.dump(q, open(os.path.join(d, 'quads.json'), 'w'), indent=1)
print('vorlage.png', W, H, 'pad', ox, oy)
