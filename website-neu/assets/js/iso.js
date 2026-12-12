/* ==========================================================================
   ADERA – Isometrie-Engine und Scroll-Story
   Zeichnet die Hausschnitte (Haustechnik, Immobilien) in ein <canvas>.
   Ohne Bibliotheken. Masse in Metern, z zeigt nach oben.
   ========================================================================== */
(function (global) {
  'use strict';

  var COS = Math.cos(Math.PI / 6);
  var SIN = 0.5;

  /* ---------- Hilfen ---------- */
  function clamp(v, a, b) { a = a === undefined ? 0 : a; b = b === undefined ? 1 : b; return v < a ? a : v > b ? b : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function win(t, a, b) { return clamp((t - a) / (b - a)); }
  var ease = {
    out: function (k) { return 1 - Math.pow(1 - k, 3); },
    inOut: function (k) { return k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; },
    back: function (k) { var c1 = 1.4, c3 = c1 + 1; return 1 + c3 * Math.pow(k - 1, 3) + c1 * Math.pow(k - 1, 2); },
    smooth: function (k) { return k * k * (3 - 2 * k); }
  };

  /* ---------- Farben ---------- */
  var colorCache = {};
  function rgb(hex) {
    var c = colorCache[hex];
    if (c) return c;
    var h = hex.replace('#', '');
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    c = [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
    colorCache[hex] = c;
    return c;
  }
  function hex(r, g, b) {
    function p(v) { v = Math.round(clamp(v, 0, 255)).toString(16); return v.length < 2 ? '0' + v : v; }
    return '#' + p(r) + p(g) + p(b);
  }
  function mix(a, b, t) {
    var A = rgb(a), B = rgb(b);
    return hex(lerp(A[0], B[0], t), lerp(A[1], B[1], t), lerp(A[2], B[2], t));
  }
  /* f > 0 heller, f < 0 dunkler */
  function shade(c, f) { return f >= 0 ? mix(c, '#ffffff', f) : mix(c, '#101418', -f); }
  function rgba(c, a) { var A = rgb(c); return 'rgba(' + A[0] + ',' + A[1] + ',' + A[2] + ',' + a + ')'; }
  /* Material: Grundfarbe -> drei Flächen (oben hell, links Grundton, rechts dunkler) */
  var matCache = {};
  function mat(m) {
    if (typeof m !== 'string') return m;
    var c = matCache[m];
    if (!c) { c = { top: shade(m, 0.16), left: m, right: shade(m, -0.13), base: m }; matCache[m] = c; }
    return c;
  }

  /* ======================================================================
     Iso: Zeichenfläche
     ====================================================================== */
  function Iso(canvas) {
    this.cv = canvas;
    this.ctx = canvas.getContext('2d');
    this.dpr = 1; this.w = 1; this.h = 1;
    this.scale = 40; this.ox = 0; this.oy = 0;
    this.labels = {};
    this.alpha = 1;
  }
  Iso.prototype.resize = function () {
    var r = this.cv.getBoundingClientRect();
    this.dpr = Math.min(global.devicePixelRatio || 1, 2);
    this.w = Math.max(1, r.width); this.h = Math.max(1, r.height);
    this.cv.width = Math.round(this.w * this.dpr);
    this.cv.height = Math.round(this.h * this.dpr);
  };
  Iso.prototype.p = function (x, y, z) { return [(x - y) * COS, (x + y) * SIN - z]; };
  Iso.prototype.screen = function (x, y, z) {
    var q = this.p(x, y, z);
    return [this.ox + q[0] * this.scale, this.oy + q[1] * this.scale];
  };
  /* Kamera: Weltpunkt (x, y, z) erscheint bei (fx, fy) in CSS-Pixeln, scale = Pixel pro Meter */
  Iso.prototype.camera = function (x, y, z, scale, fx, fy) {
    var q = this.p(x, y, z);
    this.scale = scale;
    this.ox = fx - q[0] * scale;
    this.oy = fy - q[1] * scale;
  };
  Iso.prototype.clear = function () {
    var c = this.ctx;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalAlpha = 1;
    c.clearRect(0, 0, this.cv.width, this.cv.height);
    this.reset();
  };
  Iso.prototype.reset = function () {
    var s = this.scale * this.dpr;
    this.ctx.setTransform(s, 0, 0, s, this.ox * this.dpr, this.oy * this.dpr);
  };
  /* n Bildschirm-Pixel in Welteinheiten */
  Iso.prototype.px = function (n) { return (n === undefined ? 1 : n) / this.scale; };
  Iso.prototype.fade = function (a) { this.ctx.globalAlpha = clamp(a) * this.alpha; };

  Iso.prototype.path = function (pts) {
    var c = this.ctx, q;
    c.beginPath();
    for (var i = 0; i < pts.length; i++) {
      q = this.p(pts[i][0], pts[i][1], pts[i][2]);
      if (i) c.lineTo(q[0], q[1]); else c.moveTo(q[0], q[1]);
    }
    c.closePath();
  };
  Iso.prototype.face = function (pts, fill, stroke, lw) {
    var c = this.ctx;
    this.path(pts);
    if (fill) { c.fillStyle = fill; c.fill(); }
    if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw || this.px(1); c.stroke(); }
  };
  /* Quader: sichtbar sind oben, +y (links vorne) und +x (rechts vorne) */
  Iso.prototype.box = function (x, y, z, w, d, h, m, o) {
    if (w <= 0 || d <= 0 || h <= 0.0001) return;
    var M = mat(m); o = o || {};
    var c = this.ctx, seam = this.px(0.6);
    c.lineJoin = 'round';
    if (o.right !== false) this.face([[x + w, y, z], [x + w, y + d, z], [x + w, y + d, z + h], [x + w, y, z + h]], o.rightFill || M.right, o.rightFill || M.right, seam);
    if (o.left !== false) this.face([[x, y + d, z], [x + w, y + d, z], [x + w, y + d, z + h], [x, y + d, z + h]], o.leftFill || M.left, o.leftFill || M.left, seam);
    if (o.top !== false) this.face([[x, y, z + h], [x + w, y, z + h], [x + w, y + d, z + h], [x, y + d, z + h]], o.topFill || M.top, o.topFill || M.top, seam);
    if (o.edge) {
      c.strokeStyle = o.edge; c.lineWidth = this.px(o.edgeW || 1);
      this.line([[x, y + d, z + h], [x + w, y + d, z + h], [x + w, y, z + h]]);
      this.line([[x + w, y + d, z], [x + w, y + d, z + h]]);
    }
  };
  /* Prisma: Grundriss pts [[x,y],...] von z0 bis z1, Seiten weich schattiert */
  Iso.prototype.prism = function (pts, z0, z1, m, o) {
    if (z1 - z0 <= 0.0001) return;
    var M = mat(m); o = o || {};
    var n = pts.length, area = 0, i, a, b;
    for (i = 0; i < n; i++) { a = pts[i]; b = pts[(i + 1) % n]; area += a[0] * b[1] - b[0] * a[1]; }
    var sg = area > 0 ? 1 : -1, faces = [];
    for (i = 0; i < n; i++) {
      a = pts[i]; b = pts[(i + 1) % n];
      var ex = b[0] - a[0], ey = b[1] - a[1];
      var nx = sg * ey, ny = -sg * ex;
      if (nx + ny <= 1e-9) continue;
      var L = Math.sqrt(nx * nx + ny * ny); nx /= L; ny /= L;
      var wr = clamp(nx / (Math.abs(nx) + Math.abs(ny)) * 0.5 + 0.5);
      faces.push({ a: a, b: b, d: a[0] + a[1] + b[0] + b[1], col: mix(M.left, M.right, ease.smooth(wr)) });
    }
    faces.sort(function (p, q) { return p.d - q.d; });
    var seam = this.px(0.8);
    for (i = 0; i < faces.length; i++) {
      var f = faces[i];
      this.face([[f.a[0], f.a[1], z0], [f.b[0], f.b[1], z0], [f.b[0], f.b[1], z1], [f.a[0], f.a[1], z1]], f.col, f.col, seam);
    }
    if (o.top !== false) {
      var top = [];
      for (i = 0; i < n; i++) top.push([pts[i][0], pts[i][1], z1]);
      this.face(top, o.topFill || M.top, o.topFill || M.top, seam);
    }
  };
  /* Zeichnen in einer Ebene. axis 'x': (u=y, v=z), 'y': (u=x, v=z), 'z': (u=x, v=y) */
  Iso.prototype.plane = function (axis, val, fn) {
    var c = this.ctx, o, A, B;
    if (axis === 'x') { o = this.p(val, 0, 0); A = [-COS, SIN]; B = [0, -1]; }
    else if (axis === 'y') { o = this.p(0, val, 0); A = [COS, SIN]; B = [0, -1]; }
    else { o = this.p(0, 0, val); A = [COS, SIN]; B = [-COS, SIN]; }
    c.save();
    c.transform(A[0], A[1], B[0], B[1], o[0], o[1]);
    fn(c, this);
    c.restore();
  };
  Iso.prototype.line = function (pts) {
    var c = this.ctx, q;
    c.beginPath();
    for (var i = 0; i < pts.length; i++) {
      q = this.p(pts[i][0], pts[i][1], pts[i][2]);
      if (i) c.lineTo(q[0], q[1]); else c.moveTo(q[0], q[1]);
    }
    c.stroke();
  };
  /* Teil eines Linienzugs bis Anteil k (nach 3D-Länge) */
  Iso.prototype.partial = function (pts, k) {
    if (k >= 1) return pts;
    if (k <= 0) return [pts[0]];
    var lens = [], total = 0, i;
    for (i = 1; i < pts.length; i++) {
      var dx = pts[i][0] - pts[i - 1][0], dy = pts[i][1] - pts[i - 1][1], dz = pts[i][2] - pts[i - 1][2];
      var l = Math.sqrt(dx * dx + dy * dy + dz * dz); lens.push(l); total += l;
    }
    var goal = total * k, out = [pts[0]], acc = 0;
    for (i = 1; i < pts.length; i++) {
      var L = lens[i - 1];
      if (acc + L >= goal) {
        var f = L ? (goal - acc) / L : 0, A = pts[i - 1], B = pts[i];
        out.push([lerp(A[0], B[0], f), lerp(A[1], B[1], f), lerp(A[2], B[2], f)]);
        return out;
      }
      out.push(pts[i]); acc += L;
    }
    return out;
  };
  /* Rohr: Linienzug mit Rand und Glanzlicht. w = Durchmesser in m */
  Iso.prototype.pipe = function (pts, color, w, k, o) {
    if (k !== undefined && k <= 0) return;
    o = o || {};
    var P = k === undefined ? pts : this.partial(pts, k);
    if (P.length < 2) return;
    var c = this.ctx;
    c.lineCap = o.cap || 'round'; c.lineJoin = 'round';
    c.setLineDash([]);
    c.strokeStyle = o.edge || shade(color, -0.32); c.lineWidth = w + this.px(1.6);
    this.line(P);
    c.strokeStyle = color; c.lineWidth = w;
    this.line(P);
    if (o.shine !== false) {
      c.save();
      c.translate(0, -w * 0.2);
      c.strokeStyle = 'rgba(255,255,255,' + (o.shine || 0.42) + ')'; c.lineWidth = w * 0.28;
      this.line(P);
      c.restore();
    }
    if (o.flow) this.flow(P, o.flow, w);
  };
  /* Fliessende Punkte in einem Rohr (Wasser, Luft) */
  Iso.prototype.flow = function (pts, f, w) {
    var c = this.ctx, lens = [], total = 0, i;
    for (i = 1; i < pts.length; i++) {
      var a = this.p(pts[i - 1][0], pts[i - 1][1], pts[i - 1][2]), b = this.p(pts[i][0], pts[i][1], pts[i][2]);
      var l = Math.hypot(b[0] - a[0], b[1] - a[1]); lens.push([a, b, l]); total += l;
    }
    if (total <= 0) return;
    var gap = f.gap || 0.35, off = ((f.time || 0) * (f.speed || 0.6)) % gap;
    c.fillStyle = f.color || 'rgba(255,255,255,.85)';
    for (var s = off; s < total; s += gap) {
      var acc = 0;
      for (i = 0; i < lens.length; i++) {
        if (acc + lens[i][2] >= s) {
          var t = (s - acc) / lens[i][2], A = lens[i][0], B = lens[i][1];
          c.beginPath(); c.arc(lerp(A[0], B[0], t), lerp(A[1], B[1], t), (f.r || w * 0.22), 0, 6.283); c.fill();
          break;
        }
        acc += lens[i][2];
      }
    }
  };
  /* Gestrichelte Planlinie */
  Iso.prototype.planLine = function (pts, color, k, w) {
    if (k <= 0) return;
    var c = this.ctx, P = this.partial(pts, k);
    if (P.length < 2) return;
    c.save();
    c.lineCap = 'round'; c.lineJoin = 'round';
    c.setLineDash([0.11, 0.07]);
    c.strokeStyle = color; c.lineWidth = w || this.px(2);
    this.line(P);
    c.restore();
  };
  /* Weicher Kreis (Licht, Glanz) in Bildschirmprojektion */
  Iso.prototype.glow = function (x, y, z, r, color, a) {
    var c = this.ctx, q = this.p(x, y, z);
    var g = c.createRadialGradient(q[0], q[1], 0, q[0], q[1], r);
    g.addColorStop(0, rgba(color, a === undefined ? 0.6 : a));
    g.addColorStop(1, rgba(color, 0));
    c.fillStyle = g;
    c.beginPath(); c.arc(q[0], q[1], r, 0, 6.283); c.fill();
  };
  /* Kugel/Baumkrone: Kreis mit Schattierung */
  Iso.prototype.ball = function (x, y, z, r, color) {
    var c = this.ctx, q = this.p(x, y, z);
    var g = c.createRadialGradient(q[0] - r * 0.35, q[1] - r * 0.4, r * 0.1, q[0], q[1], r);
    g.addColorStop(0, shade(color, 0.22));
    g.addColorStop(0.65, color);
    g.addColorStop(1, shade(color, -0.22));
    c.fillStyle = g;
    c.beginPath(); c.arc(q[0], q[1], r, 0, 6.283); c.fill();
  };
  /* Bodenschatten (Ellipse) */
  Iso.prototype.shadow = function (x, y, z, rx, ry, a) {
    this.plane('z', z, function (c) {
      c.fillStyle = 'rgba(30,40,50,' + (a || 0.16) + ')';
      c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, 6.283); c.fill();
    });
  };
  /* Beschriftung (DOM) an einem Weltpunkt */
  Iso.prototype.label = function (id, x, y, z, a) {
    if (!(a > 0.01)) return null;
    var s = this.screen(x, y, z);
    return (this.labels[id] = { x: s[0], y: s[1], a: clamp(a) });
  };

  /* Grundrisse */
  function rectPts(x, y, w, d) { return [[x, y], [x + w, y], [x + w, y + d], [x, y + d]]; }
  function circlePts(cx, cy, r, n, ry) {
    var out = []; n = n || 28; ry = ry || r;
    for (var i = 0; i < n; i++) { var a = i / n * Math.PI * 2; out.push([cx + Math.cos(a) * r, cy + Math.sin(a) * ry]); }
    return out;
  }
  function roundRectPts(x, y, w, d, r, n) {
    var out = [], q = n || 5, cs = [[x + w - r, y + r, -0.5], [x + w - r, y + d - r, 0], [x + r, y + d - r, 0.5], [x + r, y + r, 1]];
    for (var i = 0; i < 4; i++) {
      for (var j = 0; j <= q; j++) {
        var a = (cs[i][2] + j / q * 0.5) * Math.PI;
        out.push([cs[i][0] + Math.cos(a) * r, cs[i][1] + Math.sin(a) * r]);
      }
    }
    return out;
  }
  /* Grundriss drehen (um cx, cy) */
  function rotPts(pts, cx, cy, ang) {
    var c = Math.cos(ang), s = Math.sin(ang);
    return pts.map(function (p) { var dx = p[0] - cx, dy = p[1] - cy; return [cx + dx * c - dy * s, cy + dx * s + dy * c]; });
  }

  /* ======================================================================
     Story: Scroll steuert die Szene
     ====================================================================== */
  function Story(root, scene, opts) {
    this.root = root;
    this.scene = scene;
    this.opts = opts || {};
    this.track = root.querySelector('[data-story-track]') || root;
    this.stage = root.querySelector('[data-story-stage]');
    this.canvas = root.querySelector('canvas');
    this.labelLayer = root.querySelector('[data-story-labels]');
    this.cards = [].slice.call(root.querySelectorAll('[data-story-card]'));
    this.dots = [].slice.call(root.querySelectorAll('[data-story-dot]'));
    this.bar = root.querySelector('[data-story-bar]');
    this.iso = new Iso(this.canvas);
    this.N = scene.steps;
    this.t = this.opts.start || 0;
    this.target = this.t;
    this.visible = true;
    this.reduced = global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.labelEls = {};
    this.active = -1;
    this.frame = this.frame.bind(this);
    this.onScroll = this.onScroll.bind(this);
    this.onResize = this.onResize.bind(this);
    this.raf = 0;
    this.init();
  }
  Story.prototype.init = function () {
    var self = this;
    global.addEventListener('scroll', this.onScroll, { passive: true });
    global.addEventListener('resize', this.onResize);
    if ('IntersectionObserver' in global) {
      this.io = new IntersectionObserver(function (e) {
        self.visible = e[0].isIntersecting;
        if (self.visible) self.kick();
      }, { rootMargin: '100px' });
      this.io.observe(this.stage || this.root);
    }
    this.dots.forEach(function (d) {
      d.addEventListener('click', function () { self.jump(+d.getAttribute('data-story-dot')); });
    });
    this.onResize();
    this.onScroll();
    this.t = this.target;
    this.draw(performance.now() / 1000);
  };
  Story.prototype.destroy = function () {
    global.removeEventListener('scroll', this.onScroll);
    global.removeEventListener('resize', this.onResize);
    if (this.io) this.io.disconnect();
    cancelAnimationFrame(this.raf);
    this.raf = 0;
    this.dead = true;
  };
  Story.prototype.progress = function () {
    var r = this.track.getBoundingClientRect();
    var total = r.height - global.innerHeight;
    if (total <= 0) return 0;
    return clamp(-r.top / total);
  };
  Story.prototype.onScroll = function () {
    var p = this.progress();
    /* am Schluss etwas Halt, damit das fertige Bild stehen bleibt */
    this.target = clamp(p / 0.93) * this.N;
    this.kick();
  };
  Story.prototype.onResize = function () {
    this.iso.resize();
    this.mobile = this.iso.w < 820;
    this.kick(true);
  };
  Story.prototype.jump = function (i) {
    var r = this.track.getBoundingClientRect();
    var total = r.height - global.innerHeight;
    var p = ((i + 0.5) / this.N) * 0.93;
    global.scrollTo({ top: global.scrollY + r.top + total * p, behavior: this.reduced ? 'auto' : 'smooth' });
  };
  Story.prototype.kick = function (force) {
    if (this.dead) return;
    if (force) this.dirty = true;
    if (!this.raf) this.raf = requestAnimationFrame(this.frame);
  };
  Story.prototype.frame = function (ms) {
    this.raf = 0;
    var now = ms / 1000;
    var diff = this.target - this.t;
    if (this.reduced || Math.abs(diff) < 0.0008) this.t = this.target;
    else this.t += diff * Math.min(1, 0.1 + Math.abs(diff) * 0.02);
    var live = this.visible && !this.reduced && this.scene.live && this.scene.live(this.t);
    if (this.dirty || Math.abs(diff) >= 0.0008 || live) {
      this.dirty = false;
      this.draw(now);
    }
    if (Math.abs(this.target - this.t) >= 0.0008 || (live && this.visible)) this.raf = requestAnimationFrame(this.frame);
  };
  /* Bereich, in den die Szene eingepasst wird */
  Story.prototype.focus = function () {
    var w = this.iso.w, h = this.iso.h;
    if (this.mobile) return { x: w * 0.04, y: h * 0.12, w: w * 0.92, h: h * 0.5 };
    return { x: w * 0.36, y: h * 0.1, w: w * 0.6, h: h * 0.82 };
  };
  Story.prototype.fitScale = function (f) {
    var b = this.scene.bounds, iso = this.iso, minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
    for (var xi = 0; xi < 2; xi++) for (var yi = 0; yi < 2; yi++) for (var zi = 0; zi < 2; zi++) {
      var q = iso.p(b[0][xi], b[1][yi], b[2][zi]);
      minX = Math.min(minX, q[0]); maxX = Math.max(maxX, q[0]); minY = Math.min(minY, q[1]); maxY = Math.max(maxY, q[1]);
    }
    return Math.min(f.w / (maxX - minX), f.h / (maxY - minY));
  };
  Story.prototype.cam = function (t) {
    var keys = this.scene.cameras(this.mobile), i, a = keys[0], b = keys[keys.length - 1];
    if (t <= a.t) return a;
    if (t >= b.t) return b;
    for (i = 1; i < keys.length; i++) {
      if (t <= keys[i].t) { a = keys[i - 1]; b = keys[i]; break; }
    }
    var k = ease.inOut(clamp((t - a.t) / (b.t - a.t)));
    return { x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k), z: lerp(a.z, b.z, k), zoom: lerp(a.zoom, b.zoom, k) };
  };
  Story.prototype.draw = function (time) {
    var iso = this.iso, t = this.t, f = this.focus();
    var cam = this.cam(t);
    iso.camera(cam.x, cam.y, cam.z, this.fitScale(f) * cam.zoom, f.x + f.w / 2, f.y + f.h / 2);
    iso.clear();
    iso.labels = {};
    this.scene.draw(iso, t, time, this);
    this.updateLabels();
    this.updateCards(t);
    if (this.opts.onDraw) this.opts.onDraw(t, this);
  };
  /* Beschriftungen: normale Etiketten oder Spezialanzeigen (scene.special[id], z.B. Manometer, Schlüssel).
     Spezialanzeigen bekommen den Wert v als CSS-Variable --v und bei v = 1 die Klasse is-ok. */
  Story.prototype.updateLabels = function () {
    if (!this.labelLayer) return;
    var L = this.iso.labels, els = this.labelEls, texts = this.scene.labels || {}, special = this.scene.special || {};
    for (var id in L) {
      var el = els[id], lab = L[id];
      if (!el) {
        el = document.createElement('div');
        if (special[id]) {
          el.className = 'iso-label iso-label--special iso-label--' + id;
          el.innerHTML = special[id];
        } else {
          el.className = 'iso-label';
          el.innerHTML = '<span class="iso-label__dot"></span><span class="iso-label__text" data-label-text></span>';
        }
        this.labelLayer.appendChild(el);
        els[id] = el;
        el._text = el.querySelector('[data-label-text]');
      }
      var txt = typeof texts[id] === 'function' ? texts[id](lab.v) : (texts[id] || '');
      if (el._text && el._text.textContent !== txt) el._text.textContent = txt;
      if (lab.v !== undefined) {
        el.style.setProperty('--v', lab.v.toFixed(3));
        el.classList.toggle('is-ok', lab.v >= 0.999);
      }
      el.style.transform = 'translate(' + lab.x.toFixed(1) + 'px,' + lab.y.toFixed(1) + 'px)';
      el.style.opacity = lab.a.toFixed(3);
      el.hidden = false;
    }
    for (id in els) if (!L[id]) els[id].hidden = true;
  };
  Story.prototype.updateCards = function (t) {
    var i = Math.min(this.N - 1, Math.max(0, Math.floor(t + 0.02)));
    if (i !== this.active) {
      this.active = i;
      this.cards.forEach(function (c, n) { c.classList.toggle('is-active', n === i); c.setAttribute('aria-hidden', n === i ? 'false' : 'true'); });
      this.dots.forEach(function (d, n) { d.classList.toggle('is-active', n === i); d.classList.toggle('is-done', n < i); });
    }
    if (this.bar) this.bar.style.transform = 'scaleX(' + clamp(t / this.N).toFixed(4) + ')';
  };

  /* ======================================================================
     Standbild: Szene ohne Scroll (Startseite, Hero), mit leichter Bewegung
     ====================================================================== */
  function Still(canvas, scene, opts) {
    this.iso = new Iso(canvas);
    this.scene = scene;
    this.opts = opts || {};
    this.t = this.opts.t === undefined ? scene.steps : this.opts.t;
    this.cam = this.opts.cam;
    this.visible = true;
    this.reduced = global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var self = this;
    this.loop = function (ms) {
      self.raf = 0;
      if (self.dead) return;
      self.draw(ms / 1000);
      if (self.visible && !self.reduced && self.scene.live && self.scene.live(self.t)) self.raf = requestAnimationFrame(self.loop);
    };
    this.onResize = function () { self.iso.resize(); self.draw(performance.now() / 1000); };
    global.addEventListener('resize', this.onResize);
    if ('IntersectionObserver' in global) {
      this.io = new IntersectionObserver(function (e) {
        self.visible = e[0].isIntersecting;
        if (self.visible && !self.raf && !self.dead) self.raf = requestAnimationFrame(self.loop);
      });
      this.io.observe(canvas);
    }
    this.iso.resize();
    this.draw(performance.now() / 1000);
    if (!this.reduced) this.raf = requestAnimationFrame(this.loop);
  }
  Still.prototype.setT = function (t) {
    this.t = t;
    if (this.raf || this.dead) return;
    if (this.visible && !this.reduced && this.scene.live && this.scene.live(t)) this.raf = requestAnimationFrame(this.loop);
    else this.draw(performance.now() / 1000);
  };
  Still.prototype.destroy = function () {
    global.removeEventListener('resize', this.onResize);
    if (this.io) this.io.disconnect();
    cancelAnimationFrame(this.raf);
    this.raf = 0;
    this.dead = true;
  };
  Still.prototype.draw = function (time) {
    var iso = this.iso, pad = this.opts.pad || 0.06;
    var f = { x: iso.w * pad, y: iso.h * pad, w: iso.w * (1 - pad * 2), h: iso.h * (1 - pad * 2) };
    var cam = this.cam || this.scene.cameras(iso.w < 820)[0];
    var fit = Story.prototype.fitScale.call({ scene: this.scene, iso: iso }, f);
    iso.camera(cam.x, cam.y, cam.z, fit * (cam.zoom || 1), f.x + f.w / 2, f.y + f.h / 2);
    iso.clear();
    iso.labels = {};
    this.scene.draw(iso, this.t, time, this);
  };

  global.AderaIso = {
    Iso: Iso, Story: Story, Still: Still,
    clamp: clamp, lerp: lerp, win: win, ease: ease,
    mix: mix, shade: shade, rgba: rgba, mat: mat,
    rectPts: rectPts, circlePts: circlePts, roundRectPts: roundRectPts, rotPts: rotPts
  };
})(window);
