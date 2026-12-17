/* Festtagskarte aufnehmen (Chromium über Playwright).
   node aufnehmen.js <ordner> <massstab> <bilder>
   bilder = 0: ein Standbild <ordner>/karte.png, sonst so viele Filmbilder <ordner>/f000.png … */
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

(async () => {
  const ziel = path.resolve(process.argv[2]);
  const massstab = +(process.argv[3] || 1);
  const n = +(process.argv[4] || 0);
  fs.mkdirSync(ziel, { recursive: true });
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 600, height: 770 }, deviceScaleFactor: massstab });
  const fehler = [];
  p.on('pageerror', e => fehler.push(String(e)));
  p.on('requestfailed', r => fehler.push('fehlt: ' + r.url()));
  await p.goto('file://' + path.join(__dirname, 'karte.html'));
  await p.waitForFunction(() => window.bereit === true);
  await p.waitForTimeout(500);
  if (!n) {
    await p.screenshot({ path: path.join(ziel, 'karte.png') });
  } else {
    for (let i = 0; i < n; i++) {
      await p.evaluate(t => window.render(t, true), i / n);
      await p.screenshot({ path: path.join(ziel, 'f' + String(i).padStart(3, '0') + '.png') });
    }
  }
  await b.close();
  if (fehler.length) { console.error(fehler.join('\n')); process.exit(1); }
  console.log(n ? n + ' Filmbilder' : 'Standbild', '– Massstab', massstab);
})();
