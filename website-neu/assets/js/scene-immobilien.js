/* ==========================================================================
   Szene Immobilien (Adera Immobilien AG)
   Vom leeren Grundstück bis zur Schlüsselübergabe.
   Schritte: 0 Grundstück, 1 Planung/Baugespann, 2 Aushub, 3 Fundament/UG,
             4 Rohbau, 5 Dach, 6 Fassade/Fenster, 7 Umgebung, 8 Schlüssel
   ========================================================================== */
(function (global) {
  'use strict';
  var A = global.AderaIso, win = A.win, ease = A.ease, clamp = A.clamp, lerp = A.lerp, mix = A.mix, shade = A.shade, rgba = A.rgba;

  /* ---------- Masse (m) ---------- */
  var PX = 17, PY = 12, SW = 12.9, RY = 15;           /* Grundstück, Trottoir bis SW, Strasse bis RY */
  var BX0 = 4.2, BX1 = 13.2, BY0 = 3.2, BY1 = 9.0;    /* Gebäude */
  var FH = 3.0, FLOORS = 3, ROOF = FH * FLOORS;
  var PIT = [3.4, 2.4, 14.0, 9.8], PIT_D = 3.0;
  var CRANE = [15.6, 1.6], CRANE_H = 12.5;

  var C = {
    earth: '#c8a27a', earthDark: '#a98459', grass: '#a3d06e', grass2: '#94c561',
    road: '#8d969d', walk: '#d5d9dc', curb: '#eef0f1',
    concrete: '#c4c9cd', facade: '#f5f3ee', base: '#6d757c', glass: '#9ccbe6', frame: '#ffffff',
    roof: '#b9bfc4', pv: '#2f4f7a', wood: '#c9a274', yellow: '#f6b93b', crane: '#f2a516',
    hedge: '#6fae4f', tree: '#7bbf57', tree2: '#5ea648', trunk: '#8a6a4a', path: '#dcd7cf'
  };

  /* Fenster (u = Position entlang der Fassade, Breite) */
  var WIN_Y = [[4.8, 1.2], [7.0, 1.2], [9.4, 1.4], [11.3, 1.3]];   /* Fassade y = BY1, u = x */
  var WIN_X = [[3.8, 1.4], [6.4, 1.4]];                             /* Fassade x = BX1, u = y */
  var DOOR = [5.9, 1.0];

  function hash(i) { var x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }

  function groundShadow(iso) {
    var c = iso.ctx, pts = [[0, 0], [PX, 0], [PX, RY], [0, RY]], minX = 1e9, maxX = -1e9, maxY = -1e9;
    pts.forEach(function (q) { var s = iso.p(q[0], q[1], -1.4); minX = Math.min(minX, s[0]); maxX = Math.max(maxX, s[0]); maxY = Math.max(maxY, s[1]); });
    var rx = (maxX - minX) * 0.5, cx = (minX + maxX) / 2, cy = maxY - rx * 0.28;
    c.save(); c.translate(cx, cy); c.scale(1, 0.32);
    var g = c.createRadialGradient(0, 0, rx * 0.2, 0, 0, rx);
    g.addColorStop(0, 'rgba(40,60,80,.14)'); g.addColorStop(1, 'rgba(40,60,80,0)');
    c.fillStyle = g; c.beginPath(); c.arc(0, 0, rx, 0, 6.283); c.fill();
    c.restore();
  }

  /* ---------- Gelände ---------- */
  function ground(iso) {
    iso.box(0, 0, -1.4, PX, RY, 1.2, C.earth, { top: false });
    iso.face([[0, RY, -0.2], [PX, RY, -0.2], [PX, RY, -0.38], [0, RY, -0.38]], '#a7a294');
    iso.plane('y', RY, function (c) {
      c.fillStyle = rgba(C.earthDark, 0.33);
      for (var i = 0; i < 30; i++) { c.beginPath(); c.ellipse((i * 0.613) % PX, -0.55 - (i * 0.29) % 0.75, 0.09, 0.04, 0, 0, 6.283); c.fill(); }
    });
    iso.plane('x', PX, function (c) {
      c.fillStyle = rgba(C.earthDark, 0.33);
      for (var i = 0; i < 22; i++) { c.beginPath(); c.ellipse((i * 0.71) % RY, -0.5 - (i * 0.37) % 0.8, 0.09, 0.04, 0, 0, 6.283); c.fill(); }
    });
    /* Wiese */
    iso.box(0, 0, -0.2, PX, PY, 0.2, C.grass);
    iso.plane('z', 0.001, function (c) {
      c.fillStyle = rgba(C.grass2, 0.55);
      for (var i = 0; i < 40; i++) { c.beginPath(); c.ellipse(hash(i) * PX, hash(i + 50) * PY, 0.5, 0.25, hash(i + 9) * 3, 0, 6.283); c.fill(); }
    });
    /* Trottoir und Strasse */
    iso.box(0, PY, -0.2, PX, SW - PY, 0.24, C.walk);
    iso.box(0, PY - 0.05, -0.2, PX, 0.12, 0.27, C.curb, { left: false });
    iso.box(0, SW, -0.2, PX, RY - SW, 0.16, C.road);
    iso.plane('z', -0.039, function (c) {
      c.fillStyle = 'rgba(255,255,255,.85)';
      for (var x = 0.6; x < PX; x += 2.4) c.fillRect(x, (SW + RY) / 2 - 0.06, 1.3, 0.12);
    });
  }

  /* ---------- Bäume ---------- */
  function tree(iso, x, y, h, r, k, col) {
    if (k <= 0) return;
    var s = ease.back(k);
    iso.shadow(x + 0.2, y + 0.2, 0.01, r * 0.9 * s, r * 0.55 * s, 0.13);
    iso.prism(A.circlePts(x, y, 0.13 * s, 10), 0, h * 0.55 * s, C.trunk);
    var c1 = col || C.tree;
    iso.ball(x, y, h * 0.62 * s, r * s, shade(c1, -0.06));
    iso.ball(x - r * 0.35 * s, y + r * 0.2 * s, h * 0.8 * s, r * 0.78 * s, c1);
    iso.ball(x + r * 0.25 * s, y - r * 0.25 * s, h * 0.9 * s, r * 0.7 * s, shade(c1, 0.06));
  }
  function bush(iso, x, y, r, k) {
    if (k <= 0) return;
    var s = ease.back(k);
    iso.ball(x, y, r * 0.6 * s, r * s, C.hedge);
  }

  /* ---------- Vermessung und Baugespann ---------- */
  function pegs(iso, t) {
    var k = win(t, 0.3, 0.7) * (1 - win(t, 2.0, 2.15));
    if (k <= 0) return;
    var pts = [[BX0, BY0], [BX1, BY0], [BX1, BY1], [BX0, BY1]];
    iso.fade(k);
    pts.forEach(function (p, i) {
      var h = 0.7 * ease.back(win(t, 0.3 + i * 0.08, 0.5 + i * 0.08));
      iso.box(p[0] - 0.05, p[1] - 0.05, 0, 0.1, 0.1, h * 0.5, '#e53935');
      iso.box(p[0] - 0.05, p[1] - 0.05, h * 0.5, 0.1, 0.1, h * 0.5, '#ffffff');
    });
    iso.ctx.setLineDash([0.25, 0.15]);
    iso.ctx.strokeStyle = 'rgba(229,57,53,.8)'; iso.ctx.lineWidth = iso.px(1.5);
    var kk = win(t, 0.55, 0.9);
    if (kk > 0) iso.line(iso.partial([[BX0, BY0, 0.02], [BX1, BY0, 0.02], [BX1, BY1, 0.02], [BX0, BY1, 0.02], [BX0, BY0, 0.02]], kk));
    iso.ctx.setLineDash([]);
    iso.fade(1);
  }
  function gespann(iso, t) {
    var k = win(t, 1.05, 1.45), out = 1 - win(t, 2.0, 2.2);
    if (k <= 0 || out <= 0) return;
    var c = iso.ctx, top = ROOF + 0.6;
    var poles = [[BX0, BY0], [BX1, BY0], [BX1, BY1], [BX0, BY1], [(BX0 + BX1) / 2, BY1], [(BX0 + BX1) / 2, BY0]];
    iso.fade(out);
    c.lineCap = 'round';
    poles.forEach(function (p, i) {
      var h = top * ease.out(win(t, 1.05 + i * 0.05, 1.4 + i * 0.05));
      if (h <= 0) return;
      c.strokeStyle = '#7b6a55'; c.lineWidth = iso.px(3.2);
      iso.line([[p[0], p[1], 0], [p[0], p[1], h]]);
      c.strokeStyle = '#efe6d6'; c.lineWidth = iso.px(1.6);
      iso.line([[p[0], p[1], 0], [p[0], p[1], h]]);
      c.strokeStyle = '#e53935'; c.lineWidth = iso.px(3.4);
      iso.line([[p[0], p[1], Math.max(0, h - 0.6)], [p[0], p[1], h]]);
    });
    var kl = win(t, 1.4, 1.8);
    if (kl > 0) {
      c.strokeStyle = 'rgba(229,57,53,.9)'; c.lineWidth = iso.px(1.6);
      iso.line(iso.partial([[BX0, BY0, top], [BX1, BY0, top], [BX1, BY1, top], [BX0, BY1, top], [BX0, BY0, top]], kl));
      c.strokeStyle = 'rgba(120,100,80,.45)'; c.lineWidth = iso.px(1);
      iso.line(iso.partial([[BX0, BY1, 0.2], [(BX0 + BX1) / 2, BY1, top]], kl));
      iso.line(iso.partial([[BX1, BY1, 0.2], [(BX0 + BX1) / 2, BY1, top]], kl));
    }
    iso.fade(1);
  }
  function sign(iso, t) {
    var k = win(t, 1.15, 1.4) * (1 - win(t, 7.0, 7.2));
    if (k <= 0) return;
    var h = ease.back(win(t, 1.15, 1.4)), x = 13.6, y = 11.4;
    iso.fade(k);
    iso.box(x, y, 0, 0.08, 0.08, 2.2 * h, '#6d757c');
    iso.box(x + 2.3, y, 0, 0.08, 0.08, 2.2 * h, '#6d757c');
    iso.box(x - 0.1, y + 0.08, 1.0 * h, 2.6, 0.06, 1.3 * h, '#ffffff', { edge: 'rgba(0,0,0,.12)' });
    iso.plane('y', y + 0.141, function (cx) {
      cx.fillStyle = global.ADERA_ACCENT || '#a8834a'; cx.fillRect(x, 1.95 * h, 2.4, 0.22 * h);
      cx.fillStyle = '#c9ced2';
      for (var i = 0; i < 3; i++) cx.fillRect(x + 0.1, (1.25 + i * 0.18) * h, 1.6 - i * 0.4, 0.07 * h);
    });
    iso.fade(1);
  }

  /* ---------- Baugrube ---------- */
  function pit(iso, t) {
    var dig = ease.inOut(win(t, 2.2, 2.85));
    var fill = win(t, 3.7, 3.95);
    if (dig <= 0 || fill >= 1) return;
    var d = PIT_D * dig, x0 = PIT[0], y0 = PIT[1], x1 = PIT[2], y1 = PIT[3], c = iso.ctx;
    /* Öffnung wächst beim Graben */
    var gx = lerp((x0 + x1) / 2, x0, Math.min(1, dig * 1.6)), gx1 = lerp((x0 + x1) / 2, x1, Math.min(1, dig * 1.6));
    var gy = lerp((y0 + y1) / 2, y0, Math.min(1, dig * 1.6)), gy1 = lerp((y0 + y1) / 2, y1, Math.min(1, dig * 1.6));
    c.save();
    iso.path([[gx, gy, 0], [gx1, gy, 0], [gx1, gy1, 0], [gx, gy1, 0]]);
    c.clip();
    iso.face([[gx, gy, 0], [gx, gy1, 0], [gx, gy1, -d], [gx, gy, -d]], shade(C.earth, -0.12));
    iso.face([[gx, gy, 0], [gx1, gy, 0], [gx1, gy, -d], [gx, gy, -d]], shade(C.earth, 0.02));
    iso.face([[gx, gy, -d], [gx1, gy, -d], [gx1, gy1, -d], [gx, gy1, -d]], shade(C.earth, -0.2));
    iso.plane('x', gx + 0.01, function (cx) {
      cx.strokeStyle = rgba(C.earthDark, 0.4); cx.lineWidth = 0.05;
      for (var i = 1; i < 4; i++) { cx.beginPath(); cx.moveTo(gy, -i * 0.75); cx.lineTo(gy1, -i * 0.75 + 0.1); cx.stroke(); }
    });
    /* Fundament und Untergeschoss */
    var ks = win(t, 3.05, 3.3);
    if (ks > 0) {
      iso.fade(ks);
      iso.box(BX0 - 0.3, BY0 - 0.3, -PIT_D, BX1 - BX0 + 0.6, BY1 - BY0 + 0.6, 0.3, C.concrete);
      iso.fade(1);
      /* Grundleitungen */
      iso.pipe([[BX0 + 1.5, BY1 + 0.6, -PIT_D + 0.05], [BX0 + 1.5, BY0 + 1, -PIT_D + 0.05]], '#5d666e', 0.14, win(t, 3.1, 3.3));
    }
    var kw = ease.out(win(t, 3.25, 3.65));
    if (kw > 0) iso.box(BX0, BY0, -PIT_D + 0.3, BX1 - BX0, BY1 - BY0, (PIT_D - 0.3) * kw, C.concrete, { edge: 'rgba(0,0,0,.08)' });
    c.restore();
    /* Hinterfüllen: Ring um das Gebäude */
    if (fill > 0) {
      iso.fade(fill);
      c.beginPath();
      [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].forEach(function (p, i) { var q = iso.p(p[0], p[1], 0); if (i) c.lineTo(q[0], q[1]); else c.moveTo(q[0], q[1]); });
      c.closePath();
      [[BX0, BY0], [BX0, BY1], [BX1, BY1], [BX1, BY0]].forEach(function (p, i) { var q = iso.p(p[0], p[1], 0); if (i) c.lineTo(q[0], q[1]); else c.moveTo(q[0], q[1]); });
      c.closePath();
      c.fillStyle = mix(C.earth, C.grass, 0.15); c.fill('evenodd');
      iso.fade(1);
    }
  }
  function basePlate(iso, t) {
    var k = win(t, 3.8, 3.98);
    if (k <= 0) return;
    iso.box(BX0 - 0.1, BY0 - 0.1, -0.15, BX1 - BX0 + 0.2, BY1 - BY0 + 0.2, 0.25, C.concrete);
  }
  function dirt(iso, t) {
    var k = ease.out(win(t, 2.25, 2.85)) * (1 - win(t, 6.95, 7.2));
    if (k <= 0.01) return;
    var cx = 1.7, cy = 1.9;
    for (var i = 0; i < 6; i++) {
      var r = (1.7 - i * 0.26) * (0.6 + 0.4 * k), z = i * 0.27 * k;
      iso.prism(A.circlePts(cx + i * 0.04, cy - i * 0.03, r, 22, r * 0.8), z, z + 0.28 * k, shade(C.earth, -0.05 - i * 0.02), { topFill: shade(C.earth, 0.04 - i * 0.01) });
    }
  }

  /* ---------- Bagger ---------- */
  function excavator(iso, t, time) {
    var k = win(t, 2.05, 2.3), out = 1 - win(t, 3.0, 3.15);
    if (k <= 0 || out <= 0) return;
    var dx = (1 - ease.out(k)) * 5, x = 15.4 + dx, y = 7.0;
    var digging = t > 2.2 && t < 3.0;
    var ph = digging ? time * 1.6 : 0;
    iso.fade(Math.min(1, k * 3) * out);
    iso.shadow(x, y, 0.01, 1.4, 1.0, 0.16);
    /* Raupen */
    iso.box(x - 1.5, y - 1.05, 0, 3.0, 0.6, 0.55, '#3a3f44');
    iso.box(x - 1.5, y + 0.45, 0, 3.0, 0.6, 0.55, '#3a3f44');
    /* Oberwagen (leicht gedreht) */
    var rot = -0.12 + 0.1 * Math.sin(ph * 0.5);
    var body = A.rotPts(A.rectPts(x - 1.1, y - 0.95, 2.4, 1.9), x, y, rot);
    iso.prism(body, 0.6, 1.5, C.yellow);
    var cab = A.rotPts(A.rectPts(x - 1.0, y - 0.95, 1.0, 0.95), x, y, rot);
    iso.prism(cab, 1.5, 2.6, C.yellow);
    iso.prism(A.rotPts(A.rectPts(x - 0.97, y - 0.92, 0.94, 0.89), x, y, rot), 1.6, 2.45, '#9fd3ef');
    iso.prism(A.rotPts(A.rectPts(x - 1.05, y - 1.0, 1.1, 1.05), x, y, rot), 2.6, 2.7, '#3a3f44');
    /* Ausleger */
    var a1 = 0.55 + 0.25 * Math.sin(ph), a2 = -1.2 + 0.45 * Math.sin(ph + 1.2);
    var bx = x - 1.0, bz = 1.3;
    var ex = bx - Math.cos(a1) * 3.2, ez = bz + Math.sin(a1) * 3.2;
    var sx = ex - Math.cos(a1 + a2) * 2.6, sz = ez + Math.sin(a1 + a2) * 2.6;
    iso.pipe([[bx, y + 0.1, bz], [ex, y + 0.1, ez]], C.yellow, 0.32, 1, { edge: shade(C.yellow, -0.3), shine: 0.25 });
    iso.pipe([[ex, y + 0.1, ez], [sx, y + 0.1, sz]], C.yellow, 0.24, 1, { edge: shade(C.yellow, -0.3), shine: 0.25 });
    iso.face([[sx, y - 0.3, sz], [sx, y + 0.5, sz], [sx - 0.5, y + 0.5, sz - 0.45], [sx - 0.5, y - 0.3, sz - 0.45]], '#4a5056');
    iso.fade(1);
  }

  /* ---------- Gebäude ---------- */
  function floorsHeight(t) {
    var h = 0;
    for (var f = 0; f < FLOORS; f++) h += FH * ease.out(win(t, 4.15 + f * 0.25, 4.4 + f * 0.25));
    return h;
  }
  function building(iso, t, night) {
    var h = floorsHeight(t);
    if (h <= 0.001) return 0;
    var fac = ease.inOut(win(t, 6.0, 6.4));
    var col = mix(C.concrete, C.facade, fac);
    iso.box(BX0, BY0, 0.1, BX1 - BX0, BY1 - BY0, h, col);
    /* Deckenstirnen */
    for (var f = 1; f <= FLOORS; f++) {
      var z = f * FH;
      if (z > h + 0.01) break;
      iso.face([[BX0, BY1 + 0.001, z - 0.25], [BX1, BY1 + 0.001, z - 0.25], [BX1, BY1 + 0.001, z], [BX0, BY1 + 0.001, z]], rgba('#000000', 0.05 * (1 - fac)));
      iso.face([[BX1 + 0.001, BY0, z - 0.25], [BX1 + 0.001, BY1, z - 0.25], [BX1 + 0.001, BY1, z], [BX1 + 0.001, BY0, z]], rgba('#000000', 0.05 * (1 - fac)));
    }
    /* Sockel */
    if (fac > 0) {
      iso.fade(fac);
      iso.face([[BX0, BY1 + 0.002, 0.1], [BX1, BY1 + 0.002, 0.1], [BX1, BY1 + 0.002, 0.5], [BX0, BY1 + 0.002, 0.5]], C.base);
      iso.face([[BX1 + 0.002, BY0, 0.1], [BX1 + 0.002, BY1, 0.1], [BX1 + 0.002, BY1, 0.5], [BX1 + 0.002, BY0, 0.5]], shade(C.base, -0.15));
      iso.fade(1);
    }
    windows(iso, t, h, night);
    return h;
  }
  function windowRect(iso, axis, val, u, w, z0, z1, t, idx, night) {
    var pop = win(t, 6.2 + (idx % 12) * 0.035, 6.4 + (idx % 12) * 0.035);
    var lit = hash(idx + 7) < 0.74 ? clamp((night - 0.25 - hash(idx) * 0.45) / 0.2) : 0;
    iso.plane(axis, val, function (c) {
      c.fillStyle = '#56616b';
      c.fillRect(u, z0, w, z1 - z0);
      if (pop > 0) {
        var g = c.createLinearGradient(u, z1, u + w, z0);
        g.addColorStop(0, '#cfe8f6'); g.addColorStop(0.55, C.glass); g.addColorStop(1, '#7fb4d6');
        c.globalAlpha *= ease.out(pop);
        c.fillStyle = g; c.fillRect(u, z0, w, z1 - z0);
        if (night > 0) { c.fillStyle = 'rgba(38,52,92,' + 0.4 * night * (1 - lit) + ')'; c.fillRect(u, z0, w, z1 - z0); }
        if (lit > 0) {
          var gl = c.createLinearGradient(u, z0, u, z1);
          gl.addColorStop(0, 'rgba(255,214,128,' + lit + ')'); gl.addColorStop(1, 'rgba(255,186,92,' + lit + ')');
          c.fillStyle = gl; c.fillRect(u, z0, w, z1 - z0);
        }
        c.fillStyle = C.frame;
        var f = 0.06;
        c.fillRect(u, z0, w, f); c.fillRect(u, z1 - f, w, f); c.fillRect(u, z0, f, z1 - z0); c.fillRect(u + w - f, z0, f, z1 - z0);
        if (w > 1.1) c.fillRect(u + w / 2 - f / 2, z0, f, z1 - z0);
        c.fillStyle = 'rgba(255,255,255,' + 0.35 * (1 - lit) + ')';
        c.beginPath(); c.moveTo(u + w * 0.15, z1 - 0.1); c.lineTo(u + w * 0.45, z1 - 0.1); c.lineTo(u + w * 0.15, z0 + (z1 - z0) * 0.35); c.fill();
      }
    });
  }
  function windows(iso, t, h, night) {
    var idx = 0;
    for (var f = 0; f < FLOORS; f++) {
      var zb = f * FH + 0.1;
      if (zb + 2.4 > h + 0.05) break;
      var tall = f > 0;
      WIN_Y.forEach(function (w, i) {
        var balc = tall && i >= 2;
        var z0 = zb + (balc ? 0.25 : 0.9), z1 = zb + 2.35;
        if (f === 0 && i === 1) return;
        windowRect(iso, 'y', BY1 + 0.004, w[0], w[1], z0, z1, t, idx++, night);
      });
      WIN_X.forEach(function (w) {
        windowRect(iso, 'x', BX1 + 0.004, w[0], w[1], zb + 0.9, zb + 2.35, t, idx++, night);
      });
    }
  }
  function door(iso, t, night) {
    var k = win(t, 6.7, 6.9);
    if (k <= 0) return;
    iso.fade(k);
    iso.plane('y', BY1 + 0.006, function (c) {
      c.fillStyle = '#3b4148'; c.fillRect(DOOR[0], 0.1, DOOR[1], 2.35);
      c.fillStyle = '#5c656d'; c.fillRect(DOOR[0] + 0.08, 0.18, DOOR[1] - 0.16, 2.2);
      c.fillStyle = night > 0.5 ? '#ffd27a' : '#a9cfe6'; c.fillRect(DOOR[0] + DOOR[1] - 0.32, 0.4, 0.18, 1.7);
      c.fillStyle = '#d9b26a'; c.fillRect(DOOR[0] + 0.12, 1.05, 0.06, 0.25);
    });
    iso.box(DOOR[0] - 0.35, BY1, 2.7, DOOR[1] + 0.7, 1.1, 0.14, '#e9ecee');
    if (night > 0) iso.glow(DOOR[0] + DOOR[1] / 2, BY1 + 0.5, 2.6, 1.2, '#ffd27a', 0.55 * night);
    iso.fade(1);
  }
  function balconies(iso, t) {
    var k = win(t, 6.4, 6.7);
    if (k <= 0) return;
    for (var f = 1; f < FLOORS; f++) {
      var z = f * FH + 0.1, d = 1.6 * ease.out(win(t, 6.4 + f * 0.08, 6.62 + f * 0.08));
      if (d <= 0) continue;
      iso.box(9.0, BY1, z - 0.22, 3.8, d, 0.22, '#e4e7e9');
      var kr = win(t, 6.62, 6.8);
      if (kr > 0) {
        iso.fade(kr);
        iso.face([[9.0, BY1 + d, z], [12.8, BY1 + d, z], [12.8, BY1 + d, z + 1.0], [9.0, BY1 + d, z + 1.0]], 'rgba(185,220,236,.35)', 'rgba(255,255,255,.95)', iso.px(1.2));
        iso.face([[12.8, BY1, z], [12.8, BY1 + d, z], [12.8, BY1 + d, z + 1.0], [12.8, BY1, z + 1.0]], 'rgba(165,205,225,.35)', 'rgba(255,255,255,.95)', iso.px(1.2));
        iso.fade(1);
      }
    }
  }
  function roof(iso, t) {
    var k = win(t, 5.0, 5.2);
    if (k <= 0) return;
    var z = ROOF + 0.1;
    iso.fade(Math.min(1, k * 2));
    iso.box(BX0 - 0.1, BY0 - 0.1, z, BX1 - BX0 + 0.2, BY1 - BY0 + 0.2, 0.3 * ease.out(k), C.roof);
    iso.fade(1);
  }
  function attika(iso, t, front) {
    var k = win(t, 5.15, 5.35);
    if (k <= 0) return;
    var z = ROOF + 0.4, h = 0.45 * ease.out(k), x0 = BX0 - 0.1, x1 = BX1 + 0.1, y0 = BY0 - 0.1, y1 = BY1 + 0.1, w = 0.25;
    var col = mix(C.concrete, C.facade, ease.inOut(win(t, 6.0, 6.4)));
    if (!front) {
      iso.box(x0, y0, z, x1 - x0, w, h, col);
      iso.box(x0, y0 + w, z, w, y1 - y0 - w, h, col);
    } else {
      iso.box(x1 - w, y0 + w, z, w, y1 - y0 - w, h, col);
      iso.box(x0 + w, y1 - w, z, x1 - x0 - w, w, h, col);
    }
  }
  function solar(iso, t) {
    var z = ROOF + 0.42;
    for (var r = 0; r < 4; r++) {
      for (var c = 0; c < 4; c++) {
        var i = r * 4 + c, k = win(t, 5.35 + i * 0.028, 5.5 + i * 0.028);
        if (k <= 0) continue;
        var x = 4.9 + c * 2.0, y = 3.9 + r * 1.25, w = 1.8, d = 0.95, rise = 0.45 * ease.back(k), dz = (1 - ease.out(k)) * 0.8;
        iso.fade(Math.min(1, k * 3));
        iso.face([[x, y, z + rise + dz], [x + w, y, z + rise + dz], [x + w, y + d, z + dz], [x, y + d, z + dz]], C.pv, '#c9d3dc', iso.px(1));
        var ctx = iso.ctx; ctx.strokeStyle = 'rgba(180,205,230,.45)'; ctx.lineWidth = iso.px(0.8);
        for (var j = 1; j < 4; j++) {
          var u = j / 4;
          iso.line([[x + w * u, y, z + rise + dz], [x + w * u, y + d, z + dz]]);
        }
        iso.line([[x, y + d / 2, z + rise / 2 + dz], [x + w, y + d / 2, z + rise / 2 + dz]]);
        ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = iso.px(2);
        iso.line([[x + 0.2, y + 0.1, z + rise - 0.05 + dz], [x + 0.8, y + 0.1, z + rise - 0.05 + dz]]);
        iso.fade(1);
      }
    }
  }

  /* ---------- Gerüst ---------- */
  function scaffold(iso, t, h) {
    var k = win(t, 4.2, 4.4), out = 1 - win(t, 6.85, 7.0);
    if (k <= 0 || out <= 0 || h <= 0) return;
    var top = Math.min(h + 1.0, ROOF + 1.4), off = 0.85, c = iso.ctx;
    iso.fade(out * Math.min(1, k * 2));
    var ly = BY1 + off, lx = BX1 + off;
    /* Beläge */
    for (var z = 2.0; z < top - 0.3; z += FH) {
      iso.box(BX0 - 0.6, BY1 + 0.15, z, BX1 - BX0 + 0.6 + off, off - 0.15, 0.06, '#c8b38a', { right: false });
      iso.box(BX1 + 0.15, BY0 - 0.6, z, off - 0.15, BY1 - BY0 + 0.6, 0.06, '#c8b38a', { left: false });
    }
    c.strokeStyle = '#9aa1a6'; c.lineWidth = iso.px(1.4);
    for (var x = BX0 - 0.6; x <= BX1 + off + 0.01; x += 2.0) iso.line([[x, ly, 0], [x, ly, top]]);
    for (var y = BY0 - 0.6; y <= BY1 + off + 0.01; y += 2.0) iso.line([[lx, y, 0], [lx, y, top]]);
    for (z = 1.0; z <= top; z += 1.0) {
      iso.line([[BX0 - 0.6, ly, z], [lx, ly, z]]);
      iso.line([[lx, BY0 - 0.6, z], [lx, ly, z]]);
    }
    c.strokeStyle = 'rgba(154,161,166,.6)'; c.lineWidth = iso.px(1);
    for (x = BX0 - 0.6; x < BX1; x += 4.0) iso.line([[x, ly, 0], [x + 2.0, ly, 2.0]]);
    iso.fade(1);
  }

  /* ---------- Kran ---------- */
  function crane(iso, t, time, before) {
    var k = win(t, 4.0, 4.25), out = 1 - win(t, 7.0, 7.2);
    if (k <= 0 || out <= 0) return;
    var x = CRANE[0], y = CRANE[1], hT = CRANE_H * ease.out(k), c = iso.ctx;
    iso.fade(out);
    if (before) {
      iso.box(x - 0.9, y - 0.9, 0, 1.8, 1.8, 0.5, '#9aa1a6');
      iso.box(x - 0.3, y - 0.3, 0.5, 0.6, 0.6, hT - 0.5, C.crane);
      iso.plane('y', y + 0.301, function (cx) {
        cx.strokeStyle = shade(C.crane, -0.35); cx.lineWidth = 0.04;
        cx.beginPath();
        for (var z = 0.5; z < hT - 0.6; z += 0.6) { cx.moveTo(x - 0.3, z); cx.lineTo(x + 0.3, z + 0.6); cx.moveTo(x + 0.3, z); cx.lineTo(x - 0.3, z + 0.6); }
        cx.stroke();
      });
      iso.plane('x', x + 0.301, function (cx) {
        cx.strokeStyle = shade(C.crane, -0.45); cx.lineWidth = 0.04;
        cx.beginPath();
        for (var z = 0.5; z < hT - 0.6; z += 0.6) { cx.moveTo(y - 0.3, z); cx.lineTo(y + 0.3, z + 0.6); cx.moveTo(y + 0.3, z); cx.lineTo(y - 0.3, z + 0.6); }
        cx.stroke();
      });
      iso.fade(1);
      return;
    }
    if (k < 1) { iso.fade(1); return; }
    var busy = t > 4.25 && t < 6.9;
    var ang = 2.56 + (busy ? 0.3 * Math.sin(time * 0.35) + (t - 5.5) * 0.22 : 0);
    var ca = Math.cos(ang), sa = Math.sin(ang), z = hT;
    var L = 12, Lc = 4;
    var ex = x + ca * L, ey = y + sa * L, bx = x - ca * Lc, by = y - sa * Lc;
    /* Gegenausleger, Ballast */
    iso.pipe([[x, y, z + 0.3], [bx, by, z + 0.3]], C.crane, 0.32, 1, { edge: shade(C.crane, -0.35), shine: 0.25 });
    iso.prism(A.rotPts(A.rectPts(bx - 0.4, by - 0.45, 1.3, 0.9), bx, by, ang), z - 0.5, z + 0.3, '#8a9399');
    /* Turmspitze */
    iso.pipe([[x, y, z], [x, y, z + 2.0]], C.crane, 0.18, 1, { edge: shade(C.crane, -0.35) });
    c.strokeStyle = 'rgba(90,90,90,.7)'; c.lineWidth = iso.px(1);
    iso.line([[ex * 0.6 + x * 0.4, ey * 0.6 + y * 0.4, z + 0.3], [x, y, z + 2.0], [bx, by, z + 0.3]]);
    /* Ausleger mit Fachwerk */
    iso.pipe([[x, y, z + 0.3], [ex, ey, z + 0.3]], C.crane, 0.3, 1, { edge: shade(C.crane, -0.35), shine: 0.25 });
    c.strokeStyle = shade(C.crane, -0.3); c.lineWidth = iso.px(1.1);
    var pts = [];
    for (var i = 0; i <= 24; i++) { var u = i / 24; pts.push([lerp(x, ex, u), lerp(y, ey, u), z + 0.3 + (i % 2 ? 0.55 : 0)]); }
    iso.line(pts);
    /* Kabine */
    iso.prism(A.rotPts(A.rectPts(x - 0.45, y - 0.95, 0.9, 0.7), x, y, ang), z - 0.9, z - 0.05, '#ffffff');
    /* Laufkatze und Last */
    var r = 7 + 2.5 * Math.sin(time * 0.5), lx = x + ca * r, ly = y + sa * r;
    var lz = z - 3.5 - 1.5 * Math.sin(time * 0.7);
    c.strokeStyle = '#4a4f55'; c.lineWidth = iso.px(1.2);
    iso.line([[lx, ly, z + 0.25], [lx, ly, lz + 0.4]]);
    if (busy) {
      iso.box(lx - 0.6, ly - 0.45, lz - 0.2, 1.2, 0.9, 0.55, '#b9a37b');
      iso.box(lx - 0.6, ly - 0.45, lz - 0.28, 1.2, 0.9, 0.08, '#8d7a59');
    }
    iso.fade(1);
  }

  /* ---------- Bauzaun ---------- */
  function fence(iso, t) {
    var k = win(t, 2.0, 2.2), out = 1 - win(t, 7.0, 7.15);
    if (k <= 0 || out <= 0) return;
    var y = PY - 0.25, h = 1.9 * ease.out(k);
    iso.fade(out);
    iso.plane('y', y, function (c) {
      for (var x = 0.6; x < PX - 0.6; x += 3.4) {
        if (x > 6.0 && x < 9.0) continue;
        c.fillStyle = 'rgba(170,180,188,.18)'; c.fillRect(x, 0, 3.3, h);
        c.strokeStyle = 'rgba(120,130,138,.55)'; c.lineWidth = 0.02;
        c.beginPath();
        for (var u = 0.15; u < 3.3; u += 0.15) { c.moveTo(x + u, 0); c.lineTo(x + u, h); }
        for (var v = 0.2; v < h; v += 0.2) { c.moveTo(x, v); c.lineTo(x + 3.3, v); }
        c.stroke();
        c.strokeStyle = '#8b959c'; c.lineWidth = 0.05; c.strokeRect(x, 0, 3.3, h);
        c.fillStyle = '#e53935'; c.fillRect(x + 0.1, -0.02, 0.5, 0.18);
      }
    });
    iso.fade(1);
  }

  /* ---------- Umgebung ---------- */
  function landscaping(iso, t, night) {
    var kp = win(t, 7.15, 7.4);
    if (kp > 0) {
      iso.fade(kp);
      iso.plane('z', 0.012, function (c) {
        c.fillStyle = C.path; c.fillRect(DOOR[0] - 0.1, BY1, 1.3, (PY - BY1) * ease.out(kp));
        c.fillStyle = '#e2ddd5'; c.fillRect(8.8, BY1, 4.2, 1.8);
        c.strokeStyle = '#c9c2b7'; c.lineWidth = 0.02;
        c.beginPath();
        for (var y = BY1 + 0.5; y < PY; y += 0.5) { c.moveTo(DOOR[0] - 0.1, y); c.lineTo(DOOR[0] + 1.2, y); }
        for (var x = 9.3; x < 13; x += 0.5) { c.moveTo(x, BY1); c.lineTo(x, BY1 + 1.8); }
        c.stroke();
        /* Parkplätze */
        c.fillStyle = '#b7bec4'; c.fillRect(13.7, 9.6, 3.1, 2.3);
        c.strokeStyle = '#ffffff'; c.lineWidth = 0.06;
        c.beginPath(); c.moveTo(13.7, 10.75); c.lineTo(16.8, 10.75); c.stroke();
      });
      iso.fade(1);
    }
    /* Hecke hinten und links */
    var kh = ease.out(win(t, 7.3, 7.6));
    if (kh > 0) {
      iso.box(0.3, 0.25, 0, PX - 0.6, 0.55, 0.9 * kh, C.hedge);
      iso.box(0.25, 0.8, 0, 0.55, PY - 1.6, 0.9 * kh, C.hedge);
    }
  }
  function lamps(iso, t, night) {
    var k = win(t, 7.55, 7.75);
    if (k <= 0) return;
    var pos = [[DOOR[0] - 0.55, 10.2], [DOOR[0] - 0.55, 11.5], [13.4, 9.4]];
    iso.fade(k);
    pos.forEach(function (p) {
      iso.box(p[0] - 0.05, p[1] - 0.05, 0, 0.1, 0.1, 0.8, '#3b4148');
      iso.box(p[0] - 0.09, p[1] - 0.09, 0.8, 0.18, 0.18, 0.14, night > 0.3 ? '#ffe2a3' : '#e9ecee');
    });
    iso.fade(1);
  }
  function lampGlow(iso, night) {
    if (night <= 0.3) return;
    var a = clamp((night - 0.3) / 0.3);
    [[DOOR[0] - 0.55, 10.2], [DOOR[0] - 0.55, 11.5], [13.4, 9.4]].forEach(function (p) {
      iso.glow(p[0], p[1], 0.86, 0.9, '#ffd27a', 0.6 * a);
    });
    iso.glow(3.0, SW - 0.3, 4.6, 2.4, '#ffd27a', 0.45 * a);
  }
  function streetLamp(iso, night) {
    iso.box(2.95, SW - 0.35, 0, 0.1, 0.1, 4.6, '#5b636a');
    iso.box(2.95, SW - 0.35, 4.55, 0.1, 0.7, 0.08, '#5b636a');
    iso.box(2.9, SW - 0.3 + 0.4, 4.43, 0.2, 0.3, 0.12, night > 0.3 ? '#ffe2a3' : '#dfe3e6');
  }
  function mailbox(iso, t) {
    var k = win(t, 7.6, 7.8);
    if (k <= 0) return;
    iso.fade(k);
    iso.box(DOOR[0] + 1.6, 11.6, 0, 0.08, 0.08, 0.9, '#3b4148');
    iso.box(DOOR[0] + 1.42, 11.5, 0.9, 0.45, 0.3, 0.35, global.ADERA_ACCENT || '#a8834a');
    iso.fade(1);
  }
  function car(iso, t) {
    var k = win(t, 7.55, 7.8);
    if (k <= 0) return;
    var dx = (1 - ease.out(k)) * 6, x = 13.9 + dx, y = 9.75;
    iso.fade(Math.min(1, k * 3));
    iso.shadow(x + 1.5, y + 0.45, 0.01, 1.9, 0.9, 0.18);
    var body = A.roundRectPts(x, y, 3.2, 0.95, 0.3, 4);
    iso.prism(body, 0.18, 0.75, '#e8edf1');
    iso.prism(A.roundRectPts(x + 0.75, y + 0.06, 1.75, 0.83, 0.25, 4), 0.75, 1.22, '#9fd0ea');
    iso.prism(A.roundRectPts(x + 0.85, y + 0.1, 1.5, 0.75, 0.2, 4), 1.22, 1.26, '#e8edf1');
    iso.plane('y', y + 0.951, function (c) {
      c.fillStyle = '#2f3438';
      c.beginPath(); c.arc(x + 0.7, 0.2, 0.2, 0, 6.283); c.fill();
      c.beginPath(); c.arc(x + 2.5, 0.2, 0.2, 0, 6.283); c.fill();
      c.fillStyle = '#9aa3aa';
      c.beginPath(); c.arc(x + 0.7, 0.2, 0.08, 0, 6.283); c.fill();
      c.beginPath(); c.arc(x + 2.5, 0.2, 0.08, 0, 6.283); c.fill();
    });
    iso.fade(1);
  }
  function people(iso, t) {
    var k = win(t, 8.25, 8.45);
    if (k <= 0) return;
    var acc = global.ADERA_ACCENT || '#a8834a';
    var P = [[DOOR[0] + 0.25, BY1 + 1.1, acc, '#3b4148'], [DOOR[0] + 1.05, BY1 + 1.35, '#5c8fbf', '#4a5056'], [DOOR[0] + 1.45, BY1 + 1.2, '#e7a3a0', '#59606a']];
    iso.fade(k);
    P.forEach(function (p, i) {
      var s = i === 2 ? 0.85 : 1;
      iso.shadow(p[0], p[1], 0.02, 0.28 * s, 0.2 * s, 0.2);
      iso.prism(A.circlePts(p[0], p[1], 0.17 * s, 14), 0.02, 0.85 * s, p[3]);
      iso.prism(A.circlePts(p[0], p[1], 0.21 * s, 14), 0.85 * s, 1.45 * s, p[2]);
      iso.ball(p[0], p[1], 1.66 * s, 0.15 * s, '#e9c4a4');
    });
    iso.fade(1);
  }

  /* ---------- Abend ---------- */
  function dusk(iso, night) {
    if (night <= 0) return;
    var c = iso.ctx;
    c.save();
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalCompositeOperation = 'source-atop';
    c.fillStyle = 'rgba(38,52,92,' + 0.34 * night + ')';
    c.fillRect(0, 0, iso.cv.width, iso.cv.height);
    c.restore();
    iso.reset();
  }

  var scene = {
    steps: 9,
    bounds: [[0, PX], [0, RY], [-1.4, 10.2]],
    labels: {
      grund: 'Das Grundstück',
      gespann: 'Baugespann',
      aushub: 'Baugrube',
      ug: 'Untergeschoss',
      pv: 'Photovoltaik',
      fassade: 'Fenster und Fassade',
      key: 'Willkommen zuhause'
    },
    special: {
      key: '<div class="iso-key"><svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="58" class="iso-key__ring"/><g class="iso-key__icon"><circle cx="44" cy="50" r="15" fill="none" stroke="currentColor" stroke-width="7"/><path d="M55 61l30 30M74 80l8-8M80 86l7-7" fill="none" stroke="currentColor" stroke-width="7" stroke-linecap="round"/></g></svg><span class="iso-key__text" data-label-text></span></div>'
    },
    cameras: function (mobile) {
      var m = mobile ? 1.22 : 1;
      return [
        { t: 0.0, x: 8.5, y: 7.6, z: 1.2, zoom: 1.0 },
        { t: 1.5, x: 8.7, y: 6.4, z: 3.2, zoom: 1.04 * m },
        { t: 2.6, x: 9.4, y: 6.6, z: -0.6, zoom: 1.22 * m },
        { t: 3.6, x: 9.0, y: 6.3, z: -0.6, zoom: 1.25 * m },
        { t: 4.6, x: 9.6, y: 5.8, z: 4.2, zoom: 0.94 },
        { t: 5.5, x: 8.7, y: 6.1, z: 8.4, zoom: 1.32 * m },
        { t: 6.5, x: 8.8, y: 6.6, z: 3.8, zoom: 1.12 * m },
        { t: 7.5, x: 8.5, y: 7.6, z: 1.6, zoom: 1.0 },
        { t: 8.45, x: 7.2, y: 9.8, z: 1.6, zoom: 1.55 * m },
        { t: 9.0, x: 8.2, y: 8.3, z: 2.4, zoom: 1.18 * m }
      ];
    },
    live: function (t) { return (t > 2.15 && t < 3.05) || (t > 4.2 && t < 7.0) || t > 7.9; },
    draw: function (iso, t, time, host) {
      var night = ease.inOut(win(t, 8.0, 8.4));
      if (host && host.stage) host.stage.style.setProperty('--dusk', night.toFixed(3));

      groundShadow(iso);
      ground(iso);
      dirt(iso, t);
      tree(iso, 4.2, 1.2, 4.2, 1.1, 1, C.tree2);
      tree(iso, 9.0, 0.9, 5.0, 1.3, 1);
      landscaping(iso, t, night);
      pegs(iso, t);
      pit(iso, t);
      basePlate(iso, t);
      crane(iso, t, time, true);
      var h = building(iso, t, night);
      roof(iso, t);
      attika(iso, t, false);
      solar(iso, t);
      attika(iso, t, true);
      door(iso, t, night);
      balconies(iso, t);
      scaffold(iso, t, h);
      crane(iso, t, time, false);
      gespann(iso, t);
      excavator(iso, t, time);
      lamps(iso, t, night);
      mailbox(iso, t);
      car(iso, t);
      people(iso, t);
      tree(iso, 1.2, 10.4, 4.6, 1.3, 1);
      tree(iso, 2.7, 11.3, 3.4, 0.95, 1, C.tree2);
      tree(iso, 15.9, 5.2, 3.6, 1.0, win(t, 7.4, 7.65));
      bush(iso, 9.2, 10.9, 0.45, win(t, 7.45, 7.65));
      bush(iso, 12.6, 10.9, 0.4, win(t, 7.5, 7.7));
      bush(iso, 4.6, 9.6, 0.5, win(t, 7.5, 7.7));
      sign(iso, t);
      fence(iso, t);
      streetLamp(iso, night);
      dusk(iso, night);
      if (night > 0) {
        /* Licht nach der Abendstimmung noch einmal hell zeichnen */
        var c = iso.ctx; c.save(); c.globalCompositeOperation = 'lighter';
        lampGlow(iso, night);
        c.restore();
        windows(iso, t, h, night);
        door(iso, t, night);
      }

      iso.label('grund', 8.6, 6.2, 0.1, win(t, 0.2, 0.4) * (1 - win(t, 0.85, 1.0)));
      iso.label('gespann', BX1, BY1, ROOF + 0.7, win(t, 1.45, 1.6) * (1 - win(t, 1.9, 2.02)));
      iso.label('aushub', 9.0, 6.0, -1.0, win(t, 2.55, 2.7) * (1 - win(t, 2.9, 3.0)));
      iso.label('ug', BX1, BY1, -0.6, win(t, 3.45, 3.6) * (1 - win(t, 3.85, 3.95)));
      iso.label('pv', 10.5, 5.0, ROOF + 1.0, win(t, 5.6, 5.75) * (1 - win(t, 5.9, 6.0)));
      iso.label('fassade', BX1, 8.0, 7.5, win(t, 6.5, 6.65) * (1 - win(t, 6.88, 6.98)));
      var kk = win(t, 8.5, 8.7);
      if (kk > 0) {
        var L = iso.label('key', DOOR[0] + 0.5, BY1, 3.4, kk);
        if (L) L.v = ease.back(kk);
      }
    }
  };

  global.AderaSceneImmobilien = scene;
})(window);
