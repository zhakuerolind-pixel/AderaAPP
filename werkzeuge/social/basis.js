/* Grundlage für Beiträge der Adera Partner GmbH und der Adera Immobilien AG (Instagram, WhatsApp-Status).
   Eine Seite setzt vor diesem Skript
     window.BEITRAG = { firma: 'partner' | 'immobilien', format: 'story' | 'reel' | 'post', dauer: 12, stand: 9 }
   und ruft danach ADERA.start(render, bilder). render(s) zeichnet den Zustand nach s Sekunden (0 bis dauer).
   Ein Karussell (mehrere Bilder zum Wischen) setzt statt dauer folien: n und ruft ADERA.start(folie, bilder);
   folie(i) zeichnet Bild i (0 bis n-1).
   Formate: story und reel 1080 × 1920 (9:16), post 1080 × 1350 (4:5). 1 CSS-Pixel = 1 Bildpunkt.
   Sichere Zonen in ADERA.sicher: Instagram und WhatsApp legen oben Profil und Fortschritt, unten das Antwortfeld
   und den Text über den Beitrag, beim Reel stehen rechts die Knöpfe. Wichtiges nur innerhalb davon.
   Zum Anschauen im Browser: seite.html?s=4.5 zeigt den Stand nach 4.5 s, ?abspielen spielt ab, ?folie=2 zeigt Bild 2,
   ?zonen blendet die sicheren Zonen ein. */
(function () {
  var ASSETS = '../../../website-neu/assets/';
  var FIRMEN = {
    partner: { name: 'Adera Partner GmbH', logo: ASSETS + 'img/logo-adera-partner.svg', mail: 'info@aderapartner.ch' },
    immobilien: { name: 'Adera Immobilien AG', logo: ASSETS + 'img/logo-adera-immobilien.svg', mail: 'info@aderaimmobilien.ch' }
  };
  var TEL = '056 402 10 00';
  var ADRESSE = 'Industriestrasse 107, 8957 Spreitenbach';
  var FORMATE = { story: [1080, 1920], reel: [1080, 1920], post: [1080, 1350] };
  var SICHER = {
    story: { oben: 250, unten: 340, links: 72, rechts: 72 },
    reel: { oben: 250, unten: 420, links: 72, rechts: 150 },
    post: { oben: 72, unten: 72, links: 72, rechts: 72 }
  };
  /* Farben: Firmenfarbe und Planfarben wie auf der Website (gestaltung.css, --pz-*) */
  var C = {
    ink: '#2b2f33', text: '#4b555d', grau: '#7b858d', linie: '#c4ccd2', cyan: '#009ee3', cyanDunkel: '#00729b',
    rot: '#e2001a', blau: '#1d3fdc', gruen: '#00933a', gelb: '#f2b705', orange: '#f08a00', arch: '#8d969b',
    sand: '#f5f3ef', sandLinie: '#e6e2db', himmel: '#d4e8f4'
  };

  var B = window.BEITRAG || {};
  B.firma = B.firma || 'partner';
  B.format = B.format || 'story';
  var GR = FORMATE[B.format];
  var root = document.documentElement;
  root.style.setProperty('--b', GR[0] + 'px');
  root.style.setProperty('--h', GR[1] + 'px');
  root.classList.add('firma-' + B.firma, 'format-' + B.format);

  function klemm(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  function anteil(s, a, b) { return klemm((s - a) / (b - a)); }
  function weich(v) { v = klemm(v); return v * v * (3 - 2 * v); }
  function aus(v) { v = klemm(v); return 1 - Math.pow(1 - v, 3); }
  function inOut(v) { v = klemm(v); return v < .5 ? 4 * v * v * v : 1 - Math.pow(-2 * v + 2, 3) / 2; }
  function mix(a, b, t) { return a + (b - a) * t; }

  function setzeAt(e, at) {
    if (at) for (var k in at) if (at[k] != null) e.setAttribute(k, at[k]);
  }
  function kinder(e, kids) {
    if (kids == null) return;
    if (typeof kids === 'string' || typeof kids === 'number') { e.textContent = String(kids); return; }
    kids.forEach(function (c) { if (c) e.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
  }
  /* HTML-Element: el('div', { class: 'x' }, [kinder] oder 'Text') */
  function el(tag, at, kids) { var e = document.createElement(tag); setzeAt(e, at); kinder(e, kids); return e; }
  /* SVG-Element */
  function sv(tag, at, kids) { var e = document.createElementNS('http://www.w3.org/2000/svg', tag); setzeAt(e, at); kinder(e, kids); return e; }

  /* Einblenden von unten: p von 0 bis 1 */
  function hoch(e, p, dy) {
    p = klemm(p);
    e.style.opacity = p.toFixed(3);
    e.style.transform = 'translateY(' + ((1 - aus(p)) * (dy == null ? 46 : dy)).toFixed(1) + 'px)';
  }
  /* Text Wort für Wort einblenden: woerter(e, 'Text') bereitet vor, worteZeigen(e, p) zeigt bis p */
  function woerter(e, text) {
    e.textContent = '';
    text.split(/(\s+)/).forEach(function (w) {
      if (/^\s+$/.test(w)) e.appendChild(document.createTextNode(w));
      else if (w) e.appendChild(el('span', { class: 'wort' }, w));
    });
    return e;
  }
  function worteZeigen(e, p, dy) {
    var ws = e.querySelectorAll('.wort'), n = ws.length;
    for (var i = 0; i < n; i++) {
      var q = klemm((p * (n + 3) - i) / 3);
      ws[i].style.opacity = q.toFixed(3);
      ws[i].style.transform = 'translateY(' + ((1 - aus(q)) * (dy == null ? 0.42 : dy)).toFixed(3) + 'em)';
    }
  }

  /* Bilder vorladen, damit jedes Filmbild vollständig ist */
  function laden(urls) {
    return Promise.all((urls || []).map(function (u) {
      return new Promise(function (ok, nein) {
        var i = new Image();
        i.onload = function () { (i.decode ? i.decode() : Promise.resolve()).then(function () { ok(i); }, function () { ok(i); }); };
        i.onerror = function () { nein(new Error('Bild fehlt: ' + u)); };
        i.src = u;
      });
    }));
  }

  /* Abspann: weisse Fläche mit Logo, Telefon, E-Mail und Adresse der Firma */
  function abspann(opt) {
    opt = opt || {};
    var f = FIRMEN[opt.firma || B.firma];
    var teile = {
      logo: el('img', { class: 'abspann__logo', src: f.logo, alt: f.name }),
      linie: el('div', { class: 'abspann__linie' }),
      zeile: opt.zeile ? el('div', { class: 'abspann__zeile' }, opt.zeile) : null,
      tel: el('div', { class: 'abspann__tel' }, TEL),
      mail: el('div', { class: 'abspann__mail' }, f.mail),
      adresse: el('div', { class: 'abspann__adresse' }, ADRESSE)
    };
    var d = el('div', { class: 'abspann' }, [teile.logo, teile.linie, teile.zeile, teile.tel, teile.mail, teile.adresse]);
    (opt.in || document.body).appendChild(d);
    return {
      el: d,
      setzen: function (p) {
        d.style.visibility = p <= 0 ? 'hidden' : 'visible';
        d.style.opacity = aus(anteil(p, 0, .25)).toFixed(3);
        hoch(teile.logo, anteil(p, .08, .45), 60);
        teile.linie.style.transform = 'scaleX(' + aus(anteil(p, .25, .6)).toFixed(3) + ')';
        if (teile.zeile) hoch(teile.zeile, anteil(p, .3, .62), 30);
        hoch(teile.tel, anteil(p, .36, .7), 30);
        hoch(teile.mail, anteil(p, .44, .78), 30);
        hoch(teile.adresse, anteil(p, .5, .85), 30);
      }
    };
  }

  /* Planrahmen mit Zonen wie auf den Plänen (Adera Partner): Ränder 22 px, Zonen 1–6 und A–H */
  function planrahmen(opt) {
    opt = opt || {};
    var W = GR[0], H = GR[1], r = opt.rand == null ? 22 : opt.rand, farbe = opt.farbe || C.ink;
    var s = sv('svg', { class: 'planrahmen', width: W, height: H, viewBox: '0 0 ' + W + ' ' + H });
    s.appendChild(sv('rect', { x: r, y: r, width: W - 2 * r, height: H - 2 * r, fill: 'none', stroke: farbe, 'stroke-width': 1.8 }));
    var zl = { 'font-size': 12, fill: C.arch, 'text-anchor': 'middle', 'font-weight': 700, 'font-family': 'Arial, "Liberation Sans", sans-serif' };
    var nx = 6, ny = B.format === 'post' ? 6 : 8, sx = (W - 2 * r) / nx, syy = (H - 2 * r) / ny;
    for (var c = 0; c < nx; c++) {
      var xc = r + sx * c;
      if (c) {
        s.appendChild(sv('line', { x1: xc, y1: r - 11, x2: xc, y2: r, stroke: C.arch, 'stroke-width': 1.1 }));
        s.appendChild(sv('line', { x1: xc, y1: H - r, x2: xc, y2: H - r + 11, stroke: C.arch, 'stroke-width': 1.1 }));
      }
      s.appendChild(sv('text', Object.assign({ x: xc + sx / 2, y: r - 5 }, zl), String(c + 1)));
      s.appendChild(sv('text', Object.assign({ x: xc + sx / 2, y: H - 6 }, zl), String(c + 1)));
    }
    for (var z = 0; z < ny; z++) {
      var yc = r + syy * z;
      if (z) {
        s.appendChild(sv('line', { x1: r - 11, y1: yc, x2: r, y2: yc, stroke: C.arch, 'stroke-width': 1.1 }));
        s.appendChild(sv('line', { x1: W - r, y1: yc, x2: W - r + 11, y2: yc, stroke: C.arch, 'stroke-width': 1.1 }));
      }
      s.appendChild(sv('text', Object.assign({ x: r / 2, y: yc + syy / 2 + 4 }, zl), 'ABCDEFGH'[z]));
      s.appendChild(sv('text', Object.assign({ x: W - r / 2, y: yc + syy / 2 + 4 }, zl), 'ABCDEFGH'[z]));
    }
    (opt.in || document.body).appendChild(s);
    return s;
  }

  /* Hinweis klein unten links, z.B. «Visualisierung» oder «Zeichnung: Beispiel» */
  function hinweis(text, opt) {
    opt = opt || {};
    var d = el('div', { class: 'hinweis' + (opt.hell ? ' hinweis--hell' : '') }, text);
    var z = SICHER[B.format];
    d.style.left = (opt.links != null ? opt.links : z.links) + 'px';
    d.style.bottom = (opt.unten != null ? opt.unten : z.unten - 56) + 'px';
    (opt.in || document.body).appendChild(d);
    return d;
  }

  function zonenZeigen() {
    var z = SICHER[B.format];
    var d = el('div', { class: 'zonen' });
    d.style.cssText = 'position:absolute;z-index:99;pointer-events:none;outline:3px dashed #e2001a;left:' + z.links + 'px;top:' + z.oben +
      'px;right:' + z.rechts + 'px;bottom:' + z.unten + 'px';
    document.body.appendChild(d);
  }

  /* Start: Schrift und Bilder laden, dann window.bereit. Für die Aufnahme gibt es window.zeichne(s) und window.folie(i). */
  function start(zeichnen, bilder) {
    var karussell = !!B.folien;
    window.DAUER = karussell ? 0 : (B.dauer || 0);
    window.FOLIEN = B.folien || 0;
    window.STAND = B.stand != null ? B.stand : (karussell ? 0 : window.DAUER * .8);
    function warten() { return new Promise(function (r) { requestAnimationFrame(function () { requestAnimationFrame(r); }); }); }
    window.zeichne = function (s) { zeichnen(s); return warten(); };
    var q = new URLSearchParams(location.search);
    return Promise.all([document.fonts ? document.fonts.ready : null, laden(bilder)]).then(function () {
      if (q.has('zonen')) zonenZeigen();
      var s0 = q.has('s') ? +q.get('s') : q.has('folie') ? +q.get('folie') : window.STAND;
      zeichnen(s0);
      if (q.has('abspielen') && !karussell) {
        var t0 = performance.now();
        (function lauf() { zeichnen(((performance.now() - t0) / 1000) % window.DAUER); requestAnimationFrame(lauf); })();
      }
      window.bereit = true;
    }, function (e) { window.fehler = String(e && e.message || e); });
  }

  window.ADERA = {
    B: B, C: C, FIRMEN: FIRMEN, TEL: TEL, ADRESSE: ADRESSE, ASSETS: ASSETS,
    groesse: GR, sicher: SICHER[B.format], firma: FIRMEN[B.firma],
    klemm: klemm, anteil: anteil, weich: weich, aus: aus, inOut: inOut, mix: mix,
    el: el, sv: sv, hoch: hoch, woerter: woerter, worteZeigen: worteZeigen, laden: laden,
    abspann: abspann, planrahmen: planrahmen, hinweis: hinweis, start: start
  };
})();
