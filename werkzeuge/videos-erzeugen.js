#!/usr/bin/env node
/* Kurze MP4-Videos der Scroll-Animationen für Social Media erzeugen.

Was es macht:
  Öffnet haustechnik.html und immobilien.html der neuen Website im Browser (Chromium),
  spielt die Animation Schritt für Schritt ab, speichert jedes Bild und setzt die Bilder
  mit ffmpeg zu MP4 zusammen. Pro Firma zwei Videos:
    <firma>-quer.mp4  1920 x 1080  (Website, YouTube, LinkedIn, Facebook)
    <firma>-hoch.mp4  1080 x 1920  (Instagram Reels, TikTok, WhatsApp-Status)
  Im Hochformat bleibt der Text ausserhalb der Bereiche, die Instagram und TikTok
  mit Knöpfen und der Beschreibung überdecken.

Texte, Farben, Logo und Foto kommen aus content/content.js, also genau wie auf der Website.
Telefon und Webadresse am Schluss kommen aus den Firmendaten (Telefon, Domain der E-Mail).
Nach Änderungen im Admin einfach nochmals laufen lassen.
Wenn im Admin beim Ablauf eigene Fotos, Bauphasen oder ein eigenes Video eingestellt sind, wird die
Firma übersprungen: dann gibt es das echte Material ja schon.

Aufruf (Node 18+, Playwright mit Chromium, ffmpeg):
  npm install playwright
  npx playwright install chromium
  node werkzeuge/videos-erzeugen.js website-neu videos
  node werkzeuge/videos-erzeugen.js website-neu videos haustechnik-hoch     (nur eines)
*/
'use strict';
const fs = require('fs');
const path = require('path');
const http = require('http');
const { spawnSync } = require('child_process');
const { chromium } = require('playwright');

const [rootArg, outArg, ...nur] = process.argv.slice(2);
if (!rootArg || !outArg) {
  console.error('Aufruf: node videos-erzeugen.js <website-ordner> <ausgabe-ordner> [haustechnik-quer ...]');
  process.exit(1);
}
const ROOT = path.resolve(rootArg), OUT = path.resolve(outArg);
const FPS = 30;
const ZEILE = {
  haustechnik: 'Heizung · Lüftung · Sanitär · Planung · Service',
  immobilien: 'Vom Grundstück bis zur Schlüsselübergabe'
};
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png',
  '.webp': 'image/webp', '.avif': 'image/avif', '.mp4': 'video/mp4', '.webm': 'video/webm', '.woff2': 'font/woff2', '.ico': 'image/x-icon'
};
const ease = k => 0.5 - Math.cos(Math.PI * k) / 2; /* weich anfahren und abbremsen */
const out3 = k => 1 - Math.pow(1 - k, 3);
const clamp = v => Math.max(0, Math.min(1, v));

/* kleiner Webserver nur für diesen Lauf, damit die Seite wie im Internet lädt */
function server() {
  return new Promise(resolve => {
    const s = http.createServer((req, res) => {
      let p = decodeURIComponent(req.url.split('?')[0]);
      if (p.endsWith('/')) p += 'index.html';
      const f = path.join(ROOT, path.normalize(p));
      if (!f.startsWith(ROOT + path.sep)) { res.writeHead(403); return res.end(); }
      fs.readFile(f, (err, data) => {
        if (err) { res.writeHead(404); return res.end(); }
        res.writeHead(200, { 'Content-Type': TYPES[path.extname(f).toLowerCase()] || 'application/octet-stream' });
        res.end(data);
      });
    });
    s.listen(0, '127.0.0.1', () => resolve(s));
  });
}

function css(quer) {
  return `
    .hdr, .story__skip, .story__rail { display: none !important; }
    .story *, .story *::before, .story *::after { transition: none !important; animation: none !important; }
    .story-card { visibility: visible !important; }
    .vid-ov { position: fixed; inset: 0; z-index: 9999; display: grid; place-items: center; pointer-events: none; font-family: Arial, Helvetica, sans-serif; }
    .vid-ov--ende { background: rgba(247, 249, 251, .94); }
    .vid-box { background: #fff; border-radius: 24px; padding: ${quer ? '46px 60px 50px' : '34px 26px 38px'}; text-align: center; box-shadow: 0 24px 70px rgba(20, 40, 55, .16); width: ${quer ? 'auto' : '86%'}; max-width: ${quer ? '780px' : 'none'}; }
    .vid-box .brand { justify-content: center; margin: 0 auto ${quer ? 26 : 20}px; }
    .vid-box .brand__logo, .vid-box .brand__mark { height: ${quer ? 46 : 34}px !important; }
    .vid-box .brand__sub { display: block !important; font-size: ${quer ? 13 : 11}px; }
    .vid-box .k { color: var(--brand-ink, var(--brand)); font-weight: 700; font-size: ${quer ? 17 : 14}px; letter-spacing: .12em; text-transform: uppercase; margin-bottom: 12px; }
    .vid-box h1 { margin: 0; font-size: ${quer ? 50 : 33}px; line-height: 1.08; letter-spacing: -.02em; color: var(--ink); }
    .vid-box .z { margin-top: 14px; color: var(--muted); font-size: ${quer ? 20 : 15}px; line-height: 1.4; }
    .vid-box .tel { margin-top: ${quer ? 26 : 22}px; display: inline-block; padding: ${quer ? '13px 28px' : '12px 22px'}; border-radius: 999px; background: var(--brand); color: #fff; font-weight: 700; font-size: ${quer ? 26 : 21}px; letter-spacing: .01em; }
    .vid-box .web { margin-top: 14px; color: var(--ink); font-weight: 700; font-size: ${quer ? 20 : 16}px; }
    .vid-box .ort { margin-top: 4px; color: var(--muted); font-size: ${quer ? 16 : 13}px; }
    .vid-bar { position: fixed; left: 0; right: 0; ${quer ? 'bottom: 0' : 'top: 0'}; height: ${quer ? 6 : 5}px; background: rgba(47, 48, 46, .08); z-index: 9998; }
    .vid-bar span { position: absolute; inset: 0; background: var(--brand); transform-origin: 0 50%; transform: scaleX(0); }
    ${quer ? '' : `
    .story__cards { left: 5% !important; right: 13% !important; bottom: 19% !important; }
    .story__real { top: 11% !important; height: 41% !important; }
    .story__note { top: 3% !important; }`}`;
}

async function aufnehmen(browser, base, key, fmt, dir) {
  const quer = fmt === 'quer';
  const vp = quer ? { width: 1280, height: 720, dsf: 1.5 } : { width: 432, height: 768, dsf: 2.5 };
  const T = { intro: 1.6, step: 1.7, hold: key === 'haustechnik' ? 2.4 : 2.0, outro: 2.8 };
  const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, deviceScaleFactor: vp.dsf, reducedMotion: 'no-preference' });
  const p = await ctx.newPage();
  const fehler = [];
  p.on('pageerror', e => fehler.push(String(e)));
  await p.goto(base + '/' + key + '.html', { waitUntil: 'networkidle' });
  await p.addStyleTag({ content: css(quer) });
  const info = await p.evaluate(({ key, zeile }) => {
    const s = document.getElementById('ablauf'); /* das ist selbst das [data-story]-Element */
    if (!s || s.classList.contains('story--static')) return { fehlt: 'kein Ablauf auf der Seite' };
    if (s.classList.contains('story--media') || s.classList.contains('story--phasen')) return { fehlt: 'Ablauf nutzt eigene Fotos, Bauphasen oder ein eigenes Video' };
    const F = ((window.ADERA_CONTENT || {})[key] || {}).firma || {};
    const tr = s.querySelector('[data-story-track]');
    window.scrollTo(0, tr.getBoundingClientRect().top + scrollY + 2);
    const brand = document.querySelector('.hdr .brand');
    const mk = (cls, html) => { const d = document.createElement('div'); d.className = cls; d.innerHTML = html; document.body.appendChild(d); return d; };
    const a = mk('vid-ov vid-ov--start', '<div class="vid-box"><div class="k"></div><h1></h1></div>');
    if (brand) a.querySelector('.vid-box').prepend(brand.cloneNode(true));
    const kick = s.querySelector('.kicker');
    if (kick) a.querySelector('.k').textContent = kick.textContent.trim(); else a.querySelector('.k').remove();
    a.querySelector('h1').textContent = s.querySelector('h2').textContent.trim();
    const z = mk('vid-ov vid-ov--ende', '<div class="vid-box"><div class="z"></div><div class="tel"></div><div class="web"></div><div class="ort"></div></div>');
    if (brand) z.querySelector('.vid-box').prepend(brand.cloneNode(true));
    z.querySelector('.z').textContent = zeile;
    if (F.telefon) z.querySelector('.tel').textContent = F.telefon; else z.querySelector('.tel').remove();
    const web = String(F.email || '').split('@')[1] || '';
    if (web) z.querySelector('.web').textContent = web; else z.querySelector('.web').remove();
    const ort = [F.plz, F.ort].filter(Boolean).join(' ');
    if (ort) z.querySelector('.ort').textContent = ort; else z.querySelector('.ort').remove();
    z.style.opacity = 0;
    mk('vid-bar', '<span></span>');
    return { titel: s.querySelector('h2').textContent.trim() };
  }, { key, zeile: ZEILE[key] });
  if (info.fehlt) { await ctx.close(); return { fehlt: info.fehlt }; }
  await p.waitForTimeout(900);
  const N = await p.evaluate(quer => {
    const st = window.__st = window.AderaSite.stories()[0];
    st.destroy(); /* ab jetzt zeichnen wir selbst, Bild für Bild */
    if (!quer) st.focus = function () { const w = this.iso.w, h = this.iso.h; return { x: 0.05 * w, y: 0.1 * h, w: 0.9 * w, h: 0.4 * h }; };
    return st.N;
  }, quer);
  const total = T.intro + N * T.step + T.hold + T.outro;
  const frames = Math.round(total * FPS);
  let cur = -1, prev = -1, switchAt = 0;
  for (let f = 0; f < frames; f++) {
    const s = f / FPS;
    let t;
    if (s < T.intro) t = 0;
    else if (s < T.intro + N * T.step) {
      const x = (s - T.intro) / T.step, i = Math.floor(x), loc = x - i;
      t = i + ease(clamp((loc - 0.06) / 0.88));
    } else t = N;
    /* Karten wechseln wie auf der Website, aber in Video-Zeit */
    const idx = s < T.intro - 0.25 ? -1 : Math.min(N - 1, Math.max(0, Math.floor(t + 0.02)));
    if (idx !== cur) { prev = cur; cur = idx; switchAt = s; }
    const v = {
      t, time: s, cur, prev,
      k: clamp((s - switchAt) / 0.45),
      kin: out3(clamp((s - switchAt) / 0.6)),
      a1: clamp(1 - (s - (T.intro - 0.55)) / 0.5),
      a2: out3(clamp((s - (total - T.outro)) / 0.55)),
      bar: clamp(t / N)
    };
    await p.evaluate(v => {
      const st = window.__st;
      st.t = st.target = v.t;
      st.draw(v.time);
      st.cards.forEach((c, n) => {
        let o = 0, y = 0;
        if (n === v.cur) { o = v.k; y = (1 - v.kin) * 22; } else if (n === v.prev) o = 1 - v.k;
        c.style.opacity = o.toFixed(3);
        c.style.transform = y ? 'translateY(' + y.toFixed(1) + 'px)' : 'none';
      });
      const ov = document.querySelectorAll('.vid-ov');
      ov[0].style.opacity = v.a1;
      ov[1].style.opacity = v.a2;
      ov[0].querySelector('.vid-box').style.transform = 'translateY(' + ((1 - v.a1) * -14).toFixed(1) + 'px)';
      ov[1].querySelector('.vid-box').style.transform = 'translateY(' + ((1 - v.a2) * 18).toFixed(1) + 'px)';
      document.querySelector('.vid-bar span').style.transform = 'scaleX(' + v.bar.toFixed(4) + ')';
    }, v);
    await p.screenshot({ path: path.join(dir, 'f' + String(f).padStart(4, '0') + '.jpg'), type: 'jpeg', quality: 92 });
  }
  await ctx.close();
  return { frames, sekunden: total, titel: info.titel, fehler };
}

(async () => {
  if (!fs.existsSync(path.join(ROOT, 'haustechnik.html'))) { console.error('Keine Website gefunden in ' + ROOT); process.exit(1); }
  const hatFfmpeg = spawnSync('ffmpeg', ['-version']).status === 0;
  fs.mkdirSync(OUT, { recursive: true });
  const srv = await server();
  const base = 'http://127.0.0.1:' + srv.address().port;
  const browser = await chromium.launch();
  let ok = true;
  for (const key of ['haustechnik', 'immobilien']) {
    for (const fmt of ['quer', 'hoch']) {
      const name = key + '-' + fmt;
      if (nur.length && !nur.includes(name)) continue;
      const dir = path.join(OUT, '.bilder-' + name);
      fs.rmSync(dir, { recursive: true, force: true });
      fs.mkdirSync(dir, { recursive: true });
      const r = await aufnehmen(browser, base, key, fmt, dir);
      if (r.fehlt) { console.log(name + ': übersprungen (' + r.fehlt + ')'); fs.rmSync(dir, { recursive: true, force: true }); continue; }
      if (r.fehler.length) { ok = false; console.log(name + ': Fehler auf der Seite: ' + r.fehler.join(' | ')); }
      if (!hatFfmpeg) { console.log(name + ': ' + r.frames + ' Bilder in ' + dir + ' (ffmpeg fehlt, kein MP4)'); continue; }
      const mp4 = path.join(OUT, name + '.mp4');
      const enc = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', path.join(dir, 'f%04d.jpg'),
        '-c:v', 'libx264', '-preset', 'slow', '-tune', 'animation', '-crf', '18', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', mp4], { stdio: 'inherit' });
      if (enc.status !== 0) { ok = false; console.log(name + ': ffmpeg ist fehlgeschlagen, Bilder bleiben in ' + dir); continue; }
      fs.rmSync(dir, { recursive: true, force: true });
      console.log(name + '.mp4: ' + r.sekunden.toFixed(1) + ' s, ' + (fs.statSync(mp4).size / 1048576).toFixed(1) + ' MB (' + r.titel + ')');
    }
  }
  await browser.close();
  srv.close();
  process.exit(ok ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
