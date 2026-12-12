/* ==========================================================================
   Szene Haustechnik (Adera Partner GmbH)
   Hausschnitt mit Bad (links) und Technikraum (rechts), Wärmepumpe draussen.
   Schritte: 0 Rohbau, 1 Planung, 2 Abwasser, 3 Wasser, 4 Heizung, 5 Lüftung,
             6 Druckprobe, 7 Ausbau, 8 Fertigmontage
   ========================================================================== */
(function (global) {
  'use strict';
  var A = global.AderaIso, win = A.win, ease = A.ease, clamp = A.clamp, lerp = A.lerp, mix = A.mix, shade = A.shade, rgba = A.rgba;

  /* ---------- Masse (m) ---------- */
  var XB = 4.4, XT0 = 4.4, XT1 = 4.55, XE = 7.6, YE = 3.8, H = 2.7, WT = 0.3;
  var Z_TILE = 0.11;

  /* ---------- Farben ---------- */
  var C = {
    concrete: '#cdd2d6', slab: '#c4cacf', cut: '#8d959c', wall: '#dde1e4',
    earth: '#c8a27a', earthDark: '#a98459', gravel: '#ddd3c3', grass: '#9fcd6a',
    cold: '#1e88e5', hot: '#e53935', drain: '#7c868f', heat: '#fb8c00', heat2: '#f4511e',
    duct: '#c9d1d7', plan: '#1f6fd1',
    ins: '#f1ead0', screed: '#d8d1c4', tile: '#e9e5de', joint: '#d3cdc3', wallTile: '#efebe5',
    dark: '#41464b', paint: '#f5f3ef', wood: '#c9a274', white: '#fafaf8', black: '#2f302e',
    steel: '#9aa5ae', board: '#e4e7e9', techFloor: '#c3c9ce'
  };

  /* ---------- Leitungsführung ---------- */
  var DRAIN_MAIN = [[4.2, YE, -0.9], [4.2, 0.14, -0.78], [4.2, 0.14, 0.03], [0.55, 0.14, 0.03]];
  var DRAIN_WC = [[2.0, 0.14, 0.03], [2.0, 0.14, 0.24], [2.0, 0.3, 0.27]];
  var DRAIN_LAV = [[3.3, 0.14, 0.03], [3.3, 0.14, 0.6]];
  var DRAIN_SHOWER = [[0.55, 0.14, 0.03], [0.55, 0.65, 0.03], [0.2, 0.65, 0.03]];
  var DRAIN_TUB = [[1.3, 0.14, 0.03], [1.3, 2.6, 0.03]];

  var COLD = [[7.3, 0.12, -0.85], [7.3, 0.12, 2.42], [4.25, 0.12, 2.42], [4.25, 0.12, 0.62], [0.12, 0.12, 0.62], [0.12, 0.65, 0.62], [0.12, 0.65, 2.15]];
  var HOT = [[6.95, 0.07, 2.32], [4.18, 0.07, 2.32], [4.18, 0.07, 0.52], [0.07, 0.07, 0.52], [0.07, 0.6, 0.52], [0.07, 0.6, 1.15]];
  var COLD_BOILER = [[7.3, 0.12, 1.2], [6.85, 0.12, 1.2], [6.85, 0.12, 0.25], [6.75, 0.5, 0.25]];
  var HOT_BOILER = [[6.6, 0.5, 1.86], [6.6, 0.5, 2.05], [6.95, 0.07, 2.05], [6.95, 0.07, 2.32]];
  var COLD_WC = [[2.1, 0.12, 0.62], [2.1, 0.12, 0.95]];
  var COLD_LAV = [[3.38, 0.12, 0.62], [3.38, 0.12, 0.78]];
  var HOT_LAV = [[3.22, 0.07, 0.52], [3.22, 0.07, 0.78]];
  var COLD_TUB = [[1.62, 0.12, 0.62], [1.62, 0.12, 0.06], [1.62, 2.55, 0.06], [2.5, 2.55, 0.06], [2.5, 2.55, 0.14]];
  var HOT_TUB = [[1.55, 0.07, 0.52], [1.55, 0.07, 0.05], [1.55, 2.66, 0.05], [2.5, 2.66, 0.05], [2.5, 2.66, 0.14]];

  var HEAT_FLOW = [[8.1, 1.45, 0.42], [7.55, 1.45, 0.42], [7.55, 1.45, 0.1], [5.25, 1.45, 0.1], [5.25, 0.72, 0.1], [5.25, 0.72, 0.3]];
  var HEAT_RET = [[8.1, 1.62, 0.3], [7.45, 1.62, 0.3], [7.45, 1.62, 0.06], [5.1, 1.62, 0.06], [5.1, 0.72, 0.06], [5.1, 0.72, 0.3]];
  var HEAT_PUF = [[5.42, 0.3, 0.85], [5.62, 0.3, 0.85]];
  var HEAT_MAN = [[5.65, 0.66, 0.35], [5.65, 1.1, 0.35], [4.62, 1.1, 0.62]];
  var HEAT_MAN2 = [[5.85, 0.72, 0.2], [5.85, 1.3, 0.2], [4.62, 1.3, 0.45]];
  var HEAT_RAD = [[4.45, 1.2, 0.03], [0.12, 1.2, 0.03], [0.12, 2.5, 0.03], [0.04, 2.5, 0.42]];

  var DUCT_ABL = [[4.82, 0.22, 1.9], [4.3, 0.22, 2.38], [1.0, 0.22, 2.38], [1.0, 0.06, 2.38]];
  var DUCT_ZUL = [[5.42, 0.42, 2.0], [5.42, 0.9, 2.5], [5.42, YE, 2.5]];
  var DUCT_AUL = [[5.05, 0.2, 2.25], [5.05, 0.2, 2.55], [5.05, -0.22, 2.55]];
  var DUCT_FOL = [[5.3, 0.15, 2.25], [5.3, 0.15, 2.62], [5.3, -0.22, 2.62]];

  /* Bodenheizung: Schlangenlinie im Bad */
  function fbhPath(x0, x1, y0, y1, step) {
    var pts = [[4.45, y0 + 0.05, 0.045]], dir = 1, y = y0;
    pts.push([x1, y0 + 0.05, 0.045]);
    var x = x1;
    while (x > x0 + 0.01) {
      var nx = Math.max(x0, x - step);
      pts.push([x, dir ? y1 : y0 + 0.05, 0.045]);
      pts.push([nx, dir ? y1 : y0 + 0.05, 0.045]);
      x = nx; dir = 1 - dir;
    }
    pts.push([x0, dir ? y1 : y0 + 0.05, 0.045]);
    return pts;
  }
  var FBH1 = fbhPath(2.2, 4.2, 0.45, 3.65, 0.17);
  var FBH2 = fbhPath(0.2, 2.1, 1.45, 3.65, 0.17);
  FBH2[0] = [4.45, 1.5, 0.045]; FBH2[1] = [2.1, 1.5, 0.045];

  /* ---------- Zeichnen ---------- */
  function soil(iso) {
    iso.box(-WT, -WT, -1.45, XE + WT, YE + WT, 1.15, C.earth, { top: false });
    /* Kiesschicht und Erdschichten auf den Schnittflächen */
    iso.face([[-WT, YE, -0.3], [XE, YE, -0.3], [XE, YE, -0.46], [-WT, YE, -0.46]], C.gravel);
    iso.plane('y', YE, function (c) {
      c.fillStyle = rgba(C.earthDark, 0.35);
      for (var i = 0; i < 26; i++) {
        var x = -0.2 + (i * 0.731) % (XE + 0.1), z = -0.6 - (i * 0.37) % 0.75;
        c.beginPath(); c.ellipse(x, z, 0.07, 0.035, 0, 0, 6.283); c.fill();
      }
    });
  }
  function terrain(iso) {
    /* Terrain rechts */
    iso.box(XE, -WT, -1.45, 2.0, YE + WT, 1.33, C.earth, { top: false });
    iso.face([[XE, YE, -0.12], [XE + 2, YE, -0.12], [XE + 2, YE, -0.3], [XE, YE, -0.3]], shade(C.earth, -0.08));
    iso.face([[XE + 2, -WT, -0.12], [XE + 2, YE, -0.12], [XE + 2, YE, -0.3], [XE + 2, -WT, -0.3]], shade(C.earth, -0.2));
    iso.box(XE, -WT, -0.12, 2.0, YE + WT, 0.1, C.grass);
    iso.plane('y', YE, function (c) {
      c.fillStyle = rgba(C.earthDark, 0.3);
      for (var i = 0; i < 9; i++) {
        var x = XE + 0.15 + (i * 0.53) % 1.8, z = -0.45 - (i * 0.41) % 0.85;
        c.beginPath(); c.ellipse(x, z, 0.06, 0.03, 0, 0, 6.283); c.fill();
      }
    });
  }

  function groundShadow(iso) {
    var c = iso.ctx, pts = [[-WT, -WT], [XE + 2, -WT], [XE + 2, YE], [-WT, YE]], minX = 1e9, maxX = -1e9, maxY = -1e9;
    pts.forEach(function (q) { var s = iso.p(q[0], q[1], -1.45); minX = Math.min(minX, s[0]); maxX = Math.max(maxX, s[0]); maxY = Math.max(maxY, s[1]); });
    var rx = (maxX - minX) * 0.5, cx = (minX + maxX) / 2, cy = maxY - rx * 0.28;
    c.save();
    c.translate(cx, cy); c.scale(1, 0.32);
    var g = c.createRadialGradient(0, 0, rx * 0.2, 0, 0, rx);
    g.addColorStop(0, 'rgba(40,60,80,.14)'); g.addColorStop(1, 'rgba(40,60,80,0)');
    c.fillStyle = g; c.beginPath(); c.arc(0, 0, rx, 0, 6.283); c.fill();
    c.restore();
  }

  function slab(iso) {
    iso.box(-WT, -WT, -0.3, XE + WT, YE + WT, 0.3, C.slab, { leftFill: C.cut, rightFill: shade(C.cut, -0.1) });
  }

  function walls(iso, k) {
    var h = H * ease.out(k);
    if (h <= 0.001) return;
    iso.box(-WT, 0, 0, WT, YE, h, C.wall, { rightFill: C.wall, leftFill: C.cut, topFill: shade(C.cut, 0.1) });
    iso.box(-WT, -WT, 0, XE + WT, WT, h, C.wall, { leftFill: shade(C.wall, -0.04), rightFill: shade(C.cut, -0.1), topFill: shade(C.cut, 0.1) });
  }

  function partition(iso, k) {
    var h = Math.min(1.0, H * ease.out(k));
    if (h <= 0.001) return;
    iso.box(XT0, 0, 0, XT1 - XT0, YE, h, C.wall, { rightFill: shade(C.wall, -0.06), leftFill: C.cut, topFill: shade(C.cut, 0.1) });
  }

  /* Planlinien (Schritt 1) */
  function plan(iso, t) {
    var k = win(t, 1.05, 1.75);
    if (k <= 0) return;
    var out = 1 - win(t, 2.2, 5.6);
    if (out <= 0) return;
    var c = iso.ctx;
    c.save();
    iso.fade(out);
    var col = C.plan, w = iso.px(1.8);
    iso.planLine(DRAIN_MAIN, col, k, w);
    iso.planLine(DRAIN_TUB, col, k, w);
    iso.planLine(DRAIN_SHOWER, col, k, w);
    iso.planLine(COLD, col, k, w);
    iso.planLine(COLD_TUB, col, k, w);
    iso.planLine(DUCT_ABL, col, k, w);
    iso.planLine(HEAT_RAD, col, k, w);
    /* Umrisse der Apparate am Boden */
    iso.plane('z', 0.006, function (cx) {
      cx.setLineDash([0.09, 0.06]);
      cx.strokeStyle = col; cx.lineWidth = 0.022;
      cx.globalAlpha = c.globalAlpha * ease.out(k);
      cx.beginPath(); cx.ellipse(1.55, 2.6, 0.8, 0.38, 0, 0, 6.283); cx.stroke();
      cx.strokeRect(1.82, 0.22, 0.36, 0.54);
      cx.strokeRect(2.85, 0.22, 0.9, 0.48);
      cx.strokeRect(0.02, 0.02, 1.28, 1.28);
      cx.strokeRect(1.45, 0.0, 2.85, 0.22);
      /* Bemassung */
      cx.setLineDash([]);
      cx.lineWidth = 0.014;
      cx.beginPath();
      cx.moveTo(0, 3.95); cx.lineTo(XB, 3.95);
      cx.moveTo(0, 3.88); cx.lineTo(0, 4.02); cx.moveTo(XB, 3.88); cx.lineTo(XB, 4.02);
      cx.moveTo(XB + 0.15, 0); cx.lineTo(XB + 0.15, YE);
      cx.stroke();
    });
    iso.fade(1);
    c.restore();
  }

  function drains(iso, t, ghost) {
    var k = win(t, 2.05, 2.75);
    if (k <= 0) return;
    var c = iso.ctx;
    c.save();
    if (ghost) iso.fade(ghost);
    iso.pipe(DRAIN_MAIN, C.drain, 0.11, k);
    var k2 = win(t, 2.45, 2.9);
    iso.pipe(DRAIN_TUB, C.drain, 0.08, k2);
    iso.pipe(DRAIN_SHOWER, C.drain, 0.08, k2);
    iso.pipe(DRAIN_WC, C.drain, 0.1, k2);
    iso.pipe(DRAIN_LAV, C.drain, 0.06, k2);
    c.restore();
  }

  function frames(iso, t) {
    var k = win(t, 3.0, 3.35);
    if (k <= 0) return;
    var e = ease.back(k), dz = (1 - e) * 0.9, c = iso.ctx;
    c.save(); iso.fade(Math.min(1, k * 2.5));
    /* Schiene oben */
    iso.box(1.45, 0.02, 1.08 + dz, 2.85, 0.16, 0.04, C.steel);
    /* WC-Element */
    iso.box(1.75, 0.02, dz, 0.05, 0.16, 1.12, C.steel);
    iso.box(2.2, 0.02, dz, 0.05, 0.16, 1.12, C.steel);
    iso.box(1.82, 0.03, 0.62 + dz, 0.36, 0.13, 0.42, '#b9c7d2');
    iso.box(1.8, 0.02, 0.35 + dz, 0.4, 0.16, 0.04, C.steel);
    /* Lavabo-Element */
    iso.box(2.98, 0.02, dz, 0.05, 0.16, 1.12, C.steel);
    iso.box(3.57, 0.02, dz, 0.05, 0.16, 1.12, C.steel);
    iso.box(3.0, 0.02, 0.78 + dz, 0.6, 0.16, 0.04, C.steel);
    iso.box(3.0, 0.02, 0.45 + dz, 0.6, 0.16, 0.04, C.steel);
    c.restore();
  }

  function water(iso, t, time, test) {
    var k = win(t, 3.25, 3.95);
    if (k <= 0) return;
    var hl = test ? 0.35 + 0.25 * Math.sin(time * 6) : 0;
    var cold = test ? mix(C.cold, '#ffffff', hl) : C.cold, hot = test ? mix(C.hot, '#ffffff', hl) : C.hot;
    iso.pipe(COLD, cold, 0.045, k);
    iso.pipe(HOT, hot, 0.045, win(t, 3.35, 3.95));
    var k2 = win(t, 3.65, 3.98);
    iso.pipe(COLD_WC, cold, 0.04, k2);
    iso.pipe(COLD_LAV, cold, 0.035, k2);
    iso.pipe(HOT_LAV, hot, 0.035, k2);
    iso.pipe(COLD_TUB, cold, 0.035, k2);
    iso.pipe(HOT_TUB, hot, 0.035, k2);
    iso.pipe(COLD_BOILER, cold, 0.04, win(t, 4.15, 4.4));
    iso.pipe(HOT_BOILER, hot, 0.04, win(t, 4.3, 4.5));
    /* Kappe am Leitungsende, solange der Wassererwärmer fehlt */
    if (t < 4.35) iso.box(6.93, 0.04, 2.28, 0.05, 0.06, 0.08, '#5d666e');
  }

  function waterMeter(iso, t) {
    var k = win(t, 3.25, 3.45);
    if (k <= 0) return;
    iso.fade(k);
    iso.box(7.18, 0.02, 0.78, 0.24, 0.16, 0.2, '#eef1f3');
    iso.plane('y', 0.18, function (c) { c.fillStyle = '#1e88e5'; c.beginPath(); c.arc(7.3, 0.88, 0.06, 0, 6.283); c.fill(); });
    iso.fade(1);
  }

  function fbh(iso, t, time) {
    var k0 = win(t, 4.3, 4.45);
    if (k0 > 0) {
      iso.fade(k0);
      iso.box(0, 0, 0, XB, YE, 0.03, C.ins);
      iso.fade(1);
    }
    var k = win(t, 4.45, 4.95);
    if (k <= 0) return;
    var warm = win(t, 4.95, 5.2) * (0.5 + 0.5 * Math.sin(time * 2.2));
    var col = mix(C.heat, '#ffcc80', warm * 0.5);
    iso.pipe(FBH1, col, 0.032, k, { shine: 0.3 });
    iso.pipe(FBH2, mix(C.heat2, '#ffab91', warm * 0.5), 0.032, k, { shine: 0.3 });
  }

  function manifold(iso, t) {
    var k = win(t, 4.3, 4.5);
    if (k <= 0) return;
    iso.fade(k);
    iso.plane('x', XT1 + 0.01, function (c) {
      c.fillStyle = '#e8ecef'; c.fillRect(0.85, 0.3, 0.95, 0.62);
    });
    iso.pipe([[XT1 + 0.05, 0.92, 0.78], [XT1 + 0.05, 1.72, 0.78]], C.heat2, 0.04, 1);
    iso.pipe([[XT1 + 0.05, 0.92, 0.55], [XT1 + 0.05, 1.72, 0.55]], C.heat, 0.04, 1);
    for (var i = 0; i < 4; i++) {
      var y = 1.02 + i * 0.2;
      iso.pipe([[XT1 + 0.05, y, 0.78], [XT1 + 0.07, y, 0.3]], C.heat2, 0.018, 1, { shine: false });
    }
    iso.fade(1);
  }

  function heatPump(iso, t, time) {
    var k = win(t, 4.0, 4.3);
    if (k <= 0) return;
    var dz = (1 - ease.back(k)) * 1.4;
    iso.fade(Math.min(1, k * 3));
    iso.shadow(8.38, 1.75, 0.0, 0.5, 0.75, 0.14 * k);
    iso.box(8.15, 1.15, 0.05 + dz, 0.08, 1.2, 0.06, '#7d868e');
    iso.box(8.1, 1.15, 0.1 + dz, 0.55, 1.2, 0.9, '#eef1f3', { edge: 'rgba(0,0,0,.08)' });
    /* Ventilator */
    var spin = t > 4.3 ? time * 5 : 0;
    iso.plane('x', 8.651, function (c) {
      c.fillStyle = '#30353a';
      c.beginPath(); c.arc(1.75, 0.55 + dz, 0.34, 0, 6.283); c.fill();
      c.strokeStyle = '#59626a'; c.lineWidth = 0.012;
      for (var r = 0.1; r < 0.34; r += 0.06) { c.beginPath(); c.arc(1.75, 0.55 + dz, r, 0, 6.283); c.stroke(); }
      c.fillStyle = '#8d979f';
      for (var i = 0; i < 3; i++) {
        var a = spin + i * 2.094;
        c.beginPath();
        c.ellipse(1.75 + Math.cos(a) * 0.15, 0.55 + dz + Math.sin(a) * 0.15, 0.15, 0.05, a, 0, 6.283);
        c.fill();
      }
      c.fillStyle = '#eef1f3'; c.fillRect(1.25, 0.15 + dz, 1.0, 0.04);
    });
    iso.fade(1);
  }

  function techUnits(iso, t, time) {
    var k = win(t, 4.1, 4.45);
    if (k <= 0) return;
    var e = ease.back(k), dz = (1 - e) * 1.2;
    iso.fade(Math.min(1, k * 3));
    /* Innengerät / Hydraulik */
    iso.box(4.8, 0.1, dz, 0.6, 0.6, 1.0, '#f2f4f5', { edge: 'rgba(0,0,0,.08)' });
    iso.box(4.8, 0.1, 0.84 + dz, 0.6, 0.6, 0.16, C.black);
    iso.plane('y', 0.701, function (c) {
      c.fillStyle = '#0f2230'; c.fillRect(4.95, 0.62 + dz, 0.22, 0.12);
      c.fillStyle = t > 4.4 ? '#4fc3f7' : '#26323a'; c.fillRect(4.97, 0.64 + dz, 0.18, 0.08);
    });
    /* Pufferspeicher */
    iso.prism(A.circlePts(5.85, 0.45, 0.27, 30), dz, 1.25 + dz, '#e6eaed');
    iso.plane('y', 0.72, function (c) {
      c.fillStyle = '#9aa3aa';
      for (var i = 0; i < 4; i++) { c.beginPath(); c.arc(5.92, 0.25 + i * 0.27 + dz, 0.025, 0, 6.283); c.fill(); }
    });
    /* Wassererwärmer */
    var d2 = (1 - ease.back(win(t, 4.15, 4.5))) * 1.2;
    iso.prism(A.circlePts(6.6, 0.5, 0.33, 34), d2, 1.82 + d2, '#f6f6f4');
    iso.prism(A.circlePts(6.6, 0.5, 0.33, 34), 1.74 + d2, 1.86 + d2, '#d2d7db');
    iso.plane('y', 0.83, function (c) {
      c.fillStyle = '#c62828'; c.beginPath(); c.arc(6.75, 1.25 + d2, 0.045, 0, 6.283); c.fill();
    });
    iso.fade(1);
  }

  function heatPipes(iso, t, time) {
    var k = win(t, 4.3, 4.7);
    if (k <= 0) return;
    iso.pipe(HEAT_RET, '#37474f', 0.06, k, { shine: 0.18 });
    iso.pipe(HEAT_FLOW, '#455a64', 0.06, k, { shine: 0.18 });
    iso.pipe(HEAT_PUF, C.heat2, 0.04, win(t, 4.45, 4.6));
    iso.pipe(HEAT_MAN, C.heat2, 0.04, win(t, 4.45, 4.7));
    iso.pipe(HEAT_MAN2, C.heat, 0.04, win(t, 4.45, 4.7));
  }

  function radiatorPipe(iso, t) {
    iso.pipe(HEAT_RAD, C.heat2, 0.025, win(t, 4.6, 4.9), { shine: false });
  }

  function kwl(iso, t) {
    var k = win(t, 5.0, 5.3);
    if (k <= 0) return;
    var dz = (1 - ease.back(k)) * 1.0;
    iso.fade(Math.min(1, k * 3));
    iso.box(4.8, 0.0, 1.55 + dz, 0.75, 0.42, 0.7, '#f4f6f7', { edge: 'rgba(0,0,0,.1)' });
    iso.plane('y', 0.421, function (c) {
      c.fillStyle = '#d7dde1'; c.fillRect(4.86, 1.62 + dz, 0.63, 0.06);
      c.fillStyle = '#7bc67e'; c.beginPath(); c.arc(5.45, 2.1 + dz, 0.025, 0, 6.283); c.fill();
    });
    iso.fade(1);
  }

  function ducts(iso, t, time, ghost) {
    var k = win(t, 5.2, 5.8);
    if (k <= 0) return;
    var c = iso.ctx;
    c.save();
    var on = win(t, 5.7, 5.85) > 0 && t < 7.1;
    var fl = function (col) { return on ? { time: time, speed: 0.9, gap: 0.42, color: col, r: 0.022 } : null; };
    var hide = win(t, 7.05, 7.45);
    iso.fade(1 - 0.85 * hide);
    iso.pipe(DUCT_AUL, '#a5d6a7', 0.13, win(t, 5.2, 5.4), { edge: '#7cab7e' });
    iso.pipe(DUCT_FOL, '#bcaaa4', 0.13, win(t, 5.22, 5.42), { edge: '#937f78' });
    iso.fade(1 - 0.92 * hide);
    iso.pipe(DUCT_ZUL, '#b3d4ee', 0.13, k, { edge: '#86aac8', flow: fl('rgba(255,255,255,.95)') });
    iso.fade(1 - 0.75 * hide);
    iso.pipe(DUCT_ABL, '#f3e2a0', 0.13, k, { edge: '#c9b46c', flow: fl('rgba(255,255,255,.95)') });
    c.restore();
  }

  function valve(iso, t) {
    var k = win(t, 5.6, 5.8);
    if (k <= 0) return;
    iso.fade(k);
    iso.plane('y', 0.012, function (c) {
      c.fillStyle = '#ffffff'; c.beginPath(); c.arc(1.0, 2.38, 0.11, 0, 6.283); c.fill();
      c.strokeStyle = '#c5ccd1'; c.lineWidth = 0.012; c.beginPath(); c.arc(1.0, 2.38, 0.07, 0, 6.283); c.stroke();
    });
    iso.fade(1);
  }

  /* Ausbau: Estrich, Vorwand, Platten */
  function screed(iso, t) {
    var k = win(t, 7.0, 7.3);
    if (k <= 0) return;
    var d = YE * ease.out(k);
    iso.box(0, 0, 0.03, XB, d, 0.075, C.screed);
  }
  function techFloor(iso, t) {
    var k = win(t, 7.25, 7.5);
    if (k <= 0) return;
    iso.fade(k);
    iso.box(XT1, 0, 0, XE - XT1, YE, 0.06, C.techFloor);
    iso.fade(1);
  }
  function vorwand(iso, t) {
    var k = win(t, 7.15, 7.4);
    if (k <= 0) return;
    var h = 1.15 * ease.out(k);
    iso.box(1.45, 0, 0.1, 2.85, 0.22, h, C.board);
  }
  function floorTiles(iso, t) {
    var k = win(t, 7.3, 7.65);
    if (k <= 0) return;
    var d = YE * ease.out(k);
    iso.box(0, 0, 0.105, XB, d, 0.005, C.tile, { left: false, right: false });
    iso.plane('z', Z_TILE, function (c) {
      c.beginPath(); c.rect(0, 0, XB, d); c.clip();
      c.strokeStyle = C.joint; c.lineWidth = 0.012;
      c.beginPath();
      for (var x = 0.6; x < XB; x += 0.6) { c.moveTo(x, 0); c.lineTo(x, YE); }
      for (var y = 0.6; y < YE; y += 0.6) { c.moveTo(0, y); c.lineTo(XB, y); }
      c.stroke();
      /* Duschrinne */
      c.fillStyle = '#8f989f'; c.fillRect(0.08, 0.2, 0.06, 0.95);
      c.fillStyle = '#b8c0c6'; c.fillRect(0.09, 0.21, 0.04, 0.93);
    });
  }
  function wallTiles(iso, t) {
    var k = win(t, 7.45, 7.9);
    if (k <= 0) return;
    var h = Z_TILE + (H - Z_TILE) * ease.out(k);
    /* Rückwand rechts (y = 0) */
    iso.plane('y', 0.004, function (c) {
      c.beginPath(); c.rect(0, 0, XB, h); c.clip();
      c.fillStyle = C.wallTile; c.fillRect(1.3, 0, XB - 1.3, H);
      c.fillStyle = C.dark; c.fillRect(0, 0, 1.3, H);
      c.strokeStyle = C.joint; c.lineWidth = 0.01;
      c.beginPath();
      for (var x = 1.3 + 0.6; x < XB; x += 0.6) { c.moveTo(x, 0); c.lineTo(x, H); }
      for (var z = 1.31; z < H; z += 1.2) { c.moveTo(1.3, z); c.lineTo(XB, z); }
      c.stroke();
      c.strokeStyle = 'rgba(255,255,255,.18)'; c.lineWidth = 0.008;
      c.beginPath(); c.moveTo(0.1, 0.4); c.bezierCurveTo(0.5, 0.9, 0.3, 1.5, 0.9, 2.2); c.moveTo(0.6, 0.2); c.bezierCurveTo(0.8, 0.9, 1.2, 1.1, 1.1, 1.9); c.stroke();
    });
    /* Wand links (x = 0) */
    iso.plane('x', 0.004, function (c) {
      c.beginPath(); c.rect(0, 0, YE, h); c.clip();
      c.fillStyle = C.paint; c.fillRect(0, 0, YE, H);
      c.fillStyle = C.dark; c.fillRect(0, 0, 1.3, H);
      c.strokeStyle = 'rgba(255,255,255,.16)'; c.lineWidth = 0.008;
      c.beginPath(); c.moveTo(0.15, 0.3); c.bezierCurveTo(0.5, 0.8, 0.4, 1.6, 1.1, 2.3); c.stroke();
      c.fillStyle = C.wallTile; c.fillRect(1.3, 0, YE - 1.3, 1.2);
      c.strokeStyle = C.joint; c.lineWidth = 0.01;
      c.beginPath();
      for (var y = 1.9; y < YE; y += 0.6) { c.moveTo(y, 0); c.lineTo(y, 1.2); }
      c.stroke();
    });
    /* Vorwand verkleiden */
    iso.box(1.45, 0, 0.1, 2.85, 0.225, Math.min(1.16, h - 0.1), C.wallTile, { topFill: '#f3f1ec' });
  }
  function windowLeft(iso, t) {
    var k = win(t, 0.4, 0.75);
    if (k <= 0) return;
    var fin = win(t, 7.6, 7.9);
    iso.plane('x', 0.006, function (c) {
      c.globalAlpha *= k;
      c.fillStyle = '#9fb0bb'; c.fillRect(1.55, 1.45, 0.66, 0.9);
      var g = c.createLinearGradient(0, 1.45, 0, 2.35);
      g.addColorStop(0, '#d6ecf7'); g.addColorStop(1, '#a9d3ea');
      c.fillStyle = g; c.fillRect(1.6, 1.5, 0.56, 0.8);
      if (fin > 0) {
        c.fillStyle = 'rgba(255,255,255,' + 0.9 * fin + ')';
        c.fillRect(1.55, 1.45, 0.66, 0.05); c.fillRect(1.55, 2.3, 0.66, 0.05); c.fillRect(1.55, 1.45, 0.05, 0.9); c.fillRect(2.16, 1.45, 0.05, 0.9); c.fillRect(1.86, 1.45, 0.04, 0.9);
      }
    });
  }

  /* Fertigmontage */
  function drop(t, a, b) { var k = win(t, a, b); return { k: k, dz: (1 - ease.back(k)) * 0.7, a: Math.min(1, k * 3) }; }

  function wc(iso, t) {
    var d = drop(t, 8.0, 8.2);
    if (d.k <= 0) return;
    iso.fade(d.a);
    iso.shadow(2.0, 0.55, Z_TILE + 0.002, 0.2, 0.26, 0.12 * d.k);
    var body = A.roundRectPts(1.82, 0.22, 0.36, 0.56, 0.17, 6).filter(function (p) { return p[1] > 0.3 || true; });
    iso.prism(body, 0.3 + d.dz, 0.4 + d.dz, C.white);
    iso.prism(A.roundRectPts(1.83, 0.23, 0.34, 0.54, 0.16, 6), 0.4 + d.dz, 0.425 + d.dz, '#f2f2f0');
    iso.plane('z', 0.426 + d.dz, function (c) { c.fillStyle = '#e3e5e6'; c.beginPath(); c.ellipse(2.0, 0.56, 0.11, 0.15, 0, 0, 6.283); c.fill(); });
    iso.fade(1);
    var p = win(t, 8.15, 8.25);
    if (p > 0) {
      iso.fade(p);
      iso.plane('y', 0.227, function (c) {
        c.fillStyle = C.black; c.fillRect(1.87, 0.92, 0.26, 0.17);
        c.fillStyle = '#5a5c5a'; c.fillRect(1.885, 0.935, 0.105, 0.14); c.fillRect(2.01, 0.935, 0.105, 0.14);
      });
      iso.fade(1);
    }
  }
  function vanity(iso, t) {
    var d = drop(t, 8.12, 8.32);
    if (d.k <= 0) return;
    iso.fade(d.a);
    iso.shadow(3.3, 0.5, Z_TILE + 0.002, 0.5, 0.3, 0.1 * d.k);
    iso.box(2.85, 0.225, 0.45 + d.dz, 0.9, 0.46, 0.38, C.wood);
    iso.plane('y', 0.686, function (c) { c.strokeStyle = shade(C.wood, -0.2); c.lineWidth = 0.008; c.beginPath(); c.moveTo(3.3, 0.47 + d.dz); c.lineTo(3.3, 0.81 + d.dz); c.stroke(); });
    iso.box(2.83, 0.225, 0.83 + d.dz, 0.94, 0.48, 0.035, '#f3f1ec');
    iso.fade(1);
    var b = drop(t, 8.28, 8.42);
    if (b.k > 0) {
      iso.fade(b.a);
      iso.prism(A.circlePts(3.3, 0.47, 0.2, 30), 0.865 + b.dz, 1.0 + b.dz, C.white);
      iso.plane('z', 1.001 + b.dz, function (c) { c.fillStyle = '#e4e8ea'; c.beginPath(); c.arc(3.3, 0.47, 0.16, 0, 6.283); c.fill(); });
      iso.pipe([[3.3, 0.27, 0.86 + b.dz], [3.3, 0.27, 1.18 + b.dz], [3.3, 0.42, 1.18 + b.dz]], C.black, 0.028, 1, { shine: 0.2 });
      iso.fade(1);
    }
  }
  function mirror(iso, t, lit) {
    var k = win(t, 8.33, 8.5);
    if (k <= 0) return;
    iso.fade(k);
    iso.plane('y', 0.008, function (c) {
      if (lit > 0) {
        var g = c.createRadialGradient(3.3, 1.72, 0.3, 3.3, 1.72, 0.62);
        g.addColorStop(0, 'rgba(255,244,214,' + 0.85 * lit + ')'); g.addColorStop(1, 'rgba(255,244,214,0)');
        c.fillStyle = g; c.beginPath(); c.arc(3.3, 1.72, 0.62, 0, 6.283); c.fill();
      }
      c.fillStyle = '#cfdbe2'; c.beginPath(); c.arc(3.3, 1.72, 0.4, 0, 6.283); c.fill();
      var g2 = c.createLinearGradient(2.9, 2.1, 3.7, 1.3);
      g2.addColorStop(0, 'rgba(255,255,255,.0)'); g2.addColorStop(0.5, 'rgba(255,255,255,.55)'); g2.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = g2; c.beginPath(); c.arc(3.3, 1.72, 0.4, 0, 6.283); c.fill();
      c.strokeStyle = lit > 0 ? mix('#d9dde0', '#fff3c4', lit) : '#d9dde0'; c.lineWidth = 0.025;
      c.beginPath(); c.arc(3.3, 1.72, 0.4, 0, 6.283); c.stroke();
    });
    iso.fade(1);
  }
  function shower(iso, t, time, on) {
    var k = win(t, 8.42, 8.6);
    if (k <= 0) return;
    iso.fade(k);
    /* Thermostat und Kopfbrause */
    iso.plane('x', 0.008, function (c) {
      c.fillStyle = C.black; c.beginPath(); c.arc(0.65, 1.15, 0.075, 0, 6.283); c.fill();
      c.fillStyle = '#6b6e6b'; c.beginPath(); c.arc(0.65, 1.15, 0.03, 0, 6.283); c.fill();
    });
    iso.pipe([[0.0, 0.65, 2.18], [0.38, 0.65, 2.18]], C.black, 0.025, 1, { shine: 0.2 });
    iso.prism(A.circlePts(0.38, 0.65, 0.15, 24), 2.13, 2.155, C.black);
    iso.fade(1);
    /* Wasser */
    if (on > 0) {
      var c = iso.ctx; c.save();
      c.strokeStyle = 'rgba(120,190,235,' + 0.75 * on + ')'; c.lineWidth = iso.px(1.4); c.lineCap = 'round';
      for (var i = 0; i < 26; i++) {
        var a = i * 2.39996, r = 0.12 * Math.sqrt((i % 13) / 13 + 0.08);
        var x = 0.38 + Math.cos(a) * r, y = 0.65 + Math.sin(a) * r;
        var ph = (time * 1.6 + i * 0.137) % 1, z = 2.12 - ph * 2.0;
        if (z < Z_TILE + 0.05) continue;
        iso.line([[x, y, z], [x, y, z - 0.12]]);
      }
      c.restore();
      iso.plane('z', Z_TILE + 0.003, function (cx) {
        cx.fillStyle = 'rgba(120,190,235,' + 0.25 * on + ')';
        cx.beginPath(); cx.ellipse(0.4, 0.65, 0.32 + 0.03 * Math.sin(time * 5), 0.32, 0, 0, 6.283); cx.fill();
      });
    }
  }
  function glass(iso, t) {
    var k = win(t, 8.45, 8.6);
    if (k <= 0) return;
    var h = (2.05 - Z_TILE) * ease.out(k);
    iso.face([[0, 1.3, Z_TILE], [1.05, 1.3, Z_TILE], [1.05, 1.3, Z_TILE + h], [0, 1.3, Z_TILE + h]], 'rgba(185,220,236,.24)', 'rgba(255,255,255,.9)', iso.px(1.4));
    var c = iso.ctx; c.save();
    c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = iso.px(3);
    iso.line([[0.2, 1.3, Z_TILE + h * 0.85], [0.55, 1.3, Z_TILE + h * 0.45]]);
    c.restore();
    iso.box(1.03, 1.29, Z_TILE, 0.025, 0.025, h, C.black);
  }
  function tub(iso, t, fill, time) {
    var d = drop(t, 8.55, 8.75);
    if (d.k <= 0) return;
    iso.fade(d.a);
    iso.shadow(1.55, 2.6, Z_TILE + 0.002, 0.85, 0.42, 0.14 * d.k);
    var outer = A.circlePts(1.55, 2.6, 0.8, 40, 0.38);
    iso.prism(outer, Z_TILE + d.dz, 0.66 + d.dz, C.white);
    iso.plane('z', 0.661 + d.dz, function (c) {
      c.fillStyle = '#e8ecee'; c.beginPath(); c.ellipse(1.55, 2.6, 0.7, 0.29, 0, 0, 6.283); c.fill();
      if (fill > 0) {
        var g = c.createLinearGradient(1.0, 2.4, 2.1, 2.8);
        g.addColorStop(0, 'rgba(129,199,236,' + 0.85 * fill + ')'); g.addColorStop(1, 'rgba(178,224,246,' + 0.85 * fill + ')');
        c.fillStyle = g; c.beginPath(); c.ellipse(1.55, 2.6, 0.68 * (0.85 + 0.15 * fill), 0.27 * (0.85 + 0.15 * fill), 0, 0, 6.283); c.fill();
        c.strokeStyle = 'rgba(255,255,255,' + 0.5 * fill + ')'; c.lineWidth = 0.008;
        c.beginPath(); c.ellipse(1.55 + 0.05 * Math.sin(time), 2.6, 0.3 + 0.05 * Math.sin(time * 1.7), 0.11, 0, 0, 6.283); c.stroke();
      }
    });
    iso.fade(1);
    var f = win(t, 8.65, 8.78);
    if (f > 0) {
      iso.fade(f);
      iso.pipe([[2.5, 2.6, Z_TILE], [2.5, 2.6, 0.98], [2.5, 2.6, 1.02], [2.28, 2.6, 1.02], [2.24, 2.6, 0.94]], C.black, 0.032, 1, { shine: 0.2 });
      iso.fade(1);
    }
  }
  function radiator(iso, t) {
    var k = win(t, 8.68, 8.82);
    if (k <= 0) return;
    iso.fade(k);
    iso.plane('x', 0.03, function (c) {
      c.fillStyle = C.black;
      c.fillRect(2.45, 0.42, 0.035, 1.2); c.fillRect(2.965, 0.42, 0.035, 1.2);
      for (var i = 0; i < 10; i++) c.fillRect(2.45, 0.5 + i * 0.12, 0.55, 0.022);
    });
    iso.fade(1);
  }
  function roomLight(iso, lit) {
    if (lit <= 0) return;
    iso.plane('z', Z_TILE + 0.004, function (c) {
      var g = c.createRadialGradient(2.6, 1.4, 0.2, 2.6, 1.4, 2.6);
      g.addColorStop(0, 'rgba(255,236,190,' + 0.32 * lit + ')'); g.addColorStop(1, 'rgba(255,236,190,0)');
      c.fillStyle = g; c.fillRect(0, 0, XB, YE);
    });
  }

  /* Druckprobe: Messpunkt */
  function gauge(iso, t) {
    var a = win(t, 6.0, 6.15) * (1 - win(t, 6.92, 7.05));
    if (a <= 0) return;
    var v = ease.inOut(win(t, 6.12, 6.75));
    var L = iso.label('gauge', 7.3, 0.12, 1.55, a);
    if (L) L.v = v;
  }

  /* ---------- Szene ---------- */
  var scene = {
    steps: 9,
    bounds: [[-WT, XE + 2.0], [-WT, YE], [-1.45, H + 0.1]],
    labels: {
      plan: 'Plan: Leitungen, Gefälle, Masse',
      abwasser: 'Abwasser mit Gefälle',
      element: 'Installationselemente WC und Lavabo',
      wasser: 'Kalt- und Warmwasser',
      wp: 'Wärmepumpe',
      boiler: 'Wassererwärmer',
      fbh: 'Bodenheizung',
      kwl: 'Komfortlüftung',
      abluft: 'Abluft aus dem Bad',
      zuluft: 'Zuluft zu den Zimmern',
      licht: 'Fertig. Kontrolliert und übergeben.',
      gauge: function (v) { return v >= 0.999 ? 'Dicht' : 'Druckprobe'; }
    },
    special: {
      gauge: '<div class="iso-gauge"><svg viewBox="0 0 100 100" aria-hidden="true">' +
        '<circle cx="50" cy="50" r="46" class="iso-gauge__face"/>' +
        '<path d="M22 72A34 34 0 1 1 78 72" class="iso-gauge__scale"/>' +
        '<path d="M22 72A34 34 0 1 1 78 72" class="iso-gauge__fill" pathLength="100"/>' +
        '<g class="iso-gauge__needle"><path d="M50 50L50 22"/><circle cx="50" cy="50" r="5"/></g>' +
        '</svg><span class="iso-gauge__text" data-label-text></span></div>'
    },
    cameras: function (mobile) {
      var m = mobile ? 1.18 : 1;
      return [
        { t: 0.0, x: 4.6, y: 1.75, z: 0.6, zoom: 1.0 },
        { t: 1.6, x: 4.4, y: 1.75, z: 0.5, zoom: 1.04 },
        { t: 2.4, x: 2.4, y: 1.5, z: 0.2, zoom: 1.45 * m },
        { t: 3.6, x: 2.6, y: 0.9, z: 0.9, zoom: 1.55 * m },
        { t: 4.25, x: 6.5, y: 1.3, z: 0.6, zoom: 1.4 * m },
        { t: 4.85, x: 2.8, y: 1.9, z: 0.3, zoom: 1.3 * m },
        { t: 5.55, x: 4.3, y: 1.4, z: 1.3, zoom: 1.12 },
        { t: 6.4, x: 6.9, y: 0.6, z: 1.1, zoom: 1.75 * m },
        { t: 7.5, x: 2.4, y: 1.6, z: 0.8, zoom: 1.35 * m },
        { t: 8.4, x: 2.1, y: 1.3, z: 0.95, zoom: 1.6 * m },
        { t: 9.0, x: 4.6, y: 1.75, z: 0.6, zoom: 1.02 }
      ];
    },
    live: function (t) { return t > 4.25; },
    draw: function (iso, t, time) {
      var ghostDuct = 1 - 0.75 * win(t, 7.05, 7.45);
      var testing = t > 6.05 && t < 6.85;
      var lit = win(t, 8.78, 8.95);
      var waterOn = win(t, 8.85, 8.98);

      groundShadow(iso);
      soil(iso);
      /* Grundleitung und Hausanschluss im Erdreich (Röntgenblick) */
      if (t > 2.0) {
        var c = iso.ctx; c.save(); iso.fade(0.9);
        iso.pipe([[4.2, YE, -0.9], [4.2, 0.14, -0.78], [4.2, 0.14, -0.3]], C.drain, 0.11, win(t, 2.05, 2.35));
        iso.pipe([[7.3, YE, -0.95], [7.3, 0.12, -0.85], [7.3, 0.12, -0.3]], C.cold, 0.05, win(t, 3.25, 3.4));
        c.restore();
      }
      terrain(iso);
      slab(iso);
      walls(iso, win(t, 0.02, 0.8));

      /* Bad: Boden und Leitungen */
      plan(iso, t);
      fbh(iso, t, time);
      radiatorPipe(iso, t);
      drains(iso, t);
      frames(iso, t);
      water(iso, t, time, testing);
      screed(iso, t);
      vorwand(iso, t);
      floorTiles(iso, t);
      wallTiles(iso, t);
      windowLeft(iso, t);
      roomLight(iso, lit);

      /* Apparate */
      radiator(iso, t);
      valve(iso, t);
      mirror(iso, t, lit);
      shower(iso, t, time, waterOn);
      wc(iso, t);
      vanity(iso, t);
      tub(iso, t, waterOn, time);
      glass(iso, t);

      /* Trennwand und Technikraum */
      partition(iso, win(t, 0.02, 0.8));
      manifold(iso, t);
      techFloor(iso, t);
      techUnits(iso, t, time);
      waterMeter(iso, t);
      heatPipes(iso, t, time);
      kwl(iso, t);
      ducts(iso, t, time, ghostDuct);
      heatPump(iso, t, time);

      /* Beschriftungen */
      iso.label('plan', 2.2, 2.0, 0.05, win(t, 1.2, 1.45) * (1 - win(t, 1.85, 2.05)));
      iso.label('abwasser', 1.3, 1.7, 0.05, win(t, 2.35, 2.55) * (1 - win(t, 2.88, 3.02)));
      iso.label('element', 2.0, 0.1, 1.15, win(t, 3.15, 3.3) * (1 - win(t, 3.55, 3.7)));
      iso.label('wasser', 4.2, 0.1, 1.7, win(t, 3.55, 3.7) * (1 - win(t, 3.9, 4.02)));
      iso.label('wp', 8.38, 1.75, 1.05, win(t, 4.15, 4.3) * (1 - win(t, 4.45, 4.6)));
      iso.label('boiler', 6.6, 0.5, 1.9, win(t, 4.3, 4.45) * (1 - win(t, 4.6, 4.72)));
      iso.label('fbh', 2.4, 2.2, 0.06, win(t, 4.62, 4.78) * (1 - win(t, 4.95, 5.05)));
      iso.label('kwl', 5.2, 0.2, 2.3, win(t, 5.15, 5.3) * (1 - win(t, 5.5, 5.6)));
      iso.label('abluft', 1.0, 0.0, 2.5, win(t, 5.6, 5.72) * (1 - win(t, 5.9, 6.0)));
      iso.label('zuluft', 5.42, 2.6, 2.5, win(t, 5.65, 5.78) * (1 - win(t, 5.92, 6.02)));
      gauge(iso, t);
    }
  };

  global.AderaSceneHaustechnik = scene;
})(window);
