#!/usr/bin/env python3
"""Beiträge für Instagram und WhatsApp bauen (Adera Partner GmbH und Adera Immobilien AG).

  python3 -I werkzeuge/social/bauen.py <ziel> [--nur partner/Zahlen,immobilien/Verkaufen] [--zip] [--galerie <ordner>]

Liest liste.json neben diesem Skript. Pro Beitrag:
  seite (Film)       Die Seite wird Bild für Bild aufgenommen (aufnehmen.js). Daraus <NN>-<name>.mp4
                     (H.264, 30 Bilder/s, ohne Ton) und <NN>-<name>-Titelbild.png (Stand aus der Seite).
  seite (Karussell)  <NN>-<name>/01.png, 02.png … (1080 × 1350).
  film + bild        Fertige Dateien aus dem Repository übernehmen (z.B. die Festtags-Story).
  karte              Ein Bild auf 1080 × 1350 (4:5) setzen, Rand weiss.
Pro Firma kommt Texte.txt dazu: wo brauchen, Text zum Beitrag, Hashtags.
  --zip      pro Firma <ordner>.zip neben die Ordner.
  --galerie  Galerie-Seite (galerie.html mit allen Dateien) in <ordner>, zum Hochladen als Claude-Artefakt.
  --ohne-aufnahme  nichts neu aufnehmen, nur Texte, ZIP und Galerie aus dem letzten Lauf.
  --firma immobilien  nur eine Firma ganz neu bauen, die andere bleibt wie im letzten Lauf.
             Ohne ZIP: Dateien, die claude.ai nicht prüfen kann, sperren das Teilen nach aussen.
Filme, Bilder und ZIPs gehören nicht ins Repository (es ist öffentlich, und die Dateien sind gross).
Aufnehmen braucht Playwright mit Chromium (NODE_PATH setzt das Skript selbst) und ffmpeg.
"""
import argparse
import json
import os
import shutil
import subprocess
import sys
import tempfile
import zipfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from PIL import Image

HIER = Path(__file__).resolve().parent
REPO = HIER.parent.parent
FPS = 30
POST = (1080, 1350)
STAND = 'Dezember 2026'

SO_BRAUCHEN = [
    'Filme (MP4, 1080 × 1920, 9:16): für Story, Reel und WhatsApp-Status. Die Filme haben keinen Ton.',
    'Titelbild (PNG): beim Reel als Titelbild wählen. Geht ein Film einmal nicht, das Titelbild als Story nehmen.',
    'Karussell (Ordner mit 01.png, 02.png …, 1080 × 1350, 4:5): im Feed alle Bilder in dieser Reihenfolge auswählen.',
    'Oben und unten ist Platz frei für die Leisten von Instagram und WhatsApp. Nicht zuschneiden.',
    'Musik nur in der App dazunehmen. Bei Firmenkonten zeigt Instagram nur Musik, die dafür freigegeben ist.',
    'Steht «Visualisierung» oder «Beispiel» im Bild, bleibt das stehen.',
]


def node_env():
    env = dict(os.environ)
    root = subprocess.run(['npm', 'root', '-g'], capture_output=True, text=True, check=True).stdout.strip()
    env['NODE_PATH'] = root + (os.pathsep + env['NODE_PATH'] if env.get('NODE_PATH') else '')
    return env


def aufnehmen(seite, ordner, env):
    r = subprocess.run(['node', str(HIER / 'aufnehmen.js'), str(HIER / seite), str(ordner), str(FPS)],
                       env=env, capture_output=True, text=True)
    if r.returncode:
        raise RuntimeError(f'{seite}: Aufnahme fehlgeschlagen\n{r.stdout}{r.stderr}')
    return json.loads((ordner / 'info.json').read_text())


def mp4(ordner, ziel):
    subprocess.run(['ffmpeg', '-y', '-v', 'error', '-framerate', str(FPS), '-i', str(ordner / 'f%04d.png'),
                    '-c:v', 'libx264', '-preset', 'slow', '-crf', '18', '-pix_fmt', 'yuv420p',
                    '-movflags', '+faststart', '-an', str(ziel)], check=True)


def pruefe_film(datei, groesse, bilder=None):
    r = subprocess.run(['ffprobe', '-v', 'error', '-count_frames', '-show_entries',
                        'stream=codec_type,codec_name,width,height,pix_fmt,nb_read_frames', '-of', 'json', str(datei)],
                       capture_output=True, text=True, check=True)
    st = json.loads(r.stdout)['streams']
    assert [s['codec_type'] for s in st] == ['video'], f'{datei.name}: nur ein Bildstrom erwartet, ohne Ton'
    s = st[0]
    assert (s['codec_name'], s['width'], s['height'], s['pix_fmt']) == ('h264', *groesse, 'yuv420p'), (datei.name, s)
    n = int(s['nb_read_frames'])
    if bilder is not None:
        assert n == bilder, (datei.name, n, bilder)
    return n / FPS


def pruefe_bild(datei, groesse):
    with Image.open(datei) as im:
        assert im.size == tuple(groesse), (datei.name, im.size, groesse)
        assert not im.getexif(), f'{datei.name}: hat EXIF'


def pruefe_text(firma, cfg, b):
    t = ' '.join([b['titel'], b['text'], b.get('tags', ''), b.get('hinweis', ''), b.get('wo', '')])
    assert 'ß' not in t, f'{b["name"]}: ß statt ss'
    andere = 'aderaimmobilien' if firma == 'partner' else 'aderapartner'
    assert andere not in t.lower(), f'{b["name"]}: E-Mail der anderen Firma'
    assert 'morgee' not in t.lower()
    if firma == 'immobilien' and 'zahlen' in b['name'].lower():
        assert 'unserer Familie' in b['text'], 'Zahlen Immobilien: Satz zur Familie fehlt'


def karte_4zu5(quelle, ziel):
    with Image.open(quelle) as im:
        im = im.convert('RGB')
        s = min(POST[0] / im.width, POST[1] / im.height)
        klein = im.resize((round(im.width * s), round(im.height * s)), Image.LANCZOS)
    blatt = Image.new('RGB', POST, (255, 255, 255))
    blatt.paste(klein, ((POST[0] - klein.width) // 2, (POST[1] - klein.height) // 2))
    blatt.save(ziel, optimize=True)


def beitrag(nr, b, firma, aus, tmp, env):
    """Baut einen Beitrag nach aus/ und gibt die Angaben für Texte und Galerie zurück."""
    basis = f'{nr:02d}-{b["name"]}'
    e = {'nr': nr, 'name': b['name'], 'titel': b['titel'], 'wo': b['wo'], 'text': b['text'],
         'tags': b.get('tags', ''), 'hinweis': b.get('hinweis', '')}
    if 'seite' in b:
        ordner = tmp / firma / basis
        info = aufnehmen(b['seite'], ordner, env)
        gr = info['groesse']
        e['groesse'] = gr
        if info['folien']:
            (aus / basis).mkdir(parents=True, exist_ok=True)
            e['art'], e['bilder'] = 'karussell', []
            for i in range(info['folien']):
                q, z = ordner / f'folie-{i + 1}.png', aus / basis / f'{i + 1:02d}.png'
                pruefe_bild(q, gr)
                shutil.copyfile(q, z)
                e['bilder'].append(f'{basis}/{z.name}')
        else:
            z = aus / f'{basis}.mp4'
            mp4(ordner, z)
            e['art'], e['film'], e['dauer'] = 'film', z.name, pruefe_film(z, gr, info['bilder'])
            t = aus / f'{basis}-Titelbild.png'
            pruefe_bild(ordner / 'bild.png', gr)
            shutil.copyfile(ordner / 'bild.png', t)
            e['titelbild'] = t.name
        shutil.rmtree(ordner)
    elif 'film' in b:
        z, t = aus / f'{basis}.mp4', aus / f'{basis}-Titelbild.png'
        shutil.copyfile(REPO / b['film'], z)
        shutil.copyfile(REPO / b['bild'], t)
        with Image.open(t) as im:
            gr = list(im.size)
        e.update(art='film', film=z.name, titelbild=t.name, groesse=gr, dauer=pruefe_film(z, gr))
        pruefe_bild(t, gr)
    elif 'karte' in b:
        z = aus / f'{basis}.png'
        karte_4zu5(REPO / b['karte'], z)
        pruefe_bild(z, POST)
        e.update(art='bild', bild=z.name, groesse=list(POST))
    else:
        raise ValueError(f'{basis}: seite, film oder karte fehlt')
    print(f'{firma}/{basis}: fertig', flush=True)
    return e


def dateiliste(e):
    if e['art'] == 'film':
        return [e['film'], e['titelbild']]
    if e['art'] == 'karussell':
        return [e['bilder'][0].split('/')[0] + '/ (' + str(len(e['bilder'])) + ' Bilder)']
    return [e['bild']]


def texte(cfg, eintraege, aus):
    z = [f'{cfg["firma"]} – Instagram und WhatsApp', f'Stand {STAND}', '', 'SO BRAUCHEN', '']
    z += ['- ' + s for s in SO_BRAUCHEN] + ['']
    for e in eintraege:
        z += ['', f'{e["nr"]:02d}  {e["titel"].upper()}', '']
        z += ['Dateien: ' + ', '.join(dateiliste(e))]
        if e['art'] == 'film':
            z += [f'Film: {e["dauer"]:.0f} s, {e["groesse"][0]} × {e["groesse"][1]}']
        z += ['Wo: ' + e['wo']]
        if e['hinweis']:
            z += ['Hinweis: ' + e['hinweis']]
        z += ['', 'Text zum Beitrag:', '', e['text'], '', e['tags'], '']
    (aus / 'Texte.txt').write_text('\n'.join(z), encoding='utf-8')


def zip_ordner(aus):
    z = aus.with_suffix('.zip')
    with zipfile.ZipFile(z, 'w') as zf:
        for f in sorted(aus.rglob('*')):
            if f.is_file():
                art = zipfile.ZIP_DEFLATED if f.suffix == '.txt' else zipfile.ZIP_STORED
                zf.write(f, f'{aus.name}/{f.relative_to(aus).as_posix()}', compress_type=art)
    with zipfile.ZipFile(z) as zf:
        assert zf.testzip() is None
    return z


def galerie(liste, ziel, alle, ordner):
    """Galerie-Seite: galerie.html als index.html, Dateien unter partner/ und immobilien/, Logos unter logo/."""
    ordner.mkdir(parents=True, exist_ok=True)
    daten = {}
    for firma, cfg in liste.items():
        quelle, z = ziel / cfg['ordner'], ordner / firma
        if z.exists():
            shutil.rmtree(z)
        shutil.copytree(quelle, z, ignore=shutil.ignore_patterns('*.txt'))
        daten[firma] = {'firma': cfg['firma'], 'ordner': cfg['ordner'], 'beitraege': alle[firma]}
    (ordner / 'logo').mkdir(exist_ok=True)
    for n in ('logo-adera-partner.svg', 'logo-adera-immobilien.svg'):
        shutil.copyfile(REPO / 'website-neu/assets/img' / n, ordner / 'logo' / n)
    roh = json.dumps({'stand': STAND, 'soBrauchen': SO_BRAUCHEN, 'firmen': daten}, ensure_ascii=False)
    html = (HIER / 'galerie.html').read_text(encoding='utf-8')
    assert html.count('/*DATEN*/null') == 1
    (ordner / 'index.html').write_text(html.replace('/*DATEN*/null', roh.replace('<', '\\u003c')), encoding='utf-8')


def main():
    ap = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    ap.add_argument('ziel', type=Path)
    ap.add_argument('--nur', default='', help='z.B. partner/Zahlen,immobilien/Verkaufen (andere bleiben, wie sie sind)')
    ap.add_argument('--zip', action='store_true')
    ap.add_argument('--galerie', type=Path)
    ap.add_argument('--parallel', type=int, default=2)
    ap.add_argument('--ohne-aufnahme', action='store_true', help='nichts neu aufnehmen, nur Texte, ZIP und Galerie')
    ap.add_argument('--firma', default='', help='nur diese Firma ganz neu bauen (partner oder immobilien), die andere bleibt')
    a = ap.parse_args()
    liste = json.loads((HIER / 'liste.json').read_text(encoding='utf-8'))
    nur = {x.strip() for x in a.nur.split(',') if x.strip()} or ({'-'} if a.ohne_aufnahme else set())
    ziel = a.ziel.resolve()
    env = node_env()
    tmp = Path(tempfile.mkdtemp(prefix='social-', dir=os.environ.get('TMPDIR')))
    alle, auftraege = {}, []
    try:
        with ThreadPoolExecutor(max_workers=max(1, a.parallel)) as pool:
            for firma, cfg in liste.items():
                aus = ziel / cfg['ordner']
                if a.firma and firma not in a.firma.split(','):
                    continue
                if not nur and aus.exists():
                    shutil.rmtree(aus)  # ganz neu bauen, damit keine alten Nummern liegen bleiben
                aus.mkdir(parents=True, exist_ok=True)
                for nr, b in enumerate(cfg['beitraege'], 1):
                    pruefe_text(firma, cfg, b)
                    if nur and f'{firma}/{b["name"]}' not in nur:
                        continue
                    auftraege.append((firma, nr, pool.submit(beitrag, nr, b, firma, aus, tmp, env)))
            fertig = {(f, nr): fu.result() for f, nr, fu in auftraege}
    finally:
        shutil.rmtree(tmp, ignore_errors=True)
    # Angaben für Beiträge, die diesmal nicht gebaut wurden, aus der letzten Liste nehmen
    alt = {}
    lf = ziel / 'beitraege.json'
    if lf.exists():
        alt = json.loads(lf.read_text(encoding='utf-8'))
    for firma, cfg in liste.items():
        alle[firma] = []
        frueher = {e['name']: e for e in alt.get(firma, [])}
        for nr, b in enumerate(cfg['beitraege'], 1):
            e = fertig.get((firma, nr)) or frueher.get(b['name'])
            if e is None:
                sys.exit(f'{firma}/{b["name"]}: noch nicht gebaut, ohne --nur bauen')
            # Texte immer aus der Liste (dort werden sie geändert)
            e.update(nr=nr, titel=b['titel'], wo=b['wo'], text=b['text'], tags=b.get('tags', ''), hinweis=b.get('hinweis', ''))
            alle[firma].append(e)
        texte(cfg, alle[firma], ziel / cfg['ordner'])
    lf.write_text(json.dumps(alle, ensure_ascii=False, indent=1), encoding='utf-8')
    if a.zip:
        for cfg in liste.values():
            z = zip_ordner(ziel / cfg['ordner'])
            print(f'{z.name}: {z.stat().st_size / 1e6:.1f} MB')
    if a.galerie:
        galerie(liste, ziel, alle, a.galerie.resolve())
        print(f'Galerie: {a.galerie}')


if __name__ == '__main__':
    main()
