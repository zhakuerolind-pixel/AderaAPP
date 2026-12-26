// Prüft die zwei Vorschau-Ordner: alle Seiten am PC und am Handy durchscrollen, fehlende Dateien und Fehler melden.
// Aufruf: NODE_PATH=$(npm root -g) node werkzeuge/vorschau/pruefen.js <ziel von bauen.py>
// Erwartet ist nur «404 api/auth.php?action=status» im Admin (die Vorschau hat kein PHP).
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium, devices } = require('playwright');
const OUT = process.argv[2];
const TYP = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.webp': 'image/webp', '.woff2': 'font/woff2', '.mp4': 'video/mp4' };

function server(root, port) {
  return new Promise(res => {
    const s = http.createServer((q, r) => {
      const u = decodeURIComponent(q.url.split('?')[0]);
      let f = path.join(root, u.endsWith('/') ? u + 'index.html' : u);
      if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end('404'); }
      const st = fs.statSync(f), typ = TYP[path.extname(f)] || 'application/octet-stream';
      const rg = q.headers.range && /bytes=(\d*)-(\d*)/.exec(q.headers.range);
      if (rg) {
        const a = rg[1] ? +rg[1] : 0, b = rg[2] ? +rg[2] : st.size - 1;
        r.writeHead(206, { 'Content-Type': typ, 'Content-Range': `bytes ${a}-${b}/${st.size}`, 'Accept-Ranges': 'bytes', 'Content-Length': b - a + 1 });
        return fs.createReadStream(f, { start: a, end: b }).pipe(r);
      }
      r.writeHead(200, { 'Content-Type': typ, 'Content-Length': st.size, 'Accept-Ranges': 'bytes' });
      fs.createReadStream(f).pipe(r);
    }).listen(port, '127.0.0.1', () => res(s));
  });
}

function slugs(root, firma) {
  global.window = {};
  delete require.cache[path.join(root, 'content/content.js')];
  require(path.join(root, 'content/content.js'));
  const F = global.window.ADERA_CONTENT[firma] || {};
  return (F.seiten || []).filter(s => s.aktiv !== false && s.slug).map(s => s.slug);
}

(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const bericht = {};
  for (const [key, firma, port] of [['h', 'haustechnik', 8361], ['i', 'immobilien', 8362]]) {
    const root = path.join(OUT, key);
    const srv = await server(root, port);
    const seiten = ['index.html', 'impressum.html', 'datenschutz.html', 'admin/index.html'].concat(slugs(root, firma).map(s => 'index.html?seite=' + s));
    const fehlt = new Set(), fehler = [];
    for (const [art, opt] of [['pc', { viewport: { width: 1440, height: 900 } }], ['handy', devices['iPhone 13']]]) {
      const ctx = await browser.newContext(Object.assign({ deviceScaleFactor: 1 }, opt, { serviceWorkers: 'block' }));
      for (const s of seiten) {
        const page = await ctx.newPage();
        page.on('response', r => { if (r.status() >= 400 && r.url().startsWith('http://127.0.0.1')) fehlt.add(r.status() + ' ' + r.url().replace(/^http:\/\/127\.0\.0\.1:\d+\//, '')); });
        page.on('requestfailed', r => { const u = r.url(); if (u.startsWith('http://127.0.0.1') && !/ERR_ABORTED/.test(r.failure().errorText)) fehlt.add('fehlgeschlagen ' + u.replace(/^http:\/\/127\.0\.0\.1:\d+\//, '') + ' ' + r.failure().errorText); });
        page.on('pageerror', e => fehler.push(`${art} ${s}: ${e.message.slice(0, 160)}`));
        page.on('console', m => { if (m.type() === 'error') fehler.push(`${art} ${s} console: ${m.text().slice(0, 160)}`); });
        try {
          await page.goto(`http://127.0.0.1:${port}/${s}`, { waitUntil: 'load', timeout: 45000 });
          await page.waitForTimeout(800);
          if (!s.startsWith('admin')) {
            const h = await page.evaluate(() => document.documentElement.scrollHeight);
            const vh = opt.viewport ? opt.viewport.height : 664;
            for (let y = 0; y < h + vh; y += Math.round(vh * 0.6)) {
              await page.evaluate(y => window.scrollTo(0, y), y);
              await page.waitForTimeout(140);
            }
            await page.waitForTimeout(600);
          } else {
            await page.waitForTimeout(1500);
          }
        } catch (e) { fehler.push(`${art} ${s}: ${e.message.slice(0, 160)}`); }
        await page.close();
      }
      await ctx.close();
    }
    srv.close();
    bericht[key] = { seiten: seiten.length, fehlt: [...fehlt].sort(), fehler: [...new Set(fehler)].slice(0, 40) };
    console.log(key, 'Seiten', seiten.length, '| fehlt', fehlt.size, '| Fehler', bericht[key].fehler.length);
    for (const f of bericht[key].fehlt) console.log('   ', f);
    for (const f of bericht[key].fehler) console.log('   !', f);
  }
  await browser.close();
  fs.writeFileSync(path.join(OUT, 'pruefung.json'), JSON.stringify(bericht, null, 1));
})();
