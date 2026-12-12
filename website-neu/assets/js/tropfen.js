/* ==========================================================================
   ADERA – Wassertropfen an der Armatur (Startbereich Haustechnik)
   Ein Tropfen bildet sich an der Auslaufspitze, löst sich und fällt ins Becken.
   Beim Scrollen fällt er sofort. Gezeichnet auf ein kleines Canvas über dem Foto.
   Der Tropfen bricht das Licht: im Tropfen steht das Foto dahinter auf dem Kopf.

   AderaTropfen(box, { x, y, boden, groesse })
     x, y    Auslaufspitze in Prozent vom Bild (Breite, Höhe)
     boden   wo der Tropfen aufschlägt, in Prozent der Bildhöhe
     groesse Radius des Tropfens in Prozent der Bildbreite
   ========================================================================== */
(function (W, D) {
  'use strict';
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function num(v, fb) { v = parseFloat(v); return isFinite(v) ? v : fb; }

  W.AderaTropfen = function (box, o) {
    var img = box.querySelector('img'), cv = box.querySelector('canvas');
    if (!img || !cv || !cv.getContext) return null;
    var ctx = cv.getContext('2d');
    var REDUCED = !!(W.matchMedia && W.matchMedia('(prefers-reduced-motion: reduce)').matches);
    var px = clamp(num(o.x, 50), 0, 100) / 100, py = clamp(num(o.y, 40), 0, 100) / 100;
    var pb = clamp(num(o.boden, py * 100 + 30), 0, 100) / 100, pg = clamp(num(o.groesse, 1.3), 0.3, 5) / 100;
    var dpr = 1, g = null, area = null, raf = 0, last = 0, sichtbar = true, tot = false, io = null;
    /* Zustand: wachsen -> fallen -> pause */
    var s = { art: 'wachsen', t: 0, dauer: 2.6, rest: 0, y: 0, vy: 0, r: 0, spritzer: [], ringe: [] };

    /* Bild (object-fit: cover) in Pixel der Box umrechnen */
    function messen() {
      var iw = img.naturalWidth, ih = img.naturalHeight, bw = box.clientWidth, bh = box.clientHeight;
      if (!iw || !ih || !bw || !bh) { g = null; return; }
      var op = (W.getComputedStyle(img).objectPosition || '50% 50%').split(' ');
      var fx = parseFloat(op[0]) / 100, fy = parseFloat(op[1] || op[0]) / 100;
      if (!isFinite(fx)) fx = 0.5;
      if (!isFinite(fy)) fy = 0.5;
      var k = Math.max(bw / iw, bh / ih), ox = (bw - iw * k) * fx, oy = (bh - ih * k) * fy;
      var R = Math.max(5.5, iw * k * pg);
      g = { k: k, ox: ox, oy: oy, iw: iw, ih: ih, bw: bw, bh: bh, R: R,
        tx: ox + iw * k * px, ty: oy + ih * k * py, by: oy + ih * k * pb };
      /* Canvas nur so gross wie der Weg des Tropfens, das spart Rechenzeit */
      var l = Math.max(0, Math.floor(g.tx - R * 9)), t = Math.max(0, Math.floor(g.ty - R * 2));
      var r = Math.min(bw, Math.ceil(g.tx + R * 9)), b = Math.min(bh, Math.ceil(g.by + R * 4));
      area = { l: l, t: t, w: Math.max(1, r - l), h: Math.max(1, b - t) };
      dpr = Math.min(W.devicePixelRatio || 1, 2);
      cv.style.left = l + 'px'; cv.style.top = t + 'px';
      cv.style.width = area.w + 'px'; cv.style.height = area.h + 'px';
      cv.width = Math.round(area.w * dpr); cv.height = Math.round(area.h * dpr);
    }

    /* Tropfen mit Lichtbrechung, Rand und Glanzpunkt. Form: Kugel, oben optional mit Hals zur Spitze. */
    function form(cx, cy, r, st, hals) {
      ctx.beginPath();
      if (hals) {
        /* hängender Tropfen: oben an der Auslaufspitze, unten rund */
        var a = Math.min(r * 0.55, g.R * 0.7), top = g.ty;
        ctx.moveTo(cx - a, top);
        ctx.bezierCurveTo(cx - a, top + (cy - top) * 0.45, cx - r, cy - r * 0.55, cx - r, cy);
        ctx.arc(cx, cy, r, Math.PI, 0, true);
        ctx.bezierCurveTo(cx + r, cy - r * 0.55, cx + a, top + (cy - top) * 0.45, cx + a, top);
        ctx.closePath();
      } else {
        ctx.ellipse(cx, cy, r / Math.sqrt(st), r * st, 0, 0, Math.PI * 2);
      }
    }
    function tropfen(cx, cy, r, st, hals) {
      if (r < 0.6) return;
      ctx.save();
      form(cx, cy, r, st, hals);
      ctx.save();
      ctx.clip();
      /* 1. Lichtbrechung: das Foto rund um den Tropfen, verkleinert und auf dem Kopf */
      var span = r * 7 / g.k, sx = (cx - g.ox) / g.k - span / 2, sy = (cy - g.oy) / g.k - span * 0.62;
      var top = hals ? g.ty : cy - r * st;
      var hh = (cy + r * st) - top;
      try {
        ctx.translate(cx, top + hh / 2);
        ctx.scale(-1, -1);   /* eine Kugel aus Wasser dreht das Bild dahinter um */
        ctx.drawImage(img, sx, sy, span, span, -r * 1.15, -hh / 2 * 1.08, r * 2.3, hh * 1.08);
      } catch (e) { /* Bild noch nicht bereit */ }
      ctx.setTransform(dpr, 0, 0, dpr, -area.l * dpr, -area.t * dpr);
      /* 2. leicht kühler, etwas dunkler als die Umgebung */
      ctx.fillStyle = 'rgba(70, 92, 110, 0.10)';
      ctx.fillRect(cx - r * 2, top - r, r * 4, hh + r * 2);
      /* 3. dunkler Rand (Fresnel) */
      var gr = ctx.createRadialGradient(cx - r * 0.18, cy - r * 0.22, r * 0.2, cx, cy, r * 1.08);
      gr.addColorStop(0, 'rgba(20, 30, 40, 0)');
      gr.addColorStop(0.62, 'rgba(20, 30, 40, 0.02)');
      gr.addColorStop(0.86, 'rgba(20, 30, 40, 0.26)');
      gr.addColorStop(1, 'rgba(15, 22, 30, 0.55)');
      ctx.fillStyle = gr;
      ctx.fillRect(cx - r * 2, top - r, r * 4, hh + r * 2);
      /* 4. helle Stelle unten (Licht, das durch den Tropfen fällt) */
      var gl = ctx.createRadialGradient(cx + r * 0.18, cy + r * 0.52 * st, 0, cx + r * 0.18, cy + r * 0.52 * st, r * 0.7);
      gl.addColorStop(0, 'rgba(255, 255, 255, 0.6)');
      gl.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = gl;
      ctx.fillRect(cx - r * 2, top - r, r * 4, hh + r * 2);
      ctx.restore();
      /* 5. feiner Umriss */
      ctx.lineWidth = Math.max(0.6, r * 0.05);
      ctx.strokeStyle = 'rgba(30, 40, 50, 0.28)';
      ctx.stroke();
      /* 6. Glanzpunkt */
      ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
      ctx.beginPath();
      ctx.ellipse(cx - r * 0.36, cy - r * 0.38 * st, r * 0.24, r * 0.14, -0.65, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(cx + r * 0.3, cy - r * 0.5 * st, Math.max(0.5, r * 0.07), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    function loslassen() {
      if (s.art !== 'wachsen' || s.r < g.R * 0.45) return;
      s.art = 'fallen';
      s.y = g.ty + s.hals + s.r; s.vy = 40; s.rest = s.r * 0.42;
    }
    function aufprall() {
      var R = s.r, x = g.tx, y = g.by;
      for (var i = 0; i < 9; i++) {
        var w = (Math.random() - 0.5) * 2;
        s.spritzer.push({ x: x + w * R * 0.6, y: y - R * 0.2, vx: w * (90 + Math.random() * 150), vy: -(140 + Math.random() * 240), r: R * (0.1 + Math.random() * 0.2), t: 0, boden: y + Math.random() * R });
      }
      s.ringe.push({ t: 0, d: 0 }, { t: 0, d: 0.12 });
      s.art = 'pause'; s.t = 0;
    }

    function schritt(dt) {
      var R = g.R;
      if (s.art === 'wachsen') {
        s.t += dt;
        var k = clamp(s.t / s.dauer, 0, 1);
        s.r = R * Math.pow(k, 0.55) * (1 + 0.035 * Math.sin(s.t * 17) * (1 - k));
        s.hals = R * (0.12 + Math.pow(k, 3) * 0.85);
        if (k >= 1) loslassen();
      } else if (s.art === 'fallen') {
        s.vy += 2600 * dt;
        s.y += s.vy * dt;
        s.rest = Math.max(0, s.rest - R * 1.4 * dt);
        if (s.y + s.r >= g.by) aufprall();
      } else if (s.art === 'pause') {
        s.t += dt;
        s.rest = Math.max(0, s.rest - R * 1.4 * dt);
        if (s.t > 0.75) { s.art = 'wachsen'; s.t = 0; s.dauer = 2.2 + Math.random() * 1.2; s.r = 0; }
      }
      s.spritzer = s.spritzer.filter(function (p) {
        p.t += dt; p.vy += 2400 * dt; p.x += p.vx * dt; p.y += p.vy * dt;
        return p.t < 0.8 && !(p.vy > 0 && p.y > p.boden);
      });
      s.ringe = s.ringe.filter(function (q) { q.t += dt; return q.t < 0.9 + q.d; });
    }

    function malen() {
      ctx.setTransform(dpr, 0, 0, dpr, -area.l * dpr, -area.t * dpr);
      ctx.clearRect(area.l, area.t, area.w, area.h);
      var R = g.R;
      /* Ringe im Becken (flach, wegen der Perspektive) */
      s.ringe.forEach(function (q) {
        var k = clamp((q.t - q.d) / 0.9, 0, 1);
        if (k <= 0) return;
        var rx = R * (0.8 + k * 3.6);
        ctx.strokeStyle = 'rgba(255, 255, 255, ' + (0.6 * (1 - k)).toFixed(3) + ')';
        ctx.lineWidth = 1.3;
        ctx.beginPath(); ctx.ellipse(g.tx, g.by, rx, rx * 0.3, 0, 0, Math.PI * 2); ctx.stroke();
      });
      s.spritzer.forEach(function (p) {
        ctx.globalAlpha = clamp(1 - p.t / 0.8, 0, 1);
        tropfen(p.x, p.y, p.r, 1.1, false);
        ctx.globalAlpha = 1;
      });
      if (s.art === 'wachsen') tropfen(g.tx, g.ty + s.hals + s.r, s.r, 1, true);
      if (s.rest > 0.5) tropfen(g.tx, g.ty + s.rest * 0.9, s.rest, 1, true);
      if (s.art === 'fallen') {
        var st = 1 + Math.min(0.32, s.vy / 4200);
        /* leichte Bewegungsspur */
        ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
        ctx.beginPath(); ctx.ellipse(g.tx, s.y - s.r * 2.2, s.r * 0.35, s.r * 2, 0, 0, Math.PI * 2); ctx.fill();
        tropfen(g.tx, s.y, s.r, st, false);
      }
    }

    function frame(now) {
      raf = 0;
      if (tot || !sichtbar) { last = 0; return; }
      if (!g) { messen(); if (!g) { raf = requestAnimationFrame(frame); return; } }
      var dt = last ? Math.min(0.05, (now - last) / 1000) : 0.016;
      last = now;
      schritt(dt);
      malen();
      raf = requestAnimationFrame(frame);
    }
    function start() { if (!raf && !tot) raf = requestAnimationFrame(frame); }
    function standbild() {
      messen();
      if (!g) return;
      s.art = 'wachsen'; s.r = g.R; s.hals = g.R * 0.3;
      malen();
    }

    function bereit() { messen(); if (REDUCED) standbild(); else start(); }
    if (img.complete && img.naturalWidth) bereit(); else img.addEventListener('load', bereit);
    function neu() { messen(); if (REDUCED) standbild(); }
    W.addEventListener('resize', neu, { passive: true });
    /* beim Scrollen fällt der Tropfen sofort */
    var y0 = W.scrollY;
    function scroll() {
      var y = W.scrollY;
      if (g && !REDUCED && y > y0 + 4) loslassen();
      y0 = y;
    }
    W.addEventListener('scroll', scroll, { passive: true });
    if ('IntersectionObserver' in W) {
      io = new IntersectionObserver(function (en) { sichtbar = en[0].isIntersecting; if (sichtbar && !REDUCED) start(); }, { threshold: 0 });
      io.observe(box);
    }
    function sichtbarkeit() { if (D.hidden) { sichtbar = false; } else { sichtbar = true; if (!REDUCED) start(); } }
    D.addEventListener('visibilitychange', sichtbarkeit);

    return {
      stop: function () {
        tot = true;
        if (raf) cancelAnimationFrame(raf);
        raf = 0;
        if (io) io.disconnect();
        img.removeEventListener('load', bereit);
        W.removeEventListener('resize', neu);
        W.removeEventListener('scroll', scroll);
        D.removeEventListener('visibilitychange', sichtbarkeit);
      }
    };
  };
})(window, document);
