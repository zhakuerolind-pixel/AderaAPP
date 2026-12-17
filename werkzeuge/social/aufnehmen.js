/* Beitrag aufnehmen (Chromium über Playwright), Bild für Bild.
   node aufnehmen.js <seite.html> <ordner> [fps] [--nur-bild]
   Schreibt <ordner>/bild.png (Standbild), bei einem Film <ordner>/f0000.png … (fps Bilder pro Sekunde),
   bei einem Karussell <ordner>/folie-1.png …, dazu <ordner>/info.json (Grösse, Dauer, Folien, Stand).
   Bricht ab, wenn die Seite einen Fehler meldet oder eine Datei fehlt. */
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

(async () => {
  const seite = path.resolve(process.argv[2]);
  const ziel = path.resolve(process.argv[3]);
  const fps = +(process.argv[4] || 30);
  const nurBild = process.argv.includes('--nur-bild');
  fs.mkdirSync(ziel, { recursive: true });
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
  const fehler = [];
  p.on('pageerror', e => fehler.push(String(e)));
  p.on('requestfailed', r => fehler.push('fehlt: ' + r.url()));
  p.on('console', m => { if (m.type() === 'error') fehler.push('Konsole: ' + m.text()); });
  await p.goto('file://' + seite);
  await p.waitForFunction(() => window.bereit === true || !!window.fehler, null, { timeout: 120000 });
  const f0 = await p.evaluate(() => window.fehler);
  if (f0) { console.error(f0); process.exit(1); }
  const info = await p.evaluate(() => ({ g: window.ADERA.groesse, dauer: window.DAUER, folien: window.FOLIEN, stand: window.STAND }));
  await p.setViewportSize({ width: info.g[0], height: info.g[1] });
  await p.evaluate(s => window.zeichne(s), info.stand);
  await p.screenshot({ path: path.join(ziel, 'bild.png') });
  let n = 0;
  if (!nurBild && info.folien) {
    for (let i = 0; i < info.folien; i++) {
      await p.evaluate(s => window.zeichne(s), i);
      await p.screenshot({ path: path.join(ziel, 'folie-' + (i + 1) + '.png') });
    }
    n = info.folien;
  } else if (!nurBild && info.dauer > 0) {
    n = Math.round(info.dauer * fps);
    for (let i = 0; i < n; i++) {
      await p.evaluate(s => window.zeichne(s), i / fps);
      await p.screenshot({ path: path.join(ziel, 'f' + String(i).padStart(4, '0') + '.png') });
    }
  }
  await b.close();
  if (fehler.length) { console.error(fehler.join('\n')); process.exit(1); }
  fs.writeFileSync(path.join(ziel, 'info.json'), JSON.stringify({ groesse: info.g, dauer: info.dauer || 0, folien: info.folien || 0, stand: info.stand, fps: fps, bilder: n }));
  console.log(path.basename(seite) + ': ' + info.g.join(' × ') + (info.folien ? ', ' + n + ' Folien' : n ? ', ' + n + ' Filmbilder' : ', Standbild'));
})();
