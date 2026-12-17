/* Zahlen mit Masslinie (Reel 9:16), für beide Firmen. Texte und Werte wie auf der Website (content.js, Abschnitt zahlen).
   ADERA.zahlen({ kicker, titel, liste: [{ wert: '178', titel, text }], hinweis, abspannZeile, planrahmen: true }) */
(function () {
  var A = window.ADERA, C = A.C, el = A.el, sv = A.sv;

  ADERA.zahlen = function (cfg) {
    if (cfg.planrahmen) A.planrahmen();
    var L = 96, Rr = 1080 - 96, n = cfg.liste.length;
    var kopf = el('div', { class: 'z-kopf' }, [el('div', { class: 'kicker' }, cfg.kicker), A.woerter(el('div', { class: 'titel' }), cfg.titel)]);
    document.body.appendChild(kopf);
    var y0 = 620, schritt = n > 3 ? 200 : 236;
    var zeilen = cfg.liste.map(function (z, i) {
      var y = y0 + i * schritt;
      var m = /^(\d+)(.*)$/.exec(z.wert) || [z.wert, z.wert, ''];
      var zahl = el('div', { class: 'z-zahl' }, [el('span', { class: 'z-ziffer' }, '0'), el('span', { class: 'z-rest' }, m[2])]);
      var txt = el('div', { class: 'z-text' }, [el('div', { class: 'z-titel' }, z.titel), z.text ? el('div', { class: 'z-unter' }, z.text) : null]);
      var zeile = el('div', { class: 'z-zeile' }, [zahl, txt]);
      zeile.style.top = y + 'px';
      document.body.appendChild(zeile);
      /* Masslinie unter der Zeile: Linie mit Schrägstrichen an den Enden */
      var ym = y + schritt - 26;
      var g = sv('svg', { class: 'z-mass', width: 1080, height: 40, viewBox: '0 ' + (ym - 20) + ' 1080 40' });
      g.style.top = (ym - 20) + 'px';
      var linie = sv('line', { x1: L, y1: ym, x2: Rr, y2: ym, stroke: C.linie, 'stroke-width': 2 });
      var t1 = sv('line', { x1: L - 9, y1: ym + 9, x2: L + 9, y2: ym - 9, stroke: C.ink, 'stroke-width': 2.4 });
      var t2 = sv('line', { x1: Rr - 9, y1: ym + 9, x2: Rr + 9, y2: ym - 9, stroke: C.ink, 'stroke-width': 2.4 });
      var e1 = sv('line', { x1: L, y1: ym - 16, x2: L, y2: ym + 16, stroke: C.ink, 'stroke-width': 1.4 });
      var e2 = sv('line', { x1: Rr, y1: ym - 16, x2: Rr, y2: ym + 16, stroke: C.ink, 'stroke-width': 1.4 });
      [linie, t1, t2, e1, e2].forEach(function (x) { g.appendChild(x); });
      document.body.appendChild(g);
      return { zeile: zeile, ziffer: zahl.children[0], rest: zahl.children[1], txt: txt, ziel: +m[1], linie: linie, t2: t2, e2: e2, enden: [t1, e1] };
    });
    var fuss = el('div', { class: 'z-fuss' + (cfg.hinweisWichtig ? ' z-fuss--wichtig' : '') }, cfg.hinweis);
    fuss.style.top = (y0 + n * schritt + 22) + 'px';
    document.body.appendChild(fuss);
    var abspann = A.abspann({ zeile: cfg.abspannZeile });

    var start = 1.3, abstand = .75, zaehlen = 1.5;
    var ende = start + (n - 1) * abstand + zaehlen;
    var dauer = A.B.dauer;
    function render(t) {
      A.hoch(kopf.children[0], A.anteil(t, .1, .6), 30);
      A.worteZeigen(kopf.children[1], A.anteil(t, .2, 1.2));
      zeilen.forEach(function (z, i) {
        var a = start + i * abstand, p = A.anteil(t, a, a + zaehlen);
        A.hoch(z.zeile, A.anteil(t, a - .2, a + .35), 40);
        z.ziffer.textContent = String(Math.round(z.ziel * A.aus(p)));
        z.rest.style.opacity = A.anteil(t, a + zaehlen - .25, a + zaehlen).toFixed(3);
        var x2 = A.mix(L, Rr, A.inOut(A.anteil(t, a, a + zaehlen)));
        z.linie.setAttribute('x2', x2.toFixed(1));
        var sichtbar = A.anteil(t, a - .05, a + .1);
        z.enden.forEach(function (e) { e.style.opacity = sichtbar.toFixed(3); });
        var zu = A.anteil(t, a + zaehlen - .3, a + zaehlen);
        z.t2.style.opacity = z.e2.style.opacity = zu.toFixed(3);
        z.linie.setAttribute('stroke', zu >= 1 ? C.ink : C.linie);
        z.linie.setAttribute('stroke-width', zu >= 1 ? 1.4 : 2);
      });
      A.hoch(fuss, A.anteil(t, ende - .2, ende + .4), 24);
      abspann.setzen(A.anteil(t, dauer - 2.1, dauer - .6));
    }
    A.start(render, [A.firma.logo]);
  };
})();
