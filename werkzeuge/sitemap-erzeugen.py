"""Erzeugt sitemap.xml.

website-neu (zwei Domains, R33 Unterseiten): python3 -I werkzeuge/sitemap-erzeugen.py website-neu
    Schreibt domains/aderapartner.ch/sitemap.xml und domains/aderaimmobilien.ch/sitemap.xml aus
    content/content.js: Startseite, eingeschaltete Unterseiten (/<adresse>/), Impressum, Datenschutz.
    Live kommt /sitemap.xml aus seite.php, immer nach dem Stand im Admin. Diese Dateien sind der
    Ersatz, falls PHP die Inhalte nicht lesen kann. Nach Änderungen an den Unterseiten neu erzeugen.

Alte Seite (website/): aus den HTML-Dateien (kanonische URL, lastmod = Dateidatum, Bilder der Projektseite).
Aufruf: venv/bin/python -I gen_sitemap.py <website-dir> <out-file>
"""
import datetime
import json
import os
import re
import sys
from xml.sax.saxutils import escape


# === R33 Unterseiten: website-neu, eine sitemap.xml pro Domain (wie seite.php, ohne lastmod) ===
def zwei_domains(root):
    text = open(os.path.join(root, 'content', 'content.js'), encoding='utf-8').read()
    m = re.search(r'=\s*(\{.*\})\s*;?\s*$', text, re.S)
    if not m:
        raise SystemExit('content/content.js: window.ADERA_CONTENT = {…}; nicht gefunden')
    inhalt = json.loads(m.group(1))
    einst = inhalt.get('einstellungen') or {}
    slug_ok = re.compile(r'^[a-z0-9]+(?:-[a-z0-9]+)*$')
    for key, feld, ordner, name in (('haustechnik', 'domainHaustechnik', 'aderapartner.ch', 'Adera Partner GmbH'),
                                    ('immobilien', 'domainImmobilien', 'aderaimmobilien.ch', 'Adera Immobilien AG')):
        dom = re.sub(r'^https?://|^www\.|/.*$', '', str(einst.get(feld) or ordner).strip().lower()) or ordner
        web = 'https://www.' + dom + '/'
        seiten = [s for s in (inhalt.get(key) or {}).get('seiten') or []
                  if isinstance(s, dict) and slug_ok.match(str(s.get('slug') or '')) and s.get('aktiv')]
        urls = [web] + [web + s['slug'] + '/' for s in seiten] + [web + 'impressum.html', web + 'datenschutz.html']
        zeilen = ['<?xml version="1.0" encoding="UTF-8"?>',
                  f'<!-- sitemap.xml für www.{dom} ({name}), nur Seiten dieser Firma.',
                  '     Live kommt /sitemap.xml aus seite.php (.htaccess, Regel 4), mit den im Admin eingeschalteten',
                  '     Unterseiten. Diese Datei ist der Ersatz, falls PHP die Inhalte nicht lesen kann.',
                  '     Neu erzeugen: python3 -I werkzeuge/sitemap-erzeugen.py website-neu',
                  f'     In der Google Search Console bei dieser Domain eintragen: {web}sitemap.xml -->',
                  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">']
        zeilen += [f'  <url><loc>{escape(u)}</loc></url>' for u in urls]
        zeilen.append('</urlset>')
        ziel = os.path.join(root, 'domains', ordner, 'sitemap.xml')
        open(ziel, 'w', encoding='utf-8').write('\n'.join(zeilen) + '\n')
        print('ok', ziel, len(urls), 'URLs')


if len(sys.argv) == 2:
    zwei_domains(sys.argv[1])
    sys.exit(0)
# === Ende R33 Unterseiten ===

import html5lib  # noqa: E402 (nur für die alte Seite)

ROOT, OUT = sys.argv[1], sys.argv[2]
NS = '{http://www.w3.org/1999/xhtml}'
SITE = 'https://www.aderapartner.ch/'
ORDER = ['index.html', 'heizung.html', 'lueftung.html', 'sanitaer.html', 'badumbau.html', 'planung.html', 'service.html', 'kostenrechner.html',
         'projekte.html', 'unternehmen.html', 'jobs.html', 'kontakt.html', 'impressum.html', 'datenschutz.html']

lines = ['<?xml version="1.0" encoding="UTF-8"?>',
         '<!-- sitemap.xml fuer www.aderapartner.ch: ins Hauptverzeichnis legen. Neue Seite = neuer <url>-Eintrag; '
         'nach groesseren Textaenderungen <lastmod> anpassen. Die 404-Seite gehoert nicht hinein. -->',
         '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">']
for p in ORDER:
    path = os.path.join(ROOT, p)
    doc = html5lib.parse(open(path, encoding='utf-8').read())
    canon = next((l.get('href') for l in doc.iter(f'{NS}link') if l.get('rel') == 'canonical'), None)
    if not canon:
        raise SystemExit('kein canonical in ' + p)
    robots = next((m.get('content') for m in doc.iter(f'{NS}meta') if m.get('name') == 'robots'), '') or ''
    if 'noindex' in robots:
        continue
    lastmod = datetime.date.fromtimestamp(os.path.getmtime(path)).isoformat()
    lines.append('  <url>')
    lines.append(f'    <loc>{escape(canon)}</loc>')
    lines.append(f'    <lastmod>{lastmod}</lastmod>')
    if p == 'projekte.html':
        seen = set()
        for a in doc.iter(f'{NS}a'):
            href = a.get('href') or ''
            if href.startswith('assets/img/') and href.endswith('.jpg') and href not in seen:
                seen.add(href)
                lines.append(f'    <image:image><image:loc>{SITE}{escape(href)}</image:loc></image:image>')
    lines.append('  </url>')
lines.append('</urlset>')
open(OUT, 'w', encoding='utf-8').write('\n'.join(lines) + '\n')
print('ok', OUT, sum(1 for l in lines if '<loc>' in l), 'URLs', sum(1 for l in lines if 'image:loc' in l), 'Bilder')
