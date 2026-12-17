/* Festtagskarte aufnehmen (Chromium über Playwright).
   node aufnehmen.js <ordner> <massstab> <bilder> [seite] [breite] [hoehe]
   bilder = 0: ein Standbild <ordner>/<seite>.png, sonst so viele Filmbilder <ordner>/f000.png …
   seite: karte.html (Mail, 600 × 770, Standard) oder story.html (9:16, 1080 × 1920). */
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

(async () => {
  const ziel = path.resolve(process.argv[2]);
  const massstab = +(process.argv[3] || 1);
  const n = +(process.argv[4] || 0);
  const seite = process.argv[5] || 'karte.html';
  const breite = +(process.argv[6] || 600), hoehe = +(process.argv[7] || 770);
  fs.mkdirSync(ziel, { recursive: true });
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: breite, height: hoehe }, deviceScaleFactor: massstab });
  const fehler = [];
  p.on('pageerror', e => fehler.push(String(e)));
  p.on('requestfailed', r => fehler.push('fehlt: ' + r.url()));
  await p.goto('file://' + path.join(__dirname, seite));
  await p.waitForFunction(() => window.bereit === true);
  await p.waitForTimeout(500);
  if (!n) {
    await p.screenshot({ path: path.join(ziel, path.basename(seite, '.html') + '.png') });
  } else {
    for (let i = 0; i < n; i++) {
      await p.evaluate(t => window.render(t, true), i / n);
      await p.screenshot({ path: path.join(ziel, 'f' + String(i).padStart(3, '0') + '.png') });
    }
  }
  await b.close();
  if (fehler.length) { console.error(fehler.join('\n')); process.exit(1); }
  console.log(n ? n + ' Filmbilder' : 'Standbild', '– Massstab', massstab, '–', seite);
})();
