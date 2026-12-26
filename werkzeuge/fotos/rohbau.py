#!/usr/bin/env python3
"""Eigene Fotos für die Haustechnik-Seite (Decken vor dem Betonieren, Steigzone, einzelne Projektfotos), ohne KI.
Gerade richten, Zuschnitt, kleine Retuschen (Herstellerschrift auf der Schalung, Personen weit hinten, Kübel, Flaschen), Licht und Farbe.
Die Originale bleiben ausserhalb des Repositorys. Ausgabe ohne EXIF und GPS.

Aufruf: python3 -I rohbau.py <ordner-mit-originalen> <ausgabe-ordner> [name ...]
Die Originale werden über ihre Nummer gefunden (Dateiname enthält _<nummer>_).

Einheitlicher Look (Runde 34): python3 -I rohbau.py --einheitlich <website-neu> [name ...]
Alle Rohbau-Fotos bekommen dieselbe ruhige Farbe: Beton neutral grau, Blau und Gelb weniger satt, Lichter zurück,
kein HDR-Eindruck. Klassisch gerechnet, ohne KI (bleibt «Foto»). Weil die Originale nicht im Repository liegen, geht
es von der grössten vorhandenen Datei aus und schreibt dieselben Namen und Grössen (JPEG und AVIF, ohne EXIF).
Dabei entsteht aus rohbau-decke-verteiler auch das erste Bild der Seite (assets/schichten/decke-voll-*, PC 16:9,
decke-voll-hoch-*, Handy 4:5). Nur einmal laufen lassen: ein zweiter Lauf rechnet den Look doppelt.
"""
import sys, os, glob
import numpy as np, cv2
from PIL import Image, ImageOps

# Name: (Nummer, Zuschnitt x0,y0,x1,y1 im Original, Retuschen, Breiten[, Geraderichten])
#   Geraderichten: (Bereich x0,y0,x1,y1 für die Kanten, Brennweite in Pixel). Senkrechte Kanten werden senkrecht,
#   wie mit einem Shift-Objektiv. Zuschnitt und Retuschen gelten dann im gerichteten Bild.
#   ('schrift', [Rechtecke])  dunkle Schrift auf heller Fläche füllen, lange Linien (Armierung) bleiben
#   ('flaeche', [Rechtecke], dx, dy)  Fläche aus einem versetzten Bereich übernehmen (wie Kopierstempel)
#   ('fuellen', [Rechtecke])  kleine Fläche aus der Umgebung füllen
FOTOS = {
    'rohbau-decke-verteiler': ('120', (0, 150, 1600, 1050), [], (1600, 1200, 900, 600)),
    'rohbau-decke-fruehling': ('119', (0, 60, 1600, 1127), [], (1200, 900, 600)),
    'rohbau-lueftung-verteiler': ('114', (0, 0, 1200, 1500), [], (1200, 900, 600)),
    'rohbau-decke-rot-blau': ('097', (0, 40, 1200, 1540), [
        ('flaeche', [(682, 190, 742, 310)], -70, 0),
        ('flaeche', [(998, 180, 1052, 290)], 60, 0),
    ], (1200, 900, 600)),
    'rohbau-decke-linien': ('093', (64, 180, 1200, 1600), [
        ('flaeche', [(890, 318, 1000, 462)], 0, 190),
    ], (1136, 900, 600)),
    'rohbau-steigzone': ('100', (222, 80, 1118, 1200), [
        ('flaeche', [(913, 751, 984, 784)], 82, 0),          # PET-Flasche zwischen den Schalbrettern
    ], (928, 900, 600), ((0, 0, 1200, 1200), 1200)),
    'wanne-armatur-schwarz': ('079', (0, 0, 1199, 1600), [], (1200, 900, 600)),
}

# Einheitlich: Name: (grösste vorhandene Datei, Retuschen in deren Koordinaten, Breiten wie heute)
EINHEITLICH = {
    'rohbau-decke-verteiler': ('rohbau-decke-verteiler-1600.jpg', [], (1600, 1200, 900, 600)),
    'rohbau-decke-fruehling': ('rohbau-decke-fruehling-1200.jpg', [], (1200, 900, 600)),
    'rohbau-lueftung-verteiler': ('rohbau-lueftung-verteiler-1200.jpg', [], (1200, 900, 600)),
    'rohbau-decke-rot-blau': ('rohbau-decke-rot-blau-1200.jpg', [], (1200, 900, 600)),
    'rohbau-decke-linien': ('rohbau-decke-linien-1200.jpg', [], (1136, 900, 600)),
    'rohbau-steigzone': ('rohbau-steigzone-1200.jpg', [], (928, 900, 600)),
}
# Erstes Bild der Haustechnik-Seite (hero.schichten.vorspann): Ausschnitt x0,y0,x1,y1 aus rohbau-decke-verteiler, Breiten
VORSPANN = {
    'decke-voll': ((0, 0, 1600, 900), (1600, 1000, 600)),
    'decke-voll-hoch': ((470, 0, 1190, 900), (720, 480)),
}

def original(ordner, nr):
    f = sorted(glob.glob(os.path.join(ordner, '*_%s_*' % nr)))
    if not f:
        raise SystemExit('Original fehlt: %s' % nr)
    im = ImageOps.exif_transpose(Image.open(f[0])).convert('RGB')   # Pixel ohne Metadaten weiter
    return cv2.cvtColor(np.asarray(im), cv2.COLOR_RGB2BGR)

def gerade(img, bereich, f):
    """Perspektive richten: Fluchtpunkt der fast senkrechten Kanten im Bereich schätzen und die Kamera so drehen,
    dass er im Unendlichen liegt. Danach stehen Wände, Armierung und Schalung senkrecht."""
    x0, y0, x1, y1 = bereich
    g = cv2.cvtColor(img[y0:y1, x0:x1], cv2.COLOR_BGR2GRAY)
    e = cv2.Canny(cv2.GaussianBlur(g, (3, 3), 0), 60, 160)
    L = cv2.HoughLinesP(e, 1, np.pi / 720, 80, minLineLength=int(0.09 * max(g.shape)), maxLineGap=6)
    A = []
    for a, b, c, d in L.reshape(-1, 4):
        if abs(np.degrees(np.arctan2(d - b, c - a)) % 180 - 90) < 14:
            l = np.cross([a + x0, b + y0, 1.0], [c + x0, d + y0, 1.0])
            A.append(l / np.hypot(l[0], l[1]) * np.hypot(c - a, d - b) ** 0.5)
    V = np.linalg.svd(np.array(A))[2][-1]
    h, w = img.shape[:2]
    K = np.array([[f, 0, w / 2], [0, f, h / 2], [0, 0, 1.0]])
    r = np.linalg.inv(K) @ V
    r /= np.linalg.norm(r)
    if r[1] < 0:
        r = -r
    ax = np.cross(r, [0, 1.0, 0])
    s = np.linalg.norm(ax)
    ang = np.arctan2(s, r[1])
    ax /= s
    X = np.array([[0, -ax[2], ax[1]], [ax[2], 0, -ax[0]], [-ax[1], ax[0], 0]])
    R = np.eye(3) + np.sin(ang) * X + (1 - np.cos(ang)) * X @ X
    H = K @ R @ np.linalg.inv(K)
    p = cv2.perspectiveTransform(np.array([[[0, 0], [w, 0], [w, h], [0, h]]], np.float64), H)[0]
    T = np.array([[1, 0, -p[:, 0].min()], [0, 1, -p[:, 1].min()], [0, 0, 1.0]])
    gr = (int(np.ceil(np.ptp(p[:, 0]))), int(np.ceil(np.ptp(p[:, 1]))))
    print('  gerade gerichtet: %.1f Grad' % np.degrees(ang))
    return cv2.warpPerspective(img, T @ H, gr, flags=cv2.INTER_LANCZOS4)

def lange_linien(img):
    """dunkle, lange gerade Linien (Armierungseisen, Bindedraht) als Maske, damit sie beim Füllen bleiben"""
    g = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
    dunkel = ((cv2.medianBlur(g, 25).astype(np.int16) - g.astype(np.int16)) > 18).astype(np.uint8) * 255
    m = np.zeros_like(dunkel)
    for k in ((1, 61), (61, 1)):
        m |= cv2.morphologyEx(dunkel, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_RECT, k))
    # schräge Eisen: kleines Bild drehen ist teuer, darum Linien über Hough aus der Kantenkarte
    lines = cv2.HoughLinesP(dunkel, 1, np.pi / 180, 60, minLineLength=70, maxLineGap=4)
    if lines is not None:
        for x0, y0, x1, y1 in lines.reshape(-1, 4):
            cv2.line(m, (int(x0), int(y0)), (int(x1), int(y1)), 255, 3)
    return cv2.dilate(m, np.ones((3, 3), np.uint8), iterations=1)

def schrift_weg(img, rechtecke):
    """Druck auf der Schalung: Zeichen bekommen die Farbe der Schalung rundherum (gewichtetes Mittel nur aus sauberer
    Schalung), feine Struktur bleibt schwach. Armierung, Draht und Rohre werden nicht angefasst."""
    f = img.astype(np.float32)
    hsv = cv2.cvtColor(img, cv2.COLOR_BGR2HSV)
    hh, ss, vv = hsv[..., 0].astype(np.int16), hsv[..., 1].astype(np.int16), hsv[..., 2].astype(np.int16)
    zone = np.zeros(img.shape[:2], bool)
    for x0, y0, x1, y1 in rechtecke:
        zone[y0:y1, x0:x1] = True
    gross = cv2.dilate(zone.astype(np.uint8), np.ones((61, 61), np.uint8)) > 0
    linien = lange_linien(img) > 0
    blau = (hh > 85) & (hh < 135) & (ss > 60)
    gelb = (hh >= 12) & (hh <= 38) & (ss > 90) & (vv > 110)
    g = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY).astype(np.float32)
    ref = cv2.GaussianBlur(np.where(gelb, g, 0), (0, 0), 9) / (cv2.GaussianBlur(gelb.astype(np.float32), (0, 0), 9) + 1e-3)
    zeichen = zone & ~linien & ~blau & (g < ref - 14)
    zeichen = cv2.dilate(zeichen.astype(np.uint8), np.ones((3, 3), np.uint8), iterations=2) > 0
    zeichen &= zone & ~linien & ~blau
    sauber = gelb & ~zeichen & gross
    w = sauber.astype(np.float32)
    bg = cv2.GaussianBlur(f * w[..., None], (0, 0), 7) / (cv2.GaussianBlur(w, (0, 0), 7)[..., None] + 1e-3)
    fein = f - cv2.GaussianBlur(f, (0, 0), 1.2)
    neu = bg + fein * 0.25
    a = cv2.GaussianBlur(zeichen.astype(np.float32), (0, 0), 1.0)[..., None]
    a = np.clip(a * 1.4, 0, 1) * (~(linien | blau))[..., None]
    return np.clip(f * (1 - a) + neu * a, 0, 255).astype(np.uint8)

def flaeche_weg(img, rechtecke, dx, dy):
    h, w = img.shape[:2]
    m = np.zeros((h, w), np.float32)
    for x0, y0, x1, y1 in rechtecke:
        m[y0:y1, x0:x1] = 1
    a = cv2.GaussianBlur(m, (0, 0), 3.0)[..., None]
    a = np.clip(a * 1.5, 0, 1)
    src = np.roll(np.roll(img, -dy, 0), -dx, 1)
    return (img * (1 - a) + src * a).astype(np.uint8)

def lum(f):
    return 0.0722 * f[..., 0] + 0.7152 * f[..., 1] + 0.2126 * f[..., 2]

def bearbeiten(img):
    """ruhig und klar: Schwarzpunkt, leichte S-Kurve, etwas lokaler Kontrast, Lichter weich, Farben kaum stärker"""
    f = img.astype(np.float32) / 255.0
    L = lum(f)
    lo, hi = np.percentile(L, 0.3), np.percentile(L, 99.6)
    g = min(1.15, max(1.0, 0.97 / max(hi - lo, 1e-3)))
    f = np.clip((f - lo) * g + 0.008, 0, None)
    L = np.clip(lum(f), 1e-4, None)
    Ls = L - 0.06 * np.sin(2 * np.pi * np.clip(L, 0, 1)) / (2 * np.pi)
    f = f * (Ls / L)[..., None]
    hi_ = f > 0.92
    f[hi_] = 0.92 + 0.08 * np.tanh((f[hi_] - 0.92) / 0.08)
    u8 = (np.clip(f, 0, 1) * 255 + 0.5).astype(np.uint8)
    lab = cv2.cvtColor(u8, cv2.COLOR_BGR2LAB)
    l = lab[..., 0]
    cl = cv2.createCLAHE(clipLimit=1.4, tileGridSize=(8, 8)).apply(l)
    lab[..., 0] = (l.astype(np.float32) * 0.75 + cl.astype(np.float32) * 0.25 + 0.5).astype(np.uint8)
    a = lab[..., 1].astype(np.float32) - 128; b = lab[..., 2].astype(np.float32) - 128
    c = np.sqrt(a * a + b * b)
    k = 1 + 0.06 * np.clip(1 - c / 60, 0, 1)
    lab[..., 1] = np.clip(a * k + 128, 0, 255).astype(np.uint8)
    lab[..., 2] = np.clip(b * k + 128, 0, 255).astype(np.uint8)
    return cv2.cvtColor(lab, cv2.COLOR_LAB2BGR)

def einheitlich(img):
    """Ein Look für alle Rohbau-Fotos: Weissabgleich auf die neutralen Flächen (Beton, Blech, Himmel), Blau und Gelb
    deutlich ruhiger, Rot etwas, sehr satte Farben weich begrenzt. Lichter zurückholen, Schatten nicht zulaufen lassen,
    der grossflächige lokale Kontrast (HDR-Eindruck vom Handy) etwas zurück. Keine neuen Details, nichts erfunden."""
    lab = cv2.cvtColor(img.astype(np.float32) / 255.0, cv2.COLOR_BGR2LAB)
    L, a, b = lab[..., 0], lab[..., 1], lab[..., 2]
    C = np.sqrt(a * a + b * b)
    neutral = (C < 14) & (L > 22) & (L < 92)
    if neutral.sum() > 500:
        # nur die fast grauen Flächen neutral stellen; satte Farben (Rohre, Schalung) behalten ihren Ton
        w = np.clip(1 - C / 30, 0, 1)
        a -= float(np.median(a[neutral])) * 0.9 * w
        b -= (float(np.median(b[neutral])) * 0.9 - 1.0) * w   # ein Hauch warm, sonst wirkt Beton kalt
    C = np.sqrt(a * a + b * b) + 1e-6
    h = np.degrees(np.arctan2(b, a)) % 360
    def band(mitte, breite):
        d = np.abs((h - mitte + 180) % 360 - 180)
        return np.clip(1 - d / breite, 0, 1)
    k = 0.93 - 0.27 * band(275, 45) - 0.14 * band(85, 30) - 0.02 * band(40, 22) - 0.12 * band(140, 45)
    Cn = C * k
    Cn = 70 * np.tanh(Cn / 70)                               # sehr satte Stellen weich begrenzen
    a *= Cn / C; b *= Cn / C
    # Licht: Schwarzpunkt sanft, Lichter mit Schulter, leicht flachere Mitten als beim Handy
    lo, hi = np.percentile(L, 0.4), np.percentile(L, 99.7)
    t = np.clip((L - lo) / max(hi - lo, 1e-3), 0, 1.2)
    t = np.where(t > 0.78, 0.78 + 0.22 * np.tanh((t - 0.78) / 0.22), t)
    t = t + 0.035 * np.sin(np.pi * np.clip(t, 0, 1)) * (0.5 - np.clip(t, 0, 1))   # Mitten ein wenig ruhiger
    Ln = 2.5 + 93.5 * np.clip(t, 0, 1)
    gross = cv2.GaussianBlur(Ln, (0, 0), max(img.shape[:2]) / 40)
    Ln = Ln - 0.12 * (Ln - gross)                            # grossflächigen lokalen Kontrast etwas zurück
    lab = np.dstack([np.clip(Ln, 0, 100), a, b])
    out = cv2.cvtColor(lab, cv2.COLOR_LAB2BGR)
    return (np.clip(out, 0, 1) * 255 + 0.5).astype(np.uint8)

def schaerfen(img, sigma, menge):
    f = img.astype(np.float32)
    d = f - cv2.GaussianBlur(f, (0, 0), sigma)
    m = (np.abs(d).max(-1, keepdims=True) > 2.0).astype(np.float32)
    return np.clip(f + menge * d * m, 0, 255).astype(np.uint8)

def speichern(img, basis, breiten, schaerfe=None, roh=False, q_jpg=84, q_avif=58):
    """roh: Namen genau nach der Breite (für assets/schichten), sonst heisst die grösste ungerade Stufe -1200"""
    h, w = img.shape[:2]
    for b in breiten:
        r = img if b == w else cv2.resize(img, (b, round(h * b / w)), interpolation=cv2.INTER_AREA)
        r = schaerfen(r, 0.7, (0.3 if b >= 1200 else 0.36) if schaerfe is None else schaerfe)
        pil = Image.fromarray(cv2.cvtColor(r, cv2.COLOR_BGR2RGB))
        n = b if roh else 1200 if b == breiten[0] and b not in (600, 900, 1200, 1600) else b   # grösste Stufe heisst -1200
        pil.save('%s-%d.jpg' % (basis, n), 'JPEG', quality=q_jpg, optimize=True, progressive=True)
        pil.save('%s-%d.avif' % (basis, n), 'AVIF', quality=q_avif, speed=4)

def retuschen(img, ret):
    for r in ret:
        if r[0] == 'schrift':
            img = schrift_weg(img, r[1])
        elif r[0] == 'flaeche':
            img = flaeche_weg(img, r[1], r[2], r[3])
        elif r[0] == 'fuellen':
            m = np.zeros(img.shape[:2], np.uint8)
            for x0, y0, x1, y1 in r[1]:
                m[y0:y1, x0:x1] = 255
            img = cv2.inpaint(img, m, 7, cv2.INPAINT_TELEA)
    return img

def main_einheitlich(site, namen):
    ordner = os.path.join(site, 'assets', 'img')
    for name in namen or list(EINHEITLICH):
        datei, ret, breiten = EINHEITLICH[name]
        quelle = os.path.join(ordner, datei)
        im = ImageOps.exif_transpose(Image.open(quelle)).convert('RGB')
        img = cv2.cvtColor(np.asarray(im), cv2.COLOR_RGB2BGR)
        if img.shape[1] != breiten[0]:
            raise SystemExit('%s: erwartet %d px breit, ist %d' % (datei, breiten[0], img.shape[1]))
        img = einheitlich(retuschen(img, ret))
        speichern(img, os.path.join(ordner, name), breiten, schaerfe=0.18)
        print('ok', name, img.shape[1], 'x', img.shape[0])
        if name == 'rohbau-decke-verteiler':
            for vn, (box, vb) in VORSPANN.items():
                x0, y0, x1, y1 = box
                # erstes Bild (LCP): AVIF mit 720 px am Handy höchstens 70 KB
                speichern(img[y0:y1, x0:x1], os.path.join(site, 'assets', 'schichten', vn), vb, schaerfe=0.18, roh=True, q_jpg=78, q_avif=38)
                print('ok', vn, x1 - x0, 'x', y1 - y0)

def main():
    if sys.argv[1:2] == ['--einheitlich']:
        return main_einheitlich(sys.argv[2], sys.argv[3:])
    ordner, aus = sys.argv[1], sys.argv[2]
    namen = sys.argv[3:] or list(FOTOS)
    os.makedirs(aus, exist_ok=True)
    for name in namen:
        nr, box, ret, breiten = FOTOS[name][:4]
        img = original(ordner, nr)
        if len(FOTOS[name]) > 4:
            img = gerade(img, *FOTOS[name][4])
        img = retuschen(img, ret)
        x0, y0, x1, y1 = box
        img = img[y0:y1, x0:x1]
        img = bearbeiten(img)
        speichern(img, os.path.join(aus, name), breiten)
        print('ok', name, img.shape[1], 'x', img.shape[0])

if __name__ == '__main__':
    main()
