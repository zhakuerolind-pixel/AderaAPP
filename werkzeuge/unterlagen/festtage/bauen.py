"""Festtagskarte und Mail der Adera Partner GmbH bauen.

    python3 -I werkzeuge/unterlagen/festtage/bauen.py <ziel> [--nur-story]

Schreibt nach <ziel>:
- Adera-Partner-Festtage-2026.png        1200 x 1540, 192 dpi: Outlook setzt es mit 600 px Breite ein
- Adera-Partner-Festtage-2026.gif        600 x 770 mit fallendem Schnee, zum Einfügen in eine eigene Mail
- Adera-Partner-Festtage-2026.eml        Outlook (Windows) öffnet es als neue Mail mit Karte und Text
- Adera-Partner-Festtage-2026-Story.mp4  9:16, 1080 x 1920, 12 s ohne Ton: Instagram-Story, WhatsApp-Status
- Adera-Partner-Festtage-2026-Story.png  dasselbe als Bild
- mail-text.md                           Betreff, Text, Abwesenheitsnotiz, Text zur Story und Hinweise

--nur-story baut nur die Story und mail-text.md neu (die .eml bekäme sonst neue Trennzeilen).
Braucht Node mit Playwright, ffmpeg und Pillow. Die Karte steht in karte.html, die Story in story.html
(Daten im Text und im Plankopf), der Text der Mail hier unten.
"""
import html
import io
import os
import shutil
import subprocess
import sys
import tempfile
from email import message_from_bytes, policy
from email.message import EmailMessage
from pathlib import Path

from PIL import Image

HIER = Path(__file__).resolve().parent
NAME = 'Adera-Partner-Festtage-2026'
BILDER = 60          # Filmbilder pro Durchlauf
TAKT = '100/7'       # 7 Hundertstel pro Bild, ein Durchlauf dauert 4.2 s
STORY = NAME + '-Story'
STORY_BILDER = 360   # 12 s mit 30 Bildern pro Sekunde (DAUER in story.html)
STORY_TAKT = 30

BETREFF = 'Schöne Festtage – Betriebsferien vom 18.12.2026 bis 4.1.2027'
AN = 'info@aderapartner.ch'
ALT = ('Adera Partner GmbH – Schöne Festtage. Betriebsferien vom 18.12.2026 bis und mit 4.1.2027, '
       'ab 5. Januar 2027 wieder im Einsatz. Notfallkontakt 056 402 10 00.')

ANREDE = 'Guten Tag'
ABSAETZE = [
    'Herzlichen Dank für das Vertrauen und die gute Zusammenarbeit im vergangenen Jahr.',
    'Wir wünschen Ihnen und Ihren Familien schöne und erholsame Festtage, einen guten Rutsch ins neue Jahr '
    'und vor allem beste Gesundheit.',
]
FERIEN_TITEL = 'Betriebsferien'
FERIEN = [
    'Büro und Baustellen sind vom 18. Dezember 2026 bis und mit 4. Januar 2027 geschlossen. '
    'Ab 5. Januar 2027 sind wir wieder für Sie im Einsatz.',
    'E-Mails werden in dieser Zeit nicht bearbeitet oder weitergeleitet.',
    'Notfallkontakt: 056 402 10 00',
]
GRUSS = ['Beste Grüsse', 'Ihr Adera Partner Team']
STORY_TEXT = ('Schöne Festtage! Herzlichen Dank für das Vertrauen und die gute Zusammenarbeit im vergangenen Jahr. '
              'Unsere Betriebsferien dauern vom 18.12.2026 bis und mit 4.1.2027, ab 5. Januar 2027 sind wir wieder '
              'für Sie im Einsatz. Im Notfall: 056 402 10 00')
FIRMA = ['Adera Partner GmbH', 'Industriestrasse 107', '8957 Spreitenbach', 'Telefon 056 402 10 00']
MAIL, WEB = 'info@aderapartner.ch', 'www.aderapartner.ch'

ABWESEND = [
    'Guten Tag',
    'Vielen Dank für Ihre Nachricht. Büro und Baustellen sind vom 18. Dezember 2026 bis und mit '
    '4. Januar 2027 geschlossen. E-Mails werden in dieser Zeit nicht bearbeitet oder weitergeleitet. '
    'Ab 5. Januar 2027 sind wir wieder für Sie im Einsatz.',
    'Im Notfall erreichen Sie uns unter 056 402 10 00.',
    'Beste Grüsse\nAdera Partner GmbH',
]


def lauf(*befehl, **kw):
    subprocess.run(befehl, check=True, **kw)


def aufnehmen(ordner, massstab, bilder, seite='karte.html', breite=600, hoehe=770):
    env = dict(os.environ)
    if not env.get('NODE_PATH'):
        env['NODE_PATH'] = subprocess.run(['npm', 'root', '-g'], check=True, capture_output=True,
                                          text=True).stdout.strip()
    lauf('node', str(HIER / 'aufnehmen.js'), str(ordner), str(massstab), str(bilder), seite, str(breite),
         str(hoehe), env=env)


def story(tmp, ziel):
    aufnehmen(tmp / 'story', 1, 0, 'story.html', 1080, 1920)
    Image.open(tmp / 'story' / 'story.png').convert('RGB').save(ziel / (STORY + '.png'), optimize=True)
    aufnehmen(tmp / 'sf', 1, STORY_BILDER, 'story.html', 1080, 1920)
    lauf('ffmpeg', '-v', 'error', '-y', '-framerate', str(STORY_TAKT), '-i', str(tmp / 'sf' / 'f%03d.png'),
         '-c:v', 'libx264', '-preset', 'slow', '-crf', '17', '-pix_fmt', 'yuv420p', '-movflags', '+faststart',
         str(ziel / (STORY + '.mp4')))
    shutil.rmtree(tmp / 'sf')


def gif(ordner, ziel):
    muster, palette = str(ordner / 'f%03d.png'), str(ordner / 'palette.png')
    lauf('ffmpeg', '-v', 'error', '-y', '-framerate', TAKT, '-i', muster,
         '-vf', 'palettegen=max_colors=256:stats_mode=full', palette)
    lauf('ffmpeg', '-v', 'error', '-y', '-framerate', TAKT, '-i', muster, '-i', palette,
         '-lavfi', 'paletteuse=dither=none:diff_mode=rectangle', '-loop', '0', str(ziel))


def text_plain():
    teile = [ANREDE, *ABSAETZE, FERIEN_TITEL + '\n' + FERIEN[0], *FERIEN[1:],
             '\n'.join(GRUSS), '\n'.join(FIRMA + [MAIL, WEB])]
    return '\n\n'.join(teile) + '\n'


def text_html(cid):
    e = html.escape
    p = 'margin:0 0 12px 0;'
    zeilen = [
        '<!DOCTYPE html>',
        '<html lang="de-CH">',
        '<head><meta http-equiv="Content-Type" content="text/html; charset=utf-8">'
        '<meta name="viewport" content="width=device-width, initial-scale=1"><title>%s</title></head>' % e(BETREFF),
        '<body style="margin:0;padding:0;">',
        '<div style="font-family:Arial,Helvetica,sans-serif;font-size:10pt;line-height:1.4;color:#222222;">',
        '<p style="margin:0 0 20px 0;"><img src="cid:%s" width="600" height="770" alt="%s" '
        'style="display:block;width:600px;max-width:100%%;height:auto;border:0;"></p>' % (cid, e(ALT)),
        '<p style="%s">%s</p>' % (p, e(ANREDE)),
    ]
    zeilen += ['<p style="%s">%s</p>' % (p, e(a)) for a in ABSAETZE]
    zeilen.append('<p style="margin:18px 0 4px 0;font-size:12pt;font-weight:bold;">%s</p>' % e(FERIEN_TITEL))
    zeilen += ['<p style="%s">%s</p>' % (p, e(a)) for a in FERIEN[:-1]]
    zeilen.append('<p style="%s"><b>%s</b></p>' % (p, e(FERIEN[-1])))
    zeilen.append('<p style="margin:18px 0 12px 0;">%s</p>' % '<br>'.join(e(g) for g in GRUSS))
    link = 'color:#009ee3;text-decoration:none;'
    zeilen.append('<p style="margin:0;color:#555555;">%s<br><a href="mailto:%s" style="%s">%s</a><br>'
                  '<a href="https://%s" style="%s">%s</a></p>'
                  % ('<br>'.join(e(f) for f in FIRMA), MAIL, link, MAIL, WEB, link, WEB))
    zeilen += ['</div>', '</body>', '</html>']
    return '\n'.join(zeilen) + '\n'


def eml(gif_pfad, ziel):
    cid = 'festtage-2026@aderapartner.ch'
    m = EmailMessage()
    m['X-Unsent'] = '1'                  # Outlook öffnet die Datei als neue Mail zum Senden
    m['To'] = AN
    m['Subject'] = BETREFF
    m.set_content(text_plain(), cte='quoted-printable')
    m.add_alternative(text_html(cid), subtype='html', cte='quoted-printable')
    m.get_payload()[1].add_related(gif_pfad.read_bytes(), maintype='image', subtype='gif', cid='<%s>' % cid,
                                   filename=NAME + '.gif', disposition='inline')
    ziel.write_bytes(m.as_bytes(policy=policy.SMTP))


def md(ziel):
    def absatz(liste):
        return '\n\n'.join(liste)
    teile = [
        '# Festtage 2026 – Adera Partner GmbH',
        '## Betreff',
        BETREFF,
        '## Text (unter der Karte)',
        absatz([ANREDE, *ABSAETZE, '**%s**  \n%s' % (FERIEN_TITEL, FERIEN[0]), *FERIEN[1:],
                '  \n'.join(GRUSS), '  \n'.join(FIRMA + [MAIL, WEB])]),
        '## Abwesenheitsnotiz (18.12.2026 bis und mit 4.1.2027)',
        absatz([a.replace('\n', '  \n') for a in ABWESEND]),
        '## Versand',
        '\n'.join([
            '- Outlook (klassisch, Windows): `%s.eml` doppelklicken. Die Mail ist fertig, «An» ist %s.' % (NAME, AN),
            '- Alle anderen Empfänger ins **BCC**, nie ins «An» oder «Cc»: Sonst sieht jeder alle Adressen (Datenschutz).',
            '- Bei Microsoft 365 gehen höchstens 500 Empfänger pro Mail, sonst in mehrere Mails aufteilen.',
            '- Anderes Mailprogramm: neue Mail, `%s.gif` als Bild einfügen, den Text darunter kopieren.' % NAME,
            '- `%s.png` ist dieselbe Karte ohne Bewegung, scharf zum Drucken oder für LinkedIn.' % NAME,
        ]),
        '## Instagram und WhatsApp (Story 9:16)',
        '\n'.join([
            '- `%s.mp4`: Film 12 s, 1080 × 1920, ohne Ton. Für die Instagram-Story und den WhatsApp-Status. '
            'Der Heizkreis füllt sich mit warmem Wasser, die Lichter gehen an, dann der Stern.' % STORY,
            '- `%s.png`: dasselbe als Bild, wenn ein Film nicht geht.' % STORY,
            '- Oben und unten ist Platz frei für die Leisten der Apps (Profil oben, Antwortfeld unten).',
            '- Musik nur aus der App dazunehmen: Bei Firmenkonten zeigt Instagram nur Musik, die dafür freigegeben ist.',
        ]),
        '### Text zum Beitrag',
        STORY_TEXT,
    ]
    ziel.write_text('\n\n'.join(teile) + '\n', encoding='utf-8')


def pruefen(ziel):
    png = Image.open(ziel / (NAME + '.png'))
    assert png.size == (1200, 1540), png.size
    assert round(png.info['dpi'][0]) == 192, png.info.get('dpi')
    logo = png.convert('RGB').crop((70, 66, 470, 154))          # Bereich des Logos
    cyan = sum(1 for r, g, b in logo.get_flattened_data() if b > 180 and r < 60 and 120 < g < 190)
    assert cyan > 2000, 'Logo fehlt (%d Pixel cyan)' % cyan
    g = Image.open(ziel / (NAME + '.gif'))
    assert g.size == (600, 770) and g.n_frames == BILDER, (g.size, g.n_frames)
    m = message_from_bytes((ziel / (NAME + '.eml')).read_bytes(), policy=policy.default)
    assert m['X-Unsent'] == '1' and m['To'] == AN and m['Subject'] == BETREFF
    teile = [t.get_content_type() for t in m.walk()]
    assert teile == ['multipart/alternative', 'text/plain', 'multipart/related', 'text/html', 'image/gif'], teile
    bild = Image.open(io.BytesIO(list(m.walk())[-1].get_content()))
    assert bild.size == (1200, 1540) and bild.n_frames == BILDER, (bild.size, bild.n_frames)
    texte = [t.get_content() for t in m.walk() if t.get_content_maintype() == 'text']
    texte.append((ziel / 'mail-text.md').read_text(encoding='utf-8'))
    for a in ('ß', 'Morgee'):
        assert not any(a in x for x in texte), a
    pruefen_story(ziel)
    groessen = {f: (ziel / f).stat().st_size for f in sorted(os.listdir(ziel))}
    for f, s in groessen.items():
        print('%-36s %7.0f KB' % (f, s / 1024))


def pruefen_story(ziel):
    png = Image.open(ziel / (STORY + '.png'))
    assert png.size == (1080, 1920), png.size
    logo = png.convert('RGB').crop((300, 270, 780, 390))         # Tafel mit dem Logo
    cyan = sum(1 for r, g, b in logo.get_flattened_data() if b > 180 and r < 60 and 120 < g < 190)
    assert cyan > 3000, 'Logo fehlt in der Story (%d Pixel cyan)' % cyan
    info = subprocess.run(['ffprobe', '-v', 'error', '-show_entries',
                           'stream=codec_type,codec_name,width,height,pix_fmt,nb_frames', '-of', 'csv=p=0',
                           str(ziel / (STORY + '.mp4'))], check=True, capture_output=True, text=True).stdout.split()
    assert info == ['h264,video,1080,1920,yuv420p,%d' % STORY_BILDER], info     # ein Videostrom, kein Ton


def main():
    if len(sys.argv) not in (2, 3) or (len(sys.argv) == 3 and sys.argv[2] != '--nur-story'):
        sys.exit(__doc__)
    ziel = Path(sys.argv[1]).resolve()
    ziel.mkdir(parents=True, exist_ok=True)
    if len(sys.argv) == 3:
        with tempfile.TemporaryDirectory() as tmp:
            story(Path(tmp), ziel)
        md(ziel / 'mail-text.md')
        pruefen(ziel)
        return
    with tempfile.TemporaryDirectory() as tmp:
        tmp = Path(tmp)
        story(tmp, ziel)
        aufnehmen(tmp / 'still', 2, 0)
        Image.open(tmp / 'still' / 'karte.png').convert('RGB').save(ziel / (NAME + '.png'), dpi=(192, 192),
                                                                     optimize=True)
        aufnehmen(tmp / 'f1', 1, BILDER)
        gif(tmp / 'f1', ziel / (NAME + '.gif'))
        aufnehmen(tmp / 'f2', 2, BILDER)
        gif(tmp / 'f2', tmp / 'mail.gif')
        eml(tmp / 'mail.gif', ziel / (NAME + '.eml'))
        shutil.rmtree(tmp / 'f1')
        shutil.rmtree(tmp / 'f2')
    md(ziel / 'mail-text.md')
    pruefen(ziel)


if __name__ == '__main__':
    main()
