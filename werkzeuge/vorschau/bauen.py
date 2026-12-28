#!/usr/bin/env python3
# Baut die zwei Vorschau-Ordner (h = «Adera Partner GmbH – Vorschau», i = «Adera Immobilien AG – Vorschau») aus website-neu.
# Aufruf: python3 -I werkzeuge/vorschau/bauen.py <website-neu> <ziel> <h-liste.json> <i-liste.json>
#   h-liste.json / i-liste.json: die Antwort von list_files des jeweiligen Artefakts (JSON mit "files").
# Nimmt nur, was die Seite braucht: ohne NICHT_LIVE, ohne AVIF (die Vorschau zeigt JPEG), ohne .ico und PDF
# (sonst sperrt claude.ai das Teilen nach aussen), content.js mit firma.profilPdf leer.
# Vergleicht mit dem Stand online und schreibt <ziel>/<k>-neu.json (für publish_files) und <k>-weg.json (für remove).
# Danach prüfen: NODE_PATH=$(npm root -g) node werkzeuge/vorschau/pruefen.js <ziel>
import fnmatch, hashlib, json, os, re, shutil, subprocess, sys

if len(sys.argv) != 5:
    sys.exit('Aufruf: bauen.py <website-neu> <ziel> <h-liste.json> <i-liste.json>')
REPO, OUT, H_LISTE, I_LISTE = (os.path.abspath(a) for a in sys.argv[1:5])
SLUG = {'h': '3a2fd28a-9d96-4d78-9027-43fc0b908b8a', 'i': '423bdc8c-128f-49c9-9b37-5307ea20947e'}
IMG = re.compile(r'^(assets/img/.+)-(600|900|1200)\.(jpg|avif)$')
sh = open(os.path.join(REPO, '..', 'werkzeuge', 'live', 'veroeffentlichen.sh'), encoding='utf-8').read()
NICHT_LIVE = [t.strip("'\"") for t in re.search(r'NICHT_LIVE=\((.*?)\)', sh, re.S).group(1).split()]


def aus(p):
    if p.endswith(('.avif', '.ico', '.pdf')) or p.startswith('assets/downloads/'):
        return True
    for m in NICHT_LIVE:
        if any(c in m for c in '*?['):
            if fnmatch.fnmatch(p, m):
                return True
        elif p == m or p.startswith(m.rstrip('/') + '/'):
            return True
    return False


js = r'''global.window = {}; require(process.argv[1]); const C = window.ADERA_CONTENT, out = {}, ohne = {};
function walk(v, a) { if (typeof v === 'string') a.push(v); else if (v && typeof v === 'object') for (const k in v) walk(v[k], a); }
for (const k of Object.keys(C)) { out[k] = []; walk(C[k], out[k]); }
/* Runde 39: Steht der Zeitraffer (story.zeitraffer, wie zeitrafferKapitel() in site.js), zeichnet site.js story() nicht,
   dann braucht die Vorschau die Bildfolgen der Kapitel (story.kapitel[i].film, je über 150 Bilder) nicht */
for (const k of Object.keys(C)) {
  const s = C[k] && C[k].story, Z = (s && s.zeitraffer) || {};
  if (!s || !s.aktiv || !Z.aktiv || !(String(Z.film || '').trim() || String(Z.filmHandy || '').trim())) continue;
  const K = (s.kapitel || []).filter(x => x && x.aktiv !== false && (x.phasen || []).filter(p => p && p.bild).length > 1), n = String(Z.kapitel || '').trim();
  if (!K.some(x => (n && String(x.name || '').trim() === n) || /zeitraffer/i.test(String(x.hinweis || '') + ' ' + String(x.film || '')))) continue;
  ohne[k] = (s.kapitel || []).map(x => String((x && x.film) || '').trim().replace(/\/+$/, '')).filter(Boolean);
}
console.log(JSON.stringify({ teile: out, ohneStory: ohne }));'''
_D = json.loads(subprocess.check_output(['node', '-e', js, os.path.join(REPO, 'content', 'content.js')]))
TEILE, OHNE_STORY = _D['teile'], _D['ohneStory']
SITE = open(os.path.join(REPO, 'assets', 'js', 'site.js'), encoding='utf-8').read()
_G = os.path.join(REPO, 'assets', 'js', 'groessen.js')   # Runde 43, werkzeuge/fotos/groessen.py
# Eine Version eines Artefakts darf höchstens 256 MiB haben. Die Vorschau Haustechnik hätte mit allen grossen Filmen
# 258 MiB, darum fehlen dort die grossen Fassungen der Flüge, die nur auf Unterseiten stehen (Planung, Lüftung); ihre
# groessen.js nennt sie nicht. Auf der Website sind sie dabei.
OHNE_GROSS = {'h': {'assets/rundgang/plan.mp4', 'assets/rundgang/lueftung.mp4'}, 'i': set()}
GROESSEN = json.loads(re.search(r'=\s*(\{.*\})\s*;', open(_G, encoding='utf-8').read(), re.S).group(1)) if os.path.isfile(_G) else {}
BANNER = ('<div style="background:#fff3b0;color:#5c4400;font:14px/1.4 Arial,sans-serif;padding:9px 16px;text-align:center">'
          '<b>Vorschau, noch nicht online.</b> Das Formular sendet hier nichts. Admin: <a href="admin/index.html" style="color:#5c4400">admin/</a></div>\n')


def vorschau_html(name):
    h = open(os.path.join(REPO, name), encoding='utf-8').read()
    h = re.sub(r'<link rel="preload" as="image" type="image/avif"[^>]*>\n?', '', h)
    h = re.sub(r'<link rel="icon" href="[^"]+\.ico"[^>]*>\n?', '', h)   # .ico ist in der Vorschau nicht dabei
    m = re.search(r'<body[^>]*>\n?', h)
    assert m, name
    h = h[:m.end()] + BANNER + h[m.end():]
    k = '<script src="content/content.js"></script>'
    assert h.count(k) == 1, name
    return h.replace(k, '<script>window.ADERA_DEMO = true;</script>\n' + k)


def content_vorschau():
    t = open(os.path.join(REPO, 'content', 'content.js'), encoding='utf-8').read()
    t2, n = re.subn(r'("profilPdf": )"[^"]*"', r'\1""', t)
    assert n >= 1, 'profilPdf nicht gefunden'
    return t2


FREMD = {'h': ('immobilien', 'haus3d', 'planhaus', '/immo-', 'wuerenlingen', 'klingnau', 'zeitlinse', 'wohnung/'),
         'i': ('partner', 'haustechnik', 'suissetec', 'lehrbetrieb', 'durchblick', '/ht-', 'schichten/')}


def bauen(key, firma, seite):
    kand = []
    for teil, werte in TEILE.items():
        if teil == 'start' or (teil in ('haustechnik', 'immobilien') and teil != firma):
            continue
        kand += [w for w in werte if w.startswith('assets/')]
    dom = 'aderapartner.ch' if key == 'h' else 'aderaimmobilien.ch'
    for name in (seite, 'domains/%s/impressum.html' % dom, 'domains/%s/datenschutz.html' % dom):
        h = open(os.path.join(REPO, name), encoding='utf-8').read()
        h = re.sub(r'<link rel="preload" as="image" type="image/avif"[^>]*>', '', h)
        kand += [w for w in re.findall(r'(?:href|src|content)="([^"]+)"', h) if w.startswith('assets/')]
        kand += [w.strip().split()[0] for v in re.findall(r'imagesrcset="([^"]+)"', h) for w in v.split(',') if w.strip().startswith('assets/')]
    kand += re.findall(r'["\'](assets/[^"\'\s]+\.[a-z0-9]+)["\']', SITE)
    for g in (re.findall(r"=\s*'(assets/img/[^'.]+)'", SITE) if key == 'h' else []):   # Fotos, die site.js fest einsetzt (WAND_BILD …)
        kand.append(g + '-900.jpg')
    noetig, fehlt = set(), set()
    for k in kand:
        k = k.split('#')[0].split('?')[0].rstrip('/')
        if any(f in k for f in FREMD[key]):
            continue
        if any(k == f or k.startswith(f + '/') for f in OHNE_STORY.get(firma, [])):   # Bildfolgen von story(), siehe oben
            continue
        m = IMG.match(k)
        for p in ([m.group(1) + '-%s.jpg' % g for g in (600, 900, 1200)] if m else [k]):
            if aus(p):
                continue
            v = os.path.join(REPO, p)
            if os.path.isfile(v):
                noetig.add(p)
            elif os.path.isdir(v):
                for w, _, ds in os.walk(v):
                    for d in ds:
                        q = os.path.relpath(os.path.join(w, d), REPO).replace(os.sep, '/')
                        if not aus(q) and not d.startswith('.'):
                            noetig.add(q)
            elif os.path.isfile(v + '-960.webp'):   # Zeitlinse: Grundname ohne Endung
                noetig |= {p + e for e in ('-960.webp', '-1600.webp') if os.path.isfile(v + e)}
            elif not re.search(r'\{|\$', p):
                fehlt.add(p)
    # Bodenaufbau: site.js setzt die Grössen selbst zusammen, also alle vorhandenen JPEG-Grössen mitnehmen
    for p in [q for q in noetig if re.match(r'^assets/schichten/.+-\d{3,4}\.jpg$', q)]:
        b0 = re.sub(r'-\d{3,4}\.jpg$', '', os.path.basename(p)); d0 = os.path.dirname(p)
        noetig |= {d0 + '/' + f for f in os.listdir(os.path.join(REPO, d0)) if re.match(re.escape(b0) + r'-\d{3,4}\.jpg$', f)}
    # Grundriss in 3D (leistungen.modell): site.js setzt zu -1600.webp die Grössen -960 und -2400 dazu
    for p in [q for q in noetig if re.match(r'^assets/wohnung/.+-1600\.webp$', q)]:
        noetig |= {q for q in (p[:-10] + '-960.webp', p[:-10] + '-2400.webp') if os.path.isfile(os.path.join(REPO, q))}
    # Vorher – nachher: site.js setzt die Grössen dazu (vgQuelle), also alle mitnehmen
    for p in [q for q in noetig if re.match(r'^assets/vergleich/.+-\d{3,4}\.webp$', q)]:
        b0 = re.sub(r'(-hoch)?-\d{3,4}\.webp$', '', os.path.basename(p)); d0 = os.path.dirname(p)
        noetig |= {d0 + '/' + f for f in os.listdir(os.path.join(REPO, d0)) if re.match(re.escape(b0) + r'(-hoch)?-\d{3,4}\.webp$', f)}
    # Grosse Fotos (Vollbild, vbImBild in site.js): zu assets/img/<name>-1920.webp gehören -600/-900/-1200.jpg im srcset
    for p in [q for q in noetig if re.match(r'^assets/img/.+-1920\.webp$', q)]:
        noetig |= {q for q in (p[:-10] + '-%s.jpg' % g for g in (600, 900, 1200)) if os.path.isfile(os.path.join(REPO, q))}
    # Runde 43: grosse Fassungen aus assets/js/groessen.js (ohne AVIF, die Vorschau zeigt JPEG): Fotos, Filme, Standbilder
    for p in list(noetig):
        m = re.match(r'^(assets/img/.+)-(600|900|1200|1920)\.(jpg|webp)$', p)
        if m and m.group(1) in GROESSEN.get('jpg', {}):
            noetig |= {m.group(1) + '-%d.jpg' % w for w in GROESSEN['jpg'][m.group(1)]}
        st = re.sub(r'(-\d{3,4})?\.webp$', '', p)
        if p.endswith('.webp') and st in GROESSEN.get('webp', {}):
            noetig |= {st + '-%d.webp' % w for w in GROESSEN['webp'][st]}
        if p in GROESSEN.get('filme', {}) and p not in OHNE_GROSS.get(key, ()):
            noetig.add(GROESSEN['filme'][p])
        if p in GROESSEN.get('standbilder', {}):
            noetig.add(GROESSEN['standbilder'][p][1])
    h = open(os.path.join(REPO, seite), encoding='utf-8').read()
    for s in re.findall(r'<script src="([^"]+)"', h):
        noetig.add(s)
    for css in [q for q in noetig if q.endswith('.css')] + ['assets/css/site.css']:   # Schriften und Bilder aus den Stildateien
        for u in re.findall(r'url\(["\']?([^"\')]+)["\']?\)', open(os.path.join(REPO, css), encoding='utf-8').read()):
            if u.startswith(('data:', '%23', '#')):
                continue
            q = os.path.normpath(os.path.join(os.path.dirname(css), u)).replace(os.sep, '/')
            if aus(q):
                continue
            if os.path.isfile(os.path.join(REPO, q)):
                noetig.add(q)
            else:
                fehlt.add(q)
    for mf in [q for q in noetig if q.endswith('.webmanifest')]:   # Icons aus dem Manifest
        for src in re.findall(r'"src"\s*:\s*"([^"]+)"', open(os.path.join(REPO, mf), encoding='utf-8').read()):
            q = os.path.normpath(os.path.join(os.path.dirname(mf), src)).replace(os.sep, '/')
            if os.path.isfile(os.path.join(REPO, q)):
                noetig.add(q)
            else:
                fehlt.add(q)
    noetig |= {'admin/index.html', 'admin/admin.js', 'admin/admin.css'}
    # Der Admin zeigt beim Öffnen die Startseite: deren Fotos (beide Firmen) mitnehmen, sonst fehlen dort die Vorschaubilder
    for w in TEILE.get('start', []):
        m = IMG.match(w.split('?')[0])
        if m:
            noetig |= {m.group(1) + '-%s.jpg' % g for g in (600, 900, 1200) if os.path.isfile(os.path.join(REPO, m.group(1) + '-%s.jpg' % g))}
    ziel = os.path.join(OUT, key)
    shutil.rmtree(ziel, ignore_errors=True)
    for p in sorted(noetig):
        d = os.path.join(ziel, p)
        os.makedirs(os.path.dirname(d), exist_ok=True)
        shutil.copyfile(os.path.join(REPO, p), d)   # kopieren, nie verlinken
    os.makedirs(os.path.join(ziel, 'content'), exist_ok=True)
    open(os.path.join(ziel, 'content', 'content.js'), 'w', encoding='utf-8').write(content_vorschau())
    for name, als in ((seite, 'index.html'), (seite, seite), ('domains/%s/impressum.html' % dom, 'impressum.html'),
                      ('domains/%s/datenschutz.html' % dom, 'datenschutz.html')):
        open(os.path.join(ziel, als), 'w', encoding='utf-8').write(vorschau_html(name))
    gz = os.path.join(ziel, 'assets', 'js', 'groessen.js')
    if OHNE_GROSS.get(key) and os.path.isfile(gz):
        d = dict(GROESSEN, filme={k: v for k, v in GROESSEN.get('filme', {}).items() if k not in OHNE_GROSS[key]})
        open(gz, 'w', encoding='utf-8').write('/* Vorschau: ohne die grossen Fassungen von ' + ', '.join(sorted(OHNE_GROSS[key])) +
                                         ' (höchstens 256 MiB pro Artefakt) */\nwindow.ADERA_GROESSEN = ' + json.dumps(d, ensure_ascii=False) + ';\n')
    liste = []
    for w, _, ds in os.walk(ziel):
        for d in ds:
            v = os.path.join(w, d); p = os.path.relpath(v, ziel).replace(os.sep, '/')
            liste.append({'as': p, 'path': v, 'sha256': hashlib.sha256(open(v, 'rb').read()).hexdigest(), 'size': os.path.getsize(v)})
    liste.sort(key=lambda x: x['as'])
    summe = sum(x['size'] for x in liste)
    print(key, len(liste), 'Dateien', round(summe / 1e6, 1), 'MB', 'fehlt:', sorted(fehlt))
    if summe > 250 * 2**20:
        print('  ACHTUNG:', round(summe / 2**20, 1), 'MiB, ein Artefakt darf höchstens 256 MiB haben (OHNE_GROSS erweitern)')
    return liste


for key, firma, seite in (('h', 'haustechnik', 'haustechnik.html'), ('i', 'immobilien', 'immobilien.html')):
    liste = bauen(key, firma, seite)
    alt_d = json.load(open(H_LISTE if key == 'h' else I_LISTE, encoding='utf-8'))
    if isinstance(alt_d, list):   # nur die Dateiliste (z.B. [] für einen ganz neuen Stand)
        alt_d = {'files': alt_d}
    assert alt_d.get('slug') in (None, SLUG[key]), 'Liste gehört nicht zu ' + key
    alt = {f['path']: f.get('sha256') for f in alt_d['files']}
    neu = [x for x in liste if alt.get(x['as']) != x['sha256']]
    weg = sorted(set(alt) - set(x['as'] for x in liste))
    json.dump([{'as': x['as'], 'path': x['path']} for x in neu], open(os.path.join(OUT, key + '-neu.json'), 'w'), indent=0)
    json.dump(weg, open(os.path.join(OUT, key + '-weg.json'), 'w'), indent=0)
    gross = sum(x['size'] for x in neu)
    print('  online', alt_d.get('version'), len(alt), '| neu/geändert', len(neu), round(gross / 1e6, 1), 'MB | weg', len(weg))
    print('  neu:', [x['as'] for x in neu if '/filme/' not in x['as']][:80])
    print('  weg:', weg[:80])
