// Vorlage für den echten Bodenaufbau: Schichten weit auseinander (nichts verdeckt), ohne Text, weisser Grund.
// Schreibt guide.png und quads.json (Ecken jeder Fläche in Bildpunkten des Ausschnitts).
const { chromium } = require('playwright');
const fs = require('fs');
// Aufruf: node guide.js <ordner> [adresse], die Seite muss lokal laufen (python3 -m http.server im Ordner website-neu)
const out = process.argv[2], DPR = 2, ADRESSE = process.argv[3] || 'http://127.0.0.1:8350/haustechnik.html';
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 2000, height: 2600 }, deviceScaleFactor: DPR });
  const p = await ctx.newPage();
  await p.goto(ADRESSE, { waitUntil: 'load' });
  await p.waitForTimeout(1500);
  await p.evaluate(() => { const s = document.querySelector('[data-sch]'); const r = s.getBoundingClientRect(); const tot = r.height - innerHeight; scrollTo(0, r.top + scrollY + tot * 0.9); });
  await p.waitForTimeout(2500);
  const meta = await p.evaluate(() => {
    window.requestAnimationFrame = () => 0;
    const st = document.createElement('style');
    st.textContent = '*{visibility:hidden!important;cursor:none!important} html,body,.sch,.sch__buehne{background:#fff!important}' +
      '.sch__szene,.sch__szene *{visibility:visible!important} .sch__schatten{display:none!important} .sch__ecke{display:none!important}' +
      '.sch__f{transition:none!important} .sch__szene{perspective:none!important}';
    document.head.appendChild(st);
    const lagen = [...document.querySelectorAll('.sch__lage')], n = lagen.length;
    const kam = document.querySelector('.sch__kamera');
    const Wp = parseFloat(getComputedStyle(document.querySelector('[data-sch]')).getPropertyValue('--w'));
    const T = lagen.map(el => parseFloat(el.style.getPropertyValue('--t')));
    const basis = []; let zGes = 0; for (let i = n - 1; i >= 0; i--) { basis[i] = zGes; zGes += T[i]; }
    const rx = 62, rz = -37;
    function setze(G) {
      lagen.forEach((el, i) => { const j = n - 1 - i; el.style.transform = 'translate3d(0,0,' + (basis[i] + G * j) + 'px)'; el.style.visibility = 'visible'; });
      kam.style.transform = 'rotateX(' + rx + 'deg) rotateZ(' + rz + 'deg) translateZ(' + (-(zGes + G * (n - 1)) / 2) + 'px)';
    }
    function box(el) { let r = null; [...el.children].forEach(f => { const q = f.getBoundingClientRect(); r = r ? { l: Math.min(r.l, q.left), t: Math.min(r.t, q.top), r: Math.max(r.r, q.right), b: Math.max(r.b, q.bottom) } : { l: q.left, t: q.top, r: q.right, b: q.bottom }; }); return r; }
    let G = Wp * 0.9;
    for (let k = 0; k < 6; k++) {
      setze(G);
      const bx = lagen.map(box); let minGap = 1e9;
      for (let i = 0; i < n - 1; i++) minGap = Math.min(minGap, bx[i + 1].t - bx[i].b);
      G += (Wp * 0.07 - minGap) / 0.88;
    }
    setze(G);
    // Ecken jeder Fläche
    const flaechen = [];
    lagen.forEach((el, i) => {
      [...el.children].forEach((f, k) => {
        const pts = [[0, 0], [1, 0], [1, 1], [0, 1]].map(([x, y]) => {
          const m = document.createElement('i'); m.style.cssText = 'position:absolute;width:0;height:0;left:' + (x * 100) + '%;top:' + (y * 100) + '%;visibility:visible';
          f.appendChild(m); const r = m.getBoundingClientRect(); m.remove(); return [r.left, r.top];
        });
        flaechen.push({ lage: i, art: el.getAttribute('data-art'), flaeche: ['oben', 'vorn', 'links'][k], w: f.offsetWidth, h: f.offsetHeight, pts });
      });
    });
    const bx = lagen.map(box);
    const all = bx.reduce((a, r) => ({ l: Math.min(a.l, r.l), t: Math.min(a.t, r.t), r: Math.max(a.r, r.r), b: Math.max(a.b, r.b) }));
    return { Wp, T, G, rx, rz, flaechen, all, vh: innerHeight };
  });
  const pad = 40, clip = { x: Math.floor(meta.all.l - pad), y: Math.floor(meta.all.t - pad), width: Math.ceil(meta.all.r - meta.all.l + 2 * pad), height: Math.ceil(meta.all.b - meta.all.t + 2 * pad) };
  await p.waitForTimeout(400);
  await p.screenshot({ path: out + '/guide.png', clip });
  meta.clip = clip; meta.dpr = DPR;
  meta.flaechen.forEach(f => { f.px = f.pts.map(([x, y]) => [(x - clip.x) * DPR, (y - clip.y) * DPR]); });
  fs.writeFileSync(out + '/quads.json', JSON.stringify(meta, null, 1));
  console.log('Wp', meta.Wp, 'T', meta.T.join(','), 'G', meta.G.toFixed(1), 'clip', JSON.stringify(clip), 'vh', meta.vh);
  await b.close();
})();
