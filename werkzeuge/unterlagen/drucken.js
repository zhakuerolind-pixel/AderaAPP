// Druckt die HTML-Quellen mit Chromium als PDF (Schrift eingebettet, Vektor bleibt Vektor, PDF mit Struktur).
// Aufruf: node drucken.js <html-ordner> <ausgabe-ordner> datei.html [datei.html ...]
// Vorher wird jede Seite geprüft: nichts ragt über den Satzspiegel oder in den Fuss, Schrift geladen.
const { chromium } = require('playwright');
const path = require('path');

(async () => {
  const [, , ordner, aus, ...dateien] = process.argv;
  const b = await chromium.launch();
  let fehlerGesamt = 0;
  try {
    for (const d of dateien) {
      const ctx = await b.newContext({ viewport: { width: 1200, height: 1600 }, deviceScaleFactor: 1 });
      const pg = await ctx.newPage();
      const meldungen = [];
      pg.on('console', m => { if (m.type() === 'error') meldungen.push('Konsole: ' + m.text()); });
      pg.on('requestfailed', r => meldungen.push('fehlt: ' + r.url()));
      pg.on('pageerror', e => meldungen.push('Fehler: ' + e.message));
      await pg.emulateMedia({ media: 'print' });
      await pg.goto('file://' + path.resolve(ordner, d), { waitUntil: 'load' });
      await pg.evaluate(async () => {
        await document.fonts.ready;
        await Promise.all([...document.images].map(i => i.complete ? null : new Promise(r => { i.onload = i.onerror = r; })));
      });
      const pruefung = await pg.evaluate(() => {
        const mm = 96 / 25.4, out = [];
        const fonts = [...document.fonts].map(f => f.family + ' ' + f.weight + ' ' + f.status);
        const satz = (window.SATZ || { l: 16, r: 16, o: 14, fuss: 8 });
        document.querySelectorAll('.seite, .tafel').forEach((s, i) => {
          const r = s.getBoundingClientRect();
          const fussEl = s.querySelector('.fuss');
          const unten = fussEl ? fussEl.getBoundingClientRect().top - 2 * mm : r.bottom - satz.fuss * mm;
          s.querySelectorAll('*').forEach(el => {
            if (el.closest('.fuss') || el.closest('[data-frei]')) return;
            const q = el.getBoundingClientRect();
            if (!q.width && !q.height) return;
            const name = (el.className && el.className.baseVal !== undefined ? el.className.baseVal : el.className) || el.tagName;
            const t = (el.textContent || '').trim().slice(0, 40);
            if (q.left < r.left + satz.l * mm - 0.6) out.push(`S.${i + 1} links: ${name} «${t}» ${((q.left - r.left) / mm).toFixed(1)} mm`);
            if (q.right > r.right - satz.r * mm + 0.6) out.push(`S.${i + 1} rechts: ${name} «${t}» ${((r.right - q.right) / mm).toFixed(1)} mm`);
            if (q.top < r.top + satz.o * mm - 0.6) out.push(`S.${i + 1} oben: ${name} «${t}»`);
            if (q.bottom > unten + 0.6) out.push(`S.${i + 1} unten: ${name} «${t}» ${((q.bottom - unten) / mm).toFixed(1)} mm zu tief`);
            if (el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).overflow === 'visible' && el.clientWidth > 0 && el.children.length === 0)
              out.push(`S.${i + 1} Text zu breit: ${name} «${t}»`);
          });
          // freie Höhe bis zum Fuss (für die Gestaltung)
          let tief = 0;
          s.querySelectorAll('*').forEach(el => { if (!el.closest('.fuss')) tief = Math.max(tief, el.getBoundingClientRect().bottom); });
          out.push(`S.${i + 1} frei bis Fuss: ${((unten - tief) / mm).toFixed(1)} mm`);
        });
        return { out, fonts, seiten: document.querySelectorAll('.seite, .tafel').length };
      });
      const harte = pruefung.out.filter(x => !x.includes('frei bis Fuss'));
      console.log('==', d, '| Seiten', pruefung.seiten, '| Schriften:', pruefung.fonts.join(', '));
      pruefung.out.forEach(x => console.log('  ', x));
      meldungen.forEach(x => console.log('   ', x));
      fehlerGesamt += harte.length + meldungen.length;
      const ziel = path.resolve(aus, d.replace(/\.html$/, '.pdf'));
      await pg.pdf({ path: ziel, preferCSSPageSize: true, printBackground: true, tagged: true, outline: true });
      console.log('   PDF:', ziel);
      await ctx.close();
    }
  } finally {
    await b.close();
  }
  console.log('Befunde:', fehlerGesamt);
})();
