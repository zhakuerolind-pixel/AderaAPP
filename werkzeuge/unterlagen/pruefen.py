#!/usr/bin/env python3
"""Prüft die gedruckten PDFs, setzt die Dokumentangaben und legt sie mit Vorschaubildern im Ergebnisordner ab.

Aufruf: python3 -I pruefen.py <aus-ordner> <html-ordner> <ergebnis-ordner>
Prüft: Seitengrösse, Schriften (nur Arial, eingebettet), Bilder (Auflösung, keine EXIF/XMP/GPS), Text (ss statt ß,
Anführungszeichen, keine Werbefloskeln, keine Namen von Personen, keine Angaben der anderen Firma), QR-Codes (lesbar,
richtige Adresse, auch klein gerendert), Bautafeln ohne Rasterbilder, Dateigrösse unter 5 MB.
"""
import json
import re
import subprocess
import sys
from pathlib import Path

import pymupdf
import zxingcpp
from PIL import Image

AUS, HTMLDIR, ZIEL = (Path(x) for x in sys.argv[1:4])
VORSCHAU = ZIEL / 'vorschau'
VORSCHAU.mkdir(parents=True, exist_ok=True)

P_QR = 'https://www.aderapartner.ch/#kontakt'
I_QR = 'https://www.aderaimmobilien.ch/#kontakt'
DOKS = {
    'adera-partner-firmenprofil': dict(firma='Adera Partner GmbH', art='partner', qr=P_QR, seiten=4, a4=True,
                                       thema='Firmenprofil: Heizung, Lüftung, Sanitär, Planung und Service',
                                       stich='Adera Partner GmbH, Haustechnik, Heizung, Lüftung, Sanitär, Spreitenbach'),
    'adera-immobilien-firmenprofil': dict(firma='Adera Immobilien AG', art='immobilien', qr=I_QR, seiten=4, a4=True,
                                          thema='Firmenprofil: Ankauf, Projektentwicklung, Umbau, Verkauf, Vermietung, Bewertung',
                                          stich='Adera Immobilien AG, Immobilien, Projektentwicklung, Verkauf, Vermietung, Spreitenbach'),
    'adera-immobilien-referenz-wuerenlingen': dict(firma='Adera Immobilien AG', art='immobilien', qr=None, seiten=1, a4=True,
                                                   thema='Referenz: Mehrfamilienhaus in Würenlingen, fertig 2024, verkauft',
                                                   stich='Adera Immobilien AG, Referenz, Würenlingen, Mehrfamilienhaus'),
    'adera-immobilien-referenz-klingnau': dict(firma='Adera Immobilien AG', art='immobilien', qr=None, seiten=1, a4=True,
                                               thema='Referenz: Reihenhäuser in Klingnau, fertig 2026, verkauft',
                                               stich='Adera Immobilien AG, Referenz, Klingnau, Reihenhäuser'),
    'adera-partner-bautafel': dict(firma='Adera Partner GmbH', art='partner', qr=P_QR, seiten=1, a4=False,
                                   thema='Bautafel 1000 × 700 mm mit QR-Code zum Kontaktformular',
                                   stich='Adera Partner GmbH, Bautafel, Haustechnik'),
    'adera-immobilien-bautafel': dict(firma='Adera Immobilien AG', art='immobilien', qr=I_QR, seiten=1, a4=False,
                                      thema='Bautafel 1000 × 700 mm mit QR-Code zum Kontaktformular',
                                      stich='Adera Immobilien AG, Bautafel, Immobilien'),
}
# Wörter der jeweils anderen Firma (Name, Domain, Logo-Datei)
FREMD = {'partner': ['Immobilien', 'aderaimmobilien', 'logo-adera-immobilien'],
         'immobilien': ['Adera Partner', 'Partner GmbH', 'aderapartner', 'logo-adera-partner', 'suissetec', 'Haustechnik']}
VERBOTEN = [r'ß', r'"', r'„', r'“', r'”', r'\bgerne\b', r'Wir freuen uns', r'Ihr Partner', r'\bbeste[nrs]?\b', r'führend',
            r'einzigartig', r'[Gg]arantie', r'erstklassig', r'perfekt', r'höchste', r'Nr\. ?1', r'Top-', r'\bdu\b', r'\bdein',
            r'Ansprech', r'Erolind', r'Tosum', r'Zhaku', r'Lorem', r'TODO', r'XXX']
MM = 72 / 25.4
befunde = []


def fehler(doc, text):
    befunde.append(f'{doc}: {text}')


def qr_lesen(pix):
    img = Image.frombytes('RGB', (pix.width, pix.height), pix.samples)
    return [r.text for r in zxingcpp.read_barcodes(img)]


bilder_info = {x['datei']: x for x in json.loads((AUS / 'bilder.json').read_text(encoding='utf-8'))}
bericht = {}
for name, d in DOKS.items():
    pdf = AUS / f'{name}.pdf'
    doc = pymupdf.open(pdf)
    r = {'seiten': doc.page_count}
    if doc.page_count != d['seiten']:
        fehler(name, f'{doc.page_count} Seiten statt {d["seiten"]}')
    # Seitengrösse
    soll = (210, 297) if d['a4'] else (1000, 700)
    for p in doc:
        b, h = p.rect.width / MM, p.rect.height / MM
        if abs(b - soll[0]) > 0.3 or abs(h - soll[1]) > 0.3:
            fehler(name, f'Seite {p.number + 1}: {b:.1f} × {h:.1f} mm statt {soll[0]} × {soll[1]}')
    r['format_mm'] = f'{soll[0]} × {soll[1]}'
    # Schriften
    out = subprocess.run(['pdffonts', str(pdf)], capture_output=True, text=True).stdout.splitlines()[2:]
    schriften = sorted({z.split()[0] for z in out})
    r['schriften'] = schriften
    for z in out:
        teile = z.split()
        if 'Arial' not in teile[0]:
            fehler(name, f'fremde Schrift {teile[0]}')
        if ' yes ' not in f' {" ".join(teile[-5:])} ':
            fehler(name, f'Schrift nicht eingebettet: {z}')
    # Bilder
    bilder = []
    for p in doc:
        for im in p.get_images(full=True):
            xref = im[0]
            roh = doc.xref_stream_raw(xref)
            meta = [m for m in (b'Exif', b'http://ns.adobe.com/xap', b'GPS') if m in roh[:4096]]
            if meta:
                fehler(name, f'Bild {xref} mit Metadaten {meta}')
            for q in p.get_image_rects(xref):
                dpi = im[2] / (q.width / 72)
                bilder.append({'seite': p.number + 1, 'px': f'{im[2]}×{im[3]}', 'mm': f'{q.width / MM:.0f}×{q.height / MM:.0f}',
                               'dpi': round(dpi), 'filter': im[5] if len(im) > 5 else ''})
                if dpi < 150:
                    fehler(name, f'Bild auf Seite {p.number + 1} nur {dpi:.0f} dpi')
    r['bilder'] = bilder
    if not d['a4'] and bilder:
        fehler(name, 'Bautafel enthält Rasterbilder')
    if not d['a4']:
        r['vektorpfade'] = sum(len(p.get_drawings()) for p in doc)
    # Text
    text = '\n'.join(p.get_text() for p in doc)
    html_quelle = (HTMLDIR / f'{name}.html').read_text(encoding='utf-8')
    for muster in VERBOTEN:
        for m in re.finditer(muster, text):
            fehler(name, f'verbotenes Muster {muster!r}: …{text[max(0, m.start() - 25):m.end() + 25]!r}…')
    for w in FREMD[d['art']]:
        if w.lower() in text.lower() or w.lower() in html_quelle.lower():
            fehler(name, f'Angabe der anderen Firma: {w}')
    if d['firma'] not in text:
        fehler(name, 'Firmenname fehlt')
    if d['art'] == 'immobilien' and 'firmenprofil' in name:
        # Satz zur Familie direkt unter den Zahlen
        satz = 'Die Zahlen umfassen sämtliche privaten und geschäftlichen Immobilienaktivitäten unserer Familie.'
        flach = text.replace('\u00ad', '')
        s1 = doc[0]
        zahlen_unten = max((q.y1 for w in ('Verkaufte Einheiten', 'Einheiten im Bestand', 'Einheiten in Entwicklung',
                                           'Wohnungen und') for q in s1.search_for(w)), default=None)
        satz_oben = min((q.y0 for q in s1.search_for('Die Zahlen umfassen')), default=None)
        abstand = (satz_oben - zahlen_unten) / MM if zahlen_unten and satz_oben else None
        if satz not in flach or abstand is None or not 0 < abstand < 8:
            fehler(name, f'Satz zur Familie steht nicht direkt unter den Zahlen (Abstand {abstand})')
        r['familie'] = f'wörtlich wie auf der Website, {abstand:.1f} mm unter den Zahlen'
    r['zeichen'] = len(text)
    # QR-Code lesen, auch klein
    if d['qr']:
        p = doc[-1]
        stufen = (72, 100, 150, 300) if d['a4'] else (8, 12, 20, 50)
        r['qr'] = {}
        for dpi in stufen:
            gelesen = qr_lesen(p.get_pixmap(dpi=dpi))
            r['qr'][f'{dpi} dpi'] = 'ok' if d['qr'] in gelesen else ('falsch: ' + repr(gelesen) if gelesen else 'nicht gelesen')
        if r['qr'][f'{stufen[1]} dpi'] != 'ok' or r['qr'][f'{stufen[2]} dpi'] != 'ok':
            fehler(name, f'QR-Code nicht sicher lesbar: {r["qr"]}')
    # Dokumentangaben setzen und speichern
    doc.set_metadata({'title': f'{d["firma"]} – ' + {'firmenprofil': 'Firmenprofil', 'bautafel': 'Bautafel'}.get(name.split('-')[-1], 'Referenz ' + name.split('-')[-1].capitalize().replace('Wuerenlingen', 'Würenlingen')),
                      'author': d['firma'], 'subject': d['thema'], 'keywords': d['stich'],
                      'creator': 'HTML und CSS, gedruckt mit Chromium', 'producer': doc.metadata.get('producer', ''),
                      'creationDate': doc.metadata.get('creationDate', ''), 'modDate': doc.metadata.get('modDate', '')})
    ziel = ZIEL / f'{name}.pdf'
    doc.save(ziel, garbage=3, deflate=True)
    doc.close()
    neu = pymupdf.open(ziel)
    kat = neu.xref_object(neu.pdf_catalog())
    for k in ('/StructTreeRoot', '/MarkInfo', '/Lang'):
        if k not in kat:
            fehler(name, f'{k} fehlt nach dem Speichern')
    r['titel'] = neu.metadata['title']
    r['groesse_kb'] = round(ziel.stat().st_size / 1024)
    if ziel.stat().st_size >= 5 * 1024 * 1024:
        fehler(name, 'PDF grösser als 5 MB')
    # Vorschaubilder
    if d['a4']:
        kleine = []
        for p in neu:
            pix = p.get_pixmap(dpi=110)
            pix.save(VORSCHAU / f'{name}-seite-{p.number + 1}.png')
            k = p.get_pixmap(dpi=45)
            kleine.append(Image.frombytes('RGB', (k.width, k.height), k.samples))
        if len(kleine) > 1:
            rand = 14
            bogen = Image.new('RGB', (sum(k.width for k in kleine) + rand * (len(kleine) + 1), kleine[0].height + 2 * rand), (205, 208, 210))
            x = rand
            for k in kleine:
                bogen.paste(k, (x, rand))
                x += k.width + rand
            bogen.save(VORSCHAU / f'{name}-uebersicht.png')
    else:
        z = 2000 / neu[0].rect.width                       # 2000 Pixel breit
        pix = neu[0].get_pixmap(matrix=pymupdf.Matrix(z, z))
        pix.save(ZIEL / f'{name}.png')
        r['vorschau_px'] = f'{pix.width}×{pix.height}'
    neu.close()
    bericht[name] = r

(AUS / 'pruefung.json').write_text(json.dumps({'dokumente': bericht, 'befunde': befunde}, indent=1, ensure_ascii=False), encoding='utf-8')
for n, r in bericht.items():
    print(f'== {n}: {r["seiten"]} S., {r["groesse_kb"]} KB, Schriften {", ".join(r["schriften"])}, Titel «{r["titel"]}»')
    if r['bilder']:
        print('   Bilder:', len(r['bilder']), 'dpi', min(b['dpi'] for b in r['bilder']), 'bis', max(b['dpi'] for b in r['bilder']))
    if 'qr' in r:
        print('   QR:', r['qr'])
    if 'vektorpfade' in r:
        print('   Vektorpfade:', r['vektorpfade'], '| Vorschau', r.get('vorschau_px'))
print('Befunde:', len(befunde))
for b in befunde:
    print('  ', b)
