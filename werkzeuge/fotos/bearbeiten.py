#!/usr/bin/env python3
"""Klassische Bildbearbeitung der Website-Fotos, ohne KI.
Retusche (nur kleine Störungen wie lose Kabel), Weissabgleich, Belichtung, Kontrast, Farbe, Schärfe.
Aufruf: python3 -I bearbeiten.py <bildordner> <ausgabe> name1 name2 ...  (Quelle: <name>-1200.jpg)
"""
import sys, os, json
import numpy as np, cv2
from PIL import Image

def lum(f):
    return 0.0722 * f[..., 0] + 0.7152 * f[..., 1] + 0.2126 * f[..., 2]   # BGR

# ---------- Retusche ----------
def kabel_maske(img, punkte, breite, dunkel, region=None):
    """dunkle, dünne Linie entlang einer Spur finden (nur dort, wo es dunkler ist als die Umgebung)"""
    h, w = img.shape[:2]
    spur = np.zeros((h, w), np.uint8)
    cv2.polylines(spur, [np.array(punkte, np.int32)], False, 255, breite)
    g = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY).astype(np.float32)
    umg = cv2.medianBlur(g.astype(np.uint8), 21).astype(np.float32)
    m = ((umg - g) > dunkel) & (spur > 0)
    if region is not None:
        m &= region
    m = m.astype(np.uint8) * 255
    return cv2.dilate(m, np.ones((3, 3), np.uint8), iterations=2)

def klonen(img, maske, dx, dy, weich=1.2):
    """Struktur aus einem versetzten Bereich übernehmen (wie Kopierstempel), Rand weich"""
    src = np.roll(np.roll(img, -dy, 0), -dx, 1)
    a = cv2.GaussianBlur((maske > 0).astype(np.float32), (0, 0), weich)[..., None]
    a = np.clip(a * 1.6, 0, 1)
    return (img * (1 - a) + src * a).astype(np.uint8)

def retusche(name, img):
    if name == 'karte-heizung-waermepumpen':
        # Kabel quer über die Fassade
        pts = [(746, 0), (741, 20), (729, 40), (718, 60), (708, 80), (697, 100), (685, 120), (671, 140), (659, 160), (645, 180),
               (632, 200), (620, 220), (602, 240), (582, 260), (562, 280), (547, 300), (531, 320), (527, 328)]
        # ganzes Band entlang der Spur ersetzen (Kabel samt Rand), Struktur der Fassade von rechts übernehmen
        h, w = img.shape[:2]
        band = np.zeros((h, w), np.uint8)
        cv2.polylines(band, [np.array(pts, np.int32)], False, 255, 15)
        band[316:, :] = 0
        img = klonen(img, band, 23, 0, 2.2)
        # Ende des Kabels auf dem Gerät: nur die dunklen Punkte füllen
        ende = kabel_maske(img, pts[-4:], 14, 10)
        ende[:316, :] = 0
        img = cv2.inpaint(img, ende, 4, cv2.INPAINT_TELEA)
        # Schatten vom Kabel: nur die groben Helligkeiten neben der Spur angleichen, die Struktur der Fassade bleibt
        zone = np.zeros((h, w), np.uint8)
        cv2.polylines(zone, [np.array([(x + 18, y) for x, y in pts], np.int32)], False, 255, 64)
        cv2.polylines(zone, [np.array(pts, np.int32)], False, 255, 24)
        zone[322:, :] = 0
        f = img.astype(np.float32)
        tief = cv2.GaussianBlur(f, (0, 0), 9)
        k = 4
        klein = cv2.resize(np.clip(tief, 0, 255).astype(np.uint8), (w // k, h // k), interpolation=cv2.INTER_AREA)
        mk = cv2.dilate(cv2.resize(zone, (w // k, h // k), interpolation=cv2.INTER_NEAREST), np.ones((3, 3), np.uint8), iterations=2)
        sauber = cv2.resize(cv2.inpaint(klein, mk, 9, cv2.INPAINT_TELEA), (w, h), interpolation=cv2.INTER_CUBIC).astype(np.float32)
        a = cv2.GaussianBlur((zone > 0).astype(np.float32), (0, 0), 6)[..., None]
        img = np.clip(f + (sauber - tief) * a, 0, 255).astype(np.uint8)
    elif name == 'karte-service-technikraum':
        # lose Kabel unten links (Boden und Speicherfuss), Armaturen bleiben
        h, w = img.shape[:2]
        reg = np.zeros((h, w), bool); reg[712:800, 248:400] = True
        pts = [(278, 722), (280, 757), (300, 760), (322, 756), (345, 735), (372, 700), (385, 686)]
        pts2 = [(385, 690), (360, 720), (330, 750), (300, 780), (262, 800)]
        m = kabel_maske(img, pts, 26, 12, reg) | kabel_maske(img, pts2, 26, 12, reg)
        img = cv2.inpaint(img, m, 5, cv2.INPAINT_TELEA)
    return img

# ---------- Licht und Farbe ----------
EINST = {
    # name: (Wärme, Ziel Mitteltöne, Kontrast, Vibrance)
    'bad-marmor-schwarz-v2': (0.006, 0.34, 0.14, 0.08),
    'heizraum-v3': (0.0, 0.58, 0.12, 0.10),
    'kueche-armatur-schwarz-v2': (0.006, 0.50, 0.14, 0.12),
    'wanne-marmor-v2': (0.008, 0.62, 0.10, 0.08),
    'karte-lueftung-gitter': (0.004, 0.70, 0.18, 0.0),
    'baustelle-banner': (0.0, 0.52, 0.12, 0.10),
}
STANDARD = (0.008, 0.55, 0.13, 0.10)

def weissabgleich(f, staerke=0.85):
    L = lum(f)
    mx, mn = f.max(-1), f.min(-1)
    sat = (mx - mn) / (mx + 1e-4)
    sel = (L > np.percentile(L, 60)) & (L < 0.97) & (sat < 0.16)
    if sel.sum() < 800:
        return f
    m = f[sel].mean(0)
    gain = 1 + (m.mean() / m - 1) * staerke
    return f * gain

def schulter(f, k=0.9):
    o = f.copy()
    hi = f > k
    o[hi] = k + (1 - k) * np.tanh((f[hi] - k) / (1 - k))
    return o

def bearbeiten(name, img):
    waerme, ziel, kontrast, vib = EINST.get(name, STANDARD)
    f = img.astype(np.float32) / 255.0
    f = weissabgleich(f)
    f = f * np.array([1 - waerme, 1, 1 + waerme * 0.8], np.float32)
    # Tonwerte: Schwarz- und Weisspunkt, nie dunkler machen
    L = lum(f)
    lo, hi = np.percentile(L, 0.35), np.percentile(L, 99.4)
    g = min(1.3, max(1.0, (0.965 - 0.012) / max(hi - lo, 1e-3)))
    f = (f - lo) * g + 0.012
    f = np.clip(f, 0, None)
    # Mitteltöne: ein Drittel des Wegs zum Ziel (helle, luftige Räume, aber kein Grau)
    L = np.clip(lum(f), 1e-4, None)
    med = float(np.median(L))
    t = med + 0.4 * (ziel - med) if med < ziel else med
    gam = np.clip(np.log(t) / np.log(max(med, 1e-3)), 0.72, 1.0)
    Ln = L ** gam
    # sanfte S-Kurve nur auf der Helligkeit
    Ls = Ln - kontrast * np.sin(2 * np.pi * Ln) / (2 * np.pi)
    Ls = np.clip(Ls, 0, 1.2)
    f = f * (Ls / L)[..., None]
    f = schulter(np.clip(f, 0, None), 0.9)
    f = np.clip(f, 0, 1)
    # Lokaler Kontrast (CLAHE auf L), schwach beigemischt
    u8 = (f * 255 + 0.5).astype(np.uint8)
    lab = cv2.cvtColor(u8, cv2.COLOR_BGR2LAB)
    l = lab[..., 0]
    cl = cv2.createCLAHE(clipLimit=1.5, tileGridSize=(8, 8)).apply(l)
    lab[..., 0] = (l.astype(np.float32) * 0.7 + cl.astype(np.float32) * 0.3 + 0.5).astype(np.uint8)
    # Vibrance: schwache Farben stärker, starke kaum
    a = lab[..., 1].astype(np.float32) - 128; b = lab[..., 2].astype(np.float32) - 128
    c = np.sqrt(a * a + b * b)
    k = 1 + vib * np.clip(1 - c / 60, 0, 1)
    lab[..., 1] = np.clip(a * k + 128, 0, 255).astype(np.uint8)
    lab[..., 2] = np.clip(b * k + 128, 0, 255).astype(np.uint8)
    return cv2.cvtColor(lab, cv2.COLOR_LAB2BGR)

def schaerfen(img, sigma, menge):
    f = img.astype(np.float32)
    bl = cv2.GaussianBlur(f, (0, 0), sigma)
    d = f - bl
    m = (np.abs(d).max(-1, keepdims=True) > 2.0).astype(np.float32)
    return np.clip(f + menge * d * m, 0, 255).astype(np.uint8)

def speichern(img, basis):
    h, w = img.shape[:2]
    for b, sig, am in ((1200, 0.75, 0.42), (900, 0.7, 0.38), (600, 0.6, 0.32)):
        r = img if b == w else cv2.resize(img, (b, round(h * b / w)), interpolation=cv2.INTER_AREA)
        r = schaerfen(r, sig, am)
        pil = Image.fromarray(cv2.cvtColor(r, cv2.COLOR_BGR2RGB))
        pil.save('%s-%d.jpg' % (basis, b), 'JPEG', quality=86, optimize=True, progressive=True)
        pil.save('%s-%d.avif' % (basis, b), 'AVIF', quality=60, speed=4)

def main():
    ordner, aus = sys.argv[1], sys.argv[2]
    os.makedirs(aus, exist_ok=True)
    for name in sys.argv[3:]:
        img = cv2.imread(os.path.join(ordner, name + '-1200.jpg'), cv2.IMREAD_COLOR)
        if img is None:
            print('fehlt', name); continue
        r = retusche(name, img)
        g = bearbeiten(name, r)
        speichern(g, os.path.join(aus, name))
        print('ok', name, img.shape[1], 'x', img.shape[0])

if __name__ == '__main__':
    main()
