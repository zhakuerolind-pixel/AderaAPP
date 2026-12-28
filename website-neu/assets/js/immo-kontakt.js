/* ==========================================================================
   ADERA Immobilien – zwei Formulare im Kontakt (Stil: assets/css/immo-kontakt.css)
   site.js lädt diese Datei erst, wenn der Kontakt näher kommt oder ein Link dorthin führt (ladeImmoKontakt),
   und ruft dann AderaImmoKontakt.mount(blatt, X) auf. X kommt aus site.js ikCtx(): Inhalte (cfg), Firma, Hilfen.
   - «Grundstück oder Liegenschaft anbieten» (art=grundstueck): Während man ausfüllt, zeichnet sich daneben ein
     Situationsplan: Parzelle in der Grösse der Fläche (Massstab passt sich an), Zone als Farbe, Gebäude je Objektart,
     Standorte der Fotos, darunter ein Plankopf mit den Angaben. Fotos: höchstens 3, der Browser verkleinert sie
     auf 2000 px und speichert sie neu als JPG, damit fallen Standort- und Kameradaten (EXIF, GPS) weg.
   - «Interessentenliste für neue Projekte» (art=interessent): Suchprofil auf dem eigenen Foto, Einwilligung Pflicht.
   - «Was ist meine Liegenschaft wert?» (art=bewertung, Runde 35): kurze Anfrage ohne Fotos, daneben ein Blatt mit den Angaben.
   Gesendet wird wie das Kontaktformular an api/kontakt.php (multipart, Accept: application/json, Antwort {ok}).
   Gespeichert wird auf der Website nichts. In der Vorschau (Admin, Programm) wird nichts gesendet.
   Keine Bibliotheken. Alles Gezeichnete ist ein Beispiel und für Screenreader ausgeblendet (die Angaben stehen im Formular).
   ========================================================================== */
(function (W, D) {
  'use strict';

  var MAX_FOTOS = 3, MAX_SEITE = 2000, MAX_BYTES = 8 * 1024 * 1024;
  var TYPEN = /^image\/(jpeg|png|webp|heic|heif)$/i, ENDUNG = /\.(jpe?g|png|webp|heic|heif)$/i;
  /* Zonenfarben aus den Planfarben (gestaltung.css --pz-*): Wohnen gelb, gemischt orange, Kern braun, Gewerbe violett */
  var ZONE_FARBE = [['wohn- und gewerbe', '#f08a00'], ['wohn', '#f0b400'], ['kern', '#8f4420'], ['dorf', '#8f4420'], ['gewerbe', '#7d3cc8'], ['industrie', '#7d3cc8'], ['andere', '#8d969b']];
  /* Massstäbe: 1 Einheit im Plan = 0.5 mm auf dem Papier */
  var MASSSTAB = [200, 250, 500, 1000, 2000, 5000, 10000];
  var A0 = 1000, SEITE = 1.3, W0 = Math.sqrt(A0 * SEITE), H0 = A0 / W0, CX = 200, CY = 188;
  var uid = 0;

  function el(html) { var t = D.createElement('div'); t.innerHTML = html; return t.firstChild; }
  function zahl(v) {
    var s = String(v || '').replace(/[\s'’]/g, '').replace(',', '.');
    if (!/^\d+(\.\d+)?$/.test(s)) return NaN;
    return parseFloat(s);
  }
  function tausender(n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '’'); }
  function heute() { var d = new Date(); return d.getDate() + '.' + (d.getMonth() + 1) + '.' + d.getFullYear(); }

  /* ---------- Bausteine ---------- */
  function feld(X, id, name, label, o) {
    o = o || {};
    var a = (o.typ ? ' type="' + o.typ + '"' : '') + (o.auto ? ' autocomplete="' + o.auto + '"' : '') + (o.modus ? ' inputmode="' + o.modus + '"' : '') +
      (o.ph ? ' placeholder="' + X.esc(o.ph) + '"' : '') + (o.pflicht ? ' required' : '') + (o.max ? ' maxlength="' + o.max + '"' : '');
    var eingabe = o.zeilen ? '<textarea id="' + id + '" name="' + name + '" rows="' + o.zeilen + '"' + a + '></textarea>' :
      o.liste ? '<select id="' + id + '" name="' + name + '"' + a + '><option value="">' + X.esc(o.leer || 'Bitte wählen') + '</option>' +
        o.liste.map(function (x) { return '<option>' + X.esc(x) + '</option>'; }).join('') + '</select>' :
      '<input id="' + id + '" name="' + name + '"' + a + '>';
    return '<div class="field' + (o.voll ? ' form__full' : '') + (o.einheit ? ' ikf__mit-einheit' : '') + '"><label for="' + id + '">' + X.esc(label) + (o.pflicht ? '*' : '') +
      (o.klein ? ' <small>' + X.esc(o.klein) + '</small>' : '') + '</label>' + eingabe + (o.einheit ? '<span class="ikf__einheit" aria-hidden="true">' + o.einheit + '</span>' : '') + '</div>';
  }
  /* Auswahl als Chips: echte Radio- oder Checkbox-Felder in einem fieldset mit legend */
  function chips(X, id, name, frage, werte, o) {
    o = o || {};
    var typ = o.mehr ? 'checkbox' : 'radio';
    return '<fieldset class="ikf__chips' + (o.voll === false ? '' : ' form__full') + '" id="' + id + '"' + (o.pflicht ? ' data-pflicht="' + X.esc(o.pflicht) + '"' : '') + '>' +
      '<legend class="ikf__frage">' + X.esc(frage) + (o.pflicht ? '*' : '') + (o.klein ? ' <small>' + X.esc(o.klein) + '</small>' : '') + '</legend><div class="ikf__chipreihe">' +
      werte.map(function (w, i) {
        var fb = o.farben ? zoneFarbe(w) : '';
        return '<label class="ikf__chip"><input type="' + typ + '" name="' + name + '" value="' + X.esc(w) + '" data-i="' + i + '"><span><i aria-hidden="true"' + (fb ? ' style="--zf:' + fb + '"' : '') + '></i>' + X.esc(w) + '</span></label>';
      }).join('') + '</div></fieldset>';
  }
  function schritt(X, nr, titel, klein, inhalt, cls) {
    return '<fieldset class="ikf__schritt"><legend class="ikf__titel"><span class="ikf__nr" aria-hidden="true">' + X.pad(nr) + '</span>' + X.esc(titel) +
      (klein ? ' <small>' + X.esc(klein) + '</small>' : '') + '</legend><div class="form__grid' + (cls ? ' ' + cls : '') + '">' + inhalt + '</div></fieldset>';
  }
  function kontaktFelder(X, p, telPflicht) {
    return feld(X, p + '-vorname', 'vorname', 'Vorname', { pflicht: true, auto: 'given-name' }) +
      feld(X, p + '-nachname', 'nachname', 'Nachname', { pflicht: true, auto: 'family-name' }) +
      feld(X, p + '-email', 'email', 'E-Mail', { pflicht: true, typ: 'email', auto: 'email' }) +
      feld(X, p + '-telefon', 'telefon', 'Telefon', { typ: 'tel', auto: 'tel', pflicht: !!telPflicht });
  }
  function fuss(X, p, knopf, einwilligung) {
    var f = X.firma;
    return '<div class="hp" aria-hidden="true"><label for="' + p + '-hp">Bitte leer lassen</label><input id="' + p + '-hp" name="hp_adera" tabindex="-1" autocomplete="off"></div>' +
      (einwilligung ? '<div class="check ikf__check"><input id="' + p + '-ok" type="checkbox" name="einwilligung" value="ja" required data-meldung="Bitte bestätigen Sie die Einwilligung.">' +
        '<label for="' + p + '-ok">' + X.esc(einwilligung) + '*</label></div>' : '') +
      '<div class="check ikf__check"><input id="' + p + '-dsg" type="checkbox" name="datenschutz" value="ja" required><label for="' + p + '-dsg">Ich habe die <a href="' + X.datenschutz + '" target="_blank" rel="noopener">Datenschutzerklärung<span class="sr"> (öffnet in neuem Fenster)</span></a> gelesen.*</label></div>' +
      '<div class="form__foot ikf__fuss"><button class="btn" type="submit">' + X.icon('arrow') + X.esc(knopf) + '</button><span class="soft">*Pflichtfelder</span>' +
        '<span class="ikf__direkt">Lieber direkt? <a href="' + X.telHref(f.telefon) + '">' + X.esc(f.telefon).replace(/ /g, '&nbsp;') + '</a></span></div>' +
      '<p class="form__msg" role="status" hidden></p>';
  }

  /* ---------- Prüfen, Fehler, Senden (wie initForms in site.js) ---------- */
  function fehler(feldEl, text) {
    var box = feldEl.closest('.field, .check, .ikf__chips');
    if (!box) return;
    var p = box.querySelector(':scope > .field__fehler');
    box.classList.toggle('is-error', !!text);
    var ziel = box.matches('.ikf__chips') ? box : feldEl;
    if (text) {
      if (!p) { p = D.createElement('p'); p.className = 'field__fehler'; p.id = (box.id || feldEl.id) + '-fehler'; box.appendChild(p); }
      p.textContent = text;
      if (ziel === feldEl) feldEl.setAttribute('aria-invalid', 'true');
      ziel.setAttribute('aria-describedby', p.id);
    } else {
      if (p) p.parentNode.removeChild(p);
      if (ziel === feldEl) feldEl.removeAttribute('aria-invalid');
      ziel.removeAttribute('aria-describedby');
    }
  }
  function pruefen(form, extra) {
    var erstes = null;
    [].forEach.call(form.querySelectorAll('input[required], textarea[required], select[required]'), function (e) {
      if (e.type === 'radio') return;
      var v = String(e.value || '').trim(), leer = e.type === 'checkbox' ? !e.checked : !v;
      var falsch = !leer && e.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
      fehler(e, leer ? (e.type === 'checkbox' ? (e.getAttribute('data-meldung') || 'Bitte bestätigen Sie, dass Sie die Datenschutzerklärung gelesen haben.') : 'Bitte ausfüllen.')
        : falsch ? 'Bitte prüfen Sie die E-Mail-Adresse, zum Beispiel name@beispiel.ch.' : '');
      if ((leer || falsch) && !erstes) erstes = e;
    });
    [].forEach.call(form.querySelectorAll('.ikf__chips[data-pflicht]'), function (g) {
      var ok = !!g.querySelector('input:checked'), erstesFeld = g.querySelector('input');
      fehler(erstesFeld, ok ? '' : g.getAttribute('data-pflicht'));
      if (!ok && (!erstes || (erstes.compareDocumentPosition(erstesFeld) & Node.DOCUMENT_POSITION_PRECEDING))) erstes = erstesFeld;
    });
    if (extra) erstes = extra(erstes) || erstes;
    return erstes;
  }
  function zeigeFehler(form, erstes, ruhig) {
    erstes.focus({ preventScroll: true });
    (erstes.closest('.field, .check, .ikf__chips') || erstes).scrollIntoView({ block: 'center', behavior: ruhig ? 'auto' : 'smooth' });
  }
  function meldung(form, X, art, html, holen) {
    var m = form.querySelector('.form__msg');
    m.hidden = false; m.className = 'form__msg is-' + art; m.innerHTML = html;
    if (!holen) return;
    var r = m.getBoundingClientRect(), h = W.innerHeight || D.documentElement.clientHeight;
    if (r.top < 0 || r.bottom > h) m.scrollIntoView({ block: 'center', behavior: X.ruhig ? 'auto' : 'smooth' });
  }
  function ersatz(form, X, grund, zeilen, mitFotos) {
    var f = X.firma, tel = '<a href="' + X.telHref(f.telefon) + '">' + X.esc(f.telefon).replace(/ /g, '&nbsp;') + '</a>';
    var href = 'mailto:' + f.email + '?subject=' + encodeURIComponent(X.cfg.titel || 'Anfrage Website') + '&body=' + encodeURIComponent(zeilen.join('\n'));
    meldung(form, X, 'err', X.esc(grund || 'Die Angaben konnten nicht gesendet werden.') + ' Sie können uns auch direkt schreiben: <a href="' + X.esc(href) + '">E-Mail an ' + X.esc(f.email) + '</a>' +
      (mitFotos ? ' (Fotos als Anhang)' : '') + ' oder anrufen: ' + tel + '.', true);
  }
  function senden(form, X, fd, zeilen, mitFotos, fertig) {
    var knopf = form.querySelector('[type=submit]');
    if (X.vorschau) {
      meldung(form, X, 'ok', 'Vorschau: Hier wird nichts gesendet. Auf der richtigen Website gehen die Angaben an ' + X.esc(X.firma.email) + '.', true);
      fertig(true);
      return;
    }
    knopf.disabled = true;
    form.setAttribute('aria-busy', 'true');
    fetch(X.api, { method: 'POST', body: fd, headers: { Accept: 'application/json' } })
      .then(function (r) { return r.json().catch(function () { return { ok: false }; }); })
      .then(function (j) {
        if (j && j.ok) fertig(false);
        else ersatz(form, X, j && j.error, zeilen, mitFotos);
      })
      .catch(function () { ersatz(form, X, '', zeilen, mitFotos); })
      .then(function () { knopf.disabled = false; form.removeAttribute('aria-busy'); });
  }
  function wert(form, name) { var e = form.elements[name]; return e ? String(e.value || '').trim() : ''; }
  function gewaehlt(form, name) {
    return [].filter.call(form.querySelectorAll('input[name="' + name + '"]'), function (e) { return e.checked; }).map(function (e) { return e.value; });
  }
  function grundDaten(form, X, art, thema) {
    var fd = new FormData();
    fd.append('firma', X.key);
    fd.append('art', art);
    if (thema) fd.append('thema', thema);
    ['vorname', 'nachname', 'email', 'telefon', 'plz', 'ort', 'nachricht', 'hp_adera'].forEach(function (n) { if (form.elements[n]) fd.append(n, wert(form, n)); });
    fd.append('datenschutz', form.elements.datenschutz && form.elements.datenschutz.checked ? 'ja' : '');
    return fd;
  }
  function danke(form, kasten, X, text, vorschau) {
    form.classList.add('is-gesendet');
    kasten.hidden = false;
    kasten.querySelector('.ikf__danke-t').textContent = vorschau ? 'Vorschau: So sieht es nach dem Senden aus. Gesendet wurde nichts.' : text;
    kasten.focus({ preventScroll: true });
    var r = kasten.getBoundingClientRect();
    if (r.top < 0 || r.top > (W.innerHeight || 800) * 0.7) kasten.scrollIntoView({ block: 'center', behavior: X.ruhig ? 'auto' : 'smooth' });
  }
  function dankeKasten(X, p, label) {
    return '<div class="ikf__danke" id="' + p + '-danke" tabindex="-1" hidden><p class="ikf__danke-k">' + X.icon('check') + 'Eingegangen · ' + heute() + '</p>' +
      '<p class="ikf__danke-t"></p><button type="button" class="btn btn--ghost ikf__nochmals">' + X.esc(label) + '</button></div>';
  }

  /* ---------- Fotos: verkleinern und ohne EXIF neu speichern ---------- */
  function verkleinern(datei) {
    return new Promise(function (ok, nein) {
      function zeichnen(quelle, w, h, zu) {
        try {
          var k = Math.min(1, MAX_SEITE / Math.max(w, h)), cw = Math.max(1, Math.round(w * k)), ch = Math.max(1, Math.round(h * k));
          var c = D.createElement('canvas');
          c.width = cw; c.height = ch;
          var g = c.getContext('2d');
          g.fillStyle = '#fff'; g.fillRect(0, 0, cw, ch);
          g.drawImage(quelle, 0, 0, cw, ch);
          if (zu) zu();
          var q = 0.86, versuch = function () {
            c.toBlob(function (b) {
              if (!b) { nein(new Error('leer')); return; }
              if (b.size > MAX_BYTES && q > 0.5) { q -= 0.12; versuch(); return; }
              ok({ blob: b, w: cw, h: ch });
            }, 'image/jpeg', q);
          };
          versuch();
        } catch (e) { nein(e); }
      }
      function perBild() {
        var url = URL.createObjectURL(datei), im = new Image();
        im.onload = function () { zeichnen(im, im.naturalWidth, im.naturalHeight); URL.revokeObjectURL(url); };
        im.onerror = function () { URL.revokeObjectURL(url); nein(new Error('lesen')); };
        im.src = url;
      }
      if (W.createImageBitmap) {
        W.createImageBitmap(datei, { imageOrientation: 'from-image' }).then(function (bm) {
          zeichnen(bm, bm.width, bm.height, function () { if (bm.close) bm.close(); });
        }, perBild);
      } else perBild();
    });
  }

  /* ---------- Situationsplan ---------- */
  function zoneFarbe(z) {
    z = String(z || '').toLowerCase();
    for (var i = 0; i < ZONE_FARBE.length; i++) if (z.indexOf(ZONE_FARBE[i][0]) > -1) return ZONE_FARBE[i][1];
    return '';
  }
  function massstab(A) {
    var f = Math.sqrt(A / A0);
    for (var i = 0; i < MASSSTAB.length; i++) {
      var s = (2000 / MASSSTAB[i]) * f;
      if (W0 * s <= 318 && H0 * s <= 236) return { m: MASSSTAB[i], s: s, f: f, ppm: 2000 / MASSSTAB[i] };
    }
    var m = MASSSTAB[MASSSTAB.length - 1];
    return { m: m, s: Math.min((2000 / m) * f, 318 / W0), f: f, ppm: 2000 / m };
  }
  function balken(ppm) {
    var L = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000].filter(function (l) { return l * ppm >= 50; })[0] || 1000;
    return { L: L, px: L * ppm };
  }
  var PARZELLE = (function () {
    var w = W0 / 2, h = H0 / 2;
    return [[-w + 1.4, -h], [w, -h + 1.6], [w - 1.1, h], [-w, h - 0.7]];
  })();
  function poly(pts) { return 'M' + pts.map(function (p) { return p[0].toFixed(2) + ' ' + p[1].toFixed(2); }).join('L') + 'Z'; }
  function rechteck(x, y, w, h) { return poly([[x, y], [x + w, y], [x + w, y + h], [x, y + h]]); }
  /* Gebäude je Objektart in echten Metern, auf das Baufeld begrenzt; Koordinaten im Plan geteilt durch f */
  function gebaeude(i, f, bw, bh) {
    if (i == null || i < 0 || bw <= 2 || bh <= 2) return '';
    var M = [[12, 10, 0.62], [24, 14, 0.78], [32, 22, 0.86]][Math.min(i, 3) - 1];
    if (!M) return '';
    var w = Math.min(M[0] / f, bw * M[2]), h = Math.min(M[1] / f, bh * M[2]), x = -w / 2, y = -h / 2 - bh * 0.04;
    if (i === 1) return rechteck(x, y, w, h);
    if (i === 2) return rechteck(x, y, w, h);
    /* Winkelbau */
    return poly([[x, y], [x + w, y], [x + w, y + h * 0.48], [x + w * 0.46, y + h * 0.48], [x + w * 0.46, y + h], [x, y + h]]);
  }
  /* Die Zeichnung entsteht einmal; danach ändern sich nur Masse, Pfade und Texte. So gleitet die Parzelle beim Tippen
     der Fläche weich in die neue Grösse (CSS-Übergang auf transform, Linien mit non-scaling-stroke). */
  function planBauen(box) {
    var raster = '';
    for (var i = 40; i < 400; i += 40) raster += 'M' + i + ' 0V400M0 ' + i + 'H400';
    var T = function (k, x, y, a, t) { return '<text class="ikp__t' + (k ? ' ' + k : '') + '" x="' + (x || 0) + '" y="' + (y || 0) + '"' + (a ? ' text-anchor="' + a + '"' : '') + '>' + (t || '') + '</text>'; };
    box.innerHTML = '<svg class="ikp__svg" viewBox="0 0 400 400" focusable="false">' +
      '<path class="ikp__raster" d="' + raster + '"/>' +
      '<g class="ikp__strasse"><path d="M0 0H400M0 26H400"/>' + T('ikp__t--leise', 200, 17, 'middle', 'Strasse') + '</g>' +
      '<g class="ikp__welt"><path class="ikp__parzelle" d="' + poly(PARZELLE) + '"/><path class="ikp__feld" d="M0 0"/><path class="ikp__bauland" d="M0 0"/><path class="ikp__bau" d="M0 0"/></g>' +
      '<g class="ikp__marke ikp__marke--parz"><text class="ikp__t" x="0" y="0"><tspan class="ikp__pn"></tspan><tspan class="ikp__fl" dx="10"></tspan></text></g>' +
      [0, 1, 2].map(function (i) {
        return '<g class="ikp__kamera"><path class="ikp__kegel" d="M0 0L32 -12A34 34 0 0 1 32 12Z"/><circle r="9"/>' + T('ikp__t--kamera', 0, 4, 'middle', String(i + 1)) + '</g>';
      }).join('') +
      '<g class="ikp__nord" transform="translate(368 40)"><circle r="14"/><path d="M0 -12l6 20l-6-4.5l-6 4.5z"/>' + T('', 0, -19, 'middle', 'N') + '</g>' +
      T('ikp__t--ort', 22, 30) +
      '<g class="ikp__mass" transform="translate(22 384)"><path d="M0 0"/>' + T('', 0, 8, 'middle', '0') + T('ikp__m1', 0, 8, 'middle') + T('ikp__m2', 0, 8, 'middle') + '</g>' +
      T('ikp__t--leise ikp__ms', 378, 392, 'end') +
      '</svg>';
    var q = function (s) { return box.querySelector(s); };
    return { welt: q('.ikp__welt'), strasse: q('.ikp__strasse'), feld: q('.ikp__feld'), bauland: q('.ikp__bauland'), bau: q('.ikp__bau'),
      parz: q('.ikp__marke--parz'), pn: q('.ikp__pn'), fl: q('.ikp__fl'), kam: [].slice.call(box.querySelectorAll('.ikp__kamera')), ort: q('.ikp__t--ort'),
      mass: q('.ikp__mass path'), m1: q('.ikp__m1'), m2: q('.ikp__m2'), ms: q('.ikp__ms') };
  }
  function verschieben(g, x, y, extra) { g.style.transform = 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px)' + (extra || ''); }
  function planSetzen(R, z) {
    var A = z.flaeche > 0 ? Math.min(z.flaeche, 5e6) : 800, M = massstab(A), s = M.s, f = M.f;
    var hw = W0 / 2 * s, hh = H0 / 2 * s, ins = 4 / f, bw = W0 - 2 * ins - 1.6, bh = H0 - 2 * ins - 1.6, b = balken(M.ppm);
    R.welt.style.transform = 'translate(' + CX + 'px,' + CY + 'px) scale(' + s.toFixed(4) + ')';
    R.strasse.style.transform = 'translateY(' + (CY + hh + 22).toFixed(1) + 'px)';
    var feld = bw > 2 && bh > 2 ? rechteck(-bw / 2 + 0.3, -bh / 2 + 0.4, bw, bh) : 'M0 0';
    R.feld.setAttribute('d', feld);
    R.bauland.setAttribute('d', z.art === 0 ? feld : 'M0 0');
    R.bau.setAttribute('d', gebaeude(z.art, f, bw, bh) || 'M0 0');
    R.bau.setAttribute('class', 'ikp__bau' + (z.art ? ' ikp__bau--' + z.art : ''));
    verschieben(R.parz, CX - hw + 2, CY - hh - 12);
    R.pn.textContent = z.parzelle ? 'Parz. ' + z.parzelle.slice(0, 14) : 'Parzelle';
    R.fl.textContent = z.flaeche > 0 ? tausender(z.flaeche) + ' m²' : 'Fläche?';
    var orte = [[CX - hw - 20, CY + hh + 2], [CX + hw + 22, CY - hh * 0.2], [CX + hw * 0.45, CY - hh - 24]];
    R.kam.forEach(function (g, i) {
      var o = orte[i], w = Math.atan2(CY - o[1], CX - o[0]) * 180 / Math.PI;
      verschieben(g, o[0], o[1]);
      g.querySelector('.ikp__kegel').style.transform = 'rotate(' + w.toFixed(1) + 'deg)';
      g.classList.toggle('is-an', i < z.fotos);
    });
    R.ort.textContent = z.ort ? 'Gemeinde ' + z.ort.slice(0, 28) : 'Gemeinde';
    R.ort.classList.toggle('ikp__t--leise', !z.ort);
    R.mass.setAttribute('d', 'M0 -8H' + b.px.toFixed(1) + 'M0 -13V-3M' + (b.px / 2).toFixed(1) + ' -13V-3M' + b.px.toFixed(1) + ' -13V-3');
    R.m1.setAttribute('x', (b.px / 2).toFixed(1)); R.m1.textContent = String(b.L / 2).replace('.', ',');
    R.m2.setAttribute('x', b.px.toFixed(1)); R.m2.textContent = b.L + ' m';
    R.ms.textContent = '1:' + tausender(M.m);
    return '1:' + tausender(M.m);
  }

  /* ---------- Grundstück oder Liegenschaft anbieten ---------- */
  function verkaufen(blatt, X) {
    var V = X.cfg, p = 'ikv' + (++uid), L = X.lines;
    var arten = L(V.objektarten), zonen = L(V.zonen), zustand = L(V.zustand), zeit = L(V.zeitrahmen);
    if (!arten.length) arten = ['Bauland', 'Einfamilienhaus', 'Mehrfamilienhaus', 'Gewerbe oder gemischt'];
    var thema = L(V.themen)[0] || 'Grundstück oder Liegenschaft verkaufen';
    var mitPlan = V.plan === true;   /* Runde 37: Situationsplan neben dem Formular nur auf Wunsch (Admin «Situationsplan») */
    var kopf = [['objekt', 'Objekt'], ['ort', 'Gemeinde'], ['parzelle', 'Parzelle'], ['flaeche', 'Fläche'], ['zone', 'Zone'], ['zustand', 'Zustand'], ['zeit', 'Zeitrahmen'], ['fotos', 'Fotos'], ['massstab', 'Massstab']];
    blatt.innerHTML = '<div class="ikv">' +
      '<header class="ikb__kopf"><h3 id="' + p + '-titel">' + X.esc(V.titel || 'Grundstück oder Liegenschaft anbieten') + '</h3>' + (V.text ? '<p>' + X.esc(V.text) + '</p>' : '') + '</header>' +
      '<form class="ikf ikf--v' + (mitPlan ? ' ikf--plan' : '') + '" novalidate data-immo-form="grundstueck" aria-labelledby="' + p + '-titel">' +
        schritt(X, 1, 'Objekt', '', chips(X, p + '-art', 'objektart', V.frage || 'Was möchten Sie verkaufen?', arten, { pflicht: 'Bitte wählen Sie, was Sie verkaufen möchten.' }) +
          (zustand.length ? feld(X, p + '-zustand', 'zustand', 'Zustand', { liste: zustand, voll: true }) : '') +
          (zeit.length ? chips(X, p + '-zeit', 'zeitrahmen', 'Wann möchten Sie verkaufen?', zeit) : '')) +
        /* Runde 39 Immobilien: Lage, Grundstück und Fotos sind freiwillig und stehen zugeklappt (mit Situationsplan offen),
           damit das Formular kurz bleibt; die Felder werden auch zugeklappt mitgeschickt */
        '<details class="ikf__mehr"' + (mitPlan ? ' open' : '') + '><summary class="ikf__titel ikf__mehr-zu"><span class="ikf__nr" aria-hidden="true">' + X.pad(2) + '</span>' +
          'Lage, Grundstück und Fotos <small>freiwillig</small></summary>' +
        schritt(X, 2, 'Lage und Grundstück', '',
          feld(X, p + '-plz', 'plz', 'PLZ', { modus: 'numeric', auto: 'off', max: 4 }) +
          feld(X, p + '-ort', 'ort', 'Gemeinde', { auto: 'off', max: 60 }) +
          feld(X, p + '-parzelle', 'parzelle', 'Parzellen-Nr.', { auto: 'off', max: 30 }) +
          feld(X, p + '-flaeche', 'flaeche', 'Fläche', { modus: 'decimal', auto: 'off', max: 12, einheit: 'm²', ph: 'z. B. 850' }) +
          (zonen.length ? chips(X, p + '-zone', 'zone', 'Bauzone', zonen.concat(['Weiss ich nicht']), { farben: true }) : ''), 'ikf__zwei') +
        '<figure class="ikp' + (mitPlan ? '' : ' ikp--aus') + '" aria-hidden="true"' + (mitPlan ? '' : ' hidden') + '><div class="ikp__blatt"><div class="ikp__zeichnung"></div><span class="ikp__stempel">Eingegangen<small>' + heute() + '</small></span></div>' +
          '<dl class="ikp__kopf">' + kopf.map(function (k) { return '<div data-k="' + k[0] + '"><dt>' + k[1] + '</dt><dd>–</dd></div>'; }).join('') +
          '<div class="ikp__status"><dt>Status</dt><dd>' + X.schloss + 'Vertraulich</dd></div></dl>' +
          '<p class="ikp__hinweis">Zeichnung aus Ihren Angaben, nicht massstäblich genau.</p></figure>' +
        schritt(X, 3, 'Fotos', 'bis ' + MAX_FOTOS,
          '<div class="ikf__fotos form__full"><input class="ikf__datei" id="' + p + '-fotos" type="file" accept="image/jpeg,image/png,image/webp,image/heic,image/heif" multiple aria-describedby="' + p + '-fotohinweis">' +
          '<label class="ikf__ablage" for="' + p + '-fotos"><svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M3.5 8.5h3l1.6-2.5h7.8l1.6 2.5h3v11h-17z"/><circle cx="12" cy="13.5" r="3.6"/></svg>' +
            '<b>Fotos auswählen</b><span class="ikf__ablage-pc"> oder hierher ziehen</span></label>' +
          '<p class="ikf__fotohinweis" id="' + p + '-fotohinweis">' + X.esc(V.fotosText || 'JPG, PNG, WebP oder HEIC. Der Browser verkleinert die Fotos und entfernt dabei Standort- und Kameradaten.') + '</p>' +
          '<ul class="ikf__bilder" aria-label="Ausgewählte Fotos"></ul><p class="ikf__fotomeldung" role="status"></p></div>') +
        '</details>' +
        schritt(X, 3, 'Kontakt', '', kontaktFelder(X, p) + feld(X, p + '-nachricht', 'nachricht', 'Bemerkungen', { zeilen: 3, voll: true, klein: 'freiwillig' })) +
        (V.vertraulich ? '<p class="ikf__vertraulich">' + X.schloss + X.esc(V.vertraulich) + '</p>' : '') +
        fuss(X, p, V.knopf || 'Angaben senden') + dankeKasten(X, p, 'Weitere Angaben senden') +
      '</form></div>';

    var form = blatt.querySelector('form'), fig = blatt.querySelector('.ikp'), R = planBauen(fig.querySelector('.ikp__zeichnung'));
    var datei = form.querySelector('.ikf__datei'), liste = form.querySelector('.ikf__bilder'), fotoMeldung = form.querySelector('.ikf__fotomeldung');
    var kasten = blatt.querySelector('.ikf__danke'), fotos = [], arbeit = 0, zeitRaf = 0;

    function zustandJetzt() {
      var a = form.querySelector('input[name="objektart"]:checked'), zo = gewaehlt(form, 'zone')[0] || '', fl = zahl(wert(form, 'flaeche'));
      var ort = wert(form, 'ort'), parz = wert(form, 'parzelle');
      return { art: a ? +a.getAttribute('data-i') : null, artText: a ? a.value : '', zone: zo, flaeche: isNaN(fl) ? 0 : fl, fotos: fotos.length,
        ort: ort, parzelle: parz, plz: wert(form, 'plz'),
        zustand: wert(form, 'zustand'), zeit: gewaehlt(form, 'zeitrahmen')[0] || '' };
    }
    function kopfSetzen(k, v) { var dd = fig.querySelector('[data-k="' + k + '"] dd'); if (dd) { dd.textContent = v || '–'; dd.parentNode.classList.toggle('is-voll', !!v); } }
    function zeichnen() {
      zeitRaf = 0;
      var z = zustandJetzt(), ms = planSetzen(R, z), farbe = zoneFarbe(z.zone);
      fig.style.setProperty('--ikp-zone', farbe || 'transparent');
      fig.classList.toggle('ikp--flaeche', z.flaeche > 0);
      fig.setAttribute('data-art', z.art == null ? '' : String(z.art));
      kopfSetzen('objekt', z.artText);
      kopfSetzen('ort', [z.plz, z.ort].filter(Boolean).join(' '));
      kopfSetzen('parzelle', z.parzelle);
      kopfSetzen('flaeche', z.flaeche > 0 ? tausender(z.flaeche) + ' m²' : '');
      kopfSetzen('zone', z.zone);
      kopfSetzen('zustand', z.zustand);
      kopfSetzen('zeit', z.zeit);
      kopfSetzen('fotos', z.fotos ? z.fotos + ' von ' + MAX_FOTOS : '');
      kopfSetzen('massstab', z.flaeche > 0 ? ms : '');
    }
    function spaeter() { if (!zeitRaf) zeitRaf = (W.requestAnimationFrame || W.setTimeout)(zeichnen); }
    /* Gebäude neu: kurz einzeichnen. Nur bei der Objektart, nicht bei jeder Ziffer */
    function neuesGebaeude() {
      fig.classList.remove('ikp--neu');
      void fig.offsetWidth;
      fig.classList.add('ikp--neu');
    }

    function fotoListe() {
      liste.innerHTML = fotos.map(function (x, i) {
        return '<li class="ikf__bild"><img src="' + x.url + '" alt="Foto ' + (i + 1) + '" width="' + x.w + '" height="' + x.h + '"><span class="ikf__bildnr" aria-hidden="true">' + (i + 1) + '</span>' +
          '<button type="button" class="ikf__weg" data-weg="' + i + '" aria-label="Foto ' + (i + 1) + ' entfernen">' + X.icon('close') + '</button></li>';
      }).join('') + (arbeit ? '<li class="ikf__bild ikf__bild--arbeit"><span>Foto wird vorbereitet</span></li>' : '');
      form.querySelector('.ikf__ablage').classList.toggle('is-voll', fotos.length >= MAX_FOTOS);
      datei.disabled = fotos.length >= MAX_FOTOS;
      spaeter();
    }
    function fotosDazu(dateien) {
      var frei = MAX_FOTOS - fotos.length - arbeit, liste2 = [].slice.call(dateien || []), zuViel = liste2.length > frei, falsch = 0;
      fotoMeldung.textContent = '';
      liste2.slice(0, Math.max(0, frei)).forEach(function (d) {
        if (!TYPEN.test(d.type || '') && !ENDUNG.test(d.name || '')) { falsch++; return; }
        arbeit++;
        verkleinern(d).then(function (r) {
          arbeit--;
          if (fotos.length >= MAX_FOTOS) return fotoListe();
          fotos.push({ blob: r.blob, w: r.w, h: r.h, url: URL.createObjectURL(r.blob) });
          fotoListe();
          fotoMeldung.textContent = 'Foto ' + fotos.length + ' bereit (' + r.w + ' × ' + r.h + ' Pixel, ohne Standortdaten).';
        }, function () {
          arbeit--;
          fotoListe();
          fotoMeldung.textContent = 'Ein Foto liess sich im Browser nicht lesen (zum Beispiel HEIC). Bitte als JPG wählen oder später per E-Mail senden.';
        });
      });
      fotoListe();
      if (falsch) fotoMeldung.textContent = 'Bitte nur Fotos als JPG, PNG, WebP oder HEIC.';
      else if (zuViel) fotoMeldung.textContent = 'Höchstens ' + MAX_FOTOS + ' Fotos. Weitere können Sie uns später per E-Mail senden.';
    }
    datei.addEventListener('change', function () { fotosDazu(datei.files); datei.value = ''; });
    liste.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('[data-weg]');
      if (!b) return;
      var i = +b.getAttribute('data-weg'), x = fotos.splice(i, 1)[0];
      if (x) URL.revokeObjectURL(x.url);
      fotoListe();
      fotoMeldung.textContent = 'Foto entfernt. ' + (fotos.length ? fotos.length + ' von ' + MAX_FOTOS + ' ausgewählt.' : 'Keine Fotos ausgewählt.');
      var n = liste.querySelector('[data-weg]');
      (n || form.querySelector('.ikf__ablage')).focus();
    });
    var ablage = form.querySelector('.ikf__ablage');
    ['dragenter', 'dragover'].forEach(function (t) { ablage.addEventListener(t, function (e) { e.preventDefault(); ablage.classList.add('is-drueber'); }); });
    ['dragleave', 'drop'].forEach(function (t) { ablage.addEventListener(t, function (e) { e.preventDefault(); ablage.classList.remove('is-drueber'); }); });
    ablage.addEventListener('drop', function (e) { if (e.dataTransfer && !datei.disabled) fotosDazu(e.dataTransfer.files); });

    form.addEventListener('input', function (e) { if (e.target.closest('.field, .check, .ikf__chips')) fehler(e.target, ''); spaeter(); });
    form.addEventListener('change', function (e) {
      if (e.target.closest('.field, .check, .ikf__chips')) fehler(e.target, '');
      if (e.target.name === 'objektart') {
        /* Bauland: Zustand «Unbebaut», wenn noch nichts gewählt ist */
        var zs = form.elements.zustand;
        if (zs && !zs.value && +e.target.getAttribute('data-i') === 0) [].some.call(zs.options, function (o) { if (/unbebaut/i.test(o.value)) { zs.value = o.value; return true; } });
        neuesGebaeude();
      }
      spaeter();
    });
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var erstes = pruefen(form, function (bisher) {
        var fl = wert(form, 'flaeche'), plz = wert(form, 'plz'), r = null;
        var fe = form.elements.flaeche, pe = form.elements.plz;
        if (fl && (isNaN(zahl(fl)) || zahl(fl) <= 0)) { fehler(fe, 'Bitte nur die Zahl in m², zum Beispiel 850.'); r = r || fe; } else fehler(fe, '');
        if (plz && !/^\d{4}$/.test(plz)) { fehler(pe, 'Bitte eine Postleitzahl mit 4 Ziffern.'); r = r || pe; } else fehler(pe, '');
        if (r && bisher && (bisher.compareDocumentPosition(r) & Node.DOCUMENT_POSITION_FOLLOWING)) return bisher;
        return r;
      });
      if (erstes) { zeigeFehler(form, erstes, X.ruhig); meldung(form, X, 'err', 'Bitte prüfen Sie die markierten Felder.'); return; }
      if (arbeit) { meldung(form, X, 'err', 'Die Fotos werden noch vorbereitet. Bitte einen Moment warten.', true); return; }
      var z = zustandJetzt(), fd = grundDaten(form, X, 'grundstueck', thema), zeilen = [];
      var ex = [['Objektart', z.artText], ['Zustand', z.zustand], ['Lage des Objekts', [z.plz, z.ort].filter(Boolean).join(' ')], ['Parzellen-Nr.', z.parzelle], ['Fläche', z.flaeche > 0 ? tausender(z.flaeche) + ' m²' : wert(form, 'flaeche')],
        ['Bauzone', z.zone], ['Zeitrahmen', z.zeit], ['Fotos', fotos.length ? fotos.length + ' (im Anhang)' : '']];
      ex.forEach(function (x) { if (x[1]) { fd.append('extra[' + x[0] + ']', x[1]); zeilen.push(x[0] + ': ' + x[1]); } });
      fotos.forEach(function (x, i) { fd.append('fotos[]', x.blob, 'foto-' + (i + 1) + '.jpg'); });
      ['vorname', 'nachname', 'email', 'telefon', 'plz', 'nachricht'].forEach(function (n) { var v = wert(form, n); if (v) zeilen.push(n.charAt(0).toUpperCase() + n.slice(1) + ': ' + v); });
      senden(form, X, fd, zeilen, fotos.length > 0, function (vorschau) {
        fig.classList.add('is-eingegangen');
        danke(form, kasten, X, V.danke || 'Danke. Ihre Angaben sind bei uns angekommen.', vorschau);
      });
    });
    kasten.querySelector('.ikf__nochmals').addEventListener('click', function () {
      form.reset();
      fotos.forEach(function (x) { URL.revokeObjectURL(x.url); });
      fotos = [];
      fotoListe();
      fotoMeldung.textContent = '';
      var m = form.querySelector('.form__msg'); m.hidden = true;
      form.classList.remove('is-gesendet'); fig.classList.remove('is-eingegangen'); kasten.hidden = true;
      zeichnen();
      var erstes = form.querySelector('input[name="objektart"]');
      if (erstes) erstes.focus();
    });
    zeichnen();
    return {
      setze: function (v) {
        if (!v || !v.objektart) return;
        [].some.call(form.querySelectorAll('input[name="objektart"]'), function (r) {
          if (r.value === v.objektart) { if (!r.checked) { r.checked = true; r.dispatchEvent(new Event('change', { bubbles: true })); } return true; }
        });
      }
    };
  }

  /* ---------- Interessentenliste für neue Projekte ---------- */
  function interessent(blatt, X) {
    var I = X.cfg, p = 'iki' + (++uid), L = X.lines;
    var arten = L(I.objektarten), zimmer = L(I.zimmer), suche = ['Kaufen', 'Mieten', 'Beides'];
    var thema = I.titel || 'Interessentenliste für neue Projekte';
    var bild = String(I.bild || '').trim();
    var profil = [['suche', 'Suche'], ['region', 'Region'], ['objekt', 'Objekt'], ['zimmer', 'Zimmer'], ['budget', 'Budget']];
    blatt.innerHTML = '<div class="iki">' +
      '<figure class="iki__bild">' + (bild ? X.pic(bild, I.bildAlt || '', '(max-width: 560px) 138vw, (max-width: 900px) 104vw, 79vw') : '') +
        (I.bildtext ? '<figcaption class="iki__zeile">' + X.esc(I.bildtext) + '</figcaption>' : '') +
        '<div class="iki__profil" aria-hidden="true"><p class="iki__pk"><span>Suchprofil</span><span class="iki__datum">' + heute() + '</span></p><dl>' +
          profil.map(function (k) { return '<div data-k="' + k[0] + '"><dt>' + k[1] + '</dt><dd>–</dd></div>'; }).join('') + '</dl>' +
          '<span class="iki__stempel">Eingegangen</span></div></figure>' +
      '<div class="iki__inhalt"><header class="ikb__kopf"><h3 id="' + p + '-titel">' + X.esc(thema) + '</h3>' + (I.text ? '<p>' + X.esc(I.text) + '</p>' : '') + '</header>' +
      '<form class="ikf ikf--i" novalidate data-immo-form="interessent" aria-labelledby="' + p + '-titel">' +
        schritt(X, 1, 'Was Sie suchen', '',
          chips(X, p + '-suche', 'suche', 'Kaufen oder mieten?', suche, { pflicht: 'Bitte wählen Sie: kaufen, mieten oder beides.' }) +
          feld(X, p + '-region', 'region', 'Region oder Ort', { pflicht: true, voll: true, auto: 'off', max: 120, ph: 'z. B. Baden, Brugg oder Zurzibiet' }) +
          (arten.length ? chips(X, p + '-art', 'objektart', 'Objektart', arten, { mehr: true, klein: 'mehrere möglich' }) : '') +
          (zimmer.length ? chips(X, p + '-zimmer', 'zimmer', 'Zimmer', zimmer, { mehr: true, klein: 'mehrere möglich' }) : '') +
          feld(X, p + '-budget', 'budget', 'Budget', { voll: true, auto: 'off', max: 80, klein: 'freiwillig', ph: 'z. B. bis CHF 900’000' })) +
        schritt(X, 2, 'Kontakt', '', kontaktFelder(X, p) + feld(X, p + '-nachricht', 'nachricht', 'Bemerkungen', { zeilen: 3, voll: true, klein: 'freiwillig' })) +
        (I.hinweis ? '<p class="ikf__vertraulich">' + X.icon('check') + X.esc(I.hinweis) + '</p>' : '') +
        fuss(X, p, I.knopf || 'Eintragen', I.einwilligung || 'Ich möchte per E-Mail über neue Projekte informiert werden. Diese Einwilligung kann ich jederzeit widerrufen.') +
        dankeKasten(X, p, 'Weiteres Suchprofil senden') + '</form></div></div>';

    var form = blatt.querySelector('form'), karte = blatt.querySelector('.iki__profil'), kasten = blatt.querySelector('.ikf__danke');
    var budget = form.elements.budget;
    function setzen(k, v) { var dd = karte.querySelector('[data-k="' + k + '"] dd'); if (dd) { dd.textContent = v || '–'; dd.parentNode.classList.toggle('is-voll', !!v); } }
    function aktualisieren() {
      var s = gewaehlt(form, 'suche')[0] || '';
      setzen('suche', s);
      setzen('region', wert(form, 'region'));
      setzen('objekt', gewaehlt(form, 'objektart').join(', '));
      setzen('zimmer', gewaehlt(form, 'zimmer').join(', '));
      setzen('budget', wert(form, 'budget'));
      if (budget) budget.placeholder = s === 'Mieten' ? 'z. B. bis CHF 2’800 im Monat' : 'z. B. bis CHF 900’000';
      karte.classList.toggle('is-voll', !![].some.call(karte.querySelectorAll('dd'), function (d) { return d.textContent !== '–'; }));
    }
    form.addEventListener('input', function (e) { if (e.target.closest('.field, .check, .ikf__chips')) fehler(e.target, ''); aktualisieren(); });
    form.addEventListener('change', function (e) { if (e.target.closest('.field, .check, .ikf__chips')) fehler(e.target, ''); aktualisieren(); });
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var erstes = pruefen(form);
      if (erstes) { zeigeFehler(form, erstes, X.ruhig); meldung(form, X, 'err', 'Bitte prüfen Sie die markierten Felder.'); return; }
      var fd = grundDaten(form, X, 'interessent', thema), zeilen = [];
      var ex = [['Kaufen oder mieten', gewaehlt(form, 'suche')[0] || ''], ['Region oder Ort', wert(form, 'region')], ['Objektart', gewaehlt(form, 'objektart').join(', ')],
        ['Zimmer', gewaehlt(form, 'zimmer').join(', ')], ['Budget', wert(form, 'budget')],
        ['Einwilligung', form.elements.einwilligung && form.elements.einwilligung.checked ? 'Ja: ' + (I.einwilligung || 'Information per E-Mail über neue Projekte') : '']];
      ex.forEach(function (x) { if (x[1]) { fd.append('extra[' + x[0] + ']', x[1]); zeilen.push(x[0] + ': ' + x[1]); } });
      ['vorname', 'nachname', 'email', 'telefon', 'nachricht'].forEach(function (n) { var v = wert(form, n); if (v) zeilen.push(n.charAt(0).toUpperCase() + n.slice(1) + ': ' + v); });
      senden(form, X, fd, zeilen, false, function (vorschau) {
        karte.classList.add('is-eingegangen');
        danke(form, kasten, X, I.danke || 'Danke. Ihre Angaben sind bei uns angekommen.', vorschau);
      });
    });
    kasten.querySelector('.ikf__nochmals').addEventListener('click', function () {
      form.reset();
      var m = form.querySelector('.form__msg'); m.hidden = true;
      form.classList.remove('is-gesendet'); karte.classList.remove('is-eingegangen'); kasten.hidden = true;
      aktualisieren();
      var erstes = form.querySelector('input[name="suche"]');
      if (erstes) erstes.focus();
    });
    aktualisieren();
    return {
      setze: function (v) {
        if (!v || !v.suche) return;
        var ziel = v.suche === 'mieten' ? 'Mieten' : 'Kaufen';
        [].some.call(form.querySelectorAll('input[name="suche"]'), function (r) {
          if (r.value === ziel) { if (!r.checked) { r.checked = true; aktualisieren(); } return true; }
        });
      }
    };
  }

  /* ---------- Bewertung: Was ist meine Liegenschaft wert? (Runde 35) ----------
     Kurze Anfrage ohne Fotos: Objektart, Lage, Baujahr und Fläche (freiwillig), Zustand, Kontakt. Daneben ein Blatt mit
     den Angaben, wie der Plankopf beim Verkaufen. Kein Preis und keine Schätzung auf der Website (es gibt keine
     Datengrundlage), die Einschätzung macht Adera nach der Anfrage. */
  function bewertung(blatt, X) {
    var B = X.cfg, p = 'ikw' + (++uid), L = X.lines;
    var arten = L(B.objektarten), zustand = L(B.zustand), jahr = new Date().getFullYear();
    if (!arten.length) arten = ['Wohnung', 'Einfamilienhaus', 'Mehrfamilienhaus', 'Bauland', 'Gewerbe oder gemischt'];
    if (!zustand.length) zustand = ['Neu oder neuwertig', 'Gepflegt', 'Renovationsbedürftig', 'Unbebaut'];
    var thema = L(B.themen)[0] || 'Bewertung';
    var kopf = [['objekt', 'Objekt'], ['ort', 'Lage'], ['baujahr', 'Baujahr'], ['flaeche', 'Fläche'], ['zustand', 'Zustand']];
    blatt.innerHTML = '<div class="ikw">' +
      '<header class="ikb__kopf"><h3 id="' + p + '-titel">' + X.esc(B.titel || 'Was ist meine Liegenschaft wert?') + '</h3>' + (B.text ? '<p>' + X.esc(B.text) + '</p>' : '') + '</header>' +
      '<form class="ikf ikf--w" novalidate data-immo-form="bewertung" aria-labelledby="' + p + '-titel">' +
        schritt(X, 1, 'Liegenschaft', '',
          chips(X, p + '-art', 'objektart', B.frage || 'Was möchten Sie bewerten lassen?', arten, { pflicht: 'Bitte wählen Sie die Objektart.' }) +
          feld(X, p + '-plz', 'plz', 'PLZ', { pflicht: true, modus: 'numeric', auto: 'off', max: 4 }) +
          feld(X, p + '-ort', 'ort', 'Gemeinde', { pflicht: true, auto: 'off', max: 60 }) +
          feld(X, p + '-baujahr', 'baujahr', 'Baujahr', { modus: 'numeric', auto: 'off', max: 4, klein: 'freiwillig', ph: 'z. B. 1985' }) +
          feld(X, p + '-flaeche', 'flaeche', 'Fläche', { modus: 'decimal', auto: 'off', max: 12, einheit: 'm²', klein: 'freiwillig', ph: 'z. B. 140' }) +
          feld(X, p + '-zustand', 'zustand', 'Zustand', { pflicht: true, liste: zustand, voll: true }), 'ikf__zwei') +
        '<aside class="ikw__blatt" aria-hidden="true"><p class="ikw__kopf"><span>' + X.esc(B.blattTitel || 'Ihre Liegenschaft') + '</span><span class="ikw__datum">' + heute() + '</span></p>' +
          '<dl class="ikw__angaben">' + kopf.map(function (k) { return '<div data-k="' + k[0] + '"><dt>' + k[1] + '</dt><dd>–</dd></div>'; }).join('') +
          '<div class="ikw__status"><dt>Status</dt><dd>' + X.schloss + 'Vertraulich</dd></div></dl>' +
          '<span class="ikp__stempel">Eingegangen<small>' + heute() + '</small></span></aside>' +
        schritt(X, 2, 'Kontakt', '', kontaktFelder(X, p, true) + feld(X, p + '-nachricht', 'nachricht', 'Bemerkungen', { zeilen: 3, voll: true, klein: 'freiwillig' })) +
        (B.vertraulich ? '<p class="ikf__vertraulich">' + X.schloss + X.esc(B.vertraulich) + '</p>' : '') +
        fuss(X, p, B.knopf || 'Anfrage senden') + dankeKasten(X, p, 'Weitere Liegenschaft senden') +
      '</form></div>';

    var form = blatt.querySelector('form'), karte = blatt.querySelector('.ikw__blatt'), kasten = blatt.querySelector('.ikf__danke');
    function setzen(k, v) { var dd = karte.querySelector('[data-k="' + k + '"] dd'); if (dd) { dd.textContent = v || '–'; dd.parentNode.classList.toggle('is-voll', !!v); } }
    function flaecheText() { var fl = zahl(wert(form, 'flaeche')); return fl > 0 ? tausender(fl) + ' m²' : ''; }
    function aktualisieren() {
      setzen('objekt', gewaehlt(form, 'objektart')[0] || '');
      setzen('ort', [wert(form, 'plz'), wert(form, 'ort')].filter(Boolean).join(' '));
      setzen('baujahr', /^\d{4}$/.test(wert(form, 'baujahr')) ? wert(form, 'baujahr') : '');
      setzen('flaeche', flaecheText());
      setzen('zustand', wert(form, 'zustand'));
    }
    form.addEventListener('input', function (e) { if (e.target.closest('.field, .check, .ikf__chips')) fehler(e.target, ''); aktualisieren(); });
    form.addEventListener('change', function (e) {
      if (e.target.closest('.field, .check, .ikf__chips')) fehler(e.target, '');
      /* Bauland: Zustand «Unbebaut», wenn noch nichts gewählt ist */
      if (e.target.name === 'objektart' && /bauland/i.test(e.target.value)) {
        var zs = form.elements.zustand;
        if (zs && !zs.value) [].some.call(zs.options, function (o) { if (/unbebaut/i.test(o.value)) { zs.value = o.value; return true; } });
      }
      aktualisieren();
    });
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var erstes = pruefen(form, function (bisher) {
        var r = null, fl = wert(form, 'flaeche'), plz = wert(form, 'plz'), bj = wert(form, 'baujahr');
        var fe = form.elements.flaeche, pe = form.elements.plz, be = form.elements.baujahr;
        if (plz && !/^\d{4}$/.test(plz)) { fehler(pe, 'Bitte eine Postleitzahl mit 4 Ziffern.'); r = r || pe; }
        if (bj && (!/^\d{4}$/.test(bj) || +bj < 1000 || +bj > jahr + 5)) { fehler(be, 'Bitte das Baujahr mit 4 Ziffern, zum Beispiel 1985.'); r = r || be; } else fehler(be, '');
        if (fl && (isNaN(zahl(fl)) || zahl(fl) <= 0)) { fehler(fe, 'Bitte nur die Zahl in m², zum Beispiel 140.'); r = r || fe; } else fehler(fe, '');
        if (r && bisher && (bisher.compareDocumentPosition(r) & Node.DOCUMENT_POSITION_FOLLOWING)) return bisher;
        return r;
      });
      if (erstes) { zeigeFehler(form, erstes, X.ruhig); meldung(form, X, 'err', 'Bitte prüfen Sie die markierten Felder.'); return; }
      var fd = grundDaten(form, X, 'bewertung', thema), zeilen = [];
      /* PLZ und Gemeinde gehen als plz und ort mit (Zeile «PLZ / Ort» und Betreff) */
      var ex = [['Objektart', gewaehlt(form, 'objektart')[0] || ''], ['Baujahr', wert(form, 'baujahr')],
        ['Fläche', flaecheText() || wert(form, 'flaeche')], ['Zustand', wert(form, 'zustand')]];
      ex.forEach(function (x) { if (x[1]) { fd.append('extra[' + x[0] + ']', x[1]); zeilen.push(x[0] + ': ' + x[1]); } });
      ['vorname', 'nachname', 'email', 'telefon', 'nachricht'].forEach(function (n) { var v = wert(form, n); if (v) zeilen.push(n.charAt(0).toUpperCase() + n.slice(1) + ': ' + v); });
      senden(form, X, fd, zeilen, false, function (vorschau) {
        karte.classList.add('is-eingegangen');
        danke(form, kasten, X, B.danke || 'Danke. Ihre Angaben sind bei uns angekommen. Wir melden uns bei Ihnen.', vorschau);
      });
    });
    kasten.querySelector('.ikf__nochmals').addEventListener('click', function () {
      form.reset();
      var m = form.querySelector('.form__msg'); m.hidden = true;
      form.classList.remove('is-gesendet'); karte.classList.remove('is-eingegangen'); kasten.hidden = true;
      aktualisieren();
      var erstes = form.querySelector('input[name="objektart"]');
      if (erstes) erstes.focus();
    });
    aktualisieren();
    return {
      setze: function (v) {
        if (!v || !v.objektart) return;
        [].some.call(form.querySelectorAll('input[name="objektart"]'), function (r) {
          if (r.value === v.objektart) { if (!r.checked) { r.checked = true; r.dispatchEvent(new Event('change', { bubbles: true })); } return true; }
        });
      }
    };
  }

  W.AderaImmoKontakt = {
    mount: function (blatt, X) { return X.art === 'grundstueck' ? verkaufen(blatt, X) : X.art === 'bewertung' ? bewertung(blatt, X) : interessent(blatt, X); }
  };
})(window, document);
