/* =============================================================================
   Favicons und App-Symbole aus den eigenen Logos erzeugen.
   Genommen wird das Zeichen links im Logo (Quadrat mit Dach und Fenstern).

   Aufruf im Ordner AderaAPP (braucht Node und Playwright mit Chromium):
     node werkzeuge/icons-erzeugen.js

   Schreibt in website-neu/:
     favicon.ico                                  neutral (16 und 32 px), aus assets/img/logo-adera.svg
     assets/icons/apple-touch-icon.png            neutral, 180 px
     assets/icons/haustechnik/…                   aus assets/img/logo-adera-partner.svg
     assets/icons/immobilien/…                    aus assets/img/logo-adera-immobilien.svg
       favicon.ico (16 und 32 px), apple-touch-icon.png (180 px), icon-192.png, icon-512.png
   Die Dateien site.webmanifest in den Firmenordnern sind von Hand geschrieben.
   Nach einem neuen Logo: Datei in assets/img/ ersetzen, Skript laufen lassen, committen.
   ============================================================================= */
'use strict';
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const WEB = path.join(__dirname, '..', 'website-neu');
const QUELLEN = [
  { logo: 'assets/img/logo-adera.svg', ziel: '', neutral: true },
  { logo: 'assets/img/logo-adera-partner.svg', ziel: 'assets/icons/haustechnik' },
  { logo: 'assets/img/logo-adera-immobilien.svg', ziel: 'assets/icons/immobilien' }
];

function svgOhneKopf(datei) {
  return fs.readFileSync(path.join(WEB, datei), 'utf8').replace(/<\?xml[^>]*\?>/, '').trim();
}
function viewBox(svg) {
  return /viewBox="([^"]+)"/.exec(svg)[1].trim().split(/[\s,]+/).map(Number);
}
function mitViewBox(svg, vb) {
  /* eigene Grösse und Ausschnitt setzen, alles andere bleibt */
  return svg.replace(/<svg\b[^>]*>/, function (tag) {
    tag = tag.replace(/\s(width|height|viewBox)="[^"]*"/g, '');
    return tag.replace(/<svg/, '<svg viewBox="' + vb.join(' ') + '" width="100%" height="100%" preserveAspectRatio="xMidYMid meet"');
  });
}

/* Zeichen im Logo finden: Logo gross zeichnen, dann das Quadrat oben links ausmessen */
async function zeichenFinden(page, svg) {
  const vb = viewBox(svg);
  const H = 600, W = Math.round(H * vb[2] / vb[3]);
  await page.setViewportSize({ width: W, height: H });
  await page.setContent('<body style="margin:0;background:transparent"><div style="width:' + W + 'px;height:' + H + 'px">' + mitViewBox(svg, vb) + '</div></body>');
  const m = await page.evaluate(async function (g) {
    const svgEl = document.querySelector('svg');
    const xml = new XMLSerializer().serializeToString(svgEl);
    const img = new Image();
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(xml);
    await img.decode();
    const c = document.createElement('canvas'); c.width = g.W; c.height = g.H;
    const x = c.getContext('2d'); x.drawImage(img, 0, 0, g.W, g.H);
    const d = x.getImageData(0, 0, g.W, g.H).data;
    const a = function (px, py) { return d[(py * g.W + px) * 4 + 3] > 128; };
    let oben = -1, links = -1;
    for (let py = 0; py < g.H && oben < 0; py++) for (let px = 0; px < g.W / 4; px++) if (a(px, py)) { oben = py; break; }
    for (let px = 0; px < g.W && links < 0; px++) for (let py = 0; py < g.H; py++) if (a(px, py)) { links = px; break; }
    let rechts = links; const zeile = oben + 3;
    while (rechts < g.W && a(rechts, zeile)) rechts++;
    return { oben: oben, links: links, seite: rechts - links };
  }, { W: W, H: H });
  if (m.oben < 0 || m.seite < H * 0.5) throw new Error('Zeichen im Logo nicht gefunden');
  const k = vb[3] / H;   /* Einheiten pro Pixel */
  return [vb[0] + m.links * k, vb[1] + m.oben * k, m.seite * k, m.seite * k];
}

async function png(page, svg, vb, groesse, rand, hintergrund) {
  const innen = Math.round(groesse * (1 - 2 * rand));
  await page.setViewportSize({ width: groesse, height: groesse });
  await page.setContent('<body style="margin:0;background:transparent"><div style="width:' + groesse + 'px;height:' + groesse + 'px;display:grid;place-items:center;background:' + (hintergrund || 'transparent') + '">' +
    '<div style="width:' + innen + 'px;height:' + innen + 'px">' + mitViewBox(svg, vb) + '</div></div></body>');
  return page.screenshot({ omitBackground: !hintergrund, clip: { x: 0, y: 0, width: groesse, height: groesse } });
}

/* ICO mit PNG-Bildern (alle heutigen Browser) */
function ico(bilder) {
  const kopf = Buffer.alloc(6 + 16 * bilder.length);
  kopf.writeUInt16LE(0, 0); kopf.writeUInt16LE(1, 2); kopf.writeUInt16LE(bilder.length, 4);
  let pos = kopf.length;
  bilder.forEach(function (b, i) {
    const o = 6 + 16 * i;
    kopf.writeUInt8(b.groesse >= 256 ? 0 : b.groesse, o); kopf.writeUInt8(b.groesse >= 256 ? 0 : b.groesse, o + 1);
    kopf.writeUInt8(0, o + 2); kopf.writeUInt8(0, o + 3);
    kopf.writeUInt16LE(1, o + 4); kopf.writeUInt16LE(32, o + 6);
    kopf.writeUInt32LE(b.daten.length, o + 8); kopf.writeUInt32LE(pos, o + 12);
    pos += b.daten.length;
  });
  return Buffer.concat([kopf].concat(bilder.map(function (b) { return b.daten; })));
}

(async function () {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  for (const q of QUELLEN) {
    const svg = svgOhneKopf(q.logo);
    const vb = await zeichenFinden(page, svg);
    const ordner = path.join(WEB, q.ziel);
    fs.mkdirSync(ordner, { recursive: true });
    const klein = [];
    for (const g of [16, 32]) klein.push({ groesse: g, daten: await png(page, svg, vb, g, 0, null) });
    fs.writeFileSync(path.join(ordner, 'favicon.ico'), ico(klein));
    const touch = await png(page, svg, vb, 180, 0.17, '#ffffff');
    if (q.neutral) {
      fs.mkdirSync(path.join(WEB, 'assets/icons'), { recursive: true });
      fs.writeFileSync(path.join(WEB, 'assets/icons/apple-touch-icon.png'), touch);
    } else {
      fs.writeFileSync(path.join(ordner, 'apple-touch-icon.png'), touch);
      for (const g of [192, 512]) fs.writeFileSync(path.join(ordner, 'icon-' + g + '.png'), await png(page, svg, vb, g, 0.18, '#ffffff'));
    }
    console.log(q.logo, '->', q.ziel || '(Hauptordner)', 'Zeichen', vb.map(function (v) { return v.toFixed(2); }).join(' '));
  }
  await browser.close();
})().catch(function (e) { console.error(e); process.exit(1); });
