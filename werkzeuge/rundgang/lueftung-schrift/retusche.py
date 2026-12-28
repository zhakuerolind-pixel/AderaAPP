# Entfernt die Schablonen-Schrift auf der Schalung im Lüftungsflug (PC, KI-Fassung 2560x1440), ohne KI:
# Zone aus Bild 184 mit den Homographien in jedes Bild, darin dunkle Schriftpixel, gefüllt entlang der senkrechten Holzmaserung.
import cv2, numpy as np, json, sys
ZONE = np.float32([[1962, 250], [2104, 250], [2104, 1950], [1962, 1950]])   # in Bild 184 (auch ausserhalb des Bildes)
HOM = {int(k): np.array(v) for k, v in json.load(open('homographien.json')).items()}
def klass(f):
    hsv = cv2.cvtColor(f, cv2.COLOR_BGR2HSV)
    H, S, V = hsv[..., 0].astype(np.int16) * 2, hsv[..., 1].astype(np.int16), hsv[..., 2].astype(np.int16)
    blau = (H >= 175) & (H <= 230) & (S > 70)
    schrift = (V < 74) & (S > 70) & (H <= 70) & ~blau
    holz = (H >= 16) & (H <= 52) & (S > 90) & (V > 95)
    return blau, schrift, holz
def fuellen(f, ziel, anker, maxd=140):
    out = f.astype(np.float32).copy()
    hh, ww = ziel.shape
    ys = np.arange(hh)
    for x in np.where(ziel.any(axis=0))[0]:
        t = ziel[:, x]; a = anker[:, x]
        ay = ys[a]
        if len(ay) == 0: continue
        for y in ys[t]:
            k = np.searchsorted(ay, y)
            o = ay[k - 1] if k > 0 else None; u = ay[k] if k < len(ay) else None
            if o is not None and y - o > maxd: o = None
            if u is not None and u - y > maxd: u = None
            if o is None and u is None: continue
            if o is None: out[y, x] = f[u, x]
            elif u is None: out[y, x] = f[o, x]
            else:
                w = (y - o) / float(u - o); out[y, x] = (1 - w) * f[o, x] + w * f[u, x]
    return out
B_REF, STAB, B_BIS = 2058.0, 2103.0, 1120.0      # in Bild 184: links davon Brett (Holz), bis zum Stab graue Fuge
def bild(f, i):
    if i not in HOM: return f, 0
    q = cv2.perspectiveTransform(ZONE[None], HOM[i])[0]
    zm = np.zeros(f.shape[:2], np.uint8); cv2.fillConvexPoly(zm, q.astype(np.int32), 1)
    if zm.sum() == 0: return f, 0
    x0, y0, w, h = cv2.boundingRect(q.astype(np.int32)); x0 = max(0, x0 - 4); y0 = max(0, y0 - 4)
    x1 = min(f.shape[1], x0 + w + 8); y1 = min(f.shape[0], y0 + h + 8)
    if x1 <= x0 or y1 <= y0: return f, 0
    sub = f[y0:y1, x0:x1]; zsub = zm[y0:y1, x0:x1].astype(bool)
    hz = cv2.cvtColor(sub, cv2.COLOR_BGR2HSV)
    holzanteil = (((hz[..., 0].astype(int) * 2 >= 16) & (hz[..., 0].astype(int) * 2 <= 52) & (hz[..., 1] > 90) & (hz[..., 2] > 95)) & zsub).sum() / max(1, zsub.sum())
    if holzanteil < 0.02: return f, 0          # Zone liegt nicht auf der Schalung (z.B. Bilder vor der Decke)
    # Koordinaten in Bild 184 für jeden Pixel
    gx, gy = np.meshgrid(np.arange(x0, x1, dtype=np.float32), np.arange(y0, y1, dtype=np.float32))
    pr = cv2.perspectiveTransform(np.stack([gx.ravel(), gy.ravel()], 1)[None], np.linalg.inv(HOM[i]))[0]
    xr = pr[:, 0].reshape(gx.shape)
    yr = pr[:, 1].reshape(gx.shape)
    grenze = np.where(yr < B_BIS, B_REF, STAB)
    holzseite = zsub & (xr < grenze); grauseite = zsub & (xr >= grenze) & (xr <= STAB)
    hsv = cv2.cvtColor(sub, cv2.COLOR_BGR2HSV)
    H, S, V = hsv[..., 0].astype(np.int16) * 2, hsv[..., 1].astype(np.int16), hsv[..., 2].astype(np.int16)
    blau = (H >= 175) & (H <= 230) & (S > 60) & (V > 55)
    nahblau = cv2.dilate(blau.astype(np.uint8), np.ones((7, 7), np.uint8)).astype(bool)
    schrift = (V < 74) & ((S > 70) | (V < 45)) & ~blau
    grau = (S < 75) & (V > 30) & (V < 125)
    holz = (H >= 16) & (H <= 52) & (S > 90) & (V > 95)
    braun = ((H <= 45) & (S > 80) & (V > 60) & (V <= 125)).astype(np.uint8)
    # Bewehrung: lange, mindestens 5 px dicke braune Linien (waagrecht und senkrecht), nicht die dünnen Ränder der Schrift
    stab = cv2.morphologyEx(braun, cv2.MORPH_OPEN, np.ones((5, 51), np.uint8)) | cv2.morphologyEx(braun, cv2.MORPH_OPEN, np.ones((51, 5), np.uint8))
    stab = cv2.dilate(stab, np.ones((5, 5), np.uint8)).astype(bool)
    dunkelrand = (V < 105) & (S > 60) & (H <= 70)
    k9 = np.ones((9, 9), np.uint8)
    # nur auf der Schalung: genug Holz in der Nähe (nicht der Boden oder die Wand unter der Decke)
    holznah = cv2.blur(holz.astype(np.float32), (61, 61)) / np.maximum(cv2.blur((~blau).astype(np.float32), (61, 61)), 0.05) > 0.2
    nahschrift = cv2.dilate(schrift.astype(np.uint8), np.ones((31, 31), np.uint8)).astype(bool)
    grau = grau & nahschrift; dunkelrand = dunkelrand & nahschrift
    schrift = schrift & holznah; grau = grau & holznah; dunkelrand = dunkelrand & holznah
    z_holz = cv2.dilate((holzseite & (schrift | grau)).astype(np.uint8), k9).astype(bool)
    z_holz = (z_holz & (dunkelrand | grau | schrift) | cv2.dilate((holzseite & schrift).astype(np.uint8), np.ones((5, 5), np.uint8)).astype(bool))
    z_holz &= holzseite & ~nahblau & ~stab
    z_grau = grauseite & (schrift | dunkelrand | holz) & ~nahblau & ~stab
    z_grau = cv2.dilate(z_grau.astype(np.uint8), np.ones((5, 5), np.uint8)).astype(bool) & grauseite & ~nahblau & ~stab
    m = z_holz | z_grau
    if m.sum() < 40: return f, 0
    neu = sub.astype(np.float32).copy()
    a = fuellen(sub, z_holz, holz & ~z_holz & holzseite & ~stab); neu[z_holz] = a[z_holz]
    b = fuellen(sub, z_grau, grau & ~z_grau & grauseite & ~schrift & ~stab); neu[z_grau] = b[z_grau]
    rest = m & (np.abs(neu - sub.astype(np.float32)).sum(axis=2) == 0)
    neu = np.clip(neu, 0, 255).astype(np.uint8)
    if rest.any(): neu = cv2.inpaint(neu, rest.astype(np.uint8), 5, cv2.INPAINT_TELEA)
    gl = cv2.blur(neu, (5, 1))
    rng = np.random.default_rng(i)
    korn = rng.normal(0, 2.2, neu.shape).astype(np.float32)
    w = cv2.GaussianBlur(m.astype(np.float32), (0, 0), 1.4)[..., None]
    erg = sub.astype(np.float32) * (1 - w) + (gl.astype(np.float32) + korn) * w
    f = f.copy(); f[y0:y1, x0:x1] = np.clip(erg, 0, 255).astype(np.uint8)
    return f, int(m.sum())
if __name__ == '__main__':
    src, aus = sys.argv[1], sys.argv[2]
    nur = [int(x) for x in sys.argv[3].split(',')] if len(sys.argv) > 3 else None
    c = cv2.VideoCapture(src); i = 0
    if nur is None:
        W, Hh = int(c.get(3)), int(c.get(4))
        import subprocess
        p = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'bgr24', '-s', '%dx%d' % (W, Hh), '-r', '24',
                              '-i', '-', '-c:v', 'libx264', '-crf', '10', '-preset', 'medium', '-pix_fmt', 'yuv420p', aus], stdin=subprocess.PIPE)
    while True:
        ok, f = c.read()
        if not ok: break
        if nur is None:
            g, n = bild(f, i)
            if n: print(i, n, flush=True)
            p.stdin.write(g.tobytes())
        elif i in nur:
            g, n = bild(f, i); cv2.imwrite('%s_%d_vor.png' % (aus, i), f); cv2.imwrite('%s_%d_nach.png' % (aus, i), g); print(i, n)
        i += 1
    if nur is None: p.stdin.close(); p.wait()
