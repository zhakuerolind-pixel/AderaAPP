/* Holt Zeichnungen der Website als SVG für die Beiträge (so bleiben sie gleich wie auf www.aderapartner.ch).
   node holen.js plan [Plannummer]   Planblatt aus planBlaetter() in site.js (A-01, S-01, H-01, L-01, E-01; ohne Angabe H-01)
                                     → partner/daten/plan-<nummer>.js mit window.PLANBLATT
   node holen.js wand                Leitungen hinter der Wand aus wandZeichnung() in site.js
                                     → partner/daten/wand.js mit window.WANDZEICHNUNG
   Nach jeder Änderung an diesen Zeichnungen auf der Website neu holen. */
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

(async () => {
  const art = process.argv[2] || 'plan';
  const nr = (process.argv[3] || 'H-01').toUpperCase();
  const seite = path.resolve(__dirname, '../../website-neu/haustechnik.html');
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1400, height: 1000 } });
  const fehler = [];
  p.on('pageerror', e => fehler.push(String(e)));
  await p.goto('file://' + seite);
  await p.waitForSelector('.pzb', { state: 'attached', timeout: 20000 });
  let svg = null, ziel = '', name = '';
  if (art === 'plan') {
    /* die Blätter füllt site.js erst bei Bedarf: wie beim Hineingehen mit der Tastatur */
    await p.evaluate(() => document.querySelectorAll('.pzb').forEach(x => x.dispatchEvent(new FocusEvent('focusin', { bubbles: true }))));
    svg = await p.evaluate((nr) => {
      const box = document.querySelector('.pzb');
      const tab = Array.from(box.querySelectorAll('.pzb__tab')).find(t => (t.querySelector('.pzb__tab-nr') || {}).textContent === nr);
      const s = tab && box.querySelector('.pzb__blatt > .pz[data-b="' + tab.getAttribute('data-b') + '"]');
      return s && s.firstChild ? s.outerHTML.replace(' is-sicht', '') : null;
    }, nr);
    ziel = 'plan-' + nr.toLowerCase() + '.js'; name = 'PLANBLATT';
  } else if (art === 'wand') {
    svg = await p.evaluate(() => { const s = document.querySelector('.hw__plan'); return s ? s.outerHTML : null; });
    ziel = 'wand.js'; name = 'WANDZEICHNUNG';
  }
  await b.close();
  if (!svg) { console.error('Nicht gefunden: ' + art + ' ' + (art === 'plan' ? nr : '') + ' ' + fehler.join(' ')); process.exit(1); }
  const datei = path.join(__dirname, 'partner', 'daten', ziel);
  fs.writeFileSync(datei, '/* Aus website-neu/assets/js/site.js, geholt mit werkzeuge/social/holen.js (' + art + (art === 'plan' ? ' ' + nr : '') + '). Nicht von Hand ändern. */\n' +
    'window.' + name + ' = ' + JSON.stringify(svg) + ';\n');
  console.log(path.relative(process.cwd(), datei) + ': ' + Math.round(svg.length / 1024) + ' KB');
})();
