#!/usr/bin/env python3
"""Baut die HTML-Quellen der Adera-Unterlagen (Firmenprofile, Referenzblätter, Bautafeln).

Aufruf:  python3 -I bauen.py <repo/website-neu> <arbeitsordner>
Texte und Fakten kommen aus content/content.js (gleiche Quelle wie die Website).
Fotos: nur eigene Fotos aus website-neu/assets, zugeschnitten und ohne Metadaten neu gespeichert.
"""
import html
import json
import subprocess
import sys
from pathlib import Path

import segno
from PIL import Image

REPO = Path(sys.argv[1]) if len(sys.argv) > 1 else Path('/home/user/AderaAPP/website-neu')
W = Path(sys.argv[2]) if len(sys.argv) > 2 else Path(__file__).resolve().parent.parent
HTML = W / 'html'
BILDER = HTML / 'bilder'
BILDER.mkdir(parents=True, exist_ok=True)

MONAT = 'Dezember 2026'
STAND = 'Stand ' + MONAT
BILDLISTE = []   # für den Bericht: Quelle, Grösse, wirksame Auflösung


def inhalte():
    js = ("global.window={};require('vm').runInNewContext(require('fs').readFileSync('content/content.js','utf8'),{window});"
          "process.stdout.write(JSON.stringify(window.ADERA_CONTENT))")
    out = subprocess.run(['node', '-e', js], cwd=REPO, capture_output=True, text=True, check=True).stdout
    return json.loads(out)


C = inhalte()
HT, IM = C['haustechnik'], C['immobilien']

# ---------------------------------------------------------------- Text
TRENN = {  # weiche Trennstellen für schmale Spalten (nur wo nötig)
    'Einfamilienhäusern': 'Ein­familien­häusern', 'Einfamilienhäuser': 'Ein­familien­häuser',
    'Mehrfamilienhäuser': 'Mehr­familien­häuser', 'Mehrfamilienhaus': 'Mehr­familien­haus',
    'Bauleitungsmandate': 'Bau­leitungs­mandate', 'Serviceaufträge': 'Service­aufträge',
    'Komfortlüftungen': 'Komfort­lüftungen', 'Lüftungsanlagen': 'Lüftungs­anlagen',
    'Gewerbebauten': 'Gewerbe­bauten', 'Ausführungspläne': 'Ausführungs­pläne',
    'Kanalisationspläne': 'Kanalisations­pläne', 'Sanitärschema': 'Sanitär­schema',
    'Gebäudetechnikverband': 'Gebäude­technik­verband', 'Abwasserleitungen': 'Abwasser­leitungen',
    'Wärmepumpen': 'Wärme­pumpen', 'Wärmepumpe': 'Wärme­pumpe',
    'Projektentwicklung': 'Projekt­entwicklung', 'Liegenschaften': 'Liegen­schaften',
    'Liegenschaft': 'Liegen­schaft', 'Erstvermietung': 'Erst­vermietung',
    'Grenzabstände': 'Grenz­abstände', 'Baubewilligung': 'Bau­bewilligung',
    'Immobilienaktivitäten': 'Immobilien­aktivitäten', 'Leitungsführung': 'Leitungs­führung',
    'Generalunternehmer': 'General­unternehmer', 'Lüftungsverteiler': 'Lüftungs­verteiler',
    'Heizleistung': 'Heiz­leistung', 'Installationselemente': 'Installations­elemente',
    'Bauprojekten': 'Bau­projekten', 'Bauprojekt': 'Bau­projekt', 'Spülkästen': 'Spül­kästen',
    'Untergeschoss': 'Unter­geschoss', 'Betätigungsplatte': 'Betätigungs­platte',
    'Lüftungsleitungen': 'Lüftungs­leitungen', 'Eigentümer': 'Eigen­tümer',
    'Kanalisationspläne,': 'Kanalisations­pläne,', 'Lichtspiegeln': 'Licht­spiegeln',
    'Dachschräge': 'Dach­schräge', 'Störungsdienst': 'Störungs­dienst',
}


def e(s):
    return html.escape(str(s or ''), quote=True)


def t(s):
    """Text für HTML: maskieren, Telefonnummer zusammenhalten, Trennstellen setzen."""
    s = e(s)
    for wort in sorted(TRENN, key=len, reverse=True):
        s = s.replace(wort, TRENN[wort])
    return s.replace('056 402 10 00', '056 402 10 00').replace('8957 Spreitenbach', '8957 Spreitenbach').replace('Öl- oder', '<span class="nobr">Öl- oder</span>').replace('12 Monate', '12 Monate')


def tel(s):
    return e(s).replace(' ', ' ')


# ---------------------------------------------------------------- Bilder
def bild(quelle, name, b_mm, h_mm, fokus=(0.5, 0.5), box=None, dpi=300, q=84):
    """Schneidet ein eigenes Foto auf das Format b:h zu, verkleinert es auf höchstens <dpi> und speichert es
    ohne EXIF/GPS/XMP als JPEG. box = (links, oben, rechts, unten) in Anteilen, wenn ein Ausschnitt gewünscht ist."""
    im = Image.open(REPO / quelle).convert('RGB')
    if box:
        W0, H0 = im.size
        im = im.crop((round(box[0] * W0), round(box[1] * H0), round(box[2] * W0), round(box[3] * H0)))
    Wq, Hq = im.size
    ziel = b_mm / h_mm
    if Wq / Hq > ziel:
        nw = round(Hq * ziel)
        x0 = round((Wq - nw) * fokus[0])
        im = im.crop((x0, 0, x0 + nw, Hq))
    else:
        nh = round(Wq / ziel)
        y0 = round((Hq - nh) * fokus[1])
        im = im.crop((0, y0, Wq, y0 + nh))
    max_px = round(b_mm / 25.4 * dpi)
    if im.width > max_px:
        im = im.resize((max_px, round(max_px / ziel)), Image.LANCZOS)
    ziel_pfad = BILDER / (name + '.jpg')
    im.save(ziel_pfad, 'JPEG', quality=q, optimize=True, progressive=False, subsampling=2)
    BILDLISTE.append({'datei': ziel_pfad.name, 'quelle': quelle, 'px': list(im.size),
                      'mm': [b_mm, h_mm], 'dpi': round(im.width / (b_mm / 25.4))})
    return 'bilder/' + ziel_pfad.name


def foto(quelle, name, b, h, fokus=(0.5, 0.5), box=None, hinweis='', hinweis_unten=False, titel='', text='', alt='', cls=''):
    src = bild(quelle, name, b, h, fokus, box)
    tag = f'<span class="foto__hinweis">{e(hinweis)}</span>' if hinweis and not hinweis_unten else ''
    teile = []
    if titel:
        teile.append(f'<b>{t(titel)}</b>')
    if text:
        teile.append(f'<span>{t(text)}</span>')
    if hinweis and hinweis_unten:
        teile.append(f'<span class="hw">{e(hinweis)}</span>')
    cap = '<figcaption>' + ''.join(teile) + '</figcaption>' if teile else ''
    return (f'<figure class="bild {cls}"><div class="foto" style="width:{b}mm;height:{h}mm">'
            f'<img src="{src}" alt="{e(alt)}">{tag}</div>{cap}</figure>')


# ---------------------------------------------------------------- QR-Code (Vektor, Fläche statt Linien)
def qr_svg(url, farbe='#1d1d1b', fehler='q', rand=4, titel=''):
    q = segno.make(url, error=fehler, micro=False, boost_error=False)
    m = [list(r) for r in q.matrix]
    n = len(m)
    d = []
    for y, reihe in enumerate(m):
        x = 0
        while x < n:
            if reihe[x]:
                x0 = x
                while x < n and reihe[x]:
                    x += 1
                d.append(f'M{x0 + rand} {y + rand}h{x - x0}v1h-{x - x0}z')
            else:
                x += 1
    g = n + 2 * rand
    svg = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {g} {g}" role="img" aria-label="{e(titel or url)}">'
           f'<rect width="{g}" height="{g}" fill="#fff"/><path fill="{farbe}" d="{"".join(d)}"/></svg>')
    return svg, {'url': url, 'version': q.version, 'fehlerkorrektur': q.error, 'module': n, 'ruhezone': rand}


QR_INFO = []

# ---------------------------------------------------------------- Bausteine
ICONS = {  # aus site.js (ICONS), gleiche Zeichen wie auf der Website
    'heizung': '<path d="M12 3c.9 3.2 5 5.4 5 10a5 5 0 0 1-10 0c0-2.5 1.3-4.1 2.6-5.2.2 1.8 1 2.8 2.1 3.2.4-3.1-.5-5.6.3-8z"/>',
    'lueftung': '<path d="M3 8.5h10.5a3 3 0 1 0-3-3M3 12.5h15a3 3 0 1 1-3 3M3 16.5h7"/>',
    'sanitaer': '<path d="M12 3.2s6 6.4 6 10.8a6 6 0 0 1-12 0C6 9.6 12 3.2 12 3.2z"/><path d="M9.2 14.2a2.9 2.9 0 0 0 2.8 2.8"/>',
    'bad': '<path d="M3 12h18v1.5a5.5 5.5 0 0 1-5.5 5.5h-7A5.5 5.5 0 0 1 3 13.5V12zM6 12V6.5a2.5 2.5 0 0 1 5 0M7.5 19l-1 2M16.5 19l1 2"/>',
    'planung': '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 10.5h7.5V20M10.5 14.5H21M15.5 4v6.5"/>',
    'service': '<path d="M14.8 3.6a5 5 0 0 0-4.5 6.9L3.8 17a1.9 1.9 0 0 0 2.7 2.7l6.5-6.5a5 5 0 0 0 6.9-4.5l-2.7 2.7-2.6-.6-.6-2.6z"/>',
    'grundstueck': '<path d="M3.5 19.5l3-10h11l3 10z"/><path d="M12 12V4.5l4.5 1.6L12 7.7"/>',
    'verkauf': '<path d="M3.5 11.2L12 4.5l8.5 6.7M5.5 9.7V20h13V9.7"/><path d="M10 20v-5.5h4V20"/>',
    'vermietung': '<circle cx="8" cy="15" r="4.2"/><path d="M11 12l9-9M16.5 6.5l2.5 2.5M14.2 8.8l1.8 1.8"/>',
    'bewertung': '<path d="M4 20V11M10 20V5M16 20v-7.5M2.5 20h19"/><path d="M18 5.5l2.5 2.5L23 5.5" transform="translate(-2 0)"/>',
    'umbau': '<path d="M3.5 11.2L12 4.5l8.5 6.7M5.5 9.7V20h6.5"/><path d="M13.2 21.2l4.6-4.6"/><path d="M15.6 14.4l1.6-1.6 4 4-1.6 1.6z"/>',
}


def icon(n):
    return f'<svg viewBox="0 0 24 24" aria-hidden="true">{ICONS.get(n, "")}</svg>'


def kicker(nr, text):
    nr_html = f'<span>{e(nr)}</span><span class="kicker__strich"></span>' if nr else ''
    return f'<p class="kicker">{nr_html}<span>{e(text)}</span></p>'


def mass():
    return '<span class="mass" aria-hidden="true"><i></i><i></i></span>'


def kopf_titel(logo, firma, betreff, zusatz=MONAT):
    return (f'<header class="kopf"><img class="kopf__logo" src="logos/{logo}" alt="{e(firma)}">'
            f'<div class="kopf__rechts"><p class="betreff">{e(betreff)}</p><p class="kopf__zusatz">{e(zusatz)}</p></div></header>')


def kopf_klein(logo, firma, rechts):
    return (f'<header class="kopf kopf--klein"><img class="kopf__logo" src="logos/{logo}" alt="{e(firma)}">'
            f'<p class="kopf__zusatz">{e(rechts)}</p></header>')


def fuss(links, rechts):
    return f'<footer class="fuss"><span>{links}</span><span>{rechts}</span></footer>'


def zahlen(liste, spalten):
    z = []
    for x in liste:
        z.append(f'<div class="zahl">{mass()}<span class="zahl__wert">{e(x["wert"])}</span>'
                 f'<span class="zahl__titel">{t(x["titel"])}</span>'
                 + (f'<span class="zahl__text">{t(x["text"])}</span>' if x.get('text') else '') + '</div>')
    return f'<div class="zahlen" style="grid-template-columns:repeat({spalten},minmax(0,1fr))">' + ''.join(z) + '</div>'


def leistungen(liste):
    out = []
    for i, x in enumerate(liste):
        out.append(f'<article class="leistung"><div class="leistung__kopf"><span class="leistung__nr">{i + 1:02d}</span>{icon(x.get("icon"))}</div>'
                   f'<h3 class="h3">{t(x["titel"])}</h3><p>{t(x["text"])}</p></article>')
    return '<div class="leistungen">' + ''.join(out) + '</div>'


def leitung(liste, warm=False):
    li = ''.join(f'<li><span class="leitung__nr">{i + 1:02d}</span><h3 class="h3">{t(x["titel"])}</h3><p>{t(x["text"])}</p></li>'
                 for i, x in enumerate(liste))
    return f'<ol class="leitung{" leitung--warm" if warm else ""}" style="grid-template-columns:repeat({len(liste)},minmax(0,1fr))">{li}</ol>'


def seite(inhalt, cls=''):
    return f'<section class="seite {cls}">{inhalt}</section>'


def dokument(titel, seiten, css='unterlagen.css', extra_css=''):
    return ('<!DOCTYPE html>\n<html lang="de-CH"><head><meta charset="utf-8">'
            f'<title>{e(titel)}</title><link rel="stylesheet" href="{css}">'
            + (f'<style>{extra_css}</style>' if extra_css else '') +
            '</head><body>' + ''.join(seiten) + '</body></html>\n')


def schreiben(name, inhalt):
    (HTML / name).write_text(inhalt, encoding='utf-8')
    print('geschrieben', name)



# ================================================================ gemeinsame Teile der Profile
def adresse_zeilen(F, firma, web):
    return ('<div class="zeilen">'
            f'<p><b>{e(firma)}</b></p><p>{e(F["strasse"])}</p><p>{e(F["plz"])} {e(F["ort"])}</p><p class="leer"></p>'
            f'<p>Telefon <b>{tel(F["telefon"])}</b></p><p>{e(F["email"])}</p><p>{e(web)}</p></div>')


def kontakt_qr(web, dokument_name):
    svg, info = qr_svg('https://' + web + '/#kontakt', titel='QR-Code: Kontaktformular auf ' + web)
    QR_INFO.append({'dokument': dokument_name, **info})
    return f'<figure class="qr" style="width:30mm">{svg}<figcaption>Kontaktformular</figcaption></figure>'


def titelseite(logo, firma, H, foto_html, punkte, zahlen_html, fusszeile):
    return seite(
        kopf_titel(logo, firma, 'Firmenprofil') +
        '<div style="height:9mm"></div>' + foto_html +
        f'<h1 class="h1" style="margin-top:8mm">{t(H["titel"])}</h1>'
        '<div class="raster" style="margin-top:5mm">'
        f'<div class="s7 text"><p>{t(H["text"])}</p></div>'
        '<ul class="s5 punkte" style="padding-left:6mm">' + ''.join(f'<li>{t(p)}</li>' for p in punkte) + '</ul></div>' +
        zahlen_html + fusszeile)


# ================================================================ Adera Partner GmbH: Firmenprofil
def partner_profil():
    F, logo, firma = HT['firma'], 'logo-adera-partner.svg', HT['firma']['name']
    web = 'www.' + C['einstellungen']['domainHaustechnik']
    N = 4
    fusszeile = lambda n: fuss(f'<b>{e(firma)}</b> · Firmenprofil · {MONAT}', f'{e(web)} · Seite {n} von {N}')
    H, Z, L, R, V, T = HT['hero'], HT['zahlen'], HT['leistungen'], HT['rohbau'], HT['werte'], HT['team']
    s = []

    # --- Seite 1: Titel mit Zahlen
    punkte = [x.strip() for x in H['punkte'].split('\n') if x.strip()] + [F['hinweis']]
    zahlen_html = ('<div style="margin-top:10mm">' + kicker('', Z['kicker']) +
                   f'<h2 class="h2" style="font-size:14pt;line-height:17pt;margin-bottom:4mm">{t(Z["titel"])}</h2>' +
                   zahlen(Z['liste'], 4) + f'<p class="zahlen__hinweis">{t(Z["hinweis"])}</p></div>')
    s.append(titelseite(logo, firma, H,
                        foto(H['einblick']['bildGross'], 'ht-titel', 178, 76, fokus=(0.5, 0.62), alt=H['einblick']['alt'],
                             text=H['einblick']['unterschrift']),
                        punkte, zahlen_html, fusszeile(1)))

    # --- Seite 2: Unternehmen und Angebot
    pk = T['plankopf']
    zeilen = pk['zeilen'] + [{'titel': 'UID', 'wert': HT['impressum']['mwst'] or HT['impressum']['uid']}]
    plankopf = (
        '<div class="pk"><div class="pk__kopf">'
        f'<img class="pk__logo" src="logos/{logo}" alt="">'
        f'<p class="pk__inhalt"><span>Planinhalt</span><b>{e(pk["inhalt"])}</b></p></div>'
        '<dl class="pk__daten">' + ''.join(f'<div class="pk__zeile"><dt>{e(z["titel"])}</dt><dd>{t(z["wert"])}</dd></div>' for z in zeilen) + '</dl>'
        '<div class="pk__fuss"><div class="pk__logos">'
        '<img src="logos/logo-suissetec.svg" alt="Mitglied bei suissetec" style="height:4.4mm">'
        '<img src="logos/vignette-lehrbetrieb.svg" alt="Lehrbetrieb" style="height:10mm"></div>'
        f'<dl class="pk__felder"><div><dt>Massstab</dt><dd>{e(pk["massstab"])}</dd></div><div><dt>Index</dt><dd>{e(pk["index"])}</dd></div>'
        f'<div class="pk__nr"><dt>Plan-Nr.</dt><dd>{e(pk["plannr"])}</dd></div></dl></div></div>')
    unternehmen_text = ''.join(f'<p>{t(x)}</p>' for x in [
        'Die Adera Partner GmbH ist ein Familienbetrieb in Spreitenbach, gegründet im Januar 2022. '
        'Wir sind Mitglied bei suissetec, dem Gebäudetechnikverband, und ein Lehrbetrieb.',
        'Wir planen, installieren und warten. Was wir zeichnen, muss unser Montageteam später auch einbauen können.'])
    s.append(seite(
        kopf_klein(logo, firma, 'Firmenprofil') +
        '<div class="raster abschnitt">'
        f'<div class="s6">{kicker("01", T["kicker"])}<h2 class="h2">{t(T["titel"])}</h2><div class="text">{unternehmen_text}</div></div>'
        f'<div class="s6" style="padding-left:6mm">{plankopf}</div></div>'
        '<div class="abschnitt">'
        f'<div class="raster"><div class="s6">{kicker("02", L["kicker"])}<h2 class="h2">{t(L["titel"])}</h2></div>'
        f'<div class="s6 text" style="padding-left:6mm;padding-top:7.6mm"><p>{t(L["text"])}</p></div></div>'
        + leistungen(L['liste']) + '</div>' +
        fusszeile(2)))

    # --- Seite 3: Rohbau, Bäder und Technik
    rb = {x['bild']: x for x in R['liste']}
    reihe = ''
    for q, n in [('assets/img/rohbau-decke-rot-blau-1200.jpg', 'ht-rohbau-1'), ('assets/img/rohbau-decke-linien-1200.jpg', 'ht-rohbau-2'),
                 ('assets/img/rohbau-steigzone-1200.jpg', 'ht-rohbau-3')]:
        x = rb[q]
        reihe += f'<div class="s3">{foto(q, n, 41.5, 56, alt=x["alt"], titel=x["titel"], text=x["text"])}</div>'
    lv = next(x for x in L['liste'] if x['icon'] == 'lueftung')
    reihe += ('<div class="s3">' + foto('assets/img/rohbau-lueftung-verteiler-1200.jpg', 'ht-rohbau-4', 41.5, 56, alt=lv['alt'],
                                        titel=lv['bildtext'], text='Verteiler und Leitungen liegen auf der Schalung, danach kommt der Beton.') + '</div>')
    P = HT['projekte']
    baeder = [
        ('assets/img/wanne-ecke-hell-v2-1200.jpg', 'ht-bad-1', 'Bad vor der Übergabe', (0.5, 0.62),
         'Freistehende Wanne mit Standarmatur in der Ecke eines Bads unter der Dachschräge'),
        ('assets/img/doppellavabo-rundspiegel-v2-1200.jpg', 'ht-bad-2', 'Doppelwaschtisch mit Lichtspiegeln', (0.5, 0.45),
         'Doppelwaschtisch mit zwei runden Lichtspiegeln'),
        ('assets/img/heizraum-v3-1200.jpg', 'ht-technik-1', 'Heizungsraum', (0.5, 0.42),
         'Heizungsraum mit zwei Speichern, blauem Ausdehnungsgefäss und gedämmten Leitungen'),
    ]
    reihe2 = ''.join(f'<div class="s4">{foto(q, n, 56.667, 85, fokus=f, alt=a, titel=ti)}</div>' for q, n, ti, f, a in baeder)
    s.append(seite(
        kopf_klein(logo, firma, 'Firmenprofil') +
        '<div class="abschnitt">'
        f'<div class="raster"><div class="s6">{kicker("03", R["kicker"])}<h2 class="h2">{t(R["titel"])}</h2></div>'
        f'<div class="s6 text" style="padding-left:6mm;padding-top:7.6mm"><p>{t(R["text"])}</p></div></div>'
        f'<div class="raster" style="margin-top:2mm">{reihe}</div></div>'
        '<div class="abschnitt">'
        f'<div class="raster"><div class="s6">{kicker("04", P["kicker"])}<h2 class="h2">Bäder und Technik.</h2></div>'
        f'<div class="s6 text" style="padding-left:6mm;padding-top:7.6mm"><p>{t(P["text"])}</p></div></div>'
        f'<div class="raster" style="margin-top:2mm">{reihe2}</div></div>' +
        fusszeile(3)))

    # --- Seite 4: Arbeitsweise, für wen, Störungsdienst, Kontakt
    fuer_wen = [
        {'titel': 'Generalunternehmer', 'text': 'Heizung, Lüftung und Sanitär aus einem Betrieb, aufeinander abgestimmt vom Rohbau bis zur Fertigmontage.'},
        {'titel': 'Architekten und Planer', 'text': 'Ausführungspläne, Schemas und Kanalisationspläne. Die Arbeiten können wir danach selbst ausführen.'},
        {'titel': 'Verwaltungen', 'text': 'Wartung von Heizungen und Lüftungsanlagen, Reparaturen, Ersatz alter Leitungen auch in bewohnten Häusern.'},
        {'titel': 'Private', 'text': 'Badumbau, auf Wunsch mit Plattenleger, Elektriker und Maler koordiniert. Wärmepumpe statt Öl- oder Gasheizung.'},
    ]
    wen = ''.join(f'<div class="s3"><h3 class="h3">{t(x["titel"])}</h3><p>{t(x["text"])}</p></div>' for x in fuer_wen)
    B, J, K = HT['band'], HT['jobs'], HT['kontakt']
    s.append(seite(
        kopf_klein(logo, firma, 'Firmenprofil') +
        f'<div class="abschnitt">{kicker("05", V["kicker"])}<h2 class="h2">{t(V["titel"])}</h2>'
        f'<div style="margin-top:4mm">{leitung(V["liste"], warm=True)}</div></div>'
        f'<div class="abschnitt">{kicker("06", "Für wen")}<h2 class="h2">Für wen wir arbeiten.</h2>'
        f'<div class="raster">{wen}</div></div>'
        '<div class="abschnitt kasten raster" style="align-items:end">'
        f'<div class="s7">{kicker("", B["kicker"])}<h2 class="h2" style="margin-bottom:1.5mm">{t(B["titel"])}</h2><p>{t(B["text"])}</p></div>'
        f'<div class="s5" style="text-align:right"><span class="grau" style="display:block">Telefon</span><span class="tel">{tel(F["telefon"])}</span></div></div>'
        '<div class="abschnitt raster">'
        f'<div class="s5">{kicker("07", K["kicker"])}<h2 class="h2" style="font-size:16pt;line-height:19pt;margin-bottom:3mm">{t(K["titel"])}</h2>'
        f'<p>{t(K["text"])}</p><p style="margin-top:3.5mm"><b>Lehrbetrieb:</b> Schnupperlehre und Lehrstelle in der Gebäudetechnik. '
        f'Bewerbung an {e(F["email"])}.</p></div>'
        f'<div class="s4" style="padding-top:7.6mm;padding-left:4mm">{adresse_zeilen(F, firma, web)}</div>'
        f'<div class="s3" style="padding-top:7.6mm;display:flex;justify-content:flex-end">{kontakt_qr(web, "adera-partner-firmenprofil")}</div></div>' +
        fusszeile(4)))
    schreiben('adera-partner-firmenprofil.html', dokument(f'{firma} – Firmenprofil', s))


# ================================================================ Adera Immobilien AG: Firmenprofil
def immobilien_profil():
    F, logo, firma = IM['firma'], 'logo-adera-immobilien.svg', IM['firma']['name']
    web = 'www.' + C['einstellungen']['domainImmobilien']
    N = 4
    fusszeile = lambda n: fuss(f'<b>{e(firma)}</b> · Firmenprofil · {MONAT}', f'{e(web)} · Seite {n} von {N}')
    H, Z, L, P, PH, V, B, K = IM['hero'], IM['zahlen'], IM['leistungen'], IM['projekte'], IM['planhaus'], IM['werte'], IM['band'], IM['kontakt']
    s = []

    # --- Seite 1: Titel mit Zahlen und dem Satz zur Familie direkt darunter
    punkte = [x.strip() for x in H['punkte'].split('\n') if x.strip()]
    zahlen_html = ('<div style="margin-top:11mm">' + kicker('', Z['kicker']) +
                   f'<h2 class="h2" style="font-size:14pt;line-height:17pt;margin-bottom:5mm">{t(Z["titel"])}</h2>' +
                   zahlen(Z['liste'], 3) +
                   f'<p class="zahlen__hinweis zahlen__hinweis--familie">{t(Z["hinweis"])}</p></div>')
    s.append(titelseite(logo, firma, H,
                        foto(H['startbild'], 'im-titel', 178, 86, box=(0, 0.02, 1, 0.70), fokus=(0.5, 0.45),
                             hinweis=H['startbildHinweis'], alt=H['startbildAlt'],
                             text='Mehrfamilienhaus in Würenlingen, fertig 2024 und verkauft'),
                        punkte, zahlen_html, fusszeile(1)))

    # --- Seite 2: Angebot und Ablauf
    ablauf = '<ol class="liste liste--weit">' + ''.join(
        f'<li><span class="liste__nr">{i + 1:02d}</span><span class="liste__titel">{t(x["titel"])}</span><p>{t(x["text"])}</p></li>'
        for i, x in enumerate(PH['stufen'])) + '</ol>'
    s.append(seite(
        kopf_klein(logo, firma, 'Firmenprofil') +
        f'<div class="abschnitt">{kicker("01", L["kicker"])}<h2 class="h2">{t(L["titel"])}</h2>'
        + leistungen(L['liste']) + '</div>'
        '<div class="abschnitt">'
        f'<div class="raster"><div class="s6">{kicker("02", PH["kicker"])}<h2 class="h2">{t(PH["titel"])}</h2></div>'
        '<div class="s6 text" style="padding-left:6mm;padding-top:7.6mm"><p>So gehen wir bei eigenen Bauprojekten vor, vom Kauf des Grundstücks bis zum Verkauf der Wohnungen.</p></div></div>'
        f'<div style="margin-top:1mm">{ablauf}</div></div>' +
        fusszeile(2)))

    # --- Seite 3: Referenzen, zwei Projekte nebeneinander, Othmarsingen darunter
    pl = {x['bild']: x for x in P['liste']}
    gr = {g['name']: g for g in P['gruppen']}

    def ref_foto(q900, name, b, h, fokus=(0.5, 0.5)):
        x = pl[q900]
        q = q900.replace('-900.jpg', '-1200.jpg')
        titel = x['titel'].split(' · ', 1)[1] if ' · ' in x['titel'] else x['titel']
        return foto(q, name, b, h, fokus=fokus, alt=x['alt'], titel=titel, hinweis=x.get('hinweis', ''), hinweis_unten=b < 80)

    def projekt(nr, name, gross, klein1, klein2, kuerzel):
        g = gr[name]
        return (f'<div class="s6"><p class="liste__nr">{nr}</p><h3 class="h3" style="font-size:16pt;line-height:19pt;margin-bottom:1.5mm">{e(name)}</h3>'
                f'<p style="min-height:28pt">{t(g["fakten"])}</p>'
                f'<div style="margin-top:4mm">{ref_foto(gross, kuerzel + "1", 87, 86)}</div>'
                '<div class="raster" style="grid-template-columns:repeat(2,minmax(0,1fr));margin-top:5mm">'
                f'<div>{ref_foto(klein1, kuerzel + "2", 41.5, 48)}</div><div>{ref_foto(klein2, kuerzel + "3", 41.5, 48)}</div></div></div>')

    oth = gr['Othmarsingen']
    s.append(seite(
        kopf_klein(logo, firma, 'Firmenprofil') +
        '<div class="abschnitt">'
        f'<div class="raster"><div class="s6">{kicker("03", P["kicker"])}<h2 class="h2">{t(P["titel"])}</h2></div>'
        f'<div class="s6 text" style="padding-left:6mm;padding-top:7.6mm"><p>Würenlingen und Klingnau sind gebaut und verkauft. Das Projekt in Othmarsingen ist bewilligt und verkauft.</p></div></div>'
        '<div class="raster" style="margin-top:3mm">' +
        projekt('01', 'Würenlingen', 'assets/img/wuerenlingen-strasse-900.jpg', 'assets/img/wuerenlingen-kueche-900.jpg', 'assets/img/wuerenlingen-bad-900.jpg', 'im-ref-w') +
        projekt('02', 'Klingnau', 'assets/img/klingnau-gartenseite-900.jpg', 'assets/img/klingnau-dachterrasse-900.jpg', 'assets/img/klingnau-kueche-900.jpg', 'im-ref-k') +
        '</div>'
        '<ol class="liste" style="margin-top:9mm"><li style="grid-template-columns:10mm 42.67mm minmax(0,1fr)">'
        f'<span class="liste__nr">03</span><span class="liste__titel">Othmarsingen</span><p>{t(oth["fakten"])}</p></li></ol>'
        f'<p class="grau" style="margin-top:4mm">{t(P["hinweis"])}</p></div>' +
        fusszeile(3)))

    # --- Seite 4: Arbeitsweise, Grundstück, Kontakt
    werte_fotos = [  # Fotos aus dem Bauablauf Würenlingen, passend zu den drei Punkten
        ('assets/wuerenlingen-bau/01-aushub.webp', 'im-wert-1', 'Würenlingen · Aushub', (0.5, 0.5), (0.31, 0.28, 1, 1)),
        ('assets/wuerenlingen-bau/05-geruest.webp', 'im-wert-2', 'Würenlingen · Rohbau', (0.5, 0.5), None),
        ('assets/wuerenlingen-bau/07-fertig.webp', 'im-wert-3', 'Würenlingen · fertig 2024', (0.5, 0.5), None),
    ]
    ba = {x['bild']: x for x in IM['bauablauf']['liste']}

    def alt_von(q):  # beim Aushub ist der Bagger weggeschnitten, der Alt-Text muss dazu passen
        a = ba[q]['alt']
        return a.replace('Oben links ein gelber Raupenbagger, vorne liegen', 'Vorne liegen') if q.endswith('01-aushub.webp') else a
    wb = ''.join(f'<div class="s4">{foto(q, n, 56.667, 50, fokus=f, box=bx, alt=alt_von(q), titel=ti)}</div>' for q, n, ti, f, bx in werte_fotos)
    s.append(seite(
        kopf_klein(logo, firma, 'Firmenprofil') +
        f'<div class="abschnitt">{kicker("04", V["kicker"])}<h2 class="h2">{t(V["titel"])}</h2>'
        f'<div style="margin-top:4mm">{leitung(V["liste"])}</div>'
        f'<div class="raster" style="margin-top:6mm">{wb}</div></div>'
        '<div class="abschnitt kasten">'
        f'{kicker("", B["kicker"])}<h2 class="h2" style="margin-bottom:1.5mm">{t(B["titel"])}</h2><p>{t(B["text"])}</p></div>'
        '<div class="abschnitt raster">'
        f'<div class="s5">{kicker("05", K["kicker"])}<h2 class="h2" style="font-size:16pt;line-height:19pt;margin-bottom:3mm">{t(K["titel"])}</h2><p>{t(K["text"])}</p></div>'
        f'<div class="s4" style="padding-top:7.6mm;padding-left:4mm">{adresse_zeilen(F, firma, web)}</div>'
        f'<div class="s3" style="padding-top:7.6mm;display:flex;justify-content:flex-end">{kontakt_qr(web, "adera-immobilien-firmenprofil")}</div></div>' +
        fusszeile(4)))
    schreiben('adera-immobilien-firmenprofil.html', dokument(f'{firma} – Firmenprofil', s))



# ================================================================ Referenzblätter Adera Immobilien AG (je eine Seite A4)
def ref_fuss(F, firma, web):
    return ('<footer class="fuss fuss--zwei">'
            f'<span><b>{e(firma)}</b><br>{e(F["strasse"])}, {e(F["plz"])} {e(F["ort"])}</span>'
            f'<span class="rechts">Telefon {tel(F["telefon"])} · {e(F["email"])}<br>{e(web)}</span></footer>')


def fakten_liste(zeilen):
    return '<dl class="fliste">' + ''.join(f'<div><dt>{e(a)}</dt><dd>{t(b)}</dd></div>' for a, b in zeilen) + '</dl>'


def zeitleiste(punkte, mass_von=None, mass_bis=None, mass_text='', gap=4, breite=178):
    """Bauablauf als Leitung mit Knoten. Optional eine Masslinie von Knoten <mass_von> bis <mass_bis>."""
    n = len(punkte)
    w = (breite - (n - 1) * gap) / n
    li = ''.join(f'<li><b class="zeit__titel">{t(a)}</b>' + (f'<p>{t(b)}</p>' if b else '') + '</li>' for a, b in punkte)
    mass_html = ''
    if mass_von is not None:
        x0 = mass_von * (w + gap) + 1.5
        x1 = mass_bis * (w + gap) + 1.5
        mass_html = (f'<div class="zeit__mass" style="margin-left:{x0:.2f}mm;width:{x1 - x0:.2f}mm">'
                     f'<span class="zeit__masstext">{t(mass_text)}</span>{mass()}</div>')
    return (f'<div class="zeit">{mass_html}<ol class="leitung leitung--zeit" '
            f'style="grid-template-columns:repeat({n},minmax(0,1fr));column-gap:{gap}mm">{li}</ol></div>')


def referenzblatt(datei, kurz, titel, lead, fakten, hero, reihe, zeit_html, hinweis):
    F, logo, firma = IM['firma'], 'logo-adera-immobilien.svg', IM['firma']['name']
    web = 'www.' + C['einstellungen']['domainImmobilien']
    reihe_html = ''.join(f'<div class="s3">{x}</div>' for x in reihe)
    inhalt = (
        kopf_titel(logo, firma, 'Referenz') +
        '<div style="height:9mm"></div>' +
        kicker('', 'Referenz · eigenes Bauprojekt') +
        f'<h1 class="h1">{t(titel)}</h1>'
        '<div class="raster" style="margin-top:7mm">'
        f'<div class="s8">{hero}</div>'
        f'<div class="s4"><p class="text" style="margin-bottom:5mm">{t(lead)}</p>{fakten_liste(fakten)}</div></div>'
        f'<div class="raster" style="margin-top:6mm">{reihe_html}</div>'
        f'<div style="margin-top:9mm">{kicker("", "Bauablauf")}{zeit_html}</div>'
        f'<p class="grau" style="margin-top:7mm">{t(hinweis)}</p>' +
        ref_fuss(F, firma, web))
    schreiben(datei, dokument(f'{firma} – Referenz {kurz}', [seite(inhalt, 'seite--referenz')]))


def galerie(name_900):
    """Eintrag aus der Galerie der Website (Titel ohne Ort, Alt-Text, Hinweis genau wie auf der Website)."""
    x = next(x for x in IM['projekte']['liste'] if x['bild'] == name_900)
    titel = x['titel'].split(' · ', 1)[1] if ' · ' in x['titel'] else x['titel']
    return x, titel


def ref_klein(name_900, datei, fokus=(0.5, 0.5)):
    x, titel = galerie(name_900)
    return foto(name_900.replace('-900.jpg', '-1200.jpg'), datei, 41.5, 34, fokus=fokus, alt=x['alt'], titel=titel,
                hinweis=x.get('hinweis', ''), hinweis_unten=True)


def referenz_wuerenlingen():
    k = next(x for x in IM['story']['kapitel'] if x['name'] == 'Würenlingen')
    BA, PH = IM['bauablauf'], IM['planhaus']
    g = next(x for x in IM['projekte']['gruppen'] if x['name'] == 'Würenlingen')
    assert 'Bauzeit 12 Monate ab Bodenplatte' in g['fakten'] and 'fertig 2024' in g['fakten'] and 'verkauft' in g['fakten']
    lead = 'Wir haben das Haus selbst entwickelt, gebaut und verkauft.'   # Website: «Wir entwickeln und bauen auch selbst, zuletzt in Würenlingen und Klingnau.»
    fakten = [('Objekt', 'Mehrfamilienhaus'), ('Ort', 'Würenlingen'), ('Bauzeit', '12 Monate ab Bodenplatte'),
              ('Fertig', '2024'), ('Status', 'verkauft')]
    hero = foto(PH['foto'], 'ref-w-fertig', 117.333, 88, alt=PH['fotoAlt'], hinweis=PH['fotoHinweis'],
                text='Das fertige Haus mit dem verglasten Treppenhaus')
    reihe = [ref_klein('assets/img/wuerenlingen-strasse-900.jpg', 'ref-w-strasse'),
             ref_klein('assets/img/wuerenlingen-kueche-900.jpg', 'ref-w-kueche'),
             ref_klein('assets/img/wuerenlingen-wohnen-900.jpg', 'ref-w-wohnen'),
             ref_klein('assets/img/wuerenlingen-bad-900.jpg', 'ref-w-bad', fokus=(0.5, 0.6))]
    schritte = [(x['titel'], x.get('datum', '')) for x in BA['liste']]
    i0 = next(i for i, x in enumerate(BA['liste']) if x['titel'] == 'Bodenplatte')
    zeit = zeitleiste(schritte, mass_von=i0, mass_bis=len(schritte) - 1, mass_text='12 Monate ab Bodenplatte')
    referenzblatt('adera-immobilien-referenz-wuerenlingen.html', 'Würenlingen', k['titel'] + '.', lead, fakten, hero, reihe,
                  zeit, IM['projekte']['hinweis'])


def referenz_klingnau():
    k = next(x for x in IM['story']['kapitel'] if x['name'] == 'Klingnau')
    g = next(x for x in IM['projekte']['gruppen'] if x['name'] == 'Klingnau')
    assert 'fertig 2026' in g['fakten'] and 'verkauft' in g['fakten']
    ph = k['phasen']
    von, bis = ph[0]['titel'], ph[-1]['titel']          # Dezember 2024, März 2026 (Zeitraffer)
    lead = 'Wir haben die Häuser selbst entwickelt, gebaut und verkauft.'
    fakten = [('Objekt', 'Reihenhäuser'), ('Ort', 'Klingnau'), ('Bau', f'{von} bis {bis}'),
              ('Fertig', '2026'), ('Status', 'verkauft')]
    x, _ = galerie('assets/img/klingnau-gartenseite-900.jpg')
    hero = foto('assets/img/klingnau-gartenseite-1200.jpg', 'ref-k-garten', 117.333, 88, fokus=(0.55, 0.5), alt=x['alt'],
                hinweis=x.get('hinweis', ''), text='Gartenseite mit Sitzplätzen und Sichtschutzwänden')
    reihe = [ref_klein('assets/img/klingnau-dachterrasse-900.jpg', 'ref-k-dach'),
             ref_klein('assets/img/klingnau-kueche-900.jpg', 'ref-k-kueche'),
             ref_klein('assets/img/klingnau-treppe-900.jpg', 'ref-k-treppe', fokus=(0.45, 0.5)),
             ref_klein('assets/img/klingnau-bad-900.jpg', 'ref-k-bad')]
    zeit = zeitleiste([(p_['titel'], p_['text']) for p_ in ph])
    referenzblatt('adera-immobilien-referenz-klingnau.html', 'Klingnau', IM['story']['titel'], lead, fakten, hero, reihe, zeit,
                  'Eigene Fotos. Den ganzen Bau im Zeitraffer sehen Sie auf ' + 'www.' + C['einstellungen']['domainImmobilien'] + '.')


# ================================================================ Bautafeln 1000 × 700 mm (Vektor)
def bautafel(art):
    if art == 'partner':
        X, logo = HT, 'logo-adera-partner.svg'
        web = 'www.' + C['einstellungen']['domainHaustechnik']
        titel = 'Heizung, Lüftung<br>und Sanitär.'
        unter = 'Planung, Installation und Service.'
        tel_titel = 'Telefon · ' + X['firma']['hinweis']
        oben_rechts = ('<div class="tafel__marken"><img src="logos/logo-suissetec.svg" alt="Mitglied bei suissetec" style="height:19mm">'
                       '<img src="logos/vignette-lehrbetrieb.svg" alt="Lehrbetrieb" style="height:62mm"></div>')
    else:
        X, logo = IM, 'logo-adera-immobilien.svg'
        web = 'www.' + C['einstellungen']['domainImmobilien']
        titel = 'Vom Grundstück bis<br>zur Schlüsselübergabe.'
        unter = 'Projektentwicklung, Verkauf und Vermietung.'
        tel_titel = 'Telefon'
        oben_rechts = ''
    F, firma = X['firma'], X['firma']['name']
    svg, info = qr_svg('https://' + web + '/#kontakt', titel='QR-Code: Kontaktformular auf ' + web)
    QR_INFO.append({'dokument': f'adera-{art}-bautafel', **info})
    inhalt = (
        f'<img class="tafel__logo" src="logos/{logo}" alt="{e(firma)}">{oben_rechts}'
        f'<h1 class="tafel__titel">{titel}</h1><p class="tafel__unter">{e(unter)}</p>'
        '<div class="tafel__band">'
        f'<div class="tafel__tel-zelle"><span class="tafel__klein">{e(tel_titel)}</span><span class="tafel__tel">{tel(F["telefon"])}</span></div>'
        f'<div class="tafel__mail"><span class="tafel__klein">E-Mail</span><span class="tafel__mittel">{e(F["email"])}</span></div>'
        f'<div class="tafel__web"><span class="tafel__klein">Web</span><span class="tafel__mittel">{e(web)}</span></div>'
        f'<p class="tafel__adresse"><b>{e(firma)}</b> · {e(F["strasse"])} · {e(F["plz"])}\u00a0{e(F["ort"])}</p>'
        f'<figure class="tafel__qr">{svg}<figcaption>Kontaktformular</figcaption></figure></div>')
    seite_html = f'<section class="tafel">{inhalt}</section>'
    html_text = ('<!DOCTYPE html>\n<html lang="de-CH"><head><meta charset="utf-8">'
                 f'<title>{e(firma)} – Bautafel</title><link rel="stylesheet" href="bautafel.css">'
                 '<script>window.SATZ={l:60,r:60,o:60,fuss:60}</script></head><body>' + seite_html + '</body></html>\n')
    schreiben(f'adera-{art}-bautafel.html', html_text)

if __name__ == '__main__':
    import shutil
    for css in ('unterlagen.css', 'bautafel.css'):
        shutil.copy(Path(__file__).resolve().parent / css, HTML / css)
    partner_profil()
    immobilien_profil()
    referenz_wuerenlingen()
    referenz_klingnau()
    bautafel('partner')
    bautafel('immobilien')
    (W / 'aus').mkdir(exist_ok=True)
    (W / 'aus' / 'bilder.json').write_text(json.dumps(BILDLISTE, indent=1, ensure_ascii=False), encoding='utf-8')
    (W / 'aus' / 'qr.json').write_text(json.dumps(QR_INFO, indent=1, ensure_ascii=False), encoding='utf-8')
