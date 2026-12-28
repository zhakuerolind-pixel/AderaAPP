# Runde 43, Lüftungsflug: verfolgt die Zone mit der Schablonen-Schrift auf der Schalung von Bild zu Bild
# (Homographien in homographien.json, Bezug Bild 184). Danach retusche.py <quelle.mp4> <ziel.mp4>.
# Quelle war die hochgerechnete Fassung 2560 x 1440 (276 Bilder); den Pfad in src anpassen.
# Homographien Bild 184 -> i für 60..214: direkt, wo genug Treffer, sonst über die Nachbarbilder verkettet.
import cv2, numpy as np, json
src = '../hoch/roh/rundgang_lueftung.mp4'
REF, VON, BIS = 184, 60, 214
c = cv2.VideoCapture(src); c.set(cv2.CAP_PROP_POS_FRAMES, VON); F = {}
for i in range(VON, BIS + 1):
    ok, f = c.read(); F[i] = cv2.resize(f, None, fx=0.5, fy=0.5, interpolation=cv2.INTER_AREA)
sift = cv2.SIFT_create(6000); bf = cv2.BFMatcher()
M = {}
for i, f in F.items():
    hsv = cv2.cvtColor(f, cv2.COLOR_BGR2HSV)
    blau = ((hsv[..., 0] >= 90) & (hsv[..., 0] <= 112) & (hsv[..., 1] > 90)).astype(np.uint8)
    m = (cv2.dilate(blau, np.ones((15, 15), np.uint8)) == 0).astype(np.uint8) * 255
    M[i] = sift.detectAndCompute(cv2.cvtColor(f, cv2.COLOR_BGR2GRAY), m)
def hom(a, b):
    ka, da = M[a]; kb, db = M[b]
    if da is None or db is None: return None, 0
    m = [x for x, y in bf.knnMatch(da, db, k=2) if x.distance < 0.75 * y.distance]
    if len(m) < 12: return None, 0
    p1 = np.float32([ka[x.queryIdx].pt for x in m]) * 2; p2 = np.float32([kb[x.trainIdx].pt for x in m]) * 2
    H, inl = cv2.findHomography(p1, p2, cv2.RANSAC, 4.0)
    return H, int(inl.sum()) if inl is not None else 0
erg = {REF: np.eye(3)}
for i in range(REF + 1, BIS + 1):
    H, n = hom(REF, i)
    if H is None or n < 40:
        Hs, ns = hom(i - 1, i)
        if Hs is None or ns < 25: print('Kette reisst bei', i, ns); break
        H = Hs @ erg[i - 1]; art = 'kette %d' % ns
    else: art = 'direkt %d' % n
    erg[i] = H; print(i, art)
for i in range(REF - 1, VON - 1, -1):
    H, n = hom(REF, i)
    if H is None or n < 40:
        Hs, ns = hom(i + 1, i)
        if Hs is None or ns < 25: print('Kette reisst bei', i, ns); break
        H = Hs @ erg[i + 1]; art = 'kette %d' % ns
    else: art = 'direkt %d' % n
    erg[i] = H
    if i % 10 == 0: print(i, art)
json.dump({str(k): v.tolist() for k, v in erg.items()}, open('homographien.json', 'w'))
print('fertig', min(erg), max(erg))
