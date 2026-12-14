/* ==========================================================================
   ADERA – Website
   Baut alle Seiten aus content/content.js (window.ADERA_CONTENT).
   Die Inhalte pflegt man im Admin (admin/). Keine Bibliotheken, keine Cookies.
   ========================================================================== */
(function (W, D) {
  'use strict';

  var BODY = D.body;
  var PAGE = BODY.getAttribute('data-page') || 'start';
  var PREVIEW = /[?&]vorschau=1/.test(location.search);  /* im Admin (iframe) */
  var DEMO = !!W.ADERA_DEMO;                               /* Vorschau ohne Server */
  var REDUCED = !!(W.matchMedia && W.matchMedia('(prefers-reduced-motion: reduce)').matches);
  var C = W.ADERA_CONTENT || {};
  if (DEMO && !PREVIEW) {
    try {
      var lokal = JSON.parse(W.localStorage.getItem('adera-admin-lokal') || 'null');
      if (lokal && lokal.content && lokal.content.haustechnik && lokal.content.immobilien) C = upgrade(lokal.content, W.ADERA_CONTENT);
    } catch (err) { /* kein Speicher */ }
  }
  /* Ältere gespeicherte Inhalte: Bauphasen aus content.js übernehmen (gleich wie im Admin).
     Hat eine Firma noch keine eigenen Bilder und läuft noch die gezeichnete Animation, kommen einmal
     die Bilder aus content.js. Danach gilt, was im Admin gespeichert ist (phasenGeprueft). */
  function upgrade(c, def) {
    ['haustechnik', 'immobilien'].forEach(function (key) {
      var s = c[key] && c[key].story, d = def && def[key] && def[key].story;
      if (!s) return;
      var dp = d && (Array.isArray(d.phasen) ? d.phasen : Array.isArray(d.kapitel) && d.kapitel[0] && d.kapitel[0].phasen);
      var p = Array.isArray(dp) ? dp.filter(function (x) { return x && x.bild; }) : [];
      var eigene = Array.isArray(s.phasen) && s.phasen.some(function (x) { return x && x.bild; });
      if ((s.phasen === undefined || (!eigene && !s.phasenGeprueft)) && p.length) {
        s.phasen = JSON.parse(JSON.stringify(p));
        if (d.medium === 'phasen' && (!s.medium || s.medium === 'animation')) {
          s.medium = 'phasen';
          if (!s.hinweis) s.hinweis = d.hinweis || '';
        }
      }
      if (!Array.isArray(s.phasen)) s.phasen = [];
      s.phasenGeprueft = true;
      /* Phasen von früher bekommen Text, Übergang und Bildbeschrieb, wenn das Bild noch dasselbe ist */
      if (d && Array.isArray(d.phasen)) {
        s.phasen.forEach(function (x) {
          var m = x && d.phasen.filter(function (y) { return y && y.bild === x.bild; })[0];
          if (!m) return;
          if (x.text === undefined && m.text) x.text = m.text;
          if (x.uebergang === undefined && m.uebergang) x.uebergang = m.uebergang;
          if (x.alt === undefined && m.alt) x.alt = m.alt;
        });
      }
      kapitelUpgrade(s, d);
    });
    /* Startbild Immobilien: Fotos statt Zeichnung, solange das Feld noch nie gespeichert wurde */
    var ih = c.immobilien && c.immobilien.hero, di = def && def.immobilien && def.immobilien.hero;
    if (ih && di && ih.bild1 === undefined && di.bild1) {
      ih.bild1 = di.bild1; ih.bild2 = di.bild2 || ''; if (ih.hinweis === undefined) ih.hinweis = di.hinweis || '';
      if (ih.alt === undefined && di.alt) ih.alt = JSON.parse(JSON.stringify(di.alt));
    }
    /* Kacheln der Startseite: Bild statt Zeichnung, solange das Feld noch nie gespeichert wurde */
    ['haustechnik', 'immobilien'].forEach(function (key) {
      var t = c.start && c.start[key], dt = def && def.start && def.start[key];
      if (!t || !dt || t.bild !== undefined || !dt.bild) return;
      t.bild = dt.bild;
      if (t.hinweis === undefined) t.hinweis = dt.hinweis || '';
      if (t.alt === undefined && dt.alt) t.alt = JSON.parse(JSON.stringify(dt.alt));
    });
    /* neue Bereiche aus content.js übernehmen: Tropfen im Startbereich, 3D-Objekt */
    var hh = c.haustechnik && c.haustechnik.hero, dh = def && def.haustechnik && def.haustechnik.hero;
    if (hh && hh.effekt === undefined && dh && dh.effekt) { hh.effekt = dh.effekt; hh.tropfen = JSON.parse(JSON.stringify(dh.tropfen || {})); }
    if (c.immobilien && c.immobilien.objekt3d === undefined && def && def.immobilien && def.immobilien.objekt3d) c.immobilien.objekt3d = JSON.parse(JSON.stringify(def.immobilien.objekt3d));
    ['haustechnik', 'immobilien'].forEach(function (key) {
      if (c[key] && c[key].zahlen === undefined && def && def[key] && def[key].zahlen) c[key].zahlen = JSON.parse(JSON.stringify(def[key].zahlen));
    });
    /* Referenzen Immobilien (neu): aus content.js übernehmen, solange der Bereich noch nie gespeichert wurde */
    if (c.immobilien && c.immobilien.projekte === undefined && def && def.immobilien && def.immobilien.projekte) c.immobilien.projekte = JSON.parse(JSON.stringify(def.immobilien.projekte));
    /* Bauablauf in Fotos Immobilien (neu): ebenso */
    if (c.immobilien && c.immobilien.bauablauf === undefined && def && def.immobilien && def.immobilien.bauablauf) c.immobilien.bauablauf = JSON.parse(JSON.stringify(def.immobilien.bauablauf));
    return c;
  }
  /* Mehrere Abläufe pro Seite (story.kapitel). Ältere Inhalte haben nur die Liste «phasen»:
     Sind darin eigene, hochgeladene Bilder, wird sie zum ersten Ablauf. Sonst gelten die Abläufe aus content.js.
     Gleiche Funktion im Admin (admin.js). */
  function kapitelUpgrade(s, d) {
    var dk = d && Array.isArray(d.kapitel) ? d.kapitel : null;
    if (!Array.isArray(s.kapitel)) {
      var alt = Array.isArray(s.phasen) ? s.phasen.filter(function (x) { return x && x.bild; }) : [];
      var eigene = alt.some(function (x) { return !/^assets\//.test(x.bild); });
      s.kapitel = dk ? JSON.parse(JSON.stringify(dk)) : [];
      if (alt.length && (eigene || !s.kapitel.length)) {
        if (s.kapitel.length) s.kapitel[0].phasen = alt;
        else s.kapitel = [{ name: '', titel: '', text: '', phasen: alt }];
      }
    }
    s.kapitel = s.kapitel.filter(function (k) { return k && typeof k === 'object'; });
    /* Text, Übergang und Bildbeschrieb aus content.js ergänzen, wenn das Bild dasselbe ist */
    var vorlage = [];
    (dk || []).forEach(function (k) { if (k && Array.isArray(k.phasen)) vorlage = vorlage.concat(k.phasen.filter(Boolean)); });
    s.kapitel.forEach(function (k) {
      if (!Array.isArray(k.phasen)) k.phasen = [];
      k.phasen.forEach(function (x) {
        var m = x && vorlage.filter(function (y) { return y.bild === x.bild; })[0];
        if (m) ['text', 'uebergang', 'alt'].forEach(function (f) { if (x[f] === undefined && m[f]) x[f] = m[f]; });
      });
    });
  }
  var MAPS ='https://www.google.com/maps/search/?api=1&query=';
  var running = [];   /* Story- und Still-Instanzen */
  var offs = [];      /* Listener, die beim Neuaufbau entfernt werden */
  D.documentElement.classList.add('js');

  /* Livebetrieb mit zwei Domains (siehe .htaccess): aderapartner.ch zeigt die Haustechnik,
     aderaimmobilien.ch die Immobilien. Links zur Seite der anderen Firma gehen dort direkt
     auf deren Domain, damit die zwei Firmen nie unter einer Domain vermischt werden. */
  var LIVE = (function () {
    var E = C.einstellungen || {};
    var dom = function (v, std) { return String(v || std).toLowerCase().replace(/^www\./, ''); };
    var d = { haustechnik: dom(E.domainHaustechnik, 'aderapartner.ch'), immobilien: dom(E.domainImmobilien, 'aderaimmobilien.ch') };
    var host = location.hostname.toLowerCase().replace(/^www\./, '').replace(/\.$/, '');
    var home = host === d.haustechnik ? 'haustechnik' : host === d.immobilien ? 'immobilien' : null;
    return { domain: d, home: PREVIEW || DEMO || !E.domainWeiche ? null : home };
  })();

  /* ---------- Hilfen ---------- */
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function lines(s) { return String(s || '').split(/\r?\n/).map(function (x) { return x.trim(); }).filter(Boolean); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function digits(s) { return String(s || '').replace(/[^\d+]/g, ''); }
  function telHref(s) { var d = digits(s); if (d.charAt(0) === '0') d = '+41' + d.slice(1); return 'tel:' + d; }
  function telIntl(s) { var d = String(s || '').trim(); return d.charAt(0) === '0' ? '+41 ' + d.slice(1) : d; }
  function mailHref(s, subj) { return 'mailto:' + String(s || '').trim() + (subj ? '?subject=' + encodeURIComponent(subj) : ''); }
  function on(el, ev, fn, opt) { el.addEventListener(ev, fn, opt); offs.push(function () { el.removeEventListener(ev, fn, opt); }); }
  function list(a) { return Array.isArray(a) ? a.filter(Boolean) : []; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function initials(n) { return String(n || '').split(/\s+/).filter(Boolean).map(function (w) { return w.charAt(0); }).join('').slice(0, 2).toUpperCase(); }
  function maps(f) { return MAPS + encodeURIComponent(f.strasse + ', ' + f.plz + ' ' + f.ort); }

  /* Farben: Firmenfarbe -> CSS-Variablen */
  function rgbOf(hex, fb) {
    var h = String(hex || '').replace('#', '').trim();
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    if (!/^[0-9a-f]{6}$/i.test(h)) return fb ? rgbOf(fb) : [0, 163, 217];
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
  }
  function toHex(c) { return '#' + c.map(function (v) { v = Math.round(v).toString(16); return v.length < 2 ? '0' + v : v; }).join(''); }
  function tintOf(c, k) { return toHex(c.map(function (v) { return v + (255 - v) * k; })); }
  function brand(d) {
    d = d || {};
    var c = rgbOf(d.farbe, '#009ee3'), ink = rgbOf(d.farbeDunkel || d.farbe, '#00729b');
    return { brand: toHex(c), ink: toHex(ink), rgb: c.join(','), tint: tintOf(c, 0.9), tint2: tintOf(c, 0.8),
      soft: toHex(c.map(function (v) { return 248 * 0.97 + v * 0.03; })) };
  }
  function brandStyle(d) {
    var b = brand(d);
    return '--brand:' + b.brand + ';--brand-ink:' + b.ink + ';--brand-rgb:' + b.rgb + ';--brand-tint:' + b.tint + ';--brand-tint-2:' + b.tint2;
  }
  function setRootBrand(d) {
    var b = brand(d), s = D.documentElement.style;
    s.setProperty('--brand', b.brand); s.setProperty('--brand-ink', b.ink); s.setProperty('--brand-rgb', b.rgb);
    s.setProperty('--brand-tint', b.tint); s.setProperty('--brand-tint-2', b.tint2); s.setProperty('--soft', b.soft);
  }

  /* ---------- Symbole (eigene Zeichnungen, 24 x 24) ---------- */
  var ICONS = {
    heizung: '<path d="M12 3c.9 3.2 5 5.4 5 10a5 5 0 0 1-10 0c0-2.5 1.3-4.1 2.6-5.2.2 1.8 1 2.8 2.1 3.2.4-3.1-.5-5.6.3-8z"/>',
    lueftung: '<path d="M3 8.5h10.5a3 3 0 1 0-3-3M3 12.5h15a3 3 0 1 1-3 3M3 16.5h7"/>',
    sanitaer: '<path d="M12 3.2s6 6.4 6 10.8a6 6 0 0 1-12 0C6 9.6 12 3.2 12 3.2z"/><path d="M9.2 14.2a2.9 2.9 0 0 0 2.8 2.8"/>',
    bad: '<path d="M3 12h18v1.5a5.5 5.5 0 0 1-5.5 5.5h-7A5.5 5.5 0 0 1 3 13.5V12zM6 12V6.5a2.5 2.5 0 0 1 5 0M7.5 19l-1 2M16.5 19l1 2"/>',
    planung: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 10.5h7.5V20M10.5 14.5H21M15.5 4v6.5"/>',
    service: '<path d="M14.8 3.6a5 5 0 0 0-4.5 6.9L3.8 17a1.9 1.9 0 0 0 2.7 2.7l6.5-6.5a5 5 0 0 0 6.9-4.5l-2.7 2.7-2.6-.6-.6-2.6z"/>',
    grundstueck: '<path d="M3.5 19.5l3-10h11l3 10z"/><path d="M12 12V4.5l4.5 1.6L12 7.7"/>',
    verkauf: '<path d="M3.5 11.2L12 4.5l8.5 6.7M5.5 9.7V20h13V9.7"/><path d="M10 20v-5.5h4V20"/>',
    vermietung: '<circle cx="8" cy="15" r="4.2"/><path d="M11 12l9-9M16.5 6.5l2.5 2.5M14.2 8.8l1.8 1.8"/>',
    bewertung: '<path d="M4 20V11M10 20V5M16 20v-7.5M2.5 20h19"/><path d="M18 5.5l2.5 2.5L23 5.5" transform="translate(-2 0)"/>',
    umbau: '<path d="M3.5 11.2L12 4.5l8.5 6.7M5.5 9.7V20h6.5"/><path d="M13.2 21.2l4.6-4.6"/><path d="M15.6 14.4l1.6-1.6 4 4-1.6 1.6z"/>',
    phone: '<path d="M5 3.8h3.6l1.9 4.8-2.4 1.5a11.5 11.5 0 0 0 5.8 5.8l1.5-2.4 4.8 1.9V19a2 2 0 0 1-2.2 2A17.2 17.2 0 0 1 3 5.9a2 2 0 0 1 2-2.1z"/>',
    mail: '<rect x="3" y="5" width="18" height="14" rx="2.2"/><path d="M3.5 7l8.5 6.2L20.5 7"/>',
    pin: '<path d="M12 21.3s-7-6.3-7-11.8a7 7 0 0 1 14 0c0 5.5-7 11.8-7 11.8z"/><circle cx="12" cy="9.5" r="2.6"/>',
    arrow: '<path d="M4.5 12h15M13.5 6l6 6-6 6"/>',
    left: '<path d="M15 5l-7 7 7 7"/>',
    right: '<path d="M9 5l7 7-7 7"/>',
    check: '<path d="M4.5 12.5l4.8 4.8L19.5 7"/>',
    close: '<path d="M6 6l12 12M18 6L6 18"/>',
    doc: '<path d="M6.5 3h8l4 4v14h-12z"/><path d="M14.5 3v4h4M9.5 12.5h6M9.5 16h6"/>',
    route: '<circle cx="6" cy="18" r="2.5"/><circle cx="18" cy="6" r="2.5"/><path d="M8.5 18H16a3 3 0 0 0 0-6H8a3 3 0 0 1 0-6h7.5"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5.2l3.3 2"/>'
  };
  function icon(n) { return '<svg class="i" viewBox="0 0 24 24" aria-hidden="true">' + (ICONS[n] || ICONS.check) + '</svg>'; }

  /* ADERA-Zeichen (aus dem Logo), Farbe des Symbols = Firmenfarbe */
  var MARK = '<svg class="brand__mark" viewBox="0 0 346.22 67.73" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="M254.08,5.78l14.85,18.92c.82-.13,1.63-.31,2.42-.55.98-.29,1.93-.66,2.78-1.13.04-.02.07-.05.11-.07,1.29-.72,2.39-1.65,3.15-2.85.76-1.2,1.21-2.74,1.21-4.73s-.45-3.52-1.21-4.71c-.76-1.2-1.85-2.11-3.14-2.83-1.25-.7-2.67-1.18-4.12-1.5-1.79-.4-3.66-.55-5.32-.55h-10.74ZM76.74,48.41L96.71,1.85s.03-.08.05-.12c.16-.35.41-.67.7-.93.09-.09.19-.17.29-.24.31-.22.68-.38,1.06-.46.18-.04.37-.07.56-.07h.01c.58,0,1.15.19,1.6.5.44.3.82.74,1.05,1.27l19.99,46.61.02.05c.06.15.11.32.15.46.05.21.08.43.08.64,0,.79-.32,1.5-.83,2.02-.53.54-1.26.88-2.06.88-.58,0-1.16-.2-1.62-.52-.44-.3-.83-.75-1.05-1.26l-17.34-40.44-17.34,40.44c-.22.51-.6.96-1.05,1.26-.46.32-1.04.52-1.62.52-.8,0-1.53-.33-2.06-.88-.51-.52-.83-1.23-.83-2.02,0-.2.03-.43.08-.64.03-.11.07-.25.11-.37.02-.04.03-.09.05-.13ZM164,40.89c1.75-1.76,2.98-3.88,3.78-6.28.82-2.48,1.19-5.3,1.19-8.37s-.37-5.89-1.19-8.37c-.78-2.35-1.98-4.43-3.67-6.16-.04-.03-.08-.07-.12-.11-1.78-1.78-4.11-3.22-7.1-4.21-3.12-1.04-6.97-1.61-11.68-1.61h-6.66c-.78,0-1.48-.31-2-.8-.56-.53-.9-1.27-.9-2.07s.34-1.54.9-2.07c.52-.49,1.22-.8,2-.8h6.66c5.28,0,9.75.67,13.51,1.92,3.88,1.29,6.96,3.18,9.35,5.57,2.42,2.42,4.1,5.31,5.16,8.54,1.03,3.13,1.49,6.57,1.49,10.19s-.45,7.06-1.49,10.19c-1.07,3.23-2.74,6.11-5.16,8.54-2.39,2.39-5.47,4.28-9.35,5.57-3.75,1.25-8.23,1.92-13.51,1.92h-6.66c-.78,0-1.48-.31-2-.8-.56-.53-.9-1.27-.9-2.07s.34-1.54.9-2.07c.52-.49,1.22-.8,2-.8h6.66c4.71,0,8.56-.57,11.68-1.61,2.99-.99,5.32-2.43,7.1-4.21h0ZM192.99,46.7h33.32c.78,0,1.49.32,2.01.82.54.53.88,1.26.88,2.05s-.34,1.52-.88,2.05c-.52.51-1.23.82-2.01.82h-33.32c-.78,0-1.49-.32-2.01-.82-.54-.53-.88-1.26-.88-2.05s.34-1.52.88-2.05c.52-.5,1.23-.82,2.01-.82ZM245.29,49.55v-21.63c0-.79.33-1.51.84-2.03h0s0,0,0,0c.52-.52,1.24-.84,2.02-.84h13.71l-15.96-20.38c-.19-.24-.34-.51-.43-.77h0s0,0,0,0c-.12-.32-.19-.67-.19-.99,0-.63.21-1.22.57-1.7.08-.12.17-.23.28-.33.52-.52,1.24-.84,2.03-.84h16.65c1.99,0,4.28.19,6.59.7,1.94.43,3.88,1.09,5.63,2.06h0s.01,0,.01,0c2.19,1.22,4.1,2.93,5.43,5.22,1.17,2.02,1.86,4.46,1.86,7.35s-.69,5.33-1.86,7.37c-1.33,2.31-3.24,4.03-5.42,5.25h0s0,0,0,0c-1.29.72-2.66,1.26-4.06,1.66l-.06.02,14.48,18.19c.2.25.37.57.48.88.11.31.17.65.17.95,0,.78-.32,1.5-.84,2.03h-.01c-.53.54-1.25.86-2.03.86-.48,0-.94-.14-1.33-.34-.34-.18-.68-.46-.92-.76l-16.54-20.73h-.13c-.59.03-1.07.05-1.44.05h-13.78v18.76c0,.78-.31,1.48-.8,2-.53.56-1.27.9-2.07.9s-1.54-.34-2.07-.9c-.49-.52-.8-1.22-.8-2ZM190.95.9c.52-.53,1.23-.87,2.04-.87h33.32c.72,0,1.44.29,1.96.76.59.52.98,1.27.98,2.12s-.39,1.6-.98,2.12c-.52.46-1.24.76-1.96.76h-33.32c-.81,0-1.52-.33-2.04-.87-.51-.53-.82-1.24-.82-2.01s.31-1.48.82-2.01ZM190.95,24.2c.52-.53,1.23-.87,2.04-.87h29.98c.79,0,1.49.32,2.01.82.55.53.87,1.27.87,2.05s-.33,1.52-.87,2.05c-.52.5-1.22.82-2.01.82h-29.98c-.81,0-1.52-.33-2.04-.87-.51-.53-.82-1.25-.82-2.01s.31-1.48.82-2.01ZM35.2,59.15v-5.36h6.03v5.42h-6.03v-.07ZM26.52,67.66v-5.35h6.03v5.42h-6.03v-.07ZM35.2,67.66v-5.35h6.03v5.42h-6.03v-.07ZM26.52,59.15v-5.36h6.03v5.42h-6.03v-.07ZM319.86.56c.31-.22.68-.38,1.06-.46.18-.04.37-.07.56-.07h.01c.58,0,1.15.19,1.6.5.44.3.82.74,1.05,1.27l19.99,46.61.02.05c.06.15.11.32.15.46.05.21.08.43.08.64,0,.79-.32,1.5-.83,2.02-.53.54-1.26.88-2.06.88-.58,0-1.16-.2-1.62-.52-.44-.3-.83-.75-1.05-1.26l-17.34-40.44-17.34,40.44c-.22.51-.6.96-1.05,1.26-.46.32-1.04.52-1.62.52-.8,0-1.53-.33-2.06-.88-.51-.52-.83-1.23-.83-2.02,0-.21.03-.43.08-.64.02-.07.04-.16.07-.25.03-.08.06-.17.09-.25L318.82,1.85s.03-.08.05-.12c.22-.48.58-.89.99-1.17Z"/><polygon class="m-icon" points="0 67.73 0 0 67.66 0 67.66 52.4 39.57 24.32 43.37 20.53 62.3 39.46 62.3 5.36 5.36 5.36 5.36 58.71 33.93 30.14 66.7 62.91 346.22 62.91 346.22 67.73 63.94 67.73 33.9 37.69 3.5 67.73 0 67.73"/></svg>';

  /* Bilder: aus «name-900.jpg» werden srcset und AVIF-Varianten */
  function pic(src, alt, sizes, eager, big) {
    if (!src) return '';
    var m = /^(assets\/img\/.+)-(600|900|1200)\.jpg$/.exec(src);
    var a = ' alt="' + esc(alt || '') + '" loading="' + (eager ? 'eager' : 'lazy') + '" decoding="async"';
    if (!m) return '<img src="' + esc(src) + '"' + a + '>';
    var b = esc(m[1]);
    var set = function (ext) { return [600, 900, 1200].map(function (w) { return b + '-' + w + '.' + ext + ' ' + w + 'w'; }).join(', '); };
    var img = '<img src="' + b + (big ? '-1200' : '-900') + '.jpg" srcset="' + set('jpg') + '" sizes="' + sizes + '"' + a + '>';
    return DEMO ? img : '<picture><source type="image/avif" srcset="' + set('avif') + '" sizes="' + sizes + '">' + img + '</picture>';
  }
  function bigSrc(src) { var m = /^(assets\/img\/.+)-(600|900|1200)\.jpg$/.exec(src || ''); return m ? m[1] + '-1200.jpg' : src; }
  /* fehlt eine AVIF-Datei, auf JPG zurückfallen */
  D.addEventListener('error', function (e) {
    var img = e.target;
    if (!img || img.tagName !== 'IMG' || img._fb || !img.parentNode || img.parentNode.tagName !== 'PICTURE') return;
    img._fb = true;
    [].slice.call(img.parentNode.querySelectorAll('source')).forEach(function (s) { s.parentNode.removeChild(s); });
  }, true);

  /* Kleiner Textsatz für Rechtstexte: «## Titel», «- Punkt», Leerzeile = Absatz */
  function linkify(t) {
    return t.replace(/(https?:\/\/[^\s<]+|www\.[^\s<]+|[\w.+-]+@[\w-]+(?:\.[\w-]+)+)/g, function (m) {
      var tail = '';
      while (/[.,;:)]$/.test(m)) { tail = m.slice(-1) + tail; m = m.slice(0, -1); }
      var mail = m.indexOf('@') > 0 && !/^https?:|^www\./.test(m);
      var href = mail ? 'mailto:' + m : (/^www\./.test(m) ? 'https://' + m : m);
      return '<a href="' + href + '"' + (mail ? '' : ' target="_blank" rel="noopener"') + '>' + m + '</a>' + tail;
    });
  }
  function md(src, vars) {
    var MARKS = {};
    var text = String(src || '').replace(/\{(\w+)\}/g, function (m, k) {
      if (!vars || !(k in vars)) return m;
      var v = vars[k];
      if (v && typeof v === 'object') { MARKS[k] = v.html; return '\u0001' + k + '\u0001'; }
      return v;
    });
    var out = [], para = [], items = [];
    function fmt(l) { return linkify(esc(l)).replace(/\u0001(\w+)\u0001/g, function (m, k) { return MARKS[k] || ''; }); }
    function flushP() { if (para.length) { out.push('<p>' + para.map(fmt).join('<br>') + '</p>'); para = []; } }
    function flushL() { if (items.length) { out.push('<ul>' + items.map(function (l) { return '<li>' + fmt(l) + '</li>'; }).join('') + '</ul>'); items = []; } }
    text.split(/\r?\n/).forEach(function (raw) {
      var l = raw.trim();
      if (!l) { flushP(); flushL(); return; }
      if (/^#{2,3}\s/.test(l)) {
        flushP(); flushL();
        var h = l.replace(/^#+\s*/, '');
        out.push('<h2 id="' + h.toLowerCase().replace(/[^a-z0-9äöü]+/g, '-').replace(/^-|-$/g, '') + '">' + esc(h) + '</h2>');
        return;
      }
      if (/^[-*]\s/.test(l)) { flushP(); items.push(l.replace(/^[-*]\s*/, '')); return; }
      flushL(); para.push(l);
    });
    flushP(); flushL();
    return out.join('');
  }
  function todo(text) { return '<span class="todo">' + esc(text) + '</span>'; }

  /* ======================================================================
     Bausteine
     ====================================================================== */
  function kicker(t) { return t ? '<p class="kicker">' + esc(t) + '</p>' : ''; }
  function head(o, id) {
    return '<div class="sec-head"><div>' + kicker(o.kicker) + '<h2' + (id ? ' id="' + id + '"' : '') + '>' + esc(o.titel) + '</h2></div>' +
      (o.text ? '<p class="lead">' + esc(o.text) + '</p>' : '') + '</div>';
  }
  function pageOf(key) {
    if (!LIVE.home) return key + '.html';
    return key === LIVE.home ? './' : 'https://www.' + LIVE.domain[key] + '/';
  }
  function startOf(hash) { return (LIVE.home ? './' : 'index.html') + (hash || ''); }

  /* Technik: Masse der bekannten Logos, damit beim Laden nichts springt */
  var LOGO_MASS = { 'assets/img/logo-adera-partner.svg': ' width="285" height="62"', 'assets/img/logo-adera-immobilien.svg': ' width="285" height="61"' };
  function brandLink(co, href, label) {
    var d = co ? co.design || {} : {};
    var logo = d.logo ? '<img class="brand__logo" src="' + esc(d.logo) + '"' + (LOGO_MASS[d.logo] || '') + ' alt="">' : MARK;
    var sub = co && d.logoUnterzeile ? '<span class="brand__sub">' + esc(d.logoUnterzeile) + '</span>' : '';
    return '<a class="brand" href="' + href + '" aria-label="' + esc(label) + '">' + logo + sub + '</a>';
  }

  function navItems(key, co) {
    if (!co) {
      return [
        { href: pageOf('haustechnik'), t: 'Haustechnik' },
        { href: pageOf('immobilien'), t: 'Immobilien' },
        { href: PAGE === 'start' ? '#kontakt' : startOf('#kontakt'), t: 'Kontakt' }
      ];
    }
    var n = [{ href: '#angebot', t: 'Angebot' }];
    if (co.story && co.story.aktiv && (!heroKapitel(co) || restKapitel(co).length)) n.push({ href: '#ablauf', t: String(co.story.menu || '').trim() || (heroKapitel(co) && restKapitel(co).length === 1 ? kapitelName(restKapitel(co)[0], 0) : 'Ablauf') });
    if (key === 'immobilien' && co.objekt3d && co.objekt3d.aktiv && list(co.objekt3d.wohnungen).length) n.push({ href: '#wohnungen', t: 'Wohnungen' });
    if (co.projekte && co.projekte.aktiv && list(co.projekte.liste).length) n.push({ href: '#projekte', t: key === 'immobilien' ? 'Referenzen' : 'Projekte' });
    if (key === 'immobilien' && hatObjekte(co)) n.push({ href: '#objekte', t: 'Objekte' });
    if (co.team && co.team.aktiv) n.push({ href: '#unternehmen', t: 'Unternehmen' });
    if (co.jobs && co.jobs.aktiv) n.push({ href: '#jobs', t: 'Stellen' });
    n.push({ href: '#kontakt', t: 'Kontakt' });
    return n;
  }

  function header(key, co) {
    var f = co ? co.firma : C.haustechnik.firma;
    var items = navItems(key, co);
    var home = co ? pageOf(key) : startOf();
    var label = co ? f.name + ', zur Startseite' : 'Adera, zur Startseite';
    return '<a class="skip" href="#inhalt">Zum Inhalt springen</a>' +
      '<header class="hdr"><div class="wrap hdr__in">' + brandLink(co, home, label) +
      '<nav class="nav" aria-label="Hauptnavigation">' + items.map(function (x) { return '<a href="' + x.href + '">' + esc(x.t) + '</a>'; }).join('') + '</nav>' +
      '<a class="hdr__call" href="' + telHref(f.telefon) + '" aria-label="Anrufen: ' + esc(f.telefon) + '">' + icon('phone') + '<span>' + esc(f.telefon) + '</span></a>' +
      '<button class="burger" type="button" aria-label="Menü" aria-expanded="false" aria-controls="mnav"><span></span><span></span><span></span></button>' +
      '</div></header>' +
      '<nav class="mnav" id="mnav" aria-label="Navigation">' + items.map(function (x) { return '<a href="' + x.href + '">' + esc(x.t) + '</a>'; }).join('') +
      '<a class="btn" href="' + telHref(f.telefon) + '">' + icon('phone') + esc(f.telefon) + '</a>' +
      '</nav>';
  }

  /* ---------- Hero ---------- */
  /* Titel in Wörter zerlegen: sie laufen beim Laden weich ein und verblassen beim Scrollen */
  function geistTitel(t) {
    var dy = [-34, 22, -14, 30, -24, 12];
    return String(t || '').split(/\s+/).filter(Boolean).map(function (w, i) {
      return '<span class="w" style="--i:' + i + ';--dy:' + dy[i % dy.length] + 'px"><span>' + esc(w) + '</span></span>';
    }).join(' ');
  }
  function tropfenOf(h) { return h && h.effekt === 'tropfen' && h.tropfen && h.tropfen.bild ? h.tropfen : null; }
  /* Seite beginnt mit einem Ablauf im Vollbild (hero.buehne): Titel auf dem ersten Bild, beim Scrollen wächst das Haus */
  function heroKapitel(co) {
    var h = co.hero || {}, s = co.story || {};
    if (!h.buehne || !s.aktiv || s.medium !== 'phasen' || !Array.isArray(s.kapitel)) return null;
    var K = s.kapitel.filter(function (k) { return k && k.aktiv !== false && phasenOf(k).length > 1; });
    return K.filter(function (k) { return h.ablauf && k.name === h.ablauf; })[0] || K[0] || null;
  }
  /* die übrigen Abläufe für den Abschnitt «Ablauf» */
  function restKapitel(co) {
    var hk = heroKapitel(co);
    return kapitelOf(co.story || {}).filter(function (k) { return k !== hk; });
  }
  function heroBtns(h, f) {
    return '<div class="btns"><a class="btn" href="#formular">' + esc(h.button || 'Kontakt') + icon('arrow') + '</a>' +
      '<a class="btn btn--ghost" href="' + telHref(f.telefon) + '">' + icon('phone') + esc(f.telefon) + '</a></div>';
  }
  function heroBuehne(co, k) {
    var h = co.hero || {}, f = co.firma, seite = h.ganzeSeite !== false, fl = flugOf(co);
    var weiter = '<span class="bau__weiter" aria-hidden="true"><i></i>' + esc(h.scrollText || 'Scrollen') + '</span>';
    /* Mit Kamerafahrt stehen Titel und Buttons im Film. Hier beginnt dann der Ablauf mit seinem eigenen Titel. */
    var auftakt = fl
      ? '<div class="bau__auftakt bau__auftakt--kapitel">' + kicker(fl.ablaufKicker) + '<h2>' + esc(k.titel || k.name) + '</h2>' +
        (k.text ? '<p class="lead">' + esc(k.text) + '</p>' : '') + weiter + '</div>'
      : '<div class="bau__auftakt">' + kicker(h.kicker) + '<h1>' + esc(h.titel) + '</h1>' +
        (h.text ? '<p class="lead">' + esc(h.text) + '</p>' : '') + heroBtns(h, f) + weiter + '</div>';
    var vor = fl ? flug(co, fl) : '', sb = seite && !fl ? startBild(h) : '';
    /* ganze Seite: Titel im Startbereich, der Bau steht fest dahinter (site.css «Ganze Seite») */
    if (seite) return vor + '<section class="hero hero--buehne hero--seite' + (sb ? ' hero--startbild' : '') + '" id="start">' + sb + auftakt +
      phasen(co, k, co.story || {}, null, null, true, !!sb) + '</section>';
    return vor + '<section class="hero hero--buehne" id="start">' + phasen(co, k, co.story || {}, null, auftakt) + '</section>';
  }

  /* Eigenes Bild im Startbereich (hero.startbild), z.B. ein echtes Foto vom fertigen Schritt. Es scrollt mit dem
     Startbereich weg, der Ablauf dahinter beginnt erst im ersten Fenster mit seinem ersten Bild. Leer: Titel und
     Buttons stehen auf dem ersten Bild vom Ablauf. */
  function startBild(h) {
    var b = String(h.startbild || '').trim(), m = String(h.startbildHandy || '').trim(), t = String(h.startbildHinweis || '').trim();
    if (!b) return '';
    var img = '<img src="' + esc(b) + '" alt="' + esc(h.startbildAlt || '') + '" fetchpriority="high" decoding="async">';
    /* Startfilm (hero.startfilm, hochkant hero.startfilmHandy): legt initStartfilm über das Bild, sobald er läuft.
       Solange der Film zu sehen ist, steht im Bild sein eigener Hinweis (leer: «Visualisierung»). */
    var fq = String(h.startfilm || '').trim(), fh = String(h.startfilmHandy || '').trim();
    var film = fq || fh ? ' data-film="' + esc(fq) + '"' + (fh ? ' data-film-handy="' + esc(fh) + '"' : '') + (h.startfilmSchleife ? ' data-schleife' : '') : '';
    var tag = t || film ? '<span class="hero__start-hinweis"' + (film ? ' data-text-bild="' + esc(t) + '" data-text-film="' + esc(String(h.startfilmHinweis || '').trim() || 'Visualisierung') + '"' : '') +
      (t ? '' : ' hidden') + '>' + esc(t) + '</span>' : '';
    /* startbildHandy: eigenes Bild im Hochformat für Handys und Tablets hochkant */
    return '<figure class="hero__start"' + film + '>' + (m ? '<picture><source media="(orientation: portrait)" srcset="' + esc(m) + '">' + img + '</picture>' : img) +
      tag + '</figure>';
  }

  /* ---------- Kamerafahrt am Anfang (hero.flug) ----------
     Ganz oben ein Film über den ganzen Bildschirm, der beim Scrollen läuft. Die Einzelbilder liegen in einem Ordner mit
     flug.json: PC in d/, Handy im Hochformat in m/ (001.webp, 002.webp …). Titel und Buttons stehen auf dem ersten Bild.
     Gibt es im Ordner einen Ausschnitt (vorne-d.webp, vorne-m.webp), steht ein grosses Wort zwischen Hügel und Haus
     und sinkt beim Scrollen hinter das Haus. Danach fährt die Kamera los, dazwischen kommen die Zeilen. */
  function flugOf(co) {
    var fl = co && co.hero && co.hero.flug;
    if (!fl || typeof fl !== 'object' || !fl.aktiv) return null;
    var p = String(fl.pfad || '').trim().replace(/\/+$/, '');
    /* nur Ordner auf der eigenen Website */
    if (!p || /^(?:[a-z][a-z0-9+.-]*:|\/)/i.test(p) || /(^|\/)\.\.(\/|$)/.test(p) || /[^\w\/.\-]/.test(p)) return null;
    return {
      pfad: p, wort: String(fl.wort || '').trim().slice(0, 14), zeilen: lines(fl.zeilen).slice(0, 5), ende: String(fl.ende || '').trim(),
      alt: String(fl.alt || '').trim(), hinweis: String(fl.hinweis == null ? 'Visualisierung' : fl.hinweis).trim(),
      hell: !!fl.hell, ablaufKicker: String(fl.ablaufKicker == null ? 'Schritt für Schritt' : fl.ablaufKicker).trim()
    };
  }
  function flug(co, fl) {
    var h = co.hero || {}, f = co.firma, P = esc(fl.pfad);
    return '<section class="flug' + (fl.hell ? ' flug--hell' : '') + '" id="flug" data-flug="' + P + '"' + (fl.wort ? ' data-wort="' + esc(fl.wort) + '"' : '') + '>' +
      '<div class="flug__buehne">' +
      '<picture class="flug__bild"><source media="(max-aspect-ratio: 9/10)" srcset="' + P + '/m/001.webp">' +
      '<img src="' + P + '/d/001.webp" alt="' + esc(fl.alt) + '" fetchpriority="high" decoding="async"></picture>' +
      '<canvas class="flug__film" aria-hidden="true"></canvas>' +
      '<div class="flug__schatten" aria-hidden="true"></div>' +
      '<div class="flug__auftakt">' + kicker(h.kicker) + '<h1>' + esc(h.titel) + '</h1>' +
      (h.text ? '<p class="lead">' + esc(h.text) + '</p>' : '') + heroBtns(h, f) + '</div>' +
      (fl.zeilen.length ? '<ol class="flug__zeilen">' + fl.zeilen.map(function (z, i) {
        return '<li class="flug__zeile"><span class="flug__nr" aria-hidden="true">' + pad(i + 1) + '</span><span class="flug__z">' + esc(z) + '</span></li>';
      }).join('') + '</ol>' : '') +
      '<div class="flug__ende">' + (fl.ende ? '<p class="flug__satz">' + esc(fl.ende) + '</p>' : '') + heroBtns(h, f) + '</div>' +
      (fl.hinweis ? '<span class="flug__tag">' + esc(fl.hinweis) + '</span>' : '') +
      '<span class="flug__weiter" aria-hidden="true"><i></i>' + esc(h.scrollText || 'Scrollen') + '</span>' +
      '</div></section>';
  }
  /* Haustechnik: Start über die ganze Höhe. Links Titel und Buttons, rechts bis zum Rand die eigenen Fotos
     (hero.bild1 bis bild4), die sich langsam abwechseln (initSchau). Unten im Bild Nummer, Bildtitel und Knöpfe. */
  var SCHAU_SIZES = '(max-width: 900px) 100vw, 56vw';
  function heroBilder(h) { return ['bild1', 'bild2', 'bild3', 'bild4'].map(function (k) { return String(h[k] || '').trim(); }).filter(Boolean); }
  /* kurzer Bildtitel: Titel aus den Projekten, sonst der erste Teil der Bildbeschreibung */
  function bildTitel(co, src) {
    var hit = list(co.projekte && co.projekte.liste).filter(function (p) { return p.bild === src; })[0];
    if (hit && hit.titel) return String(hit.titel);
    return String(altFor(co, src) || '').split(/,\s|\.\s/)[0];
  }
  /* Titel in Wörter zerlegt: sie steigen beim Laden nacheinander aus einer Maske (site.css «Gestaltung») */
  function worte(t) {
    return String(t || '').split(/\s+/).filter(Boolean).map(function (w, i) {
      return '<span class="wo"><span style="--i:' + i + '">' + esc(w) + '</span></span>';
    }).join(' ');
  }
  function heroSchau(co) {
    var h = co.hero || {}, f = co.firma, B = heroBilder(h), n = B.length, hw = String(h.hinweis || '').trim(), pts = lines(h.punkte);
    var bilder = B.map(function (src, i) {
      return '<figure class="schau__bild' + (i ? '' : ' is-an') + '" data-titel="' + esc(bildTitel(co, src)) + '">' +
        pic(src, altFor(co, src), SCHAU_SIZES, !i, true) + '</figure>';
    }).join('');
    var knoepfe = n > 1 ? '<button type="button" class="schau__knopf schau__weiter" aria-label="Nächstes Bild">' + icon('right') + '</button>' +
      (REDUCED ? '' : '<button type="button" class="schau__knopf schau__pause" aria-pressed="false" aria-label="Bildwechsel anhalten"><i aria-hidden="true"></i></button>') : '';
    return '<section class="hero hero--schau" id="start">' +
      '<div class="schau__text">' +
        '<div class="rise">' + kicker(h.kicker) + '</div>' +
        '<h1 class="schau__h1">' + worte(h.titel) + '</h1>' +
        '<div class="schau__unten rise rise-2">' + (h.text ? '<p class="lead">' + esc(h.text) + '</p>' : '') + heroBtns(h, f) + '</div>' +
        (pts.length ? '<ul class="schau__fakten rise rise-3">' + pts.map(function (p) { return '<li>' + esc(p) + '</li>'; }).join('') + '</ul>' : '') +
      '</div>' +
      '<div class="schau" data-schau>' + bilder +
        (hw ? '<span class="hero__tag">' + esc(hw) + '</span>' : '') +
        (f.hinweis ? '<p class="schau__badge"><span class="pulse" aria-hidden="true"></span>' + esc(f.hinweis) + '</p>' : '') +
        '<div class="schau__leiste">' +
          (n > 1 ? '<span class="schau__zahl" aria-hidden="true"><b>01</b>/' + pad(n) + '</span>' : '') +
          '<span class="schau__titel">' + esc(bildTitel(co, B[0])) + '</span>' + knoepfe +
          (n > 1 && !REDUCED ? '<span class="schau__lauf" aria-hidden="true"><i></i></span>' : '') +
        '</div>' +
      '</div></section>';
  }
  function hero(key, co) {
    var hk = heroKapitel(co);
    if (hk) return heroBuehne(co, hk);
    var fl = flugOf(co);
    if (fl) return flug(co, fl);
    if (String((co.hero || {}).startbild || '').trim()) return heroFoto(co);
    if (!tropfenOf(co.hero) && heroBilder(co.hero || {}).length) return heroSchau(co);
    var h = co.hero || {}, f = co.firma;
    var tr = tropfenOf(h);
    var media;
    if (tr) {
      /* ein Foto mit Armatur, darüber der Wassertropfen (assets/js/tropfen.js) */
      media = '<div class="hero__tropfen" data-tropfen>' + pic(tr.bild, tr.alt || altFor(co, tr.bild), '(max-width: 900px) 100vw, 57vw', true, true) +
        '<canvas aria-hidden="true"></canvas>' +
        (f.hinweis ? '<div class="hero__badge"><span class="pulse" aria-hidden="true"></span>' + esc(f.hinweis) + '</div>' : '') +
        '</div>';
    } else {
      media = '<div class="hero__scene" data-still="' + key + '"><canvas aria-hidden="true"></canvas></div>';
    }
    var pts = lines(h.punkte);
    return '<section class="hero' + (tr ? ' hero--tropfen' : '') + '"><div class="wrap hero__grid"><div class="hero__text">' +
      '<div class="rise">' + kicker(h.kicker) + '</div>' +
      (tr ? '<h1 class="geist">' + geistTitel(h.titel) + '</h1>' : '<h1 class="rise rise-1">' + esc(h.titel) + '</h1>') +
      '<p class="lead rise rise-2">' + esc(h.text) + '</p>' +
      '<div class="btns rise rise-3"><a class="btn" href="#formular">' + esc(h.button || 'Kontakt') + icon('arrow') + '</a>' +
      '<a class="btn btn--ghost" href="' + telHref(f.telefon) + '">' + icon('phone') + esc(f.telefon) + '</a></div>' +
      (pts.length ? '<ul class="hero__points rise rise-4">' + pts.map(function (p) { return '<li>' + icon('check') + '<span>' + esc(p) + '</span></li>'; }).join('') + '</ul>' : '') +
      (co.story && co.story.aktiv ? '<a class="hero__scroll rise rise-4" href="#ablauf"><i aria-hidden="true"></i>' + esc(co.story.titel) + '</a>' : '') +
      '</div>' + media + '</div></section>';
  }
  /* Startbereich nur mit einem eigenen Foto über die ganze Breite, ohne Ablauf dahinter (hero.startbild, Bühne aus) */
  function heroFoto(co) {
    var h = co.hero || {}, f = co.firma;
    return '<section class="hero hero--foto" id="start">' + startBild(h) +
      '<div class="wrap hero__foto-text">' + kicker(h.kicker) + '<h1>' + esc(h.titel) + '</h1>' +
      (h.text ? '<p class="lead">' + esc(h.text) + '</p>' : '') + heroBtns(h, f) + '</div></section>';
  }
  function altFor(co, src) {
    if (!src) return '';
    var hit = list(co.projekte && co.projekte.liste).filter(function (p) { return p.bild === src; })[0];
    /* sonst Bildbeschrieb aus hero.alt (nach Bildpfad, damit ein neues Bild keinen alten Text bekommt) */
    var alt = co.hero && co.hero.alt && typeof co.hero.alt === 'object' ? co.hero.alt[src] : '';
    return hit ? hit.titel : String(alt || '');
  }

  /* ---------- Laufband ---------- */
  function ticker(co) {
    var w = lines(co.laufband);
    if (!w.length) return '';
    var one = w.map(function (x) { return '<span class="ticker__item">' + esc(x) + '<i class="ticker__sq"></i></span>'; }).join('');
    return '<div class="ticker" aria-hidden="true"><div class="ticker__row">' + one + one + one + one + '</div></div>';
  }

  /* ---------- Scroll-Story ---------- */
  function sceneFor(key) { return W[key === 'haustechnik' ? 'AderaSceneHaustechnik' : 'AderaSceneImmobilien']; }
  function storySteps(key, s) {
    var steps = list(s.schritte);
    if (s.medium !== 'bilder' && s.medium !== 'video') {
      var sc = sceneFor(key), n = sc ? sc.steps : steps.length, out = [];
      for (var i = 0; i < n; i++) out.push(steps[i] || { titel: '', text: '' });
      return out;
    }
    return steps.length ? steps : [{ titel: '', text: '' }];
  }
  /* Bauphasen: wenige Bilder vom gleichen Standort (Idee und Bilder aus «Adera_Website_Bauanimation»).
     Beim Scrollen bildschirmfüllend: das Haus wächst von unten nach oben, am Schluss geht das Gerüst
     von oben nach unten weg. Ohne Bewegung (Systemeinstellung, Druck) stehen die Bilder als Raster da. */
  function phasenOf(s) { return list(s.phasen).filter(function (p) { return p.bild; }); }
  function artOf(p, i, n) {
    var a = p.uebergang;
    if (a === 'unten' || a === 'oben' || a === 'blende' || a === 'licht') return a;
    return i === n - 1 && n > 2 ? 'oben' : 'unten';
  }
  /* Abläufe (story.kapitel): jeder mit eigenen Bildern, Name, Titel und Text */
  function kapitelOf(s) {
    if (Array.isArray(s.kapitel)) return s.kapitel.filter(function (k) { return k && k.aktiv !== false && phasenOf(k).length; });
    return phasenOf(s).length ? [{ name: '', titel: '', text: '', phasen: s.phasen }] : [];
  }
  function kapitelId(i) { return 'ablauf-' + (i + 1); }
  function kapitelName(k, i) { return String(k.name || k.titel || 'Ablauf ' + (i + 1)); }
  /* Übersicht oben: pro Ablauf das fertige Bild, Name und Anzahl Schritte */
  function kapitelWahl(K) {
    return '<nav class="wrap kap" aria-label="Abläufe"><ol class="kap__liste">' + K.map(function (k, i) {
      var p = phasenOf(k), last = p[p.length - 1];
      return '<li><a class="kap__link" href="#' + kapitelId(i) + '">' +
        '<span class="kap__bild"><img src="' + esc(last.bild) + '" alt="" loading="lazy" decoding="async"></span>' +
        '<span class="kap__txt"><b>' + pad(i + 1) + '</b><span>' + esc(kapitelName(k, i)) + '</span><em>' + p.length + ' Schritte' + icon('arrow') + '</em></span></a></li>';
    }).join('') + '</ol></nav>';
  }
  function kapitelBlock(co, s, k, i, K) {
    return '<div class="kap__block" id="' + kapitelId(i) + '">' +
      '<div class="wrap kap__intro"><p class="kicker">Ablauf ' + (i + 1) + ' von ' + K.length + '</p>' +
      '<h3>' + esc(k.titel || kapitelName(k, i)) + '</h3>' + (k.text ? '<p class="lead">' + esc(k.text) + '</p>' : '') + '</div>' +
      phasen(co, k, s, { i: i, K: K }) + '</div>';
  }
  /* Titel in Wörter und Buchstaben zerlegen, damit sie beim Wechsel einzeln einlaufen */
  function zeichen(t) {
    var k = 0;
    return String(t || '').split(/\s+/).filter(Boolean).map(function (w) {
      return '<span class="bau__w">' + Array.from(w).map(function (z) { return '<span class="bau__z" style="--i:' + (k++) + '">' + esc(z) + '</span>'; }).join('') + '</span>';
    }).join(' ');
  }
  /* s: ein Ablauf (Bilder, Hinweis, Thema); story: der ganze Bereich; nav: Nummer und Liste aller Abläufe;
     auftakt: Titel und Buttons auf dem ersten Bild; seite: der Ablauf steht fest hinter der ganzen Seite */
  /* Grosse Fassung (2448 px breit) für grosse und scharfe Bildschirme, falls vorhanden. Sie gilt nur, solange sie
     zum Bild gehört (gleicher Name mit Zusatz): Wird im Admin ein anderes Bild gewählt, fällt sie weg. Handys laden
     immer die normale Fassung. */
  function grossFassung(p) {
    var b = String(p.bild || ''), g = String(p.gross || '');
    if (!g || g.indexOf(b.replace(/\.[a-z0-9]+$/i, '') + '-') !== 0) return '';
    return ' srcset="' + esc(b) + ' 1920w, ' + esc(g) + ' 2448w" sizes="(max-width: 819px) 100vw, (max-aspect-ratio: 3/2) 150vh, 100vw"';
  }
  function phasen(co, s, story, nav, auftakt, seite, startbild) {
    story = story || s;
    /* Film zwischen den Bildern (Ordner mit film.json: aus werkzeuge/ki-medien.js filmteile oder Bilder einer Zeitraffer-Kamera) */
    var film = String(s.film || '').trim().replace(/\/+$/, '');
    /* Hinweis vom Ablauf, freier Text für Bilder und Film (z.B. «Zeitraffer»); mit Film und ohne Hinweis: «Visualisierung» */
    var items = phasenOf(s), n = items.length, note = String(s.hinweis || story.hinweis || '').trim() || (film ? 'Visualisierung' : ''), cta = co.hero && co.hero.button;
    /* Hinweis pro Bild (z.B. das letzte Bild ist ein echtes Foto), sonst der Hinweis vom Ablauf */
    var notes = items.map(function (p) { return String(p.hinweis || '').trim() || note; });
    var notesVerschieden = notes.some(function (t) { return t !== notes[0]; });
    var name = nav ? kapitelName(s, nav.i) : '';
    var thema = s.thema ? ' data-thema="' + esc(s.thema) + '"' : '';
    var wahl = nav && nav.K.length > 1 ? '<div class="bau__kap" role="navigation" aria-label="Abläufe">' + nav.K.map(function (k, j) {
      return '<a href="#' + kapitelId(j) + '"' + (j === nav.i ? ' class="is-on" aria-current="true"' : '') + '>' + esc(kapitelName(k, j)) + '</a>';
    }).join('') + '</div>' : '';
    return '<div class="bau' + (auftakt ? ' bau--auftakt' : '') + (seite ? ' bau--seite' : '') + '" data-adera-bauablauf role="group" aria-label="' + esc((name ? 'Ablauf ' + name : String(s.name || '').trim() || 'Bauablauf') + ' in ' + n + ' Bildern') + '" style="--n:' + n + '"' +
      (film ? ' data-film="' + esc(film) + '"' : '') + '>' +
      '<div class="bau__buehne">' + wahl + '<div class="bau__kamera">' +
      items.map(function (p, i) {
        /* Im Startbereich nur das erste Bild sofort (mit eigenem Startbild hat dieses den Vorrang), ohne Startbild die
           ersten zwei. Alle anderen lädt initPhasen erst nach der Seite und wenn der Ablauf in die Nähe kommt (data-src):
           in der festen Bühne gelten sonst alle Bilder als sichtbar und laden sofort mit. */
        var spaeter = !((auftakt || seite) && (startbild ? i === 0 : i < 2));
        var laden = spaeter ? 'lazy' : (startbild ? 'eager" fetchpriority="low' : (i ? 'eager' : 'eager" fetchpriority="high'));
        var gf = grossFassung(p);
        /* Bild, das im Ablauf wiederkommt (z.B. «Verkauft» = Bild 1): im Raster ohne Bewegung nur einmal (site.css) */
        var wieder = items.slice(0, i).some(function (q) { return String(q.bild || '') === String(p.bild || ''); });
        return '<figure class="bau__bild" data-art="' + (i ? artOf(p, i, n) : 'start') + '"' + (wieder ? ' data-wieder' : '') + '>' +
          '<img ' + (spaeter ? 'data-' : '') + 'src="' + esc(p.bild) + '"' + (spaeter ? gf.replace(' srcset=', ' data-srcset=') : gf) +
          ' alt="' + esc(p.alt || p.titel || '') + '" loading="' + laden + '" decoding="async">' +
          (notes[i] ? '<span class="bau__tag">' + esc(notes[i]) + '</span>' : '') +
          '<figcaption><b>' + pad(i + 1) + '</b> ' + esc(p.titel || '') + (p.text ? '<span>' + esc(p.text) + '</span>' : '') + '</figcaption></figure>';
      }).join('') +
      '<canvas class="bau__gl" aria-hidden="true"></canvas>' +
      (film ? '<canvas class="bau__film" aria-hidden="true"></canvas>' : '') +
      '</div>' + (auftakt || '') +
      (notes.some(Boolean) ? '<span class="bau__hinweis"' + (notesVerschieden ? ' data-hinweise="' + esc(JSON.stringify(notes)) + '"' : '') +
        (notes[0] ? '' : ' hidden') + '>' + esc(notes[0]) + '</span>' : '') +
      '<div class="bau__info">' +
      '<div class="bau__nr" aria-hidden="true"><span class="bau__ziffern">' + items.map(function (p, i) { return '<b class="bau__ziffer">' + zeichen(pad(i + 1)) + '</b>'; }).join('') + '</span><span class="bau__von">/ ' + pad(n) + '</span></div>' +
      '<div class="bau__phasen">' + items.map(function (p, i) {
        var hn = auftakt || seite ? 'h2' : 'h3';
        return '<article class="bau__phase" aria-hidden="true"><' + hn + ' aria-label="' + esc(p.titel || '') + '"><span aria-hidden="true">' + zeichen(p.titel) + '</span></' + hn + '>' +
          (p.text ? '<p>' + esc(p.text) + '</p>' : '') +
          (i === n - 1 && n > 1 && cta ? '<a class="btn" href="#formular"' + thema + '>' + esc(cta) + icon('arrow') + '</a>' : '') + '</article>';
      }).join('') + '</div>' +
      '<div class="bau__leiste">' + items.map(function (p, i) {
        return '<button type="button" data-bau-ziel="' + i + '" aria-label="Bild ' + (i + 1) + ': ' + esc(p.titel || '') + '"><i><span></span></i><em>' + esc(p.titel || '') + '</em></button>';
      }).join('') + '</div>' +
      '</div></div></div>';
  }
  function story(key, co) {
    var s = co.story || {};
    if (!s.aktiv) return '';
    var intro = '<div class="wrap story__intro">' + kicker(s.kicker) + '<h2>' + esc(s.titel) + '</h2>' + (s.text ? '<p class="lead">' + esc(s.text) + '</p>' : '') + '</div>';
    var hk = heroKapitel(co);
    var K = s.medium === 'phasen' ? kapitelOf(s).filter(function (k) { return k !== hk; }) : [];
    if (hk && !K.length) return '';
    if (K.length === 1) return '<section class="story story--phasen" id="ablauf">' + intro + phasen(co, K[0], s) + '</section>';
    if (K.length > 1) return '<section class="story story--phasen story--kapitel" id="ablauf">' + intro + kapitelWahl(K) +
      K.map(function (k, i) { return kapitelBlock(co, s, k, i, K); }).join('') + '</section>';
    var steps = storySteps(key, s), n = steps.length;
    return '<section class="story story--' + key + '" id="ablauf" data-story="' + key + '">' + intro +
      '<div class="story__track" data-story-track style="--n:' + n + '">' +
      '<div class="story__stage" data-story-stage>' +
      '<canvas class="story__canvas" aria-hidden="true"></canvas>' +
      '<div class="story__labels" data-story-labels aria-hidden="true"></div>' +
      '<div class="story__cards">' + steps.map(function (x, i) {
        return '<article class="story-card" data-story-card><div class="story-card__num"><b>' + pad(i + 1) + '</b>/ ' + pad(n) + '</div>' +
          '<h3>' + esc(x.titel) + '</h3>' + (x.text ? '<p>' + esc(x.text) + '</p>' : '') + '</article>';
      }).join('') + '</div>' +
      '<div class="story__rail"><div class="story__line"><span data-story-bar></span></div><div class="story__dots">' + steps.map(function (x, i) {
        return '<button type="button" data-story-dot="' + i + '" aria-label="Schritt ' + (i + 1) + ': ' + esc(x.titel) + '"><i></i><span>' + esc(x.titel) + '</span></button>';
      }).join('') + '</div></div>' +
      (s.schlussbild && s.medium !== 'bilder' && s.medium !== 'video' ? '<figure class="story__real" aria-hidden="true">' + pic(s.schlussbild, '', '(max-width: 819px) 80vw, 40vw', false, true) +
        '<figcaption>' + icon('check') + esc(s.schlussText || altFor(co, s.schlussbild) || '') + '</figcaption></figure>' : '') +
      (s.hinweis ? '<p class="story__note">' + esc(s.hinweis) + '</p>' : '') +
      '<a class="story__skip" href="#angebot">Überspringen</a>' +
      '</div></div></section>';
  }

  /* ---------- 3D-Objekt (Immobilien) ---------- */
  function zahl(v) { var n = parseFloat(String(v == null ? '' : v).replace(/'/g, '').replace(',', '.')); return isFinite(n) ? n : 0; }
  function zimmerText(z) { var s = String(z == null ? '' : z).trim(); return s.replace(/^(\d+)[.,]5$/, '$1½'); }
  function m2(v) { var n = zahl(v); return n > 0 ? String(Math.round(n * 10) / 10).replace('.', ',') + ' m²' : ''; }
  function statusOf(w) { var s = String(w.status || '').toLowerCase(); return s === 'reserviert' || s === 'vergeben' ? s : 'frei'; }
  function statusText(k, art) { return k === 'frei' ? 'Frei' : k === 'reserviert' ? 'Reserviert' : art === 'kauf' ? 'Verkauft' : 'Vermietet'; }
  function objektDaten(O) {
    var voll = clamp(Math.round(zahl(O.geschosse) || 4), 1, 10), att = !!O.attika, namen = [];
    for (var i = 0; i < voll; i++) namen.push(i === 0 ? 'EG' : i + '. OG');
    if (att) namen.push('Attika');
    var whg = list(O.wohnungen).filter(function (w) { return w && String(w.nr || '').trim(); }).map(function (w) {
      return { nr: String(w.nr).trim(), g: clamp(Math.round(zahl(w.geschoss)), 0, namen.length - 1), fl: zahl(w.flaeche), w: w, st: statusOf(w) };
    });
    return { B: clamp(zahl(O.breite) || 26, 12, 60), T: clamp(zahl(O.tiefe) || 13, 9, 30), attika: att, namen: namen, whg: whg, art: O.art === 'kauf' ? 'kauf' : 'miete' };
  }
  function objekt3d(co) {
    var O = co.objekt3d || {};
    if (!O.aktiv) return '';
    var d = objektDaten(O);
    if (!d.whg.length) return '';
    var frei = function (g) { return d.whg.filter(function (x) { return x.g === g && x.st === 'frei'; }).length; };
    var hatG = function (g) { return d.whg.some(function (x) { return x.g === g; }); };
    var hinweis = [O.hinweis || 'Visualisierung'].concat(O.beispiel ? ['Beispiel, keine echten Wohnungen'] : []).join(' · ');
    var preis = d.whg.some(function (x) { return String(x.w.preis || '').trim(); });
    var geschosse = d.namen.map(function (nm, g) { return g; }).reverse().filter(hatG).map(function (g) {
      var f = frei(g);
      return '<button type="button" data-h3d-g="' + g + '" aria-pressed="false"><b>' + esc(d.namen[g]) + '</b><small>' + (f ? f + ' frei' : 'nichts frei') + '</small></button>';
    }).join('');
    var pins = d.whg.map(function (x, i) {
      var w = x.w, z = zimmerText(w.zimmer);
      return '<button type="button" class="h3d__pin is-weg is-' + x.st + '" data-h3d-w="' + i + '" aria-label="' + esc('Wohnung ' + x.nr + (z ? ', ' + z + ' Zimmer' : '') + ', ' + statusText(x.st, d.art)) + '">' +
        '<b>' + esc(x.nr) + '</b>' + (z ? '<span>' + esc(z) + ' Zi.</span>' : '') + '</button>';
    }).join('');
    var rows = d.whg.map(function (x, i) {
      var w = x.w;
      return '<tr data-status="' + x.st + '"><th scope="row">' + esc(x.nr) + '</th>' +
        '<td data-l="Geschoss">' + esc(d.namen[x.g]) + '</td>' +
        '<td data-l="Zimmer">' + esc(zimmerText(w.zimmer)) + '</td>' +
        '<td data-l="Wohnfläche">' + esc(m2(w.flaeche)) + '</td>' +
        '<td data-l="' + esc(w.aussenArt || 'Aussen') + '">' + esc(m2(w.aussen)) + '</td>' +
        (preis ? '<td data-l="' + (d.art === 'kauf' ? 'Preis' : 'Miete') + '">' + esc(w.preis || '') + '</td>' : '') +
        '<td data-l="Status"><span class="wst is-' + x.st + '"><i></i>' + statusText(x.st, d.art) + '</span></td>' +
        '<td class="wtab__go"><button type="button" class="btn btn--sm btn--ghost" data-h3d-zeige="' + i + '">Im Modell zeigen</button></td></tr>';
    }).join('');
    var legende = ['frei', 'reserviert', 'vergeben'].map(function (k) { return '<li><i class="is-' + k + '"></i>' + statusText(k, d.art) + '</li>'; }).join('');
    return '<section class="sec h3d-sec" id="wohnungen"><div class="wrap">' + head(O) + '</div>' +
      '<div class="h3d" data-haus3d data-ansicht="haus" role="region" aria-label="' + esc('3D-Modell: ' + (O.titel || 'Wohnungen')) + '">' +
      '<div class="h3d__buehne" data-h3d-buehne tabindex="0" aria-label="3D-Modell. Mit den Pfeiltasten drehen."><div class="h3d__laden"><span>3D-Modell wird geladen</span></div></div>' +
      '<div class="h3d__oben"><div class="h3d__tabs" role="group" aria-label="Ansicht">' +
      '<button type="button" data-h3d-ansicht="haus" aria-pressed="true">Wohnungen</button>' +
      '<button type="button" data-h3d-ansicht="dach" aria-pressed="false">' + (d.attika ? 'Dachterrasse' : 'Dach') + '</button>' +
      '<button type="button" data-h3d-ansicht="umgebung" aria-pressed="false">Umgebung</button></div>' +
      '<p class="h3d__badge">' + esc(hinweis) + '</p></div>' +
      '<div class="h3d__geschosse" role="group" aria-label="Geschoss wählen">' + geschosse +
      '<button type="button" class="h3d__alle" data-h3d-g="-1" aria-pressed="true"><b>Ganzes Haus</b></button></div>' +
      '<div class="h3d__pins">' + pins + '</div>' +
      '<div class="h3d__karte" data-h3d-karte role="region" aria-live="polite" hidden></div>' +
      '<div class="h3d__fuss"><ul class="h3d__legende" aria-label="Legende">' + legende + '</ul><p class="h3d__tipp">Ziehen zum Drehen</p></div>' +
      '<p class="h3d__fehler" hidden>Das 3D-Modell kann auf diesem Gerät nicht angezeigt werden. Alle Wohnungen finden Sie in der Liste.</p>' +
      '</div>' +
      '<div class="wrap h3d-liste"><div class="h3d-liste__kopf"><h3>Alle Wohnungen</h3>' +
      '<label class="h3d-liste__filter"><input type="checkbox" data-h3d-frei> Nur freie Wohnungen</label></div>' +
      '<table class="wtab"><caption class="sr">Wohnungen im Überblick</caption><thead><tr><th scope="col">Wohnung</th><th scope="col">Geschoss</th><th scope="col">Zimmer</th><th scope="col">Wohnfläche</th><th scope="col">Aussen</th>' +
      (preis ? '<th scope="col">' + (d.art === 'kauf' ? 'Preis' : 'Miete') + '</th>' : '') + '<th scope="col">Status</th><th scope="col"><span class="sr">Im Modell</span></th></tr></thead><tbody>' + rows + '</tbody></table>' +
      '<p class="h3d-liste__note">' + esc(O.vorbehalt || 'Das Modell ist vereinfacht und nicht massstäblich. Verbindlich sind die Pläne und der Vertrag.') + '</p></div></section>';
  }

  /* ---------- Zahlen (beide Firmen) ---------- */
  /* Grosse Zahlen mit Bezeichnung, darunter der Hinweis, was sie umfassen. Steht im Feld nur eine Zahl,
     zählt sie beim ersten Anschauen von 0 hoch (initZahlen). Screenreader lesen die Zahl aus .sr. */
  function zahlen(co) {
    var Z = co.zahlen || {};
    var items = list(Z.liste).filter(function (x) { return String(x.wert || '').trim(); });
    if (!Z.aktiv || !items.length) return '';
    var t = String(Z.titel || '').trim();
    return '<section class="sec zahlen" id="zahlen" ' + (t ? 'aria-labelledby="zahlen-titel"' : 'aria-label="Zahlen"') + '><div class="wrap">' + kicker(Z.kicker) +
      (t ? '<h2 class="zahlen__titel" id="zahlen-titel">' + esc(t) + '</h2>' : '') +
      '<ul class="zahlen__liste" data-n="' + items.length + '">' + items.map(function (x) {
        var w = String(x.wert).trim();
        return '<li class="zahl"><p class="zahl__wert"><span aria-hidden="true" data-zahl="' + esc(w) + '">' + esc(w) + '</span><span class="sr">' + esc(w) + '</span></p>' +
          '<div class="zahl__info">' + (x.titel ? '<p class="zahl__titel">' + esc(x.titel) + '</p>' : '') +
          (x.text ? '<p class="zahl__text">' + esc(x.text) + '</p>' : '') + '</div></li>';
      }).join('') + '</ul>' +
      (String(Z.hinweis || '').trim() ? '<p class="zahlen__hinweis">' + esc(Z.hinweis) + '</p>' : '') +
      '</div></section>';
  }

  /* ---------- Angebot ---------- */
  /* Mit Fotos (Haustechnik): links ein grosses Bild, das beim Scrollen mit der Leistung wechselt (initLeist), rechts die
     nummerierte Liste. Am Handy steht das Foto bei jeder Leistung. Ohne Foto stehen dort vier Planblätter im Stil der
     eigenen Pläne (planBlaetter, initPlanBlaetter).
     Ohne Fotos (Immobilien): Legende wie auf einem Plan, Felder mit Nummer. Mit Film in einer Karte: die Karten wie bisher. */
  var LEIST_SIZES = '(max-width: 900px) 92vw, (max-width: 1400px) 46vw, 640px';
  /* Vier Planblätter für die Karte «Planung» (Haustechnik): Grundriss, Sanitär, Heizung, Lüftung.
     Gezeichnet wie die Pläne von Adera Partner: Plankopf mit Logo, Legende «Bezeichnung Medium» mit den eigenen Farben,
     Symbole nach SIA 410, Strangschema mit Belastungswerten (LU). Beispiele ohne Massstab, ohne Kunden, ohne fremde Marken.
     Blatt 640 × 480, Zeichenfläche bis y 368, darunter Legende und Plankopf. */
  /* Vier Planblätter für die Karte «Planung» (Haustechnik): Grundriss, Sanitär, Heizung, Lüftung.
     Gezeichnet wie die Pläne von Adera Partner: Plankopf mit Logo, Legende «Bezeichnung Medium» mit den eigenen Farben,
     Symbole nach SIA 410, Strangschema mit Belastungswerten (LU). Beispiele ohne Massstab, ohne Kunden, ohne fremde Marken.
     Blatt 640 × 480, Zeichenfläche bis y 368, darunter Legende und Plankopf. */
  function planBlaetter() {
    var r1 = function (v) { return Math.round(v * 100) / 100; };
    var st = function (t) { return ' style="--d:' + r1(t) + 's"'; };
    /* gezeichnete Leitung (zeichnet sich ab --d), Linie mit Strich (blendet ein), Form (blendet ein) */
    function L(cls, d, t) { return '<path class="z ' + cls + '" d="' + d + '" pathLength="1"' + st(t) + '/>'; }
    function S(cls, d, t) { return '<path class="s ' + cls + '" d="' + d + '"' + st(t) + '/>'; }
    function F(cls, d, t) { return '<path class="f ' + cls + '" d="' + d + '"' + st(t) + '/>'; }
    function K(cls, x, y, r, t) { return '<circle class="f ' + cls + '" cx="' + r1(x) + '" cy="' + r1(y) + '" r="' + r + '"' + st(t) + '/>'; }
    function T(x, y, s, cls, t, anker) {
      return '<text class="f pz-t' + (cls ? ' ' + cls : '') + '" x="' + r1(x) + '" y="' + r1(y) + '"' + (anker ? ' text-anchor="' + anker + '"' : '') + st(t) + '>' + s + '</text>';
    }
    /* Leitung nach Medium: ausgezogene Medien zeichnen sich ab, gestrichelte blenden ein */
    var STRICH = { pwcn: 1, pwh: 1, pwhc: 1, hrl: 1, msr: 1 };
    function Ltg(m, d, t) { var k = m.split(' '), cls = 'm-' + k[0] + (k[1] ? ' ' + k.slice(1).join(' ') : ''); return STRICH[k[0]] ? S(cls, d, t) : L(cls, d, t); }
    /* waagrechte Leitung ab dem aktuellen Punkt mit Brücken über senkrechte Leitungen (ohne Anfangspunkt) */
    function bruecken(xa, xb, kreuz) {
      var r = 3.4, dir = xb > xa ? 1 : -1, d = '';
      (kreuz || []).slice().sort(function (a, b) { return dir * (a - b); }).forEach(function (x) {
        d += 'H' + (x - dir * r) + 'a' + r + ' ' + r + ' 0 0 ' + (dir > 0 ? 1 : 0) + ' ' + (2 * dir * r) + ' 0';
      });
      return d + 'H' + xb;
    }
    /* Schraffur 45° in einem Rechteck */
    function schraffur(x0, y0, x1, y1, s) {
      var d = '', w = x1 - x0, h = y1 - y0;
      for (var u = s; u < w + h; u += s) {
        var xa = Math.max(0, u - h), xb = Math.min(w, u);
        d += 'M' + r1(x0 + xa) + ' ' + r1(y0 + u - xa) + 'L' + r1(x0 + xb) + ' ' + r1(y0 + u - xb);
      }
      return d;
    }
    /* Positionsnummer: Kreis mit Zahl, wie in den Plänen */
    function N(x, y, n, t) { return '<g class="f pz-nr"' + st(t) + '><circle cx="' + x + '" cy="' + y + '" r="5.2"/><text x="' + x + '" y="' + r1(y + 2.3) + '" text-anchor="middle">' + n + '</text></g>'; }
    /* Beschriftung im Kasten (x, y oben links), Hinweislinie */
    function schild(x, y, w, zeilen, t, kopf) {
      var h = zeilen.length * 8.2 + 3.4, s = F('pz-schild', 'M' + x + ' ' + y + 'h' + w + 'v' + r1(h) + 'h' + (-w) + 'z', t);
      zeilen.forEach(function (z, i) { s += T(x + 3, y + 8.3 + i * 8.2, z, i === 0 && kopf ? 'pz-s pz-s-kopf' : 'pz-s', t); });
      return s;
    }
    function leit(d, t) { return F('pz-leit', d, t); }
    /* Bezeichnung des Mediums als Fahne wie in der Legende */
    function flagge(x, y, code, t) {
      var w = code.length > 3 ? 23 : 17;
      return F('pz-flagge', 'M' + x + ' ' + r1(y - 4.6) + 'h' + w + 'l4.6 4.6l-4.6 4.6h' + (-w) + 'z', t) + T(x + 2.2, y + 2, code, 'pz-code-k', t);
    }
    /* Belastungswert an der Steigleitung: Kasten in der Farbe des Mediums */
    function lu(x, y, text, med, t, w) { w = w || 52; return F('pz-lu-k pz-lu-' + med, 'M' + x + ' ' + y + 'h' + w + 'v10h' + (-w) + 'z', t) + T(x + w / 2, y + 7.2, text, 'pz-lu-t pz-lu-' + med, t, 'middle'); }

    /* ---------- Symbole nach SIA 410 ---------- */
    /* zwei Dreiecke Spitze an Spitze; o = 'h' auf waagrechter, 'v' auf senkrechter Leitung */
    function fliege(x, y, o) {
      var a = 5, b = 4.2;
      return o === 'v' ? 'M' + r1(x - b) + ' ' + (y - a) + 'H' + r1(x + b) + 'L' + r1(x - b) + ' ' + (y + a) + 'H' + r1(x + b) + 'Z'
        : 'M' + (x - a) + ' ' + r1(y - b) + 'V' + r1(y + b) + 'L' + (x + a) + ' ' + r1(y - b) + 'V' + r1(y + b) + 'Z';
    }
    function absperr(x, y, o, t) { return F('pz-sym', fliege(x, y, o), t) + K('pz-voll', x, y, 1.7, t); }
    function kugelhahn(x, y, o, t) { return F('pz-sym', fliege(x, y, o), t) + K('pz-sym', x, y, 1.9, t); }
    /* Rückschlagventil: Absperrorgan mit Pfeil in Fliessrichtung (k = 1 nach rechts/unten, -1 nach links/oben) */
    function rueckschlag(x, y, o, k, t) {
      var p = o === 'v' ? 'M' + (x + 7.5) + ' ' + (y - 5) + 'V' + (y + 5) + 'M' + (x + 7.5) + ' ' + (y + 5 * k) + 'l-1.6 ' + (-2.6 * k) + 'M' + (x + 7.5) + ' ' + (y + 5 * k) + 'l1.6 ' + (-2.6 * k)
        : 'M' + (x - 5) + ' ' + (y - 7.5) + 'H' + (x + 5) + 'M' + (x + 5 * k) + ' ' + (y - 7.5) + 'l' + (-2.6 * k) + ' -1.6M' + (x + 5 * k) + ' ' + (y - 7.5) + 'l' + (-2.6 * k) + ' 1.6';
      return F('pz-sym', fliege(x, y, o), t) + F('pz-linie', p, t);
    }
    /* Dreiweg-Absperrorgan; port = dritter Anschluss 'u' oder 'd'; antrieb: Motor oben */
    function dreiweg(x, y, port, antrieb, t) {
      var k = port === 'u' ? -1 : 1;
      var d = 'M' + (x - 5) + ' ' + r1(y - 4.2) + 'V' + r1(y + 4.2) + 'L' + x + ' ' + y + 'Z M' + (x + 5) + ' ' + r1(y - 4.2) + 'V' + r1(y + 4.2) + 'L' + x + ' ' + y + 'Z M' +
        r1(x - 4.2) + ' ' + (y + 5 * k) + 'H' + r1(x + 4.2) + 'L' + x + ' ' + y + 'Z';
      var s = F('pz-sym', d, t);
      if (antrieb) s += F('pz-linie', 'M' + x + ' ' + (y - 4) + 'V' + (y - 9), t) + F('pz-sym', 'M' + (x - 4.5) + ' ' + (y - 18) + 'h9v9h-9z', t) + T(x, y - 11.2, 'M', 'pz-mini', t, 'middle');
      return s;
    }
    /* Pumpe: Kreis, Dreieck mit der Grundlinie auf dem Durchmesser, Spitze in Fliessrichtung */
    function pumpe(x, y, dir, t) {
      var r = 6.5, d = {
        r: 'M' + x + ' ' + (y - r) + 'L' + (x + r) + ' ' + y + 'L' + x + ' ' + (y + r) + 'Z', l: 'M' + x + ' ' + (y - r) + 'L' + (x - r) + ' ' + y + 'L' + x + ' ' + (y + r) + 'Z',
        u: 'M' + (x - r) + ' ' + y + 'L' + x + ' ' + (y - r) + 'L' + (x + r) + ' ' + y + 'Z', d: 'M' + (x - r) + ' ' + y + 'L' + x + ' ' + (y + r) + 'L' + (x + r) + ' ' + y + 'Z'
      }[dir];
      return K('pz-sym', x, y, r, t) + F('pz-linie', d, t);
    }
    /* Kasten auf der Leitung: Wasserzähler (eine Diagonale), Druckreduzierventil (Kreuz), Filter (Trennstrich) */
    function kasten(x, y, o, art, t) {
      var w = o === 'v' ? 8 : 13, h = o === 'v' ? 13 : 8, x0 = x - w / 2, y0 = y - h / 2;
      var z = art === 'wz' ? 'M' + x0 + ' ' + y0 + 'L' + (x0 + w) + ' ' + (y0 + h)
        : art === 'drv' ? 'M' + x0 + ' ' + y0 + 'L' + (x0 + w) + ' ' + (y0 + h) + 'M' + (x0 + w) + ' ' + y0 + 'L' + x0 + ' ' + (y0 + h)
        : (o === 'v' ? 'M' + x0 + ' ' + y + 'h' + w : 'M' + x + ' ' + y0 + 'v' + h);
      return F('pz-sym', 'M' + x0 + ' ' + y0 + 'h' + w + 'v' + h + 'h' + (-w) + 'z', t) + F('pz-linie', z, t);
    }
    /* Sicherheitsventil mit Federbelastung, als Eckventil: Zulauf von unten, Abblasen nach links */
    function siv(x, y, t) {
      return F('pz-sym', 'M' + (x - 4) + ' ' + (y + 7) + 'H' + (x + 4) + 'L' + x + ' ' + y + 'Z M' + (x - 7) + ' ' + (y - 4) + 'V' + (y + 4) + 'L' + x + ' ' + y + 'Z', t) +
        K('pz-voll', x, y, 1.6, t) + F('pz-linie', 'M' + x + ' ' + y + 'V' + (y - 4) + 'l2.6 -1.2l-5.2 -1.8l5.2 -1.8l-5.2 -1.8l2.6 -1.2 M' + (x - 7) + ' ' + y + 'H' + (x - 12) + 'V' + (y + 6), t);
    }
    /* Sicherheitsventil durchgehend auf senkrechter Leitung, Feder seitlich */
    function sivV(x, y, t) {
      return F('pz-sym', fliege(x, y, 'v'), t) + K('pz-voll', x, y, 1.6, t) +
        F('pz-linie', 'M' + x + ' ' + y + 'H' + (x - 4.5) + 'l-1.2 2.6l-1.8 -5.2l-1.8 5.2l-1.8 -5.2l-1.2 2.6', t);
    }
    /* Ausdehnungsgefäss: Kreis mit Membran, von unten angeschlossen */
    function mag(x, yRohr, t) {
      var cy = yRohr - 28;
      return Ltg('hrl', 'M' + x + ' ' + yRohr + 'V' + (cy + 11), t) + K('pz-sym', x, cy, 11, t) +
        F('pz-linie', 'M' + (x - 11) + ' ' + cy + 'H' + (x + 11) + 'M' + (x - 4.5) + ' ' + cy + 'a4.5 4.5 0 0 1 9 0', t);
    }
    /* Messfühler Temperatur: Punkt am Ende eines Stiels */
    function fuehler(x, y, dx, dy, t) { return F('pz-linie', 'M' + x + ' ' + y + 'l' + dx + ' ' + dy, t) + K('pz-voll', x + dx, y + dy, 1.8, t); }
    /* Schwingungsdämpfer: Welle anstelle eines Rohrstücks */
    function welle(x, y, cls, t) { return L(cls, 'M' + x + ' ' + y + 'q2 -3.2 4 0t4 0t4 0', t); }
    /* Wand im Schnitt, schraffiert */
    function wand(x, y0, y1, t) { return F('pz-wand', 'M' + x + ' ' + y0 + 'V' + y1 + 'M' + (x + 10) + ' ' + y0 + 'V' + y1, t) + F('pz-schraff', schraffur(x, y0, x + 10, y1, 6), t); }
    /* Steigleitung im Grundriss: Kreis mit Kreuz in der Farbe des Mediums */
    function steig(m, x, y, t) { return K('pz-steig m-' + m, x, y, 3.4, t) + F('m-' + m + ' pz-kreuz', 'M' + (x - 3.4) + ' ' + y + 'H' + (x + 3.4) + 'M' + x + ' ' + (y - 3.4) + 'V' + (y + 3.4), t); }
    /* Entnahmestelle: kleiner Kreis, untere Hälfte in der Farbe der Leitung */
    function zapf(x, y, med, t) { return K('pz-sym pz-zapf', x, y, 2.2, t) + F('pz-' + med + '-f', 'M' + (x - 2.2) + ' ' + y + 'a2.2 2.2 0 0 0 4.4 0Z', t); }
    /* Auslaufventil (Schlauchventil): Kreis, Handrad oben, Auslauf schräg nach unten */
    function auslauf(x, y, t) {
      return K('pz-sym', x, y, 4.2, t) + K('pz-sym', x, y - 7.4, 1.5, t) + F('pz-linie', 'M' + x + ' ' + (y - 4.2) + 'V' + (y - 5.9) + 'M' + (x + 2.4) + ' ' + (y + 3.4) + 'l4 4m0 0l-2.6 .1m2.6 -.1l-.1 -2.6', t);
    }
    /* Luft: Ventilator, Filter, Schalldämpfer, Wetterschutzgitter, Pfeil */
    function luefter(x, y, dir, t) {
      var k = dir === 'l' ? -1 : 1;
      return K('pz-sym', x, y, 13, t) + F('pz-linie', 'M' + (x - k * 10) + ' ' + (y - 8) + 'L' + (x + k * 11.5) + ' ' + (y - 3) + 'M' + (x - k * 10) + ' ' + (y + 8) + 'L' + (x + k * 11.5) + ' ' + (y + 3), t);
    }
    function filter(x, y, dir, t) {
      var k = dir === 'l' ? -1 : 1;
      return F('pz-sym', 'M' + (x - 9) + ' ' + (y - 17) + 'h18v34h-18z', t) + F('pz-linie', 'M' + (x - k * 5) + ' ' + (y - 13) + 'L' + (x + k * 5) + ' ' + y + 'L' + (x - k * 5) + ' ' + (y + 13), t);
    }
    function daempfer(x, y, t) {
      return F('pz-sym', 'M' + x + ' ' + (y - 10) + 'h32v20h-32z', t) +
        F('pz-linie', 'M' + (x + 8) + ' ' + (y - 10) + 'v8M' + (x + 24) + ' ' + (y - 10) + 'v8M' + (x + 16) + ' ' + (y + 10) + 'v-8', t);
    }
    function gitter(x, y, t) {
      return F('pz-sym', 'M' + x + ' ' + (y - 16) + 'h12v32h-12z', t) + F('pz-linie', 'M' + (x + 2) + ' ' + (y - 5) + 'l8 -8M' + (x + 2) + ' ' + (y + 5) + 'l8 -8M' + (x + 2) + ' ' + (y + 15) + 'l8 -8', t);
    }
    function pfeil(x, y, dir, m, t) {
      var k = dir === 'l' ? -1 : 1, b = x - k * 40;
      return F('pz-pfeil m-' + m + '-p', 'M' + b + ' ' + (y - 6) + 'H' + (x - k * 14) + 'V' + (y - 12) + 'L' + x + ' ' + y + 'L' + (x - k * 14) + ' ' + (y + 12) + 'V' + (y + 6) + 'H' + b + 'Z', t);
    }
    /* Luftkanal wie in der Legende: zwei Linien in der Farbe der Luftart, Mittellinie gestrichelt */
    function kanal(m, d, t) { return L('m-' + m + ' pz-kanal-a', d, t) + L('pz-kanal-i', d, t) + S('pz-mitte', d, t + 0.4); }

    /* ---------- Legende «Bezeichnung Medium» und Positionen ---------- */
    var MED = {
      pwcn: ['PWC', 'Kaltwasser Netzdruck'], pwc: ['PWC', 'Kaltwasser'], pwh: ['PWH', 'Warmwasser'], pwhc: ['PWH-C', 'Zirkulation'],
      was: ['WAS', 'Schmutzabwasser'], hvl: ['HVL', 'Heizung Vorlauf'], hrl: ['HRL', 'Heizung Rücklauf'], msr: ['MSR', 'Regelung'],
      aul: ['AUL', 'Aussenluft'], zul: ['ZUL', 'Zuluft'], abl: ['ABL', 'Abluft'], fol: ['FOL', 'Fortluft']
    };
    var LUFT = { aul: 1, zul: 1, abl: 1, fol: 1 };
    function legende(medien, pos) {
      var s = T(18, 378.8, 'HAUSTECHNIK LEGENDE', 'pz-l-titel', 0.05) + F('pz-kopf', 'M12 383H404', 0.05), i = 0;
      function platz() { var sp = Math.floor(i / 5), z = i % 5; i++; return [18 + sp * 128, 396 + z * 14.2]; }
      medien.forEach(function (m) {
        var p = platz(), x = p[0], y = p[1], c = MED[m], lx = x + 29, d = 'M' + lx + ' ' + r1(y - 2.4) + 'h17';
        s += flagge(x, y - 2.4, c[0], 0.1);
        s += LUFT[m] ? F('m-' + m, 'M' + lx + ' ' + r1(y - 5.4) + 'h17M' + lx + ' ' + r1(y + 0.6) + 'h17', 0.1) + F('pz-mitte', d, 0.1)
          : '<path class="f m-' + m + ' pz-muster" d="' + d + '"' + st(0.1) + '/>';
        s += F('pz-linie', 'M' + (lx + 18.6) + ' ' + r1(y + 1.2) + 'l2 -7.2', 0.1) + T(lx + 25, y, c[1], 'pz-l-text', 0.1);
      });
      pos.forEach(function (txt, k) { var p = platz(); s += N(p[0] + 5, r1(p[1] - 2.4), k + 1, 0.1) + T(p[0] + 14, p[1], txt, 'pz-l-text', 0.1); });
      return s;
    }
    /* ---------- Plankopf wie auf den Plänen: Band, Logo, Felder, Bezeichnung ---------- */
    var LOGO = typeof MARK === 'string' ? MARK.replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '') : '';
    function kopf(o) {
      var s = F('pz-cyan', 'M404 368H628V374H404Z', 0) +
        F('pz-kopf', 'M404 368V468M404 412H628M532 374V412M532 386.7H628M532 399.3H628M404 430H628M404 449H628', 0);
      if (LOGO) s += '<svg class="f pz-logo" x="412" y="379" width="100" height="19.56" viewBox="0 0 346.22 67.73"' + st(0) + '>' + LOGO + '</svg>';
      s += T(512, 404.4, 'PARTNER GmbH', 'pz-k-partner', 0, 'end') + T(412, 409.8, 'Sanitär • Lüftung • Heizung • Planung', 'pz-k-claim', 0);
      s += T(537, 383, 'Plan-Nr. ' + o.nr, 'pz-k-feld', 0) + T(537, 395.6, 'Mst. o. M.', 'pz-k-feld', 0) + T(537, 408.2, 'Rev. A', 'pz-k-feld', 0);
      s += T(410, 425.4, o.name, 'pz-k-name', 0) + T(410, 443, o.projekt, 'pz-k-projekt', 0) + T(410, 462, o.status, 'pz-k-status', 0);
      return s;
    }

    /* ================= A-01: Ausführungsplan Untergeschoss (Grundriss) ================= */
    function grundriss() {
      var s = '';
      /* Beton: Aussenwände und Lichtschächte, schraffiert. Mauerwerk innen grau. */
      s += F('pz-beton', 'M24 20H612V312H24Z M36 32V300H600V32Z', 0.05);
      [[24, 20, 612, 32], [24, 300, 612, 312], [24, 32, 36, 300], [600, 32, 612, 300], [258, 312, 264, 350], [380, 312, 386, 350], [318, 312, 326, 344], [264, 344, 380, 350]]
        .forEach(function (r) { s += F('pz-schraff', schraffur(r[0], r[1], r[2], r[3], 4), 0.05); });
      s += F('pz-beton', 'M258 312V350H386V312 M264 312V344H318V312 M326 312V344H380V312', 0.05);
      s += F('pz-mauer', 'M396 32H402V92H396Z M396 128H402V300H396Z M402 150H424V156H402Z M460 150H600V156H460Z', 0.05);
      /* Türen und Treppe */
      s += F('pz-linie', 'M402 92H438 M424 156V192', 0.1) + F('pz-linie-d', 'M438 92A36 36 0 0 1 402 128 M424 192A36 36 0 0 0 460 156', 0.1);
      var tr = 'M470 36V84H596'; for (var i = 1; i <= 12; i++) tr += 'M' + r1(470 + i * 10.5) + ' 36V84';
      s += F('pz-linie-d', tr + 'M476 60H590M590 60l-5 -2.6M590 60l-5 2.6', 0.1) + K('pz-linie-d', 474, 60, 1.8, 0.1);
      s += T(118, 292, 'TECHNIK', 'pz-raum', 0.1) + T(424, 292, 'WASCHRAUM', 'pz-raum', 0.1) + T(486, 128, 'TREPPENHAUS', 'pz-raum', 0.1);
      /* Lichtschächte: Aussenluft hinein, Fortluft hinaus, getrennt gegen Kurzschluss */
      s += F('pz-pfeil m-aul-p', 'M286 342V328H281L291 316L301 328H296V342Z', 0.4) + F('pz-pfeil m-fol-p', 'M348 316V330H343L353 342L363 330H358V316Z', 0.4);
      s += flagge(226, 330, 'AUL', 0.45) + flagge(392, 330, 'FOL', 0.45);
      /* Wärmepumpe innen aufgestellt, Luftkanäle durch die Wand, Wartungsbereich, Kondensat zum Bodenablauf */
      s += kanal('aul', 'M309 300V322', 0.35) + kanal('fol', 'M335 300V322', 0.35);
      s += F('pz-geraet pz-weiss', 'M298 264H346V300H298Z', 0.3) + T(322, 285.6, 'WP', 'pz-gross', 0.35, 'middle');
      s += F('pz-wartung', 'M298 264V232H346V264', 0.3) + T(350, 250, '80 cm Wartung', 'pz-mini', 0.35);
      s += Ltg('was pz-duenn', 'M298 270H284V241', 0.6) + F('pz-sym', 'M281 235h6v6h-6z', 0.6) + K('pz-linie', 284, 238, 1.5, 0.6);
      /* Speicher Heizung und Wassererwärmer (Draufsicht, Dämmung gestrichelt) */
      s += K('pz-geraet pz-weiss', 322, 168, 16, 0.3) + K('pz-iso', 322, 168, 20, 0.3) + T(322, 171.2, 'SP', 'pz-gross', 0.35, 'middle');
      s += K('pz-geraet pz-weiss', 250, 168, 18, 0.3) + K('pz-iso', 250, 168, 22, 0.3) + T(250, 171.2, 'WE', 'pz-gross', 0.35, 'middle');
      /* Heizung: Wärmepumpe zum Speicher, Heizgruppe zur Steigzone */
      s += Ltg('hvl', 'M316 264V188', 0.5) + Ltg('hrl', 'M328 264V188', 0.5);
      s += Ltg('hvl', 'M316 148V80H206V50.6', 0.7) + Ltg('hrl', 'M328 148V72H218V50.6', 0.7);
      s += absperr(296, 80, 'h', 1.1) + absperr(304, 72, 'h', 1.1) + dreiweg(276, 80, 'u', false, 1.1) + pumpe(256, 80, 'l', 1.15) + fuehler(236, 80, 0, 6, 1.2);
      /* Steigzonen an der Wand */
      s += F('pz-linie', 'M92 32V58H136V32 M196 32V58H228V32', 0.15);
      s += steig('pwc', 102, 47, 0.2) + steig('pwhc', 114, 47, 0.2) + steig('pwh', 126, 47, 0.2) + steig('hvl', 206, 47, 0.2) + steig('hrl', 218, 47, 0.2);
      /* Trinkwasser: Hauszuleitung, Verteilbatterie an der Wand, Kaltwasser, Wassererwärmer, Warmwasser, Zirkulation */
      s += Ltg('pwcn', 'M56 366V224', 0.2) + Ltg('pwc', 'M56 224V196', 0.5) + L('m-pwc pz-batterie', 'M56 216V196', 0.55);
      s += absperr(56, 290, 'v', 0.3) + rueckschlag(56, 278, 'v', -1, 0.3) + kasten(56, 262, 'v', 'wz', 0.35) + kasten(56, 240, 'v', 'filter', 0.4) + kasten(56, 224, 'v', 'drv', 0.45);
      s += Ltg('pwcn', 'M56 251H80.6', 0.45) + steig('pwcn', 84, 251, 0.5) + T(90, 253.4, 'zum Aussenventil EG', 'pz-mini', 0.5);
      s += Ltg('pwc', 'M56 200H102V50.6', 0.6) + Ltg('pwc', 'M56 214H250V190', 0.6) + Ltg('pwc', 'M250 214H404', 0.75) + rueckschlag(250, 202, 'v', -1, 0.7);
      s += Ltg('pwh', 'M250 146V96H126V50.6', 0.8) + Ltg('pwhc', 'M114 50.6V168H228', 0.85);
      s += absperr(140, 168, 'h', 1.1) + pumpe(170, 168, 'r', 1.1) + rueckschlag(196, 168, 'h', 1, 1.1);
      /* Waschraum: Verteiler mit Zähler, Waschmaschine und Tumbler, Bodenablauf, Fallleitung */
      s += F('pz-geraet pz-weiss', 'M404 200h8v28h-8z', 0.8) + Ltg('pwc pz-duenn', 'M412 214H532V274', 0.9);
      s += F('pz-wm', 'M520 274h24v24h-24z M552 274h24v24h-24z', 0.8) + T(532, 288.4, 'WM', 'pz-mini', 0.85, 'middle') + T(564, 288.4, 'TU', 'pz-mini', 0.85, 'middle');
      s += F('pz-sym', 'M497 255h6v6h-6z', 0.85) + K('pz-linie', 500, 258, 1.5, 0.85) + K('pz-fl', 590, 168, 4, 0.85) + T(583, 170.4, 'FL', 'pz-mini', 0.9, 'end');
      /* Beschriftung */
      s += schild(236, 38, 84, ['Steigzone Heizung', 'VL 28Ø · RL 28Ø'], 1.3, true) + leit('M236 47H228', 1.3);
      s += schild(130, 104, 80, ['Steigzone Sanitär', 'KW 28Ø · WW 28Ø', 'Zirk 20Ø'], 1.3, true) + leit('M150 104L134 58', 1.3);
      s += schild(140, 184, 82, ['Wassererwärmer 500 l'], 1.35) + leit('M222 189L232.5 181', 1.35);
      s += schild(348, 156, 44, ['Speicher', '300 l'], 1.35) + leit('M348 166H342', 1.35);
      s += schild(256, 89, 44, ['Heizgruppe'], 1.35) + leit('M276 89V84.4', 1.35);
      s += schild(206, 272, 84, ['Wärmepumpe Luft/Wasser', 'innen aufgestellt'], 1.4) + leit('M290 281H298', 1.4);
      s += schild(66, 226, 122, ['Verteilbatterie mit Wasserzähler'], 1.4) + leit('M66 231H61', 1.4);
      s += schild(418, 230, 96, ['Pex-Verteiler mit Zähler'], 1.45) + leit('M418 235L412 227', 1.45);
      s += schild(64, 330, 78, ['Hauszuleitung · 47 LU'], 1.45) + leit('M64 335H56', 1.45);
      /* Masskette */
      s += F('pz-mass-l', 'M20 362H616M21 365l6 -6M255 365l6 -6M383 365l6 -6M609 365l6 -6', 1.5);
      s += T(141, 359.4, '585', 'pz-mass', 1.5, 'middle') + T(322, 359.4, '320', 'pz-mass', 1.5, 'middle') + T(499, 359.4, '565', 'pz-mass', 1.5, 'middle');
      return s;
    }

    /* ================= S-01: Sanitärschema (Strangschema mit Belastungswerten) ================= */
    function sanitaer() {
      var s = '';
      var B = [['2. Obergeschoss', '+ 5.80', 16, 90], ['1. Obergeschoss', '+ 2.90', 96, 170], ['Erdgeschoss', '± 0.00', 176, 250], ['Untergeschoss', '− 2.80', 256, 360]];
      s += F('pz-decke', 'M30 90h580v6h-580z M30 170h580v6h-580z M30 250h580v6h-580z', 0.05) + F('pz-linie', 'M30 16H610V360H30Z', 0.05);
      B.forEach(function (b, i) {
        var m = (b[2] + b[3]) / 2, h = b[3] - b[2] - 6;
        s += F('pz-gbox', 'M16 ' + (b[2] + 3) + 'h11v' + h + 'h-11z M613 ' + (b[2] + 3) + 'h11v' + h + 'h-11z', 0.05);
        s += '<text class="f pz-t pz-geschoss" transform="translate(23.7 ' + m + ') rotate(-90)" text-anchor="middle"' + st(0.1) + '>' + b[0] + '</text>' +
          '<text class="f pz-t pz-geschoss" transform="translate(616.3 ' + m + ') rotate(90)" text-anchor="middle"' + st(0.1) + '>' + b[0] + '</text>';
        s += T(i === 3 ? 44 : 34, b[3] - 3, b[1], 'pz-kote', 0.1);
        if (i < 3) s += T(604, b[2] + 10, 'Wohnung ' + (3 - i), 'pz-wohnung', 0.1, 'end');
      });
      /* Steigzone: Kaltwasser, Warmwasser, Zirkulation (aus dem Untergeschoss bis ins 2. OG) */
      s += Ltg('pwc', 'M206 344V280' + bruecken(206, 440, [322]) + 'V78H264', 0.7);
      s += Ltg('pwh', 'M322 288V274' + bruecken(322, 450, [440]) + 'V66H460', 0.85);
      s += Ltg('pwhc', 'M460 66V334H344', 1.0);
      /* Wohnungen: Anschluss ab Steigzone mit Absperrung und Zähler, Verteiler, Apparate */
      [90, 170, 250].forEach(function (F0, i) {
        var t = 0.9 + i * 0.2, oben = i === 0, yk = F0 - 12, yw = F0 - 20;
        if (!oben) s += Ltg('pwc', 'M440 ' + yk + 'H264', t);
        s += Ltg('pwh', oben ? 'M450 ' + yw + 'H264' : 'M450 ' + yw + bruecken(450, 264, [440]), t + 0.05);
        s += absperr(426, yk, 'h', t + 0.4) + kasten(406, yk, 'h', 'wz', t + 0.4) + absperr(414, yw, 'h', t + 0.4) + kasten(392, yw, 'h', 'wz', t + 0.4);
        /* Wohnungsverteiler */
        s += L('m-pwc pz-verteiler', 'M242 ' + yk + 'H264', t + 0.3) + F('m-pwh pz-verteiler-s', 'M242 ' + yw + 'H264', t + 0.3);
        s += F('pz-pwc-l', 'M246 ' + yk + 'v3.5M253 ' + yk + 'v3.5M260 ' + yk + 'v3.5', t + 0.35) + F('pz-pwh-l', 'M246 ' + yw + 'v3.5M253 ' + yw + 'v3.5M260 ' + yw + 'v3.5', t + 0.35);
        s += T(253, F0 - 26, '9+5', 'pz-blau-t', t + 0.4, 'middle');
        /* Waschturm: Tumbler über Waschmaschine, Anschluss mit Absperrventil und Schlauch */
        s += F('pz-sani', 'M62 ' + (F0 - 52) + 'h26v25h-26z M62 ' + (F0 - 26) + 'h26v25h-26z', t + 0.2) + K('pz-sani', 75, F0 - 39.5, 7.5, t + 0.2) +
          F('pz-sani', 'M69.7 ' + (F0 - 44.8) + 'l10.6 10.6M80.3 ' + (F0 - 44.8) + 'l-10.6 10.6', t + 0.2) + K('pz-sani', 75, F0 - 13.5, 8, t + 0.2);
        s += Ltg('pwc pz-duenn', 'M96 ' + F0 + 'V' + (F0 - 34), t + 0.3) + absperr(96, F0 - 27, 'v', t + 0.5) + F('pz-linie', 'M96 ' + (F0 - 20) + 'l-2 2l3 2l-3 2l3 2l-3 2l-3 1H88', t + 0.5);
        /* Küche: Abdeckung, Geschirrspüler, Spültisch mit Mischer */
        s += F('pz-moebel', 'M106 ' + (F0 - 25) + 'H190V' + F0 + 'H106Z', t + 0.2) + F('pz-sani', 'M110 ' + (F0 - 23) + 'h24v22h-24zM110 ' + (F0 - 19) + 'h24', t + 0.25);
        s += F('pz-sani', 'M150 ' + (F0 - 25) + 'v5h28v-5M164 ' + (F0 - 25) + 'V' + (F0 - 33) + 'h7', t + 0.25) + T(122, F0 - 7.5, '1 LU', 'pz-lu', t + 0.5, 'middle');
        s += Ltg('pwc pz-duenn', 'M160 ' + F0 + 'V' + (F0 - 17), t + 0.35) + Ltg('pwh pz-duenn', 'M168 ' + F0 + 'V' + (F0 - 17), t + 0.35) + Ltg('was pz-duenn', 'M174 ' + (F0 - 20) + 'V' + F0, t + 0.35);
        s += zapf(160, F0 - 17, 'pwc', t + 0.6) + zapf(168, F0 - 17, 'pwh', t + 0.6);
        s += F('pz-trennlinie', 'M198 ' + (F0 - 74) + 'V' + F0 + 'M372 ' + (F0 - 74) + 'V' + F0, t);
        /* Bad: Lavabo, WC mit Vorwandelement, Dusche */
        s += F('pz-sani', 'M206 ' + (F0 - 38) + 'h26v3.5q0 5.5 -7 5.5h-12q-7 0 -7 -5.5z', t + 0.3);
        s += Ltg('pwc pz-duenn', 'M215 ' + F0 + 'V' + (F0 - 27), t + 0.4) + Ltg('pwh pz-duenn', 'M223 ' + F0 + 'V' + (F0 - 27), t + 0.4) + Ltg('was pz-duenn', 'M219 ' + (F0 - 29) + 'V' + F0, t + 0.4);
        s += zapf(215, F0 - 24, 'pwc', t + 0.6) + zapf(223, F0 - 24, 'pwh', t + 0.6);
        s += F('pz-vwe', 'M274 ' + (F0 - 58) + 'h24v56h-24z', t + 0.3) + F('pz-moebel', 'M278 ' + (F0 - 52) + 'h16v14h-16z M282 ' + (F0 - 47) + 'h8v4h-8z', t + 0.3);
        s += F('pz-sani', 'M277 ' + (F0 - 17) + 'h18v6q0 5 -9 5q-9 0 -9 -5z', t + 0.35) + F('pz-was-f', 'M282.5 ' + (F0 - 1.5) + 'h7v3h-7z', t + 0.35);
        s += Ltg('pwc pz-duenn', 'M302 ' + F0 + 'V' + (F0 - 44) + 'H294', t + 0.45);
        s += F('pz-sani', 'M314 ' + (F0 - 3) + 'H358M314 ' + (F0 - 6) + 'v3M358 ' + (F0 - 6) + 'v3M330 ' + (F0 - 33) + 'h12v6h-12zM342 ' + (F0 - 30) + 'H350V' + (F0 - 58) + 'M344 ' + (F0 - 61) + 'h12l-2.5 3.5h-7z', t + 0.35);
        s += Ltg('pwc pz-duenn', 'M333 ' + F0 + 'V' + (F0 - 27), t + 0.45) + Ltg('pwh pz-duenn', 'M339 ' + F0 + 'V' + (F0 - 27), t + 0.45);
        if (oben) {
          s += T(96, F0 - 40, '2 LU', 'pz-lu', 1.6, 'middle') + T(168, F0 - 38, '2 LU / 0.8 DU', 'pz-lu', 1.6, 'middle') + T(219, F0 - 44, '1 LU / 0.5 DU', 'pz-lu', 1.6, 'middle') +
            T(286, F0 - 63, '1 LU / 2.5 DU', 'pz-lu', 1.6, 'middle') + T(336, F0 - 66, '2 LU / 0.8 DU', 'pz-lu', 1.6, 'middle');
        }
      });
      /* Belastungswerte an der Steigzone (Summe der Wohnungen darüber) */
      s += lu(470, 100, '9 LU / 22Ø', 'pwc', 1.7) + leit('M470 105H440', 1.7) + lu(470, 112, '5 LU / 22Ø', 'pwh', 1.7) + leit('M470 117H450', 1.7);
      s += lu(470, 180, '18 LU / 28Ø', 'pwc', 1.75) + leit('M470 185H440', 1.75) + lu(470, 192, '10 LU / 28Ø', 'pwh', 1.75) + leit('M470 197H450', 1.75);
      s += lu(470, 260, '15 LU / 28Ø', 'pwh', 1.8) + leit('M470 265H450', 1.8) + lu(470, 272, '27 LU / 28Ø', 'pwc', 1.8) + leit('M470 277H440', 1.8);
      /* Untergeschoss: Hauseinführung durch die Wand, Hauptabsperrung, Rückflussverhinderer, Wasserzähler, Filter, Druckreduzierventil */
      s += F('pz-wand-l', 'M32 262V356M40 262V356', 0.15) + F('pz-schraff', schraffur(32, 262, 40, 356, 5), 0.15);
      s += Ltg('pwcn', 'M30 344H142', 0.2) + Ltg('pwc', 'M142 344H156', 0.45) + L('m-pwc pz-batterie', 'M156 344H240', 0.5);
      s += absperr(54, 344, 'h', 0.3) + rueckschlag(70, 344, 'h', 1, 0.3) + kasten(90, 344, 'h', 'wz', 0.35) + kasten(124, 344, 'h', 'filter', 0.4) + kasten(142, 344, 'h', 'drv', 0.45);
      s += lu(76, 322, '47 LU', 'pwc', 1.85, 28) + leit('M90 332V340', 1.85);
      /* Gartenleitung (Netzdruck) zum Aussenventil im EG */
      s += Ltg('pwcn', 'M108 344V356' + bruecken(108, 592, [280]) + 'V234.4', 0.6);
      s += F('pz-wand-l', 'M600 204V248M606 204V248', 0.6) + F('pz-schraff', schraffur(600, 204, 606, 248, 5), 0.6) + auslauf(592, 230, 0.9);
      s += schild(528, 206, 58, ['Aussenventil', 'frostsicher · 5 LU'], 1.6) + leit('M586 216L589 224', 1.6);
      /* Verteilbatterie: Abgänge mit Absperrventil */
      s += Ltg('pwc', 'M182 344V330', 0.55) + absperr(182, 336, 'v', 0.6) + F('pz-linie', 'M178 330H186', 0.6);
      s += absperr(206, 334, 'v', 0.6);
      s += Ltg('pwc', 'M230 344V326H300', 0.6) + absperr(230, 336, 'v', 0.65) + rueckschlag(264, 326, 'h', 1, 0.7);
      s += Ltg('pwc', 'M280 326V331', 0.7) + sivV(280, 336, 0.75) + F('pz-linie', 'M276 345L280 349L284 345', 0.75) + Ltg('was pz-duenn', 'M280 341V345M280 349V360', 0.8);
      /* Wassererwärmer mit Register (Heizung) */
      s += F('pz-geraet pz-weiss', 'M300 352V298a22 10 0 0 1 44 0V352Z', 0.5) + T(318, 348, 'WE', 'pz-gross', 0.6, 'middle');
      s += F('pz-linie', 'M344 300H332l-9 4l9 4l-9 4l9 4H344', 0.6);
      s += Ltg('hvl', 'M344 300H362', 0.8) + Ltg('hrl', 'M344 316H362', 0.8) + T(366, 310.6, 'Siehe Schema Heizung', 'pz-klein', 0.85);
      s += schild(350, 340, 76, ['Wassererwärmer 500 l'], 1.6) + leit('M350 345H344', 1.6);
      /* Zirkulation zurück zum Wassererwärmer */
      s += kugelhahn(450, 334, 'h', 1.3) + pumpe(430, 334, 'l', 1.3) + rueckschlag(410, 334, 'h', -1, 1.35) + absperr(390, 334, 'h', 1.35);
      /* Positionsnummern der Verteilbatterie */
      s += N(48, 324, 1, 1.9) + leit('M48 329.2V344', 1.9) + N(560, 346, 2, 1.9) + leit('M560 351.2V356', 1.9) + N(182, 318, 3, 1.9) + leit('M182 323.2V330', 1.9) +
        N(214, 300, 4, 1.95) + leit('M208.8 300H206', 1.95) + N(244, 314, 5, 1.95) + leit('M244 319.2V326', 1.95) + N(310, 264, 6, 2) + leit('M313.6 267.8L322 277', 2) +
        N(474, 322, 7, 2) + leit('M468.8 322H460', 2);
      return s;
    }

    /* ================= H-01: Heizungsschema (Prinzip) ================= */
    function heizung() {
      var s = '';
      /* Wärmepumpe aussen auf Sockel */
      s += F('pz-geraet', 'M30 176h60v110h-60z M30 212h60 M30 248h60', 0.15) + F('pz-geraet', 'M37 184H83V204H37L45 194Z', 0.2);
      s += K('pz-geraet', 60, 230, 11, 0.22) + F('pz-geraet', 'M53.5 238.5L57 221.5M66.5 238.5L63 221.5', 0.22);
      s += K('pz-geraet', 60, 267, 12.5, 0.24) + F('pz-geraet', 'M60 254.5L70.8 273.25H49.2Z', 0.24);
      s += F('pz-sockel', 'M24 286h72v8h-72z', 0.15);
      var h = ''; for (var x = 28; x <= 96; x += 6) h += 'M' + x + ' 286l-4 8';
      s += F('pz-schraff', h, 0.15) + T(60, 308, 'L/W-WP', 'pz-klein', 0.3, 'middle') + wand(118, 58, 392, 0.1);
      /* Aussenfühler an der Fassade */
      s += K('pz-sym', 106, 96, 4.2, 0.4) + F('pz-linie', 'M101 101L112 90M112 90l-3.6 .6M112 90l-.6 3.6M110.2 96H118', 0.4);
      /* Wärmepumpenkreis */
      s += Ltg('hvl', 'M90 190H96', 0.35) + welle(96, 190, 'm-hvl', 0.4) + Ltg('hvl', 'M108 190H280', 0.45);
      s += Ltg('hrl', 'M305 372H160V202H108', 0.9) + welle(96, 202, 'm-hrl-voll', 0.95) + Ltg('hrl', 'M96 202H90', 0.95);
      s += Ltg('hvl', 'M150 190V177', 0.6) + siv(150, 170, 0.75);
      s += absperr(196, 190, 'h', 0.8) + absperr(160, 246, 'v', 1.1) + pumpe(160, 290, 'u', 1.15);
      /* Speicher */
      s += F('pz-geraet pz-weiss', 'M280 100h50v216h-50z', 0.5) + T(305, 212, 'SP', 'pz-gross', 0.6, 'middle');
      s += Ltg('hrl', 'M305 316V372', 1.0) + fuehler(330, 140, 8, 0, 0.7) + fuehler(330, 280, 8, 0, 0.7);
      /* Heizgruppe mit Mischventil, Pumpe, Fühler; Fussbodenheizung; Rücklauf */
      s += Ltg('hvl', 'M305 100V72H548V130', 0.7);
      s += absperr(344, 72, 'h', 1.0) + dreiweg(384, 72, 'd', true, 1.1) + pumpe(424, 72, 'r', 1.15) + fuehler(462, 72, 0, 8, 1.2) + absperr(548, 112, 'v', 1.25);
      s += Ltg('hrl', 'M384 77V372 M548 236V372H305', 1.3) + absperr(548, 270, 'v', 1.4) + mag(232, 372, 1.35);
      var m = 'M528 222'; for (var k = 0; k < 5; k++) m += 'V146h4V222h4'; m += 'V146h4V222';
      s += F('pz-geraet pz-weiss', 'M520 130h56v106h-56z', 0.95) + L('pz-fbh', m, 1.2);
      /* Regler mit Regelleitungen */
      s += F('pz-geraet pz-weiss', 'M440 326H510V350H440L446 338Z', 1.4) + T(479, 341, 'Regler', 'pz-klein', 1.5, 'middle');
      s += Ltg('msr', 'M462 83.8V326 M388.5 59.5H500V326', 1.55);
      s += N(60, 164, 1, 1.6) + N(96, 82, 2, 1.65) + N(102, 176, 3, 1.7) + N(166, 160, 4, 1.75) + N(176, 300, 5, 1.8) + N(344, 112, 6, 1.85) +
        N(252, 334, 7, 1.9) + N(368, 60, 8, 1.95) + N(424, 92, 9, 2) + N(476, 98, 10, 2.05) + N(590, 140, 11, 2.1) + N(524, 338, 12, 2.15);
      return s;
    }

    /* ================= L-01: Lüftungsschema (Prinzip) ================= */
    function lueftung() {
      var s = wand(118, 58, 392, 0.1);
      s += pfeil(76, 150, 'r', 'aul', 0.3) + flagge(30, 126, 'AUL', 0.3) + gitter(86, 150, 0.25);
      s += pfeil(34, 300, 'l', 'fol', 1.4) + flagge(30, 276, 'FOL', 1.4) + gitter(86, 300, 0.25);
      s += F('pz-geraet pz-kasten', 'M160 104h290v242h-290z', 0.15) + T(305, 96, 'KOMFORTLÜFTUNGSGERÄT', 'pz-art', 0.2, 'middle');
      s += kanal('aul', 'M98 150H286', 0.35) + kanal('abl', 'M516 150H324', 0.45) + kanal('fol', 'M286 300H98', 0.9) + kanal('zul', 'M324 300H516', 0.95);
      s += F('pz-sym', 'M286 126h38v198h-38z', 0.5) + F('pz-linie', 'M286 126L324 324M324 126L286 324M291 126L324 298', 0.5);
      s += filter(187, 150, 'r', 0.6) + filter(409, 150, 'l', 0.65) + luefter(230, 300, 'l', 1.0) + luefter(380, 300, 'r', 1.05);
      s += daempfer(462, 150, 0.7) + daempfer(462, 300, 1.1);
      s += Ltg('was pz-duenn', 'M305 324V362a5.5 5.5 0 0 0 11 0V356H332V384', 1.2) + F('pz-was-f', 'M328.5 381h7l-3.5 5z', 1.3);
      s += F('pz-geraet pz-raum-b', 'M516 104h108v242h-108z', 0.15) + T(570, 96, 'WOHNUNG', 'pz-art', 0.2, 'middle');
      s += F('pz-trennlinie', 'M516 225H624', 0.3) + T(570, 200, 'Bad · WC · Küche', 'pz-klein', 0.4, 'middle') + T(570, 256, 'Wohnen · Schlafen', 'pz-klein', 0.4, 'middle');
      s += F('pz-sym', 'M516 142h16v16h-16z M532 142L524 150L532 158', 0.8) + F('pz-sym', 'M516 292h16v16h-16z M532 294.5L540 300L532 305.5', 1.15);
      s += pfeil(542, 150, 'l', 'abl', 0.75) + flagge(552, 126, 'ABL', 0.8);
      s += pfeil(592, 300, 'r', 'zul', 1.25) + flagge(552, 328, 'ZUL', 1.3);
      s += F('pz-uesl', 'M612 286V172', 1.45) + F('pz-voll', 'M612 164l-4 9h8z', 1.45);
      s += N(92, 120, 1, 1.6) + N(187, 118, 2, 1.65) + N(305, 114, 3, 1.7) + N(380, 326, 4, 1.75) + N(230, 326, 5, 1.8) + N(409, 118, 6, 1.85) +
        N(478, 124, 7, 1.9) + N(524, 322, 8, 1.95) + N(524, 176, 9, 2) + N(596, 225, 10, 2.05) + N(348, 372, 11, 2.1);
      return s;
    }

    function blatt(nr, label, inhalt, aktiv) {
      return '<svg class="pz' + (aktiv ? ' is-sicht' : '') + '" data-b="' + nr + '" viewBox="0 0 640 480" role="img" aria-label="' + label + '">' +
        '<rect class="pz-papier" x="6" y="6" width="628" height="468" rx="3"/><path class="pz-rahmen" d="M12 12H628V468H12Z M12 368H628"/>' + inhalt + '</svg>';
    }
    var BL = [
      ['Grundriss', 'A-01', 'Ausführungsplan Untergeschoss', 'Ausführungsplan Untergeschoss: Technikraum mit Wärmepumpe, Speicher, Wassererwärmer, Verteilbatterie und Steigzonen, dazu Waschraum und Treppenhaus',
        grundriss() + legende(['pwcn', 'pwc', 'pwh', 'pwhc', 'hvl', 'hrl', 'aul', 'fol', 'was'], []) +
        kopf({ nr: 'A-01', name: 'Untergeschoss', projekt: 'Mehrfamilienhaus · Beispiel', status: 'Ausführungsplan' })],
      ['Sanitär', 'S-01', 'Sanitärschema für die Bewilligung', 'Sanitärschema: Hauszuleitung mit Wasserzähler, Filter und Druckreduzierventil, Verteilbatterie, Wassererwärmer, Steigzone mit Belastungswerten, drei Wohnungen mit Küche, Bad und Waschturm',
        sanitaer() + legende(['pwcn', 'pwc', 'pwh', 'pwhc', 'was', 'hvl', 'hrl'],
          ['Hausanschlussleitung', 'Gartenleitung', 'Anschluss Enthärtungsanlage', 'Kaltwasserzuleitung', 'Wassererwärmerzuleitung', 'Warmwasserzuleitung', 'Zirkulation']) +
        kopf({ nr: 'S-01', name: 'Sanitärschema', projekt: 'Mehrfamilienhaus · Beispiel', status: 'Eingabe Wasserversorgung' })],
      ['Heizung', 'H-01', 'Heizungsschema Wärmepumpe', 'Heizungsschema: Luft/Wasser-Wärmepumpe aussen, Speicher, Heizgruppe mit Mischventil und Pumpe, Fussbodenheizung, Ausdehnungsgefäss und Regler',
        '<g transform="translate(0 -34)">' + heizung() + '</g>' + legende(['hvl', 'hrl', 'msr'],
          ['Wärmepumpe Luft/Wasser', 'Aussenfühler', 'Schwingungsdämpfer', 'Sicherheitsventil', 'Ladepumpe', 'Speicher', 'Ausdehnungsgefäss',
            'Mischventil mit Antrieb', 'Heizkreispumpe', 'Vorlauffühler', 'Fussbodenheizung', 'Regler']) +
        kopf({ nr: 'H-01', name: 'Heizungsschema', projekt: 'Einfamilienhaus · Beispiel', status: 'Prinzipschema' })],
      ['Lüftung', 'L-01', 'Lüftungsschema Komfortlüftung', 'Lüftungsschema: Komfortlüftungsgerät mit Filtern, Wärmerückgewinnung und zwei Ventilatoren, Zuluft in Wohnen und Schlafen, Abluft aus Bad, WC und Küche',
        '<g transform="translate(0 -34)">' + lueftung() + '</g>' + legende(['aul', 'zul', 'abl', 'fol'],
          ['Wetterschutzgitter', 'Filter Aussenluft ISO ePM1', 'Wärmerückgewinnung', 'Ventilator Zuluft', 'Ventilator Fortluft', 'Filter Abluft ISO ePM10',
            'Schalldämpfer', 'Zuluftventil', 'Abluftventil', 'Überströmung', 'Kondensatablauf']) +
        kopf({ nr: 'L-01', name: 'Lüftungsschema', projekt: 'Wohnung · Beispiel', status: 'Prinzipschema' })]
    ];
    /* Reiter: am Handy und in der Grossansicht nur der Name, am PC als Planliste mit Nummer und Bezeichnung */
    return '<div class="leist__plan pzb" data-k="0"><div class="pzb__kopf"><span class="pzb__titel">Planliste</span>' +
      '<div class="pzb__tabs" role="group" aria-label="Plan wählen">' +
      BL.map(function (b, i) {
        return '<button type="button" class="pzb__tab" data-b="' + i + '" aria-pressed="' + (i ? 'false' : 'true') + '"><span class="pzb__tab-nr">' + b[1] +
          '</span><span class="pzb__tab-name">' + b[0] + '</span><span class="pzb__tab-info">' + b[2] + '</span></button>';
      }).join('') +
      '</div><button type="button" class="pzb__gross"><svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>' +
      '<span class="pzb__gross-t">Vergrössern</span></button></div>' +
      '<div class="pzb__blatt">' + BL.map(function (b, i) { return blatt(i, b[3], b[4], i === 0); }).join('') + '</div></div>';
  }
  function leistMedia(x, i, sizes, cls) {
    var note = String(x.hinweis || '').trim();
    var inhalt = x.bild ? pic(x.bild, x.alt || '', sizes) : planBlaetter();
    return '<figure class="' + cls + (x.bild ? '' : ' ' + cls + '--plan') + '" data-i="' + i + '">' + inhalt +
      (note ? '<span class="hero__tag">' + esc(note) + '</span>' : '') + '</figure>';
  }
  function services(co) {
    var L = co.leistungen || {};
    var items = list(L.liste);
    var mitBild = items.filter(function (x) { return x.bild; }).length;
    var film = items.some(function (x) { return String(x.film || '').trim(); });
    if (items.length > 1 && mitBild * 2 >= items.length && !film) {
      return '<section class="sec leist" id="angebot"><div class="wrap">' + head(L) + '<div class="leist__grid">' +
        '<div class="leist__media">' + items.map(function (x, i) { return leistMedia(x, i, LEIST_SIZES, 'leist__bild' + (i ? '' : ' is-an')); }).join('') +
        '<span class="leist__zahl" aria-hidden="true"><b>01</b>/' + pad(items.length) + '</span></div>' +
        '<ol class="leist__liste">' + items.map(function (x, i) {
          return '<li class="leist__item' + (i ? '' : ' is-an') + '" data-i="' + i + '">' + leistMedia(x, i, '92vw', 'leist__bild-m') +
            '<span class="leist__nr" aria-hidden="true">' + pad(i + 1) + '</span><div class="leist__text"><h3>' + esc(x.titel) + '</h3>' +
            (x.text ? '<p>' + esc(x.text) + '</p>' : '') +
            (x.thema ? '<a class="arrow-link" href="#formular" data-thema="' + esc(x.thema) + '">Anfrage stellen' + icon('arrow') + '</a>' : '') + '</div></li>';
        }).join('') + '</ol></div></div></section>';
    }
    if (!mitBild) {
      return '<section class="sec legende-sec" id="angebot"><div class="wrap">' + head(L) + '<ol class="legende">' + items.map(function (x, i) {
        return '<li class="legende__feld"><span class="legende__nr" aria-hidden="true">' + pad(i + 1) + '</span>' +
          '<span class="legende__icon" aria-hidden="true">' + icon(x.icon) + '</span><h3>' + esc(x.titel) + '</h3>' + (x.text ? '<p>' + esc(x.text) + '</p>' : '') +
          (x.thema ? '<a class="arrow-link" href="#formular" data-thema="' + esc(x.thema) + '">Anfrage stellen' + icon('arrow') + '</a>' : '') + '</li>';
      }).join('') + '</ol></div></section>';
    }
    return '<section class="sec" id="angebot"><div class="wrap">' + head(L) +
      '<div class="cards">' + items.map(function (x) {
        /* Mit Bild: Foto oben in der Karte, das Symbol sitzt am unteren Bildrand. Hinweis (z.B. «Visualisierung») unten rechts im Bild.
           Film (nur mit Bild): läuft ohne Ton in Schleife, sobald die Karte zur Hälfte zu sehen ist (initKartenfilme).
           Solange er läuft, steht im Bild filmHinweis (leer: «Visualisierung»). */
        var note = String(x.hinweis || '').trim(), film = String(x.film || '').trim();
        var bild = x.bild ? '<figure class="card__bild"' + (film ? ' data-film="' + esc(film) + '" data-text-film="' + esc(String(x.filmHinweis || '').trim() || 'Visualisierung') + '"' : '') + '>' +
          pic(x.bild, x.alt || '', '(max-width: 700px) 92vw, 30vw') +
          (note || film ? '<span class="card__tag"' + (note ? '' : ' hidden') + '>' + esc(note) + '</span>' : '') + '</figure>' : '';
        return '<article class="card' + (bild ? ' card--bild' : '') + '">' + bild + '<div class="card__icon">' + icon(x.icon) + '</div><h3>' + esc(x.titel) + '</h3><p>' + esc(x.text) + '</p>' +
          (x.thema ? '<a class="arrow-link" href="#formular" data-thema="' + esc(x.thema) + '">Anfrage stellen' + icon('arrow') + '</a>' : '') + '</article>';
      }).join('') + '</div></div></section>';
  }

  /* ---------- Band ---------- */
  function band(co) {
    var b = co.band || {}, f = co.firma;
    if (!b.aktiv) return '';
    var tel = b.ziel === 'telefon';
    return '<section class="sec band" id="band" aria-label="' + esc(b.kicker || b.titel) + '"><div class="wrap"><div class="band__box">' +
      '<div>' + (b.kicker ? '<p class="kicker">' + (tel ? '<span class="pulse" aria-hidden="true"></span>' : '') + esc(b.kicker) + '</p>' : '') +
      '<h2>' + esc(b.titel) + '</h2>' + (b.text ? '<p>' + esc(b.text) + '</p>' : '') + '</div>' +
      '<div class="band__act">' + (tel ? '<a class="band__tel" href="' + telHref(f.telefon) + '">' + icon('phone') + esc(f.telefon) + '</a>' : '') +
      '<a class="btn" href="' + (tel ? telHref(f.telefon) : '#kontakt') + '">' + esc(b.button || 'Kontakt') + icon('arrow') + '</a></div>' +
      '</div></div></section>';
  }

  /* ---------- Projekte (horizontal) ---------- */
  /* Haustechnik: Projektfotos. Immobilien: Referenzen. Pro Foto freiwillig ein Bildbeschrieb (alt), ein Hinweis
     im Bild (z.B. «Foto» oder «Visualisierung») und eine grosse Fassung für die Grossansicht (gross, gleicher
     Name mit Zusatz, z.B. «-gross»; gilt nicht mehr, wenn im Admin ein anderes Bild gewählt wird). */
  function projektGross(x) {
    var b = String(x.bild || ''), g = String(x.gross || '');
    return g && g.indexOf(b.replace(/\.[a-z0-9]+$/i, '') + '-') === 0 ? g : b;
  }
  /* Bildtitel als Faktenzeile («Würenlingen · Mehrfamilienhaus · fertig 2024»): Umbruch nur zwischen den Teilen */
  function fakten(t) {
    var teile = String(t || '').split(/\s+·\s+/);
    if (teile.length < 2) return esc(t);
    return teile.map(function (x, i) { return '<span class="fakt">' + esc(x) + (i < teile.length - 1 ? ' ·' : '') + '</span>'; }).join(' ');
  }
  /* Projektkarte vor dem ersten Foto eines Projekts (Immobilien, im Admin «Projekte»): Nummer, Ort und Eckdaten
     wie in einem Plankopf. Ein Foto gehört zum Projekt, wenn sein Titel mit dem Namen beginnt («Würenlingen · …»).
     Die Karte ist kein Knopf und hat kein data-lb, die Nummern der Grossansicht bleiben gleich. */
  function projektKarten(P) {
    var offen = list(P.gruppen).filter(function (g) { return String(g.name || '').trim(); }), nr = 0;
    return function (x) {
      var t = String(x.titel || '').trim();
      for (var k = 0; k < offen.length; k++) {
        var n = String(offen[k].name).trim();
        if (t !== n && t.indexOf(n + ' ') !== 0) continue;
        var g = offen.splice(k, 1)[0], teile = String(g.fakten || '').split(/\s+·\s+/).filter(function (s) { return s.trim(); });
        nr++;
        return '<div class="hs__kapitel" role="group" aria-label="' + esc(n) + '"><span class="hs__nr" aria-hidden="true">' + (nr < 10 ? '0' : '') + nr + '</span>' +
          '<h3>' + esc(n) + '</h3>' + (teile.length ? '<ul class="hs__fakten">' + teile.map(function (s) { return '<li>' + esc(s.trim()) + '</li>'; }).join('') + '</ul>' : '') + '</div>';
      }
      return '';
    };
  }
  function projects(co) {
    var P = co.projekte || {}, items = list(P.liste).filter(function (x) { return x.bild; });
    if (!P.aktiv || !items.length) return '';
    var quer = P.format === 'quer', karte = projektKarten(P);
    var sizes = quer ? '(max-width: 700px) 88vw, (max-width: 1500px) 60vw, 960px' : '(max-width: 700px) 78vw, 30vw';
    return '<section class="hs' + (quer ? ' hs--quer' : '') + '" id="projekte"><div class="hs__sticky">' +
      '<div class="wrap"><div class="sec-head"><div>' + kicker(P.kicker) + '<h2>' + esc(P.titel) + '</h2></div>' +
      '<div>' + (P.text ? '<p class="lead">' + esc(P.text) + '</p>' : '') +
      '<div class="hs__nav"><button type="button" data-hs="-1" aria-label="Zurück">' + icon('left') + '</button><button type="button" data-hs="1" aria-label="Weiter">' + icon('right') + '</button></div></div></div></div>' +
      '<div class="hs__row" tabindex="0" role="region" aria-label="' + esc(P.kicker || 'Projektfotos') + '">' + items.map(function (x, i) {
        var note = String(x.hinweis || '').trim();
        /* Alt-Text nur, wenn er mehr sagt als der Titel darunter (sonst wird alles doppelt vorgelesen) */
        var alt = x.alt && x.alt !== x.titel ? x.alt : '';
        return karte(x) + '<button type="button" class="hs__item" data-lb="' + i + '">' + pic(x.bild, alt, sizes) +
          (note ? '<span class="hero__tag">' + esc(note) + '</span>' : '') +
          '<span class="hs__cap">' + fakten(x.titel) + '</span></button>';
      }).join('') + '</div>' +
      '<div class="hs__bar" aria-hidden="true"><span></span></div>' +
      '</div></section>';
  }

  /* ---------- Bauablauf in Fotos (Immobilien) ---------- */
  /* Nummerierte Schritte mit Foto (4:3), Titel, Datum (nur wenn bekannt) und einem Satz. Am PC ein Raster,
     auf dem Handy eine Reihe zum Wischen. Das Foto öffnet die Grossansicht. Eine kleine Fassung (klein, gleicher
     Name mit Zusatz, z.B. «-600») gilt nur, solange im Admin dasselbe Bild gewählt ist. */
  var MONATE = ['januar', 'februar', 'märz', 'april', 'mai', 'juni', 'juli', 'august', 'september', 'oktober', 'november', 'dezember'];
  /* «2024», «Februar 2024» oder «7.2.2024» für <time datetime>, sonst leer */
  function datumMaschine(t) {
    var s = String(t || '').trim().toLowerCase(), m;
    if (/^\d{4}$/.test(s)) return s;
    if ((m = /^(\S+)\s+(\d{4})$/.exec(s)) && MONATE.indexOf(m[1]) >= 0) return m[2] + '-' + pad(MONATE.indexOf(m[1]) + 1);
    if ((m = /^(\d{1,2})\.\s*(\d{1,2})\.\s*(\d{4})$/.exec(s)) && +m[2] >= 1 && +m[2] <= 12 && +m[1] >= 1 && +m[1] <= 31) return m[3] + '-' + pad(+m[2]) + '-' + pad(+m[1]);
    return '';
  }
  function kleinFassung(x) {
    var b = String(x.bild || ''), k = String(x.klein || '');
    return k && k.indexOf(b.replace(/\.[a-z0-9]+$/i, '') + '-') === 0 ? k : '';
  }
  function bauschrittListe(co) { var B = co.bauablauf || {}; return B.aktiv ? list(B.liste).filter(function (x) { return x.bild; }) : []; }
  function bauschritte(co) {
    var B = co.bauablauf || {}, items = bauschrittListe(co), t = String(B.titel || '').trim();
    if (!items.length) return '';
    return '<section class="sec bauschritte" id="bauablauf" ' + (t ? 'aria-labelledby="bauablauf-titel"' : 'aria-label="' + esc(String(B.kicker || '').trim() || 'Bauablauf') + '"') + '><div class="wrap">' +
      '<div class="sec-head"><div>' + kicker(B.kicker) + (t ? '<h2 id="bauablauf-titel">' + esc(t) + '</h2>' : '') + '</div>' + (B.text ? '<p class="lead">' + esc(B.text) + '</p>' : '') + '</div>' +
      '<ol class="bauschritte__liste" role="list">' + items.map(function (x, i) {
        var note = String(x.hinweis || '').trim(), d = String(x.datum || '').trim(), dm = datumMaschine(d), k = kleinFassung(x);
        var img = '<img src="' + esc(x.bild) + '"' + (k ? ' srcset="' + esc(k) + ' 600w, ' + esc(x.bild) + ' 1200w" sizes="(max-width: 699px) 80vw, (max-width: 1099px) 31vw, 300px"' : '') +
          ' alt="' + esc(x.alt || '') + '" loading="lazy" decoding="async">';
        /* Reihenfolge für Screenreader: Titel, Datum, Text, Foto. Zu sehen ist das Foto oben (site.css). */
        return '<li class="bauschritt"><span class="bauschritt__nr" aria-hidden="true">' + pad(i + 1) + '</span>' +
          '<h3 class="bauschritt__titel"><span class="sr">Schritt ' + (i + 1) + ': </span>' + esc(x.titel) + '</h3>' +
          (d ? (dm ? '<time class="bauschritt__datum" datetime="' + dm + '">' + esc(d) + '</time>' : '<span class="bauschritt__datum">' + esc(d) + '</span>') : '') +
          (x.text ? '<p class="bauschritt__text">' + esc(x.text) + '</p>' : '') +
          '<figure class="bauschritt__bild"><button type="button" class="bauschritt__zoom" data-bs="' + i + '">' + img + '<span class="sr"> Foto vergrössern</span></button>' +
          (note ? '<span class="bauschritt__tag">' + esc(note) + '</span>' : '') + '</figure></li>';
      }).join('') + '</ol></div></section>';
  }

  /* ---------- Objekte (Immobilien) ---------- */
  /* Ohne ausgeschriebene Objekte kein leerer Kasten, ausser es ist im Admin so gewünscht */
  function hatObjekte(co) {
    var O = co.objekte || {};
    return !!O.aktiv && (O.leerZeigen === true || list(O.liste).some(function (x) { return x && x.titel; }));
  }
  function objects(co) {
    var O = co.objekte || {};
    if (!hatObjekte(co)) return '';
    var items = list(O.liste).filter(function (x) { return x.titel; });
    var body;
    if (!items.length) {
      body = '<div class="empty"><div class="card__icon">' + icon('verkauf') + '</div><div><h3>' + esc(O.leerTitel) + '</h3><p>' + esc(O.leerText) + '</p></div>' +
        '<a class="btn" href="#formular" data-thema="' + esc(themen(co)[0] || '') + '">Benachrichtigen lassen' + icon('arrow') + '</a></div>';
    } else {
      body = '<div class="objs">' + items.map(function (x) {
        var facts = [['Zimmer', x.zimmer], ['Fläche', x.flaeche], ['Preis', x.preis], ['Bezug', x.bezug]].filter(function (p) { return p[1]; });
        var media = x.video
          ? '<video src="' + esc(x.video) + '"' + (x.bild ? ' poster="' + esc(bigSrc(x.bild)) + '"' : '') + ' controls muted playsinline preload="metadata"></video>'
          : (x.bild ? pic(x.bild, x.titel, '(max-width: 700px) 92vw, 30vw') : '<div class="obj__ph" aria-hidden="true">' + icon('verkauf') + '</div>');
        return '<article class="obj"><div class="obj__media">' + media +
          '<div class="obj__badges">' + (x.art ? '<span>' + esc(x.art) + '</span>' : '') + (x.status ? '<span class="is-status">' + esc(x.status) + '</span>' : '') +
          (x.hinweis ? '<span>' + esc(x.hinweis) + '</span>' : '') + '</div></div>' +
          '<div class="obj__body">' + (x.ort ? '<p class="obj__ort">' + esc(x.ort) + '</p>' : '') + '<h3>' + esc(x.titel) + '</h3>' +
          (facts.length ? '<div class="obj__facts">' + facts.map(function (p) { return '<span><b>' + p[0] + '</b>' + esc(p[1]) + '</span>'; }).join('') + '</div>' : '') +
          (x.text ? '<p>' + esc(x.text) + '</p>' : '') +
          '<div class="btns"><a class="btn btn--sm" href="#formular" data-thema="' + esc('Objekt: ' + x.titel) + '">Anfragen</a>' +
          (x.dokument ? '<a class="btn btn--sm btn--ghost" href="' + esc(x.dokument) + '" target="_blank" rel="noopener">' + icon('doc') + 'Dokumentation</a>' : '') +
          '</div></div></article>';
      }).join('') + '</div>';
    }
    return '<section class="sec sec--soft" id="objekte"><div class="wrap">' + head(O) + body + '</div></section>';
  }

  /* ---------- Werte ---------- */
  function values(co) {
    var V = co.werte || {};
    if (!V.aktiv) return '';
    var L = list(V.liste);
    return '<section class="sec" id="werte"><div class="wrap"><h2 class="values-title">' + esc(V.titel) + '</h2><div class="values' + (L.length === 2 ? ' values--2' : '') + '">' +
      L.map(function (x) { return '<div class="value">' + icon('check') + '<h3>' + esc(x.titel) + '</h3><p>' + esc(x.text) + '</p></div>'; }).join('') +
      '</div></div></section>';
  }

  /* ---------- Unternehmen ---------- */
  function team(co) {
    var T = co.team || {};
    if (!T.aktiv) return '';
    var people = list(T.personen).filter(function (p) { return p.name; });
    var logos = co.logos ? '<div class="logos"><img src="assets/img/logo-suissetec.svg" alt="Mitglied bei suissetec" width="150" height="54"><img src="assets/img/vignette-lehrbetrieb.svg" alt="Lehrbetrieb" width="54" height="54"></div>' : '';
    /* freiwilliges Bild (3:2): am PC neben dem Text, am Handy darunter (site.css «Unternehmen») */
    var bild = String(T.bild || '').trim(), bh = String(T.bildHinweis || '').trim();
    var fig = bild ? '<figure class="team__bild">' + pic(bild, String(T.bildAlt || '').trim() || altFor(co, bild), '(max-width: 860px) 92vw, (max-width: 1300px) 45vw, 600px') +
      (bh ? '<span class="hero__tag">' + esc(bh) + '</span>' : '') + '</figure>' : '';
    return '<section class="sec sec--soft" id="unternehmen"><div class="wrap team' + (people.length ? '' : bild ? ' team--bild' : ' team--ohne') + '"><div>' + kicker(T.kicker) + '<h2>' + esc(T.titel) + '</h2>' +
      (T.text ? '<p class="lead">' + esc(T.text) + '</p>' : '') + logos + '</div>' +
      (people.length ? '<div class="team__people">' + people.map(function (p) {
        return '<div class="person"><div><b>' + esc(p.name) + '</b>' + (String(p.rolle || '').trim() ? '<span>' + esc(p.rolle) + '</span>' : '') + '</div></div>';
      }).join('') + '</div>' : '') + fig +
      '</div></section>';
  }

  /* ---------- Jobs ---------- */
  function jobs(co) {
    var J = co.jobs || {};
    if (!J.aktiv) return '';
    return '<section class="sec" id="jobs"><div class="wrap">' + head(J) + '<div class="jobs">' +
      list(J.liste).map(function (x) {
        return '<article class="job">' + (x.art ? '<span class="tag">' + esc(x.art) + '</span>' : '') + '<h3>' + esc(x.titel) + '</h3>' +
          (x.text ? '<p>' + esc(x.text) + '</p>' : '') +
          '<a class="btn btn--ghost" href="' + esc(mailHref(co.firma.email, 'Bewerbung: ' + x.titel)) + '">' + icon('mail') + 'Bewerbung per E-Mail</a></article>';
      }).join('') + '</div></div></section>';
  }

  /* ---------- Kontakt ---------- */
  function themen(co) { return lines(co.kontakt && co.kontakt.themen); }
  function contactList(f) {
    return '<div class="contact__list">' +
      '<a href="' + telHref(f.telefon) + '">' + icon('phone') + '<span>' + esc(f.telefon) + (f.hinweis ? '<small>' + esc(f.hinweis) + '</small>' : '') + '</span></a>' +
      '<a href="' + esc(mailHref(f.email)) + '">' + icon('mail') + '<span>' + esc(f.email) + '</span></a>' +
      '<a href="' + maps(f) + '" target="_blank" rel="noopener">' + icon('pin') + '<span>' + esc(f.strasse) + ', ' + esc(f.plz) + '&nbsp;' + esc(f.ort) + '<small>Route planen<span class="sr"> (öffnet in neuem Fenster)</span></small></span></a>' +
      '</div>';
  }
  function contact(key, co) {
    var K = co.kontakt || {}, f = co.firma;
    var opts = themen(co).map(function (t) { return '<option>' + esc(t) + '</option>'; }).join('');
    return '<section class="sec sec--soft" id="kontakt"><div class="wrap contact">' +
      '<div class="contact__info">' + kicker(K.kicker) + '<h2>' + esc(K.titel) + '</h2>' + (K.text ? '<p class="lead">' + esc(K.text) + '</p>' : '') +
      contactList(f) + '</div>' +
      '<form class="form" id="formular" novalidate data-firma="' + key + '">' +
      '<div class="form__grid">' +
      (opts ? '<div class="field form__full"><label for="f-thema">Worum geht es?</label><select id="f-thema" name="thema">' + opts + '</select></div>' : '') +
      '<div class="field form__full"><label for="f-nachricht">Ihre Nachricht*</label><textarea id="f-nachricht" name="nachricht" required></textarea></div>' +
      '<div class="field"><label for="f-vorname">Vorname*</label><input id="f-vorname" name="vorname" autocomplete="given-name" required></div>' +
      '<div class="field"><label for="f-nachname">Nachname*</label><input id="f-nachname" name="nachname" autocomplete="family-name" required></div>' +
      '<div class="field"><label for="f-email">E-Mail*</label><input id="f-email" name="email" type="email" autocomplete="email" required></div>' +
      '<div class="field"><label for="f-telefon">Telefon</label><input id="f-telefon" name="telefon" type="tel" autocomplete="tel"></div>' +
      '<div class="field"><label for="f-plz">PLZ</label><input id="f-plz" name="plz" inputmode="numeric" autocomplete="postal-code"></div>' +
      '<div class="field"><label for="f-ort">Ort</label><input id="f-ort" name="ort" autocomplete="address-level2"></div>' +
      '<div class="hp" aria-hidden="true"><label for="f-hp">Bitte leer lassen</label><input id="f-hp" name="hp_adera" tabindex="-1" autocomplete="off"></div>' +
      '<div class="check form__full"><input id="f-dsg" type="checkbox" name="datenschutz" value="ja" required><label for="f-dsg">Ich habe die <a href="datenschutz.html#kontaktformular" target="_blank" rel="noopener">Datenschutzerklärung<span class="sr"> (öffnet in neuem Fenster)</span></a> gelesen.*</label></div>' +
      '</div>' +
      '<div class="form__foot"><button class="btn" type="submit">' + icon('arrow') + 'Anfrage senden</button><span class="soft">*Pflichtfelder</span></div>' +
      '<p class="form__msg" role="status" hidden></p>' +
      '</form></div></section>';
  }

  /* ---------- Fuss ---------- */
  function addr(f) { return '<address>' + esc(f.name) + '<br>' + esc(f.strasse) + '<br>' + esc(f.plz + ' ' + f.ort) + '</address>'; }
  function legalLinks() { return '<nav aria-label="Rechtliches"><a href="impressum.html">Impressum</a><a href="datenschutz.html">Datenschutz</a></nav>'; }
  /* ganz unten das ADERA-Zeichen aus dem Logo über die ganze Breite, sehr hell (nur Schmuck) */
  function ftrMarke() { return '<div class="ftr__marke" aria-hidden="true">' + MARK.replace('class="brand__mark"', 'class="ftr__mark" focusable="false"') + '</div>'; }
  function footer(key, co) {
    var year = new Date().getFullYear();
    if (!co) {
      var H = C.haustechnik, I = C.immobilien;
      var box = function (k, c) {
        return '<div><h2 class="ftr__titel">' + esc((C.start[k] || {}).titel || c.firma.name) + '</h2>' + addr(c.firma) + '<ul class="ftr__links"><li><a href="' + telHref(c.firma.telefon) + '">' + esc(c.firma.telefon) + '</a></li>' +
          '<li><a href="' + esc(mailHref(c.firma.email)) + '">' + esc(c.firma.email) + '</a></li><li><a href="' + pageOf(k) + '">Zur Website</a></li></ul></div>';
      };
      /* Startseite: der Adresstext steht schon im Kontakt darüber */
      return '<footer class="ftr" id="fuss"><div class="wrap"><div class="ftr__grid ftr__grid--start"><div>' + brandLink(null, startOf(), 'Adera, zur Startseite') +
        (PAGE !== 'start' && C.start.adresseText ? '<p>' + esc(C.start.adresseText) + '</p>' : '') + '</div>' + box('haustechnik', H) + box('immobilien', I) + '</div>' +
        '<div class="ftr__bottom"><span>© ' + year + ' ' + esc(H.firma.name) + ' und ' + esc(I.firma.name) + '</span>' + legalLinks() + '</div></div>' + ftrMarke() + '</footer>';
    }
    var f = co.firma;
    /* Spalten: Firma mit Adresse | ihr Kontakt | Seite (site.css «Fuss»). Kein Verweis auf die andere Firma: die zwei Firmen bleiben getrennt. */
    return '<footer class="ftr" id="fuss"><div class="wrap"><div class="ftr__grid">' +
      '<div>' + brandLink(co, pageOf(key), f.name) + addr(f) + '</div>' +
      '<div><h2 class="ftr__titel">Kontakt</h2><ul class="ftr__links"><li><a href="' + telHref(f.telefon) + '">' + esc(f.telefon) + '</a>' + (f.hinweis ? '<small>' + esc(f.hinweis) + '</small>' : '') + '</li><li><a href="' + esc(mailHref(f.email)) + '">' + esc(f.email) + '</a></li></ul></div>' +
      '<div><h2 class="ftr__titel">Inhalt</h2><ul class="ftr__links">' + navItems(key, co).map(function (x) { return '<li><a href="' + x.href + '">' + esc(x.t) + '</a></li>'; }).join('') + '</ul></div>' +
      '</div><div class="ftr__bottom"><span>© ' + year + ' ' + esc(f.name) + '</span>' + legalLinks() + '</div></div>' + ftrMarke() + '</footer>';
  }

  /* ======================================================================
     Seiten
     ====================================================================== */
  function companyPage(key) {
    var co = C[key];
    /* Immobilien: Referenzen gleich nach den Zahlen, danach der Bauablauf in Fotos. Haustechnik: Projektfotos nach dem Band */
    return header(key, co) + '<main id="inhalt">' + hero(key, co) + ticker(co) + story(key, co) + (key === 'immobilien' ? objekt3d(co) : '') + zahlen(co) +
      (key === 'immobilien' ? projects(co) + bauschritte(co) : '') + services(co) + band(co) +
      (key === 'haustechnik' ? projects(co) : objects(co)) + values(co) + team(co) + jobs(co) + contact(key, co) + '</main>' + footer(key, co);
  }

  function startPage() {
    var S = C.start;
    var door = function (k) {
      var t = S[k] || {}, co = C[k];
      /* mit Bild: Foto oder Visualisierung (mit Hinweis), sonst die Zeichnung */
      var hw = String(t.hinweis || '').trim();
      var szene = t.bild
        ? '<div class="door__scene door__scene--foto">' + pic(t.bild, altFor(co, t.bild) || (t.alt && typeof t.alt === 'object' ? String(t.alt[t.bild] || '') : ''), '(max-width: 900px) 100vw, 50vw', true, true) +
          (hw ? '<span class="hero__tag">' + esc(hw) + '</span>' : '') + '</div>'
        : '<div class="door__scene" data-door="' + k + '"><canvas aria-hidden="true"></canvas></div>';
      return '<a class="door' + (t.bild ? ' door--foto' : '') + '" data-firma="' + k + '" href="' + pageOf(k) + '" style="' + brandStyle(co.design) + '">' + szene +
        '<div class="door__body">' + kicker(t.kicker) + '<h2>' + esc(t.titel) + '</h2><p>' + esc(t.text) + '</p>' +
        '<span class="door__go">' + esc(t.button) + icon('arrow') + '</span></div></a>';
    };
    var card = function (k) {
      var co = C[k];
      return '<div class="twin__card" style="' + brandStyle(co.design) + '"><h3>' + esc(co.firma.name) + '</h3>' + contactList(co.firma) +
        '<a class="arrow-link" href="' + pageOf(k) + '">' + esc((S[k] || {}).button || 'Zur Website') + icon('arrow') + '</a></div>';
    };
    return header('start', null) + '<main id="inhalt">' +
      '<section class="intro"><div class="wrap intro__grid"><div><div class="rise">' + kicker(S.kicker) + '</div><h1 class="rise rise-1">' + esc(S.titel) + '</h1></div>' +
      '<div class="rise rise-2"><p class="lead">' + esc(S.text) + '</p><a class="intro__tel" href="' + telHref(C.haustechnik.firma.telefon) + '">' + icon('phone') +
      '<span>' + esc(C.haustechnik.firma.telefon) + '<small>Telefon für beide Firmen</small></span></a></div></div></section>' +
      '<div class="split">' + door('haustechnik') + door('immobilien') + '</div>' +
      '<section class="sec" id="kontakt"><div class="wrap">' + head({ titel: S.adresseTitel, text: S.adresseText }) + '<div class="twin">' + card('haustechnik') + card('immobilien') + '</div></div></section>' +
      '</main>' + footer('start', null);
  }

  function legalPage(kind) {
    var R = C.rechtliches || {};
    var body;
    if (kind === 'impressum') {
      var box = function (co) {
        var f = co.firma, i = co.impressum || {};
        var rows = [
          ['Adresse', f.strasse + '\n' + f.plz + ' ' + f.ort + '\nSchweiz'],
          ['Telefon', f.telefon],
          ['E-Mail', f.email],
          ['Vertretungsberechtigt', i.vertretung],
          ['Handelsregister', i.register],
          ['Firmennummer', i.firmennummer],
          ['UID', i.uid],
          ['MWST-Nummer', i.mwst]
        ];
        return '<div class="legal__box"><h2>' + esc(f.name) + '</h2><dl>' + rows.map(function (r) {
          /* die MWST-Nummer gibt es nur bei Firmen im MWST-Register, darum ohne Hinweis «fehlt noch» */
          if (!r[1]) return (PREVIEW || DEMO) && r[0] !== 'MWST-Nummer' ? '<dt>' + r[0] + '</dt><dd>' + todo('fehlt noch') + '</dd>' : '';
          var v = esc(r[1]);
          if (r[0] === 'E-Mail') v = '<a href="' + esc(mailHref(r[1])) + '">' + v + '</a>';
          if (r[0] === 'Telefon') v = '<a href="' + telHref(r[1]) + '">' + v + '</a>';
          return '<dt>' + r[0] + '</dt><dd>' + v + '</dd>';
        }).join('') + '</dl></div>';
      };
      /* auf aderaimmobilien.ch zuerst die Adera Immobilien AG */
      var boxes = LIVE.home === 'immobilien' ? box(C.immobilien) + box(C.haustechnik) : box(C.haustechnik) + box(C.immobilien);
      body = '<h1>Impressum</h1><div class="legal__cols">' + boxes + '</div><div class="prose">' + md(R.impressumText) + '</div>';
    } else {
      /* nur Text vom Admin; HTML nur, wenn es von hier kommt */
      var hoster = typeof R.hoster === 'string' && R.hoster.trim() ? R.hoster : (PREVIEW || DEMO ? { html: todo('Hoster eintragen') } : 'unserem Hosting-Anbieter');
      body = '<h1>Datenschutzerklärung</h1><div class="prose">' + md(R.datenschutz, { hoster: hoster }) + '</div>';
    }
    return header('start', null) + '<main id="inhalt" class="legal"><div class="wrap">' + body +
      (R.stand ? '<p class="legal__stand">Stand: ' + esc(R.stand) + '</p>' : '') + '</div></main>' + footer('start', null);
  }

  /* ======================================================================
     Verhalten
     ====================================================================== */
  function initHeader() {
    var hdr = D.querySelector('.hdr');
    if (!hdr) return;
    var last = W.scrollY, ticking = false;
    /* Menü: den Abschnitt markieren, der die Linie bei 35 % der Fensterhöhe kreuzt */
    var spy = [].slice.call(hdr.querySelectorAll('.nav a[href^="#"]')).map(function (a) {
      return { a: a, s: D.getElementById(a.getAttribute('href').slice(1)) };
    }).filter(function (x) { return x.s; });
    function spyUpd() {
      var linie = W.innerHeight * 0.35, cur = null;
      spy.forEach(function (x) { var r = x.s.getBoundingClientRect(); if (r.top <= linie && r.bottom > linie) cur = x; });
      spy.forEach(function (x) {
        x.a.classList.toggle('is-current', x === cur);
        if (x === cur) x.a.setAttribute('aria-current', 'true'); else x.a.removeAttribute('aria-current');
      });
    }
    function upd() {
      ticking = false;
      var y = W.scrollY;
      hdr.classList.toggle('is-scrolled', y > 8);
      if (!BODY.classList.contains('nav-open')) {
        if (y > 360 && y > last + 4) hdr.classList.add('is-hidden');
        else if (y < last - 4 || y <= 360) hdr.classList.remove('is-hidden');
      }
      last = y;
      if (spy.length) spyUpd();
    }
    on(W, 'scroll', function () { if (!ticking) { ticking = true; requestAnimationFrame(upd); } }, { passive: true });
    upd();
    var b = hdr.querySelector('.burger'), m = D.getElementById('mnav');
    if (!b || !m) return;
    /* offenes Handy-Menü: Inhalt und Fuss dahinter sind für Tab und Screenreader gesperrt */
    var dahinter = [D.getElementById('inhalt'), D.getElementById('fuss')].filter(Boolean);
    function setNav(o) {
      b.setAttribute('aria-expanded', String(o));
      m.classList.toggle('is-open', o);
      BODY.classList.toggle('nav-open', o);
      BODY.style.overflow = o ? 'hidden' : '';
      dahinter.forEach(function (el) { el.inert = o; });
      if (o) hdr.classList.remove('is-hidden');
    }
    on(b, 'click', function () { setNav(b.getAttribute('aria-expanded') !== 'true'); });
    on(m, 'click', function (e) { if (e.target.closest('a')) setNav(false); });
    on(D, 'keydown', function (e) { if (e.key === 'Escape' && BODY.classList.contains('nav-open')) { setNav(false); b.focus(); } });
    /* Fenster breiter als das Handy-Menü (site.css, 1080 px): Menü schliessen, sonst bleibt der Inhalt gesperrt */
    var breit = W.matchMedia ? W.matchMedia('(min-width: 1081px)') : null;
    if (breit && breit.addEventListener) on(breit, 'change', function () { if (breit.matches && BODY.classList.contains('nav-open')) setNav(false); });
  }

  /* Bild über ganze Fläche (Bildfolge, Video) */
  function cover(iso, src, w, h) {
    if (!w || !h) return;
    var c = iso.ctx;
    c.save();
    c.setTransform(iso.dpr, 0, 0, iso.dpr, 0, 0);
    var s = Math.max(iso.w / w, iso.h / h), dw = w * s, dh = h * s;
    c.drawImage(src, (iso.w - dw) / 2, (iso.h - dh) / 2, dw, dh);
    c.restore();
  }
  function flatScene(n, draw, extra) {
    var sc = { steps: n, bounds: [[0, 1], [0, 1], [0, 1]], cameras: function () { return [{ t: 0, x: 0, y: 0, z: 0, zoom: 1 }]; }, draw: draw };
    for (var k in extra) sc[k] = extra[k];
    return sc;
  }
  /* Bildfolge aus dem Admin: manifest { base, count, ext, pad } oder { urls: [...] } */
  function frameScene(m, n) {
    var count = m.urls ? m.urls.length : m.count | 0, imgs = [], story = null, queue = [], qi = 0, timer = 0;
    var padN = m.pad || 4, ext = m.ext || 'jpg';
    function url(i) { if (m.urls) return m.urls[i]; var s = String(i); while (s.length < padN) s = '0' + s; return m.base + s + '.' + ext; }
    function load(i) {
      if (imgs[i]) return;
      var im = new Image();
      im.decoding = 'async';
      im.onload = function () { im.ok = true; if (story) story.kick(true); };
      im.src = url(i);
      imgs[i] = im;
    }
    [16, 8, 4, 2, 1].forEach(function (st) { for (var i = 0; i < count; i += st) queue.push(i); });
    function pump() { for (var c = 0; c < 8 && qi < queue.length; c++) load(queue[qi++]); if (qi < queue.length) timer = setTimeout(pump, 90); }
    pump();
    function nearest(i) {
      for (var d = 0; d < count; d++) {
        var a = imgs[i - d], b = imgs[i + d];
        if (a && a.ok) return a;
        if (b && b.ok) return b;
      }
      return null;
    }
    return flatScene(n, function (iso, t) {
      /* zwischen zwei Bildern weich überblenden (wichtig bei wenigen Fotos) */
      var p = clamp(t / n, 0, 1) * (count - 1), i0 = Math.floor(p), k = p - i0;
      var a = nearest(i0), b = imgs[i0 + 1];
      if (a) cover(iso, a, a.naturalWidth, a.naturalHeight);
      if (b && b.ok && k > 0.01) {
        iso.ctx.globalAlpha = k;
        cover(iso, b, b.naturalWidth, b.naturalHeight);
        iso.ctx.globalAlpha = 1;
      }
    }, { attach: function (s) { story = s; }, stop: function () { clearTimeout(timer); } });
  }
  /* Video direkt (langsamer als Bildfolge, aber ohne Umwandlung) */
  function videoScene(src, n) {
    var v = D.createElement('video'), story = null, want = 0, busy = false;
    v.muted = true; v.playsInline = true; v.preload = 'auto';
    v.setAttribute('muted', ''); v.setAttribute('playsinline', '');
    v.src = src;
    function seek() {
      if (!v.duration || busy || Math.abs(v.currentTime - want) < 0.03) return;
      busy = true;
      try { v.currentTime = want; } catch (e) { busy = false; }
    }
    v.addEventListener('seeked', function () { busy = false; if (story) story.kick(true); seek(); });
    v.addEventListener('loadeddata', function () { if (story) story.kick(true); });
    return flatScene(n, function (iso, t) {
      if (v.duration) { want = clamp(t / n, 0, 1) * Math.max(0, v.duration - 0.05); seek(); }
      if (v.readyState >= 2) cover(iso, v, v.videoWidth, v.videoHeight);
    }, { attach: function (s) { story = s; }, stop: function () { v.removeAttribute('src'); v.load(); } });
  }

  function initStories() {
    var A = W.AderaIso;
    [].forEach.call(D.querySelectorAll('[data-story]'), function (root) {
      var key = root.getAttribute('data-story'), s = (C[key] || {}).story || {};
      var n = root.querySelectorAll('[data-story-card]').length;
      var scene = null;
      if (s.medium === 'bilder' && s.bilderfolge && s.bilderfolge.count) scene = frameScene(s.bilderfolge, n);
      else if (s.medium === 'video' && s.video) scene = videoScene(s.video, n);
      else scene = sceneFor(key);
      if (!A || !scene) { root.classList.add('story--static'); return; }
      if (scene === sceneFor(key) && key === 'immobilien') W.ADERA_ACCENT = brand(C.immobilien.design).brand;
      root.classList.toggle('story--media', scene !== sceneFor(key));
      var stage = root.querySelector('[data-story-stage]'), real = root.querySelector('.story__real');
      var st = new A.Story(root, scene, {
        onDraw: real ? function (t) {
          /* am Schluss: von der Zeichnung zum echten Foto */
          stage.style.setProperty('--real', clamp((t - (n - 0.6)) / 0.4, 0, 1).toFixed(3));
        } : null
      });
      if (scene.attach) scene.attach(st);
      st._scene = scene;
      running.push(st);
    });
  }

  function weich(t) { return t * t * (3 - 2 * t); }
  var KORN = 0.06;   /* Stärke vom Korn über den Bauphasen (0 = aus) */

  /* Einbau-Karte für zwei Bauphasen: wo hat sich etwas geändert und in welcher Reihenfolge erscheint es?
     Gerechnet in Bühnen-Koordinaten (wie das Bild mit object-fit: cover angezeigt wird).
     art «unten»: von unten nach oben (das Haus wächst). «oben»: von oben nach unten (Gerüst kommt weg).
     Sonst (Montage): ein Teil nach dem anderen, von links nach rechts.
     Ergebnis: RGBA-Raster, Rot = Zeitpunkt (0 bis 1), Grün = gehört zu einem Teil (sonst Hintergrund). */
  function einbauKarte(a, b, art, aa, ab) {
    var G = 160, R = Math.max(40, Math.min(400, Math.round(G * aa.ch / aa.cw))), N = G * R, c = D.createElement('canvas'), x, A, B, BH = null, i;
    c.width = G; c.height = R;
    try {
      x = c.getContext('2d', { willReadFrequently: true });
      var f = G / aa.cw;
      x.drawImage(a, aa.ox * f, aa.oy * f, aa.iw * aa.s * f, aa.ih * aa.s * f); A = x.getImageData(0, 0, G, R).data;
      x.clearRect(0, 0, G, R);
      f = G / ab.cw;
      x.drawImage(b, ab.ox * f, ab.oy * f, ab.iw * ab.s * f, ab.ih * ab.s * f); B = x.getImageData(0, 0, G, R).data;
      if (art !== 'licht') {   /* das neue Bild dreimal feiner, nur für die Kanten */
        c.width = G * 3; c.height = R * 3; f *= 3;
        x.drawImage(b, ab.ox * f, ab.oy * f, ab.iw * ab.s * f, ab.ih * ab.s * f); BH = x.getImageData(0, 0, G * 3, R * 3).data;
      }
    } catch (e) { return null; }   /* Bild von fremder Domain */
    function glatt(v, r) {   /* Kastenfilter, zweimal waagrecht und senkrecht */
      var t = new Float32Array(N), u = v;
      for (var k = 0; k < 2; k++) {
        for (var y = 0; y < R; y++) for (var q = 0; q < G; q++) { var s = 0, z = 0; for (var d = -r; d <= r; d++) { var p = q + d; if (p >= 0 && p < G) { s += u[y * G + p]; z++; } } t[y * G + q] = s / z; }
        var w = new Float32Array(N);
        for (y = 0; y < R; y++) for (q = 0; q < G; q++) { s = 0; z = 0; for (d = -r; d <= r; d++) { p = y + d; if (p >= 0 && p < R) { s += t[p * G + q]; z++; } } w[y * G + q] = s / z; }
        u = w;
      }
      return u;
    }
    var m = new Uint8Array(N), m2, licht = art === 'licht', dk = null, o;
    if (licht) {
      /* Abend: alles wird dunkler (dk = Faktor pro Farbkanal). Wo B trotzdem hell und warm ist, brennt Licht. */
      var sA = [1, 1, 1], sB = [0, 0, 0];
      for (i = 0; i < N; i++) for (o = 0; o < 3; o++) { sA[o] += A[i * 4 + o]; sB[o] += B[i * 4 + o]; }
      dk = sA.map(function (v, k) { return clamp(sB[k] / v, 0.05, 1.2); });
      var hell = new Float32Array(N);
      for (i = 0; i < N; i++) {
        o = i * 4;
        var erwartet = 0.3 * A[o] * dk[0] + 0.59 * A[o + 1] * dk[1] + 0.11 * A[o + 2] * dk[2];
        hell[i] = B[o] > B[o + 2] + 6 ? 0.3 * B[o] + 0.59 * B[o + 1] + 0.11 * B[o + 2] - erwartet * 1.2 : 0;
      }
      hell = glatt(hell, 1);
      for (i = 0; i < N; i++) m[i] = hell[i] > 34 ? 1 : 0;
    } else {
      /* Unterschied, ohne die allgemeine Helligkeit (das KI-Foto ist pro Phase etwas anders belichtet) */
      var sa = 0, sb = 0, dif = new Float32Array(N);
      for (i = 0; i < N; i++) { sa += A[i * 4] + A[i * 4 + 1] + A[i * 4 + 2]; sb += B[i * 4] + B[i * 4 + 1] + B[i * 4 + 2]; }
      var off = (sb - sa) / N / 3;
      for (i = 0; i < N; i++) { o = i * 4; dif[i] = Math.abs(B[o] - A[o] - off) + Math.abs(B[o + 1] - A[o + 1] - off) + Math.abs(B[o + 2] - A[o + 2] - off); }
      dif = glatt(dif, 1);
      for (i = 0; i < N; i++) m[i] = dif[i] > 48 ? 1 : 0;
    }
    function morph(v, wachsen) {   /* ausdehnen oder schrumpfen um eine Zelle */
      var o2 = new Uint8Array(N);
      for (var y = 0; y < R; y++) for (var q = 0; q < G; q++) {
        var j = y * G + q, h = wachsen ? 0 : 1;
        for (var dy = -1; dy <= 1; dy++) for (var dx = -1; dx <= 1; dx++) {
          var yy = y + dy, xx = q + dx, val = yy < 0 || yy >= R || xx < 0 || xx >= G ? (wachsen ? 0 : 1) : v[yy * G + xx];
          if (wachsen && val) h = 1; if (!wachsen && !val) h = 0;
        }
        o2[j] = h;
      }
      return o2;
    }
    m = morph(morph(morph(m, true), false), true);
    /* zusammenhängende Teile */
    var lab = new Int32Array(N).fill(-1), teile = [], st = [];
    for (i = 0; i < N; i++) {
      if (!m[i] || lab[i] >= 0) continue;
      var T = { n: 0, x0: G, x1: 0, y0: R, y1: 0, sx: 0 }, id = teile.length;
      lab[i] = id; st.push(i);
      while (st.length) {
        var j = st.pop(), y = (j / G) | 0, q = j - y * G;
        T.n++; T.sx += q; if (q < T.x0) T.x0 = q; if (q > T.x1) T.x1 = q; if (y < T.y0) T.y0 = y; if (y > T.y1) T.y1 = y;
        if (q > 0 && m[j - 1] && lab[j - 1] < 0) { lab[j - 1] = id; st.push(j - 1); }
        if (q < G - 1 && m[j + 1] && lab[j + 1] < 0) { lab[j + 1] = id; st.push(j + 1); }
        if (y > 0 && m[j - G] && lab[j - G] < 0) { lab[j - G] = id; st.push(j - G); }
        if (y < R - 1 && m[j + G] && lab[j + G] < 0) { lab[j + G] = id; st.push(j + G); }
      }
      teile.push(T);
    }
    /* winzige Teile (Rauschen) blenden einfach mit */
    var klein = Math.max(4, N * 0.0004);
    /* Bei Licht: riesige Flächen (Himmel, ganze Fassade) sind keine Leuchten, die gehen mit der Dämmerung */
    var riesig = licht ? N * 0.05 : Infinity;
    function zaehlt(T) { return T.n >= klein && T.n <= riesig; }
    m2 = new Uint8Array(N);
    for (i = 0; i < N; i++) if (m[i] && zaehlt(teile[lab[i]])) m2[i] = 1;
    var gross = teile.filter(zaehlt);
    var montage = art !== 'unten' && art !== 'oben' && !licht;
    /* Wie ein Zeitraffer: jedes Stück erscheint als Ganzes, ohne Überblenden. Grosse Teile (das wachsende Haus,
       eine ganze Wand) werden in Stücke zerlegt, und zwar den Kanten im neuen Bild entlang (Plattenfugen, Ecken,
       Bodenlinie, Geschossdecke). So kommt eine Wand Platte um Platte und die Grenze zwischen schon fertig und noch
       nicht liegt auf einer echten Kante, nicht als gerade Linie quer durchs Bild. */
    var eh = new Float32Array(N), ev = new Float32Array(N);   /* Kante über bzw. links von der Zelle, 0..1 */
    if (BH) {
      var W3 = G * 3, H3 = R * 3, L3 = new Float32Array(W3 * H3);
      for (i = 0; i < W3 * H3; i++) L3[i] = 0.3 * BH[i * 4] + 0.59 * BH[i * 4 + 1] + 0.11 * BH[i * 4 + 2];
      for (var cy = 0; cy < R; cy++) for (var cx = 0; cx < G; cx++) {
        var sh = 0, sv = 0;
        for (var u = 0; u < 3; u++) {
          var mh = 0, mv = 0;
          for (var dd = -1; dd <= 1; dd++) {
            var rr = cy * 3 + dd, cc = cx * 3 + u;
            if (rr >= 1 && rr < H3) mh = Math.max(mh, Math.abs(L3[rr * W3 + cc] - L3[(rr - 1) * W3 + cc]));
            rr = cy * 3 + u; cc = cx * 3 + dd;
            if (cc >= 1 && cc < W3) mv = Math.max(mv, Math.abs(L3[rr * W3 + cc] - L3[rr * W3 + cc - 1]));
          }
          sh += mh; sv += mv;
        }
        eh[cy * G + cx] = Math.min(1, sh / 120); ev[cy * G + cx] = Math.min(1, sv / 120);
      }
    }
    var pid = new Int32Array(N).fill(-1), stuecke = [], nId = 0;
    var maxN = N * 0.035, minH = Math.max(3, Math.round(R * 0.05)), minW = Math.max(3, Math.round(G * 0.05));
    function stueck(zellen, T) {
      var P = { id: nId++, T: T, z: zellen, n: zellen.length, x0: G, x1: 0, y0: R, y1: 0, cx: 0, cy: 0, s: 0 };
      for (var k = 0; k < zellen.length; k++) {
        var j = zellen[k], y = (j / G) | 0, q = j - y * G;
        pid[j] = P.id; P.cx += q; P.cy += y;
        if (q < P.x0) P.x0 = q; if (q > P.x1) P.x1 = q; if (y < P.y0) P.y0 = y; if (y > P.y1) P.y1 = y;
      }
      P.cx /= P.n || 1; P.cy /= P.n || 1;
      return P;
    }
    /* günstigste Naht durchs Stück (quer = waagrecht, sonst senkrecht), im mittleren Teil, schräg um höchstens
       eine Zelle pro Schritt. Billig ist sie auf einer Kante und dort, wo sie gar nicht durchs Stück geht. */
    function naht(P, quer) {
      var a0 = quer ? P.x0 : P.y0, a1 = quer ? P.x1 : P.y1, b0 = quer ? P.y0 : P.x0, b1 = quer ? P.y1 : P.x1;
      var rand = Math.max(1, Math.round((b1 - b0 + 1) * 0.3)), lo = b0 + rand, hi = b1 + 1 - rand;
      if (hi < lo) return null;
      var nA = a1 - a0 + 1, nB = hi - lo + 1, kost = new Float32Array(nA * nB), von = new Int8Array(nA * nB), a, s, d;
      for (a = 0; a < nA; a++) for (s = 0; s < nB; s++) {
        var j1 = quer ? (lo + s) * G + a0 + a : (a0 + a) * G + lo + s, j0 = quer ? j1 - G : j1 - 1;
        var k = pid[j1] === P.id || pid[j0] === P.id ? 1 - (quer ? eh[j1] : ev[j1]) : 0.1;
        if (a) {
          var best = Infinity, bd = 0;
          for (d = -1; d <= 1; d++) { var s2 = s + d; if (s2 >= 0 && s2 < nB) { var v2 = kost[(a - 1) * nB + s2] + (d ? 0.15 : 0); if (v2 < best) { best = v2; bd = d; } } }
          k += best; von[a * nB + s] = bd;
        }
        kost[a * nB + s] = k;
      }
      var sMin = 0;
      for (s = 1; s < nB; s++) if (kost[(nA - 1) * nB + s] < kost[(nA - 1) * nB + sMin]) sMin = s;
      var lin = new Int32Array(nA), wert = kost[(nA - 1) * nB + sMin];
      for (a = nA - 1, s = sMin; a >= 0; a--) { lin[a] = lo + s; s += von[a * nB + s]; }
      return { quer: quer, a0: a0, lin: lin, k: wert / nA };
    }
    var stapel = [];
    gross.forEach(function (T) { T.zl = []; });
    for (i = 0; i < N; i++) if (m2[i]) teile[lab[i]].zl.push(i);
    gross.forEach(function (T) { stapel.push(stueck(T.zl, T)); T.zl = null; });
    var schichtig = art === 'unten' || art === 'oben';
    while (stapel.length) {
      var P = stapel.pop(), bw = P.x1 - P.x0 + 1, bh = P.y1 - P.y0 + 1;
      if (licht || P.n <= maxN) { stuecke.push(P); continue; }
      var nq = bh >= minH * 2 ? naht(P, true) : null, ns = bw >= minW * 2 ? naht(P, false) : null;
      if (nq && ns) {   /* lange, schmale Stücke eher quer zur Länge schneiden; beim Aufbau lieber in Schichten */
        var fq = nq.k * (bw > bh * 2 ? 1.5 : 1) * (schichtig ? 0.85 : 1), fs = ns.k * (bh > bw * 2 ? 1.5 : 1);
        if (fq <= fs) ns = null; else nq = null;
      }
      var nt = nq || ns;
      if (!nt) { stuecke.push(P); continue; }
      var vor = [], nach = [];
      for (var k2 = 0; k2 < P.n; k2++) {
        var jj = P.z[k2], yy2 = (jj / G) | 0, xx2 = jj - yy2 * G;
        (nt.quer ? yy2 < nt.lin[xx2 - nt.a0] : xx2 < nt.lin[yy2 - nt.a0]) ? vor.push(jj) : nach.push(jj);
      }
      if (!vor.length || !nach.length) { stuecke.push(P); continue; }
      stapel.push(stueck(vor, P.T), stueck(nach, P.T));
    }
    if (licht) {   /* Lichter gehen nacheinander an, in gemischter, aber immer gleicher Reihenfolge */
      var L = stuecke.length;
      stuecke.forEach(function (S) { var z = Math.sin(S.cx * 12.9898 + S.y0 * 78.233) * 43758.5453; S.zz = z - Math.floor(z); });
      stuecke.slice().sort(function (P, Q) { return P.zz - Q.zz; }).forEach(function (S, k) { S.s = 0.42 + 0.5 * (L > 1 ? k / (L - 1) : 0); });
    } else {
      /* Montage: ein Teil nach dem anderen, von links nach rechts, jedes von unten nach oben. Sonst Schicht um
         Schicht von unten (bei «oben» von oben), in der Schicht von links nach rechts. */
      var sch = function (S) { return Math.round(S.cy / (R * 0.08)); };
      stuecke.forEach(function (S) { S.tx = S.T.sx / S.T.n; });
      if (montage) stuecke.sort(function (P, Q) { return P.T === Q.T ? sch(Q) - sch(P) || P.cx - Q.cx : P.tx - Q.tx; });
      else if (art === 'oben') stuecke.sort(function (P, Q) { return sch(P) - sch(Q) || P.cx - Q.cx; });
      else stuecke.sort(function (P, Q) { return sch(Q) - sch(P) || P.cx - Q.cx; });
      var K = stuecke.length;
      stuecke.forEach(function (S, k) { S.s = K > 1 ? k / (K - 1) : 0.5; });
    }
    var ord = new Float32Array(N);
    stuecke.forEach(function (S) { for (var k = 0; k < S.n; k++) ord[S.z[k]] = S.s; });
    /* Rand rund um ein Teil: gleicher Zeitpunkt wie das Teil (den spätesten der Nachbarn). Sonst bleibt beim
       Wechsel ein halb durchsichtiger Umriss vom alten oder neuen Bild stehen. */
    var gesetzt = Uint8Array.from(m2);
    for (var runde = 0; runde < 3; runde++) {
      var neu = [];
      for (i = 0; i < N; i++) {
        if (gesetzt[i]) continue;
        var ry = (i / G) | 0, rx = i - ry * G, best = -1;
        for (var dy = -1; dy <= 1; dy++) for (var dx = -1; dx <= 1; dx++) {
          var ny = ry + dy, nx = rx + dx;
          if (ny < 0 || ny >= R || nx < 0 || nx >= G) continue;
          var nj = ny * G + nx;
          if (gesetzt[nj] && ord[nj] > best) best = ord[nj];
        }
        if (best >= 0) neu.push(i, best);
      }
      for (var z = 0; z < neu.length; z += 2) { ord[neu[z]] = neu[z + 1]; gesetzt[neu[z]] = 1; }
    }
    var daten = new Uint8Array(N * 4);
    for (i = 0; i < N; i++) { daten[i * 4] = Math.round(ord[i] * 255); daten[i * 4 + 1] = gesetzt[i] ? 255 : 0; daten[i * 4 + 3] = 255; }
    return { g: G, r: R, daten: daten, w: licht ? 0.02 : 0.006, licht: licht, dk: dk, teile: gross.length, stuecke: stuecke.length };
  }

  /* Zeichnet zwei Bauphasen mit WebGL übereinander, gesteuert von der Einbau-Karte. Gibt null zurück ohne WebGL. */
  function Einbau(cv) {
    var gl = null;
    try { gl = cv.getContext('webgl', { alpha: false, antialias: false, depth: false, stencil: false, premultipliedAlpha: false }); } catch (e) { gl = null; }
    if (!gl) return null;
    var VS = 'attribute vec2 p;varying vec2 v;void main(){v=vec2(p.x*.5+.5,.5-p.y*.5);gl_Position=vec4(p,0.,1.);}';
    /* Teile springen einzeln vom alten ins neue Bild (k.r = Zeitpunkt), der Hintergrund wechselt kurz am Anfang.
       Licht (lm): zuerst wird es überall Abend (a mal dk), dann geht Leuchte um Leuchte an.
       Dazu ein feines, festes Korn wie bei einem Foto (Z), damit die Flächen nicht künstlich glatt wirken. */
    var FS = '#ifdef GL_FRAGMENT_PRECISION_HIGH\nprecision highp float;\n#else\nprecision mediump float;\n#endif\n' +
      'varying vec2 v;uniform sampler2D A,B,K,Z;uniform vec4 ua,ub;uniform vec2 zs;uniform float t,w,lm,korn;uniform vec3 dk;' +
      'void main(){vec2 pa=v*ua.xy+ua.zw,pb=v*ub.xy+ub.zw;vec3 a=texture2D(A,pa).rgb,b=texture2D(B,pb).rgb;vec2 k=texture2D(K,v).rg;' +
      'float m=smoothstep(.25,.75,k.g);vec3 c;' +
      'if(lm>.5){float d=smoothstep(0.,.55,t),an=smoothstep(k.r-w,k.r+w,t);' +
      'c=mix(mix(a,b,d),mix(mix(a,a*dk,d),b,an),m);}' +
      'else{float tl=t*(1.+2.*w)-w,lo=smoothstep(k.r-w,k.r+w,tl),gx=smoothstep(0.,.3,t);' +
      'c=mix(a,b,mix(gx,lo,m));}' +
      'gl_FragColor=vec4(c+(texture2D(Z,gl_FragCoord.xy*zs).r-.5)*korn,1.);}';
    function shader(typ, src) { var s = gl.createShader(typ); gl.shaderSource(s, src); gl.compileShader(s); return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null; }
    var vs = shader(gl.VERTEX_SHADER, VS), fs = shader(gl.FRAGMENT_SHADER, FS);
    if (!vs || !fs) return null;
    var pr = gl.createProgram();
    gl.attachShader(pr, vs); gl.attachShader(pr, fs); gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return null;
    gl.useProgram(pr);
    var buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    var lp = gl.getAttribLocation(pr, 'p');
    gl.enableVertexAttribArray(lp); gl.vertexAttribPointer(lp, 2, gl.FLOAT, false, 0, 0);
    var U = {}; ['A', 'B', 'K', 'Z', 'ua', 'ub', 'zs', 't', 'w', 'lm', 'korn', 'dk'].forEach(function (k) { U[k] = gl.getUniformLocation(pr, k); });
    gl.uniform1i(U.A, 0); gl.uniform1i(U.B, 1); gl.uniform1i(U.K, 2); gl.uniform1i(U.Z, 4);
    function neuTex() {
      var tx = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tx);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return tx;
    }
    var cache = [], kTex = neuTex(), kNow = null, weg = false;
    /* Korn: 256 x 256 Zufallswerte (ungefähr normalverteilt), fest pro Seitenaufruf, eine Zelle pro Bildschirmpunkt.
       Ohne genaue Rechnung im Shader (einfache Handys) lieber ohne Korn als mit Muster. */
    var ZN = 256, zd = new Uint8Array(ZN * ZN), hp = gl.getShaderPrecisionFormat ? gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER, gl.HIGH_FLOAT) : null;
    for (var q = 0; q < zd.length; q++) zd[q] = Math.round((Math.random() + Math.random() + Math.random()) / 3 * 255);
    gl.activeTexture(gl.TEXTURE4);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, ZN, ZN, 0, gl.LUMINANCE, gl.UNSIGNED_BYTE, zd);
    gl.uniform2f(U.zs, 1 / ZN, 1 / ZN);
    gl.uniform1f(U.korn, hp && hp.precision > 0 ? KORN : 0);
    cv.addEventListener('webglcontextlost', function (e) { e.preventDefault(); weg = true; }, false);
    /* höchstens drei Bilder auf der Grafikkarte (vorher, jetzt, nächstes) */
    function tex(im) {
      for (var i = 0; i < cache.length; i++) if (cache[i].im === im) { var c = cache.splice(i, 1)[0]; cache.push(c); return c.tx; }
      if (cache.length >= 3) gl.deleteTexture(cache.shift().tx);
      var tx = neuTex();
      try { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, im); } catch (e) { gl.deleteTexture(tx); return null; }
      cache.push({ im: im, tx: tx });
      return tx;
    }
    function abb(au) { var w = au.iw * au.s, h = au.ih * au.s; return [au.cw / w, au.ch / h, -au.ox / w, -au.oy / h]; }
    return {
      groesse: function (au) {
        var dpr = clamp(Math.min(W.devicePixelRatio || 1, au ? 1 / au.s : 2), 1, 2);
        var w = Math.max(1, Math.round(cv.offsetWidth * dpr)), h = Math.max(1, Math.round(cv.offsetHeight * dpr));
        if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
      },
      vorladen: function (im) { if (!weg && im && im.complete && im.naturalWidth) { gl.activeTexture(gl.TEXTURE3); tex(im); } },
      zeichne: function (a, b, aa, ab, karte, t) {
        if (weg || gl.isContextLost()) return false;
        this.groesse(aa);
        gl.activeTexture(gl.TEXTURE0); var ta = tex(a);
        gl.activeTexture(gl.TEXTURE1); var tb = tex(b);
        if (!ta || !tb) return false;
        gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, ta);
        gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, tb);
        gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, kTex);
        if (kNow !== karte) {
          gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, karte.g, karte.r, 0, gl.RGBA, gl.UNSIGNED_BYTE, karte.daten);
          kNow = karte;
        }
        gl.viewport(0, 0, cv.width, cv.height);
        gl.uniform4fv(U.ua, abb(aa)); gl.uniform4fv(U.ub, abb(ab));
        gl.uniform1f(U.t, t); gl.uniform1f(U.w, karte.w || 0.05);
        gl.uniform1f(U.lm, karte.licht ? 1 : 0); gl.uniform3fv(U.dk, karte.dk || [1, 1, 1]);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        return true;
      },
      /* Ablauf weit weg vom Bildschirm: Bilder aus der Grafikkarte nehmen (mehrere Abläufe pro Seite) */
      leeren: function () {
        if (weg || gl.isContextLost()) return;
        cache.forEach(function (c) { gl.deleteTexture(c.tx); });
        cache = []; kNow = null;
      }
    };
  }

  /* Bauphasen auf der Bühne. Die Bühne bleibt stehen, die Kamera fährt langsam auf das Haus zu.
     Jede neue Phase kommt Teil für Teil dazu, wie bei einem Zeitraffer.
     Ganze Seite (bau--seite): Die Bühne steht fest hinter allen Abschnitten. Zwischen den Abschnitten sind Fenster
     offen, in jedem Fenster kommt ein Schritt dazu. Solange ein Abschnitt den Bau verdeckt, steht der Bau still. */
  var FENSTER = 100;   /* Höhe eines Fensters pro Schritt, in Prozent der Bildschirmhöhe (so hoch wie die Bühne: die Karte wird nicht abgeschnitten) */
  function initPhasen() {
    var mq = W.matchMedia ? W.matchMedia('(prefers-reduced-motion: no-preference)') : null;
    var SVH = W.CSS && CSS.supports && CSS.supports('height', '1svh') ? 'svh' : 'vh';
    [].forEach.call(D.querySelectorAll('[data-adera-bauablauf]'), function (bereich) {
      var buehne = bereich.querySelector('.bau__buehne'), kamera = bereich.querySelector('.bau__kamera');
      var bilder = [].slice.call(bereich.querySelectorAll('.bau__bild'));
      var imgs = bilder.map(function (b) { return b.querySelector('img'); });
      var arten = bilder.map(function (b) { return b.getAttribute('data-art'); });
      var texte = [].slice.call(bereich.querySelectorAll('.bau__phase'));
      var ziffern = [].slice.call(bereich.querySelectorAll('.bau__ziffer'));
      var ziele = [].slice.call(bereich.querySelectorAll('[data-bau-ziel]'));
      /* Hinweis, der mit dem Bild wechselt (z.B. «Visualisierung», am Schluss «Foto von unserer Baustelle») */
      var hinweisEl = bereich.querySelector('.bau__hinweis[data-hinweise]'), hinweise = null;
      if (hinweisEl) { try { hinweise = JSON.parse(hinweisEl.getAttribute('data-hinweise')); } catch (e) { hinweise = null; } }
      var auftakt = bereich.classList.contains('bau--auftakt'), seite = bereich.classList.contains('bau--seite');
      var infoKarte = bereich.querySelector('.bau__info'), hinweisBau = bereich.querySelector('.bau__hinweis');
      /* WebGL erst, wenn der Ablauf in die Nähe kommt; bei mehreren Abläufen pro Seite spart das Speicher */
      var glc = bereich.querySelector('.bau__gl'), einbau = null, glVersucht = false, weit = true, kartenGL = {}, glKey = '', masse = '';
      function glBereit() {
        if (!glVersucht) { glVersucht = true; einbau = glc && W.WebGLRenderingContext ? Einbau(glc) : null; }
        return einbau;
      }
      var n = bilder.length, HALT = 0.16, FEDER = 3;
      var aktiv = -1, geplant = false, fokus = null;
      function setAktiv(k) {
        if (k === aktiv) return;
        bereich.setAttribute('data-richtung', k < aktiv ? 'zurueck' : 'vor');
        [texte, ziffern].forEach(function (L) {
          L.forEach(function (el, i) {
            el.classList.toggle('is-weg', i === aktiv && i !== k);
            el.classList.toggle('is-on', i === k);
            if (el.tagName === 'ARTICLE') el.setAttribute('aria-hidden', String(i !== k));
          });
        });
        ziele.forEach(function (b, i) { b.classList.toggle('is-on', i === k); if (i === k) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current'); });
        if (hinweise && k >= 0) { var ht = String(hinweise[k] || ''); hinweisEl.textContent = ht; hinweisEl.hidden = !ht; }
        aktiv = k;
      }
      /* Bildausschnitt (object-fit: cover) in Bühnen-Pixel umrechnen */
      function ausschnitt(im) {
        var iw = im.naturalWidth, ih = im.naturalHeight, cw = kamera.offsetWidth, ch = kamera.offsetHeight;
        if (!iw || !ih || !cw || !ch) return null;
        if (!fokus) {
          var op = (W.getComputedStyle(im).objectPosition || '50% 50%').split(' ');
          fokus = [prozent(op[0]), prozent(op[1] || op[0])];
        }
        var s = Math.max(cw / iw, ch / ih);
        return { s: s, iw: iw, ih: ih, cw: cw, ch: ch, ox: (cw - iw * s) * fokus[0], oy: (ch - ih * s) * fokus[1] };
      }
      function bereit(im) { return im && im.complete && im.naturalWidth > 0; }
      /* «0%» ist ein gültiger Ausschnitt (oben oder links), nur Unlesbares wird zur Mitte */
      function prozent(v) { var x = parseFloat(v) / 100; return isNaN(x) ? 0.5 : x; }
      /* WebGL: welches Bildpaar, wie weit? Neue Teile erscheinen dort, wo sie eingebaut werden. */
      function glZeichnen(phase) {
        if (n < 2) return false;
        var ib = 0, t = 0;
        for (var k = 1; k < n; k++) { var tk = clamp((phase - (k - 1) - HALT) / (1 - 2 * HALT), 0, 1); if (tk > 0) { ib = k; t = tk; } }
        if (!ib) { ib = 1; t = 0; }
        var ia = ib - 1, a = imgs[ia], b = imgs[ib];
        if (!bereit(a) || !bereit(b)) return false;
        var aa = ausschnitt(a), ab = ausschnitt(b);
        if (!aa || !ab) return false;
        /* andere Grösse der Bühne (Fenster gedreht, Handy-Leiste): Karten neu rechnen */
        var gr = aa.cw + 'x' + aa.ch;
        if (gr !== masse) { masse = gr; kartenGL = {}; }
        var key = ia + '>' + ib + '@' + a.currentSrc + '|' + b.currentSrc;
        if (kartenGL[key] === undefined) kartenGL[key] = einbauKarte(a, b, arten[ib], aa, ab);
        var karte = kartenGL[key];
        if (!karte || !einbau.zeichne(a, b, aa, ab, karte, t)) return false;
        if (key !== glKey) {
          glKey = key;
          var naechstes = imgs[ib + 1];
          if (naechstes) setTimeout(function () { if (einbau) einbau.vorladen(naechstes); }, 80);
        }
        return true;
      }

      /* ---- Film zwischen den Bildern ----
         Pro Übergang ein kurzer Film als Einzelbilder (Teil 1 = Bild 1 → 2 usw., film.json im Ordner). Beim Scrollen läuft
         der Film vor und zurück; in der Ruhe stehen die scharfen Bilder. Geladen wird nur der Teil in der Nähe, zuerst
         grob (Anfang, Ende, Mitte), dann fein. Handy im Hochformat: schmaler Ausschnitt (m/), sonst die ganze Breite (d/).
         Ohne Film, solange Bilder fehlen oder mit Datensparmodus: der normale Übergang. */
      var filmPfad = bereich.getAttribute('data-film') || '', filmCv = bereich.querySelector('.bau__film'), film = null;
      if (/^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(filmPfad)) filmPfad = '';
      function sparen() { var c = W.navigator && navigator.connection; return !!(c && c.saveData); }
      /* Film vorhanden (oder noch am Laden): dann kein WebGL, siehe zeichnen() */
      function filmKommt() { return !!(filmPfad && filmCv && W.fetch && !sparen() && !(film && film.aus)); }
      var filmWartet = false;
      function filmStart() {
        if (film || !filmPfad || !filmCv || !W.fetch || sparen()) return;
        /* erst nach dem Laden der Seite, damit Startbild und Schrift zuerst kommen */
        if (D.readyState !== 'complete') {
          if (!filmWartet) { filmWartet = true; on(W, 'load', function () { setTimeout(function () { filmStart(); einplanen(); }, 300); }); }
          return;
        }
        film = { m: null, bild: {}, warte: [], laeuft: 0, plan: '', reihen: {} };
        var f0 = film;
        function ohneFilm() { f0.aus = true; einplanen(); }   /* kein Film: wieder mit WebGL (filmKommt) */
        fetch(filmPfad + '/film.json', { cache: 'no-cache' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (m) {
          var bz = m && (Array.isArray(m.bilder) ? m.bilder : [m.bilder]);
          if (!m || !(m.teile > 0) || !m.d || !bz.length || !bz.every(function (x) { return x > 1; }) || (bz.length > 1 && bz.length < m.teile)) return ohneFilm();
          film.m = m;
          einplanen();
        }).catch(ohneFilm);
      }
      /* Ladereihenfolge in einem Teil: Anfang, Ende, Mitte, dann immer feiner */
      function filmReihe(B) {
        var r = [0, B - 1], st = B - 1, j;
        while (st > 1) {
          var hl = st / 2;
          for (var x = hl; x < B - 1; x += st) { j = Math.round(x); if (r.indexOf(j) < 0) r.push(j); }
          st = hl;
        }
        for (j = 0; j < B; j++) if (r.indexOf(j) < 0) r.push(j);
        return r;
      }
      /* Bilder pro Teil: eine Zahl für alle Teile oder eine Liste (nur die scharfen Bilder eines Teils) */
      function filmZahl(teil) { var b = film.m.bilder; return Array.isArray(b) ? +b[teil - 1] || 0 : +b; }
      function filmUrl(b) { return filmPfad + '/' + b.satz + '/' + b.teil + '-' + (b.j < 9 ? '0' : '') + (b.j + 1) + '.' + (film.m.typ || 'webp'); }
      function filmPumpe() {
        while (film.laeuft < 6 && film.warte.length) {
          var b = film.warte.shift();
          if (b.weg || b.ok || b.laedt) continue;
          b.laedt = true; film.laeuft++;
          (function (b) {
            var im = new Image();
            im.decoding = 'async';
            /* erst nach dem Dekodieren verwenden, sonst dekodiert drawImage im Hauptthread (Ruckeln beim Scrollen) */
            im.onload = function () {
              function da() { film.laeuft--; b.laedt = false; if (!b.weg) { b.im = im; b.ok = true; einplanen(); } filmPumpe(); }
              if (im.decode) im.decode().then(da, da); else da();
            };
            im.onerror = function () { film.laeuft--; b.laedt = false; b.fehler = true; filmPumpe(); };
            im.src = filmUrl(b);
          })(b);
        }
      }
      /* Teil «teil» zuerst, dann die Nachbarn; weiter entfernte Teile aus dem Speicher nehmen */
      function filmPlan(teil, satz, vor) {
        var key = satz + teil + (vor ? '+' : '-') + (filmGescrollt ? 'g' : '');
        if (film.plan === key) return;
        film.plan = key;
        Object.keys(film.bild).forEach(function (k) {
          var b = film.bild[k];
          if (b.satz !== satz || Math.abs(b.teil - teil) > 1) { b.weg = true; delete film.bild[k]; }
        });
        film.warte = [];

        /* vor dem ersten Scrollen nur der erste Teil, die Nachbarn erst danach */
        (filmGescrollt ? [teil, vor ? teil + 1 : teil - 1, vor ? teil - 1 : teil + 1] : [teil]).forEach(function (t) {
          if (t < 1 || t > film.m.teile) return;
          var B = filmZahl(t);
          (film.reihen[B] || (film.reihen[B] = filmReihe(B))).forEach(function (j) {
            var k = satz + t + '-' + j, b = film.bild[k] || (film.bild[k] = { satz: satz, teil: t, j: j, ok: false });
            if (!b.ok && !b.laedt && !b.fehler) film.warte.push(b);
          });
        });
        filmPumpe();
      }
      /* Handy-Ausschnitt nur, wenn der sichtbare Teil ganz darin liegt */
      function filmSatz(cw, ch) {
        var m = film.m;
        if (!m.m) return 'd';
        var FW = m.d[0], FH = m.d[1], s = Math.max(cw / FW, ch / FH), sicht = cw / (FW * s), x = fokus[0] * (1 - sicht);
        return x >= m.m[2] - 0.003 && x + sicht <= m.m[2] + m.m[3] + 0.003 ? 'm' : 'd';
      }
      var filmVor = true, filmLetzt = -1, filmGescrollt = false;
      function filmZeichnen(phase) {
        if (!film || !film.m || n < 2) return false;
        var m = film.m, ib = 0, t = 0;
        for (var k = 1; k < n; k++) { var tk = clamp((phase - (k - 1) - HALT) / (1 - 2 * HALT), 0, 1); if (tk > 0) { ib = k; t = tk; } }
        if (!ib) { ib = 1; t = 0; }
        if (filmLetzt >= 0 && phase !== filmLetzt) { filmVor = phase > filmLetzt; filmGescrollt = true; }
        filmLetzt = phase;
        var cw = kamera.offsetWidth, ch = kamera.offsetHeight;
        if (!cw || !ch) return false;
        if (!fokus) {
          var op = (W.getComputedStyle(imgs[0]).objectPosition || '50% 50%').split(' ');
          fokus = [prozent(op[0]), prozent(op[1] || op[0])];
        }
        var satz = filmSatz(cw, ch);
        /* in der Ruhe nach einem Schritt: den nächsten Teil vorbereiten */
        var naechst = t >= 1 && filmVor && ib < m.teile ? ib + 1 : t <= 0 && !filmVor && ib > 1 ? ib - 1 : ib;
        filmPlan(Math.min(naechst, m.teile), satz, filmVor);
        if (t <= 0 || t >= 1 || ib > m.teile) return false;
        /* Bild im Film: hart geschnitten wie bei einer Zeitraffer-Kamera (immer ein ganzes, scharfes Bild).
           Nur mit «blende» in film.json (z.B. Drohnenflug ohne Personen) zwischen zwei Nachbarn weich überblendet. */
        var B = filmZahl(ib), p = t * (B - 1), i0 = Math.floor(p), fr = p - i0, a = null, b = null;
        if (m.blende) {
          var A = film.bild[satz + ib + '-' + i0], N = film.bild[satz + ib + '-' + Math.min(i0 + 1, B - 1)];
          if (A && A.ok && N && N.ok) { a = A; b = fr > 0.002 ? N : null; }
        }
        if (!a) {
          var ic = Math.round(p);
          for (var dd = 0; dd < B && !a; dd++) {
            var lo = film.bild[satz + ib + '-' + (ic - dd)], hi = film.bild[satz + ib + '-' + (ic + dd)];
            a = lo && lo.ok ? lo : hi && hi.ok ? hi : null;
          }
          if (!a) return false;
        }
        var dpr = Math.min(W.devicePixelRatio || 1, 2, Math.max(1, 1800 / cw)), w = Math.round(cw * dpr), h = Math.round(ch * dpr);
        if (filmCv.width !== w || filmCv.height !== h) { filmCv.width = w; filmCv.height = h; }
        var cx = filmCv.getContext('2d');
        if (!cx) return false;
        /* gleiche Lage wie die Bilder (object-fit: cover mit Fokus); der Handy-Ausschnitt sitzt im ganzen Bild bei m[2] */
        var FH = satz === 'm' ? m.m[1] : m.d[1], FW = satz === 'm' ? FH * m.d[0] / m.d[1] : m.d[0];
        var sc = Math.max(cw / FW, ch / FH), ox = (cw - FW * sc) * fokus[0], oy = (ch - FH * sc) * fokus[1];
        var x0 = satz === 'm' ? m.m[2] * FW : 0, bw = satz === 'm' ? m.m[3] * FW : FW;
        cx.globalAlpha = 1;
        cx.drawImage(a.im, (ox + x0 * sc) * dpr, oy * dpr, bw * sc * dpr, FH * sc * dpr);
        if (b) { cx.globalAlpha = fr; cx.drawImage(b.im, (ox + x0 * sc) * dpr, oy * dpr, bw * sc * dpr, FH * sc * dpr); cx.globalAlpha = 1; }
        /* am Anfang und Ende kurz aus dem scharfen Bild heraus- und wieder hineinblenden */
        filmCv.style.opacity = clamp(Math.min(t, 1 - t) / 0.04, 0, 1).toFixed(3);
        var unter = t < 0.5 ? ib - 1 : ib;
        for (var i = 1; i < n; i++) {
          var fb = bilder[i];
          fb.style.visibility = i <= unter ? 'visible' : 'hidden';
          fb.style.opacity = ''; fb.style.webkitMaskImage = ''; fb.style.maskImage = '';
        }
        return true;
      }

      /* ---- Ganze Seite: Fenster zwischen den Abschnitten ---- */
      var tab = null, fenster = [], ro = null, SCHRITT = 8;
      function deckel() { return [].slice.call(D.querySelectorAll('#inhalt > :not(#start), body .ftr')); }
      /* So viele Schritte wie Bilder minus eins, verteilt auf die Lücken zwischen den Abschnitten.
         Vor dem ersten Abschnitt (Laufband) und vor der Fusszeile bleibt es zu. */
      function fensterSetzen(an) {
        fenster.forEach(function (el) { el.style.marginTop = ''; });
        fenster = [];
        if (!an) return;
        /* die Kamerafahrt am Anfang (#flug) deckt zwar zu, bekommt aber kein Fenster */
        var L = deckel().filter(function (el) { return !el.classList.contains('ftr') && el.id !== 'flug'; }).slice(1), T = n - 1, S = L.length, k = [], i;
        if (!S || T < 1) return;
        for (i = 0; i < S; i++) k.push(T >= S ? Math.floor(T / S) + (i < T % S ? 1 : 0) : 0);
        if (T < S) for (i = 0; i < T; i++) k[Math.round((i + 1) * S / T) - 1] = 1;
        L.forEach(function (el, j) { if (k[j]) { el.style.marginTop = (k[j] * FENSTER) + SVH; fenster.push(el); } });
      }
      /* Tabelle: wie weit ist der Bau bei welcher Scroll-Position? Gezählt wird nur, was man vom Bau sieht
         (die Fenster). Im Startbereich steht der erste Schritt still. */
      function messen() {
        var vh = W.innerHeight || 800, y0 = W.scrollY, zus = [];
        deckel().map(function (el) { var r = el.getBoundingClientRect(); return [r.top + y0, r.bottom + y0]; })
          .filter(function (d) { return d[1] - d[0] > 1; })
          .sort(function (p, q) { return p[0] - q[0]; })
          .forEach(function (d) { var l = zus[zus.length - 1]; if (l && d[0] <= l[1] + 1) l[1] = Math.max(l[1], d[1]); else zus.push(d); });
        var held = bereich.closest('.hero'), hr = held ? held.getBoundingClientRect() : null, start = hr ? hr.bottom + y0 : 0;
        function zu(a, b, mitStart) {   /* wie viel von [a, b] ist verdeckt (mitStart: der Startbereich zählt als zu) */
          var z = mitStart ? Math.max(0, Math.min(b, start) - Math.max(a, 0)) : 0;
          for (var i = 0; i < zus.length; i++) {
            var d = zus[i];
            if (d[1] <= a) continue;
            if (d[0] >= b) break;
            z += Math.max(0, Math.min(b, d[1]) - Math.max(a, d[0], mitStart ? start : -Infinity));
          }
          return Math.max(0, z);
        }
        var max = Math.max(1, D.documentElement.scrollHeight - vh), m = Math.ceil(max / SCHRITT), F = new Float32Array(m + 1);
        for (var i = 1; i <= m; i++) F[i] = F[i - 1] + (1 - zu(i * SCHRITT, i * SCHRITT + vh, true) / vh) * SCHRITT;
        tab = {
          max: max, ende: F[m], vh: vh, zu: zu, los0: hr ? Math.max(0, hr.top + y0) : 0,
          anteil: function (s) {
            var x = clamp(s, 0, max) / SCHRITT, i = Math.floor(x), j = Math.min(i + 1, m), v = F[i] + (F[j] - F[i]) * (x - i);
            return F[m] > 0 ? clamp(v / F[m], 0, 1) : 0;
          },
          /* Scroll-Position für einen Schritt: dort, wo er fertig ist und man am meisten vom Bau sieht */
          scrollFuer: function (p) {
            var ziel = p * F[m], halt = F[m] * HALT / Math.max(1, n - 1), best = -1, bestV = -1;
            for (var k = 0; k <= m; k++) {
              if (Math.abs(F[k] - ziel) > halt) continue;
              var v = 1 - zu(k * SCHRITT, k * SCHRITT + vh, false) / vh;
              if (v > bestV + 1e-4) { bestV = v; best = k; }
            }
            if (best < 0) { best = 0; while (best < m && F[best] < ziel) best++; }
            return best * SCHRITT;
          }
        };
      }
      function zeichnen() {
        geplant = false;
        if (!bereich.hasAttribute('data-scroll')) return;
        var vh = W.innerHeight || 800, anteil;
        if (seite) {
          if (!tab) messen();
          /* ganz zugedeckt (mit einem Bildschirm Reserve): Bühne aus, nichts zeichnen */
          var y = W.scrollY, nah = tab.zu(y - vh, y + 2 * vh, false) < 3 * vh - 1;
          buehne.style.visibility = nah ? '' : 'hidden';
          bereich.classList.toggle('ist-los', y > tab.los0 + vh * 0.3);
          if (!nah) return;
          /* Karte ausblenden, sobald ein Abschnitt über sie fährt (sonst halb abgeschnitten) */
          if (infoKarte) { var ik = infoKarte.getBoundingClientRect(); bereich.classList.toggle('info-zu', tab.zu(y + ik.top, y + ik.bottom, false) > 1); }
          /* Hinweis an den oberen Rand des offenen Fensters, sonst liegt er unter dem Abschnitt darüber */
          if (hinweisBau) {
            var kopf = D.querySelector('.hdr'), ob = kopf ? Math.max(0, kopf.getBoundingClientRect().bottom) : 0, hy = null;
            fenster.forEach(function (el) {
              var fr = el.getBoundingClientRect(), a = Math.max(fr.top - (parseFloat(W.getComputedStyle(el).marginTop) || 0), ob), b = Math.min(fr.top, vh);
              if (hy === null && b - a > 60) hy = a + 12;
            });
            hinweisBau.style.top = hy === null ? '' : Math.round(hy) + 'px';
          }
          anteil = tab.anteil(y);
        } else {
          var r = bereich.getBoundingClientRect(), strecke = r.height - buehne.offsetHeight;
          if (strecke <= 0) return;
          /* Ablauf ausserhalb des Bildschirms: nichts zeichnen; weit weg auch die Bilder aus der Grafikkarte nehmen */
          if (r.bottom < -vh * 0.25 || r.top > vh * 1.25) {
            if (!weit && (r.bottom < -vh * 2 || r.top > vh * 3)) {
              weit = true;
              if (einbau) { einbau.leeren(); kartenGL = {}; glKey = ''; }
              if (film) { Object.keys(film.bild).forEach(function (k) { film.bild[k].weg = true; }); film.bild = {}; film.warte = []; film.plan = ''; }
            }
            return;
          }
          anteil = clamp(-r.top / strecke, 0, 1);
          if (auftakt) bereich.classList.toggle('ist-los', anteil > 0.012);
        }
        weit = false;
        var phase = anteil * (n - 1);
        kamera.style.setProperty('--bau-zoom', (1 + 0.06 * anteil).toFixed(4));
        /* Film zwischen den Bildern, sonst der Einbau mit WebGL, sonst die Bilder mit Maske */
        filmStart();
        var f = filmZeichnen(phase), g = false;
        bereich.toggleAttribute('data-film-an', f);
        /* Mit Film kein WebGL: in der Ruhe stehen die scharfen Bilder selbst, fehlt ein Filmbild, deckt die Maske auf.
           Spart die Einbau-Karte (getImageData, 100–400 ms pro Bildpaar) und das Hochladen der Bilder in die Grafikkarte. */
        if (!f && !filmKommt()) {
          /* Ebene vor dem Zeichnen einblenden, sonst misst sie 0 px und zeigt beim Sprung in den Ablauf nur eine Farbfläche */
          var glOk = glBereit();
          if (glOk && !bereich.hasAttribute('data-gl')) bereich.setAttribute('data-gl', '');
          g = glOk ? glZeichnen(phase) : false;
        }
        bereich.toggleAttribute('data-gl', g);
        /* ohne WebGL: die Bilder selbst, mit Maske von unten oder oben aufgedeckt (schmale Kante) */
        for (var i = 1; i < n && !g && !f; i++) {
          var t = clamp((phase - (i - 1) - HALT) / (1 - 2 * HALT), 0, 1), e = weich(t), b = bilder[i], art = arten[i];
          b.style.visibility = t > 0 ? 'visible' : 'hidden';
          if (art === 'blende' || art === 'licht') {
            b.style.opacity = e.toFixed(3);
          } else {
            var p = e * (100 + FEDER), m = t <= 0 || t >= 1 ? 'none' : 'linear-gradient(' + (art === 'oben' ? 'to bottom' : 'to top') + ', #000 ' + (p - FEDER).toFixed(2) + '%, transparent ' + p.toFixed(2) + '%)';
            b.style.webkitMaskImage = m; b.style.maskImage = m;
          }
        }
        ziele.forEach(function (z, i) { z.style.setProperty('--bau-fill', clamp(phase - i + 1, 0, 1).toFixed(3)); });
        setAktiv(Math.round(phase));
      }
      function einplanen() { if (!geplant) { geplant = true; requestAnimationFrame(zeichnen); } }
      function modus() {
        var an = !mq || mq.matches;
        bereich.toggleAttribute('data-scroll', an);
        if (seite) { D.documentElement.classList.toggle('seite-ganz', an); fensterSetzen(an); tab = null; }
        if (!an) {
          bereich.removeAttribute('data-gl');
          bereich.removeAttribute('data-film-an');
          buehne.style.visibility = '';
          bilder.forEach(function (b) { b.style.visibility = b.style.opacity = b.style.maskImage = b.style.webkitMaskImage = ''; });
          return;
        }
        fokus = null;
        zeichnen();
      }
      ziele.forEach(function (z, i) {
        on(z, 'click', function () {
          var p = n > 1 ? i / (n - 1) : 0, ziel;
          if (!bereich.hasAttribute('data-scroll')) { bilder[i].scrollIntoView({ block: 'center' }); return; }
          if (seite) { if (!tab) messen(); ziel = tab.scrollFuer(p); }
          else {
            var r = bereich.getBoundingClientRect(), strecke = r.height - buehne.offsetHeight;
            if (strecke <= 0) return;
            ziel = W.scrollY + r.top + strecke * p;
          }
          W.scrollTo({ top: Math.round(ziel), behavior: REDUCED ? 'auto' : 'smooth' });
        });
      });
      on(D, 'scroll', einplanen, { passive: true, capture: true });
      on(W, 'resize', function () { fokus = null; tab = null; einplanen(); }, { passive: true });
      on(W, 'pageshow', einplanen);
      if (mq && mq.addEventListener) on(mq, 'change', modus);
      imgs.forEach(function (im) { if (im && !im.complete) on(im, 'load', einplanen); });
      /* Bilder mit data-src (phasen): erst nach der Seite laden, und wenn der Ablauf in die Nähe kommt */
      var spaet = imgs.filter(function (im) { return im && im.hasAttribute('data-src'); });
      if (spaet.length) {
        var nachladen = function () {
          var los = function () {
            spaet.forEach(function (im) {
              if (!im.hasAttribute('data-src')) return;
              on(im, 'load', einplanen);
              if (im.hasAttribute('data-srcset')) im.setAttribute('srcset', im.getAttribute('data-srcset'));
              im.src = im.getAttribute('data-src');
              im.removeAttribute('data-src'); im.removeAttribute('data-srcset');
            });
          };
          if (!('IntersectionObserver' in W)) { los(); return; }
          var io2 = new IntersectionObserver(function (en) {
            if (!en.some(function (e) { return e.isIntersecting; })) return;
            io2.disconnect();
            los();
          }, { rootMargin: '150% 0px' });
          io2.observe(seite ? buehne : bereich);
          offs.push(function () { io2.disconnect(); });
        };
        if (D.readyState === 'complete') nachladen(); else on(W, 'load', nachladen);
        on(W, 'beforeprint', function () { spaet.forEach(function (im) { if (im.hasAttribute('data-src')) { im.src = im.getAttribute('data-src'); im.removeAttribute('data-src'); } }); });
      }
      if (seite) {
        /* Abschnitte werden höher oder tiefer (Bilder, Schrift geladen): neu messen */
        var haupt = D.getElementById('inhalt');
        if (haupt && W.ResizeObserver) { ro = new ResizeObserver(function () { tab = null; einplanen(); }); ro.observe(haupt); }
        offs.push(function () { if (ro) ro.disconnect(); fensterSetzen(false); D.documentElement.classList.remove('seite-ganz'); });
      }
      modus();
    });
  }

  /* Kamerafahrt am Anfang (siehe flug()). Scrollen steuert den Film:
     bis A sinkt das Wort hinter das Haus (das erste Bild steht still), von B0 bis B1 fährt die Kamera, danach die Buttons.
     Die Bilder laden erst nach der Seite, zuerst grob (erstes, letztes, Mitte), dann fein. Zwei Nachbarbilder werden weich
     überblendet, die Bewegung zieht dem Scrollen leicht nach. Reduzierte Bewegung: nur das erste Bild, ohne Film. */
  function initFlug() {
    var sek = D.querySelector('[data-flug]');
    if (!sek) return;
    var pfad = sek.getAttribute('data-flug'), buehne = sek.querySelector('.flug__buehne'), cv = sek.querySelector('.flug__film');
    var poster = sek.querySelector('.flug__bild img'), zeilen = [].slice.call(sek.querySelectorAll('.flug__zeile')), ende = sek.querySelector('.flug__ende');
    var mq = W.matchMedia ? W.matchMedia('(prefers-reduced-motion: no-preference)') : null;
    var hoch = W.matchMedia ? W.matchMedia('(max-aspect-ratio: 9/10)') : null;
    var A = 0.085, B0 = 0.1, B1 = 0.9;
    var m = null, satz = '', bild = {}, warte = [], laeuft = 0, geplant = false, ziel = 0, ist = -1, tLetzt = 0;
    var wortG = [], hebenAb = 0, nachLaden = false;
    function an() { return sek.hasAttribute('data-scroll'); }
    function sparen() { var c = W.navigator && navigator.connection; return !!(c && c.saveData); }
    function welcher() { return hoch && hoch.matches ? 'm' : 'd'; }
    function einplanen() { if (!geplant) { geplant = true; requestAnimationFrame(zeichnen); } }
    function nr(i) { return ('00' + (i + 1)).slice(-3); }

    /* Ladereihenfolge: erstes und letztes Bild, dann die Mitte, dann immer feiner */
    function reihe(N) {
      var r = [0, N - 1], st = N - 1, j;
      while (st > 1) {
        var hl = st / 2;
        for (var x = hl; x < N - 1; x += st) { j = Math.round(x); if (r.indexOf(j) < 0) r.push(j); }
        st = hl;
      }
      for (j = 0; j < N; j++) if (r.indexOf(j) < 0) r.push(j);
      return r;
    }
    function pumpe() {
      while (laeuft < 6 && warte.length) {
        var b = warte.shift();
        if (b.weg || b.ok || b.laedt) continue;
        b.laedt = true; laeuft++;
        (function (b) {
          var im = new Image();
          im.decoding = 'async';
          var fertig = function () { laeuft--; b.laedt = false; if (!b.weg) { b.im = im; b.ok = true; einplanen(); } pumpe(); };
          im.onload = function () { if (im.decode) im.decode().then(fertig, fertig); else fertig(); };
          im.onerror = function () { laeuft--; b.laedt = false; b.fehler = true; pumpe(); };
          im.src = pfad + '/' + b.s + '/' + nr(b.i) + '.' + (m.typ || 'webp');
        })(b);
      }
    }
    function freigeben() {
      Object.keys(bild).forEach(function (k) { bild[k].weg = true; });
      bild = {}; warte = []; satz = '';
    }
    function satzLaden() {
      var s = welcher();
      if (!m || !m[s] || satz === s) return;
      freigeben();
      satz = s;
      reihe(m.bilder).forEach(function (i) { var b = { s: s, i: i, ok: false }; bild[i] = b; warte.push(b); });
      pumpe();
    }
    function frame(i) { var b = bild[i]; return b && b.ok ? b : null; }
    function naechstes(i) {
      for (var d = 0; d < m.bilder; d++) { var x = frame(i - d) || frame(i + d); if (x) return x; }
      return null;
    }
    /* Bild f (mit Bruchteil) auf die Leinwand, wie object-fit: cover */
    function malen(f) {
      var cw = buehne.clientWidth, ch = buehne.clientHeight;
      if (!cw || !ch || !satz) return false;
      var i0 = Math.floor(f), fr = f - i0, a = frame(i0), b = fr > 0.004 ? frame(i0 + 1) : null;
      if (!a || (fr > 0.004 && !b)) { a = naechstes(Math.round(f)); b = null; }
      if (!a) return false;
      var dpr = Math.min(W.devicePixelRatio || 1, 2);
      if (cw * ch * dpr * dpr > 4.2e6) dpr = Math.sqrt(4.2e6 / (cw * ch));
      var w = Math.round(cw * dpr), h = Math.round(ch * dpr);
      if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
      var cx = cv.getContext('2d');
      if (!cx) return false;
      cx.imageSmoothingQuality = 'high';
      var FW = m[satz][0], FH = m[satz][1], s = Math.max(w / FW, h / FH), dw = FW * s, dh = FH * s, dx = (w - dw) / 2, dy = (h - dh) / 2;
      cx.globalAlpha = 1;
      cx.drawImage(a.im, dx, dy, dw, dh);
      if (b) { cx.globalAlpha = fr; cx.drawImage(b.im, dx, dy, dw, dh); cx.globalAlpha = 1; }
      return true;
    }

    /* Wort zwischen Hügel und Haus: steigt beim Laden hinter dem Dach hervor, sinkt beim Scrollen wieder dahinter */
    function wortBauen() {
      var wort = sek.getAttribute('data-wort');
      if (!wort || !m.vorne || !m.wort || !m.wort.d || !m.wort.m || !m.d || !m.m) return;
      var svg = function (s) {
        var g = m.wort[s], FW = m[s][0], FH = m[s][1];
        return '<svg class="flug__wort flug__wort--' + s + '" viewBox="0 0 ' + FW + ' ' + FH + '" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">' +
          '<g class="flug__wg" data-hub="' + Math.round(g[3] * 0.9) + '" opacity="0"><text x="' + (g[0] - g[2] / 2) + '" y="' + g[1] + '" font-size="' + g[3] + '" textLength="' + g[2] + '" lengthAdjust="spacingAndGlyphs">' +
          esc(wort) + '</text></g></svg>';
      };
      cv.insertAdjacentHTML('afterend', svg('d') + svg('m') +
        '<picture class="flug__vorne" aria-hidden="true"><source media="(max-aspect-ratio: 9/10)" srcset="' + esc(pfad) + '/vorne-m.webp">' +
        '<img src="' + esc(pfad) + '/vorne-d.webp" alt="" decoding="async"></picture>');
      wortPassen();
      var vorne = sek.querySelector('.flug__vorne img');
      /* erst zeigen, wenn Bild und Ausschnitt da sind, sonst stünde das Wort kurz vor dem Haus */
      var los = function () {
        if (wortG.length || !vorne.complete || !vorne.naturalWidth || !poster.complete) return;
        wortG = [].slice.call(sek.querySelectorAll('.flug__wg'));
        sek.setAttribute('data-wort-an', '');
        hebenAb = an() && !REDUCED ? performance.now() + 250 : 0;
        einplanen();
      };
      on(vorne, 'load', los);
      on(poster, 'load', los);
      los();
    }
    /* Das Bild ist je nach Bildschirm seitlich beschnitten (cover). Das Wort bleibt ganz sichtbar: rechts mit Rand,
       links nicht weiter als bis zum Baum (wort[s][4]); wenn es nicht passt, wird es kleiner. Die Grundlinie bleibt. */
    function wortPassen() {
      var cw = buehne.clientWidth, ch = buehne.clientHeight;
      if (!cw || !ch || !m || !m.wort) return;
      ['d', 'm'].forEach(function (s) {
        var t = sek.querySelector('.flug__wort--' + s + ' text'), g = m.wort[s];
        if (!t || !g || !m[s]) return;
        var FW = m[s][0], FH = m[s][1], sc = Math.max(cw / FW, ch / FH), halb = cw / sc / 2, rand = (cw < 820 ? 18 : 44) / sc;
        var R = Math.min(g[0] + g[2] / 2, FW / 2 + halb - rand), L = Math.max(g[4] || 0, FW / 2 - halb + rand);
        var w = Math.max(g[2] * 0.4, Math.min(g[2], R - L)), fs = g[3] * w / g[2];
        t.setAttribute('x', (R - w).toFixed(1));
        t.setAttribute('textLength', w.toFixed(1));
        t.setAttribute('font-size', fs.toFixed(1));
        t.parentNode.setAttribute('data-hub', Math.round(fs * 0.9));
      });
    }
    /* Zeilen: ein langes Wort (z.B. Projektentwicklung) darf auf dem Handy nicht über den Rand laufen */
    function zeilenPassen() {
      zeilen.forEach(function (z) {
        var t = z.querySelector('.flug__z');
        if (!t) return;
        t.style.fontSize = '';
        var w = t.clientWidth, sw = t.scrollWidth;
        if (w && sw > w + 1) t.style.fontSize = (parseFloat(getComputedStyle(t).fontSize) * w / sw * 0.98).toFixed(1) + 'px';
      });
    }
    function wortSetzen(a) {
      if (!wortG.length) return;
      var k = 1;
      if (hebenAb) {
        k = clamp((performance.now() - hebenAb) / 1500, 0, 1);
        k = 1 - Math.pow(1 - k, 3);
        if (k < 1) einplanen(); else hebenAb = 0;
      }
      var o = (1 - weich(clamp((a - 0.4) / 0.6, 0, 1))) * clamp(k * 1.8, 0, 1);
      wortG.forEach(function (g) {
        g.setAttribute('transform', 'translate(0 ' + ((1 - k + a) * +g.getAttribute('data-hub')).toFixed(1) + ')');
        g.setAttribute('opacity', o.toFixed(3));
      });
    }

    function zeichnen() {
      geplant = false;
      if (!an()) { wortSetzen(0); return; }
      var r = sek.getBoundingClientRect(), vh = W.innerHeight || 800, strecke = r.height - buehne.offsetHeight;
      if (strecke <= 0) return;
      ziel = clamp(-r.top / strecke, 0, 1);
      /* weit weg: Bilder aus dem Speicher nehmen (unten läuft der Bau mit eigenen Bildern) */
      if (r.bottom < -vh * 2) { if (satz) freigeben(); ist = ziel; return; }
      if (nachLaden && m) satzLaden();
      var t = performance.now(), dt = tLetzt ? Math.min(t - tLetzt, 100) : 16;
      tLetzt = t;
      /* der Film zieht dem Scrollen weich nach; ausserhalb des Bildschirms sofort */
      if (ist < 0 || r.bottom < 0 || REDUCED) ist = ziel;
      else ist += (ziel - ist) * (1 - Math.exp(-dt / 110));
      if (Math.abs(ziel - ist) < 0.0003) ist = ziel;
      var p = ist;
      sek.classList.toggle('ist-los', ziel > 0.008);
      wortSetzen(clamp(p / A, 0, 1));
      var N = m && m.bilder > 1 ? m.bilder : 1, f = weich(clamp((p - B0) / (B1 - B0), 0, 1)) * (N - 1);
      var film = N > 1 && p >= A && malen(f);
      sek.toggleAttribute('data-film-an', film);
      var Z = zeilen.length;
      zeilen.forEach(function (z, i) {
        z.classList.toggle('is-on', Z > 0 && p > B0 + (B1 - B0) * (i + 0.1) / Z && p < B0 + (B1 - B0) * (i + 0.86) / Z);
      });
      if (ende) ende.classList.toggle('is-on', p > B1 - 0.015);
      if (ist !== ziel) einplanen(); else tLetzt = 0;
    }
    function starten() {
      if (m || !W.fetch) return;
      m = {};
      fetch(pfad + '/flug.json', { cache: 'no-cache' }).then(function (x) { return x.ok ? x.json() : null; }).then(function (j) {
        if (!j || !(j.bilder > 1) || !Array.isArray(j.d) || j.d.length < 2) { m = null; return; }
        m = j;
        wortBauen();
        if (an() && !sparen()) {
          /* Filmbilder erst nach der Seite, damit Startbild und Schrift zuerst kommen */
          var lade = function () { setTimeout(function () { nachLaden = true; satzLaden(); einplanen(); }, 250); };
          if (D.readyState === 'complete') lade(); else on(W, 'load', lade);
        }
        einplanen();
      }).catch(function () { m = null; });
    }
    function modus() {
      var mit = !mq || mq.matches;
      sek.toggleAttribute('data-scroll', mit);
      if (!mit) { sek.removeAttribute('data-film-an'); sek.classList.remove('ist-los'); zeilen.forEach(function (z) { z.classList.remove('is-on'); }); if (ende) ende.classList.remove('is-on'); }
      ist = -1;
      einplanen();
    }
    on(D, 'scroll', einplanen, { passive: true, capture: true });
    on(W, 'resize', function () { if (nachLaden && m && m.bilder) satzLaden(); wortPassen(); zeilenPassen(); einplanen(); }, { passive: true });
    on(W, 'pageshow', einplanen);
    if (mq && mq.addEventListener) on(mq, 'change', modus);
    modus();
    zeilenPassen();
    starten();
  }

  /* Startbereich mit Wassertropfen; der Titel verblasst beim Scrollen */
  function initTropfen() {
    var co = C[PAGE], tr = co && tropfenOf(co.hero);
    if (!tr) return;
    var box = D.querySelector('[data-tropfen]');
    if (box && W.AderaTropfen) {
      var t = W.AderaTropfen(box, tr);
      if (t) running.push({ destroy: t.stop });
    }
    var h1 = D.querySelector('.hero--tropfen h1.geist'), hero = h1 && h1.closest('.hero');
    if (!h1 || REDUCED) return;
    var tick = false;
    function upd() {
      tick = false;
      var k = clamp(W.scrollY / Math.max(1, hero.offsetHeight * 0.7), 0, 1);
      h1.style.setProperty('--geist', k.toFixed(3));
    }
    on(W, 'scroll', function () { if (!tick) { tick = true; requestAnimationFrame(upd); } }, { passive: true });
    upd();
  }

  /* 3D-Objekt: three.js wird erst geladen, wenn der Bereich in die Nähe kommt */
  var h3dLaden = null;
  function ladeHaus3D() {
    if (W.AderaHaus3D) return Promise.resolve();
    if (!h3dLaden) {
      h3dLaden = new Promise(function (ok, nein) {
        var s = D.createElement('script');
        s.src = 'assets/js/haus3d.js';
        s.async = true;
        s.onload = function () { if (W.AderaHaus3D) ok(); else nein(); };
        s.onerror = function () { h3dLaden = null; nein(); };
        D.head.appendChild(s);
      });
    }
    return h3dLaden;
  }
  function initHaus3D() {
    var root = D.querySelector('[data-haus3d]');
    if (!root) return;
    var co = C.immobilien, O = co.objekt3d || {}, d = objektDaten(O);
    var buehne = root.querySelector('[data-h3d-buehne]'), karte = root.querySelector('[data-h3d-karte]');
    var pins = d.whg.map(function (x, i) { return root.querySelector('[data-h3d-w="' + i + '"]'); });
    var tabelle = root.parentNode.querySelector('.wtab');
    var api = null, tot = false, Z = { ansicht: 'haus', g: -1, w: null, nah: false };
    function bilder(x) { return list(x.w.bilder).filter(function (b) { return b && b.bild; }); }
    function karteZeigen() {
      var i = Z.w, x = i == null ? null : d.whg[i];
      if (!x) { karte.hidden = true; karte.innerHTML = ''; return; }
      var w = x.w, z = zimmerText(w.zimmer), fl = m2(w.flaeche);
      var facts = [['Zimmer', z], ['Wohnfläche', fl], [w.aussenArt || 'Aussenfläche', m2(w.aussen)], [d.art === 'kauf' ? 'Preis' : 'Miete', w.preis]].filter(function (p) { return p[1]; });
      var b = bilder(x);
      var nachricht = 'Ich interessiere mich für die Wohnung ' + x.nr + ' (' + [z ? z + ' Zimmer' : '', fl, d.namen[x.g]].filter(Boolean).join(', ') + '). Bitte melden Sie sich bei mir' + (x.st === 'vergeben' ? ', falls eine ähnliche Wohnung frei wird.' : ' für eine Besichtigung.');
      karte.innerHTML = '<button class="h3d__zu" type="button" data-h3d-zu aria-label="Schliessen">' + icon('close') + '</button>' +
        '<p class="h3d__kz">' + esc(d.namen[x.g] + (w.lage ? ' · ' + w.lage : '')) + '</p>' +
        '<h3>Wohnung ' + esc(x.nr) + '</h3>' +
        '<p class="wst is-' + x.st + '"><i></i>' + statusText(x.st, d.art) + '</p>' +
        (facts.length ? '<dl>' + facts.map(function (p) { return '<div><dt>' + esc(p[0]) + '</dt><dd>' + esc(p[1]) + '</dd></div>'; }).join('') + '</dl>' : '') +
        (w.text ? '<p class="h3d__txt">' + esc(w.text) + '</p>' : '') +
        '<div class="h3d__btns"><button class="btn btn--sm btn--ghost" type="button" data-h3d-naeher>' + (b.length ? 'Bilder ansehen' : Z.nah ? 'Zurück zum Geschoss' : 'Näher ansehen') + '</button>' +
        '<a class="btn btn--sm" href="#formular" data-thema="' + esc(d.art === 'kauf' ? 'Wohnung oder Haus kaufen' : 'Wohnung mieten') + '" data-nachricht="' + esc(nachricht) + '">' + (x.st === 'vergeben' ? 'Ähnliche anfragen' : 'Besichtigung anfragen') + '</a></div>';
      karte.hidden = false;
    }
    function ui(z) {
      var alt = Z;
      Z = z;
      root.setAttribute('data-ansicht', z.ansicht);
      root.classList.toggle('is-offen', z.g >= 0);
      [].forEach.call(root.querySelectorAll('[data-h3d-ansicht]'), function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-h3d-ansicht') === z.ansicht)); });
      [].forEach.call(root.querySelectorAll('[data-h3d-g]'), function (b) { b.setAttribute('aria-pressed', String(+b.getAttribute('data-h3d-g') === z.g)); });
      if (alt.w !== z.w || alt.nah !== z.nah) karteZeigen();
    }
    function setze(z) { if (api) api.setze(z); }
    function fehler() {
      if (tot) return;
      if (api) { api.stop(); api = null; }
      root.classList.add('is-fehler');
      root.querySelector('.h3d__fehler').hidden = false;
    }
    on(root, 'click', function (e) {
      var b;
      if ((b = e.target.closest('[data-h3d-ansicht]'))) setze({ ansicht: b.getAttribute('data-h3d-ansicht'), g: -1, w: null });
      else if ((b = e.target.closest('[data-h3d-g]'))) setze({ ansicht: 'haus', g: +b.getAttribute('data-h3d-g'), w: null, nah: false });
      else if ((b = e.target.closest('[data-h3d-w]'))) setze({ w: +b.getAttribute('data-h3d-w'), nah: false });
      else if (e.target.closest('[data-h3d-zu]')) setze({ w: null });
      else if (e.target.closest('[data-h3d-naeher]') && Z.w != null) {
        var bs = bilder(d.whg[Z.w]);
        if (bs.length) lightbox(bs.map(function (x) { return { bild: x.bild, titel: x.titel || ('Wohnung ' + d.whg[Z.w].nr) }; }), 0, e.target.closest('button'));
        else setze({ nah: !Z.nah });
      }
    });
    on(root, 'keydown', function (e) {
      if (e.key === 'Escape' && Z.w != null) { setze({ w: null }); return; }
      if (e.target !== buehne || !api) return;
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); api.drehen(e.key === 'ArrowLeft' ? 0.2 : -0.2); }
    });
    if (tabelle) {
      on(tabelle, 'click', function (e) {
        var b = e.target.closest('[data-h3d-zeige]');
        if (!b) return;
        setze({ ansicht: 'haus', w: +b.getAttribute('data-h3d-zeige'), nah: false });
        root.scrollIntoView({ behavior: REDUCED ? 'auto' : 'smooth', block: 'end' });
      });
      var filter = root.parentNode.querySelector('[data-h3d-frei]');
      if (filter) on(filter, 'change', function () { tabelle.classList.toggle('nur-frei', filter.checked); });
    }
    function los() {
      ladeHaus3D().then(function () {
        if (tot) return;
        api = W.AderaHaus3D.start(buehne, { B: d.B, T: d.T, attika: d.attika, namen: d.namen, whg: d.whg.map(function (x) { return { nr: x.nr, g: x.g, fl: x.fl }; }) }, {
          reduziert: REDUCED, farbe: (co.design && co.design.farbe) || '#009ee3', pins: pins, basis: 'assets/3d/',
          onZustand: ui, onFehler: fehler,
          onHover: function (g) { [].forEach.call(root.querySelectorAll('[data-h3d-g]'), function (b) { b.classList.toggle('is-hover', +b.getAttribute('data-h3d-g') === g); }); },
          onDrehen: function () { root.classList.add('is-gedreht'); }
        });
        if (!api) return fehler();
        root.classList.add('is-bereit');
      }, fehler);
    }
    var io = 'IntersectionObserver' in W ? new IntersectionObserver(function (en) {
      if (!en.some(function (x) { return x.isIntersecting; })) return;
      io.disconnect();
      los();
    }, { rootMargin: '700px 0px' }) : null;
    if (io) io.observe(root); else los();
    running.push({ destroy: function () { tot = true; if (io) io.disconnect(); if (api) api.stop(); api = null; } });
  }

  function makeStill(el, key, t) {
    var A = W.AderaIso, scene = sceneFor(key), cv = el && el.querySelector('canvas');
    if (!A || !scene || !cv) return null;
    if (key === 'immobilien') W.ADERA_ACCENT = brand(C.immobilien.design).brand;
    var s = new A.Still(cv, scene, { t: t, pad: 0.05 });
    running.push(s);
    return s;
  }
  /* Bauablauf im Zeitraffer abspielen (Startseite) */
  function play(still, from, to, ms) {
    if (!still || REDUCED) { if (still) still.setT(to); return; }
    var t0 = performance.now(), id = ++still._run;
    function step(now) {
      if (still.dead || id !== still._run) return;
      var k = clamp((now - t0) / ms, 0, 1), e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      still.setT(from + (to - from) * e);
      if (k < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }
  var END = { haustechnik: 9, immobilien: 7.95 };
  function initStills() {
    [].forEach.call(D.querySelectorAll('[data-still]'), function (el) {
      var key = el.getAttribute('data-still');
      makeStill(el, key, END[key]);
    });
    var doors = [].slice.call(D.querySelectorAll('[data-door]'));
    doors.forEach(function (el, i) {
      var key = el.getAttribute('data-door');
      var st = makeStill(el, key, REDUCED ? END[key] : 0);
      if (!st) return;
      st._run = 0;
      var door = el.closest('.door'), played = false;
      var go = function () { play(st, 0, END[key], 5200); };
      if ('IntersectionObserver' in W) {
        var io = new IntersectionObserver(function (en) {
          if (en[0].isIntersecting && !played) { played = true; setTimeout(go, 250 + i * 450); io.disconnect(); }
        }, { threshold: 0.35 });
        io.observe(el);
        offs.push(function () { io.disconnect(); });
      } else go();
      if (door) on(door, 'mouseenter', function () { if (W.matchMedia('(hover: hover)').matches) go(); });
    });
  }

  /* Zahlen: zählen beim ersten Anschauen (zur Hälfte zu sehen) einmal von 0 hoch, in 1,4 s, gegen Ende langsamer.
     Am Schluss steht genau der Text aus dem Inhalt. Zusätze («550+», «über 30»), Tausender-Trennzeichen («1’200»)
     und Kommastellen bleiben beim Zählen gleich. Jahreszahlen zählen nicht. Ohne Bewegung (Einstellung im System),
     in der Vorschau im Admin und beim Drucken stehen gleich die richtigen Zahlen da. */
  function zahlTeile(s) {
    var m = /^(\D*?)(\d{1,3}(?:['\u2019\u00a0\u202f\u2009 .]\d{3})+|\d+)(?:([.,])(\d+))?(\D*)$/.exec(s);
    if (!m) return null;
    var ganz = m[2].replace(/\D/g, ''), sep = m[2].replace(/\d/g, '').charAt(0);
    var wert = parseFloat(ganz + (m[4] ? '.' + m[4] : ''));
    if (!(wert > 0) || ganz.length > 9 || (!sep && !m[4] && ganz.length === 4 && wert >= 1800 && wert <= 2100)) return null;
    return { vor: m[1], sep: sep, komma: m[3] || '', dez: m[4] ? m[4].length : 0, wert: wert, nach: m[5] };
  }
  function zahlText(z, v) {
    var t = v.toFixed(z.dez).split('.'), g = t[0];
    if (z.sep) g = g.replace(/\B(?=(\d{3})+(?!\d))/g, z.sep);
    return z.vor + g + (z.dez ? z.komma + t[1] : '') + z.nach;
  }
  function initZahlen() {
    var els = [].slice.call(D.querySelectorAll('.zahlen__liste [data-zahl]'));
    if (!els.length || REDUCED || PREVIEW || !('IntersectionObserver' in W)) return;
    function ende(el) { cancelAnimationFrame(el._raf); el.textContent = el.getAttribute('data-zahl'); el.style.minWidth = ''; el._zahl = null; }
    function alleEnde() { els.forEach(function (el) { if (el._zahl) ende(el); }); }
    var io = new IntersectionObserver(function (en) {
      en.forEach(function (e) {
        var el = e.target, z = el._zahl;
        if (!z || !e.isIntersecting || e.intersectionRatio < 0.49) return;
        io.unobserve(el);
        var t0 = performance.now(), ms = 1400;
        (function step(now) {
          if (el._zahl !== z) return;
          var k = clamp((now - t0) / ms, 0, 1);
          if (k >= 1) return ende(el);
          el.textContent = zahlText(z, z.wert * (1 - Math.pow(1 - k, 3)));
          el._raf = requestAnimationFrame(step);
        })(t0);
      });
    }, { threshold: [0, 0.5] });
    /* Breite der fertigen Zahl festhalten (in em, passt sich der Schriftgrösse an), damit beim Hochzählen nichts springt */
    els.forEach(function (el) {
      var z = zahlTeile(el.getAttribute('data-zahl') || ''), fs;
      if (!z) return;
      fs = parseFloat(W.getComputedStyle(el).fontSize) || 16;
      el.style.minWidth = (el.getBoundingClientRect().width / fs).toFixed(3) + 'em';
      el._zahl = z;
      el.textContent = zahlText(z, 0);
      io.observe(el);
    });
    on(W, 'beforeprint', alleEnde);
    offs.push(function () { io.disconnect(); alleEnde(); });
  }

  /* Projekte: auf grossen Bildschirmen seitlich mit dem Scrollen, sonst wischen */
  function initGallery() {
    var sec = D.querySelector('.hs');
    if (!sec) return;
    var row = sec.querySelector('.hs__row'), bar = sec.querySelector('.hs__bar span'), dist = 0;
    var sticky = sec.querySelector('.hs__sticky'), ROOT = D.documentElement;
    function pinned() { return W.innerWidth >= 960 && W.innerHeight >= 600 && !REDUCED; }
    function layout() {
      var p = pinned();
      sec.classList.toggle('is-pinned', p);
      row.style.transform = '';
      if (p) {
        /* Strecke, bis das letzte Foto am rechten Inhaltsrand steht (Polster rechts = --rand) */
        var last = row.lastElementChild, rr = row.getBoundingClientRect();
        var pad = parseFloat(W.getComputedStyle(row).paddingRight) || 0;
        dist = last ? Math.max(0, Math.round(last.getBoundingClientRect().right + pad - rr.right)) : 0;
        /* passen alle Fotos auf den Bildschirm, klebt nichts */
        if (dist < 48) { p = false; sec.classList.remove('is-pinned'); }
      }
      if (!p) { sec.style.height = ''; ROOT.style.removeProperty('--hs-frei'); upd(); return; }
      /* Scroll-Strecke wächst mit der Zahl der Fotos: die Fotos laufen knapp doppelt so schnell wie die Seite,
         höchstens fünf Bildschirmhöhen (bei sehr vielen Fotos laufen sie dann etwas schneller) */
      sec.style.height = Math.round(W.innerHeight + Math.min(dist / 1.8, W.innerHeight * 5)) + 'px';
      /* frei über dem Titel (der Inhalt steht in der Mitte); site.css zieht das vom Abstand zu den Nachbarn ab */
      var frei = sticky.firstElementChild ? sticky.firstElementChild.getBoundingClientRect().top - sticky.getBoundingClientRect().top : 0;
      ROOT.style.setProperty('--hs-frei', Math.max(0, Math.round(frei)) + 'px');
      upd();
    }
    function upd() {
      var k;
      if (sec.classList.contains('is-pinned')) {
        var r = sec.getBoundingClientRect(), total = r.height - W.innerHeight;
        k = total > 0 ? clamp(-r.top / total, 0, 1) : 0;
        row.style.transform = 'translate3d(' + (-k * dist).toFixed(1) + 'px,0,0)';
      } else {
        var max = row.scrollWidth - row.clientWidth;
        k = max > 0 ? row.scrollLeft / max : 0;
      }
      if (bar) bar.style.transform = 'scaleX(' + k.toFixed(4) + ')';
    }
    on(W, 'scroll', function () { if (sec.classList.contains('is-pinned')) requestAnimationFrame(upd); }, { passive: true });
    on(row, 'scroll', upd, { passive: true });
    on(W, 'resize', layout);
    [].forEach.call(row.querySelectorAll('img'), function (im) { if (!im.complete) on(im, 'load', layout); });
    [].forEach.call(sec.querySelectorAll('[data-hs]'), function (b) {
      on(b, 'click', function () { row.scrollBy({ left: (+b.getAttribute('data-hs')) * row.clientWidth * 0.8, behavior: REDUCED ? 'auto' : 'smooth' }); });
    });
    on(row, 'keydown', function (e) {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      if (sec.classList.contains('is-pinned')) return;
      e.preventDefault();
      row.scrollBy({ left: (e.key === 'ArrowRight' ? 1 : -1) * row.clientWidth * 0.8, behavior: REDUCED ? 'auto' : 'smooth' });
    });
    /* Tastatur in der klebenden Galerie: Der Browser würde die Bühne zur Seite schieben (Titel weg, Fotos halb).
       Stattdessen die Seite so weit scrollen, dass das Foto mit dem Fokus in der Mitte steht. */
    on(row, 'focusin', function (e) {
      var item = e.target.closest && e.target.closest('.hs__item');
      if (!item || !sec.classList.contains('is-pinned')) return;
      sticky.scrollLeft = 0;
      var x = item.getBoundingClientRect().left - row.getBoundingClientRect().left + item.offsetWidth / 2 - W.innerWidth / 2;
      var k = dist ? clamp(x / dist, 0, 1) : 0;
      W.scrollTo({ top: sec.getBoundingClientRect().top + W.scrollY + k * (sec.offsetHeight - W.innerHeight), behavior: 'instant' });
    });
    on(sticky, 'scroll', function () { if (sticky.scrollLeft) sticky.scrollLeft = 0; });
    offs.push(function () { ROOT.style.removeProperty('--hs-frei'); });
    var P = (C[PAGE] && C[PAGE].projekte) || {};
    var items = list(P.liste).filter(function (x) { return x.bild; }).map(function (x) {
      return { bild: projektGross(x), titel: x.titel || '', hinweis: String(x.hinweis || '').trim(), alt: x.alt || '' };
    });
    on(row, 'click', function (e) { var b = e.target.closest('[data-lb]'); if (b) lightbox(items, +b.getAttribute('data-lb'), b); });
    layout();
  }

  /* Bauablauf in Fotos: Klick aufs Foto öffnet die Grossansicht, mit Pfeilen durch alle Schritte */
  function initBauschritte() {
    var sec = D.getElementById('bauablauf');
    if (!sec || !sec.classList.contains('bauschritte') || !C[PAGE]) return;
    var items = bauschrittListe(C[PAGE]).map(function (x) {
      return { bild: x.bild, titel: [String(x.titel || '').trim(), String(x.datum || '').trim()].filter(Boolean).join(' · '), hinweis: String(x.hinweis || '').trim(), alt: x.alt || '' };
    });
    on(sec, 'click', function (e) { var b = e.target.closest('[data-bs]'); if (b) lightbox(items, +b.getAttribute('data-bs'), b); });
  }

  var LB = null;
  function lightbox(items, i, from) {
    if (!LB) {
      LB = D.createElement('div');
      LB.className = 'lb';
      LB.setAttribute('role', 'dialog');
      LB.setAttribute('aria-modal', 'true');
      LB.setAttribute('aria-label', 'Projektfoto');
      LB.innerHTML = '<figure><img alt=""><figcaption></figcaption></figure>' +
        '<button class="lb__close" type="button" aria-label="Schliessen">' + icon('close') + '</button>' +
        '<button class="lb__prev" type="button" aria-label="Vorheriges Foto">' + icon('left') + '</button>' +
        '<button class="lb__next" type="button" aria-label="Nächstes Foto">' + icon('right') + '</button>';
      BODY.appendChild(LB);
      LB.addEventListener('click', function (e) {
        if (e.target.closest('.lb__close') || e.target === LB) close();
        else if (e.target.closest('.lb__prev')) show(LB._i - 1);
        else if (e.target.closest('.lb__next')) show(LB._i + 1);
      });
      D.addEventListener('keydown', function (e) {
        if (!LB.classList.contains('is-open')) return;
        if (e.key === 'Escape') close();
        if (e.key === 'ArrowLeft') show(LB._i - 1);
        if (e.key === 'ArrowRight') show(LB._i + 1);
      });
      /* Handy: wischen blättert */
      var x0 = null, y0 = 0;
      LB.addEventListener('touchstart', function (e) { x0 = e.touches.length === 1 ? e.touches[0].clientX : null; y0 = e.touches[0].clientY; }, { passive: true });
      LB.addEventListener('touchend', function (e) {
        if (x0 === null || !LB.classList.contains('is-open')) return;
        var t = e.changedTouches[0], dx = t.clientX - x0, dy = t.clientY - y0;
        x0 = null;
        if (Math.abs(dx) > 50 && Math.abs(dx) > 1.5 * Math.abs(dy)) LB._show(LB._i + (dx < 0 ? 1 : -1));
      }, { passive: true });
    }
    function show(k) {
      var n = LB._items.length;
      LB._i = (k + n) % n;
      var it = LB._items[LB._i], img = LB.querySelector('img');
      img.src = bigSrc(it.bild);
      img.alt = it.alt || it.titel || '';
      /* Titel als Faktenzeile, der Hinweis («Foto», «Visualisierung») als eigenes Schild dahinter */
      LB.querySelector('figcaption').innerHTML = fakten(it.titel) + (it.hinweis ? ' <span class="lb__tag">' + esc(it.hinweis) + '</span>' : '');
      LB.setAttribute('aria-label', [it.titel, it.hinweis].filter(Boolean).join(', ') || 'Projektfoto');
    }
    /* offen: die Seite dahinter ist für Tastatur und Screenreader gesperrt (der Fokus bleibt in der Grossansicht) */
    function sperren(an) { var app = D.getElementById('app'); if (app) app.inert = an; }
    function close() { LB.classList.remove('is-open'); BODY.style.overflow = ''; sperren(false); if (LB._from) LB._from.focus(); }
    LB._items = items; LB._from = from; LB._show = show;
    show(i);
    LB.classList.add('is-open');
    BODY.style.overflow = 'hidden';
    sperren(true);
    LB.querySelector('.lb__close').focus();
  }

  function initForms() {
    [].forEach.call(D.querySelectorAll('form[data-firma]'), function (form) {
      var key = form.getAttribute('data-firma'), co = C[key], f = co.firma;
      var msg = form.querySelector('.form__msg'), btn = form.querySelector('[type=submit]');
      /* holen: Meldung in den sichtbaren Bereich holen (am Handy steht sie sonst oft unter dem Bildschirmrand) */
      function say(kind, html, holen) {
        msg.hidden = false; msg.className = 'form__msg is-' + kind; msg.innerHTML = html;
        if (!holen) return;
        var r = msg.getBoundingClientRect(), h = window.innerHeight || D.documentElement.clientHeight;
        if (r.top < 0 || r.bottom > h) msg.scrollIntoView({ block: 'center', behavior: REDUCED ? 'auto' : 'smooth' });
      }
      /* Telefonnummer als Link, ohne Zeilenumbruch in der Nummer */
      function telLink() { return '<a href="' + telHref(f.telefon) + '">' + esc(f.telefon).replace(/ /g, '&nbsp;') + '</a>'; }
      function fallback(reason) {
        var get = function (n) { var el = form.elements[n]; return el ? String(el.value || '').trim() : ''; };
        var body = ['thema', 'nachricht', 'vorname', 'nachname', 'email', 'telefon', 'plz', 'ort'].map(function (n) {
          var v = get(n); return v ? n.charAt(0).toUpperCase() + n.slice(1) + ': ' + v : '';
        }).filter(Boolean).join('\n');
        var href = 'mailto:' + f.email + '?subject=' + encodeURIComponent('Anfrage: ' + (get('thema') || 'Website')) + '&body=' + encodeURIComponent(body);
        /* Steht die Nummer schon in der Meldung des Servers, wird sie dort zum Link und nicht nochmals angehängt */
        var text = esc(reason || 'Die Anfrage konnte nicht gesendet werden.'), mitTel = text.indexOf(esc(f.telefon)) > -1;
        if (mitTel) text = text.split(esc(f.telefon)).join(telLink());
        say('err', text + ' Sie können uns auch direkt schreiben: <a href="' + esc(href) + '">E-Mail an ' + esc(f.email) + '</a>' + (mitTel ? '.' : ' oder anrufen: ' + telLink() + '.'), true);
      }
      /* Fehler am Feld: roter Rand, Text darunter, für Screenreader aria-invalid und aria-describedby. Leerer Text: weg. */
      function fehler(el, text) {
        var box = el.closest('.field, .check');
        if (!box) return;
        var p = box.querySelector('.field__fehler');
        box.classList.toggle('is-error', !!text);
        if (text) {
          if (!p) { p = D.createElement('p'); p.className = 'field__fehler'; p.id = el.id + '-fehler'; box.appendChild(p); }
          p.textContent = text;
          el.setAttribute('aria-invalid', 'true');
          el.setAttribute('aria-describedby', p.id);
        } else {
          if (p) p.parentNode.removeChild(p);
          el.removeAttribute('aria-invalid');
          el.removeAttribute('aria-describedby');
        }
      }
      function korrigiert(e) { if (e.target.closest && e.target.closest('.field, .check')) fehler(e.target, ''); }
      on(form, 'input', korrigiert);
      on(form, 'change', korrigiert);   /* Häkchen */
      on(form, 'submit', function (e) {
        e.preventDefault();
        var first = null;
        [].forEach.call(form.querySelectorAll('[required]'), function (el) {
          var v = String(el.value || '').trim();
          var leer = el.type === 'checkbox' ? !el.checked : !v;
          var falsch = !leer && el.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
          fehler(el, leer ? (el.type === 'checkbox' ? 'Bitte bestätigen Sie, dass Sie die Datenschutzerklärung gelesen haben.' : 'Bitte ausfüllen.')
            : falsch ? 'Bitte prüfen Sie die E-Mail-Adresse, zum Beispiel name@beispiel.ch.' : '');
          if ((leer || falsch) && !first) first = el;
        });
        if (first) {
          /* Feld mit Fehler in die Mitte holen (nicht unter den Kopf) */
          first.focus({ preventScroll: true });
          (first.closest('.field, .check') || first).scrollIntoView({ block: 'center', behavior: REDUCED ? 'auto' : 'smooth' });
          say('err', 'Bitte prüfen Sie die markierten Felder.');
          return;
        }
        if (PREVIEW || DEMO) { say('ok', 'Vorschau: Hier wird nichts gesendet. Auf der richtigen Website geht die Anfrage an ' + esc(f.email) + '.', true); return; }
        btn.disabled = true;
        var fd = new FormData(form);
        fd.append('firma', key);
        fetch('api/kontakt.php', { method: 'POST', body: fd, headers: { Accept: 'application/json' } })
          .then(function (r) { return r.json().catch(function () { return { ok: false }; }); })
          .then(function (j) {
            if (j && j.ok) { form.reset(); say('ok', 'Danke. Ihre Anfrage ist bei uns angekommen. Wir melden uns so bald wie möglich.', true); }
            else fallback(j && j.error);
          })
          .catch(function () { fallback(); })
          .then(function () { btn.disabled = false; });
      });
    });
    /* «Besichtigung anfragen» schreibt einen Vorschlag ins Nachrichtenfeld, wenn es leer ist */
    on(D, 'click', function (e) {
      var a = e.target.closest && e.target.closest('[data-nachricht]');
      var ta = a && D.getElementById('f-nachricht');
      if (!ta) return;
      if (!ta.value.trim() || ta.value === ta.getAttribute('data-auto')) { ta.value = a.getAttribute('data-nachricht'); ta.setAttribute('data-auto', ta.value); }
    });
    /* «Anfrage stellen» wählt das Thema im Formular */
    on(D, 'click', function (e) {
      var a = e.target.closest && e.target.closest('[data-thema]');
      if (!a) return;
      var sel = D.getElementById('f-thema'), v = a.getAttribute('data-thema');
      if (!sel || !v) return;
      var has = [].some.call(sel.options, function (o) { return o.value === v; });
      if (!has) { var o = D.createElement('option'); o.textContent = v; sel.insertBefore(o, sel.firstChild); }
      sel.value = v;
    });
  }

  function initParallax() {
    var els = [].slice.call(D.querySelectorAll('[data-par]'));
    /* auf Handys keine Parallaxe */
    if (!els.length || REDUCED || (W.matchMedia && W.matchMedia('(max-width: 760px), (hover: none) and (pointer: coarse)').matches)) return;
    var tick = false;
    function upd() {
      tick = false;
      var y = W.scrollY;
      if (y > W.innerHeight * 1.5) return;
      els.forEach(function (el) {
        var im = el.querySelector('img');
        if (im) im.style.transform = 'translate3d(0,' + (y * +el.getAttribute('data-par')).toFixed(1) + 'px,0)';
      });
    }
    on(W, 'scroll', function () { if (!tick) { tick = true; requestAnimationFrame(upd); } }, { passive: true });
    upd();
  }

  /* Titel (h1, h2): lange Wörter wie «Schlüsselübergabe» nicht mitten im Wort trennen.
     Passt das längste Wort nicht in die Spalte, wird die Schrift so weit kleiner, bis es Platz hat. */
  function initTitel() {
    var hs = [].slice.call(D.querySelectorAll('#app h1, #app h2'));
    if (!hs.length) return;
    var tick = false;
    function passen() {
      tick = false;
      hs.forEach(function (h) { h.style.fontSize = ''; });
      var platz = hs.map(function (h) { return h.clientWidth; });
      var probe = D.createElement('span');
      probe.style.cssText = 'position:absolute;left:0;top:0;visibility:hidden;white-space:nowrap;pointer-events:none';
      var neu = hs.map(function (h, i) {
        if (!platz[i]) return 0;
        var woerter = (h.textContent || '').replace(/\u00ad/g, '').split(/\s+/);
        h.appendChild(probe);
        var breit = 0;
        woerter.forEach(function (w) {
          if (!w) return;
          probe.textContent = w;
          breit = Math.max(breit, probe.offsetWidth);
        });
        h.removeChild(probe);
        probe.textContent = '';
        return breit > platz[i] ? Math.max(24, Math.floor(parseFloat(W.getComputedStyle(h).fontSize) * platz[i] / breit * 0.97)) : 0;
      });
      hs.forEach(function (h, i) { if (neu[i]) h.style.fontSize = neu[i] + 'px'; });
    }
    on(W, 'resize', function () { if (!tick) { tick = true; requestAnimationFrame(passen); } });
    passen();
  }

  /* ======================================================================
     Bewegung und Filme (site.css «Bewegung und Filme»)
     Ruhig und kurz: nur Einblenden, leichtes Hochschieben und Zoomen, keine Bibliotheken.
     ====================================================================== */
  var RUHIG = W.matchMedia ? W.matchMedia('(prefers-reduced-motion: reduce)') : null;
  function ruhigAn(fn) { if (RUHIG && RUHIG.addEventListener) on(RUHIG, 'change', function () { if (RUHIG.matches) fn(); }); }
  /* Filme nur mit Bewegung (Einstellung im System) und ohne Datensparen, sonst stehen die Bilder mit ihren Hinweisen */
  function filmeErlaubt() {
    if (REDUCED || (RUHIG && RUHIG.matches)) return false;
    var nc = navigator.connection;
    if (nc && (nc.saveData || /2g|3g/.test(nc.effectiveType || ''))) return false;   /* Datensparen, langsame Verbindung */
    var v = D.createElement('video');
    return !!(v.canPlayType && v.canPlayType('video/mp4'));
  }
  /* stummes Video ohne Bedienelemente; liegt über dem Bild und ist unsichtbar, bis es läuft (Klasse is-an) */
  function filmEl(cls, src, poster, schleife, preload) {
    var v = D.createElement('video');
    v.className = cls;
    v.muted = true; v.defaultMuted = true; v.setAttribute('muted', '');
    v.playsInline = true; v.setAttribute('playsinline', '');
    v.setAttribute('aria-hidden', 'true');
    v.setAttribute('disablepictureinpicture', '');
    v.setAttribute('disableremoteplayback', '');
    v.tabIndex = -1;
    v.preload = preload;
    v.loop = !!schleife;
    if (poster) v.poster = poster;
    v.src = src;
    return v;
  }
  function filmWeg(v) {
    if (!v) return;
    v.pause();
    v.removeAttribute('src');
    try { v.load(); } catch (e) { /* egal */ }
    if (v.parentNode) v.parentNode.removeChild(v);
  }
  /* erst einblenden, wenn ein Bild vom Film wirklich auf dem Bildschirm ist (kein schwarzes Bild dazwischen) */
  function nachBild(v, fn) {
    var done = false;
    function go() { if (!done) { done = true; v.removeEventListener('timeupdate', zeit); fn(); } }
    function zeit() { if (v.currentTime > 0) go(); }
    if (v.requestVideoFrameCallback) v.requestVideoFrameCallback(go);
    v.addEventListener('timeupdate', zeit);
  }
  /* play() mit Rückmeldung: lehnt der Browser ab (kein Autoplay, Stromsparen), bleibt das Bild */
  function abspielen(v, nein) {
    var p;
    try { p = v.play(); } catch (e) { nein(); return; }
    if (p && p.catch) p.catch(function (e) { if (e && e.name === 'NotAllowedError') nein(); });
  }

  /* Startfilm über dem Startbild (hero.startfilm, hero.startfilmHandy, hero.startfilmSchleife, hero.startfilmHinweis).
     Das Bild bleibt darunter stehen, der Film wird erst eingeblendet, wenn er läuft; nichts verschiebt sich.
     Hochformat: der Film fürs Handy (fehlt er, der fürs Querformat). Dreht man das Gerät, wird nur neu geladen,
     wenn es ein anderer Film ist. Ohne Schleife bleibt am Schluss das letzte Bild stehen. Ohne Autoplay, bei
     «Bewegung reduzieren» und beim Datensparen bleibt das Bild mit seinem eigenen Hinweis.
     Bauablauf über die ganze Seite: wie beim Startbereich mit Foto; der Film läuft, solange der Startbereich zu sehen ist.
     Der Film startet erst nach dem Laden der Seite (das Startbild kommt zuerst).
     Startbild ohne Film (Startbereich mit Foto): langsamer Zoom über 20 s (hero--zoom), nicht in der Vorschau im Admin
     (dort wird bei jeder Änderung neu aufgebaut, das Bild spränge jedes Mal zurück). */
  function initStartfilm() {
    [].forEach.call(D.querySelectorAll('.hero__start'), function (fig) {
      var held = fig.closest('.hero'), foto = !!held && held.classList.contains('hero--foto');
      var quer = fig.getAttribute('data-film') || '', hoch = fig.getAttribute('data-film-handy') || quer;
      function zoom(z) { if (foto && !PREVIEW) held.classList.toggle('hero--zoom', z); }
      if (!(quer || hoch) || !filmeErlaubt()) { zoom(true); return; }
      var img = fig.querySelector('img'), sb = fig.querySelector('source'), tag = fig.querySelector('.hero__start-hinweis');
      var bild = img ? img.getAttribute('src') : '', bildHoch = sb ? sb.getAttribute('srcset') : '';
      var mqHoch = W.matchMedia ? W.matchMedia('(orientation: portrait)') : null;
      var v = null, sichtbar = !('IntersectionObserver' in W), aus = false, tPause = 0;
      /* erst nach dem Laden der Seite: sonst teilt sich der Film die Leitung mit dem Startbild (Handy: Bild viel später) */
      var geladen = D.readyState === 'complete';
      function istHoch() { return !!(mqHoch && mqHoch.matches); }
      function quelle() { return istHoch() ? hoch : quer; }
      function poster() { return istHoch() && bildHoch ? bildHoch : bild; }
      function hinweis(film) {
        if (!tag || !tag.hasAttribute('data-text-film')) return;
        var t = tag.getAttribute(film ? 'data-text-film' : 'data-text-bild') || '';
        tag.textContent = t;
        tag.hidden = !t;
      }
      function zeigen(an) { if (v) { v.classList.toggle('is-an', an); hinweis(an); } }
      /* läuft, solange der Startbereich zu sehen ist (auch beim Wegscrollen; kein Zurückspringen aufs Standbild) */
      function soll() { return geladen && sichtbar; }
      function aufgeben() { aus = true; clearTimeout(tPause); filmWeg(v); v = null; hinweis(false); zoom(true); }
      function laden() {
        var src = quelle();
        zoom(!src);
        if (!src) return;
        var el = v = filmEl('hero__film', src, poster(), fig.hasAttribute('data-schleife'), 'metadata');
        el.autoplay = true;
        on(el, 'playing', function () { nachBild(el, function () { if (el === v && soll() && !el.paused) zeigen(true); }); });
        on(el, 'error', function () { if (el === v) aufgeben(); });
        fig.insertBefore(el, tag);
      }
      function pruefen() {
        if (aus) return;
        clearTimeout(tPause);
        if (soll()) {
          if (!v) laden();
          if (!v) return;
          if (v.ended && !v.loop) zeigen(true);                         /* einmal gelaufen: das letzte Bild bleibt */
          else if (v.paused) abspielen(v, aufgeben);
          else if (v.readyState > 2 && v.currentTime > 0) zeigen(true); /* läuft noch (gleich wieder nach oben gescrollt) */
        } else if (v) {
          v.pause();                                                    /* Startbereich weg: anhalten, Bild bleibt */
        }
      }
      if (!sichtbar) {
        var io = new IntersectionObserver(function (en) { sichtbar = en[en.length - 1].isIntersecting; pruefen(); });
        io.observe(fig);
        offs.push(function () { io.disconnect(); });
      }
      if (!geladen) on(W, 'load', function () { geladen = true; pruefen(); });
      if (mqHoch && mqHoch.addEventListener) on(mqHoch, 'change', function () {
        if (aus) return;
        if (!v) return pruefen();
        var src = quelle();
        if (src === v.getAttribute('src')) return;                      /* derselbe Film: nichts neu laden */
        zeigen(false);
        if (!src) { filmWeg(v); v = null; zoom(true); return; }
        v.poster = poster();
        v.src = src;
        v.load();
        pruefen();
      });
      ruhigAn(aufgeben);
      offs.push(function () { clearTimeout(tPause); filmWeg(v); v = null; });
      pruefen();
    });
  }

  /* Filme in den Karten (leistungen.liste[i].film, nur mit Bild): laden erst, wenn die Karte zur Hälfte zu sehen ist,
     laufen dann einmal ohne Ton (Karten nebeneinander versetzt) und halten an, wenn sie weniger als zur Hälfte zu sehen ist. Das Kartenbild ist
     Vorschau und bleibt, bis der Film läuft. Im Bild steht filmHinweis, solange der Film läuft, sonst der Hinweis vom Bild.
     Kommt die Karte gerade herein (initRein), startet der Film erst danach, damit Bild und Film gleich gross sind. */
  var kartenTakt = 0;
  function kartenFilm(fig, fertig) {
    var img = fig.querySelector('img'), tag = fig.querySelector('.card__tag');
    var text = tag ? tag.textContent : '', textFilm = fig.getAttribute('data-text-film') || 'Visualisierung';
    /* einmal abspielen; der Film endet auf seinem ersten Bild, danach steht wieder das Foto mit seinem Hinweis */
    var v = filmEl('card__film', fig.getAttribute('data-film'), img ? img.currentSrc || img.getAttribute('src') : '', false, 'none');
    var tot = false, warte = 0;
    function hinweis(film) { if (tag) { var t = film ? textFilm : text; tag.textContent = t; tag.hidden = !t; } }
    function weg() { if (tot) return; tot = true; clearTimeout(warte); filmWeg(v); hinweis(false); fertig(); }
    on(v, 'playing', function () { nachBild(v, function () { if (!tot && !v.paused) { v.classList.add('is-an'); hinweis(true); } }); });
    on(v, 'ended', function () { v.classList.remove('is-an'); hinweis(false); warte = setTimeout(weg, 700); });
    on(v, 'error', weg);
    fig.insertBefore(v, tag);
    function an() {
      clearTimeout(warte);
      if (tot) return;
      if (fig.closest('.rein')) { warte = setTimeout(an, 250); return; }
      if (!v.paused) return;
      /* Karten nebeneinander nicht im Gleichtakt: frühestens 1,5 s nach dem vorigen Film */
      var jetzt = Date.now();
      if (jetzt < kartenTakt) { warte = setTimeout(an, kartenTakt - jetzt); return; }
      kartenTakt = jetzt + 1500;
      abspielen(v, weg);
    }
    return { an: an, aus: function () { clearTimeout(warte); if (!tot) v.pause(); }, weg: weg };
  }
  function initKartenfilme() {
    var figs = [].slice.call(D.querySelectorAll('.card__bild[data-film]'));
    if (!figs.length || !filmeErlaubt() || !('IntersectionObserver' in W)) return;
    var io = new IntersectionObserver(function (en) {
      en.forEach(function (e) {
        var fig = e.target;
        if (e.isIntersecting && e.intersectionRatio >= 0.49) {
          if (!fig._film) fig._film = kartenFilm(fig, function () { io.unobserve(fig); });
          fig._film.an();
        } else if (fig._film) fig._film.aus();
      });
    }, { threshold: [0, 0.5] });
    figs.forEach(function (f) { io.observe(f); });
    function alleWeg() { io.disconnect(); figs.forEach(function (f) { if (f._film) f._film.weg(); f._film = null; }); }
    ruhigAn(alleWeg);
    offs.push(alleWeg);
  }

  /* Einblenden beim Scrollen: Titel, Texte und Karten kommen beim ersten Anschauen 16 px von unten und werden sichtbar,
     Fotos gehen dabei von 1.04 auf 1 (Projekte und Referenzen: nur das Foto). Karten nebeneinander kurz nacheinander.
     Nur, was beim Laden unter dem Bildschirm liegt; was man gleich sieht, steht sofort da. Versteckt wird nur über die
     Klassen von hier: ohne JavaScript, ohne IntersectionObserver, bei «Bewegung reduzieren» und in der Vorschau im
     Admin ist alles sofort sichtbar. Nach dem Einblenden fallen die Klassen wieder weg. */
  var REIN = '.sec-head, .story__intro, .kap__liste > li, .zahlen .wrap > .kicker, .zahlen__titel, .zahl, .zahlen__hinweis, .cards > .card, .band__box, ' +
    '.bauschritte__liste > li, .objs > .obj, .empty, .values-title, .value, .team > *, .jobs > .job, .contact__info, .form, .split > .door, .twin > .twin__card, .legende > li';
  var REIN_FOTO = '.hs__item';
  function initRein() {
    if (REDUCED || PREVIEW || !('IntersectionObserver' in W) || !(PAGE === 'haustechnik' || PAGE === 'immobilien' || PAGE === 'start')) return;
    var vh = W.innerHeight || 800, els = [];
    function fertig(el) { el.classList.remove('rein', 'rein-foto', 'rein--da'); el.style.removeProperty('--rein-d'); }
    var io = new IntersectionObserver(function (en) {
      en.filter(function (e) { return e.isIntersecting; })
        .sort(function (a, b) { return (Math.round(a.boundingClientRect.top / 8) - Math.round(b.boundingClientRect.top / 8)) || (a.boundingClientRect.left - b.boundingClientRect.left); })
        .forEach(function (e, i) {
          var el = e.target, d = Math.min(i, 5) * 70;
          io.unobserve(el);
          el.style.setProperty('--rein-d', d + 'ms');
          el.classList.add('rein--da');
          setTimeout(function () { fertig(el); }, d + 1250);
        });
    }, { rootMargin: '0px 0px -6% 0px' });
    try {
      /* zuerst alles messen, dann Klassen setzen (kein Hin und Her beim Layout) */
      var kand = [].filter.call(D.querySelectorAll(REIN + ', ' + REIN_FOTO), function (el) {
        return !el.closest('.hero, .bau, .flug, .story__track, .h3d, .lb') && el.getBoundingClientRect().top >= vh;
      });
      kand.forEach(function (el) {
        if (el.parentNode.closest('.rein, .rein-foto')) return;
        el.classList.add(el.matches(REIN_FOTO) ? 'rein-foto' : 'rein');
        els.push(el);
        io.observe(el);
      });
    } catch (err) { io.disconnect(); els.forEach(fertig); return; }
    ruhigAn(function () { io.disconnect(); els.forEach(fertig); });
    /* Tastatur: was den Fokus bekommt, ist sofort ganz zu sehen (nicht noch durchsichtig) */
    on(D, 'focusin', function (e) {
      var el = e.target && e.target.closest && e.target.closest('.rein, .rein-foto');
      if (el) { io.unobserve(el); fertig(el); }
    });
    offs.push(function () { io.disconnect(); });
  }

  /* ---------- Startbereich Haustechnik (hero--schau) ----------
     Auftritt: das erste Foto wischt auf, die Wörter steigen aus der Zeile (Klasse is-bereit). Danach wechseln die Fotos
     alle 6.5 s (neues Foto wischt über das alte). Steht still, solange der Bereich nicht zu sehen oder das Fenster im
     Hintergrund ist, und mit dem Pause-Knopf. Ohne Bewegung und in der Vorschau: kein Auftritt, kein Wechsel von selbst. */
  function initSchau() {
    var s = D.querySelector('[data-schau]'), hero = s && s.closest('.hero--schau');
    if (!s || !hero) return;
    if (PREVIEW || REDUCED) hero.classList.add('ohne-auftritt');
    requestAnimationFrame(function () { requestAnimationFrame(function () { hero.classList.add('is-bereit'); }); });
    var figs = [].slice.call(s.querySelectorAll('.schau__bild')), n = figs.length;
    if (n < 2) return;
    var zahl = s.querySelector('.schau__zahl b'), titel = s.querySelector('.schau__titel');
    var weiter = s.querySelector('.schau__weiter'), pause = s.querySelector('.schau__pause'), lauf = s.querySelector('.schau__lauf');
    var i = 0, timer = 0, sichtbar = true, angehalten = false, DAUER = 6500;
    function laeuft() { return !REDUCED && !PREVIEW && !angehalten && sichtbar && !D.hidden; }
    function neuStart() {
      clearTimeout(timer);
      if (lauf) { lauf.classList.remove('is-lauf'); void lauf.offsetWidth; }
      s.classList.toggle('is-steht', !laeuft());
      if (!laeuft()) return;
      if (lauf) lauf.classList.add('is-lauf');
      timer = setTimeout(function () { zeige(i + 1); }, DAUER);
    }
    function zeige(k) {
      var vorher = figs[i];
      i = (k + n) % n;
      figs.forEach(function (f, j) {
        f.classList.toggle('is-weg', f === vorher && j !== i);
        f.classList.toggle('is-an', j === i);
      });
      if (zahl) zahl.textContent = pad(i + 1);
      if (titel) titel.textContent = figs[i].getAttribute('data-titel') || '';
      neuStart();
    }
    if (weiter) on(weiter, 'click', function () { zeige(i + 1); });
    if (pause) on(pause, 'click', function () {
      angehalten = !angehalten;
      pause.setAttribute('aria-pressed', String(angehalten));
      pause.setAttribute('aria-label', angehalten ? 'Bildwechsel fortsetzen' : 'Bildwechsel anhalten');
      neuStart();
    });
    if ('IntersectionObserver' in W) {
      var io = new IntersectionObserver(function (en) { sichtbar = en[en.length - 1].isIntersecting; neuStart(); }, { threshold: 0.15 });
      io.observe(s);
      offs.push(function () { io.disconnect(); });
    }
    on(D, 'visibilitychange', neuStart);
    offs.push(function () { clearTimeout(timer); });
    neuStart();
  }

  /* ---------- Angebot mit Fotos (leist) ----------
     Das grosse Bild links zeigt die Leistung, die gerade in der Mitte des Fensters steht. Mit der Maus und mit der
     Tastatur wechselt es auch beim Darüberfahren. Am Handy steht das Foto bei jeder Leistung (nur CSS). */
  function initLeist() {
    var sec = D.querySelector('.leist');
    if (!sec) return;
    var items = [].slice.call(sec.querySelectorAll('.leist__item')), figs = [].slice.call(sec.querySelectorAll('.leist__bild'));
    var zahl = sec.querySelector('.leist__zahl b'), cur = 0;
    function setze(k) {
      if (k === cur || isNaN(k)) return;
      cur = k;
      items.forEach(function (x, j) { x.classList.toggle('is-an', j === k); });
      figs.forEach(function (f, j) { f.classList.toggle('is-an', j === k); });
      if (zahl) zahl.textContent = pad(k + 1);
    }
    if ('IntersectionObserver' in W) {
      var io = new IntersectionObserver(function (en) {
        en.forEach(function (e) { if (e.isIntersecting) setze(+e.target.getAttribute('data-i')); });
      }, { rootMargin: '-46% 0px -46% 0px' });
      items.forEach(function (x) { io.observe(x); });
      offs.push(function () { io.disconnect(); });
    }
    var fein = W.matchMedia && W.matchMedia('(hover: hover) and (pointer: fine)').matches;
    items.forEach(function (x) {
      var k = +x.getAttribute('data-i');
      if (fein) on(x, 'mouseenter', function () { setze(k); });
      on(x, 'focusin', function () { setze(k); });
    });
  }

  /* ---------- Planblätter (Karte «Planung», Haustechnik) ----------
     Vier Blätter mit Reitern. Solange die Karte aktiv und zu sehen ist, kommt alle 9 Sekunden das nächste Blatt, bis
     jemand einen Reiter wählt oder den Plan vergrössert. Klick auf das Blatt oder auf «Vergrössern»: der Plan über der
     ganzen Seite, Esc schliesst. Am Handy ist der grosse Plan breiter als der Bildschirm und lässt sich verschieben. */
  function planZeige(box, k) {
    box.setAttribute('data-k', k);
    [].forEach.call(box.querySelectorAll('.pz'), function (s) { s.classList.toggle('is-sicht', +s.getAttribute('data-b') === k); });
    [].forEach.call(box.querySelectorAll('.pzb__tab'), function (t) { t.setAttribute('aria-pressed', String(+t.getAttribute('data-b') === k)); });
  }
  function initPlanBlaetter() {
    var boxen = [].slice.call(D.querySelectorAll('.pzb'));
    if (!boxen.length) return;
    var zu = null;
    function gross(box) {
      if (zu) return;
      var k = +box.getAttribute('data-k') || 0, app = D.getElementById('app');
      var v = D.createElement('div');
      v.className = 'pzv';
      v.setAttribute('role', 'dialog');
      v.setAttribute('aria-modal', 'true');
      v.setAttribute('aria-label', 'Pläne gross ansehen');
      v.innerHTML = '<div class="pzv__kopf">' + box.querySelector('.pzb__tabs').outerHTML +
        '<button type="button" class="pzv__zu" aria-label="Schliessen">' + icon('close') + '</button></div>' +
        '<div class="pzv__blatt"><div class="pzv__flaeche">' + [].map.call(box.querySelectorAll('.pz'), function (s) { return s.outerHTML; }).join('') + '</div></div>' +
        '<p class="pzv__hinweis">Den Plan zum Ansehen verschieben.</p>';
      BODY.appendChild(v);
      planZeige(v, k);
      box._fest = true;
      function taste(e) { if (e.key === 'Escape') zu(); }
      v.addEventListener('click', function (e) {
        var t = e.target.closest('.pzb__tab');
        if (t) planZeige(v, +t.getAttribute('data-b'));
        else if (e.target.closest('.pzv__zu')) zu();
      });
      D.addEventListener('keydown', taste);
      BODY.style.overflow = 'hidden';
      if (app) app.inert = true;
      void v.offsetWidth;   /* erst zeichnen, dann öffnen: so baut sich der Plan auf */
      v.classList.add('is-offen');
      var bl = v.querySelector('.pzv__blatt');
      bl.scrollLeft = (bl.scrollWidth - bl.clientWidth) / 2;
      v.querySelector('.pzv__zu').focus();
      zu = function (sofort) {
        D.removeEventListener('keydown', taste);
        planZeige(box, +v.getAttribute('data-k') || 0);
        v.classList.remove('is-offen');
        BODY.style.overflow = '';
        if (app) app.inert = false;
        zu = null;
        if (sofort || REDUCED) v.remove(); else setTimeout(function () { v.remove(); }, 300);
        if (!sofort) box.querySelector('.pzb__gross').focus({ preventScroll: true });
      };
    }
    boxen.forEach(function (box) {
      on(box, 'click', function (e) {
        var t = e.target.closest('.pzb__tab');
        if (t) { planZeige(box, +t.getAttribute('data-b')); box._fest = true; }
        else if (e.target.closest('.pzb__gross') || e.target.closest('.pzb__blatt')) gross(box);
      });
    });
    offs.push(function () { if (zu) zu(true); });
    if (REDUCED) return;
    /* Wechsel nur, wenn die Karte aktiv und zu sehen ist, die Maus nicht darauf liegt und niemand gewählt hat */
    var uhr = setInterval(function () {
      var jetzt = Date.now();
      boxen.forEach(function (box) {
        var los = !box._fest && !zu && !D.hidden && box.offsetParent && box.closest('.is-an') && !box.matches(':hover') && !box.contains(D.activeElement);
        if (!los) { if (box._seit) { box._seit = 0; box.classList.remove('is-lauf'); } return; }
        if (!box._seit) { box._seit = jetzt; box.classList.add('is-lauf'); return; }
        if (jetzt - box._seit >= 9000) { planZeige(box, ((+box.getAttribute('data-k') || 0) + 1) % 4); box._seit = jetzt; }
      });
    }, 250);
    offs.push(function () { clearInterval(uhr); });
  }

  /* ---------- Abschnitte nummerieren (beide Firmen) ----------
     Der erste Kicker jedes Abschnitts bekommt eine Nummer (01, 02 ...), wie eine Position im Plan. Kicker mit
     Leuchtpunkt (Störungsdienst) bleiben ohne Nummer. Gibt die Abschnitte mit ihrem Bezugspunkt zurück (Kicker oder Titel). */
  function abschnitte(main) {
    var out = [], nr = 0;
    [].forEach.call(main.children, function (sec) {
      if (sec.id === 'start' || sec.classList.contains('hero') || sec.classList.contains('ticker')) return;
      var k = sec.querySelector('.kicker') || sec.querySelector('h2');
      if (!k) return;
      if (k.classList.contains('kicker') && !k.querySelector('.pulse')) k.setAttribute('data-nr', pad(++nr));
      out.push({ sec: sec, el: k });
    });
    return out;
  }

  /* ---------- Strangschema (Haustechnik) ----------
     Zwei feine Leitungen, kalt (blau) und warm (rot), laufen links neben dem Inhalt durch die ganze Seite. Beim Scrollen
     füllen sie sich, und jeder Abschnitt wird mit einem Abzweig angeschlossen: warm gerade, kalt mit Bogen über die
     warme Leitung (wie im Schema). Nur Schmuck: aria-hidden, ohne Mauszeiger. Ohne Bewegung ist alles gefüllt. */
  var SVGNS = 'http://www.w3.org/2000/svg';
  function svgEl(n, a) { var e = D.createElementNS(SVGNS, n); for (var k in a) if (Object.prototype.hasOwnProperty.call(a, k)) e.setAttribute(k, a[k]); return e; }
  function docOben(el) { return el.getBoundingClientRect().top + W.scrollY; }
  function docLinks(el) { return el.getBoundingClientRect().left + W.scrollX; }
  /* Lage im Dokument, auch wenn der Bezugspunkt gerade in einem klebenden Teil (Projekte) steht */
  function ruheOben(el, sec) {
    var st = el.closest('.hs__sticky');
    if (!st) return docOben(el);
    return docOben(sec) + (el.getBoundingClientRect().top - st.getBoundingClientRect().top);
  }
  function initStrang() {
    if (PAGE !== 'haustechnik' || PREVIEW) return;
    var main = D.getElementById('inhalt');
    if (!main) return;
    var A = abschnitte(main), startK = main.querySelector('#start .kicker');
    if (!A.length) return;
    var svg = svgEl('svg', { 'class': 'strang', 'aria-hidden': 'true', focusable: 'false' });
    BODY.appendChild(svg);
    offs.push(function () { if (svg.parentNode) svg.parentNode.removeChild(svg); });
    var rect = null, punkte = [], front = 0, ziel = 0, H = 0, oben = 0, raf = 0, warte = 0;
    function bauen() {
      warte = 0;
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      punkte = [];
      var vw = D.documentElement.clientWidth;
      oben = docOben(main); H = main.offsetHeight;
      svg.style.top = oben + 'px'; svg.style.height = H + 'px';
      svg.setAttribute('viewBox', '0 0 ' + vw + ' ' + H);
      svg.setAttribute('width', vw); svg.setAttribute('height', H);
      var anker = A.filter(function (a) { return !a.sec.classList.contains('is-pinned') && a.el.offsetParent !== null; });
      if (!anker.length) return;
      var rand = Math.round(docLinks(anker[0].el)), klein = rand < 76;
      var x1 = klein ? Math.max(4, Math.round(rand * 0.22)) : rand - 58, x2 = x1 + (klein ? 5 : 11);
      var nx = rand - (klein ? 6 : 15), r = klein ? 2.5 : 5;
      var y0 = startK ? docOben(startK) + startK.offsetHeight / 2 - oben : 24;
      var ys = anker.map(function (a) { return Math.round(ruheOben(a.el, a.sec) + a.el.offsetHeight / 2 - oben); });
      var yEnde = ys[ys.length - 1];
      if (!(yEnde > y0)) return;
      svg.setAttribute('class', 'strang' + (klein ? ' strang--klein' : ''));
      var defs = svgEl('defs', {}), cp = svgEl('clipPath', { id: 'strang-voll' });
      rect = svgEl('rect', { x: 0, y: 0, width: vw, height: 0 });
      cp.appendChild(rect); defs.appendChild(cp); svg.appendChild(defs);
      var basis = svgEl('g', { 'class': 'strang__basis' }), voll = svgEl('g', { 'class': 'strang__voll', 'clip-path': 'url(#strang-voll)' });
      [[x1, 'kalt'], [x2, 'warm']].forEach(function (p) {
        basis.appendChild(svgEl('path', { d: 'M' + p[0] + ' ' + y0 + 'V' + yEnde }));
        voll.appendChild(svgEl('path', { 'class': 'strang--' + p[1], d: 'M' + p[0] + ' ' + y0 + 'V' + yEnde }));
        /* Fluss: warm nach unten, kalt nach oben */
        if (!REDUCED) voll.appendChild(svgEl('path', { 'class': 'strang__fluss', d: p[1] === 'warm' ? 'M' + p[0] + ' ' + y0 + 'V' + yEnde : 'M' + p[0] + ' ' + yEnde + 'V' + y0 }));
      });
      svg.appendChild(basis); svg.appendChild(voll);
      /* Anfang: zwei Punkte auf der Höhe des Titels oben */
      [[x1, 'kalt'], [x2, 'warm']].forEach(function (p) { svg.appendChild(svgEl('circle', { 'class': 'strang__anfang strang--' + p[1], cx: p[0], cy: y0, r: klein ? 1.8 : 2.6 })); });
      ys.forEach(function (y, k) {
        var warm = k % 2 === 0, xs = warm ? x2 : x1, art = warm ? 'warm' : 'kalt';
        var d = warm ? 'M' + x2 + ' ' + y + 'H' + nx : 'M' + x1 + ' ' + y + 'H' + (x2 - r) + 'a' + r + ' ' + r + ' 0 0 1 ' + (2 * r) + ' 0H' + nx;
        var g = svgEl('g', { 'class': 'strang__ast strang--' + art });
        g.appendChild(svgEl('path', { 'class': 'strang__leitung', d: d, pathLength: 1 }));
        if (!klein) {
          var xv = Math.round((x2 + 3 + nx) / 2);
          g.appendChild(svgEl('circle', { 'class': 'strang__t', cx: xs, cy: y, r: 2.6 }));
          g.appendChild(svgEl('path', { 'class': 'strang__ventil', d: 'M' + (xv - 5) + ' ' + (y - 3.5) + 'L' + (xv + 5) + ' ' + (y + 3.5) + 'V' + (y - 3.5) + 'L' + (xv - 5) + ' ' + (y + 3.5) + 'Z' }));
        }
        g.appendChild(svgEl('circle', { 'class': 'strang__knoten', cx: nx, cy: y, r: klein ? 2.2 : 3.6 }));
        svg.appendChild(g);
        punkte.push({ y: y, g: g, sec: anker[k].sec, an: false });
      });
      front = REDUCED ? H : Math.min(front, H);
      zielSetzen();
      zeichnen(true);
    }
    function zielSetzen() { ziel = REDUCED ? H : Math.max(0, Math.min(H, W.scrollY + (W.innerHeight || 800) * 0.62 - oben)); }
    function zeichnen(sofort) {
      raf = 0;
      if (!rect) return;
      front = sofort ? ziel : front + (ziel - front) * 0.14;
      if (Math.abs(ziel - front) < 0.5) front = ziel;
      rect.setAttribute('height', Math.max(0, front).toFixed(1));
      punkte.forEach(function (p) {
        var an = front >= p.y;
        if (an === p.an) return;
        p.an = an;
        p.g.classList.toggle('is-an', an);
        p.sec.classList.toggle('is-angeschlossen', an);
      });
      if (front !== ziel) raf = requestAnimationFrame(function () { zeichnen(false); });
    }
    function scroll() { zielSetzen(); if (!raf) raf = requestAnimationFrame(function () { zeichnen(false); }); }
    function spaeter() { clearTimeout(warte); warte = setTimeout(bauen, 160); }
    on(W, 'scroll', scroll, { passive: true });
    on(W, 'resize', spaeter);
    on(W, 'load', spaeter);
    if (D.fonts && D.fonts.ready) D.fonts.ready.then(function () { if (svg.parentNode) spaeter(); });
    if ('ResizeObserver' in W) {
      var ro = new ResizeObserver(spaeter);
      ro.observe(main);
      offs.push(function () { ro.disconnect(); });
    }
    offs.push(function () {
      clearTimeout(warte); if (raf) cancelAnimationFrame(raf);
      punkte.forEach(function (p) { p.sec.classList.remove('is-angeschlossen'); });
    });
    bauen();
  }

  /* ---------- Bauplan (Immobilien) ----------
     Abschnitte nummeriert wie Planpositionen. In den weissen Abschnitten liegen feine Achsen (A bis D) wie auf einem
     Plan, sie zeichnen sich beim ersten Anschauen von oben nach unten. Ohne Bewegung und in der Vorschau stehen sie da. */
  function initPlan() {
    if (PAGE !== 'immobilien') return;
    var main = D.getElementById('inhalt');
    if (!main) return;
    abschnitte(main);
    var achsen = [];
    [].forEach.call(main.children, function (s) {
      if (!s.classList.contains('sec') || s.classList.contains('sec--soft') || s.classList.contains('band')) return;
      var w = [].filter.call(s.children, function (c) { return c.classList.contains('wrap'); })[0];
      if (!w) return;
      var a = D.createElement('div');
      a.className = 'plan-achsen';
      a.setAttribute('aria-hidden', 'true');
      a.innerHTML = '<i><b>A</b></i><i><b>B</b></i><i><b>C</b></i><i><b>D</b></i>';
      w.classList.add('mit-achsen');
      w.insertBefore(a, w.firstChild);
      achsen.push(a);
    });
    offs.push(function () { achsen.forEach(function (a) { if (a.parentNode) { a.parentNode.classList.remove('mit-achsen'); a.parentNode.removeChild(a); } }); });
    if (REDUCED || PREVIEW || !('IntersectionObserver' in W)) { achsen.forEach(function (a) { a.classList.add('is-an'); }); return; }
    var io = new IntersectionObserver(function (en) {
      en.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('is-an'); io.unobserve(e.target); } });
    }, { rootMargin: '0px 0px -12% 0px' });
    achsen.forEach(function (a) { io.observe(a); });
    offs.push(function () { io.disconnect(); });
  }

  /* Adressen und Firmendaten für Suchmaschinen */
  function jsonld(key, co) {
    /* Grundlage ist der feste Block im Kopf der Firmenseite (für Dienste ohne JavaScript, mit Bild und Gründungsjahr).
       Was aus content.js kommt, wird hier überschrieben, damit Änderungen im Admin gelten. Nie Angaben der anderen Firma. */
    var old = D.getElementById('ld-json'), basis = {};
    if (old) {
      try { basis = JSON.parse(old.textContent) || {}; } catch (e) { basis = {}; }
      old.parentNode.removeChild(old);
    }
    if (!co) return;
    var f = co.firma, i = co.impressum || {}, E = C.einstellungen || {};
    var dom = key === 'haustechnik' ? E.domainHaustechnik : E.domainImmobilien;
    var typ = key === 'haustechnik' ? ['HVACBusiness', 'Plumber'] : 'RealEstateAgent';
    /* der feste Block gilt nur, wenn er zu dieser Firma gehört */
    if (JSON.stringify(basis['@type']) !== JSON.stringify(typ) || basis.name !== f.name) basis = {};
    var data = basis;
    data['@context'] = 'https://schema.org';
    data['@type'] = typ;
    data.name = f.name; data.telephone = telIntl(f.telefon); data.email = f.email;
    data.address = { '@type': 'PostalAddress', streetAddress: f.strasse, postalCode: f.plz, addressLocality: f.ort, addressRegion: 'AG', addressCountry: 'CH' };
    data.areaServed = key === 'haustechnik' ? 'Limmattal' : 'Kanton Aargau';
    if (dom) {
      var web = 'https://www.' + dom + '/', logo = String((co.design && co.design.logo) || '').trim();
      data.url = web; data['@id'] = web + '#firma';
      if (logo && /^assets\//.test(logo)) data.logo = web + logo;
    }
    var leistungen = list(co.leistungen && co.leistungen.liste).map(function (x) { return String(x.titel || '').trim(); }).filter(Boolean);
    if (leistungen.length) data.knowsAbout = leistungen; else delete data.knowsAbout;
    /* suissetec nur bei Haustechnik und nur, solange die Logos gezeigt werden */
    if (key === 'haustechnik' && co.logos) data.memberOf = { '@type': 'Organization', name: 'suissetec' }; else delete data.memberOf;
    /* nur eine echte MWST-Nummer, die UID allein ist keine */
    if (i.mwst) data.vatID = i.mwst; else delete data.vatID;
    var s = D.createElement('script');
    s.type = 'application/ld+json';
    s.id = 'ld-json';
    s.textContent = JSON.stringify(data);
    D.head.appendChild(s);
  }

  function meta(title, desc) {
    if (title) D.title = title;
    var m = D.querySelector('meta[name="description"]');
    if (m && desc) m.setAttribute('content', desc);
  }

  /* ======================================================================
     Aufbau
     ====================================================================== */
  function teardown() {
    running.forEach(function (r) { if (r._scene && r._scene.stop) r._scene.stop(); if (r.destroy) r.destroy(); });
    running = [];
    offs.forEach(function (f) { f(); });
    offs = [];
    BODY.style.overflow = '';
    BODY.classList.remove('nav-open');
  }

  function render() {
    teardown();
    var app = D.getElementById('app');
    if (!app || !C.haustechnik) return;
    var key = PAGE === 'haustechnik' || PAGE === 'immobilien' ? PAGE : null;
    var co = key ? C[key] : null;
    setRootBrand(co ? co.design : C.haustechnik.design);
    var html;
    if (co) html = companyPage(key);
    else if (PAGE === 'impressum' || PAGE === 'datenschutz') html = legalPage(PAGE);
    else html = startPage();
    app.innerHTML = html;
    if (co) meta(co.seo && co.seo.titel, co.seo && co.seo.beschreibung);
    else if (PAGE === 'impressum') meta('Impressum – Adera Partner GmbH und Adera Immobilien AG');
    else if (PAGE === 'datenschutz') meta('Datenschutzerklärung – Adera Partner GmbH und Adera Immobilien AG');
    else meta(C.start.seo && C.start.seo.titel, C.start.seo && C.start.seo.beschreibung);
    jsonld(key, co);
    initHeader();
    initStories();
    initPhasen();
    initFlug();
    initTropfen();
    initHaus3D();
    initStills();
    initZahlen();
    initGallery();
    initBauschritte();
    initForms();
    initParallax();
    initTitel();
    initSchau();
    initLeist();
    initPlanBlaetter();
    initPlan();
    initStrang();
    /* zuletzt: misst die fertige Seite (Fenster im Bauablauf, Höhe der Projekte, Schriftgrössen) */
    initRein();
    initStartfilm();
    initKartenfilme();
  }

  /* Domain-Weiche: aderapartner.ch -> Haustechnik, aderaimmobilien.ch -> Immobilien.
     Das macht normalerweise schon der Server (.htaccess). Das hier greift, falls nicht. */
  (function () {
    if (!LIVE.home) return;
    if (PAGE === 'start') location.replace(LIVE.home + '.html' + location.hash);
    else if ((PAGE === 'haustechnik' || PAGE === 'immobilien') && PAGE !== LIVE.home) location.replace(pageOf(PAGE) + location.hash);
  })();

  render();
  if (location.hash && location.hash.length > 1) {
    var target = D.getElementById(location.hash.slice(1));
    if (target) setTimeout(function () { target.scrollIntoView(); }, 0);
  }

  /* Vorschau im Admin: neue Inhalte kommen per postMessage */
  if (PREVIEW) {
    /* nur der Admin auf derselben Domain darf Inhalte schicken */
    W.addEventListener('message', function (e) {
      if (W.parent === W || e.source !== W.parent || e.origin !== location.origin) return;
      var d = e.data;
      if (!d || typeof d !== 'object') return;
      if (d.type === 'adera:content' && d.content) {
        var y = W.scrollY;
        C = d.content;
        render();
        W.scrollTo(0, y);
      } else if (d.type === 'adera:goto' && d.ziel) {
        var el = d.ziel === 'top' ? null : D.getElementById(d.ziel);
        if (el) el.scrollIntoView({ behavior: REDUCED ? 'auto' : 'smooth', block: 'start' });
        else if (d.ziel === 'top') W.scrollTo({ top: 0, behavior: REDUCED ? 'auto' : 'smooth' });
      }
    });
    /* Links auf andere Seiten bleiben in der Vorschau */
    D.addEventListener('click', function (e) {
      var a = e.target.closest && e.target.closest('a[href]');
      var href = a && a.getAttribute('href');
      if (!href || a.target === '_blank' || !/^[a-z]+\.html(#[\w-]*)?$/.test(href)) return;
      e.preventDefault();
      location.href = href.replace('.html', '.html?vorschau=1');
    }, true);
    try {
      if (W.parent !== W) W.parent.postMessage({ type: 'adera:ready', page: PAGE }, location.origin && location.origin !== 'null' ? location.origin : '*');
    } catch (err) { /* kein Admin */ }
  }

  /* stories(): laufende Scroll-Animationen, gebraucht von werkzeuge/videos-erzeugen.js */
  W.AderaSite = { render: render, stories: function () { return running.filter(function (r) { return r.track; }); } };
})(window, document);
