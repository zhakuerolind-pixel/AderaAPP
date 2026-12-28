#!/usr/bin/env python3
"""Baut das Programm «Adera Website bearbeiten» (privates Claude-Artefakt) aus website-neu/.

Aufruf:  python3 -I werkzeuge/programm/bauen.py <website-neu> <ziel>

Im Programm:
  index.html          der Admin (admin/index.html), mit dem Speicher des Programms (programm/backend.js)
  startseite.html     die Startseite (index.html der Website)
  haustechnik.html, immobilien.html, impressum.html, datenschutz.html
  admin/, content/content.js, assets/ (nur was die Seiten und der Admin brauchen), programm/

Was auf dem Server nicht live geht (NICHT_LIVE in werkzeuge/live/veroeffentlichen.sh), kommt auch
nicht ins Programm. Ein Artefakt hat höchstens 512 Dateien, eine Datei höchstens 32 MB.
Am Schluss steht in <ziel>/../programm-dateien.json die Liste mit Grösse und Prüfsumme.
"""
import fnmatch
import hashlib
import json
import os
import re
import shutil
import subprocess
import sys

HIER = os.path.dirname(os.path.abspath(__file__))
MAX_DATEIEN = 512
MAX_GROESSE = 32 * 1024 * 1024
SEITEN = [('index.html', 'startseite.html'), ('haustechnik.html', 'haustechnik.html'), ('immobilien.html', 'immobilien.html'),
          ('impressum.html', 'impressum.html'), ('datenschutz.html', 'datenschutz.html')]
PROGRAMM_JS = ['speicher.js', 'backend.js', 'assistent.js', 'seite.js']
TITEL = 'Adera Website bearbeiten'
SUCHE = ('Programm zum Bearbeiten der Websites von Adera Partner GmbH (Haustechnik) und Adera Immobilien AG. '
         'Links die Bereiche mit Texten, Bildern und Einstellungen, rechts die Vorschau für Computer und Handy. '
         'Speichern mit Sicherungen, Bilder hochladen. Auch Admin, Redaktionssystem oder CMS genannt.')
IMG = re.compile(r'^(assets/img/.+)-(600|900|1200)\.jpg$')


def fehler(text):
    sys.exit('FEHLER: ' + text)


def ersetzen(text, alt, neu, wo):
    if text.count(alt) != 1:
        fehler('%s: «%s» kommt %d-mal vor, erwartet 1-mal' % (wo, alt[:70], text.count(alt)))
    return text.replace(alt, neu)


def nicht_live(repo):
    """Liste NICHT_LIVE aus werkzeuge/live/veroeffentlichen.sh (eine Quelle für beide)."""
    sh = open(os.path.join(HIER, '..', 'live', 'veroeffentlichen.sh'), encoding='utf-8').read()
    m = re.search(r'NICHT_LIVE=\((.*?)\)', sh, re.S)
    if not m:
        fehler('NICHT_LIVE in veroeffentlichen.sh nicht gefunden')
    return [t.strip("'\"") for t in m.group(1).split()]


def ausgeschlossen(pfad, muster):
    for m in muster:
        if any(c in m for c in '*?['):
            if fnmatch.fnmatch(pfad, m):
                return True
        elif pfad == m or pfad.startswith(m.rstrip('/') + '/'):
            return True
    return False


def inhalte_strings(repo):
    js = r'''
global.window = {}; require(process.argv[1]); const out = [];
(function walk(v) { if (typeof v === 'string') out.push(v); else if (v && typeof v === 'object') for (const k in v) { if (!Array.isArray(v)) out.push(k); walk(v[k]); } })(window.ADERA_CONTENT);
console.log(JSON.stringify(out));
'''
    return json.loads(subprocess.check_output(['node', '-e', js, os.path.join(repo, 'content', 'content.js')]))


def flug_handy(repo, site_js):
    """Kameraflüge (Liste FLUEGE in site.js): die Felder für das Handy (filmHandy, bildHandy, bildEndeHandy) jener Flüge,
    die einen Film für den Computer haben. Ebenso die Filme der Fotoseiten (<firma>.vollbild, vbFilmDaten in site.js):
    filmHandy und filmBildHandy, wo film und filmBild stehen. Zurück: (Pfade dieser Felder, alle übrigen Zeichenfolgen
    im Inhalt)."""
    m = re.search(r"var FLUEGE = \[([^\]]*)\];", site_js)
    if not m:
        fehler('FLUEGE in site.js nicht gefunden')
    fluege = re.findall(r"'([A-Za-z]+)'", m.group(1))
    js = r'''
global.window = {}; require(process.argv[1]); const F = JSON.parse(process.argv[2]);
const k = JSON.parse(JSON.stringify(window.ADERA_CONTENT)), handy = [], sonst = [];
for (const firma of Object.keys(k)) { const o = k[firma]; if (!o || typeof o !== 'object') continue;
  for (const f of F) { const R = o[f]; if (!R || typeof R !== 'object' || !String(R.film || '').trim()) continue;
    for (const x of ['filmHandy', 'bildHandy', 'bildEndeHandy']) { if (typeof R[x] === 'string' && R[x].trim()) handy.push(R[x].trim()); delete R[x]; } } }
(function vb(v) { if (!v || typeof v !== 'object') return;
  if (!Array.isArray(v) && String(v.film || '').trim() && String(v.filmBild || '').trim())
    for (const x of ['filmHandy', 'filmBildHandy']) { if (typeof v[x] === 'string' && v[x].trim()) handy.push(v[x].trim()); delete v[x]; }
  for (const key in v) vb(v[key]); })(Object.keys(k).map(f => k[f] && k[f].vollbild));
(function walk(v) { if (typeof v === 'string') sonst.push(v.trim()); else if (v && typeof v === 'object') for (const key in v) walk(v[key]); })(k);
console.log(JSON.stringify({ handy, sonst }));
'''
    r = json.loads(subprocess.check_output(['node', '-e', js, os.path.join(repo, 'content', 'content.js'), json.dumps(fluege)]))
    return set(r['handy']), set(r['sonst'])


def main():
    if len(sys.argv) != 3:
        fehler('Aufruf: bauen.py <website-neu> <ziel>')
    repo, ziel = (os.path.abspath(a) for a in sys.argv[1:3])
    if not os.path.isfile(os.path.join(repo, 'content', 'content.js')):
        fehler('kein website-neu-Ordner: ' + repo)
    muster = nicht_live(repo)

    # --- welche Dateien braucht es? ---
    kandidaten = [s for s in inhalte_strings(repo) if s.startswith('assets/')]
    seiten_html = {}
    for quelle, _ in SEITEN:
        h = open(os.path.join(repo, quelle), encoding='utf-8').read()
        # Runde 43: Im Programm keine grossen Fassungen (Grenze 512 Dateien): ohne groessen.js gilt in site.js die
        # leere Liste, die Seiten nehmen nur -600/-900/-1200 und die Filme für Computer und Handy wie bisher
        h = re.sub(r'<script src="assets/js/groessen\.js"( defer)?></script>\n?', '', h)
        # Preloads mit grossen Standbildern (…-gross.webp): nur das normale Standbild (href) bleibt
        h = re.sub(r' imagesrcset="[^"]*-gross\.webp[^"]*" imagesizes="[^"]*"', '', h)
        seiten_html[quelle] = h
        for wert in re.findall(r'(?:href|src|content)="([^"]+)"', h):
            if wert.startswith('assets/'):
                kandidaten.append(wert)
        # AVIF-Preloads fallen im Programm weg (siehe unten), ihre Bilder braucht es dort nicht
        for v in re.findall(r'imagesrcset="([^"]+)"', re.sub(r'<link rel="preload" as="image" type="image/avif"[^>]*>', '', h)):
            kandidaten += [w.strip().split()[0] for w in v.split(',') if w.strip().startswith('assets/')]
    site_js = open(os.path.join(repo, 'assets', 'js', 'site.js'), encoding='utf-8').read()
    kandidaten += re.findall(r'["\'](assets/[^"\'\s]+\.[a-z0-9]+)["\']', site_js)
    admin_js = open(os.path.join(repo, 'admin', 'admin.js'), encoding='utf-8').read()
    a = admin_js.index('var FOTOS = [')
    kandidaten += ['assets/img/%s-900.jpg' % n for n in re.findall(r"'([a-z0-9-]+)'", admin_js[a:admin_js.index('];', a)])]
    kandidaten.append('assets/icons')
    # Fotos, die site.js fest einsetzt (z.B. WAND_BILD), Pfad ohne Endung
    kandidaten += [g + '-900.jpg' for g in re.findall(r"=\s*'(assets/img/[^'.]+)'", site_js)]

    noetig, fehlt, weg = set(), set(), set()
    for k in kandidaten:
        k = k.split('#')[0].split('?')[0].rstrip('/')
        m = IMG.match(k)
        for p in ([m.group(1) + '-%s.jpg' % g for g in (600, 900, 1200)] if m else [k]):
            if ausgeschlossen(p, muster):
                weg.add(p)
                continue
            voll = os.path.join(repo, p)
            if os.path.isfile(voll):
                noetig.add(p)
            elif os.path.isdir(voll):
                for wurzel, _, dateien in os.walk(voll):
                    for d in dateien:
                        q = os.path.relpath(os.path.join(wurzel, d), repo).replace(os.sep, '/')
                        # Grosse App-Icons aus dem Manifest lädt im Programm (Seite im Rahmen) niemand: Grenze 512 Dateien
                        if re.match(r'assets/icons/.*icon-512\.png$', q):
                            continue
                        if not ausgeschlossen(q, muster) and not d.startswith('.'):
                            noetig.add(q)
            elif os.path.isfile(voll + '-960.webp'):   # Zeitlinse: Pfad ohne «-960.webp» und «-1600.webp»
                noetig |= {p + e for e in ('-960.webp', '-1600.webp') if os.path.isfile(voll + e)}
            elif not re.search(r'\{|\$', p):
                fehlt.add(p)
    # Bodenaufbau: site.js setzt -400/-600/-1000 selbst zusammen, also alle vorhandenen Grössen mitnehmen
    for p in [q for q in noetig if re.match(r'^assets/schichten/.+-\d{3,4}\.jpg$', q)]:
        b0 = re.sub(r'-\d{3,4}\.jpg$', '', os.path.basename(p)); d0 = os.path.dirname(p)
        noetig |= {d0 + '/' + f for f in os.listdir(os.path.join(repo, d0)) if re.match(re.escape(b0) + r'-\d{3,4}\.jpg$', f)}
    # Grundriss in 3D (leistungen.modell): site.js setzt zu -1600.webp die Grössen -960 und -2400 dazu
    for p in [q for q in noetig if re.match(r'^assets/wohnung/.+-1600\.webp$', q)]:
        noetig |= {q for q in (p[:-10] + '-960.webp', p[:-10] + '-2400.webp') if os.path.isfile(os.path.join(repo, q))}
    # Vorher – nachher: im Inhalt steht eine Grösse, site.js setzt die anderen dazu (vgQuelle), also alle mitnehmen
    for p in [q for q in noetig if re.match(r'^assets/vergleich/.+-\d{3,4}\.webp$', q)]:
        b0 = re.sub(r'-\d{3,4}\.webp$', '', os.path.basename(p)); d0 = os.path.dirname(p)
        noetig |= {d0 + '/' + f for f in os.listdir(os.path.join(repo, d0)) if re.match(re.escape(b0) + r'-\d{3,4}\.webp$', f)}
    # Grosse Fotos (Vollbild, vbImBild in site.js): zu assets/img/<name>-1920.webp gehören -600/-900/-1200.jpg im srcset
    for p in [q for q in noetig if re.match(r'^assets/img/.+-1920\.webp$', q)]:
        noetig |= {q for q in (p[:-10] + '-%s.jpg' % g for g in (600, 900, 1200)) if os.path.isfile(os.path.join(repo, q))}
    # Filme: im Programm nur die PC-Bilder (d/). Ohne «m» in film.json nimmt site.js auch am Handy d/. Grenze 512 Dateien.
    filme = sorted({m.group(1) for q in noetig for m in [re.match(r'^(assets/filme/[^/]+)/film\.json$', q)] if m})
    for f in filme:
        noetig = {q for q in noetig if not q.startswith(f + '/m/')}
    # Kameraflüge: im Programm nur die Fassung für den Computer (film, bild, bildEnde). site.js lässt dort die Felder für das
    # Handy weg (W.ADERA_PROGRAMM, siehe unten), am Handy steht dann der Film für den Computer im Rahmen 4:5. Grenze 512 Dateien.
    # Ebenso die Filme der Fotoseiten (vollbild): am Handy der Film für den Computer, mittig zugeschnitten.
    handy, sonst = flug_handy(repo, site_js)
    handy = {q for q in handy if q not in sonst and q not in site_js and not any(q in t for t in seiten_html.values())}
    noetig -= handy
    fehlt -= handy
    for p in ('content/content.js', 'assets/css/site.css', 'admin/admin.js', 'admin/admin.css', 'favicon.ico'):
        noetig.add(p)
    for h in seiten_html.values():
        for s in re.findall(r'<script src="([^"]+)"', h):
            noetig.add(s)
    # Dateien aus den Stildateien (url(...), z.B. Schriften in @font-face), relativ zur Stildatei
    for c in sorted(q for q in noetig if q.endswith('.css')):
        for u in re.findall(r'url\(\s*["\']?([^"\')]+)["\']?\s*\)', open(os.path.join(repo, c), encoding='utf-8').read()):
            if u.startswith(('data:', 'http:', 'https:', '#', '%23', '/')):
                continue
            q = os.path.normpath(os.path.join(os.path.dirname(c), u.split('#')[0].split('?')[0])).replace(os.sep, '/')
            if ausgeschlossen(q, muster):
                weg.add(q)
            elif os.path.isfile(os.path.join(repo, q)):
                noetig.add(q)
            else:
                fehlt.add(q)

    # --- Ziel neu füllen (den Ordner selbst behalten, falls ein Testserver darin läuft) ---
    os.makedirs(ziel, exist_ok=True)
    for name in os.listdir(ziel):
        q = os.path.join(ziel, name)
        shutil.rmtree(q) if os.path.isdir(q) and not os.path.islink(q) else os.remove(q)

    def schreiben(pfad, text):
        d = os.path.join(ziel, pfad)
        os.makedirs(os.path.dirname(d), exist_ok=True)
        open(d, 'w', encoding='utf-8').write(text)

    for p in sorted(noetig):
        if p in ('assets/js/site.js', 'admin/admin.js'):
            continue
        d = os.path.join(ziel, p)
        os.makedirs(os.path.dirname(d), exist_ok=True)
        shutil.copyfile(os.path.join(repo, p), d)   # kopieren, nie verlinken (Artefakte lehnen Hardlinks ab)

    for f in filme:
        fj = json.load(open(os.path.join(repo, f, 'film.json'), encoding='utf-8'))
        fj.pop('m', None)
        schreiben(f + '/film.json', json.dumps(fj, ensure_ascii=False))
    # site.js: Startseite heisst startseite.html; im Programm keine Inhalte aus dem Browser-Speicher
    s = ersetzen(site_js, "(LIVE.home ? './' : 'index.html')", "(LIVE.home ? './' : 'startseite.html')", 'site.js')
    s = ersetzen(s, 'if (DEMO && !PREVIEW) {', 'if (DEMO && !PREVIEW && !W.ADERA_PROGRAMM) {', 'site.js')
    s = ersetzen(s, "  function rundgang(co, R, id, o) {\n    o = o || {};\n",
                 "  function rundgang(co, R, id, o) {\n    o = o || {};\n"
                 "    /* Programm: Die Handy-Fassungen der Flüge fehlen dort (Grenze 512 Dateien), am Handy gilt die Fassung für den Computer */\n"
                 "    if (W.ADERA_PROGRAMM && R && typeof R === 'object' && String(R.film || '').trim()) {\n"
                 "      var R0 = R; R = {}; for (var k0 in R0) R[k0] = R0[k0];\n"
                 "      R.filmHandy = R.bildHandy = R.bildEndeHandy = '';\n"
                 "    }\n", 'site.js')
    s = ersetzen(s, "    if (!qh || !bh) qh = bh = '';",
                 "    if (W.ADERA_PROGRAMM) qh = bh = '';   /* Programm: ohne die Handy-Fassungen (Grenze 512 Dateien) */\n"
                 "    if (!qh || !bh) qh = bh = '';", 'site.js')
    schreiben('assets/js/site.js', s)
    noetig.add('assets/js/site.js')
    # admin.js: fehlt ein Bild im Programm (z.B. die Handy-Fassung eines Flugs), steht das Symbol statt eines kaputten Bilds
    a = ersetzen(admin_js, "alt: '', style: /\\.svg$/i.test(v) ? 'object-fit:contain;padding:8px;background:#fff' : null });",
                 "alt: '', style: /\\.svg$/i.test(v) ? 'object-fit:contain;padding:8px;background:#fff' : null, "
                 "onerror: function () { if (this.parentNode) this.parentNode.replaceChild(h('div', { class: 'med__img', html: ic('image'), "
                 "title: 'Vorschau im Programm nicht verfügbar' }), this); } });", 'admin.js')
    schreiben('admin/admin.js', a)

    # Seiten: Vorschau-Modus (DEMO), site.js erst nach den gespeicherten Inhalten
    for quelle, name in SEITEN:
        h = seiten_html[quelle]
        h = re.sub(r'<link rel="preload" as="image" type="image/avif"[^>]*>\n?', '', h)   # DEMO zeigt JPEG, nicht AVIF
        # Firmenseiten laden die Skripte mit defer (R33), die übrigen Seiten ohne: gleiche Art für die Programm-Skripte
        k = re.search(r'<script src="content/content\.js"( defer)?></script>', h)
        if not k:
            fehler(quelle + ': <script src="content/content.js"> fehlt')
        h = ersetzen(h, k.group(0), '<script>window.ADERA_DEMO = true;</script>\n' + k.group(0), quelle)
        sj = re.search(r'<script src="assets/js/site\.js"( defer)?></script>', h)
        if not sj:
            fehler(quelle + ': <script src="assets/js/site.js"> fehlt')
        d = sj.group(1) or ''
        # feinschliff.js prüft beim Laden, ob site.js schon lief (W.AderaSite), sonst tut es nichts (keine Töne, kein Fuss).
        # Im Programm startet seite.js site.js erst nach dem Speicher: feinschliff.js lädt darum seite.js danach (data-danach).
        fs = re.search(r'<script src="assets/js/feinschliff\.js"( defer)?></script>\n?', h)
        danach = ''
        if fs:
            h = ersetzen(h, fs.group(0), '', quelle)
            danach = ' data-danach="assets/js/feinschliff.js"'
        h = ersetzen(h, sj.group(0), '<script src="programm/speicher.js"%s></script>\n<script src="programm/seite.js"%s%s></script>' % (d, danach, d), quelle)
        schreiben(name, h)
        noetig.add(name)
    noetig.discard('index.html')

    # Admin als Einstieg (index.html)
    h = open(os.path.join(repo, 'admin', 'index.html'), encoding='utf-8').read()
    h = ersetzen(h, '<title>Admin – Adera Website</title>',
                 '<title>%s</title>\n<meta name="claude:search" content="%s">' % (TITEL, SUCHE), 'admin/index.html')
    h = ersetzen(h, 'href="../favicon.ico"', 'href="favicon.ico"', 'admin/index.html')
    h = ersetzen(h, 'href="admin.css"', 'href="admin/admin.css"', 'admin/index.html')
    h = ersetzen(h, '<script src="../content/content.js"></script>',
                 '<script src="content/content.js"></script>\n<script src="programm/fotos.js"></script>\n'
                 '<script src="programm/speicher.js"></script>\n<script src="programm/backend.js"></script>\n'
                 '<script src="programm/assistent.js"></script>', 'admin/index.html')
    h = ersetzen(h, '<script src="admin.js"></script>', '<script src="admin/admin.js"></script>', 'admin/index.html')
    h = ersetzen(h, 'Admin wird geladen …', 'Programm wird geladen …', 'admin/index.html')
    schreiben('index.html', h)
    noetig.add('index.html')

    # Programm-Dateien und Liste der mitgelieferten Fotos (für «Bilder & Dateien»)
    for n in PROGRAMM_JS:
        schreiben('programm/' + n, open(os.path.join(HIER, n), encoding='utf-8').read())
        noetig.add('programm/' + n)
    fotos = [{'url': p, 'groesse': os.path.getsize(os.path.join(ziel, p))}
             for p in sorted(noetig) if re.match(r'^assets/img/.+-900\.jpg$', p)]
    # Alle Dateien unter assets/, die im Programm liegen: Der Admin lädt Vorschaubilder nur von diesen (backend.js hatDatei),
    # die übrigen (z.B. die Fassungen fürs Handy, NICHT_LIVE) zeigt er als Symbol statt als kaputtes Bild. Keine neue Datei.
    dabei = sorted(p for p in noetig if p.startswith('assets/'))
    schreiben('programm/fotos.js', '/* vom Bauskript (werkzeuge/programm/bauen.py) */\nwindow.ADERA_PROGRAMM_FOTOS = '
              + json.dumps(fotos, ensure_ascii=False) + ';\nwindow.ADERA_PROGRAMM_DATEIEN = '
              + json.dumps(dabei, ensure_ascii=False, separators=(',', ':')) + ';\n')
    noetig.add('programm/fotos.js')

    # --- prüfen und Liste schreiben ---
    liste, summe = [], 0
    for wurzel, _, dateien in os.walk(ziel):
        for d in dateien:
            voll = os.path.join(wurzel, d)
            p = os.path.relpath(voll, ziel).replace(os.sep, '/')
            g = os.path.getsize(voll)
            if g > MAX_GROESSE:
                fehler('%s ist grösser als 32 MB' % p)
            summe += g
            liste.append({'path': p, 'size': g, 'sha256': hashlib.sha256(open(voll, 'rb').read()).hexdigest()})
    liste.sort(key=lambda x: x['path'])
    if len(liste) > MAX_DATEIEN:
        fehler('%d Dateien, erlaubt sind %d' % (len(liste), MAX_DATEIEN))
    json.dump({'files': liste}, open(os.path.join(os.path.dirname(ziel), 'programm-dateien.json'), 'w'), indent=1)
    print('Programm gebaut: %d Dateien, %.1f MB' % (len(liste), summe / 1048576))
    if weg:
        print('Nicht im Programm (NICHT_LIVE): %d Verweise' % len(weg))
    if fehlt:
        print('Fehlen im Repo: ' + ', '.join(sorted(fehlt)))


if __name__ == '__main__':
    main()
