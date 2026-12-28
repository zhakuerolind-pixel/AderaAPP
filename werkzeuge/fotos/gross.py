#!/usr/bin/env python3
"""Grosse Bildfassungen (Runde 43): 1600/2400/3200 px mit genau dem Ausschnitt der veröffentlichten Datei.

Jeder Schritt ist ein eigener Befehl, Pfade kommen nur als Argumente (Originale bleiben ausserhalb des Repositorys):

  suchen      VEROEFF ROH...              Welches Original passt (Merkmale + RANSAC), mit nutzbarer Breite.
  uebertragen VEROEFF ROH AUS             Ohne KI: Farben und grobe Formen aus der veröffentlichten Fassung, feine Details
              [--breite N] [--maske M]    aus dem ausgerichteten Original. Wo die veröffentlichte Fassung abweicht
              [--maske-dazu M] [--kern K] (Retuschen, Himmel, entfernte Schrift), bleibt nur sie (vergrössert).
                                          --kern: leises Rauschen der Details weg (Tonwerte, z.B. 1.5).
  ausrichten  QUELLE KI AUS               KI-Ergebnis genau auf den Ausschnitt der Quelle legen (ECC, affin).
  flicken     QUELLE MASTER AUS STAMM     Stellen aus gross-flicken.json einsetzen (von der KI erfundene Schrift, Zahlen,
                                          Logos): aus der Quelle, geglättet oder zugespachtelt.
  export      MASTER STAMM [--webp]       Breiten schreiben und gegen die veröffentlichte Fassung prüfen.
              [--breiten 1600,2400,3200]  JPEG q84 progressiv + AVIF q60 (STAMM-<b>.jpg/.avif neben STAMM-1200.jpg)
              [--farbe]                   oder WebP (STAMM-<b>.webp neben STAMM.webp). Nie breiter als der Master.
                                          --farbe: Helligkeit und Farben (grobe Anteile) genau wie die veröffentlichte
                                          Fassung, die feinen Details bleiben (für KI-Ergebnisse).

Prüfung bei export: Fassung auf die veröffentlichte Grösse verkleinert, mittlere Abweichung roh und geglättet (Gauss 1)
und Versatz (ECC, Verschiebung). Ohne EXIF, XMP, GPS und ICC (sRGB wie die übrigen Dateien).

Wichtig bei uebertragen: Dünne Retuschen (ein entferntes Kabel, Schrift auf einer Backofentüre) erkennt die Maske nicht
sicher, sie kämen aus dem Original zurück. Bekannte Retuschen immer mit --maske-dazu abdecken (weiss = nur die
veröffentlichte Fassung) und die Stellen danach im Master bei 100 % gegen die veröffentlichte Fassung prüfen.
Nie ein KI-Ergebnis ungeprüft exportieren: Schrift, Ziffern, Schilder (auch das ADERA-Schild) und Steckdosen (T13)
kommen mit flicken aus der Quelle.
Python mit -I starten.
"""
import argparse
import json
import os
import sys

import cv2
import numpy as np
from PIL import Image

HIER = os.path.dirname(os.path.abspath(__file__))


def lesen(p):
    im = cv2.imread(p, cv2.IMREAD_COLOR)
    if im is None:
        sys.exit('kann nicht lesen: ' + p)
    return im


def grau(im):
    return cv2.cvtColor(im.clip(0, 255).astype(np.uint8), cv2.COLOR_BGR2GRAY).astype(np.float32)


def klein(im, w):
    h = round(im.shape[0] * w / im.shape[1])
    return cv2.resize(im, (w, h), interpolation=cv2.INTER_AREA)


# ---------------------------------------------------------------- Messen

def versatz(a, b):
    """Verschiebung von b gegenüber a in Pixeln (ECC, nur Translation)."""
    ga, gb = cv2.GaussianBlur(grau(a), (0, 0), 1.0), cv2.GaussianBlur(grau(b), (0, 0), 1.0)
    M = np.eye(2, 3, dtype=np.float32)
    try:
        _, M = cv2.findTransformECC(ga, gb, M, cv2.MOTION_TRANSLATION,
                                    (cv2.TERM_CRITERIA_EPS | cv2.TERM_CRITERIA_COUNT, 200, 1e-6), None, 5)
    except cv2.error:
        return float('nan')
    return float(np.hypot(M[0, 2], M[1, 2]))


def abweichung(ref, gross):
    """Fassung auf die Grösse der Referenz verkleinern und vergleichen."""
    h, w = ref.shape[:2]
    k = cv2.resize(gross, (w, h), interpolation=cv2.INTER_AREA).astype(np.float32)
    r = ref.astype(np.float32)
    roh = float(np.abs(k - r).mean())
    gl = float(np.abs(cv2.GaussianBlur(k, (0, 0), 1.0) - cv2.GaussianBlur(r, (0, 0), 1.0)).mean())
    return roh, gl, versatz(ref, k.clip(0, 255).astype(np.uint8))


# ---------------------------------------------------------------- Merkmale

def merkmale(im, maxb):
    s = min(1.0, maxb / im.shape[1])
    g = cv2.resize(grau(im), None, fx=s, fy=s, interpolation=cv2.INTER_AREA).astype(np.uint8)
    kp, de = cv2.SIFT_create(nfeatures=8000).detectAndCompute(g, None)
    return kp, de, s


def homographie(roh, ver):
    """Homographie roh -> veröffentlicht (Pixel), Anzahl Inlier."""
    k1, d1, s1 = merkmale(roh, 2400)
    k2, d2, s2 = merkmale(ver, 2400)
    if d1 is None or d2 is None or len(k1) < 8 or len(k2) < 8:
        return None, 0
    paare = cv2.BFMatcher(cv2.NORM_L2).knnMatch(d1, d2, k=2)
    gut = [m for m, n in (p for p in paare if len(p) == 2) if m.distance < 0.75 * n.distance]
    if len(gut) < 12:
        return None, len(gut)
    a = np.float32([k1[m.queryIdx].pt for m in gut]) / s1
    b = np.float32([k2[m.trainIdx].pt for m in gut]) / s2
    H, inl = cv2.findHomography(a, b, cv2.RANSAC, 3.0 / s2)
    return H, int(inl.sum()) if inl is not None else 0


def nutzbare_breite(H, ver):
    """Wie viele Originalpixel auf die Breite der veröffentlichten Fassung kommen."""
    h, w = ver.shape[:2]
    Hi = np.linalg.inv(H)
    def p(x, y):
        v = Hi @ np.array([x, y, 1.0])
        return v[:2] / v[2]
    # Massstab in der Mitte und an den Rändern, der kleinste zählt
    werte = []
    for x, y in [(w / 2, h / 2), (w * 0.1, h / 2), (w * 0.9, h / 2), (w / 2, h * 0.1), (w / 2, h * 0.9)]:
        dx = np.linalg.norm(p(x + 1, y) - p(x, y)); dy = np.linalg.norm(p(x, y + 1) - p(x, y))
        werte.append(min(dx, dy))
    return w * min(werte)


def befehl_suchen(a):
    ver = lesen(a.veroeff)
    out = []
    for r in a.roh:
        try:
            H, n = homographie(lesen(r), ver)
            b = nutzbare_breite(H, ver) if H is not None else 0
        except (np.linalg.LinAlgError, cv2.error):
            n, b = 0, 0
        out.append((n, r, b))
    for n, r, b in sorted(out, reverse=True):
        print('%5d Inlier  nutzbar %5d px  %s' % (n, b, r))


# ---------------------------------------------------------------- Übertragen (ohne KI)

def befehl_uebertragen(a):
    ver = lesen(a.veroeff).astype(np.float32)
    roh = lesen(a.roh)
    H, n = homographie(roh, ver.astype(np.uint8))
    if H is None:
        sys.exit('keine Übereinstimmung')
    pw, ph = ver.shape[1], ver.shape[0]
    # ECC-Verfeinerung auf der Grösse der veröffentlichten Fassung
    g_v = cv2.GaussianBlur(grau(ver), (0, 0), 1.2)
    g_r = cv2.GaussianBlur(grau(cv2.warpPerspective(roh, H, (pw, ph), flags=cv2.INTER_AREA)), (0, 0), 1.2)
    try:
        # korr bildet Punkte der veröffentlichten Fassung auf das mit H gewarpte Original ab
        _, korr = cv2.findTransformECC(g_v, g_r, np.eye(3, dtype=np.float32), cv2.MOTION_HOMOGRAPHY,
                                       (cv2.TERM_CRITERIA_EPS | cv2.TERM_CRITERIA_COUNT, 300, 1e-7), None, 5)
        korr = korr.astype(np.float64)
    except cv2.error:
        korr = np.eye(3)
    nb = nutzbare_breite(H, ver)
    W = a.breite or int(nb // 100 * 100)
    if W > nb * 1.01:                                   # höchstens 1 % Rundung, sonst nie grösser als das Original
        W = int(nb)
    if W <= pw:
        sys.exit('Original gibt nicht mehr her: nutzbar %d px, veröffentlicht %d px' % (nb, pw))
    Hh = round(W * ph / pw)
    k = W / pw
    S = np.array([[k, 0, 0.5 * k - 0.5], [0, k, 0.5 * k - 0.5], [0, 0, 1]])
    Si = np.linalg.inv(S)
    # Ausgabepixel -> veröffentlichte Fassung (Si) -> gewarptes Original (korr) -> Original (H^-1)
    A = np.linalg.inv(H) @ korr @ Si
    R = cv2.warpPerspective(roh, A, (W, Hh), flags=cv2.INTER_LANCZOS4 | cv2.WARP_INVERSE_MAP,
                            borderMode=cv2.BORDER_REFLECT).astype(np.float32)
    gueltig = cv2.warpPerspective(np.ones(roh.shape[:2], np.float32), A, (W, Hh),
                                  flags=cv2.INTER_LINEAR | cv2.WARP_INVERSE_MAP, borderValue=0)
    P = cv2.resize(ver, (W, Hh), interpolation=cv2.INTER_LANCZOS4)
    # restliche, weiche Verzerrungen (Objektiv, Geraderichten) mit optischem Fluss angleichen
    if not a.ohne_fluss:
        Rk = cv2.resize(R, (pw, ph), interpolation=cv2.INTER_AREA)
        dis = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM)
        fl = dis.calc(cv2.GaussianBlur(grau(ver), (0, 0), 1.0).astype(np.uint8),
                      cv2.GaussianBlur(grau(Rk), (0, 0), 1.0).astype(np.uint8), None)
        fl = cv2.GaussianBlur(fl, (0, 0), 12)
        fl = cv2.resize(fl, (W, Hh), interpolation=cv2.INTER_CUBIC) * k
        gx, gy = np.meshgrid(np.arange(W, dtype=np.float32), np.arange(Hh, dtype=np.float32))
        R = cv2.remap(R, gx + fl[..., 0], gy + fl[..., 1], cv2.INTER_LANCZOS4, borderMode=cv2.BORDER_REFLECT)
        gueltig = cv2.remap(gueltig, gx + fl[..., 0], gy + fl[..., 1], cv2.INTER_LINEAR, borderValue=0)
    s_tief = 0.6 * k                                    # Grenze: etwa die feinsten Details der veröffentlichten Fassung
    P_tief = cv2.GaussianBlur(P, (0, 0), s_tief)
    R_tief = cv2.GaussianBlur(R, (0, 0), s_tief)
    # Farbanpassung der Details (Kontrast der veröffentlichten Fassung)
    def band(x):
        return cv2.GaussianBlur(x, (0, 0), 0.8 * k) - cv2.GaussianBlur(x, (0, 0), 2.5 * k)
    bp, br = band(P), band(R)
    ok = gueltig > 0.99
    gain = np.array([np.clip(bp[..., c][ok].std() / max(br[..., c][ok].std(), 1e-3), 0.6, 1.6) for c in range(3)],
                    np.float32)
    # wo weicht die veröffentlichte Fassung im Aufbau ab (Retusche, Himmel, entfernte Schrift)?
    lb = cv2.cvtColor(np.clip(P, 0, 255).astype(np.uint8), cv2.COLOR_BGR2GRAY).astype(np.float32)
    lr = cv2.cvtColor(np.clip(R, 0, 255).astype(np.uint8), cv2.COLOR_BGR2GRAY).astype(np.float32)
    d = np.abs(band(lb) - gain.mean() * band(lr))
    d = cv2.GaussianBlur(d, (0, 0), 1.5 * k)
    anders = (d > a.schwelle).astype(np.uint8)
    # grosse Farbabweichung (z.B. ersetzter Himmel, übermalte Stelle) ebenfalls ausnehmen
    farbe = np.abs(cv2.GaussianBlur(P, (0, 0), 3 * k) - cv2.GaussianBlur(R, (0, 0), 3 * k)).max(axis=2)
    anders |= (farbe > a.farbe).astype(np.uint8)
    r = max(1, int(2 * k))
    anders = cv2.dilate(anders, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * r + 1, 2 * r + 1)))
    if a.maske_dazu:                                    # zusätzliche Stellen (weiss = nur veröffentlichte Fassung)
        mz = cv2.imread(a.maske_dazu, cv2.IMREAD_GRAYSCALE)
        anders |= (cv2.resize(mz, (W, Hh), interpolation=cv2.INTER_NEAREST) > 127).astype(np.uint8)
    m = cv2.GaussianBlur(anders.astype(np.float32), (0, 0), 2 * k)
    m = np.maximum(m, 1 - np.clip(gueltig, 0, 1))
    detail = (R - R_tief) * gain
    if a.kern > 0:                                      # leises Rauschen (Sensor, JPEG) auf ebenen Flächen weg, Kanten bleiben
        detail = np.sign(detail) * np.maximum(np.abs(detail) - a.kern, 0)
    out = P_tief + detail * (1 - m[..., None]) + (P - P_tief) * m[..., None]
    cv2.imwrite(a.aus, out.clip(0, 255).round().astype(np.uint8))
    if a.maske:
        cv2.imwrite(a.maske, (m * 255).astype(np.uint8))
    roh_, gl, vs = abweichung(ver.astype(np.uint8), out)
    print('%s  %dx%d  Inlier %d  nutzbar %d px  ohne Original %.1f %%  Abweichung %.2f / %.2f  Versatz %.3f px'
          % (a.aus, W, Hh, n, nb, 100 * m.mean(), roh_, gl, vs))


# ---------------------------------------------------------------- KI ausrichten

def befehl_ausrichten(a):
    q = lesen(a.quelle); u = lesen(a.ki)
    h0, w0 = q.shape[:2]; hu, wu = u.shape[:2]
    sx, sy = wu / w0, hu / h0
    g1 = grau(q)
    g2 = grau(cv2.resize(u, (w0, h0), interpolation=cv2.INTER_AREA))
    _, M = cv2.findTransformECC(cv2.GaussianBlur(g1, (0, 0), 1), cv2.GaussianBlur(g2, (0, 0), 1),
                                np.eye(2, 3, dtype=np.float32), cv2.MOTION_AFFINE,
                                (cv2.TERM_CRITERIA_EPS | cv2.TERM_CRITERIA_COUNT, 300, 1e-7), None, 5)
    W = wu; H = round(W * h0 / w0); k = W / w0
    T1 = np.array([[1 / k, 0, 0.5 / k - 0.5], [0, 1 / k, 0.5 / k - 0.5], [0, 0, 1]])
    T2 = np.vstack([M.astype(np.float64), [0, 0, 1]])
    T3 = np.array([[sx, 0, 0.5 * sx - 0.5], [0, sy, 0.5 * sy - 0.5], [0, 0, 1]])
    A = (T3 @ T2 @ T1)[:2]
    out = cv2.warpAffine(u, A, (W, H), flags=cv2.INTER_LANCZOS4 | cv2.WARP_INVERSE_MAP, borderMode=cv2.BORDER_REFLECT)
    cv2.imwrite(a.aus, out)
    r, g, v = abweichung(q, out)
    print('%s  %dx%d  Abweichung %.2f / %.2f  Versatz %.3f px' % (a.aus, W, H, r, g, v))


# ---------------------------------------------------------------- Flicken

def flicken(q, k, liste):
    H, W = k.shape[:2]; f = W / q.shape[1]
    klass = cv2.resize(q, (W, H), interpolation=cv2.INTER_LANCZOS4).astype(np.float32)
    out = k.astype(np.float32)
    lab = cv2.cvtColor(klass.clip(0, 255).astype(np.uint8), cv2.COLOR_BGR2LAB).astype(np.float32)
    Lq = lab[..., 0] / 255.0; Cq = np.hypot(lab[..., 1] - 128, lab[..., 2] - 128)
    gq = grau(klass)
    kante = cv2.GaussianBlur(np.hypot(cv2.Sobel(gq, cv2.CV_32F, 1, 0), cv2.Sobel(gq, cv2.CV_32F, 0, 1)), (0, 0), 1.5 * f)
    ell = lambda r: cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * r + 1, 2 * r + 1))
    for p in liste:
        x0, y0, x1, y1 = p['r']
        X0, Y0, X1, Y1 = int(x0 * W), int(y0 * H), int(np.ceil(x1 * W)), int(np.ceil(y1 * H))
        roi = (slice(Y0, Y1), slice(X0, X1))
        m = np.zeros((H, W), np.float32); m[roi] = 1
        art = p.get('art', 'quelle')
        u8 = out.clip(0, 255).astype(np.uint8)
        if art == 'quelle':           # Stelle aus der Quelle, klassisch vergrössert (z.B. ADERA-Schild, Anzeigen)
            ziel = klass
            if p.get('scharf'):
                ziel = ziel + p['scharf'] * (ziel - cv2.GaussianBlur(ziel, (0, 0), 0.8 * f))
        elif art == 'glatt':          # ebene Fläche mit erfundenem Muster: weich, nur wo die Quelle keine Kanten hat
            m *= (kante < p.get('kante', 6.0)).astype(np.float32)
            ziel = cv2.GaussianBlur(out, (0, 0), p.get('sigma', 2.0) * f)
        elif art == 'hell':           # helle Flächen (Papier, Etiketten) aus der Quelle, Rahmen bleibt
            sel = ((Lq > p.get('L', 0.7)) & (Cq < p.get('C', 10))).astype(np.uint8)
            sel = cv2.morphologyEx(sel, cv2.MORPH_OPEN, ell(max(1, int(1.5 * f))))
            wa = int(round(p.get('wachsen', -1.5) * f))
            if wa:
                sel = cv2.dilate(sel, ell(abs(wa))) if wa > 0 else cv2.erode(sel, ell(abs(wa)))
            m *= sel
            ziel = klass
            if p.get('scharf'):
                ziel = ziel + p['scharf'] * (ziel - cv2.GaussianBlur(ziel, (0, 0), 0.8 * f))
        elif art == 'hellglatt':      # helle Etiketten mit erfundener Schrift: im KI-Bild weich
            lk = cv2.cvtColor(u8, cv2.COLOR_BGR2LAB).astype(np.float32)
            sel = ((lk[..., 0] / 255 > p.get('L', 0.72)) & (np.hypot(lk[..., 1] - 128, lk[..., 2] - 128) < p.get('C', 18))).astype(np.uint8)
            sel = cv2.morphologyEx(sel, cv2.MORPH_CLOSE, ell(4))
            wa = int(round(p.get('wachsen', 0.4) * f))
            if wa > 0:
                sel = cv2.dilate(sel, ell(wa))
            m *= sel
            ziel = cv2.GaussianBlur(out, (0, 0), p.get('sigma', 1.2) * f)
        elif art in ('tupfen', 'striche'):  # helle Zeichen auf dunkler Fläche / dunkle Schrift auf heller Fläche: zuspachteln
            g = grau(u8)
            sel = np.zeros((H, W), np.uint8)
            if art == 'tupfen':
                dunkel = (g < p.get('dunkel', 35)).astype(np.uint8)
                innen = cv2.erode(cv2.morphologyEx(dunkel, cv2.MORPH_CLOSE, ell(p.get('schliessen', 15) // 2)), ell(2))
                sel[roi] = ((g[roi] > p.get('schwelle', 60)) & (innen[roi] > 0)).astype(np.uint8)
            else:
                hint = cv2.medianBlur(g.astype(np.uint8), 2 * int(2.5 * f) + 1).astype(np.float32)
                sel[roi] = ((hint[roi] - g[roi]) > p.get('tiefe', 18)).astype(np.uint8)
            sel = cv2.dilate(sel, ell(p.get('rand', 2)))
            ziel = cv2.inpaint(u8, sel, p.get('radius', 6), cv2.INPAINT_TELEA).astype(np.float32)
            m = sel.astype(np.float32)
        else:
            sys.exit('unbekannte Art: ' + art)
        w = p.get('weich', 2.0) * f
        if w > 0:
            m = cv2.GaussianBlur(m, (0, 0), w)
        out = out * (1 - m[..., None]) + ziel * m[..., None]
    return out.clip(0, 255).round().astype(np.uint8)


def befehl_flicken(a):
    liste = json.load(open(os.path.join(HIER, 'gross-flicken.json'), encoding='utf-8'))
    if a.stamm not in liste:
        sys.exit('nicht in gross-flicken.json: ' + a.stamm)
    out = flicken(lesen(a.quelle), lesen(a.master), liste[a.stamm]['stellen'])
    cv2.imwrite(a.aus, out)
    print(a.aus, len(liste[a.stamm]['stellen']), 'Stellen')


# ---------------------------------------------------------------- Export

def speichern(bgr, pfad, art):
    im = Image.fromarray(cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB))
    if art == 'jpg':
        im.save(pfad, 'JPEG', quality=84, progressive=True, optimize=True)
    elif art == 'avif':
        im.save(pfad, 'AVIF', quality=60, speed=4)
    else:
        im.save(pfad, 'WEBP', quality=84, method=6)


def befehl_export(a):
    m = lesen(a.master)
    if a.webp:
        ref_p = a.stamm + '.webp'
        arten = ['webp']
        breiten = [int(b) for b in (a.breiten or '1600,2000').split(',')]
    else:
        ref_p = a.stamm + '-1200.jpg'
        arten = ['jpg', 'avif']
        breiten = [int(b) for b in (a.breiten or '1600,2400,3200').split(',')]
    ref = cv2.imread(ref_p, cv2.IMREAD_COLOR)
    if ref is None:
        sys.exit('Referenz fehlt: ' + ref_p)
    rh, rw = ref.shape[:2]
    if a.farbe:                                         # grobe Anteile (Gauss 4 px auf der Referenz) von der Referenz
        f = m.shape[1] / rw
        hoch = cv2.resize(ref, (m.shape[1], m.shape[0]), interpolation=cv2.INTER_CUBIC).astype(np.float32)
        mf = m.astype(np.float32)
        m = (mf + cv2.GaussianBlur(hoch, (0, 0), 4 * f) - cv2.GaussianBlur(mf, (0, 0), 4 * f)).clip(0, 255).round().astype(np.uint8)
    for b in breiten:
        if b > m.shape[1]:
            print('  %d px übersprungen (Master %d px)' % (b, m.shape[1]))
            continue
        h = round(b * rh / rw)
        bild = cv2.resize(m, (b, h), interpolation=cv2.INTER_AREA if b < m.shape[1] else cv2.INTER_LANCZOS4)
        for art in arten:
            p = '%s-%d.%s' % (a.stamm, b, art)
            speichern(bild, p, art)
        zur = cv2.imread('%s-%d.%s' % (a.stamm, b, arten[0]), cv2.IMREAD_COLOR)
        r, g, v = abweichung(ref, zur)
        print('  %s-%d (%dx%d): Abweichung %.2f / %.2f, Versatz %.3f px, %s' % (
            os.path.basename(a.stamm), b, b, h, r, g, v,
            ', '.join('%s %d KB' % (x, os.path.getsize('%s-%d.%s' % (a.stamm, b, x)) // 1024) for x in arten)))


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sp = ap.add_subparsers(dest='befehl', required=True)
    s = sp.add_parser('suchen'); s.add_argument('veroeff'); s.add_argument('roh', nargs='+')
    s = sp.add_parser('uebertragen'); s.add_argument('veroeff'); s.add_argument('roh'); s.add_argument('aus')
    s.add_argument('--breite', type=int, default=0); s.add_argument('--maske', default='')
    s.add_argument('--maske-dazu', dest='maske_dazu', default='')
    s.add_argument('--schwelle', type=float, default=7.0); s.add_argument('--farbe', type=float, default=28.0)
    s.add_argument('--ohne-fluss', dest='ohne_fluss', action='store_true')
    s.add_argument('--kern', type=float, default=0.0, help='Rauschschwelle der Details in Tonwerten (0 = aus)')
    s = sp.add_parser('ausrichten'); s.add_argument('quelle'); s.add_argument('ki'); s.add_argument('aus')
    s = sp.add_parser('flicken'); s.add_argument('quelle'); s.add_argument('master'); s.add_argument('aus'); s.add_argument('stamm')
    s = sp.add_parser('export'); s.add_argument('master'); s.add_argument('stamm')
    s.add_argument('--webp', action='store_true'); s.add_argument('--breiten', default='')
    s.add_argument('--farbe', action='store_true')
    a = ap.parse_args()
    {'suchen': befehl_suchen, 'uebertragen': befehl_uebertragen, 'ausrichten': befehl_ausrichten,
     'flicken': befehl_flicken, 'export': befehl_export}[a.befehl](a)


if __name__ == '__main__':
    main()
