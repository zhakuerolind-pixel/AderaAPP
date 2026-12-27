#!/usr/bin/env python3
"""Filme für den Rundgang (Kameraflug beim Scrollen, site.js rundgang/initRundgang).

Die Teile kommen aus Kling 4.0 (Higgsfield, Start- und Endbild aus eigenen Fotos) und liegen nicht im Repository.
Dieses Skript hängt sie aneinander und rechnet den Film so, dass er sich beim Scrollen vor und zurück spulen lässt:
H.264 ohne B-Frames, alle 6 Bilder ein Schlüsselbild, ohne Ton, ohne Metadaten, +faststart.

  python3 -I filme.py wisch <bild_a> <bild_b> <aus.mp4> [--sek 4] [--zoom 1.05]
      Klassischer Übergang ohne KI: eine senkrechte Kante läuft von links nach rechts und zeigt Bild b
      (z.B. dasselbe Bad im Rohbau, genau deckungsgleich). Dazu eine leichte Kamerabewegung, die bei Bild b endet.
  python3 -I filme.py kette <aus.mp4> <teil1> <teil2> ... [--breite 1600] [--blende 0.25] [--ende <bild>] [--crf 23]
      Teile aneinander (kurze Überblendung an den Nahtstellen, damit kleine Abweichungen nicht springen),
      optional am Schluss in das Originalbild überblenden (z.B. wegen des eigenen Logos, das die KI nicht zeichnen soll).
      Schreibt daneben <aus>-start.webp und <aus>-ende.webp (erstes und letztes Bild).
      --zuschnitt 4:5 schneidet jedes Teil vorher mittig auf dieses Seitenverhältnis (Handy im Rahmen 4:5).
      --gop 8 setzt den Abstand der Schlüsselbilder (Standard 6; grösser = kleinere Datei, Spulen etwas träger).
  python3 -I filme.py fahrt <bild> <aus.mp4> --von x,y,b,h --bis x,y,b,h [--sek 3] [--groesse 1920x1080]
      Klassische Kamerafahrt in einem eigenen Foto, ohne KI: Der Ausschnitt geht weich von «von» nach «bis»
      (Pixel im Foto, Seitenverhältnis wie --groesse). Wird er kleiner, fährt die Kamera auf einen festen Punkt zu.
      Für den Rest eines Flugs nach einem KI-Teil, der genau auf demselben Foto endet (dann «von» = dieses Bild).
  python3 -I filme.py entsaettigen <ein.mp4> <aus.mp4> --von 34 --bis 108 [--farbton 12-42]
      Nimmt in den Bildern von..bis die Farbe aus einem Farbton-Bereich (Grad) und lässt die Helligkeit.
      Für Kupfer, das die KI erfunden hat, wo Edelstahl hingehört (Adera baut Pressfitting-Systeme aus Edelstahl).
      Rote Etiketten (unter 12 Grad) und gelbe Schutzkappen (über 48 Grad) bleiben.
  python3 -I filme.py rand <ein.mp4> <aus.mp4> --rechts 116 --bis 78 --zurueck 118 [--groesse 1920x1080]
      Lässt am Anfang einen Streifen am Rand weg (--rechts oder --links, Pixel im Teil): Der Ausschnitt behält das
      Seitenverhältnis und liegt senkrecht in der Mitte. Bis Bild «bis» fest, bis «zurueck» weich zurück auf das ganze
      Bild, danach das ganze Bild (so stimmt die Naht zum nächsten Teil). Für etwas, das die KI am Rand erfunden hat
      und das es vor Ort nicht gibt. Ohne KI. Mit «--bis 99999 --zurueck 100000» bleibt der Ausschnitt fest: dann alle
      Teile des Films gleich beschneiden, so stimmen die Nähte und es gibt keinen Zoom beim Zurückgehen.
  python3 -I filme.py zoom <ein.mp4> <aus.mp4> --punkte 81:1,108:1.05:0.0037:0,168:1 [--mitte 0.5,0.5]
                           [--mitte-ende 0.56,0.5] [--von 0] [--bis 26] [--tempo 1.5]
      Digitaler Zoom, Bild für Bild (Ausschnitt um --mitte, gleiche Grösse wie vorher). Punkte «Bild:Massstab» oder
      «Bild:Massstab:Steigung» oder «Bild:Massstab:Steigung vorher:Steigung nachher» (Steigung pro Bild, sonst 0),
      dazwischen glatt (kubisch). Für einen Teil, in dem die KI die Brennweite ruckartig ändert: Der Zoom gleicht den
      Knick aus. Am Schluss Massstab 1, damit die Naht zum nächsten Teil stimmt. Ohne KI.
      --mitte-ende: Die Mitte wandert mit dem Zoom von --mitte (erster Punkt) nach --mitte-ende (letzter Punkt), so
      fährt die Kamera auf etwas zu, das nicht in der Mitte steht. --von/--bis: nur diese Bilder behalten (Nummern wie
      im Teil, auch in --punkte). Für einen klassischen Schnitt mit kette: das Ende von Teil a auf ein Merkmal zu
      (z.B. den Kirchturm im Fenster), dann Teil b ab dem Bild, in dem dasselbe Merkmal an derselben Stelle steht.
      Ein Massstab über 1 am ersten Punkt mit passender Mitte gibt denselben Ausschnitt wie «rand» (z.B. 1920/1804).
      --tempo 1.5: Jedes Bild steht 1.5-mal so lang (Bilder werden wiederholt, nicht gemischt), nur für eine Stelle,
      an der die Kamera fast still steht; so wird eine Fahrt im Ausschnitt ruhiger. Die Nummern in --punkte zählen
      dann im neuen Takt (erstes Bild = --von).
"""
import subprocess, sys, os, json, shutil, tempfile

FPS = 24


def dauer(p):
    r = subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-count_frames', '-show_entries',
                        'stream=nb_read_frames', '-of', 'json', p], capture_output=True, text=True, check=True)
    return int(json.loads(r.stdout)['streams'][0]['nb_read_frames']) / FPS


def groesse(p):
    r = subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height',
                        '-of', 'json', p], capture_output=True, text=True, check=True)
    s = json.loads(r.stdout)['streams'][0]
    return s['width'], s['height']


def wisch(a, b, aus, sek=4.0, zoom=1.05):
    from PIL import Image, ImageDraw
    A = Image.open(a).convert('RGB'); B = Image.open(b).convert('RGB').resize(A.size, Image.LANCZOS)
    W, H = A.size
    n = int(round(sek * FPS)); vor, nach = int(0.5 * FPS), int(0.5 * FPS)
    tmp = tempfile.mkdtemp()
    def glatt(t): return t * t * (3 - 2 * t)
    for i in range(n):
        t = i / (n - 1)
        k = glatt(min(1, max(0, (i - vor) / max(1, n - vor - nach - 1))))
        x = int(round(-0.04 * W + k * 1.08 * W))
        maske = Image.new('L', (W, H), 0)
        d = ImageDraw.Draw(maske)
        if x > 0: d.rectangle([0, 0, x, H], fill=255)
        # weiche Kante (6 px)
        for j in range(6):
            d.line([(x + j, 0), (x + j, H)], fill=int(255 * (1 - (j + 1) / 7)))
        bild = Image.composite(B, A, maske)
        if 0 < x < W:
            linie = Image.new('RGB', (2, H), (255, 255, 255))
            bild.paste(Image.blend(bild.crop((x, 0, x + 2, H)), linie, 0.55), (x, 0))
        s = zoom - (zoom - 1) * glatt(t)   # endet genau bei 1.0 (= erstes Bild des nächsten Teils)
        cw, ch = W / s, H / s
        l, o = (W - cw) / 2, (H - ch) * 0.55
        bild = bild.resize((W, H), Image.LANCZOS, box=(l, o, l + cw, o + ch))
        bild.save(os.path.join(tmp, '%04d.png' % i))
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-framerate', str(FPS), '-i', os.path.join(tmp, '%04d.png'),
                    '-c:v', 'libx264', '-crf', '12', '-preset', 'medium', '-pix_fmt', 'yuv420p', aus], check=True)
    shutil.rmtree(tmp)


def kette(aus, teile, breite=1600, blende=0.25, ende=None, crf=23, zuschnitt=None, gop=6):
    W0, H0 = groesse(teile[0])
    vor = ''
    if zuschnitt:
        zw, zh = [float(x) for x in zuschnitt.split(':')]
        if W0 / H0 > zw / zh:
            W0 = int(H0 * zw / zh) // 2 * 2; vor = 'crop=%d:%d,' % (W0, H0)
        else:
            H0 = int(W0 * zh / zw) // 2 * 2; vor = 'crop=%d:%d,' % (W0, H0)
    H = int(round(breite * H0 / W0 / 2) * 2)
    norm = vor + 'fps=%d,scale=%d:%d:flags=lanczos,setsar=1,format=yuv420p,settb=AVTB' % (FPS, breite, H)
    args, f, lang = [], [], 0.0
    for i, p in enumerate(teile):
        args += ['-i', p]
        f.append('[%d:v]%s,setpts=PTS-STARTPTS[t%d]' % (i, norm, i))
    letzt = 't0'; lang = dauer(teile[0])
    for i in range(1, len(teile)):
        off = lang - blende
        f.append('[%s][t%d]xfade=transition=fade:duration=%.3f:offset=%.3f[k%d]' % (letzt, i, blende, off, i))
        letzt = 'k%d' % i; lang = off + dauer(teile[i])
    if ende:
        n = len(teile)
        args += ['-loop', '1', '-t', '1.0', '-i', ende]
        f.append('[%d:v]%s,setpts=PTS-STARTPTS[e]' % (n, norm))
        off = lang - 0.5
        f.append('[%s][e]xfade=transition=fade:duration=0.5:offset=%.3f[k_e]' % (letzt, off))
        letzt = 'k_e'; lang = off + 1.0
    cmd = ['ffmpeg', '-v', 'error', '-y'] + args + ['-filter_complex', ';'.join(f), '-map', '[%s]' % letzt,
           '-an', '-map_metadata', '-1', '-c:v', 'libx264', '-preset', 'slow', '-crf', str(crf), '-pix_fmt', 'yuv420p',
           '-profile:v', 'high', '-g', str(gop), '-keyint_min', str(gop), '-sc_threshold', '0', '-bf', '0',
           '-movflags', '+faststart', aus]
    subprocess.run(cmd, check=True)
    stamm = aus[:-4]
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', aus, '-frames:v', '1', '-c:v', 'libwebp', '-quality', '82', stamm + '-start.webp'], check=True)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-sseof', '-0.1', '-i', aus, '-update', '1', '-frames:v', '1', '-c:v', 'libwebp', '-quality', '82', stamm + '-ende.webp'], check=True)
    print(aus, '%.2f s' % dauer(aus), '%d KB' % (os.path.getsize(aus) // 1024))


def fahrt(bild, aus, von, bis, sek=3.0, groesse=(1920, 1080)):
    import math
    from PIL import Image
    A = Image.open(bild).convert('RGB')
    W, H = groesse
    n = max(2, int(round(sek * FPS)))
    (x0, y0, b0, h0), (x1, y1, b1, h1) = von, bis
    c0 = (x0 + b0 / 2, y0 + h0 / 2); c1 = (x1 + b1 / 2, y1 + h1 / 2)
    zoomt = abs(math.log(b1 / b0)) > 0.15
    def glatt(t): return t * t * (3 - 2 * t)
    tmp = tempfile.mkdtemp()
    for i in range(n):
        k = glatt(i / (n - 1))
        b = math.exp(math.log(b0) + (math.log(b1) - math.log(b0)) * k)
        # Beim Zoomen bleibt ein Punkt fest (wie eine Fahrt auf ihn zu), sonst gleichmässig seitwärts.
        f = (b0 - b) / (b0 - b1) if zoomt else k
        cx = c0[0] + (c1[0] - c0[0]) * f; cy = c0[1] + (c1[1] - c0[1]) * f
        b = min(b, A.width); h = min(b * H / W, A.height)
        l = max(0.0, min(cx - b / 2, A.width - b)); o = max(0.0, min(cy - h / 2, A.height - h))
        A.resize((W, H), Image.LANCZOS, box=(l, o, l + b, o + h)).save(os.path.join(tmp, '%04d.png' % i))
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-framerate', str(FPS), '-i', os.path.join(tmp, '%04d.png'),
                    '-c:v', 'libx264', '-crf', '12', '-preset', 'medium', '-pix_fmt', 'yuv420p', aus], check=True)
    shutil.rmtree(tmp)
    print(aus, n, 'Bilder')


def entsaettigen(ein, aus, von, bis, farbton=(12.0, 42.0)):
    import numpy as np
    from PIL import Image, ImageFilter
    W, H = groesse(ein)
    lies = subprocess.Popen(['ffmpeg', '-v', 'error', '-i', ein, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], stdout=subprocess.PIPE)
    schreib = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', '%dx%d' % (W, H),
                                '-framerate', str(FPS), '-i', '-', '-c:v', 'libx264', '-crf', '12', '-preset', 'medium',
                                '-pix_fmt', 'yuv420p', aus], stdin=subprocess.PIPE)
    def glatt(t): t = min(1.0, max(0.0, t)); return t * t * (3 - 2 * t)
    lo, hi = farbton
    n = 0
    while True:
        roh = lies.stdout.read(W * H * 3)
        if len(roh) < W * H * 3: break
        w = glatt((n - (von - 6)) / 6.0) * (1 - glatt((n - bis) / 6.0))
        if w > 0:
            a = np.frombuffer(roh, np.uint8).reshape(H, W, 3).astype(np.float32) / 255
            r, g, b = a[..., 0], a[..., 1], a[..., 2]
            mx = a.max(-1); mn = a.min(-1); d = mx - mn + 1e-6
            h = np.where(mx == r, ((g - b) / d) % 6, np.where(mx == g, (b - r) / d + 2, (r - g) / d + 4)) * 60
            s = d / (mx + 1e-6)
            m = (np.clip((h - (lo - 6)) / 6, 0, 1) * np.clip(((hi + 6) - h) / 6, 0, 1)
                 * np.clip((s - 0.18) / 0.12, 0, 1) * np.clip((mx - 0.12) / 0.1, 0, 1))
            m = np.asarray(Image.fromarray((m * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.5)), np.float32) / 255 * w
            y = 0.299 * r + 0.587 * g + 0.114 * b
            ziel = np.stack([y * 0.98, y, y * 1.03], -1)
            a = a * (1 - m[..., None]) + np.clip(ziel, 0, 1) * m[..., None]
            roh = (a * 255 + 0.5).astype(np.uint8).tobytes()
        schreib.stdin.write(roh)
        n += 1
    schreib.stdin.close(); schreib.wait(); lies.wait()
    print(aus, n, 'Bilder')


def rand(ein, aus, seite, weg, bis, zurueck, ziel=(1920, 1080)):
    from PIL import Image
    W, H = groesse(ein)
    Wa, Ha = ziel
    lies = subprocess.Popen(['ffmpeg', '-v', 'error', '-i', ein, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], stdout=subprocess.PIPE)
    schreib = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', '%dx%d' % (Wa, Ha),
                                '-framerate', str(FPS), '-i', '-', '-c:v', 'libx264', '-crf', '12', '-preset', 'medium',
                                '-pix_fmt', 'yuv420p', aus], stdin=subprocess.PIPE)
    def glatt(t): t = min(1.0, max(0.0, t)); return t * t * (3 - 2 * t)
    n = 0
    while True:
        roh = lies.stdout.read(W * H * 3)
        if len(roh) < W * H * 3: break
        k = 1.0 if n <= bis else 1.0 - glatt((n - bis) / float(max(1, zurueck - bis)))
        b = W - weg * k; h = b * H / W
        l = 0.0 if seite == 'rechts' else W - b
        o = (H - h) / 2
        bild = Image.frombytes('RGB', (W, H), roh).resize((Wa, Ha), Image.LANCZOS, box=(l, o, l + b, o + h))
        schreib.stdin.write(bild.tobytes())
        n += 1
    schreib.stdin.close(); schreib.wait(); lies.wait()
    print(aus, n, 'Bilder')


def zoom(ein, aus, punkte, mitte=(0.5, 0.5), mitte_ende=None, von=0, bis=None, tempo=1.0):
    from PIL import Image
    W, H = groesse(ein)
    pk = sorted(punkte)
    sa, sb = pk[0][1], pk[-1][1]
    def mitte_bei(s):
        if not mitte_ende or sb == sa: return mitte
        t = min(1.0, max(0.0, (s - sa) / (sb - sa)))
        return (mitte[0] + (mitte_ende[0] - mitte[0]) * t, mitte[1] + (mitte_ende[1] - mitte[1]) * t)
    def massstab(n):
        if n <= pk[0][0]: return pk[0][1]
        if n >= pk[-1][0]: return pk[-1][1]
        for (n0, s0, _, m0), (n1, s1, m1, _) in zip(pk, pk[1:]):
            if n0 <= n <= n1:
                h = float(n1 - n0); t = (n - n0) / h
                return ((2 * t ** 3 - 3 * t ** 2 + 1) * s0 + (t ** 3 - 2 * t ** 2 + t) * h * m0
                        + (-2 * t ** 3 + 3 * t ** 2) * s1 + (t ** 3 - t ** 2) * h * m1)
    lies = subprocess.Popen(['ffmpeg', '-v', 'error', '-i', ein] + (['-frames:v', str(bis + 1)] if bis is not None else [])
                            + ['-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], stdout=subprocess.PIPE)
    schreib = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', '%dx%d' % (W, H),
                                '-framerate', str(FPS), '-i', '-', '-c:v', 'libx264', '-crf', '12', '-preset', 'medium',
                                '-pix_fmt', 'yuv420p', aus], stdin=subprocess.PIPE)
    def quelle():
        n = 0
        while True:
            roh = lies.stdout.read(W * H * 3)
            if len(roh) < W * H * 3: return
            if bis is not None and n > bis: return
            if n >= von: yield roh
            n += 1
    smax = 1.0; raus = 0
    for j, roh in enumerate(quelle()):
        # mit --tempo steht jedes Bild tempo-mal so lang: Ausgabebild k zeigt das Bild von + floor(k / tempo)
        while int(raus / tempo + 1e-9) == j:
            n = von + raus
            s = max(1.0, massstab(n)); smax = max(smax, s)
            mx, my = mitte_bei(s)
            b, h = W / s, H / s
            l = min(max(mx * W - b / 2, 0.0), W - b); o = min(max(my * H - h / 2, 0.0), H - h)
            bild = Image.frombytes('RGB', (W, H), roh)
            if s > 1.0: bild = bild.resize((W, H), Image.LANCZOS, box=(l, o, l + b, o + h))
            schreib.stdin.write(bild.tobytes())
            raus += 1
    schreib.stdin.close(); schreib.wait(); lies.wait()
    print(aus, raus, 'Bilder, groesster Zoom %.3f' % smax)


def opt(a, name, std, typ=str):
    if name in a:
        i = a.index(name); v = typ(a[i + 1]); del a[i:i + 2]; return v
    return std


if __name__ == '__main__':
    a = sys.argv[1:]
    if not a: print(__doc__); sys.exit(1)
    was = a.pop(0)
    if was == 'wisch':
        sek = opt(a, '--sek', 4.0, float); zoom = opt(a, '--zoom', 1.05, float)
        wisch(a[0], a[1], a[2], sek, zoom)
    elif was == 'kette':
        breite = opt(a, '--breite', 1600, int); blende = opt(a, '--blende', 0.25, float)
        ende = opt(a, '--ende', None); crf = opt(a, '--crf', 23, int); zu = opt(a, '--zuschnitt', None); gop = opt(a, '--gop', 6, int)
        kette(a[0], a[1:], breite, blende, ende, crf, zu, gop)
    elif was == 'fahrt':
        sek = opt(a, '--sek', 3.0, float); gr = opt(a, '--groesse', '1920x1080')
        von = [float(v) for v in opt(a, '--von', '').split(',')]; bis = [float(v) for v in opt(a, '--bis', '').split(',')]
        fahrt(a[0], a[1], von, bis, sek, tuple(int(v) for v in gr.split('x')))
    elif was == 'entsaettigen':
        von = opt(a, '--von', 0, int); bis = opt(a, '--bis', 10 ** 6, int)
        ft = opt(a, '--farbton', '12-42'); lo, hi = [float(x) for x in ft.split('-')]
        entsaettigen(a[0], a[1], von, bis, (lo, hi))
    elif was == 'rand':
        rechts = opt(a, '--rechts', 0, int); links = opt(a, '--links', 0, int)
        bis = opt(a, '--bis', 0, int); zurueck = opt(a, '--zurueck', 0, int); gr = opt(a, '--groesse', '1920x1080')
        if bool(rechts) == bool(links) or zurueck <= bis: print(__doc__); sys.exit(1)
        rand(a[0], a[1], 'rechts' if rechts else 'links', rechts or links, bis, zurueck, tuple(int(v) for v in gr.split('x')))
    elif was == 'zoom':
        pt = opt(a, '--punkte', ''); mi = opt(a, '--mitte', '0.5,0.5'); me = opt(a, '--mitte-ende', None)
        von = opt(a, '--von', 0, int); bis = opt(a, '--bis', None, int); tempo = opt(a, '--tempo', 1.0, float)
        punkte = []
        for t in [x for x in pt.split(',') if x]:
            w = t.split(':'); m_in = float(w[2]) if len(w) > 2 else 0.0; m_out = float(w[3]) if len(w) > 3 else m_in
            punkte.append((int(w[0]), float(w[1]), m_in, m_out))
        if len(punkte) < 2 or len(a) != 2: print(__doc__); sys.exit(1)
        if tempo < 1.0: print(__doc__); sys.exit(1)
        zoom(a[0], a[1], punkte, tuple(float(v) for v in mi.split(',')),
             tuple(float(v) for v in me.split(',')) if me else None, von, bis, tempo)
    else:
        print(__doc__); sys.exit(1)
