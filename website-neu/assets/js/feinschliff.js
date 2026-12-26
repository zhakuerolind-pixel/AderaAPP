/* ==========================================================================
   ADERA – Feinschliff (lädt nach site.js, Stil in assets/css/feinschliff.css)
   Wie sich die Seite anfühlt: Scrollen, Zeiger, Einblenden, Knöpfe.
   - Glattes Scrollen mit dem Mausrad (nur PC): die Seite gleitet zur Zielposition. Gescrollt wird weiter vom Browser
     (window.scrollTo), darum laufen klebende Teile, IntersectionObserver und alle Scroll-Abschnitte wie bisher.
   - Zeiger (nur Maus): Haustechnik ein CAD-Fadenkreuz mit Pickbox und Planfeld (A–H, 1–4 wie der Planrahmen im
     Startbereich), Immobilien und Startseite ein feiner Ring. Über Links ein Ring, über Fotos mit Grossansicht «Ansehen»,
     über Fotoreihen, die quer scrollen, «Ziehen» (dort lässt sich die Reihe mit der Maus ziehen). In Textfeldern der
     normale Zeiger.
   - Einblenden: baut auf initRein() in site.js auf (Klassen rein und rein--da, gleiche Zeiten). Titel steigen zeilenweise
     aus einer Maske, Kicker-Linien zeichnen sich, Texte kommen kurz danach, Fotos öffnen sich.
   - Magnetische Knöpfe, Fortschrittslinie im Kopf, Laufband mit den eigenen Leistungen vor dem Kontakt.
   - Handy: kein eigener Zeiger, kein glattes Scrollen, kürzeres Einblenden; Knöpfe geben beim Antippen kurz nach.
   Keine Bibliotheken. Versteckt wird nur über Klassen von hier und von site.js: ohne JavaScript, bei «Bewegung reduzieren»
   und in der Vorschau im Admin bleibt alles wie vorher. Abschnitte mit data-eigene-bewegung bewegen sich selbst und
   bleiben unberührt (dort nur der Zeiger in der Grundform).
   ========================================================================== */
(function (W, D) {
  'use strict';

  var ROOT = D.documentElement, BODY = D.body;
  if (!BODY || !W.AderaSite) return;                          /* site.js lief nicht: nichts ändern */
  var PAGE = BODY.getAttribute('data-page') || 'start';
  if (PAGE !== 'haustechnik' && PAGE !== 'immobilien' && PAGE !== 'start') return;
  if (/[?&]vorschau=1/.test(location.search)) return;          /* Vorschau im Admin: so wie bisher */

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
  var MAIN = D.getElementById('inhalt');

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
      starten();
      x = e.clientX; y = e.clientY;
      if (rx < -100) { rx = x; ry = y; }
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
        setzeArt(artVon(D.elementFromPoint(x, y)));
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
     4. Magnetische Knöpfe (nur Maus)
     ====================================================================== */
  (function () {
    if (!maus() || ruhig()) return;
    var akt = null;
    function lassen(b) { b.style.translate = ''; b.classList.remove('fs-zieht'); }
    D.addEventListener('pointermove', function (e) {
      if (e.pointerType && e.pointerType !== 'mouse') return;
      var b = e.target && e.target.closest ? e.target.closest('.btn, .hdr__call') : null;
      if (b && (b.disabled || b.closest('[data-eigene-bewegung], .bau'))) b = null;
      if (b !== akt) { if (akt) lassen(akt); akt = b; }
      if (!b) return;
      var r = b.getBoundingClientRect(), ox = b._fsX || 0, oy = b._fsY || 0;
      var cx = r.left - ox + r.width / 2, cy = r.top - oy + r.height / 2;
      var mx = clamp((e.clientX - cx) / (r.width / 2), -1, 1), my = clamp((e.clientY - cy) / (r.height / 2), -1, 1);
      b._fsX = Math.round(mx * 6 * 10) / 10; b._fsY = Math.round(my * 4 * 10) / 10;
      b.classList.add('fs-zieht');
      b.style.translate = b._fsX + 'px ' + b._fsY + 'px';
    }, { passive: true });
    D.addEventListener('pointerout', function (e) {
      if (akt && (!e.relatedTarget || !akt.contains(e.relatedTarget))) { akt._fsX = akt._fsY = 0; lassen(akt); akt = null; }
    }, { passive: true });
    beiRuhe(function () { if (akt) lassen(akt); akt = null; });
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
     6. Laufband vor dem Kontakt: die eigenen Leistungen (nur Wörter, die schon im Angebot stehen), sehr gross und
     nur als Umriss. Läuft mit dem Scrollen: schneller Scrollen, schneller Band. Nur Schmuck (aria-hidden).
     ====================================================================== */
  (function () {
    if (PAGE === 'start' || !MAIN) return;
    var kontakt = D.getElementById('kontakt'), angebot = D.getElementById('angebot');
    if (!kontakt || !angebot || kontakt.parentNode !== MAIN) return;
    var woerter = [].map.call(angebot.querySelectorAll('h3'), function (h) { return h.textContent.replace(/\s+/g, ' ').trim(); })
      .filter(function (w, i, a) { return w && w.length < 40 && a.indexOf(w) === i; });
    if (woerter.length < 3) return;
    var band = D.createElement('div');
    band.className = 'fs-band fs-band--' + PAGE;
    band.setAttribute('aria-hidden', 'true');
    var reihe = woerter.map(function (w) { return '<span class="fs-band__wort">' + w.replace(/[&<>]/g, '') + '</span><i class="fs-band__zeichen"></i>'; }).join('');
    band.innerHTML = '<div class="fs-band__spur"><div class="fs-band__satz">' + reihe + '</div><div class="fs-band__satz">' + reihe + '</div></div>';
    MAIN.insertBefore(band, kontakt);
    var spur = band.querySelector('.fs-band__spur'), satz = band.querySelector('.fs-band__satz');
    var lang = 1, pos = 0, v = 0, yAlt = W.scrollY, tAlt = 0, raf = 0, sicht = false;
    function messen() { lang = satz.offsetWidth || 1; }
    function zeichnen(t) {
      raf = 0;
      var dt = tAlt ? Math.min(t - tAlt, 64) : 16.7;
      tAlt = t;
      var y = W.scrollY, dy = y - yAlt;
      yAlt = y;
      /* Grundgeschwindigkeit plus Scrollgeschwindigkeit (geglättet) */
      v += (dy / dt * 1000 - v) * 0.12;
      if (!ruhig()) pos += (26 + v * 0.42) * dt / 1000;
      pos = ((pos % lang) + lang) % lang;
      spur.style.transform = 'translate3d(' + (-pos).toFixed(2) + 'px,0,0)';
      if (sicht && !ruhig()) raf = requestAnimationFrame(zeichnen); else tAlt = 0;
    }
    function los() { if (!raf) raf = requestAnimationFrame(zeichnen); }
    if ('IntersectionObserver' in W) {
      new IntersectionObserver(function (en) {
        sicht = en[en.length - 1].isIntersecting;
        if (sicht) { yAlt = W.scrollY; v = 0; los(); }
      }, { rootMargin: '10% 0px' }).observe(band);
    }
    W.addEventListener('resize', messen);
    if (D.fonts && D.fonts.ready) D.fonts.ready.then(messen);
    messen();
    pos = lang * 0.18;
    zeichnen(0);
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
})(window, document);
