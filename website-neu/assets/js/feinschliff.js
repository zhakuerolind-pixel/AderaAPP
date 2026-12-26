/* ==========================================================================
   ADERA – Feinschliff (lädt nach site.js, Stil in assets/css/feinschliff.css)
   Wie sich die Seite anfühlt: Scrollen, Zeiger, Einblenden, Knöpfe.
   - Glattes Scrollen mit dem Mausrad (nur PC): die Seite gleitet zur Zielposition. Gescrollt wird weiter vom Browser
     (window.scrollTo), darum laufen klebende Teile, IntersectionObserver und alle Scroll-Abschnitte wie bisher.
   - Zeiger (nur Maus), seit Runde 34 nur dort, wo er etwas zeigt (ZONE: Pläne, Zeichnungen, 3D, Lupe, Schieber):
     Haustechnik ein CAD-Fadenkreuz mit Pickbox und Planfeld (A–H, 1–4 wie der Planrahmen im Startbereich), Immobilien
     ein feiner Ring, über dem Schieber «Ziehen». Sonst der normale Zeiger. Fotoreihen, die quer scrollen, lassen sich
     überall mit der Maus ziehen.
   - Einblenden: baut auf initRein() in site.js auf (Klassen rein und rein--da, gleiche Zeiten). Nur die Titel steigen
     zeilenweise aus einer Maske, der Rest steht sofort.
   - Fortschrittslinie im Kopf. (Magnetische Knöpfe und das Laufband vor dem Kontakt sind seit Runde 34 weg.)
   - Handy: kein eigener Zeiger, kein glattes Scrollen, kürzeres Einblenden; Knöpfe geben beim Antippen kurz nach.
   - Runde 36: Töne (jeder Abschnitt hat einen Farbton, weiche Übergänge an den Grenzen, der Kopf nimmt den hellen Ton
     des Abschnitts darunter an), ein Intro pro Firma (einmal pro Sitzung), Bilder erscheinen mit einer Bewegung der
     Firma (Haustechnik: eine Linie zieht, das Bild füllt sich wie ein Plan; Immobilien: ein Fenster geht auf, das Bild
     atmet), die Telefonnummer am Ende des Fusses füllt die Breite.
   Keine Bibliotheken. Versteckt wird nur über Klassen von hier und von site.js: ohne JavaScript, bei «Bewegung reduzieren»
   und in der Vorschau im Admin bleibt alles wie vorher. Abschnitte mit data-eigene-bewegung bewegen sich selbst und
   bleiben unberührt (dort nur der Zeiger in der Grundform). In der Vorschau laufen nur die Töne und der Fuss.
   ========================================================================== */
(function (W, D) {
  'use strict';

  var ROOT = D.documentElement, BODY = D.body;
  if (!BODY || !W.AderaSite) return;                          /* site.js lief nicht: nichts ändern */
  var PAGE = BODY.getAttribute('data-page') || 'start';
  if (PAGE !== 'haustechnik' && PAGE !== 'immobilien' && PAGE !== 'start') return;
  var VORSCHAU = /[?&]vorschau=1/.test(location.search);       /* Vorschau im Admin */
  var UNTERSEITE = /[?&]seite=/.test(location.search);
  var MAIN = D.getElementById('inhalt');
  var fussAn = false;                                          /* Fuss: Grösse der Telefonnummer (unten, fussZahl) */

  /* ======================================================================
     0. Töne (Runde 36; Farben in gestaltung.css «Töne», gemalt in feinschliff.css «Töne»)
     Jeder Abschnitt in #inhalt hat einen Ton (data-ton). Fehlt er überall, gilt die Liste TON unten (nach der id des
     Abschnitts); sobald ein Abschnitt data-ton im Markup hat, gilt die Liste nicht mehr und Abschnitte ohne Ton
     bekommen den Standardton der Firma. Unterseiten behalten ihre Flächen (nur der Seitengrund ist im Standardton).
     Gemalt wird auf einer Seitenfläche ganz unten (Hintergrund von <body>, Klasse fs-flaeche an <html>): jeder
     Abschnitt an seiner Stelle in seinem Ton, die Abschnitte selbst sind durchsichtig (feinschliff.css «Töne»), eigene
     Hintergrundbilder der Abschnitte bleiben. Die Fläche wird neu gerechnet, sobald sich eine Höhe ändert (ResizeObserver,
     noch vor dem Zeichnen). Mit der Bühne über die ganze Seite (.seite-ganz, Immobilien) decken die Abschnitte die Bühne
     und malen Ton und Übergänge selbst (--n-o, --n-u).
     An jeder Grenze zweier Töne entsteht ein weicher Übergang (oklab, sanfte Kurve): zwischen zwei hellen (oder zwei
     dunklen) Tönen lang und je zur Hälfte in beiden Abschnitten, zwischen hell und dunkel ganz im freien Rand (padding)
     des Abschnitts mit mehr Platz, damit Text nie auf dem Übergang steht (ohne Rand: scharfe Kante). Vor einem Fenster
     (Abschnitt mit margin-top) kein Übergang. Dazu: data-ton-dunkel an dunklen Abschnitten, data-ton-wechsel, wo der
     Ton wechselt (bringt den Abstand zurück, den site.css zwischen zwei weissen Abschnitten weglässt), helle Flächen in
     dunklen Abschnitten bekommen die Klasse ton-hell (dunkle Schrift). Läuft auch in der Vorschau und rechnet nach
     jedem Neuaufbau neu.
     Keine Arbeit pro Bild beim Scrollen ausser dem Ton des Kopfs (eine Suche in einer kurzen Liste).
     ====================================================================== */
  var TON = {
    haustechnik: { standard: 'papier', liste: { start: 'papier', zahlen: 'beton', haus3d: 'papier', angebot: 'wasser', band: 'waerme',
      rohbau: 'beton', projekte: 'papier', wand: 'wasser', technikraum: 'blaupause', heizungsersatz: 'waerme', werte: 'papier',
      unternehmen: 'beton', jobs: 'papier', fragen: 'wasser', kontakt: 'papier' } },
    immobilien: { standard: 'putz', liste: { start: 'putz', projekte: 'putz', kameraflug: 'abend', zahlen: 'stein', 'vom-plan-zum-haus': 'putz',
      bauablauf: 'eiche', ablauf: 'putz', angebot: 'stein', rundgang: 'anthrazit', werte: 'eiche', band: 'putz', kontakt: 'stein' } }
  };
  var DUNKEL = { blaupause: 1, abend: 1, anthrazit: 1 };
  (function () {
    var T = TON[PAGE];
    if (!T) return;
    var app = D.getElementById('app'), hdr = null, meta = D.querySelector('meta[name="theme-color"]');
    var liste = [], warte = 0, hdrTon = '', hdrRaf = 0;

    /* Farben: #rrggbb oder rgb() aus den Variablen lesen, in oklab mischen */
    function farbe(s) {
      s = String(s || '').trim();
      var m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(s);
      if (m) {
        var h = m[1].length === 3 ? m[1].replace(/./g, '$&$&') : m[1], n = parseInt(h, 16);
        return [n >> 16 & 255, n >> 8 & 255, n & 255];
      }
      m = /^rgba?\(([^)]+)\)$/.exec(s);
      if (m) { var p = m[1].split(/[\s,\/]+/).map(parseFloat); if (p.length >= 3) return [p[0], p[1], p[2]]; }
      return null;
    }
    function lin(c) { c /= 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }
    function delin(c) { c = c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055; return Math.round(Math.min(1, Math.max(0, c)) * 255); }
    function lab(c) {
      var r = lin(c[0]), g = lin(c[1]), b = lin(c[2]);
      var l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
      var m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
      var s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
      return [0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s, 1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s,
        0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s];
    }
    function rgb(L) {
      var l = L[0] + 0.3963377774 * L[1] + 0.2158037573 * L[2], m = L[0] - 0.1055613458 * L[1] - 0.0638541728 * L[2], s = L[0] - 0.0894841775 * L[1] - 1.2914855480 * L[2];
      l = l * l * l; m = m * m * m; s = s * s * s;
      return [delin(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s), delin(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
        delin(-0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s)];
    }
    function mische(a, b, t) { var A = lab(a), B = lab(b); return rgb([A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t]); }
    function kurve(t) { return t * t * (3 - 2 * t); }
    /* Übergang von oben nach unten: Teil t0..t1 des ganzen Wegs von a nach b, 9 Stufen (Farbe, Anteil 0..1) */
    function stufen(a, b, t0, t1) {
      var st = [];
      for (var i = 0; i <= 8; i++) st.push({ c: mische(a, b, kurve(t0 + (t1 - t0) * i / 8)), u: i / 8 });
      return st;
    }
    function hell(c) { return 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2]); }

    /* Helle Flächen in dunklen Abschnitten: dunkle Schrift (Klasse ton-hell) */
    var UEBER = { SVG: 1, CANVAS: 1, VIDEO: 1, IMG: 1, PICTURE: 1, SOURCE: 1, SCRIPT: 1, STYLE: 1, TEMPLATE: 1, IFRAME: 1 };
    function flaechen(sec) {
      var alle = sec.getElementsByTagName('*'), n = Math.min(alle.length, 4000);
      for (var i = 0; i < n; i++) {
        var el = alle[i];
        if (UEBER[el.tagName] || el.closest('svg')) continue;
        var c = W.getComputedStyle(el).backgroundColor, m = /rgba?\(([^)]+)\)/.exec(c);
        if (!m) continue;
        var p = m[1].split(/[\s,\/]+/).map(parseFloat), a = p.length > 3 ? p[3] : 1;
        if (a >= 0.6 && hell(p) >= 0.55) el.classList.add('ton-hell');
      }
    }

    function zuteilen() {
      var secs = MAIN ? [].filter.call(MAIN.children, function (el) { return el.nodeType === 1 && !/^(SCRIPT|TEMPLATE)$/.test(el.tagName); }) : [];
      var eigene = secs.some(function (el) { return el.hasAttribute('data-ton') && !el.hasAttribute('data-ton-auto'); });
      if (UNTERSEITE && !eigene) { liste = []; return; }     /* Unterseiten: Flächen wie gebaut */
      liste = secs.map(function (el) {
        var t = el.getAttribute('data-ton');
        if (!t || el.hasAttribute('data-ton-auto')) {
          t = (!eigene && T.liste[el.id]) || T.standard;
          el.setAttribute('data-ton', t);
          el.setAttribute('data-ton-auto', '');
        }
        if (DUNKEL[t]) el.setAttribute('data-ton-dunkel', ''); else el.removeAttribute('data-ton-dunkel');
        return { el: el, ton: t, dunkel: !!DUNKEL[t] };
      });
      var fuss = D.getElementById('fuss');
      if (fuss && fuss.hasAttribute('data-ton')) {
        var ft = fuss.getAttribute('data-ton');
        if (DUNKEL[ft]) fuss.setAttribute('data-ton-dunkel', '');
        liste.push({ el: fuss, ton: ft, dunkel: !!DUNKEL[ft] });
      }
      liste.forEach(function (x) { if (x.dunkel) flaechen(x.el); });
    }

    /* Lage im Dokument ohne transform (offsetTop über die offsetParent-Kette) */
    function oben(el) { var y = 0; while (el) { y += el.offsetTop || 0; el = el.offsetParent; } return y; }
    function naehte() {
      var vh = W.innerHeight || 800;
      liste = liste.filter(function (x) { return x.el.isConnected; });
      liste.forEach(function (x) {
        var cs = W.getComputedStyle(x.el);
        x.c = farbe(cs.getPropertyValue('--ton-bg'));
        x.top = oben(x.el);
        x.h = x.el.offsetHeight;
        x.po = parseFloat(cs.paddingTop) || 0;
        x.pu = parseFloat(cs.paddingBottom) || 0;
        x.fenster = (parseFloat(cs.marginTop) || 0) > 1;
        x.o = x.u = null;
      });
      for (var i = 1; i < liste.length; i++) {
        var a = liste[i - 1], b = liste[i];
        var wechsel = a.ton !== b.ton && !b.fenster;
        if (wechsel !== b.el.hasAttribute('data-ton-wechsel')) b.el.toggleAttribute('data-ton-wechsel', wechsel);
        if (!wechsel || !a.c || !b.c || a.h < 2 || b.h < 2) continue;
        if (a.dunkel === b.dunkel) {
          var L = Math.round(Math.min(vh * 0.32, a.h * 0.3, b.h * 0.3, 360));
          if (L < 8) continue;
          a.u = { st: stufen(a.c, b.c, 0, 0.5), h: L };
          b.o = { st: stufen(a.c, b.c, 0.5, 1), h: L };
        } else {
          /* hell und dunkel: ganz im freien Rand (padding) des Abschnitts mit mehr Platz, sonst eine scharfe Kante */
          var unten = b.dunkel ? a.pu > b.po : a.pu >= b.po, frei = unten ? a.pu : b.po;   /* gleich viel Platz: im dunklen */
          if (frei < 48) continue;
          var hh = Math.round(Math.max(40, Math.min(frei * 0.9, vh * 0.35, (unten ? a.h : b.h) * 0.4)));
          if (unten) a.u = { st: stufen(a.c, b.c, 0, 1), h: hh }; else b.o = { st: stufen(a.c, b.c, 0, 1), h: hh };
        }
      }
      if (liste.length && liste[0].el.hasAttribute('data-ton-wechsel')) liste[0].el.removeAttribute('data-ton-wechsel');
      flaeche();
      /* Bühne über die ganze Seite (.seite-ganz): die Fläche liegt unter der Bühne, darum malen die Abschnitte ihre
         Übergänge selbst (ganze Verläufe ohne Grösse und Wiederholung, feinschliff.css «Töne») */
      ganz = ROOT.classList.contains('seite-ganz');
      liste.forEach(function (x) {
        setze(x.el, '--n-o', ganz && x.o ? bildOben(x.o) : null);
        setze(x.el, '--n-u', ganz && x.u ? bildUnten(x.u) : null);
      });
      kopfMessen();
    }
    var ganz = false;
    function rgbS(c) { return 'rgb(' + c[0] + ',' + c[1] + ',' + c[2] + ')'; }
    function r1(v) { return Math.round(v * 10) / 10; }
    function bildOben(o) {
      return 'linear-gradient(180deg,' + o.st.map(function (z) { return rgbS(z.c) + ' ' + r1(z.u * o.h) + 'px'; }).join(',') + ',transparent ' + o.h + 'px)';
    }
    function bildUnten(u) {
      return 'linear-gradient(0deg,' + u.st.slice().reverse().map(function (z) { return rgbS(z.c) + ' ' + r1((1 - z.u) * u.h) + 'px'; }).join(',') + ',transparent ' + u.h + 'px)';
    }
    function setze(el, k, v) {
      var alt = el.style.getPropertyValue(k);
      if (v == null) { if (alt) el.style.removeProperty(k); } else if (alt !== v) el.style.setProperty(k, v);
    }

    /* Seitenfläche: ein Verlauf über das ganze Dokument mit harten Stufen an den Grenzen und den Übergängen dazwischen.
       Lücken (Fenster, Kopf) bleiben frei, dort gilt die Grundfarbe von <body>. Nur wenn sich etwas ändert. */
    var flaecheAlt = '';
    function flaeche() {
      var st = [], ende = 0;
      function stopp(c, y) { st.push((c ? rgbS(c) : 'transparent') + ' ' + r1(y) + 'px'); }
      liste.forEach(function (x) {
        if (!x.c || x.h < 1) return;
        var o = Math.max(x.top, ende), u = x.top + x.h;
        if (u <= o) return;
        if (o > ende + 0.5) { stopp(null, ende); stopp(null, o); }
        if (x.o) x.o.st.forEach(function (s) { stopp(s.c, o + s.u * x.o.h); }); else stopp(x.c, o);
        stopp(x.c, o + (x.o ? x.o.h : 0));
        stopp(x.c, u - (x.u ? x.u.h : 0));
        if (x.u) x.u.st.forEach(function (s) { stopp(s.c, u - x.u.h + s.u * x.u.h); }); else stopp(x.c, u);
        ende = u;
      });
      var bild = st.length > 1 ? 'linear-gradient(180deg,' + st.join(',') + ')' : '', groesse = '100% ' + Math.ceil(ende) + 'px';
      if (bild + groesse === flaecheAlt) return;
      flaecheAlt = bild + groesse;
      var s = BODY.style;
      if (!bild) {
        s.removeProperty('background-image'); s.removeProperty('background-size'); s.removeProperty('background-repeat');
        ROOT.classList.remove('fs-flaeche');
        return;
      }
      s.backgroundImage = bild;
      s.backgroundSize = groesse;
      s.backgroundRepeat = 'no-repeat';
      ROOT.classList.add('fs-flaeche');
    }

    /* Der Kopf nimmt den hellen Ton des Abschnitts unter ihm an (dunkle Abschnitte: Standardton der Firma) */
    var marken = [], standard = null;
    function kopfMessen() {
      hdr = D.querySelector('.hdr');
      var y = W.scrollY;
      standard = farbe(W.getComputedStyle(BODY).getPropertyValue('--firma-ton'));
      marken = liste.map(function (x) { return { top: x.top != null ? x.top : x.el.getBoundingClientRect().top + y, c: x.dunkel ? standard : x.c }; });
      kopf(true);
    }
    function kopf(neu) {
      hdrRaf = 0;
      if (!hdr || !marken.length) return;
      var y = W.scrollY + (hdr.offsetHeight || 78), c = marken[0].c;
      for (var i = 0; i < marken.length && marken[i].top <= y; i++) c = marken[i].c;
      if (!c) return;
      var s = c.join(',');
      if (s === hdrTon && !neu) return;
      hdrTon = s;
      hdr.style.setProperty('--hdr-bg', 'rgba(' + s + ',.9)');
      if (meta) meta.setAttribute('content', '#' + c.map(function (v) { return (v < 16 ? '0' : '') + v.toString(16); }).join(''));
    }
    W.addEventListener('scroll', function () { if (!hdrRaf && marken.length) hdrRaf = requestAnimationFrame(function () { kopf(false); }); }, { passive: true });

    /* zwei Zeitgeber: alles neu (Töne zuteilen und Übergänge) und nur die Übergänge (Höhen haben sich geändert).
       Steht «alles neu» an, wartet «nur Übergänge» darauf (sonst ginge der Neuaufbau verloren). */
    var warteN = 0;
    function alles() { warte = 0; clearTimeout(warteN); warteN = 0; zuteilen(); naehte(); beobachten(); }
    function spaeter(ms) { clearTimeout(warte); warte = setTimeout(alles, ms || 120); }
    function spaeterN(ms) { if (warte) return; clearTimeout(warteN); warteN = setTimeout(function () { warteN = 0; naehte(); }, ms || 160); }
    alles();
    W.addEventListener('load', function () { spaeter(60); });
    var breite = W.innerWidth;
    W.addEventListener('resize', function () { if (W.innerWidth !== breite || !marken.length) { breite = W.innerWidth; spaeter(160); } else spaeterN(160); });
    /* Jede Höhe eines Abschnitts (und des ganzen Dokuments): die Fläche sofort neu, noch vor dem Zeichnen */
    var ro = null;
    function beobachten() {
      if (!ro) return;
      ro.disconnect();
      liste.forEach(function (x) { ro.observe(x.el); });
      ro.observe(BODY);
    }
    if ('ResizeObserver' in W) {
      ro = new ResizeObserver(function () { if (liste.length) naehte(); });
      beobachten();
    }
    /* site.js schaltet die Bühne über die ganze Seite ein und aus (Klasse seite-ganz an <html>) */
    if ('MutationObserver' in W) new MutationObserver(function () {
      if (ROOT.classList.contains('seite-ganz') !== ganz && liste.length) naehte();
    }).observe(ROOT, { attributes: true, attributeFilter: ['class'] });
    /* Vorschau im Admin: site.js baut die Seite bei jeder Änderung neu (neues #inhalt) */
    if (app && 'MutationObserver' in W) new MutationObserver(function () {
      MAIN = D.getElementById('inhalt');
      alles();
      spaeter(250);
      fussZahl();
    }).observe(app, { childList: true });
  })();

  if (VORSCHAU) { fussZahl(); return; }                       /* Vorschau im Admin: sonst so wie bisher */

  function mq(q) { return W.matchMedia ? W.matchMedia(q) : null; }
  var RUHIG = mq('(prefers-reduced-motion: reduce)');
  var MAUS = mq('(hover: hover) and (pointer: fine)');
  function ruhig() { return !!(RUHIG && RUHIG.matches); }
  function maus() { return !!(MAUS && MAUS.matches); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function jetzt() { return W.performance && performance.now ? performance.now() : Date.now(); }
  var halte = [];                                              /* was bei «Bewegung reduzieren» sofort aufhört */
  function beiRuhe(fn) {
    halte.push(fn);
  }
  if (RUHIG) {
    var ruheAn = function () { if (RUHIG.matches) { halte.forEach(function (f) { try { f(); } catch (e) { /* weiter */ } }); halte = []; } };
    if (RUHIG.addEventListener) RUHIG.addEventListener('change', ruheAn); else if (RUHIG.addListener) RUHIG.addListener(ruheAn);
  }

  ROOT.classList.add('fs');

  /* Teile, die sich selbst bewegen (klebend, scroll-gesteuert): dort nichts dazutun */
  var EIGEN = '[data-eigene-bewegung], .hero, .sch, .eb, .rb, .story, .bau, .zl, .gr-sec, .gr, .hw, .flug, .h3d, .lb, .pzv, .mnav, .hdr';

  /* ======================================================================
     1. Glattes Scrollen (Mausrad, Links auf Abschnitte)
     ====================================================================== */
  var glatt = { an: false, gleite: null, halt: function () {} };
  (function () {
    if (!maus() || ruhig()) return;
    var ist = 0, ziel = 0, gesetzt = null, raf = 0, tAlt = 0, fahrt = null;
    var TAU = 118;                         /* ms: nach rund 0.35 s steht die Seite (95 %) */
    ROOT.classList.add('fs-glatt');        /* scroll-behavior auto (auch direkt), sonst würde jedes scrollTo selbst animiert */
    ROOT.style.scrollBehavior = 'auto';
    glatt.an = true;
    function maxY() { var s = D.scrollingElement || ROOT; return Math.max(0, s.scrollHeight - W.innerHeight); }
    function setzen(y) { gesetzt = y; W.scrollTo(W.scrollX, y); }
    function halt() {
      if (raf) cancelAnimationFrame(raf);
      raf = 0; fahrt = null; gesetzt = null; tAlt = 0;
      ist = ziel = W.scrollY;
    }
    glatt.halt = halt;
    function kurve(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
    function schritt(t) {
      raf = 0;
      /* Hat jemand anderes gescrollt (Tastatur, Bildlaufleiste, Suchen, Fokus), gilt seine Position */
      if (gesetzt !== null && Math.abs(W.scrollY - gesetzt) > 2.5) { halt(); return; }
      var dt = tAlt ? Math.min(t - tAlt, 64) : 16.7, m = maxY();
      tAlt = t;
      if (fahrt) {
        var k = clamp((t - fahrt.t0) / fahrt.dauer, 0, 1);
        ziel = clamp(fahrt.nach(), 0, m);   /* Ziel jedes Mal neu messen: Bilder und Abschnitte können noch wachsen */
        ist = fahrt.von + (ziel - fahrt.von) * kurve(k);
        if (k >= 1) { ist = ziel; fahrt = null; }
      } else {
        ziel = clamp(ziel, 0, m);
        ist += (ziel - ist) * (1 - Math.exp(-dt / TAU));
        if (Math.abs(ziel - ist) < 0.4) ist = ziel;
      }
      setzen(ist);
      if (fahrt || ist !== ziel) raf = requestAnimationFrame(schritt);
      else { gesetzt = null; tAlt = 0; }
    }
    function los() { if (!raf) { tAlt = 0; raf = requestAnimationFrame(schritt); } }
    /* Seite gesperrt: Menü offen, Grossansicht, Planansicht */
    function gesperrt() {
      return BODY.classList.contains('nav-open') || BODY.style.overflow === 'hidden' || ROOT.style.overflow === 'hidden' ||
        !!D.querySelector('.lb.is-open, .pzv');
    }
    /* Ein inneres Element kann in diese Richtung selbst scrollen (oder reicht nichts weiter): dem Browser lassen */
    function innen(el, dy) {
      for (; el && el.nodeType === 1 && el !== BODY && el !== ROOT; el = el.parentElement) {
        if (el.scrollHeight <= el.clientHeight + 1) continue;
        var cs = W.getComputedStyle(el), oy = cs.overflowY;
        if (oy !== 'auto' && oy !== 'scroll' && oy !== 'overlay') continue;
        if (cs.overscrollBehaviorY && cs.overscrollBehaviorY !== 'auto') return true;
        if (dy > 0 ? el.scrollTop + el.clientHeight < el.scrollHeight - 1 : el.scrollTop > 0) return true;
      }
      return false;
    }
    function rad(e) {
      if (!glatt.an || e.defaultPrevented || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;   /* Zoom, quer */
      var dy = e.deltaY;
      if (!dy || Math.abs(e.deltaX) > Math.abs(dy)) return;                                           /* quer: Fotoreihen */
      if (e.deltaMode === 1) dy *= 100 / 3; else if (e.deltaMode === 2) dy *= W.innerHeight;
      if (gesperrt()) return;
      var t = e.target && e.target.nodeType === 1 ? e.target : null;
      if (t && t.closest('.lb, .pzv, .mnav, [data-scroll-nativ]')) return;
      var fokus = D.activeElement;
      if (t && fokus && fokus !== BODY && fokus.matches && fokus.matches('input, select, textarea, [contenteditable]') && fokus.contains(t)) return;
      if (innen(t, dy)) return;
      if (!raf) { ist = ziel = W.scrollY; }
      else if (fahrt) { fahrt = null; ziel = ist; }   /* Rad während einer Fahrt: von hier aus weiter */
      var neu = clamp(ziel + dy, 0, maxY());
      if (neu === ziel && !raf) return;            /* ganz oben oder unten: dem Browser lassen (z.B. im Iframe weiterreichen) */
      e.preventDefault();
      ziel = neu;
      los();
    }
    W.addEventListener('wheel', rad, { passive: false });
    /* Eine Taste oder ein Klick auf die Bildlaufleiste während der Fahrt: sofort anhalten. Der Browser rechnet Tasten
       (Pos1, Bild ab) von der Stelle aus, an der die Seite gerade steht; würde die Fahrt noch zwei Bilder weiterlaufen,
       käme er an der falschen Stelle an. */
    W.addEventListener('keydown', function (e) { if (raf && !/^(Shift|Control|Alt|Meta|CapsLock|Fn)$/.test(e.key)) halt(); }, true);
    W.addEventListener('pointerdown', function (e) { if (raf && (e.pointerType !== 'mouse' || e.clientX >= ROOT.clientWidth)) halt(); }, true);
    /* ruhig: mitlaufen, damit das nächste Rad an der richtigen Stelle beginnt */
    W.addEventListener('scroll', function () { if (!raf) ist = ziel = W.scrollY; }, { passive: true });
    W.addEventListener('resize', function () { if (!raf) ist = ziel = W.scrollY; });

    /* Links auf Abschnitte (Menü, «Offerte anfragen»): gleiten mit derselben Bewegung */
    function obenVon(el) {
      var mt = parseFloat(W.getComputedStyle(el).scrollMarginTop) || 0;
      return el.getBoundingClientRect().top + W.scrollY - mt;
    }
    glatt.gleite = function (nach) {
      var von = W.scrollY, d = Math.abs(nach() - von);
      if (d < 2) return;
      if (raf) cancelAnimationFrame(raf);
      raf = 0; gesetzt = null;
      fahrt = { von: von, nach: nach, t0: jetzt(), dauer: clamp(420 + Math.sqrt(d) * 9.5, 600, 1500) };
      ist = von;
      los();
    };
    D.addEventListener('click', function (e) {
      if (!glatt.an || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      if (!e.detail) return;                         /* mit der Tastatur: der Browser springt, der Fokus geht mit */
      var a = e.target && e.target.closest && e.target.closest('a[href^="#"]');
      if (!a || (a.target && a.target !== '_self')) return;
      var id = a.getAttribute('href').slice(1), el = null;
      try { id = decodeURIComponent(id); } catch (err) { /* so lassen */ }
      if (id) { el = D.getElementById(id); if (!el) return; }
      if (gesperrt()) return;
      e.preventDefault();
      glatt.gleite(function () { return el ? obenVon(el) : 0; });
      try { history.pushState(null, '', id ? '#' + id : location.pathname + location.search); } catch (err) { /* file:// */ }
    });
    beiRuhe(function () { halt(); glatt.an = false; ROOT.classList.remove('fs-glatt'); ROOT.style.scrollBehavior = ''; });
  })();

  /* ======================================================================
     2. Zeiger (nur Maus)
     ====================================================================== */
  var zeiger = null;
  (function () {
    if (!maus() || ruhig()) return;
    var CAD = PAGE === 'haustechnik';
    var el = D.createElement('div');
    el.className = 'fz ' + (CAD ? 'fz--cad' : 'fz--ring');
    el.setAttribute('aria-hidden', 'true');
    el.innerHTML = CAD
      ? '<span class="fz__mitte"><i class="fz__arm fz__arm--w"></i><i class="fz__arm fz__arm--o"></i><i class="fz__arm fz__arm--n"></i>' +
        '<i class="fz__arm fz__arm--s"></i><i class="fz__box"></i><b class="fz__feld"></b><span class="fz__text"></span></span>'
      : '<span class="fz__nach"><i class="fz__ring"></i><span class="fz__text"></span></span><span class="fz__mitte"><i class="fz__punkt"></i></span>';
    BODY.appendChild(el);
    var mitte = el.querySelector('.fz__mitte'), nach = el.querySelector('.fz__nach'), text = el.querySelector('.fz__text'), feld = el.querySelector('.fz__feld');
    var x = -200, y = -200, rx = -200, ry = -200, art = '', sicht = false, raf = 0, feldAlt = '';
    var TEXT = { foto: 'Ansehen', ziehen: 'Ziehen' };
    zeiger = el;
    /* Runde 34: nur hier der eigene Zeiger, sonst der des Browsers. Im Vorher – nachher gilt der Doppelpfeil des
       Browsers (cursor: ew-resize in vergleich.css), er zeigt am deutlichsten, dass man ziehen kann. */
    var ZONE = '.sch, .pzb, .pzv, .gr, .ph__buehne, #haus3d, .band__plan, .ik__plan, [data-hw], [data-zl]';
    /* Über dem ersten Foto des Bodenaufbaus (.sch__vor, pointer-events: none) gilt der Zeiger des Browsers:
       Dort ist noch kein Plan, also auch kein Planfeld. Erst wenn das Foto aufgeht, kommt das Fadenkreuz. */
    function ueberFoto(z, px, py) {
      var vr = z.querySelector('.sch__vor-rahmen'), vo = vr && vr.parentNode;
      if (!vr || !vo || vo.style.visibility === 'hidden' || +getComputedStyle(vr).opacity < 0.5) return false;
      var b = vr.getBoundingClientRect();
      return b.width > 0 && px >= b.left && px <= b.right && py >= b.top && py <= b.bottom;
    }
    function inZone(t, px, py) {
      var z = t && t.nodeType === 1 && t.closest(ZONE);
      if (!z) return false;
      return !(px != null && z.classList.contains('sch') && ueberFoto(z, px, py));
    }

    /* Planfeld wie im Rahmen des Startbereichs: 8 Spalten A–H über die Breite, 4 Zeilen unter dem Kopf */
    var rahmen = null;
    function rahmenMessen() {
      var r = D.querySelector('.sch__raster'), b = r && r.getBoundingClientRect();
      if (b && b.width > 100 && b.bottom > 0 && b.top < W.innerHeight) { rahmen = { l: b.left, t: b.top + 18, w: b.width, h: b.height - 18 }; return; }
      var g = clamp(W.innerWidth * 0.04, 20, 48) / 2, kopf = W.innerWidth <= 820 ? 66 : 78;
      rahmen = { l: g, t: kopf + 28, w: W.innerWidth - 2 * g, h: W.innerHeight - kopf - 40 };
    }
    function feldSetzen() {
      if (!feld) return;
      if (!rahmen) rahmenMessen();
      var s = 'ABCDEFGH'.charAt(clamp(Math.floor((x - rahmen.l) / (rahmen.w / 8)), 0, 7)) + clamp(Math.floor((y - rahmen.t) / (rahmen.h / 4)) + 1, 1, 4);
      if (s !== feldAlt) { feldAlt = s; feld.textContent = s; }
    }
    function zeichnen() {
      raf = 0;
      mitte.style.transform = 'translate3d(' + x + 'px,' + y + 'px,0)';
      if (nach) {
        /* der Ring folgt weich, der Punkt genau */
        rx += (x - rx) * 0.2; ry += (y - ry) * 0.2;
        if (Math.abs(x - rx) < 0.1 && Math.abs(y - ry) < 0.1) { rx = x; ry = y; }
        nach.style.transform = 'translate3d(' + rx.toFixed(2) + 'px,' + ry.toFixed(2) + 'px,0)';
        if (rx !== x || ry !== y) raf = requestAnimationFrame(zeichnen);
      }
      if (CAD) feldSetzen();
    }
    function los() { if (!raf) raf = requestAnimationFrame(zeichnen); }

    /* Was liegt unter dem Zeiger? */
    var FELD = 'input:not([type="checkbox"]):not([type="radio"]):not([type="submit"]):not([type="button"]):not([type="reset"]):not([type="range"]):not([type="file"]):not([type="color"]):not([type="image"]), textarea, select, [contenteditable]:not([contenteditable="false"])';
    var LINK = 'a[href], button:not(:disabled), [role="button"], [role="tab"], label, summary, input, .gr__raum, [data-hs], [tabindex="0"]';
    var FOTO = '[data-lb], [data-bs], .pzb__blatt';                     /* öffnet eine Grossansicht */
    /* Fotoreihen, die quer scrollen (schmales Fenster, nicht klebend): mit der Maus ziehen */
    function reiheVon(t) {
      var z = t && t.closest ? t.closest('.hs__row, .rb__bahn, .bauschritte__liste') : null;
      return z && z.scrollWidth > z.clientWidth + 4 && W.getComputedStyle(z).overflowX !== 'visible' && !z.closest('.is-pinned') ? z : null;
    }
    function ziehbar(t) { return !!(t.closest('.pzv.is-zoom .pzv__blatt, [data-vg]:not(.is-film)') || reiheVon(t)); }   /* [data-vg]: Vorher – nachher */
    var zug = null;
    D.addEventListener('pointerdown', function (e) {
      if (e.pointerType !== 'mouse' || e.button !== 0) return;
      var r = reiheVon(e.target);
      if (r) zug = { r: r, id: e.pointerId, x: e.clientX, l: r.scrollLeft, lx: e.clientX, lt: jetzt(), v: 0, weit: false };
    });
    D.addEventListener('pointermove', function (e) {
      if (!zug || e.pointerId !== zug.id) return;
      var dx = e.clientX - zug.x, t = jetzt();
      if (!zug.weit) {
        if (Math.abs(dx) < 6) return;
        zug.weit = true;
        zug.snap = zug.r.style.scrollSnapType;
        zug.r.style.scrollSnapType = 'none';               /* sonst rastet die Reihe bei jedem Schritt ein */
        zug.r.classList.add('fs-zug');
        try { zug.r.setPointerCapture(e.pointerId); } catch (err) { /* egal */ }
        if (W.getSelection) W.getSelection().removeAllRanges();
      }
      zug.v = 0.75 * ((e.clientX - zug.lx) / Math.max(1, t - zug.lt)) + 0.25 * zug.v;
      zug.lx = e.clientX; zug.lt = t;
      zug.r.scrollLeft = zug.l - dx;
    });
    function zugEnde(e) {
      if (!zug || e.pointerId !== zug.id) return;
      var z = zug;
      zug = null;
      if (!z.weit) return;
      z.r.classList.remove('fs-zug');
      z.r.style.scrollSnapType = z.snap || '';
      var schwung = jetzt() - z.lt < 90 ? clamp(-z.v * 280, -z.r.clientWidth, z.r.clientWidth) : 0;
      z.r.scrollBy({ left: schwung, behavior: 'smooth' });  /* mit Schwung, dann am nächsten Foto einrasten */
      /* Der Klick nach dem Ziehen öffnet keine Grossansicht */
      var schluck = function (ev) { ev.stopPropagation(); ev.preventDefault(); };
      W.addEventListener('click', schluck, true);
      setTimeout(function () { W.removeEventListener('click', schluck, true); }, 0);
    }
    D.addEventListener('pointerup', zugEnde);
    D.addEventListener('pointercancel', zugEnde);
    D.addEventListener('dragstart', function (e) { if (reiheVon(e.target)) e.preventDefault(); });
    function artVon(t) {
      if (!t || t.nodeType !== 1) return 'basis';
      if (t.closest(FELD)) return 'text';
      if (t.closest('[data-eigene-bewegung]')) return 'eigen';
      if (t.closest('[data-hw], [data-zl]')) return 'basis';            /* Lupe und Zeitlinse: eigene Linse */
      if (ziehbar(t)) return 'ziehen';
      if (t.closest(FOTO)) return 'foto';
      if (t.closest(LINK)) return 'link';
      return 'basis';
    }
    function setzeArt(a) {
      if (a === art) return;
      art = a;
      el.className = 'fz ' + (CAD ? 'fz--cad' : 'fz--ring') + ' is-' + a + (sicht ? ' is-da' : '') + (el._druck ? ' is-druck' : '');
      if (TEXT[a]) text.textContent = TEXT[a];
    }
    function zeigen(an) {
      if (an === sicht) return;
      sicht = an;
      el.classList.toggle('is-da', an);
    }
    var aktiv = false;
    function starten() {
      if (aktiv) return;
      aktiv = true;
      ROOT.classList.add('fs-zeiger');
    }
    function stoppen() {
      aktiv = false;
      ROOT.classList.remove('fs-zeiger');
      zeigen(false);
    }
    D.addEventListener('pointermove', function (e) {
      if (e.pointerType && e.pointerType !== 'mouse') return;
      if (!inZone(e.target, e.clientX, e.clientY)) { if (aktiv) stoppen(); return; }
      var neu = !aktiv;
      starten();
      x = e.clientX; y = e.clientY;
      if (neu || rx < -100) { rx = x; ry = y; }
      /* über der Bildlaufleiste: dort zeigt der Browser seinen Zeiger */
      zeigen(x < ROOT.clientWidth && art !== 'text');
      los();
    }, { passive: true });
    D.addEventListener('pointerover', function (e) {
      if (e.pointerType && e.pointerType !== 'mouse') return;
      setzeArt(artVon(e.target));
      if (art === 'text') zeigen(false);
    }, { passive: true });
    /* Finger oder Stift: eigener Zeiger aus, bis wieder eine Maus kommt */
    D.addEventListener('pointerdown', function (e) {
      if (e.pointerType && e.pointerType !== 'mouse') { stoppen(); return; }
      el._druck = true; el.classList.add('is-druck');
    }, { passive: true });
    D.addEventListener('pointerup', function () { el._druck = false; el.classList.remove('is-druck'); }, { passive: true });
    /* aus dem Fenster (auch aus dem Iframe der Vorschau) */
    D.addEventListener('mouseout', function (e) { if (!e.relatedTarget) zeigen(false); });
    ROOT.addEventListener('mouseleave', function () { zeigen(false); });
    W.addEventListener('blur', function () { zeigen(false); });
    /* Beim Scrollen liegt etwas anderes unter dem Zeiger: neu bestimmen (einmal pro Bild) */
    var nachScroll = 0;
    W.addEventListener('scroll', function () {
      if (!sicht || nachScroll) return;
      nachScroll = requestAnimationFrame(function () {
        nachScroll = 0;
        rahmen = null;
        var t = D.elementFromPoint(x, y);
        if (!inZone(t, x, y)) { stoppen(); return; }
        setzeArt(artVon(t));
        if (CAD) feldSetzen();
      });
    }, { passive: true });
    W.addEventListener('resize', function () { rahmen = null; });
    /* Grossansicht oder Plan öffnet sich unter dem Zeiger, ohne dass er sich bewegt */
    D.addEventListener('click', function () {
      setTimeout(function () { if (sicht) setzeArt(artVon(D.elementFromPoint(x, y))); }, 60);
    }, true);
    setzeArt('basis');
    beiRuhe(function () { stoppen(); if (el.parentNode) el.parentNode.removeChild(el); });
  })();

  /* ======================================================================
     3. Einblenden (Ergänzung zu initRein in site.js)
     initRein setzt bei allem, was beim Laden unter dem Bildschirm liegt, die Klasse rein und im Blick rein--da; nach
     dem Einblenden fallen beide wieder weg. Hier werden nur Köpfe vorbereitet: Titel in Zeilen (Maske), Kicker und Texte
     als eigene Teile. Steht das Einblenden, kommt der Titel wieder genau so zurück, wie er war.
     ====================================================================== */
  (function () {
    if (ruhig() || !('IntersectionObserver' in W) || !MAIN && PAGE !== 'start') return;
    var KOPF = '.sec-head, .contact__info, .band__box, .zahlen__titel, .values-title, .kicker, .team > div:first-child';
    var bereit = [];   /* vorbereitete Köpfe */
    function frei(c) { return c.classList.contains('rein') && !c.classList.contains('rein--da') && !c.closest(EIGEN); }

    /* Teile eines Kopfs: Kicker, Titel (h2), Rest (Text, Knöpfe, Listen) */
    function teile(c) {
      var out = [];
      if (c.matches('h2')) return [[c, 'h']];
      if (c.matches('.kicker')) return [[c, 'k']];
      (function lauf(p) {
        [].forEach.call(p.children, function (k) {
          if (k.matches('.kicker')) out.push([k, 'k']);
          else if (k.matches('h2')) out.push([k, 'h']);
          else if (k.querySelector('h2, .kicker')) lauf(k);
          else out.push([k, 't']);
        });
      })(c);
      return out;
    }

    /* Titel in Zeilen teilen: Wörter messen, dann pro Zeile eine Maske. Nur reiner Text. */
    function nurText(h) { return ![].some.call(h.childNodes, function (n) { return n.nodeType === 1; }); }
    function zurueck(h) {
      if (h._fsAlt == null) return;
      h.innerHTML = h._fsAlt;
      h._fsAlt = null;
      h.classList.remove('fs-h');
      h.removeAttribute('aria-label');
    }
    function teilenVorbereiten(h) {
      if (h._fsAlt != null || !nurText(h)) return null;
      /* nur normale Leerräume: geschützte Leerzeichen (&nbsp;) bleiben im Wort, damit die Zeilen gleich brechen */
      var txt = h.textContent.replace(/[ \t\n\r\f]+/g, ' ').trim();
      if (!txt) return null;
      var hoehe = h.getBoundingClientRect().height;
      var alt = h.innerHTML;
      h.innerHTML = txt.split(' ').map(function (w) { return '<span class="fs-w">' + esc(w) + '</span>'; }).join(' ');
      return { h: h, alt: alt, txt: txt, hoehe: hoehe };
    }
    function teilenMessen(a) {
      var ws = [].slice.call(a.h.querySelectorAll('.fs-w')), zeilen = [], oben = null, lh = 0;
      for (var i = 0; i < ws.length; i++) {
        var rs = ws[i].getClientRects();
        if (rs.length !== 1) return null;                     /* Wort über zwei Zeilen: lieber nicht teilen */
        var r = rs[0];
        if (!lh) lh = r.height;
        if (oben === null || Math.abs(r.top - oben) > lh * 0.5) { zeilen.push([]); oben = r.top; }
        zeilen[zeilen.length - 1].push(ws[i].textContent);
      }
      a.zeilen = zeilen;
      return a;
    }
    function teilenBauen(a) {
      var h = a.h;
      if (!a.zeilen || !a.zeilen.length) { h.innerHTML = a.alt; return false; }
      h.innerHTML = a.zeilen.map(function (z, i) {
        return '<span class="fs-z" style="--z:' + i + '" aria-hidden="true"><span class="fs-zi">' + esc(z.join(' ')) + '</span></span>';
      }).join(' ');
      h._fsAlt = a.alt;
      h.setAttribute('aria-label', a.txt);
      h.classList.add('fs-h');
      h.style.setProperty('--fs-zn', a.zeilen.length);
      return true;
    }
    function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

    function vorbereiten(liste) {
      /* zuerst alles schreiben, dann alles messen, dann bauen (kein Hin und Her beim Layout) */
      var auftraege = [];
      liste.forEach(function (c) {
        var ts = teile(c);
        c._fsTeile = ts;
        ts.forEach(function (t) { if (t[1] === 'h') { var a = teilenVorbereiten(t[0]); if (a) auftraege.push(a); } });
      });
      auftraege.forEach(function (a) { a.ok = !!teilenMessen(a); });
      auftraege.forEach(function (a) { if (a.ok) teilenBauen(a); else a.h.innerHTML = a.alt; });
      /* Kontrolle: der geteilte Titel muss genau gleich hoch sein, sonst zurück */
      auftraege.forEach(function (a) {
        if (a.h._fsAlt == null) return;
        if (Math.abs(a.h.getBoundingClientRect().height - a.hoehe) > 2) zurueck(a.h);
      });
      liste.forEach(function (c) {
        var n = 0, zn = 0;
        c._fsTeile.forEach(function (t) {
          /* Titel, der sich nicht teilen liess: kommt wie ein Text */
          if (t[1] === 'h' && !t[0].classList.contains('fs-h')) t[1] = 't';
          if (t[1] === 'k') t[0].classList.add('fs-kick');
          else if (t[1] === 'h') zn += +t[0].style.getPropertyValue('--fs-zn') || 1;
          else { t[0].classList.add('fs-t'); t[0].style.setProperty('--fs-i', n++); }
        });
        c.style.setProperty('--fs-n', Math.max(1, zn));
        c.classList.add('fs-k');
        if (bereit.indexOf(c) < 0) { bereit.push(c); wache.observe(c, { attributes: true, attributeFilter: ['class'] }); }
      });
    }
    function aufraeumen(c) {
      c.classList.remove('fs-k');
      c.style.removeProperty('--fs-n');
      (c._fsTeile || []).forEach(function (t) {
        if (t[1] === 'h') { zurueck(t[0]); t[0].style.removeProperty('--fs-zn'); }
        t[0].classList.remove('fs-kick', 'fs-t');
        t[0].style.removeProperty('--fs-i');
      });
      c._fsTeile = null;
      var i = bereit.indexOf(c);
      if (i >= 0) bereit.splice(i, 1);
    }
    /* initRein ist fertig (Klasse rein weg): Titel wie vorher */
    var wache = new MutationObserver(function (ms) {
      ms.forEach(function (m) {
        var c = m.target;
        if (!c.classList.contains('rein') && c._fsTeile) aufraeumen(c);
      });
    });
    function kandidaten() {
      return [].filter.call(D.querySelectorAll('#app .rein'), function (c) {
        if (!frei(c) || c._fsTeile) return false;
        if (!c.matches(KOPF)) return false;
        return !!(c.matches('h2, .kicker') || c.querySelector('h2, .kicker'));
      });
    }
    function los() { var k = kandidaten(); if (k.length) vorbereiten(k); }
    /* nach dem Laden der Schrift: sonst stimmen die Zeilen nicht */
    var fonts = D.fonts;
    if (fonts && fonts.status !== 'loaded' && fonts.ready) fonts.ready.then(function () { neuTeilen(); });
    else los();
    /* Breite geändert: initTitel (site.js) passt die Schrift im selben Bild an, danach hier neu teilen */
    function neuTeilen() {
      var offen = bereit.filter(function (c) { return frei(c); });
      offen.forEach(aufraeumen);
      los();
    }
    var warte = 0;
    W.addEventListener('resize', function () {
      if (warte) cancelAnimationFrame(warte);
      warte = requestAnimationFrame(function () { warte = requestAnimationFrame(function () { warte = 0; neuTeilen(); }); });
    });
    if (fonts && fonts.addEventListener) fonts.addEventListener('loadingdone', function () { neuTeilen(); });
    beiRuhe(function () { wache.disconnect(); bereit.slice().forEach(aufraeumen); });
  })();

  /* ======================================================================
     5. Fortschrittslinie im Kopf
     Haustechnik: eine Leitung, blau, gegen Ende warm. Immobilien: Masslinie mit einem Strich an jedem Abschnitt,
     die Striche werden dunkel, sobald man am Abschnitt vorbei ist.
     Die Linie hängt unten am Kopf; ist der Kopf beim Scrollen weg, steht sie oben am Fensterrand.
     ====================================================================== */
  (function () {
    if (PAGE === 'start') return;
    var hdr = D.querySelector('.hdr');
    if (!hdr || !MAIN) return;
    var IM = PAGE === 'immobilien';
    var f = D.createElement('div');
    f.className = 'fs-fort ' + (IM ? 'fs-fort--mass' : 'fs-fort--rohr');
    f.setAttribute('aria-hidden', 'true');
    f.innerHTML = IM ? '<span class="fs-fort__spur"></span><span class="fs-fort__striche"></span><i class="fs-fort__voll"></i><i class="fs-fort__kopf"></i>'
      : '<i class="fs-fort__leitung"></i>';
    hdr.appendChild(f);
    var voll = f.querySelector('.fs-fort__voll'), leitung = f.querySelector('.fs-fort__leitung'), kopf = f.querySelector('.fs-fort__kopf');
    var striche = f.querySelector('.fs-fort__striche');
    var p = 0, raf = 0, breite = 1, marken = [];
    function maxY() { var s = D.scrollingElement || ROOT; return Math.max(1, s.scrollHeight - W.innerHeight); }
    function messen() {
      breite = f.clientWidth || 1;
      if (!striche) return;
      /* ein Strich, wo ein Abschnitt oben ankommt */
      var m = maxY(), html = '', ks = [];
      [].forEach.call(MAIN.children, function (s, i) {
        if (!i || !s.id || s.offsetHeight < 2) return;
        var k = (s.getBoundingClientRect().top + W.scrollY - 80) / m;
        if (k > 0.01 && k < 0.99) { ks.push(k); html += '<i style="left:' + (k * 100).toFixed(2) + '%"></i>'; }
      });
      striche.innerHTML = html;
      marken = [].map.call(striche.children, function (el, i) { return { el: el, k: ks[i], durch: false }; });
    }
    function zeichnen() {
      raf = 0;
      p = clamp(W.scrollY / maxY(), 0, 1);
      if (voll) voll.style.transform = 'scaleX(' + p.toFixed(4) + ')';
      if (kopf) kopf.style.transform = 'translate3d(' + (p * breite).toFixed(1) + 'px,0,0)';
      if (leitung) leitung.style.clipPath = 'inset(0 ' + ((1 - p) * 100).toFixed(3) + '% 0 0)';
      for (var i = 0; i < marken.length; i++) {
        var d = p >= marken[i].k - 0.0005;
        if (d !== marken[i].durch) { marken[i].durch = d; marken[i].el.classList.toggle('is-durch', d); }
      }
    }
    function los() { if (!raf) raf = requestAnimationFrame(zeichnen); }
    W.addEventListener('scroll', los, { passive: true });
    var mw = 0;
    function spaeter() { clearTimeout(mw); mw = setTimeout(function () { messen(); los(); }, 200); }
    W.addEventListener('resize', spaeter);
    W.addEventListener('load', spaeter);
    if ('ResizeObserver' in W) new ResizeObserver(spaeter).observe(MAIN);
    messen();
    zeichnen();
  })();

  /* ======================================================================
     7. Handy: Rückmeldung beim Antippen. Knöpfe und Fotos geben kurz nach, Menüpunkte werden kurz blasser.
     Mit Web Animations statt CSS-Übergängen: die Übergänge der Seite (Einblenden, Farben) bleiben unberührt.
     ====================================================================== */
  (function () {
    if (maus() || !BODY.animate) return;
    var BLASS = '.mnav__liste a, .zl__m, .gr__knopf';
    var TIPP = '.btn, .hdr__call, .burger, .arrow-link, .hs__item, .bauschritt__zoom, ' + BLASS;
    var KURVE = 'cubic-bezier(.16, 1, .3, 1)';
    D.addEventListener('pointerdown', function (e) {
      if (e.pointerType === 'mouse' || ruhig()) return;
      var t = e.target && e.target.closest ? e.target.closest(TIPP) : null;
      if (!t || t.disabled || t.closest('[data-eigene-bewegung]')) return;
      var s = t.matches(BLASS) ? '' : t.matches('.hs__item, .bauschritt__zoom') ? '0.985' : t.matches('.arrow-link') ? '0.97' : '0.96';
      var hin = s ? { scale: ['1', s] } : { opacity: ['1', '0.55'] }, zurueck = s ? { scale: [s, '1'] } : { opacity: ['0.55', '1'] };
      var drin = null;
      /* kurz warten: wer nur scrollt (pointercancel), sieht nichts; wer tippt, sieht den Druck auch bei kurzem Tippen */
      function an() { if (!drin) drin = t.animate(hin, { duration: 120, easing: KURVE, fill: 'forwards' }); }
      function los() { if (!drin) return; t.animate(zurueck, { duration: 260, easing: KURVE }); drin.cancel(); drin = null; }
      var uhr = setTimeout(an, 70);
      function ende(ev) {
        D.removeEventListener('pointerup', ende); D.removeEventListener('pointercancel', ende);
        clearTimeout(uhr);
        if (ev.type === 'pointercancel') { los(); return; }
        an();
        setTimeout(los, 110);
      }
      D.addEventListener('pointerup', ende);
      D.addEventListener('pointercancel', ende);
    }, { passive: true });
  })();

  /* ======================================================================
     8. Intro (Runde 36): einmal pro Sitzung und Firma, höchstens 1.2 s, nur auf der Startseite der Firma
     Haustechnik: Planrahmen und Zonenraster zeichnen sich auf (genau dort, wo der Rahmen des Startbereichs liegt),
     im Plankopf erscheint das Logo (als Bild, unverändert), dann geht das Blatt weg und der Start steht im Rahmen.
     Immobilien: Eine Wand im Putzton mit einem Fenster; die zwei Flügel gehen auf, die Wand weicht, dahinter der
     Abendfilm des Starts. Nicht bei «Bewegung reduzieren», in der Vorschau, auf Unterseiten, mit ?keinintro, mit
     Sprungziel (#…), wenn die Seite schon gescrollt ist oder im Hintergrund lädt. Blockiert nichts: die Seite lädt
     darunter, Klicks gehen durch (pointer-events: none).
     ====================================================================== */
  (function () {
    if (PAGE !== 'haustechnik' && PAGE !== 'immobilien') return;
    if (ruhig() || UNTERSEITE || D.hidden || /[?&]keinintro(=|&|$)/.test(location.search) || location.hash.length > 1 || W.scrollY > 40) return;
    var key = 'adera-intro-' + PAGE;
    try { if (W.sessionStorage.getItem(key)) return; W.sessionStorage.setItem(key, '1'); } catch (e) { return; }
    var f = (W.ADERA_CONTENT && W.ADERA_CONTENT[PAGE] && W.ADERA_CONTENT[PAGE].firma) || {};
    var el = D.createElement('div');
    el.setAttribute('aria-hidden', 'true');
    function esc(t) { return String(t || '').replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
    if (PAGE === 'haustechnik') {
      /* Rahmen dort, wo der Planrahmen des Starts liegt (am PC); am Handy ein Rahmen über den ganzen Bildschirm */
      var r = D.querySelector('.sch__raster'), b = r && r.getBoundingClientRect(), vw = W.innerWidth, vh = W.innerHeight;
      if (!b || b.width < 200 || b.height < 200 || W.getComputedStyle(r).display === 'none') {
        var g = Math.round(Math.min(Math.max(vw * 0.04, 20), 48) / 2);
        b = { left: g, top: g + 6, width: vw - 2 * g, height: vh - 2 * g - 12 };
      }
      var k = D.querySelector('.sch__kopf'), kb = k && W.getComputedStyle(k).display !== 'none' ? k.getBoundingClientRect() : null;
      var zone = function (z) { return z.split('').map(function (c, i) { return '<span style="--i:' + i + '">' + c + '</span>'; }).join(''); };
      el.className = 'fs-intro fs-intro--plan';
      el.innerHTML = '<div class="fs-intro__blatt" style="left:' + b.left + 'px;top:' + b.top + 'px;width:' + b.width + 'px;height:' + b.height + 'px">' +
        '<i class="fs-intro__l fs-intro__l--o"></i><i class="fs-intro__l fs-intro__l--r"></i><i class="fs-intro__l fs-intro__l--u"></i><i class="fs-intro__l fs-intro__l--li"></i>' +
        '<div class="fs-intro__zonen fs-intro__zonen--o">' + zone('ABCDEFGH') + '</div><div class="fs-intro__zonen fs-intro__zonen--l">' + zone('1234') + '</div>' +
        '<div class="fs-intro__kopf"' + (kb ? ' style="right:' + Math.max(0, Math.round(b.left + b.width - kb.right)) + 'px;bottom:' + Math.max(0, Math.round(b.top + b.height - kb.bottom)) + 'px"' : '') + '>' +
          '<img src="assets/img/logo-adera-partner.svg" width="285" height="62" alt="">' +
          '<span class="fs-intro__zeile"><b>' + esc(f.name || 'Adera Partner GmbH') + '</b><span>' + esc(f.ort || 'Spreitenbach') + '</span></span></div>' +
        '</div>';
    } else {
      el.className = 'fs-intro fs-intro--fenster';
      /* das Fenster sitzt über dem Film des Starts (am PC rechts neben dem Titel, am Handy oben) */
      var fo = D.querySelector('#start .eb__foto'), fb = fo && fo.getBoundingClientRect();
      if (fb && fb.height >= W.innerHeight * 0.5 && fb.width >= W.innerWidth * 0.45) {
        el.style.setProperty('--cx', Math.round(fb.left + fb.width / 2) + 'px');
        el.style.setProperty('--cy', Math.round(Math.max(fb.top, 0) + (Math.min(fb.bottom, W.innerHeight) - Math.max(fb.top, 0)) / 2) + 'px');
      }
      el.innerHTML = '<i class="fs-intro__wand"></i><i class="fs-intro__rahmen"></i><b class="fs-intro__fluegel fs-intro__fluegel--l"></b><b class="fs-intro__fluegel fs-intro__fluegel--r"></b>';
    }
    BODY.appendChild(el);
    ROOT.classList.add('fs-intro-an');
    var fertig = false;
    function weg() {
      if (fertig) return;
      fertig = true;
      ROOT.classList.remove('fs-intro-an');
      if (el.parentNode) el.parentNode.removeChild(el);
    }
    /* zwei Bilder warten: so steht der erste Zustand sicher, bevor die Bewegung beginnt */
    requestAnimationFrame(function () { requestAnimationFrame(function () { el.classList.add('is-los'); }); });
    setTimeout(weg, 1250);
    beiRuhe(weg);
    D.addEventListener('visibilitychange', function () { if (D.hidden) weg(); });
  })();

  /* ======================================================================
     9. Bilder erscheinen (Runde 36), je Firma eine eigene Bewegung, nur einmal und nur mit Bewegung
     Haustechnik: oben zieht eine feine Linie über die Breite des Bildes, dann füllt sich das Bild von oben nach unten,
     die Linie läuft an der Kante mit (wie ein Plan, der geplottet wird). Immobilien: das Bild geht von der Mitte aus
     auf wie ein Fenster mit zwei Flügeln und atmet dabei leicht (wird von 1.07 auf 1 kleiner, nur wenn der Rahmen
     das Bild beschneidet). Nur Fotos in Abschnitten, die sich nicht selbst bewegen: nicht in Bühnen, Filmen, 3D,
     Plänen, quer scrollenden Reihen, Grossansicht, Kopf und Fuss; nicht mit data-ruhig (am Bild oder darüber).
     Nur Bilder, die beim Laden unter dem Bildschirm liegen; was schon zu sehen ist, bleibt, wie es ist.
     ====================================================================== */
  (function () {
    if (ruhig() || !MAIN || !('IntersectionObserver' in W) || !W.Element || !Element.prototype.animate) return;
    var IM = PAGE === 'immobilien', HT = PAGE === 'haustechnik';
    if (!IM && !HT) return;
    var AUS = EIGEN + ', .rg, .db, .ph, .vg, .hs, .rb, .pzb, .pzv, .lb, .lk__plan, .lz, .prot, .ftr, .hdr, .brand, .pk, .us-kopf, [data-ruhig]';
    var KURVE_W = 'cubic-bezier(.77, 0, .18, 1)', KURVE_A = 'cubic-bezier(.16, 1, .3, 1)';
    /* nicht bei Bildern in Reihen zum Wischen, klebenden Bühnen und Rahmen mit eigener Maske (clip-path: die Seite
       zeichnet das Bild schon selbst) */
    function quer(img) {
      for (var e = img.parentElement, i = 0; e && e !== MAIN && i < 8; e = e.parentElement, i++) {
        var cs = W.getComputedStyle(e);
        if ((cs.overflowX === 'auto' || cs.overflowX === 'scroll') && e.scrollWidth > e.clientWidth + 4) return true;
        if (cs.position === 'sticky' || cs.position === 'fixed') return true;
        if (cs.clipPath && cs.clipPath !== 'none') return true;
      }
      return false;
    }
    function beschnitten(img) {
      for (var e = img.parentElement, i = 0; e && i < 3; e = e.parentElement, i++) {
        var o = W.getComputedStyle(e).overflow;
        if (/hidden|clip/.test(o)) return true;
      }
      return false;
    }
    var vh = W.innerHeight, warten = [];
    [].forEach.call(MAIN.querySelectorAll('img'), function (img) {
      if (img.closest(AUS)) return;
      var r = img.getBoundingClientRect();
      if (r.width < 140 || r.height < 100 || r.top < vh * 0.92) return;
      var cs = W.getComputedStyle(img);
      if (cs.clipPath && cs.clipPath !== 'none') return;
      if (quer(img)) return;
      img.classList.add('fs-bild', IM ? 'fs-bild--fenster' : 'fs-bild--plan');
      warten.push(img);
    });
    if (!warten.length) return;
    var laufend = [];
    function zeigen(img) {
      if (!img.classList.contains('fs-bild')) return;
      var dauer = IM ? 1500 : 1150, r = img.getBoundingClientRect();
      var a;
      if (IM) {
        a = img.animate([{ clipPath: 'inset(0 50% 0 50%)', easing: KURVE_W }, { clipPath: 'inset(0 0% 0 0%)', offset: 0.62 }, { clipPath: 'inset(0 0% 0 0%)' }],
          { duration: dauer, fill: 'none' });
        if (beschnitten(img)) laufend.push(img.animate([{ scale: '1.07' }, { scale: '1' }], { duration: dauer + 300, easing: KURVE_A }));
      } else {
        a = img.animate([{ clipPath: 'inset(0 0 100% 0)', offset: 0 }, { clipPath: 'inset(0 0 100% 0)', offset: 0.27, easing: KURVE_W }, { clipPath: 'inset(0 0 0% 0)', offset: 0.88 }, { clipPath: 'inset(0 0 0% 0)' }],
          { duration: dauer, fill: 'none' });
        /* die Linie: im Dokument an der Oberkante des Bildes, zieht nach rechts, läuft dann mit der Kante nach unten */
        var l = D.createElement('i');
        l.className = 'fs-plotter';
        l.setAttribute('aria-hidden', 'true');
        l.style.cssText = 'left:' + (r.left + W.scrollX) + 'px;top:' + (r.top + W.scrollY) + 'px;width:' + r.width + 'px';
        BODY.appendChild(l);
        var h = Math.round(r.height);
        var la = l.animate([
          { transform: 'translate3d(0,0,0) scaleX(0)', opacity: 1, offset: 0, easing: KURVE_W },
          { transform: 'translate3d(0,0,0) scaleX(1)', opacity: 1, offset: 0.27, easing: KURVE_W },
          { transform: 'translate3d(0,' + h + 'px,0) scaleX(1)', opacity: 1, offset: 0.88, easing: 'ease-out' },
          { transform: 'translate3d(0,' + h + 'px,0) scaleX(1)', opacity: 0, offset: 1 }], { duration: dauer, fill: 'forwards' });
        la.onfinish = la.oncancel = function () { if (l.parentNode) l.parentNode.removeChild(l); };
        laufend.push(la);
      }
      img.classList.remove('fs-bild', 'fs-bild--fenster', 'fs-bild--plan');
      laufend.push(a);
    }
    /* erst wenn das Bild geladen ist (site.js lädt manche erst in der Nähe, data-src); höchstens 1.2 s warten */
    function bereit(img, fn) {
      if (img.complete && img.naturalWidth) { fn(); return; }
      var fertig = false, t = setTimeout(los, 1200);
      function los() {
        if (fertig) return;
        fertig = true; clearTimeout(t);
        img.removeEventListener('load', los); img.removeEventListener('error', los);
        fn();
      }
      img.addEventListener('load', los); img.addEventListener('error', los);
    }
    /* beobachtet wird der Rahmen, nicht das Bild: ein ganz beschnittenes Bild (clip-path) gilt nie als sichtbar */
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (!e.isIntersecting) return;
        io.unobserve(e.target);
        (e.target._fsBilder || []).forEach(function (img) { bereit(img, function () { zeigen(img); }); });
      });
    }, { rootMargin: '0px 0px -12% 0px', threshold: 0.12 });
    warten.forEach(function (img) {
      var r = img.parentElement;
      if (r.tagName === 'PICTURE' && r.parentElement) r = r.parentElement;
      (r._fsBilder = r._fsBilder || []).push(img);
      io.observe(r);
    });
    beiRuhe(function () {
      io.disconnect();
      warten.forEach(function (img) { img.classList.remove('fs-bild', 'fs-bild--fenster', 'fs-bild--plan'); });
      laufend.forEach(function (a) { try { a.cancel(); } catch (e) { /* weiter */ } });
      [].forEach.call(D.querySelectorAll('.fs-plotter'), function (l) { l.parentNode.removeChild(l); });
    });
  })();

  fussZahl();

  /* ======================================================================
     10. Fuss (Runde 36): die Telefonnummer am Ende füllt die Breite (ftr__finale aus site.js ftrMarke)
     Ohne JavaScript gilt die Grösse aus feinschliff.css (ungefähr die Breite).
     ====================================================================== */
  function fussZahl() {
    zahlPassen();
    if (fussAn) return;
    fussAn = true;
    var t = 0;
    W.addEventListener('resize', function () { clearTimeout(t); t = setTimeout(zahlPassen, 120); });
    if (D.fonts && D.fonts.ready) D.fonts.ready.then(zahlPassen);
  }
  function zahlPassen() {
    var z = D.querySelector('.ftr__tel');
    if (!z) return;
    var wo = z.parentNode, cs = W.getComputedStyle(wo);
    var platz = wo.clientWidth - (parseFloat(cs.paddingLeft) || 0) - (parseFloat(cs.paddingRight) || 0);
    if (platz < 100) return;
    z.style.fontSize = '100px';
    var w = z.scrollWidth;
    if (w > 0) z.style.fontSize = Math.floor(1000 * platz / w * 0.995) / 10 + 'px';
  }
})(window, document);
