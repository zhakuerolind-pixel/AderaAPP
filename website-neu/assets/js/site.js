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
  /* Runde 36 (vor upgrade(), das gleich unten schon läuft): alle Flug-Plätze beider Firmen (Komponente rundgang(), Admin buildRundgang(), Unterseiten seiten[i].flug).
     Haustechnik: flug (Technikraum), flugPlan, flugHeizung, flugLueftung, flugBad. Immobilien: flug, rundgang, flugWohnung, flugModell, flugInnen (Klingnau innen, für die Unterseite klingnau). */
  var FLUEGE = ['flug', 'rundgang', 'flugPlan', 'flugHeizung', 'flugLueftung', 'flugBad', 'flugWohnung', 'flugModell', 'flugInnen'];
  /* Titel des Starts bis Runde 35: wer ihn nie geändert hat, bekommt den neuen in zwei Teilen (titel, titelZusatz) */
  var HT_TITEL_ALT = 'Heizung, Lüftung und Sanitär aus Spreitenbach.';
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
    /* Erstes Bild vor dem Bodenaufbau (Runde 34): aus content.js, solange es im gespeicherten Bodenaufbau noch fehlt */
    if (hh && hh.schichten && dh && dh.schichten && hh.schichten.vorspann === undefined && dh.schichten.vorspann) hh.schichten.vorspann = JSON.parse(JSON.stringify(dh.schichten.vorspann));
    if (c.immobilien && c.immobilien.objekt3d === undefined && def && def.immobilien && def.immobilien.objekt3d) c.immobilien.objekt3d = JSON.parse(JSON.stringify(def.immobilien.objekt3d));
    ['haustechnik', 'immobilien'].forEach(function (key) {
      if (c[key] && c[key].zahlen === undefined && def && def[key] && def[key].zahlen) c[key].zahlen = JSON.parse(JSON.stringify(def[key].zahlen));
    });
    /* Zeitlinse (neu, Immobilien) und Hinter der Wand (neu, Haustechnik): ebenso */
    if (c.immobilien && c.immobilien.zeitlinse === undefined && def && def.immobilien && def.immobilien.zeitlinse) c.immobilien.zeitlinse = JSON.parse(JSON.stringify(def.immobilien.zeitlinse));
    if (c.haustechnik && c.haustechnik.wand === undefined && def && def.haustechnik && def.haustechnik.wand) c.haustechnik.wand = JSON.parse(JSON.stringify(def.haustechnik.wand));
    /* Vorher – nachher (Runde 34, beide Firmen): ebenso */
    ['haustechnik', 'immobilien'].forEach(function (key) {
      if (c[key] && c[key].vergleich === undefined && def && def[key] && def[key].vergleich) c[key].vergleich = JSON.parse(JSON.stringify(def[key].vergleich));
    });
    /* Referenzen Immobilien (neu): aus content.js übernehmen, solange der Bereich noch nie gespeichert wurde */
    if (c.immobilien && c.immobilien.projekte === undefined && def && def.immobilien && def.immobilien.projekte) c.immobilien.projekte = JSON.parse(JSON.stringify(def.immobilien.projekte));
    /* Bauablauf in Fotos Immobilien (neu): ebenso */
    if (c.immobilien && c.immobilien.bauablauf === undefined && def && def.immobilien && def.immobilien.bauablauf) c.immobilien.bauablauf = JSON.parse(JSON.stringify(def.immobilien.bauablauf));
    /* Runde 35: Kameraflüge beim Scrollen (flug bei beiden Firmen, rundgang bei Immobilien), solange sie noch nie gespeichert wurden.
       Runde 36: die neuen Flug-Plätze (FLUEGE) ebenso; fehlt bei einem gespeicherten Flug «aufStart», gilt true (rundgang()). */
    ['haustechnik', 'immobilien'].forEach(function (key) {
      FLUEGE.forEach(function (f) {
        if (c[key] && c[key][f] === undefined && def && def[key] && def[key][f]) c[key][f] = JSON.parse(JSON.stringify(def[key][f]));
      });
    });
    /* Runde 36 Haustechnik: Unterseiten mit Kameraflug (seiten[i].flug), So arbeiten wir als Protokoll, zweite Zeile im Titel */
    (function () {
      var h = c.haustechnik, dh = def && def.haustechnik;
      if (!h || !dh) return;
      if (Array.isArray(h.seiten) && Array.isArray(dh.seiten)) h.seiten.forEach(function (s) {
        if (!s || s.flug !== undefined) return;
        var d = dh.seiten.filter(function (x) { return x && x.slug === s.slug; })[0];
        if (d && d.flug !== undefined) s.flug = d.flug;
      });
      if (h.werte && dh.werte && h.werte.darstellung === undefined && dh.werte.darstellung) {
        h.werte.darstellung = dh.werte.darstellung;
        if (Array.isArray(h.werte.liste) && Array.isArray(dh.werte.liste)) h.werte.liste.forEach(function (x, i) {
          var d = dh.werte.liste[i];
          if (x && d && x.phase === undefined && d.phase && x.titel === d.titel) x.phase = d.phase;
        });
      }
      if (h.hero && dh.hero && h.hero.titelZusatz === undefined && dh.hero.titelZusatz !== undefined && h.hero.titel === HT_TITEL_ALT) {
        h.hero.titel = dh.hero.titel; h.hero.titelZusatz = dh.hero.titelZusatz;
      }
    })();
    /* Runde 40 (gleich wie im Admin, technikraumHandy): die Flüge Technikraum und Heizung auf der Fotoseite, solange sie dort
       noch nie gespeichert wurden; der verworfene Film fürs Handy Technikraum fällt weg. Runde 41: statt seiner oder statt
       des leeren Felds aus Runde 40 der neue Film technikraum-handy.mp4 aus content.js (ohne ihn am Handy der Film für den
       Computer im Rahmen 4:5) */
    (function () {
      var h = c.haustechnik, dh = def && def.haustechnik;
      if (!h || !dh) return;
      if (h.vollbild && dh.vollbild) ['flugTechnikraum', 'flugHeizung'].forEach(function (n) {
        if (h.vollbild[n] === undefined && dh.vollbild[n]) h.vollbild[n] = JSON.parse(JSON.stringify(dh.vollbild[n]));
      });
      var R = h.flug, D = dh.flug;
      if (!R) return;
      var neu = D && String(D.filmHandy || '').trim() && D.filmHandy !== 'assets/rundgang/technikraum.mp4' ? D : null;
      var alt = R.filmHandy === 'assets/rundgang/technikraum.mp4';
      var leer = !String(R.filmHandy || '').trim() && !String(R.bildHandy || '').trim() && neu && R.film === neu.film;
      if (alt || leer) {
        R.filmHandy = neu ? neu.filmHandy : ''; R.bildHandy = neu ? neu.bildHandy || '' : ''; R.bildEndeHandy = neu ? neu.bildEndeHandy || '' : '';
        if (!String(R.fokusHandy || '').trim() && D && D.fokusHandy) R.fokusHandy = D.fokusHandy;
      }
    })();
    immoRunde34(c, def);
    immoRunde35(c, def);
    immoRunde36(c, def);
    return c;
  }
  /* Runde 34 (Immobilien): neue Felder aus content.js übernehmen, solange sie fehlen. Gleich im Admin (admin.js).
     Einblick: Ausschnitt, Handy, Wege und der Film mit seinem ersten Bild. Vorher lief im Einblick kein Film: Fehlt das
     erste Bild, kommen Film und erstes Bild zusammen aus content.js (sonst passt das Bild nicht zum Film). */
  function immoRunde34(c, def) {
    var cp = function (x) { return JSON.parse(JSON.stringify(x)); };
    var h = c.immobilien && c.immobilien.hero, dh = def && def.immobilien && def.immobilien.hero;
    var e = h && h.einblick, de = dh && dh.einblick;
    if (e && de) {
      ['fokus', 'nah', 'handyOhneWorte', 'wege'].forEach(function (k) { if (e[k] === undefined && de[k] !== undefined) e[k] = cp(de[k]); });
      if (e.filmbild === undefined && de.filmbild && h.effekt === 'einblick') {
        ['filmbild', 'filmbildHandy', 'bildGross'].forEach(function (k) { if (de[k] !== undefined) e[k] = cp(de[k]); });
        ['startfilm', 'startfilmHandy', 'startfilmSchleife', 'startfilmHinweis'].forEach(function (k) { if (dh[k] !== undefined) h[k] = cp(dh[k]); });
      }
    }
    var l = c.immobilien && c.immobilien.leistungen, dl = def && def.immobilien && def.immobilien.leistungen;
    if (l && dl && l.ansichten === undefined && dl.ansichten) l.ansichten = cp(dl.ansichten);
    if (l && dl && l.modell === undefined && dl.modell) l.modell = cp(dl.modell);
  }
  /* Runde 35 (Immobilien): neue Felder aus content.js, solange sie fehlen; gespeicherte Werte bleiben. Gleich im Admin.
     Die Fenster im Bau über die ganze Seite (story.kapitel[i].fenster) sind im Admin nicht änderbar und kommen darum
     immer aus content.js (Kapitel mit demselben Namen). */
  function immoRunde35(c, def) {
    var cp = function (x) { return JSON.parse(JSON.stringify(x)); };
    var ci = c.immobilien, di = def && def.immobilien;
    if (!ci || !di) return;
    var feld = function (o, d, k) { if (o && d && o[k] === undefined && d[k] !== undefined) o[k] = cp(d[k]); };
    feld(ci.hero && ci.hero.einblick, di.hero && di.hero.einblick, 'pcOhneWorte');
    feld(ci, di, 'bewertung');
    feld(ci.vergleich, di.vergleich, 'aufStart');
    feld(ci.zeitlinse, di.zeitlinse, 'aufStart');
    ['kriterien', 'modelle', 'antwortzeit', 'leiste'].forEach(function (k) { feld(ci.verkaufen, di.verkaufen, k); });
    feld(ci.kontakt, di.kontakt, 'leiste');
    var l = ci.leistungen, dl = di.leistungen;
    if (l && dl && Array.isArray(l.liste) && Array.isArray(dl.liste)) l.liste.forEach(function (it) {
      var d = it && dl.liste.filter(function (x) { return x && x.titel === it.titel; })[0];
      if (d) ['bild', 'klein', 'alt', 'fokus', 'bildtext', 'hinweis', 'zeichnung', 'seite', 'gruppe'].forEach(function (k) { feld(it, d, k); });
    });
    /* Bauablauf: «aufStart» pro Schritt (gleiches Bild wie in content.js); die ganze Folge bleibt in der Liste */
    var ba = ci.bauablauf, dba = di.bauablauf;
    if (ba && dba && Array.isArray(ba.liste) && Array.isArray(dba.liste)) ba.liste.forEach(function (it) {
      var d = it && dba.liste.filter(function (x) { return x && x.bild && x.bild === it.bild; })[0];
      if (d) feld(it, d, 'aufStart');
    });
    var st = ci.story, ds = di.story;
    if (st && ds && Array.isArray(st.kapitel) && Array.isArray(ds.kapitel)) st.kapitel.forEach(function (kp) {
      var d = kp && ds.kapitel.filter(function (x) { return x && x.name === kp.name; })[0];
      if (d && d.fenster !== undefined) kp.fenster = cp(d.fenster);
    });
  }
  /* Runde 36 (Immobilien): neue Felder aus content.js, solange sie fehlen; gespeicherte Werte bleiben. Gleich im Admin.
     Neu sind drei Kameraflüge (flugModell, flugWohnung, flugInnen, alle aus), der Zeitraffer zum Scrollen
     (story.zeitraffer), bauablauf.aufStart und der Kameraflug pro Unterseite (seiten[i].flug, nach der Adresse).
     Einmal (Merker runde36): das Schlussbild am Handy und die Zeile zum Haus im Start, wenn sie leer sind und das Bild
     noch dasselbe ist; das Foto der Fassade als erstes Foto von Würenlingen in den Referenzen; die Fotos vom Bau bei
     «So arbeiten wir» (nur, wo noch das Foto aus Runde 35 steht, das jetzt in den Referenzen gross steht); das
     Verzeichnis im Angebot statt der Karten. */
  function immoRunde36(c, def) {
    var cp = function (x) { return JSON.parse(JSON.stringify(x)); };
    var ci = c.immobilien, di = def && def.immobilien;
    if (!ci || !di) return;
    var feld = function (o, d, k) { if (o && d && o[k] === undefined && d[k] !== undefined) o[k] = cp(d[k]); };
    ['flugModell', 'flugWohnung', 'flugInnen'].forEach(function (k) { feld(ci, di, k); });
    feld(ci.story, di.story, 'zeitraffer');
    feld(ci.bauablauf, di.bauablauf, 'aufStart');
    var ds = Array.isArray(di.seiten) ? di.seiten : [];
    if (Array.isArray(ci.seiten)) ci.seiten.forEach(function (s) {
      var d = s && ds.filter(function (x) { return x && x.slug === s.slug; })[0];
      if (d) feld(s, d, 'flug');
    });
    if (ci.runde36) return;
    ci.runde36 = true;
    var e = ci.hero && ci.hero.einblick, de = di.hero && di.hero.einblick;
    if (e && de && e.bild === de.bild) ['bildHandy', 'unterschrift'].forEach(function (k) { if (!String(e[k] || '').trim() && de[k]) e[k] = de[k]; });
    var P = ci.projekte, dP = di.projekte, FASSADE = 'assets/wuerenlingen-bau/07-fertig.webp';
    var d7 = dP && Array.isArray(dP.liste) && dP.liste.filter(function (x) { return x && x.bild === FASSADE; })[0];
    if (P && d7 && Array.isArray(P.liste) && !P.liste.some(function (x) { return x && x.bild === FASSADE; })) {
      var i = -1;
      P.liste.forEach(function (x, j) { if (i < 0 && x && /^Würenlingen\b/.test(String(x.titel || ''))) i = j; });
      if (i > -1) P.liste.splice(i, 0, cp(d7));
    }
    var V = ci.werte, dV = di.werte, ALT = ['assets/img/klingnau-gartenseite-900.jpg', 'assets/wuerenlingen-bau/07-fertig.webp'];
    if (V && dV && Array.isArray(V.liste) && Array.isArray(dV.liste)) V.liste.forEach(function (it) {
      var d = it && dV.liste.filter(function (x) { return x && x.titel === it.titel; })[0];
      if (d && d.bild && d.bild !== it.bild && ALT.indexOf(it.bild) > -1) ['bild', 'klein', 'alt', 'fokus', 'bildtext'].forEach(function (k) { it[k] = d[k] !== undefined ? cp(d[k]) : ''; });
    });
    var L = ci.leistungen, dL = di.leistungen;
    if (L && dL && L.darstellung === 'karten' && dL.darstellung === 'verzeichnis') L.darstellung = 'verzeichnis';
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
    /* gleich wie seite.php: ohne https://, www., Pfad, Port und Punkt am Schluss */
    var dom = function (v, std) { return String(v || std).trim().toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/[\/:?#].*$/, '').replace(/\.$/, '') || std; };
    var d = { haustechnik: dom(E.domainHaustechnik, 'aderapartner.ch'), immobilien: dom(E.domainImmobilien, 'aderaimmobilien.ch') };
    var host = location.hostname.toLowerCase().replace(/^www\./, '').replace(/\.$/, '');
    var home = host === d.haustechnik ? 'haustechnik' : host === d.immobilien ? 'immobilien' : null;
    return { domain: d, home: PREVIEW || DEMO || !E.domainWeiche ? null : home };
  })();
  /* Firma für Impressum und Datenschutz: auf den zwei Domains die Firma der Domain. Die Kopien in
     domains/<domain>/ haben data-firma am <body> (kein Inline-Skript, das verbietet die CSP), zum Prüfen geht
     auch ?firma=immobilien.
     Ohne Firma (neutrale Adresse) stehen dort beide Firmen. */
  var FIRMA = LIVE.home || (function () {
    var v = (D.body && D.body.getAttribute('data-firma')) || W.ADERA_FIRMA || (location.search.match(/[?&]firma=(haustechnik|immobilien)\b/) || [])[1];
    return v === 'haustechnik' || v === 'immobilien' ? v : null;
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
    plus: '<path d="M12 5v14M5 12h14"/>',
    minus: '<path d="M5 12h14"/>',
    doc: '<path d="M6.5 3h8l4 4v14h-12z"/><path d="M14.5 3v4h4M9.5 12.5h6M9.5 16h6"/>',
    route: '<circle cx="6" cy="18" r="2.5"/><circle cx="18" cy="6" r="2.5"/><path d="M8.5 18H16a3 3 0 0 0 0-6H8a3 3 0 0 1 0-6h7.5"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5.2l3.3 2"/>'
  };
  /* nur bekannte Namen (das Feld icon kommt aus dem Admin) */
  function icon(n) { var k = Object.prototype.hasOwnProperty.call(ICONS, n) ? n : 'check'; return '<svg class="i i-' + k + '" viewBox="0 0 24 24" aria-hidden="true">' + ICONS[k] + '</svg>'; }

  /* ADERA-Zeichen (aus dem Logo), Farbe des Symbols = Firmenfarbe */
  var MARK = '<svg class="brand__mark" viewBox="0 0 346.22 67.73" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="M254.08,5.78l14.85,18.92c.82-.13,1.63-.31,2.42-.55.98-.29,1.93-.66,2.78-1.13.04-.02.07-.05.11-.07,1.29-.72,2.39-1.65,3.15-2.85.76-1.2,1.21-2.74,1.21-4.73s-.45-3.52-1.21-4.71c-.76-1.2-1.85-2.11-3.14-2.83-1.25-.7-2.67-1.18-4.12-1.5-1.79-.4-3.66-.55-5.32-.55h-10.74ZM76.74,48.41L96.71,1.85s.03-.08.05-.12c.16-.35.41-.67.7-.93.09-.09.19-.17.29-.24.31-.22.68-.38,1.06-.46.18-.04.37-.07.56-.07h.01c.58,0,1.15.19,1.6.5.44.3.82.74,1.05,1.27l19.99,46.61.02.05c.06.15.11.32.15.46.05.21.08.43.08.64,0,.79-.32,1.5-.83,2.02-.53.54-1.26.88-2.06.88-.58,0-1.16-.2-1.62-.52-.44-.3-.83-.75-1.05-1.26l-17.34-40.44-17.34,40.44c-.22.51-.6.96-1.05,1.26-.46.32-1.04.52-1.62.52-.8,0-1.53-.33-2.06-.88-.51-.52-.83-1.23-.83-2.02,0-.2.03-.43.08-.64.03-.11.07-.25.11-.37.02-.04.03-.09.05-.13ZM164,40.89c1.75-1.76,2.98-3.88,3.78-6.28.82-2.48,1.19-5.3,1.19-8.37s-.37-5.89-1.19-8.37c-.78-2.35-1.98-4.43-3.67-6.16-.04-.03-.08-.07-.12-.11-1.78-1.78-4.11-3.22-7.1-4.21-3.12-1.04-6.97-1.61-11.68-1.61h-6.66c-.78,0-1.48-.31-2-.8-.56-.53-.9-1.27-.9-2.07s.34-1.54.9-2.07c.52-.49,1.22-.8,2-.8h6.66c5.28,0,9.75.67,13.51,1.92,3.88,1.29,6.96,3.18,9.35,5.57,2.42,2.42,4.1,5.31,5.16,8.54,1.03,3.13,1.49,6.57,1.49,10.19s-.45,7.06-1.49,10.19c-1.07,3.23-2.74,6.11-5.16,8.54-2.39,2.39-5.47,4.28-9.35,5.57-3.75,1.25-8.23,1.92-13.51,1.92h-6.66c-.78,0-1.48-.31-2-.8-.56-.53-.9-1.27-.9-2.07s.34-1.54.9-2.07c.52-.49,1.22-.8,2-.8h6.66c4.71,0,8.56-.57,11.68-1.61,2.99-.99,5.32-2.43,7.1-4.21h0ZM192.99,46.7h33.32c.78,0,1.49.32,2.01.82.54.53.88,1.26.88,2.05s-.34,1.52-.88,2.05c-.52.51-1.23.82-2.01.82h-33.32c-.78,0-1.49-.32-2.01-.82-.54-.53-.88-1.26-.88-2.05s.34-1.52.88-2.05c.52-.5,1.23-.82,2.01-.82ZM245.29,49.55v-21.63c0-.79.33-1.51.84-2.03h0s0,0,0,0c.52-.52,1.24-.84,2.02-.84h13.71l-15.96-20.38c-.19-.24-.34-.51-.43-.77h0s0,0,0,0c-.12-.32-.19-.67-.19-.99,0-.63.21-1.22.57-1.7.08-.12.17-.23.28-.33.52-.52,1.24-.84,2.03-.84h16.65c1.99,0,4.28.19,6.59.7,1.94.43,3.88,1.09,5.63,2.06h0s.01,0,.01,0c2.19,1.22,4.1,2.93,5.43,5.22,1.17,2.02,1.86,4.46,1.86,7.35s-.69,5.33-1.86,7.37c-1.33,2.31-3.24,4.03-5.42,5.25h0s0,0,0,0c-1.29.72-2.66,1.26-4.06,1.66l-.06.02,14.48,18.19c.2.25.37.57.48.88.11.31.17.65.17.95,0,.78-.32,1.5-.84,2.03h-.01c-.53.54-1.25.86-2.03.86-.48,0-.94-.14-1.33-.34-.34-.18-.68-.46-.92-.76l-16.54-20.73h-.13c-.59.03-1.07.05-1.44.05h-13.78v18.76c0,.78-.31,1.48-.8,2-.53.56-1.27.9-2.07.9s-1.54-.34-2.07-.9c-.49-.52-.8-1.22-.8-2ZM190.95.9c.52-.53,1.23-.87,2.04-.87h33.32c.72,0,1.44.29,1.96.76.59.52.98,1.27.98,2.12s-.39,1.6-.98,2.12c-.52.46-1.24.76-1.96.76h-33.32c-.81,0-1.52-.33-2.04-.87-.51-.53-.82-1.24-.82-2.01s.31-1.48.82-2.01ZM190.95,24.2c.52-.53,1.23-.87,2.04-.87h29.98c.79,0,1.49.32,2.01.82.55.53.87,1.27.87,2.05s-.33,1.52-.87,2.05c-.52.5-1.22.82-2.01.82h-29.98c-.81,0-1.52-.33-2.04-.87-.51-.53-.82-1.25-.82-2.01s.31-1.48.82-2.01ZM35.2,59.15v-5.36h6.03v5.42h-6.03v-.07ZM26.52,67.66v-5.35h6.03v5.42h-6.03v-.07ZM35.2,67.66v-5.35h6.03v5.42h-6.03v-.07ZM26.52,59.15v-5.36h6.03v5.42h-6.03v-.07ZM319.86.56c.31-.22.68-.38,1.06-.46.18-.04.37-.07.56-.07h.01c.58,0,1.15.19,1.6.5.44.3.82.74,1.05,1.27l19.99,46.61.02.05c.06.15.11.32.15.46.05.21.08.43.08.64,0,.79-.32,1.5-.83,2.02-.53.54-1.26.88-2.06.88-.58,0-1.16-.2-1.62-.52-.44-.3-.83-.75-1.05-1.26l-17.34-40.44-17.34,40.44c-.22.51-.6.96-1.05,1.26-.46.32-1.04.52-1.62.52-.8,0-1.53-.33-2.06-.88-.51-.52-.83-1.23-.83-2.02,0-.21.03-.43.08-.64.02-.07.04-.16.07-.25.03-.08.06-.17.09-.25L318.82,1.85s.03-.08.05-.12c.22-.48.58-.89.99-1.17Z"/><polygon class="m-icon" points="0 67.73 0 0 67.66 0 67.66 52.4 39.57 24.32 43.37 20.53 62.3 39.46 62.3 5.36 5.36 5.36 5.36 58.71 33.93 30.14 66.7 62.91 346.22 62.91 346.22 67.73 63.94 67.73 33.9 37.69 3.5 67.73 0 67.73"/></svg>';

  /* Runde 43: grosse Fassungen für grosse Bildschirme. assets/js/groessen.js (werkzeuge/fotos/groessen.py) setzt
     window.ADERA_GROESSEN: jpg (Stamm → Breiten über 1200, je als .jpg und .avif), webp (Stamm → Breiten über 1200 als
     .webp neben <stamm>.webp), ki (Stämme, deren grosse Fassungen mit KI hochgerechnet sind: kiHinweise()), filme (Film →
     grosse Fassung, grossFilm()) und standbilder (Standbild → [Breite, grosse Fassung, ihre Breite], standSet()). Ohne die
     Datei (Programm «Adera Website bearbeiten», Grenze 512 Dateien) bleibt alles wie vorher. */
  var GROSS = W.ADERA_GROESSEN && typeof W.ADERA_GROESSEN === 'object' ? W.ADERA_GROESSEN : {};
  var KI_HINWEIS = 'Visualisierung auf Basis eigener Fotos';
  function grossBreiten(stamm, art) {
    var g = GROSS[art || 'jpg'], b = g && g[stamm];
    return Array.isArray(b) ? b.filter(function (w) { return w > 1200; }) : [];
  }
  /* Stamm eines Fotos: ohne Breite und Endung (assets/img/x-900.jpg, assets/img/x-1920.webp, assets/bau/x-600.webp → …/x) */
  function bildStamm(src) { return String(src || '').trim().split(/[?#]/)[0].replace(/(-\d{3,4})?\.(jpe?g|webp|avif|png)$/i, ''); }
  function kiBild(src) { var k = GROSS.ki; return !!(src && Array.isArray(k) && k.indexOf(bildStamm(src)) >= 0); }
  /* Breite für srcset: Ist eine Fassung schmaler als ihr Name (groessen.js «breite», z.B. Hochformat aus einer kleinen
     Quelle), steht ihre echte Breite, damit der Browser bei Bedarf die nächste grosse Fassung nimmt */
  function echtBreite(stamm, w) { var e = GROSS.breite && GROSS.breite[stamm + '-' + w]; return e > 0 ? e : w; }
  /* WebP-Foto mit kleiner Fassung (k, Breite wk) und grosser (b, Breite wg), dazu die grossen Fassungen aus groessen.js */
  function webpSet(k, b, wk, wg) {
    var st = bildStamm(b), mehr = /\.webp$/i.test(b) ? grossBreiten(st, 'webp').filter(function (w) { return w > (wg || 1200); }) : [];
    return (k ? esc(k) + ' ' + (wk || 600) + 'w, ' : '') + esc(b) + ' ' + (wg || 1200) + 'w' +
      mehr.map(function (w) { return ', ' + esc(st) + '-' + w + '.webp ' + w + 'w'; }).join('');
  }
  /* srcset und sizes für ein Foto, das keine -600/-900/-1200.jpg hat (WebP mit kleiner Fassung k, Standbild), sonst '' */
  function webpAttr(k, b, sizes) {
    var set = k ? webpSet(k, b) : standSet(b) || (grossBreiten(bildStamm(b), 'webp').length ? webpSet('', b) : '');
    return set ? ' srcset="' + set + '" sizes="' + sizes + '"' : '';
  }
  /* Standbild eines Films (WebP) mit grosser Fassung: srcset, sonst '' */
  function standSet(src) {
    var g = GROSS.standbilder && GROSS.standbilder[String(src || '').trim()];
    return Array.isArray(g) && g.length === 3 ? esc(src) + ' ' + g[0] + 'w, ' + esc(g[1]) + ' ' + g[2] + 'w' : '';
  }
  /* Grosse Fassung eines Films: nur bei breitem Fenster (ab 1100 px, also nicht am Handy) und wenn Fensterbreite mal
     Pixeldichte über 2100 Bildpunkte gibt (bei hohen Fenstern zählt die Höhe mal 16/9, der Film füllt die Fläche);
     nicht bei Datensparen und langsamem Netz. */
  function grossFilm(q) {
    var g = GROSS.filme && GROSS.filme[q];
    if (!g) return q;
    var c = navigator.connection || {}, w = W.innerWidth || 0;
    if (c.saveData || /(^|-)(2g|3g)$/.test(c.effectiveType || '') || w < 1100) return q;
    return Math.max(w, (W.innerHeight || 0) * 16 / 9) * (W.devicePixelRatio || 1) > 2100 ? g : q;
  }
  /* Fotos mit KI hochgerechnet (GROSS.ki): Wo eines mit «Foto» oder ohne Hinweis steht, steht «Visualisierung auf Basis
     eigener Fotos» (UWG). Läuft vor jedem Zeichnen über alle Inhalte (auch Unterseiten), ändert nur den Hinweis des
     Objekts, das das Foto hat (bild, bild1, bildHandy, bildGross, klein, foto …). Im Admin bleibt das Feld, wie es ist. */
  function kiHinweise(o, t) {
    if (!o || typeof o !== 'object' || t > 14 || !Array.isArray(GROSS.ki) || !GROSS.ki.length) return;
    if (Array.isArray(o)) { o.forEach(function (x) { kiHinweise(x, (t || 0) + 1); }); return; }
    var hat = Object.keys(o).some(function (k) { return /^(bild|klein|foto)/.test(k) && typeof o[k] === 'string' && kiBild(o[k]); });
    if (hat) { var h = String(o.hinweis == null ? '' : o.hinweis).trim(); if (!h || h === 'Foto') o.hinweis = KI_HINWEIS; }
    Object.keys(o).forEach(function (k) { if (o[k] && typeof o[k] === 'object') kiHinweise(o[k], (t || 0) + 1); });
  }

  /* Bilder: aus «name-900.jpg» werden srcset und AVIF-Varianten (Runde 43: dazu die grossen Breiten aus groessen.js) */
  function pic(src, alt, sizes, eager, big) {
    if (!src) return '';
    var m = /^(assets\/img\/.+)-(600|900|1200)\.jpg$/.exec(src);
    var a = ' alt="' + esc(alt || '') + '" loading="' + (eager ? 'eager' : 'lazy') + '" decoding="async"';
    if (!m) return '<img src="' + esc(src) + '"' + a + '>';
    var b = esc(m[1]), breiten = [600, 900, 1200].concat(grossBreiten(m[1]));
    var set = function (ext) { return breiten.map(function (w) { return b + '-' + w + '.' + ext + ' ' + echtBreite(m[1], w) + 'w'; }).join(', '); };
    var img = '<img src="' + b + (big ? '-1200' : '-900') + '.jpg" srcset="' + set('jpg') + '" sizes="' + sizes + '"' + a + '>';
    return DEMO ? img : '<picture><source type="image/avif" srcset="' + set('avif') + '" sizes="' + sizes + '">' + img + '</picture>';
  }
  function bigSrc(src) { var m = /^(assets\/img\/.+)-(600|900|1200)\.jpg$/.exec(src || ''); return m ? m[1] + '-1200.jpg' : src; }
  /* Grossansicht (Runde 43): srcset mit den grossen Fassungen, sonst '' */
  function bigSet(src) {
    var m = /^(assets\/img\/.+)-(600|900|1200)\.jpg$/.exec(src || ''), g = m ? grossBreiten(m[1]) : [];
    if (!m) { var st = bildStamm(src); g = /\.webp$/i.test(src || '') ? grossBreiten(st, 'webp') : []; return g.length ? webpSet('', src, 0, 1200) : ''; }
    return g.length ? [900, 1200].concat(g).map(function (w) { return esc(m[1]) + '-' + w + '.jpg ' + echtBreite(m[1], w) + 'w'; }).join(', ') : '';
  }
  /* Fotos in Abschnitten direkt unter dem Start: Sie laden erst, wenn der Abschnitt in die Nähe kommt (bildNah). Sonst
     holt der Browser sie trotz «lazy» schon mit dem ersten Bild, und Lighthouse rechnet sie zum ersten Bild. */
  function spaet(html) { return String(html || '').replace(/ (srcset|src)="/g, ' data-$1="'); }
  function bildNah(root, marge) {
    var els = [].slice.call(root.querySelectorAll('source[data-srcset], img[data-srcset], img[data-src]'));
    if (!els.length) return;
    function laden() {
      els.forEach(function (el) {
        var s = el.getAttribute('data-srcset'), u = el.getAttribute('data-src');
        if (s != null) { el.setAttribute('srcset', s); el.removeAttribute('data-srcset'); }
        if (u != null) { el.setAttribute('src', u); el.removeAttribute('data-src'); }
      });
      els = [];
    }
    on(W, 'beforeprint', laden);
    if (!('IntersectionObserver' in W)) { laden(); return; }
    var io = new IntersectionObserver(function (en) {
      if (en.some(function (e) { return e.isIntersecting; })) { io.disconnect(); laden(); }
    }, { rootMargin: marge || '200% 0px' });
    io.observe(root);
    offs.push(function () { io.disconnect(); });
  }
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

  function aufStart(x) { return !(x && x.aufStart === false); }
  function navItems(key, co) {
    if (!co) {
      return [
        { href: pageOf('haustechnik'), t: 'Haustechnik' },
        { href: pageOf('immobilien'), t: 'Immobilien' },
        { href: PAGE === 'start' ? '#kontakt' : startOf('#kontakt'), t: 'Kontakt' }
      ];
    }
    var ablauf = co.story && co.story.aktiv && (!heroKapitel(co) || restKapitel(co).length) ?
      { href: '#ablauf', t: String(co.story.menu || '').trim() || (heroKapitel(co) && restKapitel(co).length === 1 ? kapitelName(restKapitel(co)[0], 0) : 'Ablauf') } : null;
    /* Immobilien (Runde 35): Projekte, Verkaufen, Kaufen und mieten, So arbeiten wir, Kontakt; ohne Zeitraffer und Angebot.
       «Kaufen und mieten» öffnet im Kontakt die Interessentenliste. */
    if (key === 'immobilien') {
      var m = [], I = immoTeil(co, 'interessenten');
      if (co.projekte && co.projekte.aktiv && list(co.projekte.liste).length) m.push({ href: '#projekte', t: 'Projekte' });
      if (co.objekt3d && co.objekt3d.aktiv && list(co.objekt3d.wohnungen).length) m.push({ href: '#wohnungen', t: 'Wohnungen' });
      if (hatObjekte(co)) m.push({ href: '#objekte', t: 'Objekte' });
      if (list((co.leistungen || {}).liste).length) m.push({ href: '#angebot', t: 'Angebot' });   /* Runde 37 */
      if ((immoTeil(co, 'verkaufen') || {}).aktiv) {
        if (co.band && co.band.aktiv && co.band.ziel !== 'telefon') m.push({ href: '#band', t: 'Verkaufen' });   /* R33 Immobilien */
        else if (co.kontakt) m.push({ href: '#verkaufen', t: 'Verkaufen' });   /* Runde 37: Band aus, direkt zum Reiter im Kontakt */
      }
      if (I && I.aktiv && co.kontakt) m.push({ href: '#interessent', t: 'Kaufen und mieten' });
      if (co.werte && co.werte.aktiv && list(co.werte.liste).length) m.push({ href: '#werte', t: 'So arbeiten wir' });
      if (co.team && co.team.aktiv) m.push({ href: '#unternehmen', t: 'Unternehmen' });
      if (co.jobs && co.jobs.aktiv) m.push({ href: '#jobs', t: 'Stellen' });
      m.push({ href: '#kontakt', t: 'Kontakt' });
      return m;
    }
    /* Haustechnik (Runde 35): in der Reihenfolge der Seite (companyPage), ohne Ablauf (story gibt es dort nicht mehr).
       «Service» führt zum Störungsdienst (Band), «Ausführung» (projekte.menu) zu den Fotos «Bäder und Küchen». */
    if (key === 'haustechnik') {
      var h = [{ href: '#angebot', t: 'Angebot' }];
      if (co.band && co.band.aktiv && co.band.imMenu !== false) h.push({ href: '#band', t: String(co.band.menu || '').trim() || 'Service' });   /* Runde 39: imMenu */
      if (co.projekte && co.projekte.aktiv && list(co.projekte.liste).length) h.push({ href: '#projekte', t: String(co.projekte.menu || '').trim() || 'Ausführung' });
      if (htOf(co, 'check').aktiv && aufStart(htOf(co, 'check'))) h.push({ href: '#heizungsersatz', t: String(htOf(co, 'check').menu || '').trim() || 'Heizungsersatz' });
      if (co.team && co.team.aktiv) h.push({ href: '#unternehmen', t: 'Unternehmen' });
      if (co.jobs && co.jobs.aktiv) h.push({ href: '#jobs', t: 'Stellen' });
      h.push({ href: '#kontakt', t: 'Kontakt' });
      return h;
    }
    var n = [{ href: '#angebot', t: 'Angebot' }];
    if (key === 'haustechnik' && htOf(co, 'check').aktiv) n.push({ href: '#heizungsersatz', t: String(htOf(co, 'check').menu || '').trim() || 'Heizungsersatz' });   /* R33 Haustechnik */
    if (ablauf) n.push(ablauf);
    if (key === 'immobilien' && co.objekt3d && co.objekt3d.aktiv && list(co.objekt3d.wohnungen).length) n.push({ href: '#wohnungen', t: 'Wohnungen' });
    if (co.projekte && co.projekte.aktiv && list(co.projekte.liste).length) n.push({ href: '#projekte', t: key === 'immobilien' ? 'Referenzen' : 'Projekte' });
    if (key === 'immobilien' && hatObjekte(co)) n.push({ href: '#objekte', t: 'Objekte' });
    if (co.team && co.team.aktiv) n.push({ href: '#unternehmen', t: 'Unternehmen' });
    if (co.jobs && co.jobs.aktiv) n.push({ href: '#jobs', t: 'Stellen' });
    n.push({ href: '#kontakt', t: 'Kontakt' });
    return n;
  }

  /* Menü einer Firmenseite auf Impressum und Datenschutz: vor die Sprungmarken kommt die Firmenseite */
  function mitBasis(items, basis) {
    return basis ? items.map(function (x) { return { href: x.href.charAt(0) === '#' ? basis + x.href : x.href, t: x.t }; }) : items;
  }
  /* Haustechnik (Runde 35): Störungsdienst im Kopf. Aus firma.hinweis (z.B. «Störungsdienst rund um die Uhr») wird
     «Störungsdienst 24 h»; ohne «rund um die Uhr» oder «24» im Hinweis bleibt der Knopf wie bisher. */
  function htStoerKurz(key, co) {
    var hw = key === 'haustechnik' && co ? String(co.firma.hinweis || '').trim() : '';
    if (!hw || !/rund um die uhr|\b24\s*(h|std|stunden)\b/i.test(hw)) return '';
    return hw.replace(/\s*rund um die uhr/i, ' 24 h').replace(/\s+/g, ' ').trim();
  }
  function header(key, co, basis) {
    var f = co ? co.firma : C.haustechnik.firma;
    var items = mitBasis(navItems(key, co), basis);
    var home = co ? pageOf(key) : startOf();
    var label = co ? f.name + ', zur Startseite' : 'Adera, zur Startseite';
    var sd = htStoerKurz(key, co), hw = sd ? String(f.hinweis).trim() : '';
    return '<a class="skip" href="#inhalt">Zum Inhalt springen</a>' +
      '<header class="hdr"><div class="wrap hdr__in">' + brandLink(co, home, label) +
      '<nav class="nav" aria-label="Hauptnavigation">' + items.map(function (x) { return '<a href="' + x.href + '">' + esc(x.t) + '</a>'; }).join('') + '</nav>' +
      (sd ? '<a class="hdr__call hdr__call--sd" href="' + telHref(f.telefon) + '" aria-label="' + esc(hw + ', anrufen: ' + f.telefon) + '">' + icon('phone') +
          '<span class="hdr__sd"><small>' + esc(sd) + '</small>' + esc(f.telefon) + '</span><b class="hdr__24" aria-hidden="true">24 h</b></a>'
        : '<a class="hdr__call" href="' + telHref(f.telefon) + '" aria-label="Anrufen: ' + esc(f.telefon) + '">' + icon('phone') + '<span>' + esc(f.telefon) + '</span></a>') +
      '<button class="burger" type="button" aria-label="Menü" aria-expanded="false" aria-controls="mnav"><span></span><span></span><span></span></button>' +
      '</div></header>' +
      mnav(co, f, items, basis);
  }
  /* Handy-Menü: grosse Punkte mit Nummer, unten Telefon, E-Mail und Adresse der Firma dieser Seite (auftritt.css «Menü») */
  /* Kurzzeile zu einem Projekt im Handy-Menü: erste Angabe und «fertig …» aus den Fakten */
  /* Eckdaten eines Projekts (projekte.gruppen[i].fakten): alter Text «Mehrfamilienhaus · fertig 2024 · verkauft» oder
     (Runde 35) eine Liste [{ name, wert }] wie [{ name: 'Art', wert: 'Mehrfamilienhaus' }, { name: 'Fertig', wert: '2024' }].
     faktenListe gibt immer die Liste, faktenText immer den Text (Fertig wird zu «fertig 2024», Art und Stand ohne Namen). */
  function faktenListe(f) {
    if (Array.isArray(f)) return f.filter(function (x) { return x && typeof x === 'object' && String(x.wert || '').trim(); })
      .map(function (x) { return { name: String(x.name || '').trim(), wert: String(x.wert).trim() }; });
    var teile = String(f || '').split(/\s+·\s+/).map(function (x) { return x.trim(); }).filter(Boolean), L = [], rest = [];
    teile.forEach(function (x, i) {
      var m;
      if (!i) L.push({ name: 'Art', wert: x });
      else if ((m = /^fertig\s+(.+)$/i.exec(x))) L.push({ name: 'Fertig', wert: m[1] });
      else if ((m = /^bauzeit\s+(.+)$/i.exec(x))) L.push({ name: 'Bauzeit', wert: m[1] });
      else if ((m = /^grundstück\s+(.+)$/i.exec(x))) L.push({ name: 'Grundstück', wert: m[1] });   /* Runde 37 */
      else if (/^\d+\s+(wohnungen|häuser|reihenhäuser|einfamilienhäuser)\b/i.test(x)) L.push({ name: 'Umfang', wert: x });
      else rest.push(x);
    });
    rest.forEach(function (x, i) { L.push({ name: i === rest.length - 1 ? 'Stand' : '', wert: x }); });
    return L;
  }
  function faktenText(f) {
    if (!Array.isArray(f)) return String(f || '').trim();
    return faktenListe(f).map(function (x) {
      var n = x.name.toLowerCase();
      return n === 'fertig' ? 'fertig ' + x.wert : n === 'bauzeit' ? 'Bauzeit ' + x.wert : x.wert;
    }).join(' · ');
  }
  function mnavRefZeile(t) {
    var p = faktenText(t).split(/\s+·\s+/).map(function (x) { return x.trim(); }).filter(Boolean);
    var fe = p.filter(function (x) { return /^fertig\b/i.test(x); })[0];
    return p.length ? [p[0]].concat(fe && fe !== p[0] ? [fe] : []).join(', ') : '';   /* Runde 34: Komma statt Mittelpunkt */
  }
  /* Gebaute und verkaufte Projekte im Handy-Menü (nur mit Projektgruppen, z.B. Immobilien): füllt die leere Fläche unter den Punkten.
     Es zählen nur Gruppen, deren Fakten «fertig» und «verkauft» enthalten. */
  function mnavRef(co, i, basis) {
    var pj = co && co.projekte, g = pj && pj.aktiv !== false && Array.isArray(pj.gruppen) ? pj.gruppen.filter(function (x) {
      var t = faktenText(x && x.fakten);
      return x && x.name && /\bfertig\b/i.test(t) && /\bverkauft\b/i.test(t);
    }).slice(0, 3) : [];
    if (!g.length) return '';
    /* basis: auf Impressum und Datenschutz gibt es #projekte nicht, der Link führt dann zur Firmenseite (wie mitBasis) */
    return '<a class="mnav__ref" href="' + (basis || '') + '#projekte" style="--i:' + i + '"><span class="mnav__ref-k">Gebaut und verkauft</span>' +
      g.map(function (x) { var z = mnavRefZeile(x.fakten); return '<span class="mnav__ref-z"><b>' + esc(x.name) + '</b>' + (z ? '<span>' + esc(z) + '</span>' : '') + '</span>'; }).join('') + '</a>';
  }
  function mnav(co, f, items, basis) {
    var hw = co ? String(f.hinweis || '').trim() : '', ref = mnavRef(co, items.length, basis);
    return '<nav class="mnav" id="mnav" aria-label="Navigation"><ol class="mnav__liste">' + items.map(function (x, i) {
      return '<li style="--i:' + i + '"><a href="' + x.href + '"><span class="mnav__t">' + esc(x.t) + '</span></a></li>';
    }).join('') + '</ol>' + mnavSeiten(co, items.length) + ref +
      '<div class="mnav__fuss" style="--i:' + (items.length + (ref ? 1 : 0)) + '"><a class="btn" href="' + telHref(f.telefon) + '">' + icon('phone') + esc(f.telefon) + '</a>' +
      (co && PAGE === 'haustechnik' ? htMnav(co) : '') +   /* R33 Haustechnik */
      (hw ? '<p class="mnav__hinweis"><span class="pulse" aria-hidden="true"></span>' + esc(hw) + '</p>' : '') +
      (co ? '<p class="mnav__adr"><a href="' + esc(mailHref(f.email)) + '">' + esc(f.email) + '</a><span>' + esc(f.strasse) + ', ' + esc(f.plz) + '&nbsp;' + esc(f.ort) + '</span></p>' : '') +
      '</div></nav>';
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
    /* Einblick (hero.effekt): grosse Wörter statt Startbild und Titel. Der Bau steht wie mit Startbild fest dahinter
       und beginnt im ersten Fenster. */
    if (seite && !fl && einblickOf(h)) return '<section class="hero hero--buehne hero--seite hero--startbild hero--eb' + (PAGE === 'immobilien' && einblickOf(h).pcOhneWorte === true ? ' hero--eb-pc' : '') + '" id="start" aria-labelledby="eb-titel">' +
      heroEinblick(co, true) + phasen(co, k, co.story || {}, null, null, true, true, true) + '</section>';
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
    if (schichtenOf(co.hero)) return heroSchichten(co);
    if (einblickOf(co.hero)) return heroEinblick(co);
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
  /* ---------- Einblick (hero.effekt = 'einblick') ----------
     Weisse Seite mit sehr grossen Wörtern (hero.einblick.worte, eine Zeile pro Wort). Durch die Buchstaben sieht man ein
     eigenes Foto. Beim Scrollen fährt die Ansicht durch einen Buchstaben ins Foto hinein, dann kommen Titel und Knöpfe.
     Ohne Bewegung (Systemeinstellung) und im Admin steht gleich das Foto mit dem Titel. */
  function einblickOf(h) {
    var e = h && h.effekt === 'einblick' && h.einblick;
    return e && String(e.bild || '').trim() ? e : null;
  }
  function stufen(src, ext, breiten) {
    var m = /^(assets\/img\/.+)-(600|900|1200|1600)\.jpg$/.exec(src || '');
    if (!m) return '';
    var gr = Math.max.apply(null, breiten), mehr = gr >= 1200 ? grossBreiten(m[1]).filter(function (w) { return w > gr; }) : [];
    return breiten.concat(mehr).map(function (w) { return esc(m[1]) + '-' + w + '.' + ext + ' ' + echtBreite(m[1], w) + 'w'; }).join(', ');
  }
  /* Trennstelle für zwei Zeilen: vor einem Mitlaut, auf den ein Selbstlaut folgt, möglichst in der Wortmitte
     (An-kauf, Neu-bau, Ver-kauf, Hei-zung, Sani-tär). ch, sch und ck bleiben zusammen. Unter 6 Buchstaben: keine. */
  function trennStelle(z) {
    var V = /[aeiouäöüy]/i, best = -1, m = z.length / 2;
    if (z.length < 6) return -1;
    for (var j = 2; j <= z.length - 3; j++) {
      if (V.test(z[j]) || !/[a-zäöüß]/i.test(z[j]) || !V.test(z[j + 1])) continue;
      var k = j;
      if (/h/i.test(z[k]) && /c/i.test(z[k - 1])) { k--; if (/s/i.test(z[k - 1])) k--; }
      else if (/k/i.test(z[k]) && /c/i.test(z[k - 1])) k--;
      if (k < 2) continue;
      if (best < 0 || Math.abs(k - m) < Math.abs(best - m)) best = k;
    }
    return best;
  }
  /* Knöpfe unter dem Einblick: die drei Wege (hero.einblick.wege: text, ziel verkaufen | interessent | anfrage | telefon).
     Die Formulare öffnet initImmoKontakt über den Anker (#verkaufen, #interessent, #anfrage). Ohne Wege die üblichen Knöpfe.
     Runde 35: ziel «bewertung» steht als Textlink unter den Knöpfen (höchstens einer, #bewertung). */
  function einblickWege(co, E) {
    var f = co.firma || {}, ids = co.kontakt && PAGE === 'immobilien' ? ikWege(co).map(function (x) { return x.id; }) : [];
    var alle = list(E.wege).map(function (x) {
      var z = String(x && x.ziel || '').trim(), t = String(x && x.text || '').trim();
      if (z === 'telefon') return f.telefon ? { t: t || f.telefon, href: telHref(f.telefon), tel: true } : null;
      if (!t) return null;
      if (z === 'bewertung') return ids.indexOf(z) >= 0 ? { t: t, href: '#bewertung', link: true } : null;
      return { t: t, href: ids.indexOf(z) >= 0 ? '#' + z : '#formular' };
    }).filter(Boolean);
    return alle.filter(function (x) { return !x.link; }).slice(0, 3).concat(alle.filter(function (x) { return x.link; }).slice(0, 1));
  }
  /* Ausschnitt in den Buchstaben (hero.einblick.fokus «x% y%» im Foto, nah = Vergrösserung): z.B. die hellen Fenster */
  function einblickFokus(E) {
    var m = /^(\d{1,3}(?:\.\d+)?)%\s+(\d{1,3}(?:\.\d+)?)%$/.exec(String(E.fokus || '').trim()), n = parseFloat(E.nah);
    return m ? { x: clamp(+m[1], 0, 100) / 100, y: clamp(+m[2], 0, 100) / 100, s: n >= 1 && n <= 4 ? n : 1.8 } : null;
  }
  function heroEinblick(co, innen) {
    var h = co.hero || {}, f = co.firma, E = einblickOf(h);
    var b = String(E.bild).trim(), hb = String(E.bildHandy || '').trim(), bg = String(E.bildGross || '').trim();
    /* bildGross nur, wenn es zum Foto gehört (gleicher Name mit Zusatz): wird im Admin ein anderes Foto gewählt, gilt es nicht mehr.
       Fotos aus assets/img: -1600.jpg. Sonst eine Datei in doppelter Breite (z.B. 04-abend-ecke-2x.webp zu 04-abend-ecke.webp). */
    var stamm = function (x) { return x.replace(/-(600|900|1200|1600)\.jpg$/, ''); };
    var mit1600 = /-1600\.jpg$/.test(bg) && stamm(bg) === stamm(b);
    var ohneEnd = function (x) { return x.replace(/\.[a-z0-9]+$/i, ''); };
    var doppelt = !mit1600 && bg && !stufen(b, 'jpg', [600]) && ohneEnd(bg).indexOf(ohneEnd(b) + '-') === 0 ? bg : '';
    var gross = mit1600 ? [600, 900, 1200, 1600] : [600, 900, 1200];
    var bb = mit1600 ? bg : b;
    /* Startfilm im Einblick (hero.startfilm, hero.startfilmHandy): bis er läuft, steht sein erstes Bild (einblick.filmbild,
       einblick.filmbildHandy), danach bleibt das Foto (bild, bildGross, bildHandy). Ohne erstes Bild kein Film (sonst blitzt
       das Foto auf). Ohne Film (Bewegung reduzieren, Datensparen, Vorschau im Admin) gleich das Foto. Den Rest macht initStartfilm(). */
    var fq = String(h.startfilm || '').trim(), fh = String(h.startfilmHandy || '').trim(), sb0 = String(E.filmbild || '').trim(), sbh = String(E.filmbildHandy || '').trim();
    var mitFilm = !!((fq || fh) && sb0 && !PREVIEW && filmeErlaubt());
    var HANDY = '(max-width: 760px) and (orientation: portrait)';
    var quellen = '', img, ende = '', endeSet = '';
    if (doppelt) endeSet = b + ' 1600w, ' + doppelt + ' 3200w';
    if (mitFilm) {
      if (sbh) quellen = '<source media="' + HANDY + '" srcset="' + esc(sbh) + '">';
      img = '<img src="' + esc(sb0) + '"';
      ende = b;
    } else {
      /* Vorschau ohne Server (DEMO): nur JPEG, wie pic() */
      if (hb && stufen(hb, 'jpg', [600])) {
        quellen += (DEMO ? '' : '<source media="' + HANDY + '" type="image/avif" srcset="' + stufen(hb, 'avif', [600, 900, 1200]) + '" sizes="100vw">') +
          '<source media="' + HANDY + '" srcset="' + stufen(hb, 'jpg', [600, 900, 1200]) + '" sizes="100vw">';
      } else if (hb) quellen += '<source media="' + HANDY + '" srcset="' + esc(hb) + '">';
      if (stufen(bb, 'jpg', [600])) {
        if (!DEMO) quellen += '<source type="image/avif" srcset="' + stufen(bb, 'avif', gross) + '" sizes="100vw">';
        img = '<img src="' + esc(bb.replace(/-(600|900|1600)\.jpg$/, '-1200.jpg')) + '" srcset="' + stufen(bb, 'jpg', gross) + '" sizes="100vw"';
      } else img = '<img src="' + esc(b) + '"' + (endeSet ? ' srcset="' + esc(endeSet) + '" sizes="100vw"' : '');
    }
    img += ' alt="' + esc(E.alt || '') + '" fetchpriority="high" decoding="async">';
    var film = mitFilm ? ' data-film="' + esc(fq || fh) + '"' + (fh ? ' data-film-handy="' + esc(fh) + '"' : '') + (h.startfilmSchleife ? ' data-schleife' : '') +
      ' data-ende="' + esc(ende) + '"' + (endeSet ? ' data-ende-set="' + esc(endeSet) + '"' : '') + (hb ? ' data-ende-handy="' + esc(hb) + '"' : '') : '';
    var fk = einblickFokus(E);
    var worte = lines(E.worte || 'Heizung\nLüftung\nSanitär');
    /* Anker für die Fahrt: in der mittleren Zeile der Buchstabe mit geradem Strich, der am nächsten bei der Wortmitte
       steht (t, f, l, i …). data-st: Lage des Strichs in der Buchstabenbreite. */
    var STRICH = { t: .42, f: .4, l: .5, i: .5, I: .5, T: .5, j: .55, L: .2, H: .2, E: .2, F: .2, B: .2, D: .2, K: .2, N: .2, P: .2, R: .2, h: .2, b: .2, k: .2, n: .2, m: .14, r: .26, u: .2, p: .2 };
    var mitte = Math.floor(worte.length / 2);
    /* Jedes Wort hat eine Trennstelle (eb__teil): auf Tablets hochkant steht es auf zwei Zeilen («An-» / «kauf»), wenn die
       Buchstaben so deutlich grösser werden (initEinblick). Sonst bleibt das Wort ganz. */
    var wort = worte.map(function (w, i) {
      var z = Array.from(w), best = -1, cut = trennStelle(z);
      if (i === mitte) {
        z.forEach(function (c, j) { if (STRICH[c] && (best < 0 || Math.abs(j - (z.length - 1) / 2) < Math.abs(best - (z.length - 1) / 2))) best = j; });
        if (best < 0) best = Math.floor(z.length / 2);
      }
      var zeichen = function (c, j) { return j === best ? '<b class="eb__anker" data-st="' + (STRICH[c] || .5) + '">' + esc(c) + '</b>' : esc(c); };
      if (cut < 0) return '<span>' + z.map(zeichen).join('') + '</span>';
      return '<span><span class="eb__teil">' + z.slice(0, cut).map(zeichen).join('') + '<i class="eb__tr">-</i></span>' +
        '<span class="eb__teil">' + z.slice(cut).map(function (c, j) { return zeichen(c, j + cut); }).join('') + '</span></span>';
    }).join('');
    var pts = lines(h.punkte), wege = einblickWege(co, E);
    var unter = String(E.unterschrift || '').trim();
    /* hinweis: steht immer im Bild, unten rechts (z.B. «Visualisierung auf Basis eigener Fotos», UWG) */
    var hw = String(E.hinweis || (mitFilm ? h.startfilmHinweis : '') || '').trim();
    /* handyOhneWorte (Standard): unter 760 px keine Wörter und keine Fahrt, das Foto steht randlos in 4:5 */
    var ohne = E.handyOhneWorte !== false;
    /* pcOhneWorte (Runde 35, nur Immobilien): ab 761 px keine Wörter und keine Fahrt. Links auf Weiss die Wörter klein als
       Kicker, Titel, Text und Wege, rechts der Film (seite-immobilien.css, .hero--eb-pc). */
    var pcOhne = PAGE === 'immobilien' && E.pcOhneWorte === true;
    /* Titel, Text und Knöpfe stehen unter dem Foto auf Weiss, nicht darauf */
    var wk = wege.filter(function (x) { return !x.link; }), wl = wege.filter(function (x) { return x.link; });
    var knoepfe = wk.length ? '<div class="eb__wege">' + wk.map(function (x, i) {
      return '<a class="btn' + (i ? ' btn--ghost' : '') + '" href="' + esc(x.href) + '">' + (x.tel ? icon('phone') : '') + esc(x.t) + '</a>';
    }).join('') + wl.map(function (x) { return '<a class="eb__textlink" href="' + esc(x.href) + '">' + esc(x.t) + icon('arrow') + '</a>'; }).join('') +
      '</div>' : '<div class="eb__wege eb__wege--alt">' + heroBtns(h, f) + '</div>';
    var titel = '<div class="eb__unten"><div class="wrap eb__unten-in">' + (pcOhne ? '<p class="kicker eb__kicker">' + esc(worte.join(' · ')) + '</p>' : '') +
      '<h1 id="eb-titel">' + esc(h.titel) + '</h1><div class="eb__text">' +
      (h.text ? '<p class="lead">' + esc(h.text) + '</p>' : '') +
      (pts.length ? '<ul class="eb__punkte">' + pts.map(function (p) { return '<li>' + esc(p) + '</li>'; }).join('') + '</ul>' : '') + '</div>' + knoepfe + '</div></div>';
    return (innen ? '' : '<section class="hero hero--eb hero--eb-solo' + (pcOhne ? ' hero--eb-pc' : '') + '" id="start" aria-labelledby="eb-titel">') +
      '<div class="eb' + (ohne ? ' eb--handy-ohne' : '') + (pcOhne ? ' eb--pc-ohne' : '') + '" data-eb>' +
      '<div class="eb__buehne">' +
        '<div class="eb__foto"' + film + (fk ? ' data-fokus="' + fk.x + ' ' + fk.y + '" data-nah="' + fk.s + '"' : '') + '><div class="eb__zoom"><picture>' + quellen + img + '</picture></div></div>' +
        '<div class="eb__maske" aria-hidden="true"><p class="eb__worte">' + wort + '</p></div>' +
        (unter ? '<p class="eb__unterschrift">' + esc(unter) + '</p>' : '') +
        (hw ? '<p class="eb__hinweis">' + esc(hw) + '</p>' : '') +
      '</div></div>' + titel + (innen ? '' : '</section>');
  }
  /* ---------- Bodenaufbau (hero.effekt = 'schichten') ----------
     Ein Boden in 3D aus eigenen Fotos: oben die Oberfläche jeder Schicht, an den Seiten der Schnitt wie auf dem Plan.
     Beim Laden legen sich die Schichten von unten nach oben aufeinander, beim Scrollen gehen sie auseinander und
     bekommen Nummer, Titel und Hinweislinie. Ohne Bewegung (Systemeinstellung) und im Admin steht der Boden geöffnet. */
  var SCHNITT = { belag: .026, unterlagsboden: .09, bodenheizung: .05, daemmung: .066, rohdecke: .18 };
  function schichtenOf(h) {
    var s = h && h.effekt === 'schichten' && h.schichten;
    var L = s ? list(s.liste).filter(function (x) { return x && String(x.bild || '').trim(); }) : [];
    return L.length > 1 ? { s: s, liste: L.slice(0, 7) } : null;
  }
  function schichtArt(x) { var a = String(x.art || '').trim(); return SCHNITT[a] ? a : 'andere'; }
  /* Breite wie in initSchichten: Tablet (Stapel) bis 46vw, PC 22vw. Am Handy ist die Schicht 55vw breit, erscheint in der
     Perspektive aber kleiner (geschlossen etwa drei Viertel, offen fast ganz): 41vw. So nimmt ein Handy mit doppelter Dichte
     die 400er- und eines mit dreifacher Dichte die 600er-Fassung statt der 1000er (Runde 35, rund 500 KB weniger), offen
     noch mit 96 % der vollen Auflösung. Die Fassung in 400 px gibt es für die eigenen Flächen in assets/schichten.
     Gleiche Angaben im Preload in haustechnik.html. */
  var SCH_SIZES = '(max-width: 760px) 41vw, (max-width: 1099px) 46vw, 22vw';
  function schichtBild(src) {
    var m = /^(.+)-(600|1000)\.jpg$/.exec(src || ''), a = ' alt="" decoding="async" draggable="false"' + r33Prio(src);
    if (!m) return '<img src="' + esc(src) + '"' + a + '>';
    var b = esc(m[1]), klein = /^assets\/schichten\//.test(m[1]) ? b + '-400.jpg 400w, ' : '';
    return '<img src="' + b + '-1000.jpg" srcset="' + klein + b + '-600.jpg 600w, ' + b + '-1000.jpg 1000w" sizes="' + SCH_SIZES + '"' + a + '>';
  }
  /* Echte Schnittflächen (hero.schichten.echt): je Art die Fläche vorn und links, entzerrt aus einem gerechneten Bild
     (werkzeuge/schichten), Visualisierung auf Basis eigener Fotos. Feste Pfade, damit die Bauskripte sie finden.
     Dahinter die Fassung fürs Handy (400 px breit, WebP; Runde 35): Die Seiten erscheinen dort kaum 130 px lang. */
  var SCH_ECHT = {
    belag: ['assets/schichten/schnitt-belag-vorn.jpg', 'assets/schichten/schnitt-belag-links.jpg',
      'assets/schichten/schnitt-belag-vorn-400.webp', 'assets/schichten/schnitt-belag-links-400.webp'],
    unterlagsboden: ['assets/schichten/schnitt-unterlagsboden-vorn.jpg', 'assets/schichten/schnitt-unterlagsboden-links.jpg',
      'assets/schichten/schnitt-unterlagsboden-vorn-400.webp', 'assets/schichten/schnitt-unterlagsboden-links-400.webp'],
    bodenheizung: ['assets/schichten/schnitt-bodenheizung-vorn.jpg', 'assets/schichten/schnitt-bodenheizung-links.jpg',
      'assets/schichten/schnitt-bodenheizung-vorn-400.webp', 'assets/schichten/schnitt-bodenheizung-links-400.webp'],
    daemmung: ['assets/schichten/schnitt-daemmung-vorn.jpg', 'assets/schichten/schnitt-daemmung-links.jpg',
      'assets/schichten/schnitt-daemmung-vorn-400.webp', 'assets/schichten/schnitt-daemmung-links-400.webp'],
    rohdecke: ['assets/schichten/schnitt-rohdecke-vorn.jpg', 'assets/schichten/schnitt-rohdecke-links.jpg',
      'assets/schichten/schnitt-rohdecke-vorn-400.webp', 'assets/schichten/schnitt-rohdecke-links-400.webp']
  };
  var SCH_HANDY = '(max-width: 760px)';
  function schnittFlaeche(a, echt, vorn, inhalt) {
    var E = echt && SCH_ECHT[a], cls = 'sch__f ' + (vorn ? 'sch__vorn' : 'sch__links');
    if (E) return '<div class="' + cls + ' sch__s--echt" data-schnitt="' + E[vorn ? 0 : 1] + '" data-schnitt-klein="' + E[vorn ? 2 : 3] + '">' + inhalt + '</div>';
    return '<div class="' + cls + ' sch__s--' + a + '">' + inhalt + schnittRohre(a, vorn) + '</div>';
  }
  /* Rohre im Schnitt der Rohdecke (eingelegte Lüftungsrohre) */
  function schnittRohre(a, vorn) {
    if (a !== 'rohdecke') return '';
    return (vorn ? [21, 50, 79] : [31, 68]).map(function (x) { return '<b class="sch__rohr" style="left:' + x + '%"></b>'; }).join('');
  }
  /* Erstes Bild (hero.schichten.vorspann): eigenes Foto der Rohdecke, randlos über den ganzen ersten Bildschirm, Titel und
     Knöpfe auf einer weissen Fläche unten links. Beim Scrollen legt es sich als unterste Schicht in den Bodenaufbau
     (initSchichten). Grössen aus dem Dateinamen: PC <name>-600/-1000/-1600.jpg, Handy <name>-480/-720.jpg, daneben je
     AVIF (nicht in der Vorschau, DEMO zeigt JPEG). Andere Dateien (z.B. hochgeladen) stehen ohne srcset. Der Film
     (film, filmHandy) kommt wie beim Startfilm erst nach dem Laden (initStartfilm); solange er läuft, steht «hinweis»
     (leer: «Visualisierung») im Bild, sonst «Foto». */
  var VOR_PC = [600, 1000, 1600], VOR_HANDY = [480, 720], VOR_MQ = '(max-width: 760px)';
  function vorspannOf(S) { var v = S && S.s && S.s.vorspann; return v && String(v.bild || '').trim() ? v : null; }
  function vorSatz(src, breiten) {
    var m = /^(assets\/schichten\/.+)-(\d{3,4})\.jpg$/.exec(src || '');
    if (!m || breiten.indexOf(+m[2]) < 0) return null;
    var satz = function (e) { return breiten.map(function (b) { return m[1] + '-' + b + '.' + e + ' ' + b + 'w'; }).join(', '); };
    return { jpg: satz('jpg'), avif: satz('avif'), gross: m[1] + '-' + breiten[breiten.length - 1] + '.jpg' };
  }
  function vorspann(v) {
    var src = String(v.bild).trim(), hd = String(v.bildHandy || '').trim(), pc = vorSatz(src, VOR_PC), ha = hd ? vorSatz(hd, VOR_HANDY) : null, s = '';
    if (hd) {
      if (ha && !DEMO) s += '<source type="image/avif" media="' + VOR_MQ + '" srcset="' + esc(ha.avif) + '" sizes="100vw">';
      s += '<source media="' + VOR_MQ + '" srcset="' + esc(ha ? ha.jpg : hd) + '"' + (ha ? ' sizes="100vw"' : '') + '>';
    }
    if (pc && !DEMO) s += '<source type="image/avif" srcset="' + esc(pc.avif) + '" sizes="100vw">';
    var fq = String(v.film || '').trim(), fh = String(v.filmHandy || '').trim(), gross = pc ? pc.gross : src;
    var film = fq || fh ? ' data-film="' + esc(fq) + '"' + (fh ? ' data-film-handy="' + esc(fh) + '"' : '') + ' data-poster="' + esc(gross) + '"' +
      (hd ? ' data-poster-handy="' + esc(ha ? ha.gross : hd) + '"' : '') : '';
    return '<div class="sch__vor"><figure class="sch__vor-rahmen"' + film + '><picture>' + s +
      '<img src="' + esc(gross) + '"' + (pc ? ' srcset="' + esc(pc.jpg) + '" sizes="100vw"' : '') + ' alt="' + esc(v.alt || '') + '" fetchpriority="high" decoding="async" draggable="false">' +
      '</picture><span class="sch__vor-tag hero__start-hinweis" data-text-bild="Foto" data-text-film="' + esc(String(v.hinweis || '').trim() || 'Visualisierung') + '">Foto</span>' +
      '</figure></div>';
  }
  /* Kleiner Textlink unter den Knöpfen zum Heizungsersatz-Check (hero.checkLink, Runde 35), nur mit eingeschaltetem Check.
     Fehlt das Feld in älteren gespeicherten Inhalten, gilt der Text aus content.js. */
  function heroCheckLink(co, h) {
    var t = h.checkLink !== undefined ? h.checkLink : htStd('hero').checkLink;
    t = String(t || '').trim();
    var K = htOf(co, 'check'), ziel = '';
    if (t && K.aktiv) {
      if (aufStart(K)) ziel = '#heizungsersatz';
      else {   /* Runde 37: Check nur auf einer Unterseite (seiten[i].check) */
        var s = list(co.seiten).filter(function (x) { return x && x.check === true && seiteAn(x); })[0];
        if (s) ziel = seiteHref('haustechnik', s.slug) + '#heizungsersatz';
      }
    }
    return ziel ? '<p class="sch__check"><a class="arrow-link" href="' + esc(ziel) + '">' + esc(t) + icon('arrow') + '</a></p>' : '';
  }
  function heroSchichten(co) {
    var h = co.hero || {}, f = co.firma, S = schichtenOf(h), L = S.liste, V = vorspannOf(S), echt = S.s.echt === true;
    var pts = V ? [] : lines(h.punkte), hw = String(S.s.hinweis || '').trim();
    /* Ecken der Oberfläche der untersten Schicht: dorthin legt sich das erste Bild */
    var ecken = '<i class="sch__ecke sch__ecke--1"></i><i class="sch__ecke sch__ecke--2"></i><i class="sch__ecke sch__ecke--3"></i><i class="sch__ecke sch__ecke--4"></i>';
    var lagen = L.map(function (x, i) {
      var a = schichtArt(x);
      return '<div class="sch__lage" data-art="' + a + '">' +
        '<div class="sch__f sch__oben">' + schichtBild(String(x.bild).trim()) + (V && i === L.length - 1 ? ecken : '') + '</div>' +
        schnittFlaeche(a, echt, true, '<i class="sch__anker"></i>') + schnittFlaeche(a, echt, false, '') + '</div>';
    }).join('');
    var leg = L.map(function (x, i) {
      return '<li class="sch__marke"><b>' + pad(i + 1) + '</b><span><strong>' + esc(x.titel || '') + '</strong>' +
        (String(x.text || '').trim() ? '<em>' + esc(x.text) + '</em>' : '') + '</span></li>';
    }).join('');
    var zonen = function (z) { return z.split('').map(function (c) { return '<span>' + c + '</span>'; }).join(''); };
    /* Zweite Zeile nicht doppelt: Ein vor Runde 36 gespeicherter Titel endet schon auf den Ort («… aus Spreitenbach.»),
       und auf dem Server legt api/inhalte.php titelZusatz aus standard.js dazu (upgrade() greift dort nicht). */
    var ohneZeichen = function (t) { return String(t || '').toLowerCase().replace(/\s+/g, ' ').replace(/[\s.,;:!?–-]+$/, '').trim(); };
    var zusatz = String(h.titelZusatz || '').trim(), zk = ohneZeichen(zusatz), tk = ohneZeichen(h.titel);
    if (zk && tk.length > zk.length && tk.slice(-zk.length) === zk) zusatz = '';
    return '<section class="hero sch' + (V ? ' sch--vor' : '') + (echt ? ' sch--echt' : '') + '" id="start" aria-labelledby="sch-titel" data-sch>' +
      '<div class="sch__buehne">' +
        '<div class="sch__raster" aria-hidden="true"><div class="sch__zonen sch__zonen--o">' + zonen('ABCDEFGH') + '</div>' +
          '<div class="sch__zonen sch__zonen--l">' + zonen('1234') + '</div></div>' +
        '<svg class="sch__quelle" aria-hidden="true" focusable="false"></svg>' +
        '<div class="sch__text">' + (hw ? '<p class="sch__hinweis">' + esc(hw) + '</p>' : '') + '<div class="sch__box">' + (V ? '' : kicker(h.kicker)) +
          /* Runde 36: Titel gross und breit wie eine Planbeschriftung, darunter kleiner der Ort (hero.titelZusatz, gehört zum h1) */
          '<h1 id="sch-titel"><span class="sch__h1">' + esc(h.titel) + '</span>' + (zusatz ? ' <span class="sch__zusatz">' + esc(zusatz) + '</span>' : '') + '</h1>' +
          (h.text ? '<p class="lead">' + esc(h.text) + '</p>' : '') + heroBtns(h, f) + heroCheckLink(co, h) +
          (pts.length ? '<ul class="sch__punkte">' + pts.map(function (p) { return '<li>' + esc(p) + '</li>'; }).join('') + '</ul>' : '') +
        '</div></div>' +
        '<div class="sch__szene" aria-hidden="true"><div class="sch__kamera"><div class="sch__schatten"></div>' + lagen + '</div></div>' +
        '<svg class="sch__linien" aria-hidden="true"></svg>' +
        '<ol class="sch__legende" aria-label="' + esc(S.s.planname || 'Bodenaufbau') + ', von oben nach unten"' + (hw ? ' data-hinweis="' + esc(hw) + '"' : '') + '>' + leg + '</ol>' +
        '<div class="sch__nummern" aria-hidden="true">' + L.map(function (x, i) { return '<span>' + pad(i + 1) + '</span>'; }).join('') + '</div>' +
        '<div class="sch__kopf" aria-hidden="true"><b>' + esc(f.name) + '</b><span>' + esc(S.s.planname || 'Bodenaufbau') + '</span>' +
          '<span>Axonometrie</span>' + (hw ? '<span class="sch__kopf-hw">' + esc(hw) + '</span>' : '') + '</div>' +
        '<span class="sch__scroll" aria-hidden="true"><i></i>Scrollen</span>' + (V ? vorspann(V) : '') +
      '</div></section>';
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
  function phasen(co, s, story, nav, auftakt, seite, startbild, einblick) {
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
    /* Ganze Seite: Fenster nur vor diesen Abschnitten (kapitel.fenster, IDs wie «bauablauf»), ohne Feld verteilt.
       Runde 35: eine leere Liste heisst keine Fenster (data-fenster=""): Die Bühne bleibt zu und lädt nichts. */
    var mitFenster = seite && Array.isArray(s.fenster);
    var vor = mitFenster ? s.fenster.map(function (x) { return String(x || '').trim(); }).filter(function (x) { return /^[a-z][\w-]*$/i.test(x); }) : [];
    return '<div class="bau' + (auftakt ? ' bau--auftakt' : '') + (seite ? ' bau--seite' : '') + '" data-adera-bauablauf role="group" aria-label="' + esc((name ? 'Ablauf ' + name : String(s.name || '').trim() || 'Bauablauf') + ' in ' + n + ' Bildern') + '" style="--n:' + n + '"' +
      (film ? ' data-film="' + esc(film) + '"' : '') + (vor.length ? ' data-fenster="' + esc(vor.join(' ')) + '"' : mitFenster && !list(s.fenster).length ? ' data-fenster=""' : '') + '>' +
      '<div class="bau__buehne">' + wahl + '<div class="bau__kamera">' +
      items.map(function (p, i) {
        /* Im Startbereich nur das erste Bild sofort (mit eigenem Startbild hat dieses den Vorrang), ohne Startbild die
           ersten zwei. Alle anderen lädt initPhasen erst nach der Seite und wenn der Ablauf in die Nähe kommt (data-src):
           in der festen Bühne gelten sonst alle Bilder als sichtbar und laden sofort mit. */
        var spaeter = !((auftakt || seite) && (startbild ? i === 0 && !einblick : i < 2));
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
    /* Haustechnik (Runde 34): kein Bauablauf mehr, die Seite zeigt eigene Fotos (Rohbau, Projekte) */
    if (!s.aktiv || key === 'haustechnik') return '';
    var intro = '<div class="wrap story__intro">' + kicker(s.kicker) + '<h2>' + esc(s.titel) + '</h2>' + (s.text ? '<p class="lead">' + esc(s.text) + '</p>' : '') + '</div>';
    /* Immobilien: zuerst das Ergebnis (titelbild, Standbild 4:3 neben dem Titel), dann der Zeitraffer. titelzeile darunter,
       Teile mit Komma statt Mittelpunkt (Runde 34). */
    var tb = String(s.titelbild || '').trim();
    if (tb) intro = '<div class="wrap story__intro story__intro--bild"><div>' + kicker(s.kicker) + '<h2>' + esc(s.titel) + '</h2>' + (s.text ? '<p class="lead">' + esc(s.text) + '</p>' : '') +
      (s.titelzeile ? '<p class="story__zeile">' + komma(s.titelzeile) + '</p>' : '') + '</div>' +
      '<figure class="story__titelbild"><img src="' + esc(tb) + '" alt="' + esc(s.titelbildAlt || '') + '" width="1600" height="1200" loading="lazy" decoding="async"></figure></div>';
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

  /* ---------- Rundgang (Runde 35): Kameraflug, gesteuert durch das Scrollen ----------
     Ein Film (MP4, kurze GOP, ohne B-Frames) läuft beim Scrollen vor und zurück (initRundgang). format «quer»: Bühne über den
     ganzen Bildschirm, die Schritte unten im Bild. «hoch» (Film 9:16): am PC ein hoher Rahmen, die Schritte daneben; am Handy
     über den ganzen Bildschirm. Ohne filmHandy zeigt das Handy den Film für den Computer in einem Rahmen 4:5 (fokusHandy).
     handyRahmen: true lässt den Rahmen 4:5 auch mit filmHandy; filmHandy ist dann ein Ausschnitt 4:5 (kleinere Datei).
     Ohne Bewegung (Systemeinstellung), bei Datensparen und im Admin steht das Schlussbild mit allen Schritten.
     Felder: aktiv, kicker, titel, text, alt, hinweis, format, film, filmHandy, handyRahmen, bild, bildHandy, bildEnde, bildEndeHandy,
     laenge (Bildschirme), fokusHandy, schritte[] (titel, text, bei in Prozent). Filme rechnet werkzeuge/rundgang/filme.py. */
  var RG_HANDY = '(max-width: 760px) and (orientation: portrait)';
  /* Runde 36: o.unterseite (Flug auf einer Unterseite, seiten[i].flug) zeigt den Flug auch mit «aufStart: false».
     Ohne «aufStart» (alte Inhalte) steht der Flug auf der Firmenseite wie bisher. Ton (data-ton): R.ton, sonst o.ton,
     bei Haustechnik «blaupause» (dunkles Planblau, Kino). Haustechnik (rg--plan): Planrahmen mit Zonen, am PC beim
     Hochformat ein Schein aus dem laufenden Bild hinter dem Rahmen (rg__schein, initRundgang). Auf der Linie stehen bei
     beiden Firmen Marken für die Schritte (rg__marke, aus «bei»). */
  function rundgang(co, R, id, o) {
    o = o || {};
    if (!R || !R.aktiv || !(R.film || R.filmHandy)) return '';
    if (!o.unterseite && !aufStart(R)) return '';
    var S = list(R.schritte).filter(function (s) { return s && (String(s.titel || '').trim() || String(s.text || '').trim()); });
    var hoch = R.format === 'hoch', n = S.length, ht = keyVon(co) === 'haustechnik';
    var bild = String(R.bild || '').trim(), bildHandy = String(R.bildHandy || '').trim();
    var ende = String(R.bildEnde || '').trim(), endeHandy = String(R.bildEndeHandy || '').trim();
    var hin = String(R.hinweis || '').trim() || 'Visualisierung auf Basis eigener Fotos';
    var fokus = String(R.fokusHandy || '').trim().replace(/[^0-9.% a-z]/gi, '');
    var ton = String(R.ton || o.ton || (ht ? 'blaupause' : '')).trim().replace(/[^a-z]/g, '');
    function bildTag(src, srcHandy, cls) {
      if (!src && !srcHandy) return '';
      return '<picture class="' + cls + '">' + (srcHandy ? '<source media="' + RG_HANDY + '" data-srcset="' + esc(srcHandy) + '">' : '') +
        '<img data-src="' + esc(src || srcHandy) + '"' + (src && standSet(src) ? ' data-srcset="' + standSet(src) + '" sizes="100vw"' : '') +
        ' alt="" width="' + (hoch ? 1080 : 1920) + '" height="' + (hoch ? 1920 : 1080) + '" decoding="async"></picture>';
    }
    var vonListe = S.map(function (s, i) {
      var b = parseFloat(String(s.bei == null ? '' : s.bei).replace(',', '.'));
      return isFinite(b) ? clamp(b / 100, 0, 1) : i / n;
    });
    var stufen = S.map(function (s, i) {
      return '<li class="rg__schritt' + (i ? '' : ' is-an') + '" data-rg-von="' + vonListe[i].toFixed(3) + '"><span class="rg__nr" aria-hidden="true">' + pad(i + 1) + '</span>' +
        '<div class="rg__text"><h3>' + esc(s.titel || '') + '</h3>' + (s.text ? '<p>' + esc(s.text) + '</p>' : '') + '</div></li>';
    }).join('');
    /* Marken auf der Linie (ein Punkt pro Schritt) nur bei Haustechnik, die Flüge von Immobilien bleiben, wie sie sind */
    var marken = ht ? vonListe.map(function (v) { return '<b class="rg__marke" style="--rg-m:' + v.toFixed(3) + '"></b>'; }).join('') : '';
    var zonen = function (z) { return z.split('').map(function (c) { return '<span>' + c + '</span>'; }).join(''); };
    var laenge = clamp(zahl(R.laenge) || 4, 2, 12);
    return '<section class="sec rg rg--' + (hoch ? 'hoch' : 'quer') + (R.filmHandy && !(R.handyRahmen && !hoch) ? '' : ' rg--ohne-handy') + (ht ? ' rg--plan' : '') + '" id="' + esc(id) + '" data-rundgang' +
      (ton ? ' data-ton="' + ton + '"' : '') +
      ' data-film="' + esc(R.film || '') + '" data-film-handy="' + esc(R.filmHandy || '') + '"' +
      ' style="--rg-l:' + laenge + (fokus ? ';--rg-fokus:' + fokus : '') + '">' +
      '<div class="wrap rg__kopf">' + head(R) + '</div>' +
      '<div class="rg__bahn"><div class="rg__buehne">' +
      (ht ? '<div class="rg__raster" aria-hidden="true"><div class="rg__zonen rg__zonen--o">' + zonen('ABCDEFGH') + '</div><div class="rg__zonen rg__zonen--l">' + zonen('1234') + '</div></div>' : '') +
      (ht && hoch ? '<canvas class="rg__schein" width="27" height="48" aria-hidden="true"></canvas>' : '') +
      '<figure class="rg__rahmen" role="img" aria-label="' + esc(R.alt || R.titel || '') + '">' +
      bildTag(bild, bildHandy, 'rg__bild rg__bild--start') + bildTag(ende, endeHandy, 'rg__bild rg__bild--ende') +
      '<span class="rg__hinweis">' + esc(hin) + '</span></figure>' +
      '<div class="rg__spalte">' + (n ? '<ol class="rg__schritte">' + stufen + '</ol>' : '') +
      '<div class="rg__linie" aria-hidden="true"><i></i>' + marken + '</div></div>' +
      '</div></div></section>';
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

  /* ---------- Rohbau (haustechnik.rohbau) ----------
     Eigene Fotos von der Baustelle, quer nebeneinander. Am PC klebt der Abschnitt und die Fotos fahren beim Scrollen
     seitwärts (initRohbau), am Handy wischt man. Pro Foto: Bild, Titel, kurzer Text, Hinweis (z.B. «Eigenes Foto»). */
  function rohbauListe(co) { var R = co.rohbau || {}; return R.aktiv ? list(R.liste).filter(function (x) { return String(x.bild || '').trim(); }) : []; }
  /* Rohbau (Runde 34): eigene Fotos ohne Rahmen. Am PC klebt der Abschnitt, die Fotos stehen auf etwa 70 % der
     Fensterhöhe und laufen beim Scrollen seitwärts, der Kopf läuft als erstes Feld mit (initRohbau verschiebt ihn in die
     Bahn). Am Handy: Kopf oben, darunter randlos 4:5 zum Wischen. Unter jedem Foto, was zu sehen ist, und «Foto» (oder
     der Hinweis, z.B. «Visualisierung»). Zähler und Linie unten zeigen, wo man ist. */
  function rohbau(co) {
    var R = co.rohbau || {}, L = rohbauListe(co);
    if (!L.length) return '';
    var n = L.length;
    return '<section class="sec rb" id="rohbau" aria-labelledby="rohbau-titel"><div class="rb__pin">' +
      '<div class="wrap rb__kopf"><div class="rb__titel">' + kicker(R.kicker) + '<h2 id="rohbau-titel">' + esc(R.titel) + '</h2></div>' +
      '<div class="rb__seite">' + (R.text ? '<p class="lead">' + esc(R.text) + '</p>' : '') + '</div></div>' +
      '<div class="rb__bahn" tabindex="0" role="region" aria-label="' + esc(R.titel ? 'Fotos: ' + R.titel : 'Fotos') + '">' + L.map(function (x, i) {
        var quer = x.format === 'quer', hw = String(x.hinweis || '').trim() || 'Foto';
        return '<figure class="rb__bild' + (quer ? ' rb__bild--quer' : '') + '"><div class="rb__rahmen">' +
          spaet(pic(x.bild, x.alt || x.titel || '', quer ? '(max-width: 760px) 92vw, (max-width: 959px) 80vw, 66vw' : '(max-width: 760px) 84vw, (max-width: 959px) 60vw, 36vw', false, true)) + '</div>' +
          '<figcaption><span class="rb__nr">' + pad(i + 1) + '</span><b>' + esc(x.titel) + '</b><small class="rb__hinweis">' + esc(hw) + '</small>' +
            (x.text ? '<span class="rb__text">' + esc(x.text) + '</span>' : '') + '</figcaption></figure>';
      }).join('') + '</div>' +
      '<div class="wrap rb__leitung" aria-hidden="true"><p class="rb__zaehler"><b data-rb-nr>01</b><span>/ ' + pad(n) + '</span></p>' +
        '<div class="rb__linie"><i></i>' + L.map(function (x, i) { return '<b style="left:' + (n > 1 ? (i / (n - 1) * 100).toFixed(2) : 0) + '%"></b>'; }).join('') + '</div></div>' +
      '</div></section>';
  }

  /* ---------- Hinter der Wand (haustechnik.wand) ----------
     Eigenes Foto eines fertigen Bads. Unter der Lupe sieht man, was hinter den Platten steckt, gezeichnet wie auf den eigenen
     Plänen (Farben und Kürzel wie im Sanitärschema S-01 und im Lüftungsschema L-01). Die Zeichnung gehört fest zu diesem Foto:
     Die Rückwand ist schräg aufgenommen, die Waagrechten laufen zum Fluchtpunkt (1970 | 874), Augenhöhe 1538 mm.
     u = mm entlang der Wand ab dem linken Bildrand, h = mm über Fertigboden. Beispiel, Leitungsführung vereinfacht. */
  var WAND_BILD = 'assets/img/bad-rundspiegel-dusche-v3';
  /* Dasselbe Bad im Rohbau (Visualisierung auf Basis des Fotos, liegt genau darüber). Mit wand.rohbau zeigt es die Lupe statt der Zeichnung. */
  var WAND_ROHBAU = 'assets/img/wand-rohbau';
  /* Stellen im Rohbau (Koordinaten des Fotos, 1200 × 2134) und ihre Namen. Die Namen sind im Admin änderbar
     (wand.rohbauTeile, eine Zeile pro Stelle, gleiche Reihenfolge), die Stellen gehören fest zum Bild. */
  var WAND_PUNKTE = [[600, 1170], [230, 1160], [420, 1460], [795, 1015], [860, 1400]];
  var WAND_TEILE = ['WC-Element mit Spülkasten', 'Anschlüsse für den Waschtisch', 'Kalt- und Warmwasser, Abwasser',
    'Unterputz-Armatur der Dusche', 'Duschrinne und Abdichtung'];
  function wandTeile(Wd) {
    var t = String(Wd.rohbauTeile || '').split('\n').map(function (z) { return z.trim(); });
    return WAND_PUNKTE.map(function (p, i) { return t[i] || WAND_TEILE[i] || ''; });
  }
  function wandZeichnung() {
    var r1 = function (v) { return Math.round(v * 10) / 10; };
    var X = function (u) { return 1970 - 5.93e6 / (u + 3010); };
    var Y = function (x, h) { return 874 + 0.0002879 * (1970 - x) * (1538 - h); };
    var xy = function (u, h) { var x = X(u); return [r1(x), r1(Y(x, h))]; };
    var weg = function (pts, zu) { return 'M' + pts.map(function (p) { return xy(p[0], p[1]).join(' '); }).join('L') + (zu ? 'Z' : ''); };
    var L = function (c, pts, zu) { return '<path class="' + c + '" d="' + weg(pts, zu) + '"/>'; };
    var F = function (c, u0, u1, h0, h1) { return L(c, [[u0, h0], [u1, h0], [u1, h1], [u0, h1]], true); };
    var K = function (c, u, h, r) { var p = xy(u, h); return '<circle class="' + c + '" cx="' + p[0] + '" cy="' + p[1] + '" r="' + r + '"/>'; };
    /* Text an (u, h); a = start, middle oder end; mit = [u2, h2] dreht ihn in die Richtung der Wand */
    var T = function (t, u, h, a, c, mit) {
      var p = xy(u, h), w = 0;
      if (mit) { var q = xy(mit[0], mit[1]); w = r1(Math.atan2(q[1] - p[1], q[0] - p[0]) * 180 / Math.PI); }
      return '<text class="hw-t' + (c ? ' ' + c : '') + '" x="' + p[0] + '" y="' + p[1] + '" text-anchor="' + (a || 'start') + '"' +
        (w ? ' transform="rotate(' + w + ' ' + p[0] + ' ' + p[1] + ')"' : '') + '>' + esc(t) + '</text>';
    };
    var s = '';
    /* Bau: Decke, Fertigboden, Rohdecke */
    s += L('hw-bau', [[0, 2550], [2700, 2550]]) + L('hw-bau hw-bau--fein', [[0, 0], [2700, 0]]) + L('hw-bau', [[0, -120], [2700, -120]]) + L('hw-bau', [[0, -340], [2700, -340]]);
    /* Vorwand bis Oberkante Platten, Montageelemente Lavabo und WC, Spülkasten */
    s += F('hw-vw', 0, 1590, -120, 1160);
    s += F('hw-el', 190, 680, -120, 1120) + L('hw-el-l', [[190, 860], [680, 860]]) + L('hw-el-l', [[190, 420], [680, 420]]);
    s += F('hw-el', 1078, 1578, -120, 1120) + L('hw-el-l', [[1078, 420], [1578, 420]]) + L('hw-el-l', [[1078, 620], [1578, 620]]);
    s += F('hw-bt', 1148, 1508, 640, 1110);
    /* Steigzone */
    s += F('hw-sz', 1590, 1910, -400, 2700);
    /* Lüftung: Einzelraumlüfter, Abluft zur Steigleitung (Kanal doppelt, Mittellinie strichpunktiert) */
    s += F('hw-bt', 1215, 1460, 1980, 2300);
    s += L('hw-abl', [[1290, 2300], [1290, 2470], [1805, 2470]]) + L('hw-abl', [[1390, 2300], [1390, 2370], [1805, 2370]]) +
      L('hw-abl', [[1805, -400], [1805, 2370]]) + L('hw-abl', [[1805, 2470], [1805, 2700]]) + L('hw-abl', [[1895, -400], [1895, 2700]]) +
      L('hw-abl-m', [[1340, 2300], [1340, 2420], [1850, 2420]]) + L('hw-abl-m', [[1850, -400], [1850, 2700]]);
    /* Abwasser: Fallleitung Ø110, Lavabo Ø56 als Sammelleitung zum WC-Anschluss Ø90, Duschrinne */
    s += L('hw-was hw-was--gross', [[1635, -400], [1635, 2700]]);
    s += L('hw-was', [[435, 560], [435, 262], [1300, 236]]) + L('hw-was hw-was--gross', [[1300, 236], [1635, 222]]);
    s += F('hw-bt', 2058, 2584, -60, 0) + L('hw-was', [[2120, -60], [2120, -88], [1635, -102]]);
    s += K('hw-anschl', 435, 560, 11) + K('hw-anschl hw-anschl--gross', 1328, 230, 17);
    /* Trinkwasser: Steigleitungen kalt, warm, Zirkulation */
    s += L('hw-pwc', [[1700, -400], [1700, 2700]]) + L('hw-pwh', [[1730, -400], [1730, 2700]]) + L('hw-pwhc', [[1760, -400], [1760, 2700]]);
    /* Lavabo: warm links, kalt rechts in die UP-Armatur */
    s += F('hw-bt', 330, 540, 900, 1040);
    s += L('hw-pwh', [[1730, 820], [370, 820], [370, 900]]) + L('hw-pwc', [[1700, 860], [500, 860], [500, 900]]);
    /* WC: kalt zum Spülkasten, Eckventil */
    s += L('hw-pwc', [[1700, 1080], [1508, 1080]]) + K('hw-ventil', 1508, 1080, 6);
    /* Dusche: UP-Armatur, Mischwasser zur Kopfbrause und zum Handbrause-Anschluss */
    s += F('hw-bt', 1890, 2100, 1040, 1180);
    s += L('hw-pwh', [[1730, 1000], [1930, 1000], [1930, 1040]]) + L('hw-pwc', [[1700, 960], [2060, 960], [2060, 1040]]);
    s += L('hw-mw', [[1995, 1180], [1995, 2210], [2155, 2210]]) + L('hw-mw', [[2100, 1110], [2275, 1102]]);
    s += K('hw-anschl hw-anschl--mw', 2155, 2210, 8) + K('hw-anschl hw-anschl--mw', 2275, 1102, 8);
    /* Abzweige */
    [[1730, 820, 'hw-pkt--r'], [1700, 860, ''], [1700, 1080, ''], [1730, 1000, 'hw-pkt--r'], [1700, 960, '']].forEach(function (p) { s += K('hw-pkt ' + p[2], p[0], p[1], 5); });
    s += K('hw-pkt hw-pkt--b', 1635, 222, 7) + K('hw-pkt hw-pkt--b', 1635, -102, 6);
    /* Beschriftung */
    s += T('Steigzone', 1935, 2450, 'start', 'hw-t--f');
    s += T('Einzelraumlüfter', 1190, 2120, 'end') + T('Abluft', 1265, 2385, 'end', 'hw-t--y');
    s += T('Spülkasten', 1328, 720, 'middle') + T('WC-Element', 1328, 500, 'middle');
    s += T('UP-Armatur', 435, 1080, 'middle') + T('UP-Armatur', 2015, 1265, 'start') + T('zur Kopfbrause', 2180, 2232, 'start');
    s += T('Duschrinne', 2630, -30, 'start') + T('Rohdecke', 2650, -240, 'start', 'hw-t--k');
    s += T('Fallleitung Ø110', 1612, 1690, 'end', 'hw-t--b');
    s += T('Sammelleitung', 820, 290, 'middle', 'hw-t--b', [1100, 272]);
    s += T('PWC', 1000, 885, 'middle', 'hw-t--g', [1300, 885]) + T('PWH', 1000, 745, 'middle', 'hw-t--r', [1300, 745]);
    return '<svg class="hw__plan" viewBox="0 0 1200 2134" preserveAspectRatio="none" aria-hidden="true">' + s + '</svg>';
  }
  function wand(co) {
    var Wd = co.wand;
    if (!Wd || Wd.aktiv === false) return '';
    var roh = Wd.rohbau === true;
    var leg = [['g', 'PWC', 'Trinkwasser kalt'], ['r', 'PWH', 'Trinkwasser warm'], ['o', 'PWH-C', 'Zirkulation'], ['v', 'MW', 'Mischwasser'],
      ['b', 'WAS', 'Schmutzabwasser'], ['y', 'ABL', 'Abluft']];
    var hinweis = roh ? (Wd.rohbauHinweis || 'In der Lupe: Visualisierung auf Basis eigener Fotos.') : Wd.hinweis;
    /* im Rohbau statt der Farblegende die Teile in der Wand: ein Klick führt die Lupe hin */
    var teile = roh ? '<ul class="hw__teile" aria-label="' + esc(Wd.teileTitel || 'Was in der Wand steckt') + '">' +
      wandTeile(Wd).map(function (t, i) {
        return t ? '<li><button type="button" class="hw__teil" data-i="' + i + '" aria-pressed="false">' + esc(t) + '</button></li>' : '';
      }).join('') + '</ul>' : '';
    return '<section class="sec hw' + (roh ? ' hw--rohbau' : '') + '" id="wand" aria-labelledby="wand-titel"><div class="wrap hw__grid">' +
      '<div class="hw__text">' + kicker(Wd.kicker) + '<h2 id="wand-titel">' + esc(Wd.titel) + '</h2>' +
        (Wd.text ? '<p class="lead">' + esc(Wd.text) + '</p>' : '') +
        (roh ? teile : '<ul class="hw__legende" aria-label="Legende">' + leg.map(function (l) { return '<li><i class="hw-l hw-l--' + l[0] + '"></i><b>' + l[1] + '</b><span>' + l[2] + '</span></li>'; }).join('') + '</ul>') +
        '<button type="button" class="btn btn--ghost hw__knopf" aria-pressed="false" data-zu="' + esc(Wd.knopfZu || 'Wand schliessen') + '" data-auf="' + esc(Wd.knopf || 'Wand öffnen') + '">' + esc(Wd.knopf || 'Wand öffnen') + '</button>' +
      '</div>' +
      '<figure class="hw__bild"><div class="hw__rahmen" data-hw="' + (roh ? 'rohbau' : 'zeichnung') + '">' +
        '<div class="hw__innen">' + pic(WAND_BILD + '-900.jpg', Wd.alt || '', '(max-width: 900px) 92vw, 52vw', false, true) +
          '<div class="hw__linse" aria-hidden="true"><div class="hw__roentgen">' +
            (roh ? pic(WAND_ROHBAU + '-900.jpg', '', '(max-width: 900px) 150vw, 78vw', false, true)
              : '<img src="' + WAND_BILD + '-1200.jpg" alt="" loading="lazy" decoding="async">' + wandZeichnung()) + '</div></div>' +
        '</div>' +
        '<div class="hw__ring" aria-hidden="true"><span>' + esc(Wd.lupe || 'Hinter der Wand') + '</span></div>' +
        (roh ? '<span class="hero__tag hw__tag">' + esc(Wd.rohbauTag || 'In der Lupe: Visualisierung') + '</span>' : '') +
      '</div>' +
      '<figcaption><span class="hw__tipp" data-maus="' + esc(Wd.tippMaus || 'Maus über das Bad bewegen.') + '" data-finger="' + esc(Wd.tippFinger || 'Lupe mit dem Finger verschieben.') + '"></span>' +
        (hinweis ? '<span class="hw__hinweis">' + esc(hinweis) + '</span>' : '') + '</figcaption></figure>' +
    '</div></section>';
  }

  /* ---------- Haus in 3D (haustechnik.durchblick) ----------
     Ein Mehrfamilienhaus als Modell, gerechnet mit WebGL (assets/js/durchblick3d.js, Quelle werkzeuge/haus3d/durchblick.js).
     Die Bühne bleibt beim Scrollen stehen: das Haus wird von oben nach unten durchleuchtet, die Geschosse gehen auseinander,
     dann kommen Heizung, Lüftung und Sanitär in den Farben der Pläne. Ohne Bewegung: Stufen als Knöpfe, ohne Kamerafahrt.
     Ohne WebGL und in der Vorschau: ein Bild des Modells (gerechnet, kein Foto) und alle Stufen als Liste. Texte im Admin,
     das Modell nicht. */
  var DB_BILD = ['assets/durchblick/haus-900.webp', 'assets/durchblick/haus-1600.webp'];
  /* Legende je Stufe: Art, Kürzel, Name, kurzer Name fürs Handy */
  var DB_LEG = [null, null,
    [['hvl', 'HVL', 'Vorlauf'], ['hrl', 'HRL', 'Rücklauf'], ['fbh', 'FBH', 'Bodenheizung']],
    [['aul', 'AUL', 'Aussenluft'], ['zul', 'ZUL', 'Zuluft'], ['abl', 'ABL', 'Abluft'], ['fol', 'FOL', 'Fortluft']],
    [['pwc', 'PWC', 'Trinkwasser kalt', 'Kaltwasser'], ['pwh', 'PWH', 'Trinkwasser warm', 'Warmwasser'], ['pwhc', 'PWH-C', 'Zirkulation'],
      ['was', 'WAS', 'Schmutzabwasser', 'Abwasser']],
    null];
  /* Beschriftungen im Modell. st: Stufe (0 bis 5), a: Punkt im Modell (ANKER in durchblick.js), t: Titel, e: Zusatz,
     k: Höhenkote (nur am PC), h: auch am Handy, von/bis: sichtbar im Ablauf (s von 0 bis 6), sonst rund um die eigene Stufe */
  var DB_MARKEN = [
    { st: 0, a: 'k9', k: '+9.00', t: 'Dach', von: 0.55, bis: 1.4 }, { st: 0, a: 'k6', k: '+6.00', t: '2. OG', von: 0.55, bis: 2.4 },
    { st: 0, a: 'k3', k: '+3.00', t: '1. OG', von: 0.55, bis: 2.4 }, { st: 0, a: 'k0', k: '±0.00', t: 'EG', von: 0.55, bis: 2.4 },
    { st: 1, a: 'km3', k: '−3.00', t: 'UG', von: 1.6, bis: 2.4 },
    { st: 1, a: 'steig', t: 'Steigzone', e: 'durch alle Geschosse', h: 1 }, { st: 1, a: 'technik', t: 'Technikraum', e: 'im Untergeschoss', h: 1 },
    { st: 2, a: 'wp', t: 'Wärmepumpe', e: 'Luft/Wasser, aussen', h: 1 }, { st: 2, a: 'speicher', t: 'Speicher', e: 'Heizwasser' },
    { st: 2, a: 'verteiler', t: 'Heizgruppen', e: 'Vorlauf und Rücklauf', h: 1 }, { st: 2, a: 'fbh', t: 'Bodenheizung', e: 'ein Heizkreis je Raum', h: 1 },
    { st: 3, a: 'aul', t: 'Aussenluft', e: 'Ansaugung im Garten' }, { st: 3, a: 'klg', t: 'Lüftungsgerät', e: 'mit Wärmerückgewinnung', h: 1 },
    { st: 3, a: 'zul', t: 'Zuluft', e: 'Wohn- und Schlafzimmer', h: 1 }, { st: 3, a: 'abl', t: 'Abluft', e: 'Bad und Küche' },
    { st: 3, a: 'fol', t: 'Fortluft', e: 'über Dach', h: 1 },
    { st: 4, a: 'wz', t: 'Wasserzähler', e: 'Hausanschluss', h: 1 }, { st: 4, a: 'ww', t: 'Warmwasser', e: 'Speicher, Zirkulation' },
    { st: 4, a: 'was', t: 'Fallleitung', e: 'Schmutzabwasser', h: 1 }, { st: 4, a: 'ks', t: 'Kontrollschacht', h: 1 },
    { st: 4, a: 'kanal', t: 'Kanalisation', e: 'öffentlich' }
  ];
  function dbStufen(Db) {
    var st = list(Db && Db.stufen).slice(0, 6);
    while (st.length < 6) st.push({});
    return st;
  }
  function durchblick(co) {
    var Db = co.durchblick;
    if (!Db || Db.aktiv === false) return '';
    var st = dbStufen(Db), n = st.length, hw = String(Db.hinweis || '').trim();
    var zonen = function (z) { return z.split('').map(function (c) { return '<span>' + c + '</span>'; }).join(''); };
    var karten = st.map(function (s, i) {
      var leg = DB_LEG[i];
      return '<li class="db__karte" data-i="' + i + '">' +
        '<p class="db__nr"><b>' + pad(i + 1) + '</b><span> / ' + pad(n) + '</span></p>' +
        '<h3><span>' + esc(s.titel || '') + '</span></h3>' + (String(s.text || '').trim() ? '<p class="db__satz">' + esc(s.text) + '</p>' : '') +
        (leg ? '<ul class="db__legende" aria-label="Legende">' + leg.map(function (l) {
          return '<li><i class="db-l db-l--' + l[0] + '"></i><b>' + l[1] + '</b>' + (l[3] ? '<span class="db__lang">' + l[2] + '</span><span class="db__kurz">' + l[3] + '</span>' : '<span>' + l[2] + '</span>') + '</li>';
        }).join('') + '</ul>' : '') +
        (i === n - 1 && String(Db.knopf || '').trim() ? '<a class="btn db__knopf" href="#kontakt">' + esc(Db.knopf) + icon('arrow') + '</a>' : '') +
      '</li>';
    }).join('');
    var schritte = st.map(function (s, i) {
      return '<button type="button" class="db__schritt" data-i="' + i + '" aria-label="' + esc('Stufe ' + (i + 1) + ': ' + (s.titel || '')) + '"><b>' + pad(i + 1) + '</b></button>';
    }).join('');
    return '<section class="db" id="haus3d" aria-labelledby="db-titel" data-db data-eigene-bewegung>' +
      '<div class="db__buehne">' +
        '<div class="db__raster" aria-hidden="true"><div class="db__zonen db__zonen--o">' + zonen('ABCDEFGH') + '</div>' +
          '<div class="db__zonen db__zonen--l">' + zonen('1234') + '</div></div>' +
        '<div class="db__szene" aria-hidden="true"></div>' +
        '<svg class="db__linien" aria-hidden="true" focusable="false"></svg><div class="db__marken" aria-hidden="true"></div>' +
        '<div class="db__text">' +
          (hw ? '<p class="db__hinweis">' + esc(hw) + '</p>' : '') +
          '<div class="db__kopfzeile">' + kicker(Db.kicker) + '<h2 id="db-titel">' + esc(Db.titel || '') + '</h2>' +
            (String(Db.text || '').trim() ? '<p class="lead">' + esc(Db.text) + '</p>' : '') + '</div>' +
          '<ol class="db__karten">' + karten + '</ol>' +
          '<div class="db__fuss"><div class="db__mass" role="group" aria-label="Stufen"><span class="db__lauf" aria-hidden="true"><i></i></span>' + schritte + '</div>' +
            '<button type="button" class="db__weiter" hidden>' + icon('arrow') + '<span>Weiter</span></button></div>' +
        '</div>' +
        '<div class="db__kopf" aria-hidden="true"><b>' + esc(co.firma && co.firma.name || '') + '</b><span>Mehrfamilienhaus, Haustechnik</span>' +
          '<span>Axonometrie</span>' + (hw ? '<span class="db__kopf-hw">' + esc(hw) + '</span>' : '') + '</div>' +
      '</div></section>';
  }

  /* Haus in 3D: three.js kommt erst, wenn der Bereich nahe ist (anderthalb Bildschirmhöhen) */
  var dbLaden = null, dbGL = null;
  function ladeDurchblick() {
    if (W.AderaDurchblick) return Promise.resolve();
    if (!dbLaden) {
      dbLaden = new Promise(function (ok, nein) {
        var s = D.createElement('script');
        s.src = 'assets/js/durchblick3d.js';
        s.async = true;
        s.onload = function () { if (W.AderaDurchblick) ok(); else nein(); };
        s.onerror = function () { dbLaden = null; nein(); };
        D.head.appendChild(s);
      });
    }
    return dbLaden;
  }
  /* WebGL 2 vorhanden? (einmal prüfen, die Probe gibt ihren Kontext gleich wieder frei) */
  function dbWebgl() {
    if (dbGL !== null) return dbGL;
    try {
      var c = D.createElement('canvas'), g = W.WebGL2RenderingContext ? c.getContext('webgl2') : null, x = g && g.getExtension('WEBGL_lose_context');
      dbGL = !!g;
      if (x) x.loseContext();
    } catch (e) { dbGL = false; }
    return dbGL;
  }
  function initDurchblick() {
    var sec = D.querySelector('[data-db]');
    if (!sec) return;
    var buehne = sec.querySelector('.db__buehne'), szene = sec.querySelector('.db__szene'), svg = sec.querySelector('.db__linien');
    var markenEl = sec.querySelector('.db__marken'), text = sec.querySelector('.db__text'), kopf = sec.querySelector('.db__kopf'), raster = sec.querySelector('.db__raster');
    var kopfzeile = sec.querySelector('.db__kopfzeile'), hinweis = sec.querySelector('.db__hinweis');
    var karten = [].slice.call(sec.querySelectorAll('.db__karte')), schritte = [].slice.call(sec.querySelectorAll('.db__schritt'));
    var lauf = sec.querySelector('.db__lauf i'), weiter = sec.querySelector('.db__weiter'), knopfLink = sec.querySelector('.db__knopf');
    var N = karten.length, NS = 'http://www.w3.org/2000/svg';
    var api = null, tot = false, io = null, nah = false, modus = '', hoch = false, wenig = false, intro = false, raf = 0, fahrt = 0;
    var aktiv = -1, sJetzt = 1, A = {}, frei = null, bildEl = null;
    function weich(a, b, x) { var t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }
    function kopfH() { return parseFloat(W.getComputedStyle(D.documentElement).getPropertyValue('--header-h')) || 70; }

    /* Beschriftungen: Nummer, Titel und Zusatz wie im Startbereich; Höhenkoten mit Dreieck auf der Geschosslinie */
    var proStufe = {};
    var marken = DB_MARKEN.map(function (m) {
      var el = D.createElement('div'), p = D.createElementNS(NS, 'path'), c = D.createElementNS(NS, m.k ? 'path' : 'circle');
      if (m.k) {
        el.className = 'db__kote';
        el.innerHTML = '<b>' + esc(m.k) + '</b><span>' + esc(m.t) + '</span>';
        p.setAttribute('class', 'db__niveau'); c.setAttribute('class', 'db__dreieck');
      } else {
        proStufe[m.st] = (proStufe[m.st] || 0) + 1;
        el.className = 'db__marke';
        el.innerHTML = '<b>' + pad(proStufe[m.st]) + '</b><span><strong>' + esc(m.t) + '</strong>' + (m.e ? '<em>' + esc(m.e) + '</em>' : '') + '</span>';
        p.setAttribute('class', 'db__leit'); p.setAttribute('pathLength', '1');
        c.setAttribute('class', 'db__punkt'); c.setAttribute('r', '2.6');
      }
      markenEl.appendChild(el); svg.appendChild(p); svg.appendChild(c);
      return { m: m, el: el, p: p, c: c, o: 0, seite: 0, w: 0, h: 0, y: 0 };
    });
    function messenMarken() { marken.forEach(function (M) { M.w = M.el.offsetWidth; M.h = M.el.offsetHeight; }); }
    function sicht(m, s) {
      if (m.von != null) return weich(m.von - 0.12, m.von, s) * (1 - weich(m.bis, m.bis + 0.12, s));
      var c = m.st + 1;
      return weich(c - 0.34, c - 0.08, s) * (1 - weich(c + 0.3, c + 0.46, s));
    }
    function verstecken(M) {
      if (M.o === 0) return;
      M.o = 0; M.seite = 0;
      M.el.style.visibility = 'hidden'; M.el.style.opacity = '0';
      M.p.style.opacity = '0'; M.c.style.opacity = '0';
    }
    function platzieren(s) {
      var bw = buehne.clientWidth, bh = buehne.clientHeight, hh = kopfH();
      /* Fläche für die Beschriftungen: am PC rechts vom Text und über dem Plankopf, am Handy über dem Text unten */
      var g = { l: 8, r: bw - 8, t: hh + 10, b: bh - 10 };
      if (hoch) g.b = text.offsetTop - 6;
      else g.l = text.offsetLeft + text.offsetWidth + 14;
      if (raster && raster.offsetParent) g.r = raster.offsetLeft + raster.offsetWidth - 10;   /* im Planrahmen bleiben */
      var kq = !hoch && kopf && kopf.offsetParent ? { l: kopf.offsetLeft, t: kopf.offsetTop } : null;
      var mitte = frei ? (frei.l + frei.r) / 2 : bw / 2, seiten = [[], []];
      marken.forEach(function (M) {
        var a = A[M.m.a], o = modus === 'bild' || !a || !a.ok || (wenig && !M.m.h) ? 0 : sicht(M.m, s);
        if (o <= 0.002) { verstecken(M); return; }
        if (!M.seite) M.seite = M.m.k ? 1 : a.x >= mitte ? 1 : -1;   /* Seite beim Erscheinen festlegen, damit nichts springt */
        M.o = o;
        if (M.m.k) kote(M, a, g);
        else seiten[M.seite > 0 ? 1 : 0].push(M);
      });
      var ab = wenig ? 22 : 34, luft = wenig ? 5 : 8, mz = wenig ? 9 : 11;
      seiten.forEach(function (L, rechts) {
        if (!L.length) return;
        L.forEach(function (M) { M.y = A[M.m.a].y - ab - mz; });
        L.sort(function (x, y) { return x.y - y.y; });
        var i;
        for (i = 1; i < L.length; i++) L[i].y = Math.max(L[i].y, L[i - 1].y + L[i - 1].h + luft);
        var zu = L[L.length - 1].y + L[L.length - 1].h - g.b;
        if (zu > 0) L.forEach(function (M) { M.y -= zu; });
        for (i = 0; i < L.length; i++) L[i].y = Math.max(L[i].y, i ? L[i - 1].y + L[i - 1].h + luft : g.t);
        L.forEach(function (M) {
          var a = A[M.m.a], dx = wenig ? 24 : 44;
          var x = clamp(rechts ? a.x + dx : a.x - dx - M.w, g.l, g.r - M.w), y = M.y;
          if (kq && x + M.w > kq.l - 6 && y + M.h > kq.t - 8) y = kq.t - 8 - M.h;
          setzen(M, a, x, y, rechts, mz);
        });
      });
    }
    function setzen(M, a, x, y, rechts, mz) {
      var o = M.o, oL = weich(0, 0.7, o), oT = weich(0.35, 1, o), ly = y + mz;
      M.el.style.visibility = 'visible';
      M.el.style.opacity = oT.toFixed(3);
      M.el.style.transform = 'translate3d(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px,0)';
      var x1 = rechts ? x - 16 : x + M.w + 16, x2 = rechts ? x - 4 : x + M.w + 4;
      M.p.setAttribute('d', 'M' + a.x.toFixed(1) + ' ' + a.y.toFixed(1) + 'L' + x1.toFixed(1) + ' ' + ly.toFixed(1) + 'L' + x2.toFixed(1) + ' ' + ly.toFixed(1));
      M.p.style.opacity = '1';
      M.p.style.strokeDashoffset = (1 - oL).toFixed(3);
      M.c.setAttribute('cx', a.x.toFixed(1)); M.c.setAttribute('cy', a.y.toFixed(1));
      M.c.style.opacity = oL.toFixed(3);
    }
    function kote(M, a, g) {
      /* Kote rechts an der Hausecke: Dreieck mit der Spitze auf der Geschosslinie, Text darüber */
      var tx = a.x + 15, x = Math.min(tx + 9, g.r - M.w), y = a.y - M.h - 1;
      if (x < a.x + 13 || y < g.t || a.y > g.b) { verstecken(M); return; }   /* zu wenig Platz: lieber weglassen als über das Haus */
      tx = Math.min(tx, x - 9);
      var o = M.o.toFixed(3);
      M.el.style.visibility = 'visible';
      M.el.style.opacity = o;
      M.el.style.transform = 'translate3d(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px,0)';
      M.p.setAttribute('d', 'M' + (a.x + 3).toFixed(1) + ' ' + a.y.toFixed(1) + 'H' + (x + M.w + 4).toFixed(1));
      M.c.setAttribute('d', 'M' + (tx - 4.5).toFixed(1) + ' ' + (a.y - 7.5).toFixed(1) + 'H' + (tx + 4.5).toFixed(1) + 'L' + tx.toFixed(1) + ' ' + a.y.toFixed(1) + 'Z');
      M.p.style.opacity = o; M.c.style.opacity = o;
    }
    function rahmen(anker, info) {
      for (var i = 0; i < anker.length; i++) A[anker[i].id] = anker[i];
      platzieren(info.s);
    }

    /* Karten, Massstab und Knöpfe */
    function karteZeigen(i) {
      if (i === aktiv) return;
      aktiv = i;
      karten.forEach(function (k, j) {
        k.classList.toggle('is-an', j === i);
        k.classList.toggle('is-vorher', j < i);
      });
      if (knopfLink) knopfLink.tabIndex = modus === 'bild' || i === N - 1 ? 0 : -1;
      schritte.forEach(function (b, j) {
        b.classList.toggle('is-an', j === i);
        b.classList.toggle('is-fertig', j < i);
        if (j === i) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current');
      });
      if (weiter) weiter.lastChild.textContent = i === N - 1 ? 'Von vorn' : 'Weiter';
    }
    function zeigen(s) {
      karteZeigen(clamp(Math.round(s) - 1, 0, N - 1));
      if (lauf) lauf.style.transform = 'scaleX(' + clamp((s - 1) / (N - 1), 0, 1).toFixed(4) + ')';
    }

    /* Ablauf beim Scrollen: Eintritt 0 bis 1, dann je Stufe ein Stück mit Ruhe am Anfang und am Ende */
    function fortschritt() {
      var r = sec.getBoundingClientRect(), vh = W.innerHeight, total = r.height - vh, vor = hoch ? 0.06 : 0;
      if (r.top > 0) { intro = true; return 1 - weich(0, 1, clamp(r.top / vh, 0, 1)); }
      var p = total > 0 ? clamp(-r.top / total, 0, 1) : 1;
      intro = p < vor;
      p = clamp((p - vor) / (1 - vor), 0, 1);
      var u = p * (N - 1), k = Math.min(N - 2, Math.floor(u)), f = u - k;
      return 1 + k + weich(0.12, 0.88, f);
    }
    function update() {
      raf = 0;
      if (tot || modus !== 'pin') return;
      var s = fortschritt();
      sec.classList.toggle('db--intro', hoch && intro);
      sJetzt = s;
      if (api) api.setProgress(s);
      zeigen(s);
    }
    function fahren(ziel) {
      cancelAnimationFrame(fahrt);
      var von = sJetzt, t0 = performance.now(), dauer = 650 + 600 * Math.min(2.4, Math.abs(ziel - von));
      function schritt(now) {
        var t = clamp((now - t0) / dauer, 0, 1), e = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
        sJetzt = von + (ziel - von) * e;
        if (api) api.setProgress(sJetzt);
        zeigen(sJetzt);
        fahrt = t < 1 && !tot ? requestAnimationFrame(schritt) : 0;
      }
      fahrt = requestAnimationFrame(schritt);
    }
    function gehe(j) {
      if (modus === 'pin') {
        var total = sec.offsetHeight - W.innerHeight, vor = hoch ? 0.06 : 0;
        var p = j ? vor + (1 - vor) * j / (N - 1) : vor;
        W.scrollTo({ top: Math.round(sec.getBoundingClientRect().top + W.scrollY + p * total + (j ? 0 : 1)), behavior: 'smooth' });
      } else if (modus === 'ruhig') {
        sJetzt = j + 1;
        if (api) api.setStufe(sJetzt, true);
        zeigen(sJetzt);
      } else if (modus === 'knopf') fahren(j + 1);
    }
    schritte.forEach(function (b, j) { on(b, 'click', function () { gehe(j); }); });
    if (weiter) on(weiter, 'click', function () { gehe(aktiv >= N - 1 ? 0 : aktiv + 1); });

    /* Freie Fläche für das Modell (die Kamera stellt das Haus dort hinein) */
    function freiRect(bw, bh) {
      var hh = kopfH();
      if (hoch) {
        var t = hh + (hinweis && hinweis.offsetParent === null ? 14 : 20);
        frei = { l: 10, t: t, r: bw - 10, b: Math.max(t + 140, text.offsetTop + 10) };
      } else {
        var kq = kopf && kopf.offsetParent ? kopf.offsetTop - 14 : bh - 28;
        frei = { l: text.offsetLeft + text.offsetWidth + (bw > 1300 ? 60 : 36), t: hh + 30, r: bw - (bw > 1300 ? 84 : 40), b: Math.min(bh - 28, kq) };
      }
      return frei;
    }

    /* Ohne WebGL und in der Vorschau: Bild des Modells, alle Stufen untereinander */
    function bildZeigen() {
      if (bildEl) return;
      var hw = hinweis ? hinweis.textContent : '';
      bildEl = D.createElement('figure');
      bildEl.className = 'db__bild';
      bildEl.innerHTML = '<img src="' + DB_BILD[1] + '" srcset="' + DB_BILD[0] + ' 900w, ' + DB_BILD[1] + ' 1600w" sizes="(max-width: 900px) 92vw, min(1200px, 80vw)"' +
        ' width="1600" height="1000" alt="Modell eines Mehrfamilienhauses mit Heizung, Lüftung und Sanitär in den Farben der Pläne" loading="lazy" decoding="async">' +
        (hw ? '<figcaption>' + esc(hw) + '</figcaption>' : '');
      kopfzeile.parentNode.insertBefore(bildEl, kopfzeile.nextSibling);
    }
    function bildWeg() { if (bildEl && bildEl.parentNode) bildEl.parentNode.removeChild(bildEl); bildEl = null; }

    function fehler() {
      if (tot) return;
      if (api) { try { api.destroy(); } catch (e) { /* schon weg */ } api = null; }
      dbGL = false;
      sec.classList.remove('db--bereit');
      wechseln('bild');
    }
    function starten() {
      if (tot || api || !nah || modus === 'bild') return;
      ladeDurchblick().then(function () {
        /* Modell aufbauen, wenn der Browser Zeit hat (die Bewegung im Startbereich soll nicht stocken), sofort, wenn der
           Bereich schon zu sehen ist */
        var r = sec.getBoundingClientRect();
        if (r.top < W.innerHeight && r.bottom > 0 || !W.requestIdleCallback) aufbauen(); else W.requestIdleCallback(aufbauen, { timeout: 900 });
      }, fehler);
    }
    function aufbauen() {
      if (tot || api || modus === 'bild') return;
      var ru = modus === 'ruhig';
      try {
        api = W.AderaDurchblick.start(szene, { ruhig: ru, stufe: modus === 'pin' ? fortschritt() : sJetzt, frei: freiRect, onFrame: rahmen, onFehler: fehler });
      } catch (e) { api = null; }
      if (!api) { fehler(); return; }
      sec.classList.add('db--bereit');
      if (modus === 'pin') update();
    }
    function wechseln(m) {
      var alt = modus;
      if (m === alt) return;
      modus = m;
      ['pin', 'knopf', 'ruhig', 'bild'].forEach(function (x) { sec.classList.toggle('db--' + x, x === m); });
      sec.classList.toggle('is-pinned', m === 'pin');   /* initStrang: kein Abzweig in die klebende Bühne */
      if (weiter) weiter.hidden = !(m === 'knopf' || m === 'ruhig');
      cancelAnimationFrame(fahrt);
      if (api && (m === 'bild' || (alt === 'ruhig') !== (m === 'ruhig'))) { api.destroy(); api = null; sec.classList.remove('db--bereit'); }
      sec.classList.remove('db--intro');
      if (m === 'bild') {
        marken.forEach(verstecken);
        bildZeigen();
        aktiv = -1;
        karteZeigen(N - 1);
        return;
      }
      bildWeg();
      if (m === 'ruhig') sJetzt = N;
      else if (m === 'knopf') sJetzt = 1;
      aktiv = -1;
      zeigen(sJetzt);
      if (api) api.setStufe(sJetzt, true);
      if (!io) beobachten(); else starten();
    }
    function beobachten() {
      if (!('IntersectionObserver' in W)) { nah = true; starten(); return; }
      io = new IntersectionObserver(function (en) {
        if (!en[0].isIntersecting || nah) return;
        /* R33 Technik: noch nicht zu sehen und noch nicht bedient: three.js erst bei der ersten Bedienung */
        if (!r33Jetzt(en[0])) { r33NachBedienung(function () { if (!nah && !tot) { nah = true; io.disconnect(); starten(); } }); return; }
        nah = true;
        io.disconnect();
        starten();
      }, { rootMargin: '150% 0px' });
      io.observe(sec);
    }
    function wahl() {
      if (PREVIEW || !dbWebgl()) return 'bild';
      if (REDUCED || (RUHIG && RUHIG.matches)) return 'ruhig';
      return W.innerHeight < 520 ? 'knopf' : 'pin';
    }
    function layout() {
      if (tot) return;
      var vw = W.innerWidth, vh = W.innerHeight;
      hoch = vw < 761 ? vh >= 520 : vw / vh < 0.95;
      wenig = vw < 600 || vh < 520;
      sec.classList.toggle('db--hoch', hoch);
      sec.classList.toggle('db--wenig', wenig);
      wechseln(wahl());
      if (modus === 'bild') return;
      messenMarken();
      marken.forEach(function (M) { M.seite = 0; });
      if (api) api.resize();
      if (modus === 'pin') update(); else zeigen(sJetzt);
    }
    on(W, 'scroll', function () { if (modus === 'pin' && !raf) raf = requestAnimationFrame(update); }, { passive: true });
    on(W, 'resize', layout);
    ruhigAn(layout);
    if (D.fonts && D.fonts.ready) D.fonts.ready.then(function () { if (!tot && sec.isConnected) layout(); });
    running.push({ destroy: function () {
      tot = true;
      if (io) io.disconnect();
      cancelAnimationFrame(raf); cancelAnimationFrame(fahrt);
      if (api) api.destroy();
      api = null;
    } });
    layout();
  }

  /* ---------- Zeitlinse (immobilien.zeitlinse) ----------
     Das fertige Haus, darüber eine Linse mit demselben Ort in einem früheren Monat. Alle Bilder stammen aus dem Zeitraffer
     derselben Kamera und sind gleich ausgerichtet (je 1600 × 1200 und 960 × 720, Pfad ohne «-1600.webp»). */
  function zlListe(Z) { return list(Z && Z.liste).filter(function (x) { return String(x.bild || '').trim(); }); }
  function zlSrc(b, w) { b = String(b || '').trim(); return /\.(webp|jpe?g|png|avif)$/i.test(b) ? b : b + '-' + w + '.webp'; }
  function zlTeile(m) { var t = String(m || '').trim().split(/\s+/); return [t[0] ? t[0].slice(0, 3) : '', t.length > 1 ? t[t.length - 1].slice(-2) : '']; }
  function zeitlinse(co) {
    var Z = co.zeitlinse, L = zlListe(Z);
    if (!Z || !Z.aktiv || !String(Z.bild || '').trim() || !L.length) return '';
    var st = clamp(parseInt(Z.start, 10) || 0, 0, L.length - 1), b = String(Z.bild).trim(), fest = /\.(webp|jpe?g|png|avif)$/i.test(b);
    var monat = function (x, i, heute) {
      var t = zlTeile(x.monat), inner = '<span>' + esc(t[0]) + '</span> <small>' + esc(t[1]) + '</small>';
      if (heute) return '<span class="zl__m zl__m--heute" title="' + esc(x.monat || '') + '">' + inner + '</span>';
      /* Name aus dem sichtbaren Text («Jul 25», WCAG 2.5.3), der ganze Monat als title */
      return '<button type="button" class="zl__m' + (i === st ? ' is-an' : '') + '" aria-pressed="' + (i === st ? 'true' : 'false') + '" title="' + esc(x.monat || '') + '"' +
        ' data-bild="' + esc(String(x.bild).trim()) + '" data-monat="' + esc(x.monat || '') + '" data-text="' + esc(x.text || '') + '">' + inner + '</button>';
    };
    return '<section class="sec zl" id="zeitlinse" aria-labelledby="zl-titel"><div class="wrap">' +
      '<div class="zl__kopf">' + kicker(Z.kicker) + '<h2 id="zl-titel">' + esc(Z.titel) + '</h2>' + (Z.text ? '<p class="lead">' + esc(Z.text) + '</p>' : '') + '</div>' +
      '<figure class="zl__bild"><div class="zl__rahmen" data-zl>' +
        '<img class="zl__basis" src="' + esc(zlSrc(b, 1600)) + '"' + (fest ? '' : ' srcset="' + esc(zlSrc(b, 960)) + ' 960w, ' + esc(zlSrc(b, 1600)) + ' 1600w" sizes="(max-width: 900px) 92vw, 84vw"') +
          ' alt="' + esc(Z.alt || '') + '" loading="lazy" decoding="async">' +
        '<div class="zl__linse" aria-hidden="true"><img class="zl__frueher" alt="" decoding="async"></div>' +
        '<div class="zl__ring" aria-hidden="true"><span class="zl__marke">' + esc(L[st].monat || '') + '</span></div>' +
        (Z.monat ? '<span class="zl__jetzt">' + esc(Z.monat) + '</span>' : '') +
      '</div>' +
      '<figcaption><span class="zl__tipp" data-maus="' + esc(Z.tippMaus || 'Maus über das Bild bewegen.') + '" data-finger="' + esc(Z.tippFinger || 'Linse mit dem Finger verschieben.') + '"></span>' +
        (Z.hinweis ? '<span>' + esc(Z.hinweis) + '</span>' : '') + '</figcaption></figure>' +
      '<div class="zl__zeit" style="--n: ' + (L.length + 1) + '">' +
        '<div class="zl__leiste" role="group" aria-label="' + esc(Z.leisteLabel || 'Monat in der Linse') + '"><i class="zl__linie"><i class="zl__fuell"></i></i>' +
          L.map(function (x, i) { return monat(x, i, false); }).join('') + monat({ monat: Z.monat }, L.length, true) + '</div>' +
        '<div class="zl__fuss"><p class="zl__text" aria-live="polite"><b>' + esc(L[st].monat || '') + '</b> <span>' + esc(L[st].text || '') + '</span></p>' +
          '<button type="button" class="btn btn--ghost btn--sm zl__knopf" aria-pressed="false" data-auf="' + esc(Z.knopf || 'Ganzes Bild') + '" data-zu="' + esc(Z.knopfZu || 'Zurück zur Linse') + '">' + esc(Z.knopf || 'Ganzes Bild') + '</button></div>' +
      '</div>' +
    '</div></section>';
  }

  /* ---------- Vorher – nachher (Runde 34) ----------
     Derselbe Blick in zwei oder drei Stufen (z.B. Vorher, Rohbau, Nachher), die Bilder liegen genau übereinander.
     Zwischen zwei Stufen steht je eine Grenze: mit Maus, Finger oder Tasten verschieben (WAI-ARIA «slider»), ein Klick
     ins Bild holt die nächste Grenze dorthin. Unter dem Bild wählt die Leiste eine Stufe ganz oder den Vergleich.
     Am Handy das Bild hoch (bildHoch), sonst das Bild quer. Optional ein Film vom Umbau (film, filmHoch, filmBild).
     Bilder in assets/vergleich: quer <name>-1200.webp und -2000.webp, hoch <name>-hoch-800.webp und -1200.webp; eine
     Grösse eintragen, site.js setzt die anderen dazu (ebenso ein Pfad ohne Endung). Sonst ein Foto aus assets/img
     (-600/-900/-1200.jpg) oder eine einzelne Datei (z.B. hochgeladen im Admin). Was nicht echt fotografiert ist, trägt den Hinweis
     (Feld «hinweis», z.B. «Visualisierung»). Code: vergleich(), vgBild(), initVergleich(); Gestaltung: vergleich.css. */
  var VG_GROESSE = { quer: [1200, 2000], hoch: [800, 1200] };
  var VG_FORMAT = { '16:9': '16 / 9', '3:2': '3 / 2', '4:3': '4 / 3' };
  function vgQuelle(b, art) {
    b = String(b || '').trim();
    if (!b) return null;
    var m = /^(assets\/img\/.+)-(600|900|1200)\.jpg$/.exec(b);
    if (m) return { src: m[1] + '-1200.jpg', set: [600, 900, 1200].map(function (w) { return m[1] + '-' + w + '.jpg ' + echtBreite(m[1], w) + 'w'; }).join(', ') };
    /* eigene Bilder in assets/vergleich: eine Grösse eingetragen, alle Grössen im srcset */
    var v = /^(assets\/vergleich\/.+)-\d{3,4}\.webp$/.exec(b);
    if (!v && (/\.[a-z0-9]{3,4}$/i.test(b) || b.indexOf('/_blob/') === 0)) return { src: b, set: '' };
    if (v) b = v[1];
    var g = VG_GROESSE[art];
    return { src: b + '-' + g[0] + '.webp', set: g.map(function (w) { return b + '-' + w + '.webp ' + w + 'w'; }).join(', ') };
  }
  /* o.sizes: Bildbreite (Unterseite neben dem Ablauf oder im Kopf schmaler), o.kopf: im Kopf sofort laden */
  function vgBild(s, hoch, o) {
    o = o || {};
    var q = vgQuelle(s.bild, 'quer'), h = hoch ? vgQuelle(s.bildHoch, 'hoch') : null;
    if (!q) return '';
    return '<picture>' + (h ? '<source media="(max-width: 720px)" srcset="' + esc(h.set || h.src) + '"' + (h.set ? ' sizes="100vw"' : '') + '>' : '') +
      '<img src="' + esc(q.src) + '"' + (q.set ? ' srcset="' + esc(q.set) + '" sizes="' + esc(o.sizes || '(max-width: 720px) 100vw, (max-width: 1400px) 92vw, 1280px') + '"' : '') +
      ' alt="' + esc(s.alt || s.name || '') + '"' + (o.kopf ? ' fetchpriority="high"' : ' loading="lazy"') + ' decoding="async"></picture>';
  }
  /* Ruhestellung der Grenzen in Prozent der Breite: halb-halb, bei drei Stufen je ein Drittel, auch am Handy.
     (Runde 35: Am Handy lag die zweite Grenze vorher am rechten Rand des Modells, «Nachher» hatte die Breite 0.)
     «schmal» bleibt als Angabe für die Aufrufe, die Ruhestellung hängt nicht mehr davon ab. */
  function vgSchmal() { return !!(W.matchMedia && W.matchMedia('(max-width: 720px)').matches); }
  /* M: wo das Modell im Bild steht (freigestellt, in Prozent der Breite), sonst die ganze Breite. Die Grenzen teilen
     dann das Modell, nicht das weisse Blatt daneben. */
  function vgRuhe(n, schmal, M) {
    var l = M ? M[0] : 0, w = (M ? M[1] : 100) - l, r = [];
    for (var j = 1; j < n; j++) r.push(Math.round((l + w * j / n) * 10) / 10);
    return r;
  }
  /* Freigestellte Bilder: Spalten und Zeilen mit genug dunklen Punkten (Helligkeit unter 200, mindestens 3 % der Höhe
     bzw. Breite) gehören zum Modell; der weiche Schatten und das weisse Blatt nicht.
     Gibt [links, rechts, oben, unten] in Prozent oder null. */
  function vgModell(img) {
    try {
      var w = 160, h = Math.max(1, Math.round(w * img.naturalHeight / img.naturalWidth));
      var c = D.createElement('canvas'); c.width = w; c.height = h;
      var x = c.getContext('2d', { willReadFrequently: true });
      x.drawImage(img, 0, 0, w, h);
      var d = x.getImageData(0, 0, w, h).data, sp = new Array(w + 1).join('0').split('').map(Number), ze = new Array(h + 1).join('0').split('').map(Number);
      for (var j = 0; j < h; j++) for (var i = 0; i < w; i++) {
        var k = (j * w + i) * 4;
        if (.299 * d[k] + .587 * d[k + 1] + .114 * d[k + 2] < 200) { sp[i]++; ze[j]++; }
      }
      var rand = function (a, min) { var u = -1, o = -1; a.forEach(function (z, i) { if (z >= min) { if (u < 0) u = i; o = i + 1; } }); return [u, o]; };
      var lr = rand(sp, Math.max(2, h * .03)), tb = rand(ze, Math.max(2, w * .03));
      return lr[0] < 0 || lr[1] - lr[0] < w * .2 || tb[0] < 0 ? null : [lr[0] / w * 100, lr[1] / w * 100, tb[0] / h * 100, tb[1] / h * 100];
    } catch (e) { return null; }    /* fremde Quelle ohne Freigabe: ganze Breite */
  }
  /* opt.teil: nur Bild, Masskette und Film-Knopf, ohne Abschnitt, Titel und Leiste (Unterseiten: im Kopf oder neben dem Ablauf).
     opt.sizes und opt.kopf gehen an vgBild.
     Runde 35: «aktiv» gilt für den Abschnitt auf der Firmenseite. Auf Unterseiten entscheidet seiten[i].vergleich, darum
     erscheint der Teil dort auch, wenn der Abschnitt auf der Firmenseite aus ist (Haustechnik: nur noch beim Badumbau). */
  function vergleich(co, opt) {
    var V = co.vergleich, teil = !!(opt && opt.teil);
    if (!V || (V.aktiv === false && !teil)) return '';
    var st = list(V.stufen).filter(function (s) { return String(s.bild || '').trim(); }).slice(0, 3);
    if (st.length < 2) return '';
    var n = st.length, ruhe = vgRuhe(n, vgSchmal()), name = function (s, i) { return String(s.name || '').trim() || 'Stufe ' + (i + 1); };
    var hoch = st.every(function (s) { return String(s.bildHoch || '').trim(); });
    var hw = String(V.hinweis || '').trim(), film = String(V.film || '').trim();
    var lagen = st.map(function (s, i) {
      return '<div class="vg__lage" data-vg-lage="' + i + '"' + (i ? ' style="clip-path: inset(0 0 0 ' + ruhe[i - 1] + '%)"' : '') + '>' + vgBild(s, hoch, opt) + '</div>';
    }).join('');
    /* Masskette unter dem Bild: Striche an den Rändern und an jeder Grenze, der Name jeder Stufe mitten in ihrem Teil.
       Sie geht mit den Grenzen mit (initVergleich). Für Screenreader stehen die Namen an den Grenzen und in der Leiste. */
    var mass = '<div class="vg__mass" aria-hidden="true"><i class="vg__strich" data-vg-ende="0" style="left: 0%"></i>' +
      st.slice(1).map(function (s, j) { return '<i class="vg__strich" data-vg-strich="' + j + '" style="left: ' + ruhe[j] + '%"></i>'; }).join('') +
      '<i class="vg__strich" data-vg-ende="1" style="left: 100%"></i>' + st.map(function (s, i) {
        var a = i ? ruhe[i - 1] : 0, b = i < n - 1 ? ruhe[i] : 100;
        return '<span class="vg__name' + (b - a < 1 ? ' is-weg' : '') + '" data-vg-name="' + i + '" style="left: ' + (a + b) / 2 + '%">' + esc(name(s, i)) + '</span>';
      }).join('') + '</div>';
    var grenzen = st.slice(1).map(function (s, j) {
      return '<div class="vg__grenze" data-vg-grenze="' + j + '" role="slider" tabindex="0" aria-orientation="horizontal" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + Math.round(ruhe[j]) + '"' +
        ' aria-label="' + esc('Grenze zwischen ' + name(st[j], j) + ' und ' + name(s, j + 1)) + '" style="left: ' + ruhe[j] + '%">' +
        '<span class="vg__griff" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M9.5 7 4.5 12l5 5M14.5 7l5 5-5 5"/></svg></span></div>';
    }).join('');
    var leiste = '<ol class="vg__stufen" role="list">' + st.map(function (s, i) {
      return '<li><button type="button" class="vg__stufe" data-vg-stufe="' + i + '" aria-pressed="false"><span class="vg__nr">' + pad(i + 1) + '</span>' +
        '<span class="vg__st"><b>' + esc(name(s, i)) + '</b>' + (s.text ? '<span>' + esc(s.text) + '</span>' : '') + '</span></button></li>';
    }).join('') + '</ol>';
    var filmKnopf = film ? '<button type="button" class="btn btn--sm vg__film" data-vg-film aria-pressed="false" data-film="' + esc(film) + '"' + (V.filmHoch ? ' data-hoch="' + esc(V.filmHoch) + '"' : '') +
        (V.filmBild ? ' data-bild="' + esc(V.filmBild) + '"' : '') + ' data-auf="' + esc(V.filmKnopf || 'Umbau als Film') + '" data-zu="' + esc(V.filmKnopfZu || 'Zurück zum Vergleich') + '">' +
        '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l11-6.5z"/></svg><span>' + esc(V.filmKnopf || 'Umbau als Film') + '</span></button>' : '';
    var knoepfe = '<div class="vg__knoepfe"><button type="button" class="btn btn--ghost btn--sm vg__alle" data-vg-alle aria-pressed="true">' + esc(V.knopfVergleich || 'Vergleich') + '</button>' + filmKnopf + '</div>';
    var format = VG_FORMAT[V.format] || VG_FORMAT['16:9'];
    var cls = 'vg vg--' + n + (hoch ? ' vg--hoch' : '') + (V.freigestellt === true ? ' vg--frei' : '') + (teil ? ' vg--teil' : '');
    var bild = '<figure class="vg__bild"><div class="vg__rahmen" data-vg data-n="' + n + '" style="--vg-format: ' + format + '">' + lagen + grenzen +
        (hw ? '<span class="hero__tag vg__tag">' + esc(hw) + '</span>' : '') + '</div>' + mass +
        (V.unterschrift ? '<figcaption class="vg__unter">' + esc(V.unterschrift) + '</figcaption>' : '') + '</figure>';
    if (teil) return '<div class="' + cls + '">' + bild + (film ? '<div class="vg__leiste"><div class="vg__knoepfe">' + filmKnopf + '</div></div>' : '') + '</div>';
    return '<section class="sec ' + cls + '" id="vorher-nachher" aria-labelledby="vg-titel"><div class="wrap">' +
      '<div class="vg__kopf">' + kicker(V.kicker) + '<h2 id="vg-titel">' + esc(V.titel || 'Vorher – nachher.') + '</h2>' + (V.text ? '<p class="lead">' + esc(V.text) + '</p>' : '') + '</div>' +
      bild + '<div class="vg__leiste">' + leiste + knoepfe + '</div>' +
    '</div></section>';
  }

  /* ---------- Angebot ---------- */
  /* Mit Fotos (Haustechnik): links ein grosses Bild, das beim Scrollen mit der Leistung wechselt (initLeist), rechts die
     nummerierte Liste. Am Handy steht das Foto bei jeder Leistung. Ohne Foto stehen dort vier Planblätter im Stil der
     eigenen Pläne (planBlaetter, initPlanBlaetter).
     Ohne Fotos (Immobilien): Legende wie auf einem Plan, Felder mit Nummer. Mit Film in einer Karte: die Karten wie bisher. */
  /* Runde 34: Das Foto steht am PC links bis zur halben Breite (4:5, so hoch wie das Fenster), am Handy in einer Reihe
     zum Wischen (80 % der Breite) */
  var LEIST_SIZES = '(max-width: 900px) 80vw, 50vw';
  /* Vier Planblätter für die Karte «Planung» (Haustechnik), gezeichnet wie die Pläne von Adera Partner.
     Blatt A1 quer: 840 × 594 Einheiten, 1 Einheit = 1 mm, Grundriss im Massstab 1:50 (1 Einheit = 5 cm).
     Plankopf, «HAUSTECHNIK LEGENDE», Kennzeichnung und Symbole nach SIA 410, Belastungswerte (LU) nach SVGW W3.
     Beispielprojekt: keine Kunden, keine Namen, keine Adressen, keine fremden Marken. */
  function planBlaetter() {
    var R = function (v) { return Math.round(v * 100) / 100; };
    /* Zeichenbreiten von Arial (gleich wie Helvetica) in 1/1000 der Schriftgrösse, Zeichen 32 bis 126, normal und fett */
    var WN = [278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556, 1015,
      667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556, 333,
      556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584];
    var WF = [278, 333, 474, 556, 556, 889, 722, 238, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 333, 333, 584, 584, 584, 611, 975,
      722, 722, 722, 722, 667, 611, 778, 722, 278, 556, 722, 611, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 333, 278, 333, 584, 556, 333,
      556, 611, 556, 611, 556, 333, 611, 611, 278, 278, 556, 278, 889, 611, 611, 611, 611, 389, 556, 333, 611, 556, 778, 556, 556, 500, 389, 280, 389, 584];
    var WX = { 'Ä': [667, 722], 'Ö': [778, 778], 'Ü': [722, 722], 'ä': [556, 556], 'ö': [556, 611], 'ü': [556, 611], 'Ø': [778, 778], '°': [400, 400],
      '«': [556, 556], '»': [556, 556], '–': [556, 556], '•': [350, 350], '×': [584, 584], '²': [333, 333], '³': [333, 333], '±': [584, 584], '·': [278, 278] };
    function br(s, g, f) {
      var w = 0;
      for (var i = 0; i < s.length; i++) { var c = s.charCodeAt(i); w += c > 31 && c < 127 ? (f ? WF : WN)[c - 32] : (WX[s.charAt(i)] || [556, 556])[f ? 1 : 0]; }
      return w * g / 1000;
    }
    function esc(s) { return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
    /* Text: g Schriftgrösse; o.b fett, o.k Breite (0.84 schmal wie Arial Narrow im CAD, über 1 gesperrt), o.a Anker ('m' Mitte, 'e' Ende),
       o.c Farbe (tr rot, tb blau, tg grün, to orange, tz grau, tc cyan), o.r Drehung. Die Länge ist fest, damit es auf jedem Gerät gleich passt. */
    function T(x, y, s, g, o) {
      o = o || {};
      var k = o.k || 1, a = '<text x="' + R(x) + '" y="' + R(y) + '"';
      if (g !== 6) a += ' font-size="' + g + '"';
      if (o.b) a += ' font-weight="700"';
      if (o.c) a += ' class="' + o.c + '"';
      if (o.a) a += ' text-anchor="' + (o.a === 'm' ? 'middle' : 'end') + '"';
      if (o.r) a += ' transform="rotate(' + o.r + ' ' + R(x) + ' ' + R(y) + ')"';
      if (s.length > 1) a += ' textLength="' + R(br(s, g, o.b) * k) + '" lengthAdjust="' + (k > 1 ? 'spacing' : 'spacingAndGlyphs') + '"';
      return a + '>' + esc(s) + '</text>';
    }
    var st = function (t) { return ' style="--d:' + R(t) + 's"'; };
    /* Gruppe, die eingeblendet wird; Pfad; Kreis; Rechteck als Pfad */
    function G(t, s, c) { return '<g class="f' + (c ? ' ' + c : '') + '"' + st(t) + '>' + s + '</g>'; }
    function P(c, d) { return '<path class="' + c + '" d="' + d + '"/>'; }
    function C(c, x, y, r) { return '<circle class="' + c + '" cx="' + R(x) + '" cy="' + R(y) + '" r="' + R(r) + '"/>'; }
    function rp(x, y, w, h) { return 'M' + R(x) + ' ' + R(y) + 'h' + R(w) + 'v' + R(h) + 'h' + R(-w) + 'z'; }
    function pl(pts) { return 'M' + pts.map(function (p) { return R(p[0]) + ' ' + R(p[1]); }).join('L'); }
    /* Leitung nach Medium: ausgezogene zeichnen sich, gestrichelte blenden ein. m z.B. 'pwc' oder 'pwc d' (dünn) */
    var STRICH = { pwcn: 1, pwh: 1, pwhc: 1, hrl: 1, ger: 1, elt: 1 };
    function L(m, d, t) {
      var k = m.split(' '), c = 'm-' + k[0] + (k.length > 1 ? ' ' + k.slice(1).join(' ') : '');
      return STRICH[k[0]] ? '<path class="s ' + c + '" d="' + d + '"' + st(t) + '/>' : '<path class="z ' + c + '" d="' + d + '" pathLength="1"' + st(t) + '/>';
    }
    /* Schraffur in einem Rechteck: Linien x + y = k·s, mit «kreuz» auch x − y = k·s (Netz wie bei Beton). Durchgehend über alle Rechtecke. */
    function schraffur(x0, y0, x1, y1, s, kreuz) {
      var d = '', k, c, lo, hi;
      for (k = Math.ceil((x0 + y0) / s); k * s <= x1 + y1; k++) {
        c = k * s; lo = Math.max(x0, c - y1); hi = Math.min(x1, c - y0);
        if (hi - lo > 0.05) d += 'M' + R(lo) + ' ' + R(c - lo) + 'L' + R(hi) + ' ' + R(c - hi);
      }
      if (kreuz) for (k = Math.ceil((x0 - y1) / s); k * s <= x1 - y0; k++) {
        c = k * s; lo = Math.max(x0, c + y0); hi = Math.min(x1, c + y1);
        if (hi - lo > 0.05) d += 'M' + R(lo) + ' ' + R(lo - c) + 'L' + R(hi) + ' ' + R(hi - c);
      }
      return d;
    }
    /* parallele Leitung im Abstand d zu einem rechtwinkligen Linienzug (positiv: rechts in Laufrichtung) */
    function versatz(pts, d) {
      function nrm(a, b) { var dx = b[0] - a[0], dy = b[1] - a[1], l = Math.sqrt(dx * dx + dy * dy); return [-dy / l, dx / l]; }
      return pts.map(function (p, i) {
        var n1 = i > 0 ? nrm(pts[i - 1], p) : null, n2 = i < pts.length - 1 ? nrm(p, pts[i + 1]) : null;
        n1 = n1 || n2; n2 = n2 || n1;
        var q = 1 + n1[0] * n2[0] + n1[1] * n2[1];
        return [p[0] + d * (n1[0] + n2[0]) / q, p[1] + d * (n1[1] + n2[1]) / q];
      });
    }
    /* Schild wie auf den Plänen: dünner Rahmen, schmale Arial. o.kopf: erste Zeile fett mit Trennlinie. o.c: 'r', 'b', 'g', 'o' (Farbe von Rahmen und Text).
       o.re: x ist die rechte Kante. o.l: Hinweislinie, erstes Element die Seite ('l', 'r', 't', 'b'), dann Punkte.
       o.lx / o.ly: Ansatzpunkt der Hinweislinie auf der Kante (sonst Mitte bzw. Höhe der ersten Zeile). */
    function sb(zeilen, g, kopf) { return Math.max.apply(null, zeilen.map(function (z, i) { return br(z, g, kopf && !i) * 0.84; })) + g * 0.9; }
    function sh(n, g) { return R(n * g * 1.3 + g * 0.36); }
    function schild(x, y, zeilen, o) {
      o = o || {};
      var g = o.g || 5.4, lh = g * 1.3, w = R(o.w || sb(zeilen, g, o.kopf)), h = sh(zeilen.length, g);
      if (o.re) x = x - w;
      var d = rp(x, y, w, h) + (o.kopf && zeilen.length > 1 ? 'M' + R(x) + ' ' + R(y + lh + g * 0.2) + 'h' + w : ''), s = '';
      zeilen.forEach(function (z, i) { s += T(x + g * 0.45, y + (i + 1) * lh - g * 0.1, z, g, { k: 0.84, b: o.kopf && !i, c: o.c ? 't' + o.c : '' }); });
      var l = '';
      if (o.l) {
        var sd = o.l[0], ym = o.ly || y + Math.min(h / 2, lh * 0.62), xm = o.lx || x + w / 2;
        var p0 = sd === 'l' ? [x, ym] : sd === 'r' ? [x + w, ym] : sd === 't' ? [xm, y] : [xm, y + h];
        l = pl([p0].concat(o.l.slice(1)));
      }
      return P('sch' + (o.c ? ' sch-' + o.c : ''), d) + (l ? P('leit', l) : '') + s;
    }

    /* ---------- Symbole nach SIA 410 (Mitte x, y; o = 'h' auf waagrechter, 'v' auf senkrechter Leitung; a = halbe Länge) ---------- */
    function fliege(x, y, o, a) {
      a = a || 3; var b = a * 0.8;
      return o === 'v' ? 'M' + R(x - b) + ' ' + R(y - a) + 'H' + R(x + b) + 'L' + R(x - b) + ' ' + R(y + a) + 'H' + R(x + b) + 'Z'
        : 'M' + R(x - a) + ' ' + R(y - b) + 'V' + R(y + b) + 'L' + R(x + a) + ' ' + R(y - b) + 'V' + R(y + b) + 'Z';
    }
    function absperr(x, y, o, a) { a = a || 3; return P('sy', fliege(x, y, o, a)) + C('sy-v', x, y, a * 0.36); }
    function kugelhahn(x, y, o, a) { a = a || 3; return P('sy', fliege(x, y, o, a)) + C('sy', x, y, a * 0.4); }
    function schieber(x, y, o, a) { a = a || 3; return P('sy', fliege(x, y, o, a) + (o === 'v' ? 'M' + R(x - a * 0.8) + ' ' + y + 'H' + R(x + a * 0.8) : 'M' + x + ' ' + R(y - a * 0.8) + 'V' + R(y + a * 0.8))); }
    function strangreg(x, y, o, a) { a = a || 3; return P('sy', fliege(x, y, o, a)) + C('sy', o === 'v' ? x : x + a * 0.45, o === 'v' ? y + a * 0.45 : y, a * 0.45); }
    /* Rückschlagventil: Absperrorgan mit Pfeil daneben (k = 1 nach rechts/unten, −1 nach links/oben) */
    function rueckschlag(x, y, o, k, a) {
      a = a || 3; var d = o === 'v' ? 'M' + R(x + a * 1.35) + ' ' + R(y + a * k) + 'V' + R(y - a * k) + 'm' + R(-a * 0.35) + ' ' + R(a * 0.55 * k) + 'l' + R(a * 0.35) + ' ' + R(-a * 0.55 * k) + 'l' + R(a * 0.35) + ' ' + R(a * 0.55 * k)
        : 'M' + R(x - a * k) + ' ' + R(y - a * 1.35) + 'H' + R(x + a * k) + 'm' + R(-a * 0.55 * k) + ' ' + R(-a * 0.35) + 'l' + R(a * 0.55 * k) + ' ' + R(a * 0.35) + 'l' + R(-a * 0.55 * k) + ' ' + R(a * 0.35);
      return P('sy', fliege(x, y, o, a)) + P('sy-l', d);
    }
    /* Kasten auf der Leitung: Wasserzähler (eine Diagonale), Druckreduzierventil (Kreuz), Filter (Trennstrich), Rückflussverhinderer (Dreieck) */
    function kasten(x, y, o, art, a) {
      a = a || 3.4; var w = o === 'v' ? a * 1.3 : a * 2, h = o === 'v' ? a * 2 : a * 1.3, x0 = x - w / 2, y0 = y - h / 2;
      var z = art === 'wz' ? 'M' + R(x0) + ' ' + R(y0) + 'L' + R(x0 + w) + ' ' + R(y0 + h)
        : art === 'drv' ? 'M' + R(x0) + ' ' + R(y0) + 'L' + R(x0 + w) + ' ' + R(y0 + h) + 'M' + R(x0 + w) + ' ' + R(y0) + 'L' + R(x0) + ' ' + R(y0 + h)
        : art === 'rfv' ? (o === 'v' ? 'M' + R(x0 + w * 0.2) + ' ' + R(y0 + h * 0.25) + 'H' + R(x0 + w * 0.8) + 'L' + x + ' ' + R(y0 + h * 0.75) + 'Z' : 'M' + R(x0 + w * 0.25) + ' ' + R(y0 + h * 0.2) + 'V' + R(y0 + h * 0.8) + 'L' + R(x0 + w * 0.75) + ' ' + y + 'Z')
        : (o === 'v' ? 'M' + R(x0) + ' ' + y + 'h' + R(w) : 'M' + x + ' ' + R(y0) + 'v' + R(h));
      return P('sy', rp(x0, y0, w, h)) + P(art === 'rfv' ? 'sy-f' : 'sy-l', z);
    }
    /* Pumpe: Kreis mit Dreieck, Spitze in Fliessrichtung ('r', 'l', 'u', 'd') */
    function pumpe(x, y, dir, r) {
      r = r || 3.6; var d = {
        r: 'M' + x + ' ' + R(y - r) + 'L' + R(x + r) + ' ' + y + 'L' + x + ' ' + R(y + r), l: 'M' + x + ' ' + R(y - r) + 'L' + R(x - r) + ' ' + y + 'L' + x + ' ' + R(y + r),
        u: 'M' + R(x - r) + ' ' + y + 'L' + x + ' ' + R(y - r) + 'L' + R(x + r) + ' ' + y, d: 'M' + R(x - r) + ' ' + y + 'L' + x + ' ' + R(y + r) + 'L' + R(x + r) + ' ' + y
      }[dir];
      return C('sy', x, y, r) + P('sy-l', d);
    }
    /* Sicherheitsventil mit Federbelastung (Eckform), Zulauf von unten, Abblasen nach rechts */
    function siv(x, y, a) {
      a = a || 3;
      return P('sy', 'M' + R(x - a * 0.8) + ' ' + R(y + a) + 'H' + R(x + a * 0.8) + 'L' + x + ' ' + y + 'Z M' + R(x + a) + ' ' + R(y - a * 0.8) + 'V' + R(y + a * 0.8) + 'L' + x + ' ' + y + 'Z') +
        C('sy-v', x, y, a * 0.34) + P('sy-l', 'M' + x + ' ' + y + 'V' + R(y - a * 0.9) + 'l' + R(a * 0.45) + ' ' + R(-a * 0.25) + 'l' + R(-a * 0.9) + ' ' + R(-a * 0.35) + 'l' + R(a * 0.9) + ' ' + R(-a * 0.35) + 'l' + R(-a * 0.45) + ' ' + R(-a * 0.25));
    }
    /* Auslaufventil mit Verschraubung (Schlauchventil): Kreis, Handrad oben, Auslauf schräg */
    function auslauf(x, y, r) {
      r = r || 2.6;
      return C('sy', x, y, r) + C('sy', x, y - r * 1.75, r * 0.38) + P('sy-l', 'M' + x + ' ' + R(y - r) + 'V' + R(y - r * 1.37) + 'M' + R(x + r * 0.55) + ' ' + R(y + r * 0.85) + 'l' + R(r * 0.9) + ' ' + R(r * 0.9) + 'm0 0h' + R(-r * 0.6) + 'm' + R(r * 0.6) + ' 0v' + R(-r * 0.6));
    }
    /* Steigleitung im Grundriss: Kreis mit Kreuz in der Farbe des Mediums */
    function steig(m, x, y, r) { r = r || 1.6; return C('st m-' + m, x, y, r) + P('stk m-' + m, 'M' + R(x - r) + ' ' + y + 'H' + R(x + r) + 'M' + x + ' ' + R(y - r) + 'V' + R(y + r)); }
    /* Nummer im Kreis wie die Positionen der Verteilbatterie */
    function nr(x, y, n, r) { r = r || 3.6; return C('sy', x, y, r) + T(x, y + r * 0.45, String(n), r * 1.25, { a: 'm' }); }
    /* Masskette: waagrecht (Punkte xs auf Höhe y, Zahlen in cm), Striche schräg wie im CAD */
    function masskette(xs, y, werte, c, g) {
      var d = 'M' + R(xs[0] - 2) + ' ' + y + 'H' + R(xs[xs.length - 1] + 2), s = '';
      xs.forEach(function (x) { d += 'M' + R(x - 1.2) + ' ' + R(y + 1.2) + 'l2.4 -2.4M' + R(x) + ' ' + R(y - 2.4) + 'v4.8'; });
      werte.forEach(function (w, i) { s += T((xs[i] + xs[i + 1]) / 2, y - 1.4, w, g || 4.6, { a: 'm', c: c }); });
      return P(c === 'tb' ? 'mass-b' : 'mass', d) + s;
    }
    function masskette_v(ys, x, werte, c, g) {
      var d = 'M' + x + ' ' + R(ys[0] - 2) + 'V' + R(ys[ys.length - 1] + 2), s = '';
      ys.forEach(function (y) { d += 'M' + R(x - 1.2) + ' ' + R(y + 1.2) + 'l2.4 -2.4M' + R(x - 2.4) + ' ' + R(y) + 'h4.8'; });
      werte.forEach(function (w, i) { s += T(x - 1.4, (ys[i] + ys[i + 1]) / 2, w, g || 4.6, { a: 'm', c: c, r: -90 }); });
      return P(c === 'tb' ? 'mass-b' : 'mass', d) + s;
    }

    /* ---------- Plankopf wie auf den eigenen Plänen ---------- */
    var LOGO = typeof MARK === 'string' ? MARK.replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '') : '';
    /* Logo Adera Partner GmbH wie das Original: Grundlinie endet vor dem Schriftzug, «PARTNER GmbH» als Pfad daneben (Koordinaten wie MARK) */
    var LOGO_PARTNER = LOGO ? LOGO.replace('346.22 62.91 346.22 67.73', '119.88 62.91 119.88 67.73') +
      '<path class="m-icon" d="m315.42 67.91c0 .81 .2 1.59 .79 2.17c.59 .58 1.37 .77 2.18 .77c.8 0 1.55-.21 2.11-.82c.58-.62 .76-1.47 .76-2.31c0-.76-.18-1.48-.74-2.02c-.56-.55-1.31-.73-2.08-.73c-.83 0-1.59 .22-2.19 .81c-.59 .58-.83 1.31-.83 2.13zm16.94-4.44l7.64 0l0-5.27l2.32 0l0 14.19l-2.32 0l0-6.88l-7.64 0l0 6.88l-2.29 0l0-14.19l2.29 0zm-16.87 .96c.29-.35 .65-.65 1.07-.89c.66-.36 1.41-.51 2.17-.51c1.32 0 2.52 .38 3.45 1.33c.94 .96 1.3 2.21 1.3 3.53c0 1.33-.38 2.56-1.32 3.52c-.95 .96-2.16 1.34-3.49 1.34c-.75 0-1.47-.16-2.14-.53c-.42-.23-.79-.53-1.11-.89l0 1.06l-2.04 0l0-14.99l2.11 0zm-21.99-.19c.31-.32 .67-.58 1.07-.78c.63-.31 1.31-.43 2.01-.43c.72 0 1.45 .13 2.08 .48c.48 .26 .86 .62 1.15 1.07c.36-.45 .8-.82 1.32-1.09c.63-.33 1.34-.46 2.05-.46c.96 0 1.92 .21 2.65 .87c.71 .63 .98 1.49 .98 2.42l0 6.07l-2.11 0l0-5.29c0-.6-.09-1.3-.51-1.77c-.41-.44-1.04-.55-1.62-.55c-.38 0-.76 .07-1.12 .22c-.32 .14-.62 .34-.85 .61c-.17 .2-.29 .44-.36 .7c-.11 .4-.12 .99-.12 1.41l0 4.67l-2.06 0l0-5.29c0-.6-.09-1.3-.52-1.77c-.41-.44-1.04-.55-1.61-.55c-.39 0-.77 .07-1.13 .22c-.34 .14-.63 .34-.86 .61c-.16 .2-.28 .42-.35 .67c-.11 .4-.11 1.03-.11 1.44l0 4.67l-2.06 0l0-9.05l2.08 0zm-11.1 2.53l-4.33 0l0-1.93l6.78 0l0 .69c0 2.04-.6 3.89-2.12 5.29c-1.58 1.45-3.65 1.93-5.75 1.93c-.7 0-1.41-.06-2.1-.21c-.64-.13-1.27-.33-1.85-.62c-1.25-.6-2.27-1.47-3.01-2.64c-.73-1.17-1.05-2.47-1.05-3.84c0-1.1 .18-2.19 .62-3.19c.44-.99 1.1-1.82 1.91-2.52c.74-.62 1.57-1.07 2.48-1.37c1-.33 2.05-.46 3.1-.46c1.34 0 2.69 .19 3.92 .73c1.12 .5 2.05 1.25 2.78 2.24l.14 .19l-1.92 1.39l-.14-.21c-.51-.76-1.15-1.38-1.96-1.79c-.86-.43-1.8-.59-2.75-.59c-1.57 0-3.01 .43-4.15 1.54c-1.13 1.09-1.59 2.48-1.59 4.04c0 1.51 .5 2.81 1.61 3.85c1.15 1.07 2.57 1.5 4.12 1.5c1.35 0 2.62-.32 3.68-1.19c.91-.74 1.42-1.69 1.58-2.83zm-39.02-6.7l0 4.1l1.14 0c.71 0 2.11-.04 2.71-.46c.5-.33 .62-.95 .62-1.51c0-.6-.12-1.28-.64-1.65c-.62-.44-1.97-.48-2.69-.48zm-76.32 0l0 4.1l1.14 0c.71 0 2.11-.04 2.71-.46c.5-.33 .62-.95 .62-1.51c0-.6-.12-1.28-.64-1.65c-.62-.44-1.97-.48-2.69-.48zm-17.14 2l-2.05 4.24l4.1 0zm-19.09 2.21l.68 0c.79 0 2.33-.04 3.02-.46c.54-.33 .69-.9 .69-1.51c0-.63-.15-1.27-.72-1.64c-.7-.44-2.18-.49-2.99-.49l-.68 0zm115.15 1.57l5.83 6.54l-2.96 0l-5.47-6.42l0 6.42l-2.26 0l0-14.19l3.83 0c.72 0 1.59 .01 2.3 .16c.48 .11 .94 .29 1.34 .57c.51 .35 .88 .82 1.13 1.37c.28 .59 .4 1.23 .4 1.88c0 1.06-.3 2.05-1.13 2.74c-.83 .69-1.96 .91-3.01 .93zm-20.29-5.67l0 3.45l6.24 0l0 1.99l-6.24 0l0 4.77l6.24 0l0 2l-8.53 0l0-14.19l8.53 0l0 1.98zm-14.27 8.1l0-10.08l2.21 0l0 15.06l-11.17-10.84l0 9.97l-2.21 0l0-15.06zm-25.92-8.04l-4.32 0l0-2.04l10.93 0l0 2.04l-4.29 0l0 12.15l-2.32 0zm-15.84 5.61l5.83 6.54l-2.96 0l-5.47-6.42l0 6.42l-2.26 0l0-14.19l3.83 0c.72 0 1.6 .01 2.3 .16c.48 .11 .94 .29 1.34 .57c.51 .35 .87 .82 1.13 1.37c.28 .59 .4 1.23 .4 1.88c0 1.06-.3 2.05-1.13 2.74c-.83 .69-1.96 .91-3.01 .93zm-16.9 2.34l-5.66 0l-1.98 4.2l-2.51 0l7.31-15.03l7.33 15.03l-2.51 0zm-21.93-1.95l0 6.15l-2.25 0l0-14.19l3.44 0c.8 0 1.74 .01 2.52 .17c.51 .1 1.02 .27 1.46 .55c.54 .34 .95 .81 1.23 1.38c.3 .6 .44 1.24 .44 1.91c0 .67-.14 1.32-.44 1.92c-.28 .57-.69 1.03-1.23 1.38c-.44 .28-.94 .46-1.45 .56c-.78 .16-1.73 .17-2.53 .17zm0 0"/>' : '';
    /* x, y oben links, Breite w. o.felder: drei Zeilen mit je zwei Feldern, o.art (Planart) mit o.artC (Farbe), o.zeilen: [Text, Art] mit Art
       'g' Geschoss (rot), 'b' blau gesperrt, 'bf' blau fett, 'l' leere Zeile. Gibt Markup und Höhe zurück. */
    function plankopf(x, y, w, o) {
      var f = w / 1328, hk = 240 * f, zf = 152 / 3, band = zf * f, xf = x + 885 * f, xm = x + 1095 * f, xa = x + 622 * f, s = '', d = '';
      s += P('cyan', rp(x, y, xf - x, band));
      d += rp(x, y, w, hk) + 'M' + R(xf) + ' ' + y + 'V' + R(y + hk) + 'M' + R(xa) + ' ' + R(y + band) + 'V' + R(y + hk) + 'M' + R(x) + ' ' + R(y + band) + 'H' + R(xf);
      /* drei gleich hohe Feldzeilen, die oberste so hoch wie das Farbband */
      d += 'M' + R(xm) + ' ' + y + 'V' + R(y + 152 * f) + 'M' + R(xf) + ' ' + R(y + zf * f) + 'H' + R(x + w) + 'M' + R(xf) + ' ' + R(y + 2 * zf * f) + 'H' + R(x + w) + 'M' + R(xf) + ' ' + R(y + 152 * f) + 'H' + R(x + w);
      var gf = 28 * f;
      o.felder.forEach(function (z, i) {
        var yb = y + (34 + i * zf) * f;
        /* zweites Feld schmaler zusammenziehen, wenn das Datum sonst an den Rahmen stösst */
        var k2 = Math.min(1, (x + w - xm - 22 * f) / br(z[1], gf));
        s += T(xf + 14 * f, yb, z[0], gf) + T(xm + 10 * f, yb, z[1], gf, { k: k2 });
        d += 'M' + R(xf + 8 * f) + ' ' + R(yb + 5 * f) + 'H' + R(xm - 14 * f) + 'M' + R(xm + 8 * f) + ' ' + R(yb + 5 * f) + 'H' + R(x + w - 8 * f);
      });
      s += T(xf + 14 * f, y + 218 * f, o.art, 46 * f, { k: 0.84, c: o.artC }) ;
      d += 'M' + R(xf + 8 * f) + ' ' + R(y + 228 * f) + 'H' + R(x + w - 8 * f);
      if (LOGO_PARTNER) s += '<svg class="logo" x="' + R(x + 40 * f) + '" y="' + R(y + 65 * f) + '" width="' + R(560 * f) + '" height="' + R(560 * f * 73.4 / 346.22) + '" viewBox="0 0 346.22 73.4">' + LOGO_PARTNER + '</svg>';
      s += T(x + 42 * f, y + 221 * f, 'Sanitär • Lüftung • Heizung • Planung', 27 * f, { k: 1.02 });
      ['Adera Partner GmbH', 'Industriestrasse 107', '8957 Spreitenbach', '', 'info@aderapartner.ch', '+41 56 402 10 00'].forEach(function (z, i) {
        if (z) s += T(x + 650 * f, y + (100 + i * 22) * f, z, 19 * f);
      });
      var yz = y + hk, zh = 65 * f;
      o.zeilen.forEach(function (z) {
        /* Grundlinie so hoch, dass Unterlängen (g, p, …) nicht auf der Schreiblinie liegen */
        var t = z[0], a = z[1], yb = yz + 44 * f;
        if (a === 'g') s += T(x + 12 * f, yb, t, 44 * f, { k: 0.84, c: 'tr' });
        else if (a === 'b') s += T(x + 12 * f, yb, t, 38 * f, { k: 1.1, c: 'tb' });
        else if (a === 'bf') s += T(x + 12 * f, yb, t, 36 * f, { k: 1.12, b: 1, c: 'tb' });
        d += 'M' + R(x + 12 * f) + ' ' + R(yb + 10 * f) + 'H' + R(x + w - 12 * f) + 'M' + R(x) + ' ' + R(yz + zh) + 'H' + R(x + w);
        yz += zh;
      });
      d += 'M' + R(x) + ' ' + R(y + hk) + 'V' + R(yz) + 'M' + R(x + w) + ' ' + R(y + hk) + 'V' + R(yz);
      return { s: P('tab', d) + s, h: yz - y };
    }

    /* ---------- «HAUSTECHNIK LEGENDE»: Bezeichnung Medium und Lagen Haustechnik ---------- */
    var MEDIEN = [['ZUL', 'zul', 'Zuluft'], ['ABL', 'abl', 'Abluft'], ['AUL', 'aul', 'Aussenluft'], ['FOL', 'fol', 'Fortluft'], ['UML', 'uml', 'Umluft'],
      ['HVL', 'hvl', 'Heizung VL'], ['HRL', 'hrl', 'Heizung RL'], ['ELT', 'elt', 'Elektrotrasse'],
      ['WAR', 'war', 'Regenabwasser'], ['WAS', 'was', 'Schmutzabwasser'], ['PWC', 'pwcn', 'Trinkwasser kalt, Netzdruck'], ['PWC', 'pwc', 'Trinkwasser kalt, red. Druck'],
      ['PWH', 'pwh', 'Trinkwasser warm'], ['PWH-C', 'pwhc', 'Trinkwasser warm, Zirkulation'], ['NPW', 'npw', 'Nichttrinkwasser'], ['GER', 'ger', 'Erdgas']];
    var LUFT = { zul: 1, abl: 1, aul: 1, fol: 1, uml: 1 };
    function flagge(x, y, code, g) {
      var w = br(code, g) + g * 0.5, h = g * 1.15;
      return P('fl', 'M' + R(x) + ' ' + R(y - h / 2) + 'h' + R(w) + 'l' + R(h * 0.45) + ' ' + R(h / 2) + 'l' + R(-h * 0.45) + ' ' + R(h / 2) + 'h' + R(-w) + 'z') + T(x + g * 0.25, y + g * 0.36, code, g);
    }
    function linienmuster(m, x, y, l) {
      if (LUFT[m]) return P('m-' + m + ' lm', 'M' + x + ' ' + R(y - 1.3) + 'h' + l + 'M' + x + ' ' + R(y + 1.3) + 'h' + l) + P('mitte', 'M' + x + ' ' + y + 'h' + R(l - 1)) +
        P('sy-l', 'M' + R(x + l) + ' ' + R(y - 1.3) + 'a.65 .65 0 0 1 0 1.3a.65 .65 0 0 0 0 1.3');
      var s = P('m-' + m + ' lm', 'M' + x + ' ' + y + 'h' + l);
      if (m === 'elt') s += P('m-elt-z', 'M' + R(x + l * 0.45) + ' ' + R(y + 1.6) + 'l.9 -1.6h-.9l.9 -1.6');
      return s + P('sy-l', 'M' + R(x + l - 0.6) + ' ' + R(y + 1.6) + 'l1.2 -3.2');
    }
    /* x, y oben links, Breite w, Höhe h */
    function htLegende(x, y, w, h) {
      var s = '', d = rp(x, y, w, h), g = w / 120, t1 = y + 6.2 * g, t2 = t1 + 6.6 * g, xl = x + w * 0.67;
      s += T(x + 2 * g, y + 4.6 * g, 'HAUSTECHNIK LEGENDE', 3.6 * g, { k: 1.2 });
      d += 'M' + x + ' ' + R(t1) + 'H' + R(x + w) + 'M' + x + ' ' + R(t2) + 'H' + R(x + w) + 'M' + R(xl) + ' ' + R(t1) + 'V' + R(y + h);
      s += T(x + 2 * g, t2 - 1.7 * g, 'Bezeichnung Medium', 3.4 * g, { k: 1.18 }) + T(xl + 1.6 * g, t2 - 1.7 * g, 'Lagen Haustechnik', 3.4 * g, { k: 1.18 });
      var zh = (y + h - t2 - 2 * g) / 8, gs = 2.15 * g;
      MEDIEN.forEach(function (m, i) {
        var sp = i < 8 ? 0 : 1, yy = t2 + 2 * g + (i % 8 + 0.5) * zh, x0 = x + 1.6 * g + sp * 30 * g;
        s += flagge(x0, yy, m[0], gs) + linienmuster(m[1], x0 + (m[0].length > 3 ? 8.4 : 6.6) * g, yy, 6.4 * g) + T(x0 + (m[0].length > 3 ? 16.4 : 14.6) * g, yy + 0.8 * g, m[2], gs, { k: 1.05 });
      });
      /* Lagen: Decke mit Netz, Leitungen hängend, Höhenmasse ab UK Decke */
      var xd = xl + 2 * g, yd = t2 + 3 * g, wd = w - (xl - x) - 4 * g;
      s += P('tab', 'M' + R(xd) + ' ' + R(yd) + 'h' + R(wd)) + P('w-netz', schraffur(xd, yd - 1.6 * g, xd + wd, yd, 1.6 * g, true));
      var lg = '';
      for (var k = 0; k < 4; k++) {
        var yk = yd + (4 + k * 4.4) * g;
        lg += 'M' + R(xd + 2.4 * g) + ' ' + R(yk) + 'h' + R(5.2 * g) + 'M' + R(xd + 5 * g) + ' ' + R(yk - 1.4 * g) + 'v' + R(2.8 * g);
        s += C('sy', xd + 5 * g, yk, 1.4 * g) + C('sy', xd + 5 * g, yk, 0.7 * g);
        lg += 'M' + R(xd + 15 * g) + ' ' + R(yk) + 'h' + R(6 * g);
        for (var j = 0; j <= k; j++) lg += 'M' + R(xd + 16.6 * g + j * 1.1 * g) + ' ' + R(yk + 1 * g) + 'l' + R(1.2 * g) + ' ' + R(-2 * g);
      }
      lg += 'M' + R(xd + 8 * g) + ' ' + R(yd) + 'V' + R(yd + 17.2 * g);
      s += P('sy-l', lg) + C('sy-v', xd + 8 * g, yd, 0.5 * g);
      s += T(xd, y + h - 6 * g, 'Höhenmasse ab UK Decke', 2.1 * g) + T(xd, y + h - 3.4 * g, 'bis Achse der Leitungen [cm]', 2.1 * g);
      return P('tab', d) + s;
    }

    /* ---------- Legende Sanitär Symbole gemäss SIA 410 ---------- */
    function symLegende(x, y, w, h) {
      var s = '', g = w / 236, yt = y + 9 * g, d = 'M' + x + ' ' + R(yt + 2.4 * g) + 'H' + R(x + w);
      s += T(x + 2 * g, yt, 'Legende Sanitär Symbole gemäss SIA 410', 6.4 * g, { k: 1.12, c: 'tb' });
      var a = 2.6 * g, zh = (h - 14 * g) / 10, cw = w / 3, gt = 3.6 * g;
      var SY = [
        ['Absperrventil', function (x, y) { return absperr(x, y, 'v', a); }],
        ['Strangregulierventil', function (x, y) { return strangreg(x, y, 'v', a); }],
        ['Schieber', function (x, y) { return schieber(x, y, 'v', a); }],
        ['Kugelhahn', function (x, y) { return kugelhahn(x, y, 'v', a); }],
        ['Eck-Absperrorgan', function (x, y) { return P('sy', 'M' + R(x - a) + ' ' + R(y - a * 0.8) + 'V' + R(y + a * 0.8) + 'L' + x + ' ' + y + 'Z M' + R(x - a * 0.8) + ' ' + R(y + a) + 'H' + R(x + a * 0.8) + 'L' + x + ' ' + y + 'Z'); }],
        ['Dreiweg-Absperrorgan', function (x, y) { return P('sy', fliege(x, y, 'h', a) + 'M' + R(x - a * 0.8) + ' ' + R(y + a) + 'H' + R(x + a * 0.8) + 'L' + x + ' ' + y + 'Z'); }],
        ['Rückschlagventil', function (x, y) { return rueckschlag(x - a * 0.4, y, 'v', -1, a); }],
        ['Systemtrenngerät', function (x, y) { return P('sy', rp(x - a * 0.7, y - a * 0.6, a * 1.4, a * 1.2) + fliege(x - a * 1.7, y, 'h', a * 0.6) + fliege(x + a * 1.7, y, 'h', a * 0.6)) + C('sy-v', x + a * 1.7, y, a * 0.25); }],
        ['Sicherheitsventil mit Federbelastung', function (x, y) { return siv(x, y + a * 0.3, a); }],
        ['Batterieventil mit Entleerung', function (x, y) { return absperr(x, y, 'v', a) + C('sy', x + a * 1.1, y - a * 0.9, a * 0.35); }],
        ['Absperrklappe', function (x, y) { return P('sy', rp(x - a * 1.4, y - a * 0.55, a * 2.8, a * 1.1)) + P('sy-l', 'M' + R(x - a * 1.4) + ' ' + R(y - a * 0.55) + 'L' + R(x + a * 1.4) + ' ' + R(y + a * 0.55)) + C('sy-v', x, y, a * 0.3); }],
        ['Rückschlagklappe', function (x, y) { return P('sy', rp(x - a * 1.4, y - a * 0.55, a * 2.8, a * 1.1)) + P('sy-l', 'M' + x + ' ' + R(y - a * 0.55) + 'V' + R(y + a * 0.2)) + C('sy-v', x, y - a * 0.55, a * 0.3); }],
        ['Drosselklappe', function (x, y) { return P('sy', rp(x - a * 1.4, y - a * 0.55, a * 2.8, a * 1.1)) + P('sy-l', 'M' + R(x - a * 1.4) + ' ' + R(y - a * 0.3) + 'L' + R(x + a * 1.4) + ' ' + R(y + a * 0.4)) + C('sy-v', x, y, a * 0.3); }],
        ['Be- und Entlüfter', function (x, y) { return P('sy-l', 'M' + x + ' ' + R(y + a) + 'V' + R(y - a) + 'l' + R(-a * 0.4) + ' ' + R(a * 0.5) + 'M' + x + ' ' + R(y - a) + 'l' + R(a * 0.4) + ' ' + R(a * 0.5)); }],
        ['Trichter', function (x, y) { return P('sy-l', 'M' + x + ' ' + R(y + a) + 'V' + y + 'L' + R(x - a * 0.7) + ' ' + R(y - a * 0.8) + 'M' + x + ' ' + y + 'L' + R(x + a * 0.7) + ' ' + R(y - a * 0.8)); }],
        ['Schauglas', function (x, y) { return P('sy', 'M' + x + ' ' + R(y - a) + 'L' + R(x + a) + ' ' + y + 'L' + x + ' ' + R(y + a) + 'L' + R(x - a) + ' ' + y + 'Z'); }],
        ['Filter (Schmutzfänger)', function (x, y) { return kasten(x, y, 'h', 'filter', a * 1.1); }],
        ['Pumpe', function (x, y) { return pumpe(x, y, 'l', a * 1.05); }],
        ['Wasserzähler', function (x, y) { return kasten(x, y, 'h', 'wz', a * 1.1); }],
        ['Druckreduzierventil', function (x, y) { return kasten(x, y, 'h', 'drv', a * 1.1); }],
        ['Auslaufventil (Schlauchventil)', function (x, y) { return auslauf(x, y + a * 0.3, a * 0.8); }],
        ['Entleerhahnen', function (x, y) { return P('sy', fliege(x, y, 'h', a * 0.8)) + P('sy-l', 'M' + R(x - a * 1.8) + ' ' + y + 'H' + R(x - a * 0.8) + 'M' + R(x + a * 0.8) + ' ' + R(y - a * 0.5) + 'h' + R(a * 0.5) + 'v' + R(a)); }],
        ['Magnetventil', function (x, y) { return absperr(x, y + a * 0.4, 'h', a * 0.9) + P('sy', rp(x - a * 0.55, y - a * 1.5, a * 1.1, a * 0.9)) + P('sy-l', 'M' + x + ' ' + R(y - a * 0.6) + 'V' + R(y + a * 0.4)); }],
        ['Fixpunkt', function (x, y) { return P('sy-l', 'M' + R(x - a * 1.5) + ' ' + y + 'H' + R(x + a * 1.5)) + C('sy-v', x, y, a * 0.55); }],
        ['Zeitschaltuhr', function (x, y) { return P('sy', rp(x - a * 0.8, y - a * 0.8, a * 1.6, a * 1.6)) + C('sy', x, y, a * 0.55) + P('sy-l', 'M' + x + ' ' + R(y - a * 0.4) + 'V' + y + 'h' + R(a * 0.3)); }],
        ['Messfühler Temperatur', function (x, y) { return P('sy-l', 'M' + R(x - a * 0.6) + ' ' + y + 'H' + R(x + a * 1.6)) + C('sy-v', x - a * 0.9, y, a * 0.45); }],
        ['Messfühler Durchfluss', function (x, y) { return P('sy-l', 'M' + R(x - a * 0.3) + ' ' + y + 'H' + R(x + a * 1.6)) + P('sy', 'M' + R(x - a * 1.3) + ' ' + y + 'l' + R(a * 0.5) + ' ' + R(-a * 0.5) + 'l' + R(a * 0.5) + ' ' + R(a * 0.5) + 'l' + R(-a * 0.5) + ' ' + R(a * 0.5) + 'z'); }],
        ['Muffenverbindung', function (x, y) { return P('sy-l', 'M' + R(x - a * 1.5) + ' ' + y + 'H' + R(x + a * 1.5) + 'M' + R(x + a * 0.2) + ' ' + R(y - a * 0.5) + 'h' + R(-a * 0.4) + 'v' + R(a) + 'h' + R(a * 0.4)); }],
        ['Flanschverbindung', function (x, y) { return P('sy-l', 'M' + R(x - a * 1.5) + ' ' + y + 'H' + R(x + a * 1.5) + 'M' + R(x - a * 0.2) + ' ' + R(y - a * 0.6) + 'v' + R(a * 1.2) + 'M' + R(x + a * 0.2) + ' ' + R(y - a * 0.6) + 'v' + R(a * 1.2)); }],
        ['Verschraubung', function (x, y) { return P('sy-l', 'M' + R(x - a * 1.5) + ' ' + y + 'H' + R(x + a * 1.5) + 'M' + R(x - a * 0.3) + ' ' + R(y - a * 0.4) + 'v' + R(a * 0.8) + 'M' + x + ' ' + R(y - a * 0.75) + 'v' + R(a * 1.5) + 'M' + R(x + a * 0.3) + ' ' + R(y - a * 0.4) + 'v' + R(a * 0.8)); }]
      ];
      SY.forEach(function (e, i) {
        var sp = Math.floor(i / 10), z = i % 10, xs = x + sp * cw + 9 * g, ys = yt + 4.4 * g + (z + 0.5) * zh;
        s += e[1](xs, ys) + T(xs + 9 * g, ys + 1.3 * g, e[0], gt, { k: 0.98 });
      });
      return P('tab', d) + s;
    }

    /* ---------- Legende Sanitär Kennzeichnung gemäss SIA 410 ---------- */
    function kennLegende(x, y, w, h) {
      var s = '', g = w / 236, d = '', yt = y + 9 * g;
      s += T(x + 2 * g, yt, 'Legende Sanitär Kennzeichnung gemäss SIA 410', 6.4 * g, { k: 1.12, c: 'tb' });
      var y1 = yt + 2.6 * g, y2 = y1 + 8 * g, gt = 3.4 * g, cw = w / 3;
      d += 'M' + x + ' ' + R(y1) + 'H' + R(x + w) + 'M' + x + ' ' + R(y2) + 'H' + R(x + w);
      for (var k = 0; k < 3; k++) s += T(x + k * cw + 2 * g, y2 - 2.6 * g, 'Abkürzung', gt * 0.9) + T(x + k * cw + 24 * g, y2 - 2.6 * g, 'Bezeichnung', gt * 0.9);
      var KZ = [['WKR', 'pwc', 'Kaltwasser red. Druck'], ['WKN', 'pwcn', 'Kaltwasser Netzdruck'], ['WWV', 'pwh', 'Warmwasser VL'],
        ['WWR', 'pwhc', 'Warmwasser RL'], ['WAS', 'was', 'Schmutzabwasser'], ['WAO', 'was', 'Ölhaltiges Abwasser'],
        ['WAS-R', 'was', 'Verschm. Regenabwasser'], ['WAR', 'war', 'Regenabwasser'], ['GER', 'ger', 'Erdgas']];
      var zh = 9 * g;
      KZ.forEach(function (e, i) {
        var sp = Math.floor(i / 3), z = i % 3, x0 = x + sp * cw + 2 * g, yy = y2 + (z + 0.62) * zh;
        var bw = br(e[0], gt) + 2.4 * g;
        s += P('m-' + e[1] + ' kz', 'M' + R(x0) + ' ' + R(yy) + 'h' + R(2.6 * g) + 'M' + R(x0 + 2.6 * g + bw) + ' ' + R(yy) + 'h' + R(2.6 * g));
        s += P('kzb m-' + e[1], rp(x0 + 2.6 * g, yy - 2.9 * g, bw, 5.8 * g)) + T(x0 + 3.8 * g, yy + 1.2 * g, e[0], gt);
        s += T(x + sp * cw + 24 * g, yy + 1.2 * g, e[2], gt, { k: 0.96 });
      });
      var y3 = y2 + 3 * zh + 1.5 * g, y4 = y3 + 7 * g;
      d += 'M' + x + ' ' + R(y3) + 'H' + R(x + w) + 'M' + x + ' ' + R(y4) + 'H' + R(x + w) + 'M' + R(x + w * 0.36) + ' ' + R(y3) + 'V' + R(y + h) + 'M' + R(x + w * 0.72) + ' ' + R(y3) + 'V' + R(y + h);
      s += T(x + 2 * g, y4 - 2.2 * g, 'Abkürzung', gt * 0.9) + T(x + 19 * g, y4 - 2.2 * g, 'Werkstoffbezeichnung', gt * 0.9) +
        T(x + w * 0.36 + 2 * g, y4 - 2.2 * g, 'Dämmungen', gt * 0.9) + T(x + w * 0.36 + 31 * g, y4 - 2.2 * g, 'Dämmstärke', gt * 0.9) +
        T(x + w * 0.72 + 2 * g, y4 - 2.2 * g, 'Abkürzung', gt * 0.9) + T(x + w * 0.72 + 18 * g, y4 - 2.2 * g, 'Bezeichnung', gt * 0.9);
      var WS = [['PE', 'Polyethylen PN10', 'PIR-Schalen (KW)', 'bis Ø 42 (30 mm)', 'DU', 'Schmutzwasserwert'],
        ['PE-S', 'Polyethylen schallgedämmt', 'Mineralwolle (WW)', 'bis Ø 42 (40 mm)', 'LU', 'Belastungswert'],
        ['CNS', 'Chrom-Nickel-Stahl 1.4401', 'Kautschuk', 'nach Vorschrift', 'b.n.o', 'Bogen nach oben'],
        ['PE-X', 'Polyethylen vernetzt', '', '', 'b.n.u', 'Bogen nach unten']];
      var zh2 = (y + h - y4) / 4;
      WS.forEach(function (e, i) {
        var yy = y4 + (i + 0.66) * zh2;
        s += T(x + 2 * g, yy, e[0], gt) + T(x + 19 * g, yy, e[1], gt, { k: 0.92 });
        if (e[2]) s += T(x + w * 0.36 + 2 * g, yy, e[2], gt, { k: 0.92 }) + T(x + w * 0.36 + 31 * g, yy, e[3], gt, { k: 0.92 });
        s += T(x + w * 0.72 + 2 * g, yy, e[4], gt) + T(x + w * 0.72 + 18 * g, yy, e[5], gt, { k: 0.92 });
        if (i) d += 'M' + x + ' ' + R(y4 + i * zh2) + 'H' + R(x + w);
      });
      /* Tabelle unten abschliessen (Trennlinie zur Symbol-Legende) */
      d += 'M' + x + ' ' + R(y + h) + 'H' + R(x + w);
      return P('tab', d) + s;
    }

    /* Wände Untergeschoss in cm ab Aussenkante Nordwest: Beton und Mauerwerk (für A-01 und E-01) */
    var UG_BET = [[0, 0, 2000, 30], [0, 1370, 2000, 1400], [0, 30, 30, 1370], [1970, 30, 2000, 1370],
      [760, 30, 785, 645], [1215, 30, 1240, 645], [785, 620, 900, 645], [1000, 620, 1215, 645], [1030, 30, 1045, 250], [1045, 235, 1215, 250],
      [30, 780, 600, 805], [700, 780, 785, 805], [760, 805, 785, 1370], [785, 780, 950, 805], [1050, 780, 1215, 805],
      [1215, 780, 1300, 805], [1400, 780, 1970, 805], [1215, 805, 1240, 1370]];
    var UG_MAU = [[380, 30, 392, 608], [30, 608, 290, 620], [370, 608, 560, 620], [640, 608, 760, 620], [1600, 30, 1612, 608], [1240, 608, 1360, 620],
      [1440, 608, 1680, 620], [1760, 608, 1970, 620], [648, 508, 760, 520], [648, 520, 660, 608], [1240, 508, 1352, 520], [1340, 520, 1352, 608]];

    /* ================= A-01: Ausführungsplan Untergeschoss, Massstab 1:50 ================= */
    function ausfuehrung() {
      var X0 = 102, Y0 = 58;
      var gx = function (cm) { return R(X0 + cm / 5); }, gy = function (cm) { return R(Y0 + cm / 5); };
      var pt = function (p) { return [X0 + p[0] / 5, Y0 + p[1] / 5]; };
      var arch = '', netz = '', mauer = '', s = '';
      /* Beton (Netz-Schraffur) und Mauerwerk (grau), Masse in cm ab Aussenkante */
      var BET = UG_BET, MAU = UG_MAU;
      BET.forEach(function (r) { arch += rp(gx(r[0]), gy(r[1]), (r[2] - r[0]) / 5, (r[3] - r[1]) / 5); netz += schraffur(X0 + r[0] / 5, Y0 + r[1] / 5, X0 + r[2] / 5, Y0 + r[3] / 5, 2.6, true); });
      MAU.forEach(function (r) { mauer += rp(gx(r[0]), gy(r[1]), (r[2] - r[0]) / 5, (r[3] - r[1]) / 5); });
      /* Türen: Anschlag (cm), Breite (Vorzeichen = Richtung), Aufschlag nach oben (−1) oder unten (1) */
      var tueren = '';
      [[290, 608, 80, -1], [560, 608, 80, -1], [1440, 608, -80, -1], [1760, 608, -80, -1], [900, 645, 100, 1], [700, 805, -100, 1], [950, 805, 100, 1], [1300, 805, 100, 1]]
        .forEach(function (t) {
          var x = X0 + t[0] / 5, y = Y0 + t[1] / 5, b = t[2] / 5, a = Math.abs(b) * t[3];
          tueren += 'M' + R(x) + ' ' + R(y) + 'v' + R(a) + 'A' + R(Math.abs(b)) + ' ' + R(Math.abs(b)) + ' 0 0 ' + ((b > 0) === (t[3] > 0) ? 0 : 1) + ' ' + R(x + b) + ' ' + R(y);
        });
      /* Treppe: zwei Läufe mit Podest, Stufen nummeriert, Pfeil, Schnittlinie; Lift mit Kreuz */
      var tr = '', stufen = '';
      for (var i = 0; i <= 11; i++) {
        var ys = gy(590 - i * 24);
        tr += 'M' + gx(800) + ' ' + ys + 'H' + gx(910) + 'M' + gx(925) + ' ' + ys + 'H' + gx(1030);
        if (i < 11) { stufen += T(gx(806), +ys - 1.2, String(i + 1), 2.6, { c: 'tz' }) + T(gx(1024), +ys - 1.2, String(22 - i), 2.6, { c: 'tz', a: 'e' }); }
      }
      tr += 'M' + gx(910) + ' ' + gy(326) + 'V' + gy(590) + 'M' + gx(925) + ' ' + gy(326) + 'V' + gy(590) + 'M' + gx(800) + ' ' + gy(110) + 'H' + gx(1030);
      tr += 'M' + gx(855) + ' ' + gy(580) + 'V' + gy(250) + 'H' + gx(978) + 'V' + gy(470) + 'M' + gx(978) + ' ' + gy(470) + 'l-1.2 -2.6M' + gx(978) + ' ' + gy(470) + 'l1.2 -2.6';
      tr += 'M' + gx(925) + ' ' + gy(520) + 'L' + gx(1000) + ' ' + gy(484.3) + 'M' + gx(1045) + ' ' + gy(30) + 'L' + gx(1215) + ' ' + gy(235) + 'M' + gx(1215) + ' ' + gy(30) + 'L' + gx(1045) + ' ' + gy(235);
      s += G(0.02, P('w-mauer', mauer) + P('w-netz', netz) + P('w-beton', arch) + P('w-linie', tueren + tr) + stufen +
        T(gx(205), gy(200), 'Keller 1', 4.4, { c: 'tz', a: 'm' }) + T(gx(520), gy(200), 'Keller 2', 4.4, { c: 'tz', a: 'm' }) + T(gx(1420), gy(200), 'Keller 3', 4.4, { c: 'tz', a: 'm' }) +
        T(gx(1790), gy(200), 'Keller 4', 4.4, { c: 'tz', a: 'm' }) + T(gx(1130), gy(300), 'Lift', 4.4, { c: 'tz', a: 'm' }) + T(gx(1640), gy(720), 'Korridor', 4.4, { c: 'tz', a: 'm' }) +
        T(gx(50), gy(1240), 'Technik', 4.4, { c: 'tz' }) + T(gx(1000), gy(960), 'Veloraum', 4.4, { c: 'tz', a: 'm' }) + T(gx(1760), gy(1335), 'Waschraum', 4.4, { c: 'tz', a: 'm' }) +
        T(gx(50), gy(1265), 'OK FB -2.80', 3, { c: 'tz' }) + T(gx(1262), gy(1262), 'OK FB -2.80', 3, { c: 'tz' }) + T(gx(1430), gy(668), 'OK FB -2.80', 3, { c: 'tz' }));
      /* Lichtschächte der Wärmepumpe (Ansaugung, Ausblas), Wanddurchbrüche, Trennwand gegen Luftkurzschluss */
      var ls = rp(gx(280), gy(1400), 37, 21) + rp(gx(520), gy(1400), 37, 21);
      s += G(0.05, P('w-linie', ls) + P('wd', rp(gx(300), gy(1370), 25, 6) + rp(gx(535), gy(1370), 25, 6)) +
        P('pfeil-u', 'M' + gx(362) + ' ' + gy(1495) + 'v-11h-4l7 -7l7 7h-4v11z M' + gx(597) + ' ' + gy(1405) + 'v11h-4l7 7l7 -7h-4v-11z') +
        P('rot-l', 'M' + gx(482) + ' ' + gy(1400) + 'V' + gy(1500)) + T(gx(482), gy(1560), 'Wand im EG, um Luftkurzschluss zu vermeiden', 3.2, { c: 'tr', a: 'm', k: 0.9 }) +
        masskette([+gx(280), +gx(465)], +gy(1535), ['185'], 'tb', 4.2) + masskette([+gx(520), +gx(705)], +gy(1535), ['185'], 'tb', 4.2) +
        masskette_v([+gy(1400), +gy(1505)], +gx(736), ['105'], 'tb', 4.2));
      /* Technik: Wärmepumpe innen aufgestellt auf Sockel mit Luftkanälen, Wartungsbereich */
      var sockel = 'M' + gx(290) + ' ' + gy(1370) + 'V' + gy(1265) + 'a5 5 0 0 1 5 -5H' + R(+gx(670) - 5) + 'a5 5 0 0 1 5 5V' + gy(1370) + 'Z';
      s += G(0.1, P('sockel', sockel) + P('w-netz', schraffur(+gx(290), +gy(1240), +gx(670), +gy(1370), 2.4, true)) +
        P('geraet', rp(gx(410), gy(1150), 30, 20)) + T(gx(485), gy(1188), 'WP', 5, { b: 1, a: 'm' }) + T(gx(485), gy(1222), 'innen aufgestellt', 2.8, { a: 'm' }) +
        T(gx(572), gy(1170), '80 cm für', 2.6, { c: 'tr' }) + T(gx(572), gy(1188), 'Wartungsarbeiten', 2.6, { c: 'tr' }) +
        T(gx(400), gy(1190), '50 cm für', 2.6, { c: 'tr', a: 'e' }) + T(gx(400), gy(1208), 'Wartungsarbeiten', 2.6, { c: 'tr', a: 'e' }), 'clip-sockel');
      /* Speicher in der Draufsicht: Wassererwärmer und Pufferspeicher mit Dämmung (strichpunktiert) */
      s += G(0.15, C('geraet', gx(300), gy(990), 8) + C('iso', gx(300), gy(990), 10) + C('geraet', gx(520), gy(990), 7) + C('iso', gx(520), gy(990), 9) +
        steig('pwc', +gx(285), +gy(1020), 1.3) + steig('pwh', +gx(300), +gy(965), 1.3) + steig('pwhc', +gx(318), +gy(975), 1.3) + steig('hvl', +gx(312), +gy(1008), 1.3) + steig('hrl', +gx(290), +gy(1005), 1.3) +
        steig('hvl', +gx(505), +gy(975), 1.3) + steig('hrl', +gx(535), +gy(975), 1.3) + steig('hvl', +gx(520), +gy(1022), 1.3) + steig('hrl', +gx(535), +gy(1010), 1.3));
      /* Heizgruppe Fussbodenheizung */
      s += G(0.15, P('geraet', rp(gx(610), gy(1000), 18, 8)) + pumpe(+gx(632), +gy(1020), 'u', 2) + pumpe(+gx(668), +gy(1020), 'u', 2));
      /* Verteilbatterie an der Wand (gestrichelter Rahmen): Absperrung, Rückflussverhinderer, Wasserzähler, Filter, Gartenleitung, Druckreduzierventil, Abgänge */
      var vb = '';
      vb += P('vb', rp(gx(60), gy(822), 56, 11.2));
      vb += absperr(+gx(80), +gy(850), 'h', 2.2) + kasten(+gx(105), +gy(850), 'h', 'rfv', 2.4) + kasten(+gx(135), +gy(850), 'h', 'wz', 2.4) +
        kasten(+gx(165), +gy(850), 'h', 'filter', 2.4) + kasten(+gx(215), +gy(850), 'h', 'drv', 2.4);
      s += L('pwcn', pl([pt([-150, 850]), pt([60, 850])]) + 'H' + gx(205), 0.25) + L('pwc', 'M' + gx(221) + ' ' + gy(850) + 'H' + gx(315), 0.35);
      s += G(0.25, vb + steig('pwcn', +gx(190), +gy(850), 1.4) + steig('pwc', +gx(245), +gy(850), 1.4) + steig('pwc', +gx(275), +gy(850), 1.4) + steig('pwc', +gx(305), +gy(850), 1.4));
      /* Leitungen im Technikraum zu den Geräten */
      s += L('pwc', pl([pt([275, 850]), pt([275, 960]), pt([285, 960]), pt([285, 1020])]), 0.4);
      s += L('hvl', pl([pt([440, 1150]), pt([440, 1060]), pt([505, 1060]), pt([505, 975])]), 0.4) + L('hrl', pl([pt([470, 1150]), pt([470, 1080]), pt([535, 1080]), pt([535, 1010])]), 0.45);
      s += L('hvl', pl([pt([420, 1150]), pt([420, 1045]), pt([312, 1045]), pt([312, 1008])]), 0.45) + L('hrl', pl([pt([400, 1150]), pt([400, 1030]), pt([290, 1030]), pt([290, 1005])]), 0.5);
      s += L('hvl', pl([pt([520, 1022]), pt([520, 1040]), pt([632, 1040]), pt([632, 1020])]), 0.5) + L('hrl', pl([pt([535, 975]), pt([535, 960]), pt([668, 960]), pt([668, 1000])]), 0.55);
      /* Bündel vom Technikraum zu den zwei Steigzonen: KW, WW, Zirkulation, Heizung VL und RL (Abstand 15 cm) */
      var MED = [['pwc', -6], ['pwh', -3], ['pwhc', 0], ['hvl', 3], ['hrl', 6]];
      var A = [[710, 905], [710, 560]].map(pt), B = [[710, 905], [710, 700], [1290, 700], [1290, 560]].map(pt);
      MED.forEach(function (m, i) {
        var a = versatz(A, m[1]), b = versatz(B, m[1]).slice(1);
        s += L(m[0], pl(a), 0.6 + i * 0.05) + L(m[0], pl(b), 0.8 + i * 0.05) + C('knoten m-' + m[0], b[0][0], b[0][1], 0.75);
        s += steig(m[0], a[1][0], a[1][1] - 1) + steig(m[0], b[2][0], b[2][1] - 1);
      });
      /* Anschlüsse der Geräte an das Bündel */
      var ax = function (o) { return 710 + o * 5; };
      s += L('pwc', pl([pt([305, 850]), pt([305, 880]), pt([ax(-6), 880]), pt([ax(-6), 905])]), 0.55);
      s += L('pwh', pl([pt([300, 965]), pt([300, 925]), pt([ax(-3), 925]), pt([ax(-3), 905])]), 0.55) + L('pwhc', pl([pt([318, 975]), pt([340, 975]), pt([340, 940]), pt([ax(0), 940]), pt([ax(0), 905])]), 0.55);
      s += L('hvl', pl([pt([668, 1000]), pt([668, 985]), pt([ax(3), 985]), pt([ax(3), 905])]), 0.6) + L('hrl', pl([pt([632, 1000]), pt([632, 970]), pt([ax(6), 970]), pt([ax(6), 905])]), 0.6);
      /* Steigzonen: Rahmen um die Steigleitungen, Fallleitung (rot) */
      s += G(0.9, P('sz', rp(+gx(678) - 1, +gy(560) - 3.6, 15.2, 5.2) + rp(+gx(1258) - 1, +gy(560) - 3.6, 15.2, 5.2)) + C('fall', gx(710), gy(540), 2.2) + C('fall', gx(1290), gy(540), 2.2));
      /* Waschraum: Pex-Verteiler mit Zähler, Waschtürme, Waschtrog, Bodenabläufe */
      s += L('pwc d', pl([pt([1390, 700 - 30]), pt([1390, 1010]), pt([1275, 1010])]), 1.0) + L('pwh d', pl([pt([1405, 700 - 15]), pt([1405, 1030]), pt([1275, 1030])]), 1.05);
      s += G(1.0, C('knoten m-pwc', gx(1390), gy(670), 0.6) + C('knoten m-pwh', gx(1405), gy(685), 0.6) + P('verteiler', rp(gx(1248), gy(990), 5.4, 16)) +
        kasten(+gx(1262), +gy(1010), 'v', 'wz', 1.6) + kasten(+gx(1262), +gy(1050), 'v', 'drv', 1.6));
      s += L('pwc d', pl([pt([1275, 1050]), pt([1850, 1050]), pt([1850, 890]), pt([1868, 890])]) + pl([pt([1850, 1010]), pt([1868, 1010])]) + pl([pt([1275, 1065]), pt([1600, 1065]), pt([1600, 1300])]), 1.1);
      s += L('pwh d', pl([pt([1275, 1080]), pt([1625, 1080]), pt([1625, 1300])]), 1.15);
      s += G(1.1, P('wm', rp(gx(1880), gy(860), 12, 12) + rp(gx(1880), gy(980), 12, 12)) + T(gx(1910), gy(895), 'WM', 2.6, { c: 'tz', a: 'm' }) + T(gx(1910), gy(915), 'TU', 2.6, { c: 'tz', a: 'm' }) +
        T(gx(1910), gy(1015), 'WM', 2.6, { c: 'tz', a: 'm' }) + T(gx(1910), gy(1035), 'TU', 2.6, { c: 'tz', a: 'm' }) +
        absperr(+gx(1868), +gy(890), 'h', 1.4) + absperr(+gx(1868), +gy(1010), 'h', 1.4) +
        P('geraet', rp(gx(1570), gy(1320), 18, 9)) + P('sy-l', 'M' + (+gx(1575)) + ' ' + (+gy(1320) + 1.6) + 'h8a2 2 0 0 1 2 2v2.6a2 2 0 0 1 -2 2h-8a2 2 0 0 1 -2 -2v-2.6a2 2 0 0 1 2 -2z') +
        C('ab', gx(1900), gy(845), 1.1) + C('ab', gx(1900), gy(965), 1.1) + C('ab', gx(1640), gy(1310), 1.1) + P('ba', rp(+gx(1500) - 2, +gy(1200) - 2, 4, 4)) + C('ab', gx(1500), gy(1200), 1.1) +
        P('ba', rp(+gx(160) - 2, +gy(1180) - 2, 4, 4)) + C('ab', gx(160), gy(1180), 1.1) + C('ab', gx(700), gy(1335), 1.1));
      /* Elektro: Hauseinführung und Trasse (orange) */
      s += L('elt', pl([pt([-150, 1310]), pt([752, 1310]), pt([752, 830])]), 0.3) + G(0.3, P('elt-k', rp(+gx(-60), +gy(1310) - 2.6, 9, 5.2)));
      /* Deckenversatz (rot) im Korridor und Veloraum, nahe der Wand zum Waschraum */
      s += G(0.5, P('rot-l', 'M' + gx(1200) + ' ' + gy(645) + 'V' + gy(1370)) + T(gx(1190), gy(1235), 'Deckenversatz', 4, { c: 'tr', r: -90, k: 0.9 }));
      /* Ventilatoren und Aussenluft */
      var fan = function (cx, cy) { var x = +gx(cx), y = +gy(cy); return P('fan', rp(x - 2.2, y - 2.2, 4.4, 4.4) + 'M' + R(x - 2.2) + ' ' + R(y - 2.2) + 'l4.4 4.4M' + R(x + 2.2) + ' ' + R(y - 2.2) + 'l-4.4 4.4'); };
      s += G(1.2, fan(120, 80) + fan(1880, 80) + fan(1050, 1335) + fan(1940, 1250) + fan(60, 700) + C('aul', gx(330), gy(60), 2.6) + C('aul', gx(1940), gy(700), 2.6));

      /* Beschriftung wie auf den Plänen: Schilder mit Hinweislinien. Oben eine Reihe mit gleicher Unterkante und senkrechten Linien,
         links und rechts Spalten ausserhalb der Massketten. Keine Linie schneidet einen Text oder einen anderen Kasten. */
      var b = '', xL = 16, xR = 592, yo = 46, g5 = 5.4;
      var fl1 = [+gx(710), +gy(540)], fl2 = [+gx(1290), +gy(540)], szO = +gy(560) - 3.6, rd = function (dx) { return R(Math.sqrt(2.2 * 2.2 - dx * dx)); };
      b += schild(xL, yo - sh(1, g5), ['Einrohrventilator mit Verzögerung 60 m³/h'], { l: ['r', [+gx(120) - 2.2, +gy(80) - 1]] });
      b += schild(114, yo - sh(1, g5), ['AUL 180Ø Frischluftzufuhr'], { c: 'g', lx: +gx(330), l: ['b', [+gx(330), +gy(60) - 2.6]] });
      b += schild(188, yo - sh(2, g5), ['FL 1 110Ø auf 125Ø GLA', '18.3DU'], { c: 'r', lx: fl1[0] - 1.5, l: ['b', [fl1[0] - 1.5, fl1[1] - rd(1.5)]] });
      b += schild(248, yo - sh(3, g5), ['Steigzone Heizung', 'VL: 28Ø', 'RL: 28Ø'], { kopf: 1, lx: 250, l: ['b', [250, szO]] });
      b += schild(313, yo - sh(4, g5), ['Steigzone Sanitär', 'KW: 28Ø', 'WW: 28Ø', 'Zirk: 20Ø'], { kopf: 1, lx: 354, l: ['b', [354, szO]] });
      b += schild(359, yo - sh(2, g5), ['FL 2 110Ø auf 125Ø GLA', '21.6DU'], { c: 'r', lx: fl2[0] + 1.5, l: ['b', [fl2[0] + 1.5, fl2[1] - rd(1.5)]] });
      b += schild(xR, yo - sh(1, g5), ['Einrohrventilator mit Verzögerung 60 m³/h'], { re: 1, l: ['l', [+gx(1880) + 2.2, +gy(80) - 1]] });
      /* zweiter Kasten der Steigzonen im Keller, Linie mit Knick */
      b += schild(190, 120, ['Steigzone Sanitär', 'KW: 28Ø', 'WW: 28Ø', 'Zirk: 20Ø'], { kopf: 1, ly: 124.4, l: ['r', [238.5, 124.4], [238.5, szO]] });
      b += schild(372, 120, ['Steigzone Heizung', 'VL: 28Ø', 'RL: 28Ø'], { kopf: 1, ly: 124.4, l: ['l', [365.5, 124.4], [365.5, szO]] });
      /* linke Spalte */
      b += schild(xL, 170, ['Einrohrventilator mit', 'Verzögerung 60 m³/h'], { l: ['r', [+gx(60) - 2.2, +gy(700)]] });
      b += schild(xL, 200, ['WZ Wasserversorgung'], { l: ['r', [+gx(135), +gy(850) - 1.56]] });
      b += schild(xL, 213, ['Wasserzuleitung PE 50 / DN 40', 'Kernbohrung 120 mm, 1.2 m', 'unter Terrain'], { c: 'b', g: 4.6, l: ['r', [96, +gy(850)]] });
      b += schild(xL, 237, ['Gartenleitung Netzdruck'], { ly: 241.4, l: ['r', [+gx(190), 241.4], [+gx(190), +gy(850) + 1.4]] });
      b += schild(xL, 251, ['Wassererwärmer', 'Nenninhalt: 800 Liter', 'Durchmesser: 790/990 mm', 'Höhe: 1930/1980 mm', 'Heizeinsatz 6 kW'], { kopf: 1, g: 4.6, l: ['r', [+gx(300) - 10, +gy(990)]] });
      b += schild(xL, 290, ['GLA 125Ø / BA 2.0DU'], { g: 4.6, ly: +gy(1180), l: ['r', [+gx(160) - 2, +gy(1180)]] });
      b += schild(xL, 313, ['Elektro Hausanschluss'], { c: 'o', l: ['r', [+gx(-60), +gy(1310)]] });
      /* Pufferspeicher von oben aus dem Korridor, Linie senkrecht über die Leitungen */
      b += schild(166, 188, ['Pufferspeicher', 'Nenninhalt: 500 Liter', 'H x D 1790 x 850 mm'], { kopf: 1, g: 4.6, lx: +gx(520) - 1, l: ['b', [+gx(520) - 1, R(+gy(990) - Math.sqrt(80))]] });
      /* Bündel im Korridor: ein Kasten mit fünf Zeilen, Linien zu den senkrechten Leitungen unterhalb der Abzweige, Punkt am Ende */
      var bz = [['RL 35Ø', 6], ['VL 35Ø', 3], ['Zirk. 20Ø', 0], ['WW 28Ø', -3], ['KW 28Ø', -6]], gb = 4.6, lb = gb * 1.3, xb = 232, yb0 = 182;
      var wb = R(sb(bz.map(function (e) { return e[0]; }), gb)), bk = P('sch', rp(xb - wb, yb0, wb, sh(bz.length, gb))), bt = '', bd = '', bl = '', bp = '';
      bz.forEach(function (e, i) {
        var yc = yb0 + gb * 0.18 + (i + 0.5) * lb, xx = X0 + (710 + e[1] * 5) / 5, ye = 211.5 - (e[1] + 6) / 6;
        bt += T(xb - wb + gb * 0.45, yb0 + (i + 1) * lb - gb * 0.1, e[0], gb, { k: 0.84 });
        if (i) bd += 'M' + R(xb - wb) + ' ' + R(yb0 + gb * 0.18 + i * lb) + 'H' + xb;
        bl += pl([[xb, yc], [xx, ye]]);
        bp += C('sy-f', xx, ye, 0.45);
      });
      b += bk + P('tab', bd) + P('leit', bl) + bp + bt;
      /* Technik: Gruppe FBH und Wärmepumpe im Veloraum beschriftet, Linie waagrecht durch die Wand; Druckreduzierventil Waschraum */
      b += schild(262, 257.5, ['Gruppe FBH'], { ly: +gy(1020), l: ['l', [+gx(700), +gy(1020)]] });
      b += schild(262, 284, ['Luft/Wasser-Wärmepumpe', 'Innenaufstellung', 'Heizleistung A-7/W35: 18.5 kW', 'H x B x T 1600 x 1200 x 900 mm', 'Luftkanal Ansaug- und Ausblasseite'], { kopf: 1, g: 4.4, ly: 303, l: ['l', [+gx(560), 303]] });
      b += schild(306, 263, ['Einbau DRV'], { c: 'b', ly: +gy(1050), l: ['r', [+gx(1262) - 1.04, +gy(1050)]] });
      /* unter dem Grundriss */
      b += schild(255, 344, ['GLA 125Ø / Kondensat', 'WP 0.1DU'], { g: 4.4, lx: 258, l: ['t', [+gx(700) + 0.78, +gy(1335) + 0.78]] });
      b += schild(304, 344, ['Einrohrventilator mit Verzögerung 60 m³/h'], { g: 4.6, l: ['t', [+gx(1050), +gy(1335) + 2.2]] });
      /* rechte Spalte */
      b += schild(xR, 186, ['AUL 180Ø Frischluftzufuhr'], { c: 'g', re: 1, l: ['l', [+gx(1940) + 2.6, +gy(700)]] });
      b += schild(xR, 206, ['PEX-Verteiler Waschraum UG mit Zähler'], { re: 1, l: ['l', [+gx(1253), +gy(990)]] });
      b += schild(xR, 222, ['GLA 125Ø / WM 0.8DU'], { g: 4.6, re: 1, l: ['l', [+gx(1900) + 1.1, +gy(845)]] });
      b += schild(xR, 238, ['PEX 20Ø KW'], { g: 4.6, re: 1, l: ['l', [+gx(1850), +gy(940)]] });
      b += schild(xR, 248, ['GLA 125Ø / WM 0.8DU'], { g: 4.6, re: 1, l: ['l', [+gx(1900) + 1.1, +gy(965)]] });
      b += schild(xR, 266, ['GLA 125Ø / BA 2.0DU'], { g: 4.6, re: 1, l: ['l', [+gx(1500) + 2, +gy(1200)]] });
      b += schild(xR, 280, ['PEX 20Ø KW / PEX 20Ø WW'], { g: 4.6, re: 1, l: ['l', [+gx(1625), +gy(1210)]] });
      b += schild(xR, 296, ['Einrohrventilator mit Verzögerung 60 m³/h'], { g: 4.6, re: 1, l: ['l', [+gx(1940) + 2.2, +gy(1250)]] });
      b += schild(xR, 312, ['GLA 125Ø / Waschtrog 0.8DU'], { g: 4.6, re: 1, l: ['l', [+gx(1640) + 1.1, +gy(1310)]] });
      s += G(1.4, b);
      /* Massketten */
      var mx = [0, 300, 425, 535, 660, 785, 1240, 2000];
      s += G(1.5, masskette(mx.map(function (v) { return +gx(v); }), 378, ['300', '125', '110', '125', '125', '455', '760']) +
        masskette([+gx(0), +gx(2000)], 386, ['2000']) +
        masskette_v([0, 620, 805, 1400].map(function (v) { return +gy(v); }), 88, ['620', '185', '595']) + masskette_v([+gy(0), +gy(1400)], 80, ['1400']));
      /* Detail Verteilbatterie (roter Rahmen), Mst. 1:20: Hauseinführung, Absperrung, Rückflussverhinderer, Wasserzähler, Filter, Gartenleitung,
         Druckreduzierventil, Anschlussgarnitur Enthärtung, Abgänge Kaltwasser und Wassererwärmer */
      var dv = P('det', rp(14, 398, 128, 86)) + T(18, 405.5, 'Detail Verteilbatterie', 4.8, { b: 1, k: 0.9 }) + T(138, 405.5, 'Mst. 1:20', 3.4, { a: 'e' });
      var yv = 458;
      dv += P('w-beton', rp(18, 428, 4, 46)) + P('w-netz', schraffur(18, 428, 22, 474, 1.6, true));
      dv += L('pwcn', 'M22 ' + yv + 'H86', 1.6) + L('pwc', 'M96 ' + yv + 'H136', 1.7);
      dv += absperr(29, yv, 'h', 2.6) + kasten(39, yv, 'h', 'rfv', 2.6) + kasten(51, yv, 'h', 'wz', 2.6) + kasten(63, yv, 'h', 'filter', 2.6) + kasten(91, yv, 'h', 'drv', 2.6);
      dv += L('pwcn', 'M76 ' + yv + 'V428', 1.7) + absperr(76, 442, 'v', 2.4) + C('knoten m-pwc', 76, yv, 0.8);
      dv += L('pwc', 'M102 ' + yv + 'V440H112V' + yv, 1.8) + absperr(102, 450, 'v', 2) + absperr(112, 450, 'v', 2) + absperr(107, yv, 'h', 2) + T(107, 437, 'Enthärtung', 2.8, { a: 'm' });
      dv += L('pwc', 'M122 ' + yv + 'V428', 1.85) + absperr(122, 442, 'v', 2.4) + L('pwc', 'M134 ' + yv + 'V428', 1.9) + absperr(134, 442, 'v', 2.4);
      dv += C('knoten m-pwc', 102, yv, 0.8) + C('knoten m-pwc', 112, yv, 0.8) + C('knoten m-pwc', 122, yv, 0.8);
      dv += P('sy-l', 'M46 ' + R(yv + 1) + 'v5m-2 0h4M84 ' + R(yv + 1) + 'v5m-2 0h4M128 ' + R(yv + 1) + 'v5m-2 0h4');
      dv += T(79.4, 436, '22Ø', 3, { r: -90 }) + T(125.4, 436, '28Ø', 3, { r: -90 }) + T(137.4, 436, '28Ø', 3, { r: -90 });
      dv += T(46, yv + 11, 'Netzdruck', 2.8, { a: 'm', c: 'tg' }) + T(114, yv + 11, 'red. Druck', 2.8, { a: 'm', c: 'tg' });
      dv += nr(25, 417, 1, 3) + P('leit', 'M25 420V' + (yv - 1.6)) + nr(76, 417, 2, 3) + P('leit', 'M76 420V427') + nr(107, 417, 3, 3) + P('leit', 'M107 420V433.6') +
        nr(122, 417, 4, 3) + P('leit', 'M122 420V427') + nr(134, 417, 5, 3) + P('leit', 'M134 420V427');
      dv += T(18, 479.5, 'Stamm DN 40 / 1 1/2"', 3.4);
      s += G(1.6, dv);
      /* Detailzeichnung WP: Schnitt durch die Aussenwand mit Lichtschacht und Ansicht der Wand von innen, Mst. 1:25 (1 Einheit = 2.5 cm).
         FB Boden UG, UK Unterkante Decke, OK Oberkante Decke (± 0.00), WO/WU Unter- und Oberkante Durchbruch */
      var FB = 530, UK = FB - 100.8, OK = UK - 10, WO = FB - 30.4, WU = WO - 44;
      var dz = T(150, 404, 'Detailzeichnung WP', 4.8, { b: 1, k: 0.9 }) + T(150, 409.5, 'Schnitt Aussenwand mit Lichtschacht und Ansicht von innen, Mst. 1:25', 3.4);
      var bet = '', net = '';
      var beton = function (x0, y0, x1, y1) { bet += rp(x0, y0, x1 - x0, y1 - y0); net += schraffur(x0, y0, x1, y1, 1.6, true); };
      var bruchV = function (x, y0, y1) { var m = (y0 + y1) / 2; return 'M' + R(x) + ' ' + R(y0 - 2) + 'V' + R(m - 1.6) + 'l1.4 .8l-2.8 1.6l1.4 .8V' + R(y1 + 2); };
      var keil = function (x, y, w, h) { return 'M' + R(x + 0.04 * w) + ' ' + R(y + 0.96 * h) + 'L' + R(x + 0.18 * w) + ' ' + R(y + 0.43 * h) + 'L' + R(x + 0.17 * w) + ' ' + R(y + 0.79 * h) + 'L' + R(x + 0.56 * w) + ' ' + R(y + 0.94 * h) + 'Z'; };
      /* Schnitt: Lichtschacht (Wand, Boden, Gitterrost), Aussenwand mit Durchbruch, Decke, Bodenplatte, WP auf Sockel mit Kanalanschluss */
      beton(160, OK + 4, 166, WO + 10); beton(166, WO + 4, 208, WO + 10);
      beton(208, 413, 218, WU); beton(208, WO, 218, FB + 10); beton(218, OK, 278, UK); beton(218, FB, 278, FB + 10);
      dz += P('w-beton', bet) + P('w-netz', net) + P('wd2', rp(208, WU, 10, 44));
      var gr = 'M166 ' + R(OK + 4) + 'H208';
      for (var gi = 168; gi < 207; gi += 3) gr += 'M' + gi + ' ' + R(OK + 3) + 'v2';
      dz += P('sy-l', gr + 'M150 ' + R(OK + 6) + 'H160') + P('w-linie', 'M151 ' + R(OK + 6) + 'l-1.6 2.4M154 ' + R(OK + 6) + 'l-1.6 2.4M157 ' + R(OK + 6) + 'l-1.6 2.4');
      dz += P('sy-l', bruchV(278, OK, UK) + bruchV(278, FB, FB + 10) + 'M206 413h1.4l.8 -1.2l1.6 2.4l.8 -1.2H220');
      dz += P('sockel', rp(226, FB - 4, 36, 4)) + P('geraet', rp(226, FB - 68, 36, 64)) + P('sy-l', 'M226 ' + R(FB - 36) + 'h36M229 ' + R(FB - 64) + 'h30');
      dz += P('sy-f', rp(229.4, FB - 61, 1.2, 1.2) + rp(255.4, FB - 61, 1.2, 1.2) + rp(229.4, FB - 41, 1.2, 1.2) + rp(255.4, FB - 41, 1.2, 1.2)) +
        C('sy', 231.5, FB - 15, 1) + C('sy', 231.5, FB - 11.6, 1) + C('sy', 231.5, FB - 8.2, 1);
      dz += P('kanal', rp(218, WU + 3, 8, 38)) + P('sy-l', 'M218 ' + R(WU + 6) + 'l8 4l-8 4l8 4l-8 4l8 4l-8 4l8 4l-8 4');
      dz += T(244, FB - 46, 'WP', 4.6, { b: 1, a: 'm' }) + T(187, OK + 2.4, 'Gitterrost', 2.8, { a: 'm' }) + T(187, WU + 14, 'Licht-', 3, { a: 'm' }) + T(187, WU + 18, 'schacht', 3, { a: 'm' });
      dz += masskette_v([UK, WU, WO, FB, FB + 10], 152, ['66', '110', '76', '25'], '', 3.2) + masskette_v([FB - 68, FB - 4], 270, ['160'], '', 3.2) +
        masskette([160, 166, 208, 218, 226, 262], FB + 18, ['15', '105', '25', '20', '90'], '', 3.2) + T(219, FB + 26, 'Schnitt', 3.6, { b: 1, a: 'm' });
      /* Ansicht von innen: Decke und Bodenplatte, Bruchlinien, zwei Durchbrüche WD 125/110 */
      var ex = function (cm) { return 298 + (cm - 230) / 2.5; };
      bet = ''; net = '';
      beton(298, OK, 498, UK); beton(298, FB, 498, FB + 10);
      dz += P('w-beton', bet) + P('w-netz', net) + P('sy-l', bruchV(298, OK, FB + 10) + bruchV(498, OK, FB + 10));
      [[300, 'Ansaugung', 328], [535, 'Ausblas', 424]].forEach(function (e) {
        var x0 = ex(e[0]), w = 50;
        dz += P('wd2', rp(x0, WU, w, 44)) + P('sy-f', keil(x0, WU, w, 44));
        var hw = 5.3, zeilen = ['WD 125/110', e[1]], bw = sb(zeilen, 3.8), yb = WO + 5;
        dz += schild(e[2] + hw, yb, zeilen, { g: 3.8, w: bw, l: ['t', [x0 + (e[2] < 400 ? 3 : w - 3), WO]] }) + P('sch', rp(e[2], yb, hw, 11.25)) +
          P('tab', 'M' + R(e[2] + hw) + ' ' + R(yb + 5.6) + 'h' + R(bw)) + T(e[2] + hw / 2, yb + 7, 'H', 3.8, { a: 'm' });
      });
      dz += masskette([ex(230), ex(300), ex(425), ex(535), ex(660), ex(730)], FB + 18, ['70', '125', '110', '125', '70'], '', 3.2) +
        masskette_v([UK, WU, WO, FB], 506, ['66', '110', '76'], '', 3.2) + T(495, FB - 2.4, 'ab FB', 2.8, { a: 'e' }) + T(398, FB + 26, 'Ansicht von innen', 3.6, { b: 1, a: 'm' });
      s += G(1.7, dz);
      /* Hinweise und Nordpfeil */
      s += G(1.8, T(516, 420, 'Hinweise', 4.2, { b: 1 }) + T(516, 427, 'Masse in cm, Höhen ab OK FB', 3.2) + T(516, 432.6, 'Wanddurchbrüche vor Ort kontrollieren', 3.2) +
        T(516, 438.2, 'Kernbohrungen mit dem Bauingenieur', 3.2) + T(516, 443.2, 'abklären', 3.2) +
        C('sy', 572, 556, 9) + P('sy-f', 'M572 548L576 562L572 559L568 562Z') + T(572, 544, 'N', 4.4, { b: 1, a: 'm' }));
      return s;
    }

    /* ================= S-01: Sanitärschema mit Belastungswerten (Bewilligung) ================= */
    function sanitaer() {
      var s = '';
      var BAND = [['2. Obergeschoss', '+ 5.80', 16, 100], ['1. Obergeschoss', '+ 2.90', 106, 190], ['Erdgeschoss', '+/- 0.00', 196, 280], ['Untergeschoss', '- 2.80', 286, 380]];
      var bd = '', gk = '', gt = '';
      BAND.forEach(function (b) {
        bd += rp(28, b[2], 784, b[3] - b[2]);
        gk += rp(12, b[2], 12, b[3] - b[2]) + rp(816, b[2], 12, b[3] - b[2]);
        var m = (b[2] + b[3]) / 2;
        gt += T(20, m, b[0], 5, { k: 1.25, a: 'm', r: -90 }) + T(820, m, b[0], 5, { k: 1.25, a: 'm', r: 90 }) + T(50, b[3] - 2.4, b[1], 4.4);
      });
      s += G(0.02, P('band', bd) + P('gbox', gk) + gt);
      /* Wohnungen: Trennung strichpunktiert, Bezeichnung oben links und rechts der Steigzonen */
      var W = [['Wohnung 5', 'Wohnung 6'], ['Wohnung 3', 'Wohnung 4'], ['Wohnung 1', 'Wohnung 2']];
      var tl = '';
      for (var i = 0; i < 3; i++) {
        var b = BAND[i];
        tl += 'M420 ' + b[2] + 'V' + b[3];
        s += G(0.05, T(392, b[2] + 7.5, W[i][0], 5.4, { a: 'e', k: 0.9 }) + T(448, b[2] + 7.5, W[i][1], 5.4, { k: 0.9 }));
      }
      s += G(0.05, P('trenn', tl));
      /* Apparate in der Ansicht (Boden y = F) */
      var dt = '';
      function txt2(x, y, a, b2) { return T(x, y, a, 3.4, { a: 'm' }) + (b2 ? T(x, y + 4, b2, 3.4, { a: 'm' }) : ''); }
      function wc(x, F) {
        return P('vwe', rp(x - 8, F - 44, 16, 44) + rp(x - 5.5, F - 40, 11, 13)) + P('vwe-l', 'M' + R(x - 5.5) + ' ' + R(F - 33) + 'h11M' + R(x - 3) + ' ' + R(F - 30) + 'h6') +
          P('sani', 'M' + R(x - 7) + ' ' + R(F - 19) + 'h14v4q0 6 -7 6q-7 0 -7 -6z') + C('kw-rot', x, F - 14, 1.6) + P('kw-rot-l', 'M' + R(x - 1.6) + ' ' + R(F - 14) + 'h3.2M' + x + ' ' + R(F - 15.6) + 'v3.2') +
          P('ab-f', rp(x - 2.4, F - 1.6, 4.8, 3)) + L('pwc d', 'M' + R(x + 5.5) + ' ' + F + 'V' + R(F - 28), 0.8) + txt2(x - 14, F - 34, '1 LU', '2.0 DU');
      }
      function lavabo(x, F, vt) {
        var s2 = P('sani', 'M' + R(x - 10) + ' ' + R(F - 41) + 'h20v3h-20z M' + R(x - 8) + ' ' + R(F - 38) + 'q8 7 16 0') +
          C('dot-r', x - 2.4, F - 29, 1) + C('dot-g', x + 2.4, F - 29, 1) + P('ab-l', 'M' + x + ' ' + R(F - 34) + 'V' + F) + txt2(x, F - 50, '1 LU', '0.5 DU');
        s2 += L('pwh d', 'M' + R(x - 2.4) + ' ' + R(F - 28) + 'V' + F, 0.8) + L('pwc d', 'M' + R(x + 2.4) + ' ' + R(F - 28) + 'V' + F, 0.8);
        if (vt) {
          var kamm = function (x0, k, cls) {
            var d = 'M' + R(x0) + ' ' + R(F - 22) + 'h' + R(10 * k), o = '';
            for (var j = 0; j < 3; j++) { var xx = x0 + (2 + j * 3.2) * k; d += 'M' + R(xx) + ' ' + R(F - 22) + 'v3'; o += 'M' + R(xx) + ' ' + R(F - 17) + 'l' + R(-1.4 * k) + ' 2.6'; }
            return P(cls + '-kamm', d) + P(cls + '-ab', o);
          };
          s2 += kamm(x - 15, 1, 'rot') + kamm(x + 15, -1, 'gruen') + T(x, F - 59, vt, 5, { b: 1, c: 'tb', a: 'm' });
        }
        return s2;
      }
      function dusche(x, F) {
        return P('sani', 'M' + R(x + 6) + ' ' + R(F - 58) + 'h-6v-2 M' + R(x - 3) + ' ' + R(F - 56) + 'h6') + P('grau', rp(x - 4.5, F - 33, 9, 3)) +
          C('dot-r', x - 2.4, F - 28, 1) + C('dot-g', x + 2.4, F - 28, 1) + L('pwh d', 'M' + R(x - 2.4) + ' ' + R(F - 27) + 'V' + F, 0.8) + L('pwc d', 'M' + R(x + 2.4) + ' ' + R(F - 27) + 'V' + F, 0.8) +
          P('ab-f', rp(x - 2.4, F - 1.6, 4.8, 3)) + txt2(x, F - 45, '2 LU', '0.8 DU') + T(x + 8, F - 14, '20Ø', 3.6) + P('leit', 'M' + R(x + 3) + ' ' + R(F - 12.6) + 'h12');
      }
      function kueche(x0, x1, F, gsLinks) {
        var gs = gsLinks ? x0 + 2 : x1 - 22, sp = gsLinks ? x1 - 16 : x0 + 16, dr = gsLinks ? -1 : 1, ta = dr > 0 ? '' : 'e';
        return P('moebel', rp(x0, F - 24, x1 - x0, 24) + 'M' + R(x0) + ' ' + R(F - 22) + 'H' + R(x1)) + P('sani', rp(gs, F - 21, 20, 20) + 'M' + R(gs) + ' ' + R(F - 17) + 'h20') +
          C('sani', gs + 3, F - 19, 0.9) + P('sani', 'M' + R(sp - 9) + ' ' + R(F - 24) + 'v-2h18v2 M' + R(sp + 3 * dr) + ' ' + R(F - 26) + 'v-5q0 -2 ' + (-2 * dr) + ' -2h' + (-3 * dr)) +
          C('dot-r', sp - 2.4, F - 16, 1) + C('dot-g', sp + 2.4, F - 16, 1) + L('pwh d', 'M' + R(sp - 2.4) + ' ' + R(F - 15) + 'V' + F, 0.8) + L('pwc d', 'M' + R(sp + 2.4) + ' ' + R(F - 15) + 'V' + F, 0.8) +
          P('ab-f', rp(dr > 0 ? sp + 4 : sp - 8.8, F - 1.6, 4.8, 3)) + P('ab-l', 'M' + R(sp + 6.4 * dr) + ' ' + R(F - 24) + 'V' + F) +
          T(gs + 10, F - 6, '1 LU', 3.4, { a: 'm' }) + T(sp, F - 35, '2 LU', 3.4, { a: 'm' }) + T(sp + 9 * dr, F - 11, '0.8 DU', 3.2, { a: ta }) + T(sp + 9 * dr, F - 5.6, '20Ø / 16Ø', 3.2, { a: ta });
      }
      function wanne(x, F) {
        return P('sani', 'M' + R(x - 22) + ' ' + R(F - 15) + 'h44v4q0 7 -7 7h-30q-7 0 -7 -7z M' + R(x - 18) + ' ' + R(F - 4) + 'v4M' + R(x + 18) + ' ' + R(F - 4) + 'v4') +
          C('dot-r', x + 12, F - 21, 1) + C('dot-g', x + 16.8, F - 21, 1) + L('pwh d', 'M' + R(x + 12) + ' ' + R(F - 20) + 'V' + F, 0.8) + L('pwc d', 'M' + R(x + 16.8) + ' ' + R(F - 20) + 'V' + F, 0.8) +
          P('ab-f', rp(x - 14, F - 1.6, 4.8, 3)) + txt2(x, F - 30, '3 LU', '0.8 DU');
      }
      /* Gartenventil in der Aussenwand: LU neben dem Ventil (oben, wenn kein Schild darüber steht), Text senkrecht daneben */
      function gv(x, F, lu, text, k, oben) {
        var xa = x + 6 * k;
        return P('w-beton', rp(x - 2, F - 36, 4, 36)) + P('w-netz', schraffur(x - 2, F - 36, x + 2, F, 1.6, true)) + auslauf(xa, F - 22, 2.2) +
          (oben ? T(xa + 1.2 * k, F - 31, lu, 3.4, { a: 'm' }) : T(xa + 3.6 * k, F - 20.8, lu, 3.4, { a: k > 0 ? '' : 'e' })) + T(x + (oben ? 26 : 22) * k, F - (oben ? 11 : 8), text, 2.8, { r: -90 });
      }
      function waschturm(x, F) {
        return P('sani', rp(x - 11, F - 46, 22, 23) + rp(x - 11, F - 23, 22, 23)) + C('sani', x, F - 34.5, 7) + P('sani', 'M' + R(x - 4.95) + ' ' + R(F - 39.45) + 'l9.9 9.9M' + R(x + 4.95) + ' ' + R(F - 39.45) + 'l-9.9 9.9') +
          C('sani', x, F - 11.5, 7.5) + absperr(x + 17, F - 33, 'v', 2.2) + P('sy-l', 'M' + R(x + 17) + ' ' + R(F - 30.8) + 'l-1.6 1.6l3.2 1.6l-3.2 1.6l3.2 1.6l-1.6 1.6V' + R(F - 18) + 'H' + R(x + 11)) +
          P('ab-l', 'M' + R(x - 11) + ' ' + R(F - 14) + 'h-4l-1 2l2 1.4l-2 1.4l2 1.4V' + F) + T(x + 19.4, F - 40, '2 LU', 3.4);
      }
      function trog(x, F) {
        return P('sani', 'M' + R(x - 12) + ' ' + R(F - 32) + 'h24v10q0 3 -3 3h-18q-3 0 -3 -3z M' + R(x - 10) + ' ' + R(F - 19) + 'V' + F + 'M' + R(x + 10) + ' ' + R(F - 19) + 'V' + F) +
          C('dot-r', x - 2.4, F - 36, 1) + C('dot-g', x + 2.4, F - 36, 1) + T(x + 5.4, F - 46, '2 LU', 3.4) + T(x + 5.4, F - 42, '0.8 DU', 3.4);
      }
      /* Wohnungen: Liste der Apparate von der Steigzone nach aussen. m spiegelt für die rechte Wohnung */
      function wohnung(F, links, gross, vt, ext) {
        var m = function (x) { return links ? x : 840 - x; }, o = '';
        o += lavabo(m(362), F, vt) + wc(m(330), F);
        if (gross) {
          o += wanne(m(290), F) + dusche(m(244), F) + wc(m(218), F) + lavabo(m(192), F) + kueche(links ? 88 : 840 - 160, links ? 160 : 840 - 88, F, links);
          dt += 'M' + m(264) + ' ' + (F - 74) + 'V' + F + 'M' + m(174) + ' ' + (F - 74) + 'V' + F;
        } else {
          o += dusche(m(302), F) + kueche(links ? 196 : 840 - 272, links ? 272 : 840 - 196, F, links);
          dt += 'M' + m(284) + ' ' + (F - 74) + 'V' + F;
        }
        if (ext) o += gv(m(34), F, ext[0], ext[1], links ? 1 : -1) + schild(links ? 44 : 796, F - 72, ['GV (frostsicher)'], { g: 4.4, re: !links, l: [links ? 'l' : 'r', [m(40), F - 68], [m(40), F - 26.7]] });
        return o;
      }
      var app = '';
      app += wohnung(100, true, true, '14+9', ['2 LU', 'GV ab Wohnungsverteiler']) + wohnung(100, false, true, '14+9', ['2 LU', 'GV ab Wohnungsverteiler']);
      app += wohnung(190, true, false, '9+5', ['2 LU', 'GV ab Wohnungsverteiler']) + wohnung(190, false, true, '14+9', ['2 LU', 'GV ab Wohnungsverteiler']);
      app += wohnung(280, true, false, '7+5', ['5 LU', 'GV Netzdruck zum Technikraum']) + wohnung(280, false, false, '7+5', ['5 LU', 'GV Netzdruck zum Technikraum']);
      s += G(0.3, app + P('trenn-d', dt));
      /* Steigzonen: KW (grün), WW (rot gestrichelt), Zirkulation (orange); Abgänge zu den Wohnungsverteilern */
      var XK = [398, 442], XW = [404, 436], XZ = [409, 431];
      for (var k = 0; k < 2; k++) {
        var sg = k ? -1 : 1, xv = k ? 840 - 362 : 362;
        s += L('pwc', 'M' + XK[k] + ' 292V' + (100 - 10), 0.5) + L('pwh', 'M' + XW[k] + ' 298V' + (100 - 14), 0.55) + L('pwhc d', 'M' + XZ[k] + ' 304V' + (100 - 14) + 'H' + XW[k], 0.6);
        [100, 190, 280].forEach(function (F, j) {
          s += L('pwc', 'M' + XK[k] + ' ' + (F - 10) + 'H' + R(xv + 9 * sg) + 'V' + (F - 22), 0.7 + j * 0.1) + L('pwh', 'M' + XW[k] + ' ' + (F - 14) + 'H' + R(xv - 9 * sg) + 'V' + (F - 22), 0.75 + j * 0.1);
          s += G(0.9 + j * 0.1, C('knoten m-pwc', XK[k], F - 10, 0.7) + C('knoten m-pwh', XW[k], F - 14, 0.7) + T(k ? XK[k] + 3 : XK[k] - 1.6, F - 30, (j < 1 ? '22Ø' : j < 2 ? (k ? '28Ø' : '22Ø') : '28Ø'), 3, { r: -90, c: 'tg', a: k ? 'e' : '' }) +
            T(k ? XW[k] - 1.75 : XW[k] + 3.6, F - 30, (j < 1 ? '22Ø' : '28Ø'), 3, { r: -90, c: 'tr', a: k ? 'e' : '' }));
        });
      }
      /* Belastungswerte je Geschoss (Summe der Wohnungen darüber) */
      var LUW = [[['14 LU / 22Ø', '9 LU / 22Ø'], ['14 LU / 22Ø', '9 LU / 22Ø']], [['23 LU / 22Ø', '14 LU / 28Ø'], ['28 LU / 28Ø', '18 LU / 28Ø']], [['30 LU / 28Ø', '19 LU / 28Ø'], ['35 LU / 28Ø', '23 LU / 28Ø']]];
      var lu = '';
      [16, 106, 196].forEach(function (yt, j) {
        lu += schild(394, yt + 11, [LUW[j][0][0]], { c: 'g', g: 4.6, re: 1, ly: yt + 14.7, l: ['r', [XK[0], yt + 14.7]] }) + schild(394, yt + 20.5, [LUW[j][0][1]], { c: 'r', g: 4.6, re: 1, ly: yt + 24.2, l: ['r', [XW[0], yt + 24.2]] });
        lu += schild(446, yt + 11, [LUW[j][1][0]], { c: 'g', g: 4.6, ly: yt + 14.7, l: ['l', [XK[1], yt + 14.7]] }) + schild(446, yt + 20.5, [LUW[j][1][1]], { c: 'r', g: 4.6, ly: yt + 24.2, l: ['l', [XW[1], yt + 24.2]] });
      });
      s += G(1.2, lu);
      /* Untergeschoss: Hauseinführung, Hauptabsperrung, Rückflussverhinderer, Verteilbatterie, Wassererwärmer, Verteilung an der Decke */
      var F = 380, ug = '';
      ug += P('w-beton', rp(28, 340, 4, 40)) + P('w-netz', schraffur(28, 340, 32, 380, 1.6, true));
      s += L('pwcn', 'M25 360H201.4', 0.3) + L('pwc', 'M206.6 360H290', 0.5);
      ug += absperr(48, 360, 'h', 2.6) + kasten(62, 360, 'h', 'rfv', 2.6) + kasten(160, 360, 'h', 'wz', 2.6) + kasten(176, 360, 'h', 'filter', 2.6) + kasten(204, 360, 'h', 'drv', 2.6);
      /* Gartenleitung (Netzdruck): Auslaufventil im Technikraum, Gartenventile EG links und rechts, Aussenventil UG */
      s += L('pwcn', 'M188 360V370H40V260.2M188 370H806V360.2', 0.45) + L('pwcn', 'M114 370V354.6', 0.5) + L('pwcn', 'M796 370V266H800V260.2', 0.5);
      ug += auslauf(114, 352, 2.6) + T(118.4, 352.6, '5 LU', 3.4) + gv(812, F, '5 LU', 'GV frostsicher, Netzdruck', -1, 1) + C('knoten m-pwc', 188, 360, 0.7) +
        C('knoten m-pwc', 188, 370, 0.6) + C('knoten m-pwc', 114, 370, 0.6) + C('knoten m-pwc', 796, 370, 0.6);
      /* Probeentnahmeventil, Entleerung Filter und Sicherheitsventil über Trichter zum Bodenablauf */
      ug += P('sy-l', 'M128 360V362.6') + P('sy', fliege(128, 364.2, 'v', 1.6)) + P('sy-l', 'M128 365.8v1.2h1.6');
      ug += P('ab-l', 'M176 362V377H305M305 351V379') + P('sy-l', 'M302 347.6L305 351L308 347.6') + P('ba', rp(302.6, 378, 4.8, 2));
      /* Abgänge der Verteilbatterie: 3 Anschluss Enthärtung, 4 Kaltwasserzuleitung, 5 Wassererwärmer */
      s += L('pwc', 'M222 360V342', 0.55) + L('pwc', 'M234 342V360', 0.55) + L('pwc', 'M254 360V292H640', 0.6) + L('pwc', 'M276 360V350H306V366H312', 0.65);
      ug += P('sy-l', 'M222 342H234') + absperr(222, 350, 'v', 2.2) + absperr(234, 350, 'v', 2.2) + absperr(254, 340, 'v', 2.4) + absperr(276, 354, 'v', 2.2) + rueckschlag(290, 350, 'h', 1, 2.2) + siv(300, 344, 2.2);
      /* Wassererwärmer mit Register (Heizung), Warmwasser, Zirkulation */
      ug += P('we', 'M312 378V320a16 6 0 0 1 32 0V378Z') + P('we-iso', 'M309 378V320a19 8 0 0 1 38 0V378') + P('reg', 'M344 366H334l-6 2l6 2l-6 2l6 2H344');
      ug += P('m-hvl d', 'M344 366H360') + P('m-hrl d', 'M344 374H360') + T(362, 367.1, 'VL', 3, { c: 'tr' }) + T(362, 375.1, 'RL', 3, { c: 'tb' }) + T(362, 361.8, 'Siehe Schema Heizung', 3);
      ug += C('sy', 336, 330, 1.6) + T(330, 331.4, '60°C', 2.6, { a: 'e' });
      s += L('pwh', 'M328 314V298H630', 0.7) + L('pwhc d', 'M431 304H348V336H344', 0.75);
      ug += absperr(400, 304, 'h', 2) + rueckschlag(388, 304, 'h', -1, 2) + pumpe(374, 304, 'l', 2.4) + absperr(360, 304, 'h', 2);
      /* Waschraum: Waschtürme und Waschtrog */
      ug += waschturm(520, F) + waschturm(570, F) + trog(624, F);
      s += L('pwc d', 'M537 292V347M587 292V347M626 292V344', 0.9) + L('pwh d', 'M621 298V344', 0.9);
      ug += C('knoten m-pwc', 537, 292, 0.6) + C('knoten m-pwc', 587, 292, 0.6);
      dt = 'M476 286V380M664 286V380';
      s += G(0.2, ug + P('trenn-d', dt) + T(60, 293, 'Technik', 4.6, { k: 0.9 }) + T(482, 326, 'Waschraum', 4.6, { k: 0.9 }) + T(670, 293, 'Keller', 4.6, { k: 0.9 }));
      /* Positionen der Verteilbatterie */
      var pn = nr(150, 330, 1) + P('leit', 'M150 333.6V360') + nr(188, 318, 2) + P('leit', 'M188 321.6V360') + nr(228, 318, 3) + P('leit', 'M228 321.6V342') +
        nr(244, 318, 4) + P('leit', 'M247.6 318H254') + nr(268, 330, 5) + P('leit', 'M271.2 331.8L276 350') + nr(310, 300, 6) + P('leit', 'M313.6 300H322L328 304') + nr(354, 316, 7) + P('leit', 'M354 312.4V304');
      s += G(1.3, pn);
      /* Belastungswerte im UG und Hauszuleitung */
      var lb = '';
      lb += schild(56, 313, ['Rückflussverhinderer DN 40'], { g: 4.4, lx: 62, l: ['b', [62, 358.3]] });
      lb += schild(44, 300, ['Hauptabsperrung Wasserversorgung'], { g: 4.2, lx: 48, l: ['b', [48, 359.1]] });
      lb += schild(66, 326, ['Wasserzuleitung DN 40'], { c: 'b', g: 4.4, lx: 84, l: ['b', [84, 360]] });
      lb += schild(123, 334, ['135 LU'], { c: 'b', g: 4.4, lx: 131, l: ['b', [131, 360]] });
      lb += schild(110, 296, ['Auslaufventil', '(nicht frostsicher)'], { g: 4.2, lx: 114, l: ['b', [114, 346.5]] });
      lb += schild(690, 373.2, ['20 LU / 22Ø'], { c: 'g', g: 4.2 });
      lb += schild(258, 304, ['71 LU / 28Ø'], { c: 'g', g: 4.4, l: ['l', [254, 308]] });
      lb += schild(280, 316, ['44 LU / 28Ø'], { c: 'g', g: 4.4, l: ['b', [290, 345]] });
      lb += schild(440, 303, ['44 LU / 28Ø'], { c: 'r', g: 4.4, l: ['t', [452, 298]] });
      lb += schild(540, 300.5, ['6 LU / 22Ø'], { c: 'g', g: 4.2, l: ['l', [537, 296]] });
      lb += schild(600, 312, ['2 LU / 22Ø'], { c: 'r', g: 4.2, l: ['r', [621, 316]] });
      lb += schild(348, 344, ['Wassererwärmer', 'Nenninhalt: 800 Liter'], { kopf: 1, g: 4.4, l: ['l', [344, 352]] });
      lb += schild(440, 314.5, ['PEX-Zirkulation 20Ø'], { c: 'o', g: 4.2, l: ['l', [431, 304]] });
      lb += schild(680, 296, ['Bezeichnungen Verteilbatterie', '1. Hausanschlussleitung', '2. Gartenleitung', '3. Anschlussgarnitur Enthärtungsanlage', '4. Kaltwasserzuleitung',
        '5. Wassererwärmerzuleitung', '6. Warmwasserzuleitung', '7. Zirkulation'], { kopf: 1, g: 4.2 });
      s += G(1.4, lb);
      return s;
    }
    /* Unterer Teil des Sanitärschemas: LU-Tabelle und Bewilligung */
    function luTabelle(x, y, w, h) {
      var s = '', d = rp(x, y, w, h), g = 4.6, zh = 7;
      s += T(x + w / 2, y + 11, 'LU Tabelle (Belastungswerte)', 9, { b: 1, k: 0.84, a: 'm' });
      var y1 = y + 16, y2 = y1 + 14;
      var cx = [0, 22, 132, 188, 222, 262, 300, w].map(function (v) { return x + v; });
      d += 'M' + x + ' ' + y1 + 'H' + (x + w) + 'M' + x + ' ' + y2 + 'H' + (x + w);
      d += 'M' + R(cx[5]) + ' ' + (y1 + 7) + 'H' + R(x + w);
      var hk = function (xx, yy, t, a) { return T(xx, yy, t, g, { b: 1, k: 0.84, a: a }); };
      s += hk(x + 11, y1 + 6, 'Anzahl', 'm') + hk(x + 26, y1 + 6, 'Verwendungszweck') + hk(x + 26, y1 + 12, 'Anschlüsse DN 15 1/2"') + hk((cx[2] + cx[3]) / 2, y1 + 6, 'Ausführung', 'm') +
        hk((cx[3] + cx[4]) / 2, y1 + 6, 'Anschluss-', 'm') + hk((cx[3] + cx[4]) / 2, y1 + 12, 'werte', 'm') + hk((cx[4] + cx[5]) / 2, y1 + 6, 'Belastungs-', 'm') + hk((cx[4] + cx[5]) / 2, y1 + 12, 'werte (LU)', 'm') +
        hk((cx[5] + cx[7]) / 2, y1 + 5.6, 'Belastungswerte (LU)', 'm') + hk((cx[5] + cx[6]) / 2, y1 + 12.6, 'Kaltwasser', 'm') + hk((cx[6] + cx[7]) / 2, y1 + 12.6, 'Warmwasser', 'm');
      var Z = [['9', 'WC-Spülung, Getränkeautomat', 'UP-Spülkasten', '1/2"', '1', '9', ''], ['9', 'Waschtisch, Waschrinne', 'Mischer', '1/2"', '1', '9', '9'],
        ['6', 'Haushaltgeschirrspülmaschine', 'Einbaugerät', '1/2"', '1', '6', ''], ['0', 'Bidet, Coiffeurbrause', '', '1/2"', '1', '', ''],
        ['7', 'Spülbecken, Waschtrog', 'Mischer', '1/2"', '2', '14', '14'], ['6', 'Dusche', 'Thermostat', '1/2"', '2', '12', '12'],
        ['0', 'Ausgussbecken, Stand- und Wandausguss', '', '1/2"', '2', '', ''], ['2', 'Haushaltwaschautomat', 'Gerät', '1/2"', '2', '4', ''],
        ['4', 'Entnahmearmatur für Balkon', 'frostsicher', '1/2"', '2', '8', ''], ['3', 'Badewanne', 'Thermostat', '1/2"', '3', '9', '9'],
        ['0', 'Urinoir-Spülung automatisch', '', '1/2"', '3', '', ''], ['4', 'Entnahmearmatur für Garten und Garage', 'frostsicher', '1/2"', '5', '20', ''],
        ['0', 'Feuerlöschposten', 'x', 'x', 'x', '', ''], ['0', 'Innenhydranten', 'x', 'x', 'x', '', ''], ['0', 'Wasserbehandlungsapparate (bew. pflichtig)', 'x', 'x', 'x', '', '']];
      var yy = y2;
      Z.forEach(function (z) {
        var yb = yy + zh - 1.8;
        s += T(x + 11, yb, z[0], g, { a: 'm' }) + T(x + 24, yb, z[1], g, { k: 0.84 }) + (z[2] ? T(cx[2] + 2, yb, z[2], g, { k: 0.84 }) : '') + T((cx[3] + cx[4]) / 2, yb, z[3], g, { a: 'm' }) +
          T((cx[4] + cx[5]) / 2, yb, z[4], g, { a: 'm' }) + (z[5] ? T((cx[5] + cx[6]) / 2, yb, z[5], g, { a: 'm' }) : '') + (z[6] ? T((cx[6] + cx[7]) / 2, yb, z[6], g, { a: 'm' }) : '');
        yy += zh; d += 'M' + x + ' ' + R(yy) + 'H' + (x + w);
      });
      s += T(x + 24, yy + zh - 1.8, 'Wassererwärmer', g, { k: 0.84 }) + T(cx[2] + 2, yy + zh - 1.8, 'WP / E', g, { k: 0.84 }) + T((cx[3] + cx[5]) / 2, yy + zh - 1.8, '800 Liter', g, { a: 'm', k: 0.84 });
      yy += zh; d += 'M' + x + ' ' + R(yy) + 'H' + (x + w);
      s += T(x + 24, yy + zh - 1.8, 'Belastungswert aller Anschlüsse', g, { k: 0.84 }) + T((cx[5] + cx[6]) / 2, yy + zh - 1.8, '91', g, { a: 'm' }) + T((cx[6] + cx[7]) / 2, yy + zh - 1.8, '44', g, { a: 'm' });
      yy += zh; d += 'M' + x + ' ' + R(yy) + 'H' + (x + w);
      s += T(x + 24, yy + zh - 1.8, 'Belastungswert Total / Spitzendurchfluss (5 LU)', g, { b: 1, k: 0.84 }) + T(cx[2] + 2, yy + zh - 1.8, 'Wasserzuleitung DN 40 / 1 1/2"', g, { b: 1, k: 0.84 }) +
        T((cx[5] + cx[7]) / 2, yy + zh - 1.8, '135 LU / 1.17 l/s', g, { b: 1, a: 'm', k: 0.9 });
      /* Senkrechte Linien: «800 Liter» über zwei Spalten, in der letzten Zeile Leitung und Total über mehrere Spalten */
      var yWE = yy - 2 * zh, yEnd = yy + zh;
      d += 'M' + x + ' ' + R(yEnd) + 'H' + (x + w);
      [[1, y1, yEnd], [2, y1, yEnd], [3, y1, yWE], [3, yWE + zh, yy], [4, y1, yWE], [4, yWE + zh, yy], [5, y1, yEnd], [6, y1 + 7, yy]].forEach(function (v) {
        d += 'M' + R(cx[v[0]]) + ' ' + R(v[1]) + 'V' + R(v[2]);
      });
      s += T(x + 3, yEnd + 6.4, 'Bemerkungen', g, { b: 1, k: 0.84 }) + T(x + 3, yEnd + 13, 'Belastungswerte (LU) und Spitzendurchfluss nach SVGW W3', g, { k: 0.84 });
      return P('tab', d) + s;
    }
    function bewilligung(x, y, w, h) {
      var s = '', d = rp(x, y, w, h), g = 4.8, zh = 7.4, yy = y + 17;
      s += T(x + w * 0.5, y + 11, 'Bewilligung', 9, { b: 1, k: 0.84, a: 'm' });
      d += 'M' + x + ' ' + (y + 16) + 'H' + (x + w);
      var Z = [['Gebäudetechnikplaner Sanitär', 1], ['Firma: Adera Partner GmbH'], ['Sachbearbeiter:'], ['Ort / Datum:'], ['Stempel / Unterschrift'], [''], [''], [''],
        ['Installationskontrolle', 1], ['Firma:'], ['Sachbearbeiter:'], ['Ort / Datum:'], ['Stempel / Unterschrift']];
      Z.forEach(function (z, i) {
        if (z[0]) s += T(x + 3, yy + zh - 2, z[0], g, { b: z[1], k: 0.86 });
        yy += zh;
        if (i === 7) d += 'M' + x + ' ' + R(yy) + 'H' + (x + w);
      });
      return P('tab', d) + s;
    }

    /* ================= H-01: Prinzipschema Heizung im Aufbau eines Funktionsschemas ================= */
    /* Linienzug rechtwinklig; an den Punkten spr springt die Leitung im Halbkreis über die andere (wie in den Schemas der Hersteller) */
    function weg(pts, spr) {
      var r = 1.8, d = 'M' + R(pts[0][0]) + ' ' + R(pts[0][1]);
      for (var i = 1; i < pts.length; i++) {
        var a = pts[i - 1], b = pts[i], h = a[1] === b[1], dir = h ? (b[0] > a[0] ? 1 : -1) : (b[1] > a[1] ? 1 : -1);
        (spr || []).filter(function (p) {
          return h ? p[1] === a[1] && (p[0] - a[0]) * (p[0] - b[0]) < 0 : p[0] === a[0] && (p[1] - a[1]) * (p[1] - b[1]) < 0;
        }).sort(function (p, q) { return h ? dir * (p[0] - q[0]) : dir * (p[1] - q[1]); }).forEach(function (p) {
          d += h ? 'H' + R(p[0] - r * dir) + 'a' + r + ' ' + r + ' 0 0 ' + (dir > 0 ? 1 : 0) + ' ' + R(2 * r * dir) + ' 0'
            : 'V' + R(p[1] - r * dir) + 'a' + r + ' ' + r + ' 0 0 ' + (dir > 0 ? 1 : 0) + ' 0 ' + R(2 * r * dir);
        });
        d += h ? 'H' + R(b[0]) : 'V' + R(b[1]);
      }
      return d;
    }
    /* Pumpe mit gefülltem Dreieck (Spitze in Fliessrichtung 'o', 'u', 'l', 'r') */
    function pumpeV(x, y, dir, r) {
      r = r || 4.4;
      var d = dir === 'o' ? 'M' + R(x - r) + ' ' + y + 'L' + x + ' ' + R(y - r) + 'L' + R(x + r) + ' ' + y
        : dir === 'u' ? 'M' + R(x - r) + ' ' + y + 'L' + x + ' ' + R(y + r) + 'L' + R(x + r) + ' ' + y
        : dir === 'r' ? 'M' + x + ' ' + R(y - r) + 'L' + R(x + r) + ' ' + y + 'L' + x + ' ' + R(y + r)
        : 'M' + x + ' ' + R(y - r) + 'L' + R(x - r) + ' ' + y + 'L' + x + ' ' + R(y + r);
      return C('sy', x, y, r) + P('sy-f', d + 'Z');
    }
    /* Rückschlagventil: Absperrorgan, das Dreieck in Fliessrichtung gefüllt (Farbe des Mediums) */
    function rv(x, y, o, k, cls, a) {
      a = a || 3; var b = a * 0.8;
      var f = o === 'v' ? 'M' + R(x - b) + ' ' + R(y + a * k) + 'H' + R(x + b) + 'L' + x + ' ' + y + 'Z' : 'M' + R(x + a * k) + ' ' + R(y - b) + 'V' + R(y + b) + 'L' + x + ' ' + y + 'Z';
      return P('sy', fliege(x, y, o, a)) + P(cls, f);
    }
    /* Kugelhahn mit Thermometer (oben in den Gruppen) */
    function hahnT(x, y, a) { a = a || 3; return P('sy', fliege(x, y, 'v', a)) + C('sy', x, y + a + 2.2, 2.2) + P('sy-l', 'M' + R(x - 1.4) + ' ' + R(y + a + 3.6) + 'l2.8 -2.8'); }
    /* Dreiwegventil mit Antrieb: tore = Richtungen der Anschlüsse, voll = gefülltes Dreieck, Antrieb rechts */
    function dreiweg(x, y, tore, voll, a) {
      a = a || 3.2; var b = a * 0.8, s2 = '';
      tore.forEach(function (t) {
        var d = t === 'l' ? 'M' + x + ' ' + y + 'L' + R(x - a) + ' ' + R(y - b) + 'V' + R(y + b) + 'Z'
          : t === 'r' ? 'M' + x + ' ' + y + 'L' + R(x + a) + ' ' + R(y - b) + 'V' + R(y + b) + 'Z'
          : t === 'o' ? 'M' + x + ' ' + y + 'L' + R(x - b) + ' ' + R(y - a) + 'H' + R(x + b) + 'Z'
          : 'M' + x + ' ' + y + 'L' + R(x - b) + ' ' + R(y + a) + 'H' + R(x + b) + 'Z';
        s2 += P(t === voll ? 'sy-fv' : 'sy', d);
      });
      var mx = x + a + 4.8;
      return s2 + P('sy-l', 'M' + x + ' ' + y + 'H' + R(mx - 2.6)) + P('sy', rp(mx - 2.6, y - 2.6, 5.2, 5.2)) + T(mx, y + 1.35, 'M', 3.8, { a: 'm' });
    }
    /* Fühler: Kreis mit T bei (x, y), Fühlerlinie bis xr */
    function fuehlerT(x, y, xr) { return P('sy-l', 'M' + R(xr) + ' ' + y + 'H' + R(x + (xr < x ? -2.4 : 2.4))) + C('sy', x, y, 2.4) + T(x, y + 1.25, 'T', 3.4, { a: 'm' }); }
    /* Bezeichnung wie im Funktionsschema: Kennzeichen gross, darunter klein die Funktion */
    function bez(x, y, k, f, a) { return T(x, y, k, 5, { a: a }) + (f ? T(x, y + 4.6, f, 3, { a: a, k: 0.94 }) : ''); }
    /* Kompensator (Wellen) in der Farbe der Leitung */
    function flex(x, y, cls) { return P(cls, 'M' + x + ' ' + y + 'q1 -2.4 2 0t2 0t2 0t2 0t2 0t2 0'); }
    /* Boden mit Schraffur unter den Geräten */
    function boden(x0, x1, y) { var d = 'M' + x0 + ' ' + y + 'H' + x1; for (var x = x0 + 2; x <= x1; x += 3) d += 'M' + x + ' ' + y + 'l-2.4 3'; return P('sy-l', d); }
    /* Speicher: Dämmung als Rahmen, Behälter mit gewölbtem Boden und Deckel */
    function speicher(x, y, w, h) {
      var i = 3.6;
      return P('geraet', rp(x, y, w, h)) + P('sy-l', 'M' + R(x + i) + ' ' + R(y + 12) + 'Q' + R(x + w / 2) + ' ' + R(y - 1) + ' ' + R(x + w - i) + ' ' + R(y + 12) +
        'V' + R(y + h - 9) + 'Q' + R(x + w / 2) + ' ' + R(y + h + 1) + ' ' + R(x + i) + ' ' + R(y + h - 9) + 'Z');
    }
    /* Anschluss am Speicher: Muffe und Bezeichnung innen */
    /* Schlammabscheider: Behälter auf der Leitung, Sieb schräg, Entleerung unten */
    function schlamm(x, y, a) {
      a = a || 3; var u = y + 2.4 * a;
      return P('geraet', rp(x - a, y - a, 2 * a, 3.4 * a)) + P('sy-l', 'M' + R(x - a) + ' ' + R(u - 0.6 * a) + 'L' + R(x + a) + ' ' + R(y - 0.1 * a) + 'M' + x + ' ' + R(u) + 'V' + R(u + 1.2 * a)) +
        P('sy', fliege(x, u + 1.8 * a, 'v', 0.6 * a));
    }
    function stutzen(x, y, seite, t) {
      var m = seite === 'l' ? rp(x - 3.4, y - 1.6, 3.4, 3.2) : seite === 'o' ? rp(x - 1.6, y - 3.4, 3.2, 3.4) : rp(x, y - 1.6, 3.4, 3.2);
      return P('sy', m) + (t ? T(x + (seite === 'l' ? 5.6 : -5.6), y + 1.1, t, 3, { a: seite === 'l' ? '' : 'e' }) : '');
    }

    function heizung() {
      var s = '';
      /* Hinweis oben wie auf den Funktionsschemas */
      var hw = 'Achtung: Prinzipschema, nicht massstäblich. Dimensionen gemäss Ausführungsplan.', hwb = br(hw, 5.4, 1) * 0.9;
      s += G(0.05, P('hinw', rp(120, 18, hwb + 8, 13)) + T(124, 27.8, hw, 5.4, { b: 1, k: 0.9, c: 'tr' }));
      /* Aussenfühler an der Nordfassade */
      s += G(0.1, P('w-beton', rp(202, 50, 4, 24)) + P('w-netz', schraffur(202, 50, 206, 74, 1.6, true)) + P('sy-l', 'M198.6 62H202') + C('sy', 196, 62, 2.6) +
        T(196, 63.3, 'T', 3.6, { a: 'm' }) + bez(190, 60.6, '-B1', 'Aussenfühler Nord', 'e'));
      /* Symbole (Legende oben links) */
      var lx = 16, ly = 38, sl = P('tab', rp(lx, ly, 134, 78) + 'M' + lx + ' ' + (ly + 10) + 'h134') + T(lx + 3, ly + 7.2, 'Symbole', 4.6, { b: 1, k: 0.9 });
      function stub(x, y) { return P('sy-l', 'M' + (x - 6) + ' ' + y + 'H' + (x + 6)); }
      var SYM = [
        [function (x, y) { return stub(x, y) + pumpeV(x, y, 'r', 3.2); }, 'Umwälzpumpe'],
        [function (x, y) { return stub(x, y) + P('sy', fliege(x, y, 'h', 2.6)); }, 'Absperrarmatur'],
        [function (x, y) { return stub(x, y) + rv(x, y, 'h', 1, 'sy-f', 2.6); }, 'Rückschlagventil'],
        [function (x, y) { return dreiweg(x - 3, y, ['l', 'o', 'u'], 'u', 2.4); }, 'Dreiwegventil mit Antrieb'],
        [function (x, y) { return fuehlerT(x + 2, y, x - 6); }, 'Temperaturfühler'],
        [function (x, y) { return siv(x - 1, y + 1, 2.6); }, 'Sicherheitsventil'],
        [function (x, y) { return flex(x - 6, y, 'sy-l'); }, 'Kompensator'],
        [function (x, y) { return C('sy', x, y, 3.4) + P('sy-l', 'M' + (x - 3.4) + ' ' + y + 'h6.8M' + (x - 1.7) + ' ' + y + 'a1.7 1.3 0 0 1 3.4 0'); }, 'Ausdehnungsgefäss'],
        [function (x, y) { return stub(x, y) + P('sy', rp(x - 3.8, y - 2.8, 7.6, 5.6)) + T(x, y + 0.85, 'WMZ', 2.2, { a: 'm' }); }, 'Wärmezähler'],
        [function (x, y) { return stub(x, y) + strangreg(x, y, 'h', 2.6); }, 'Strangregulierventil'],
        [function (x, y) { return schlamm(x, y - 2, 2); }, 'Schlammabscheider'],
        [function (x, y) { return stub(x, y) + P('sy', rp(x - 3.8, y - 2.8, 7.6, 5.6)) + T(x, y + 1, 'BA', 2.8, { a: 'm' }); }, 'Systemtrenner BA']
      ];
      SYM.forEach(function (e, i) {
        var sx = i < 6 ? lx + 10 : lx + 77, sy = ly + 17 + (i % 6) * 10;
        sl += e[0](sx, sy) + T(sx + 12, sy + 1.2, e[1], 3.3, { k: 0.94 });
      });
      s += G(0.08, sl);

      /* Wärmepumpe Luft/Wasser, innen aufgestellt: Ventilator, Verdampfer, Verdichter, Verflüssiger, Expansionsventil, Regler; Luftkanäle oben */
      var wp = P('geraet', rp(26, 296, 90, 62)) + P('sy-l', 'M26 322H116');
      var ev = 'M34 314';
      for (var e = 0; e < 13; e++) ev += 'l2.4 -10l2.4 10';
      wp += P('sy', rp(32, 300, 66, 16)) + P('sy-l', ev);
      wp += C('sy', 107, 309, 5.4) + P('sy-l', 'M103.4 305.4l7.2 7.2M110.6 305.4l-7.2 7.2') + C('sy-v', 107, 309, 1) + T(107, 301.6, 'M2', 2.6, { a: 'm' });
      wp += C('sy', 40, 342, 6) + P('sy-l', 'M35 338.6L45.6 340.6M35 345.4L45.6 343.4') + T(46.6, 335.2, 'M1', 2.6);
      wp += P('sy', rp(84, 326, 12, 28)) + P('sy-l', 'M84 354L96 326');
      wp += P('sy-l', 'M40 316V336M46 342H84M90 326V321.4M90 318.6V316') + P('sy', fliege(90, 320, 'v', 2.2)) + P('sy-l', 'M86.6 323.4l6.8 -6.8m-2 0h2v2');
      wp += P('sy', rp(56, 328, 16, 8)) + T(64, 333.6, 'N1', 2.8, { a: 'm' }) + P('sy-l', 'M96 330H116M96 350H116');
      wp += P('kanal', rp(36, 266, 12, 30)) + P('f-gruen', 'M42 289l-3 -5h6z') + P('kanal-b', rp(94, 266, 12, 30)) + P('f-blau', 'M100 273l-3 5h6z');
      wp += T(42, 255.4, 'Ansaugung', 3, { a: 'm' }) + T(42, 261.6, 'AUL', 4, { a: 'm', b: 1, c: 'tg' }) + T(100, 255.4, 'Ausblas', 3, { a: 'm' }) + T(100, 261.6, 'FOL', 4, { a: 'm', b: 1, c: 'tb' });
      wp += boden(20, 122, 360) + T(71, 369.6, 'Luft/Wasser-Wärmepumpe', 4.2, { a: 'm' }) + T(71, 375.2, 'Innenaufstellung, A-7/W35: 18.5 kW', 3.4, { a: 'm' });
      s += G(0.15, wp);

      /* Wärmepumpenkreis: Vorlauf über die Ladegruppe zum Umschaltventil, Rücklauf von Puffer und Wassererwärmer */
      s += G(0.25, P('m-hvl', 'M116 330H118') + flex(118, 330, 'flex-r') + P('m-hrl d', 'M116 350H118') + flex(118, 350, 'flex-b'));
      s += L('hvl', weg([[130, 330], [190, 330], [190, 140], [266.8, 140]]), 0.3);
      s += L('hvl', weg([[270, 136.8], [270, 96], [326.6, 96]]), 0.55) + L('hvl', weg([[270, 143.2], [270, 300], [600, 300]]), 0.6);
      s += L('hrl', weg([[600, 348], [310, 348], [310, 120], [166, 120], [166, 350], [130, 350]], [[310, 300], [270, 120], [166, 330]]), 1.0);
      s += L('hrl', 'M326.6 204H310', 1.05);
      /* Füllen und Nachspeisen: Kaltwasser über Systemtrenner BA in den Rücklauf; Schlammabscheider im Rücklauf vor der Wärmepumpe */
      s += L('pwc', 'M44 140H80', 0.35) + L('hrl', 'M88 140H166', 0.4);
      s += G(0.45, P('f-gruen', 'M44 140l-4 -2.4v4.8z') + T(36, 141.4, 'KW', 4, { a: 'e', b: 1, c: 'tg' }) + P('sy', fliege(58, 140, 'h', 2.4)) +
        P('sy', rp(80, 136, 8, 8)) + T(84, 141.1, 'BA', 3, { a: 'm' }) + P('sy', fliege(110, 140, 'h', 2.4)) + C('knoten m-hrl', 166, 140, 0.8) +
        T(84, 130.6, 'Füllen und Nachspeisen', 3.4, { a: 'm' }) + T(84, 151, 'Systemtrenner BA', 3, { a: 'm' }));
      s += G(1.05, schlamm(222, 120, 3) + T(222, 112.6, 'Schlammabscheider mit Magnet', 3, { a: 'm' }));
      /* Ladegruppe -Q1 (gestrichelter Rahmen), Ausdehnungsgefäss, Sicherheitsventil, Manometer */
      var lg = P('grp', rp(156, 160, 44, 92));
      lg += hahnT(166, 168) + rv(166, 236, 'v', 1, 'f-blau') + hahnT(190, 168) + pumpeV(190, 206, 'o') + P('sy', fliege(190, 238, 'v', 3));
      lg += bez(204, 204, '-Q1', 'Ladepumpe WP') + T(152, 248.4, 'Ladegruppe WP', 3.8, { a: 'e' });
      lg += L('hrl d', 'M166 300H140V291', 0.4) + C('sy', 140, 284, 7) + P('sy-l', 'M133 284H147M136.6 284a3.4 2.6 0 0 1 6.8 0') + T(140, 274.4, 'EG', 4, { a: 'm' }) +
        P('sy', fliege(153, 300, 'h', 2.2)) + P('sy-l', 'M153 297.8V295.4m-1.6 0h3.2');
      lg += L('hvl d', 'M190 304H214V300.8M206 304V298.4', 0.45) + siv(214, 298, 2.8) + P('sy-l', 'M216.8 298H221V303M218.6 303L221 306L223.4 303M221 306V311') +
        C('sy', 206, 296, 2.4) + P('sy-l', 'M206 296l1.5 -1.5') + T(225, 297.4, 'SV 3 bar', 3.2);
      lg += C('knoten m-hrl', 310, 204, 0.8) + C('knoten m-hrl', 166, 300, 0.8) + C('knoten m-hvl', 190, 304, 0.8) + C('knoten m-hvl', 206, 304, 0.6);
      s += G(0.4, lg);
      /* Umschaltventil -Y1: AB von der Wärmepumpe, B zum Pufferspeicher, A zum Register im Wassererwärmer */
      s += G(0.5, dreiweg(270, 140, ['l', 'o', 'u'], 'u') + T(262, 136.4, 'AB', 3, { a: 'e' }) + T(266, 131, 'B', 3, { a: 'e' }) + T(266, 152, 'A', 3, { a: 'e' }) +
        bez(287, 138.6, '-Y1', 'Umschaltventil') + absperr(312, 96, 'h', 2.6));

      /* Pufferspeicher mit Fühlern und Entlüfter */
      var ps = speicher(330, 66, 50, 156) + stutzen(330, 96, 'l', 'VL') + stutzen(330, 204, 'l', 'RL') + stutzen(380, 96, 'r', 'VL') + stutzen(380, 204, 'r', 'RL');
      ps += fuehlerT(388, 128, 366) + fuehlerT(388, 186, 366) + bez(393, 127, '-B2', 'Fühler Puffer oben') + bez(393, 185, '-B3', 'Fühler Puffer unten');
      ps += P('sy-l', 'M355 66V60M355 56V51.6l-1.2 1.6M355 51.6l1.2 1.6') + P('sy', rp(352.6, 56, 4.8, 4)) + boden(326, 384, 224) +
        T(355, 233.6, 'Pufferspeicher', 4.2, { a: 'm' }) + T(355, 239.2, '500 Liter', 3.4, { a: 'm' });
      s += G(0.6, ps);

      /* Heizgruppe FBH (gemischt): Vorlauf vom Puffer unten in die Gruppe, oben zu den Wohnungen; Rücklauf über Rückschlagventil und Bypass zum Mischventil */
      var X = [548, 594, 640, 686, 732, 778];
      s += L('hvl', weg([[383.4, 96], [440, 96], [440, 240], [500, 240], [500, 40], [X[5], 40]]), 0.8);
      s += L('hrl', weg([[X[5] + 10, 50], [470, 50], [470, 252], [400, 252], [400, 204], [383.4, 204]], X.map(function (x) { return [x, 50]; }).concat([[500, 50], [470, 240]])), 1.2);
      s += L('hrl', 'M470 196H496.8', 1.3);
      var gr = P('grp', rp(456, 106, 64, 106)) + hahnT(470, 112) + rv(470, 160, 'v', 1, 'f-blau') + C('knoten m-hrl', 470, 196, 0.8) + P('sy', fliege(470, 230, 'v', 3));
      gr += hahnT(500, 112) + pumpeV(500, 160, 'o') + dreiweg(500, 196, ['u', 'l', 'o'], 'l') + P('sy', fliege(500, 230, 'v', 3));
      gr += T(492, 193, 'B', 3, { a: 'e' }) + T(497, 208, 'A', 3, { a: 'e' }) + T(497, 186, 'AB', 3, { a: 'e' });
      gr += bez(524, 158, '-Q2', 'Pumpe Heizgruppe') + bez(524, 194.6, '-Y2', 'Mischventil');
      gr += fuehlerT(509, 88, 500) + bez(514, 87, '-B6', 'Fühler Vorlauf') + P('sy-l', 'M500 70H505') + P('sy', rp(505, 67.4, 9, 5.2)) + T(509.5, 71.2, 'STB', 2.8, { a: 'm' }) + bez(518, 69, '-F1', 'STB 45 °C');
      gr += T(524, 209.6, 'Heizgruppe FBH', 4.2) + T(524, 215.2, 'Wohnungen 1 bis 6', 3.4);
      gr += P('sy-l', 'M' + X[5] + ' 40V34M' + X[5] + ' 30V25.6l-1.2 1.6M' + X[5] + ' 25.6l1.2 1.6') + P('sy', rp(X[5] - 2.4, 30, 4.8, 4)) + T(X[5] - 4, 29.4, 'Entlüfter', 3, { a: 'e' });
      s += G(1.0, gr);
      /* Wohnungen: Fussbodenheizung mit Wärmezähler (Rücklauf) und Strangregulierventil, zwei Steigzonen */
      var wo = '', NR = [1, 3, 5, 2, 4, 6];
      X.forEach(function (x, i) {
        wo += L('hvl d', 'M' + x + ' 40V78', 1.3 + i * 0.05) + L('hrl d', 'M' + (x + 10) + ' 78V50', 1.35 + i * 0.05);
        var m = 'M' + x + ' 78V100';
        for (var j = 0; j < 5; j++) m += 'h2' + (j % 2 ? 'V100' : 'V82');
        m += 'V78';
        wo += G(1.4 + i * 0.05, P('fbh', rp(x - 4, 79, 18, 25)) + P('m-hvl d', m) + absperr(x, 58, 'v', 2.2) + P('sy', rp(x + 6.4, 61, 7.2, 8)) + T(x + 10, 66.2, 'WMZ', 2, { a: 'm' }) +
          strangreg(x + 10, 73.4, 'v', 2) + (i < 5 ? C('knoten m-hvl', x, 40, 0.7) + C('knoten m-hrl', x + 10, 50, 0.7) : '') + T(x + 5, 111.6, 'Wohnung ' + NR[i], 3.4, { a: 'm' }));
      });
      wo += G(1.6, P('sy-l', 'M' + (X[0] - 6) + ' 115v2H' + (X[2] + 16) + 'v-2M' + (X[3] - 6) + ' 115v2H' + (X[5] + 16) + 'v-2') +
        T((X[0] + X[2] + 10) / 2, 123, 'Steigzone 1', 3.6, { a: 'm' }) + T((X[3] + X[5] + 10) / 2, 123, 'Steigzone 2', 3.6, { a: 'm' }) +
        T(X[0] - 6, 34, 'Vorlauf und Rücklauf zu den Wohnungsverteilern', 3.2));
      s += wo;
      /* Detail Wohnungsverteiler: Kugelhähne, Wärmezähler, Verteiler mit Durchflussmessern, Sammler mit Stellantrieben */
      var dv = P('tab', rp(696, 130, 126, 92)) + T(700, 137.6, 'Detail Wohnungsverteiler', 4.4, { b: 1, k: 0.9 }) + T(700, 142.8, 'typisch, je Wohnung', 3.2);
      dv += L('hvl d', 'M696 156H724', 1.7) + L('hrl d', 'M724 172H696', 1.7) + P('bal-r', rp(724, 154.2, 88, 3.6)) + P('bal-b', rp(724, 170.2, 88, 3.6));
      dv += kugelhahn(703, 156, 'h', 2) + kugelhahn(703, 172, 'h', 2) + P('sy-l', 'M714 156V152.4') + C('sy', 714, 150, 2.4) + T(714, 151.25, 'T', 3.4, { a: 'm' }) +
        P('sy', rp(709, 168.6, 10, 6.8)) + T(714, 173, 'WMZ', 2.6, { a: 'm' });
      [740, 760, 780, 800].forEach(function (x, i) {
        var m = 'M' + x + ' 194V205h2V197h2V205h2V197h2V194';
        dv += L('hvl d', weg([[x, 157.8], [x, 194]], [[x, 172]]), 1.8 + i * 0.05) + L('hrl d', 'M' + (x + 8) + ' 194V173.8', 1.85 + i * 0.05) +
          P('sy', rp(x - 1.2, 160.4, 2.4, 4.4)) + P('fbh', rp(x - 2, 194, 12, 14)) + P('m-hvl d', m) + P('sy', fliege(x + 8, 184, 'v', 2)) +
          P('sy-l', 'M' + (x + 10) + ' 184H' + (x + 11)) + P('sy', rp(x + 11, 182, 4, 4)) + T(x + 13, 185.1, 'M', 2.6, { a: 'm' });
      });
      dv += T(768, 151.4, 'Verteiler mit Durchflussmessern', 3, { a: 'm' }) + T(766, 215.6, 'Heizkreise, Stellantriebe am Sammler', 3, { a: 'm' });
      s += G(1.7, dv);

      /* Wassererwärmer: Register WP, Fühler, Heizeinsatz, Warmwasser, Zirkulation mit Pumpe, Kaltwasser mit Sicherheitsgruppe */
      var we = speicher(600, 262, 70, 120) + stutzen(600, 300, 'l') + stutzen(600, 348, 'l') + stutzen(650, 262, 'o') + stutzen(670, 274, 'r') + stutzen(670, 374, 'r') +
        T(606, 297.2, 'VL', 3) + T(606, 352.8, 'RL', 3) + T(664.4, 279.4, 'ZK', 3, { a: 'e' }) + T(664.4, 369.4, 'KW', 3, { a: 'e' });
      var rg = 'M600 300H606';
      for (var q = 0; q < 12; q++) rg += q % 2 ? 'l-12 4' : 'l12 4';
      we += P('reg', rg + 'H600') + fuehlerT(678, 292, 660) + fuehlerT(678, 336, 660) + bez(683, 291, '-B4', 'Fühler WW oben') + bez(683, 335, '-B5', 'Fühler WW unten');
      we += P('sy-l', 'M640 360H670') + P('sy', rp(670, 356, 7, 8)) + P('sy-l', 'M674.2 357.4l-2 3h2.4l-2 3') + bez(686, 359.6, '-E1', 'Heizeinsatz 6 kW') + T(694.6, 359.6, '*', 4.6, { c: 'tr', b: 1 });
      we += boden(596, 674, 384) + T(635, 393, 'Wassererwärmer', 4.2, { a: 'm' }) + T(635, 398.6, '800 Liter, Register WP', 3.4, { a: 'm' });
      s += G(0.7, we);
      s += L('pwh', weg([[650, 258.6], [650, 250], [720, 250], [720, 238]]), 1.5) + L('pwhc', weg([[760, 238], [760, 274], [673.4, 274]]), 1.55) + L('pwc', weg([[800, 374], [673.4, 374]]), 1.5);
      s += G(1.6, P('f-rot', 'M720 234l-2.4 4h4.8z') + T(720, 230.4, 'WW', 4, { a: 'm', b: 1, c: 'tr' }) + P('f-orange', 'M760 242l-2.4 -4h4.8z') + T(760, 233, 'ZK', 4, { a: 'm', b: 1, c: 'to' }) +
        absperr(744, 274, 'h', 2.4) + rv(730, 274, 'h', -1, 'f-orange', 2.4) + pumpeV(712, 274, 'l', 3.8) + T(712, 266.4, '-Q3', 4.4, { a: 'm' }) +
        P('f-gruen', 'M800 374l4 -2.4v4.8z') + T(807, 375.6, 'KW', 4, { b: 1, c: 'tg' }) + absperr(756, 374, 'h', 2.4) + kasten(742, 374, 'h', 'rfv', 2.4) +
        L('pwc d', 'M720 374V366.8', 1.6) + siv(720, 364, 2.8) + P('sy-l', 'M722.8 364H727V369M724.6 369L727 372L729.4 369') + C('knoten m-pwc', 720, 374, 0.7) + T(720, 355.4, 'SV 6 bar', 2.8, { a: 'm' }));
      /* Hinweis zum Heizeinsatz (rot) */
      s += G(1.8, T(336, 364, '* Heizeinsatz -E1:', 4.6, { b: 1, c: 'tr' }) + T(340, 370.6, '- Nachheizung Warmwasser auf 60 °C', 4, { c: 'tr' }) +
        T(340, 376.6, '- Freigabe und Zeitprogramm über die Regelung der WP', 4, { c: 'tr' }));
      return s;
    }
    /* ---------- Blatt L-01: Prinzipschema Komfortlüftung je Wohnung ---------- */
    /* Kanal waagrecht als Doppellinie in der Farbe des Mediums mit Mittellinie; iso: dampfdicht gedämmt (Strich-Punkt aussen) */
    function kanalH(m, x0, x1, y, iso) {
      var s = P('m-' + m + ' lm', 'M' + x0 + ' ' + R(y - 2.4) + 'H' + x1 + 'M' + x0 + ' ' + R(y + 2.4) + 'H' + x1) + P('mitte', 'M' + x0 + ' ' + y + 'H' + x1);
      return s + (iso ? P('iso', 'M' + x0 + ' ' + R(y - 4.4) + 'H' + x1 + 'M' + x0 + ' ' + R(y + 4.4) + 'H' + x1) : '');
    }
    /* Pfeil in Fliessrichtung ('r' oder 'l'), gefüllt in der Farbe des Mediums */
    function pfeilH(x, y, dir, cls, a) {
      a = a || 2.2;
      return P(cls, dir === 'r' ? 'M' + R(x + a) + ' ' + y + 'l' + R(-2 * a) + ' ' + R(-a) + 'v' + R(2 * a) + 'z' : 'M' + R(x - a) + ' ' + y + 'l' + R(2 * a) + ' ' + R(-a) + 'v' + R(2 * a) + 'z');
    }
    /* Wetterschutzgitter an der Fassade (h = halbe Höhe) */
    function gitter(x, y, h) {
      var l = '';
      for (var k = -h + 1.4; k <= h - 1.4; k += 2.6) l += 'M' + R(x - 3) + ' ' + R(y + k - 1) + 'l6 2';
      return P('sy', rp(x - 3, y - h, 6, 2 * h)) + P('sy-l', l);
    }
    /* Filter: Rahmen mit Zickzack (Taschen) */
    function filterL(x, y, h) {
      h = h || 7; var d = 'M' + R(x - 3.5) + ' ' + R(y - h);
      for (var i = 1; i <= 4; i++) d += 'L' + R(x + (i % 2 ? 3.5 : -3.5)) + ' ' + R(y - h + i * h / 2);
      return P('sy', rp(x - 3.5, y - h, 7, 2 * h)) + P('sy-l', d);
    }
    /* Ventilator: Kreis mit Dreieck, Spitze in Förderrichtung */
    function luefterL(x, y, dir, r) {
      r = r || 6; var k = dir === 'r' ? 1 : -1;
      return C('sy', x, y, r) + P('sy-l', 'M' + R(x - k * r * 0.5) + ' ' + R(y - r * 0.866) + 'L' + R(x + k * r) + ' ' + y + 'L' + R(x - k * r * 0.5) + ' ' + R(y + r * 0.866));
    }
    /* Lufterhitzer (Vorheizregister): Rahmen mit Diagonale und Plus */
    function erhitzer(x, y, h) {
      h = h || 7;
      return P('sy', rp(x - 4, y - h, 8, 2 * h)) + P('sy-l', 'M' + R(x - 4) + ' ' + R(y + h) + 'L' + R(x + 4) + ' ' + R(y - h)) + T(x - 1.6, y - h * 0.25, '+', 3.6, { a: 'm' });
    }
    /* Luftklappe mit Antrieb: Kreis mit Klappenblatt, Antrieb oben oder rechts ('r') */
    function klappe(x, y, seite) {
      var s = C('sy', x, y, 2.6) + P('sy-l', 'M' + R(x - 1.9) + ' ' + R(y + 1.9) + 'L' + R(x + 1.9) + ' ' + R(y - 1.9)) + C('sy-v', x, y, 0.6);
      return seite === 'r' ? s + P('sy-l', 'M' + R(x + 2.6) + ' ' + y + 'H' + R(x + 4.4)) + P('sy', rp(x + 4.4, y - 2.6, 5.2, 5.2)) + T(x + 7, y + 1.35, 'M', 3.8, { a: 'm' })
        : s + P('sy-l', 'M' + x + ' ' + R(y - 2.6) + 'V' + R(y - 4.4)) + P('sy', rp(x - 2.6, y - 9.6, 5.2, 5.2)) + T(x, y - 5.65, 'M', 3.8, { a: 'm' });
    }
    /* Schalldämpfer auf einem waagrechten Kanal: Gehäuse mit Kulissen oben und unten */
    function daempferL(x0, x1, y, h) {
      h = h || 6.5; var b = h * 0.46, l = '';
      for (var x = x0 + 1.4; x < x1 - 1.6; x += 2.2) l += 'M' + R(x) + ' ' + R(y - h) + 'l1.4 ' + R(h - b) + 'M' + R(x) + ' ' + R(y + b) + 'l1.4 ' + R(h - b);
      return P('sy', rp(x0, y - h, x1 - x0, 2 * h)) + P('sy-l', l + 'M' + x0 + ' ' + R(y - b) + 'H' + x1 + 'M' + x0 + ' ' + R(y + b) + 'H' + x1);
    }
    /* Ventil im Raum (Grundriss): Kreis, Dreieck nach unten = Zuluft (rot), nach oben = Abluft (gelb) */
    function ventilP(x, y, zu) {
      return C('sy', x, y, 3.4) + P(zu ? 'f-rot' : 'f-gelb', zu ? 'M' + x + ' ' + R(y + 2) + 'l-2 -3.4h4z' : 'M' + x + ' ' + R(y - 2) + 'l-2 3.4h4z');
    }
    /* Überströmung: Pfeil nach oben über eine Wand bei y */
    function ueberL(x, y) { return P('sy-l', 'M' + x + ' ' + R(y + 6) + 'V' + R(y - 2.6)) + P('sy-f', 'M' + x + ' ' + R(y - 6) + 'l-1.8 3.4h3.6z'); }

    function lueftung() {
      var s = '';
      var hw = 'Achtung: Prinzipschema, nicht massstäblich. Luftmengen und Dimensionen gemäss Ausführungsplan.', hwb = br(hw, 5.4, 1) * 0.9;
      s += G(0.05, P('hinw', rp(120, 18, hwb + 8, 13)) + T(124, 27.8, hw, 5.4, { b: 1, k: 0.9, c: 'tr' }));
      /* Symbole (Legende oben links) */
      var lx = 16, ly = 38, sl = P('tab', rp(lx, ly, 134, 78) + 'M' + lx + ' ' + (ly + 10) + 'h134') + T(lx + 3, ly + 7.2, 'Symbole', 4.6, { b: 1, k: 0.9 });
      function stub(x, y) { return P('sy-l', 'M' + (x - 6) + ' ' + y + 'H' + (x + 6)); }
      var SYM = [
        [function (x, y) { return gitter(x, y, 4); }, 'Wetterschutzgitter'],
        [function (x, y) { return stub(x, y) + filterL(x, y, 4); }, 'Filter'],
        [function (x, y) { return P('sy', rp(x - 4, y - 4, 8, 8)) + P('sy-l', 'M' + (x - 4) + ' ' + (y - 4) + 'l8 8M' + (x + 4) + ' ' + (y - 4) + 'l-8 8'); }, 'Wärmerückgewinnung'],
        [function (x, y) { return stub(x, y) + luefterL(x, y, 'r', 3.6); }, 'Ventilator'],
        [function (x, y) { return stub(x, y) + erhitzer(x, y, 4); }, 'Vorheizregister'],
        [function (x, y) { return stub(x - 3, y) + klappe(x - 3, y, 'r'); }, 'Luftklappe mit Antrieb'],
        [function (x, y) { return stub(x, y) + daempferL(x - 6, x + 6, y, 4); }, 'Schalldämpfer'],
        [function (x, y) { return fuehlerT(x + 2, y, x - 6); }, 'Temperaturfühler'],
        [function (x, y) { return ventilP(x, y, true); }, 'Zuluftventil'],
        [function (x, y) { return ventilP(x, y, false); }, 'Abluftventil'],
        [function (x, y) { return P('sy-l', 'M' + (x - 6) + ' ' + (y + 1) + 'H' + (x - 2) + 'M' + (x + 2) + ' ' + (y + 1) + 'H' + (x + 6) + 'M' + x + ' ' + (y + 4) + 'V' + (y - 1)) + P('sy-f', 'M' + x + ' ' + (y - 4) + 'l-1.6 3h3.2z'); }, 'Überströmung'],
        [function (x, y) { return P('m-was d', 'M' + (x - 2) + ' ' + (y - 4) + 'V' + (y + 1) + 'a2 2 0 0 0 4 0V' + (y - 2)); }, 'Kondensat mit Siphon']
      ];
      SYM.forEach(function (e, i) {
        var sx = i < 6 ? lx + 10 : lx + 77, sy = ly + 17 + (i % 6) * 10;
        sl += e[0](sx, sy) + T(sx + 12, sy + 1.2, e[1], 3.3, { k: 0.94 });
      });
      s += G(0.08, sl);

      /* Fassade mit Wetterschutzgittern: Aussenluft oben, Fortluft unten, Abstand nach SIA 382/1 */
      var fa = P('w-beton', rp(66, 124, 8, 31.6) + rp(66, 164.4, 8, 121.2) + rp(66, 294.4, 8, 35.6)) +
        P('w-netz', schraffur(66, 124, 74, 155.6, 1.6, true) + schraffur(66, 164.4, 74, 285.6, 1.6, true) + schraffur(66, 294.4, 74, 330, 1.6, true)) + T(70, 338, 'Fassade', 3.4, { a: 'm' });
      fa += gitter(63, 160, 9) + gitter(63, 290, 9) + T(57, 161.2, 'Aussenluft', 3.4, { a: 'e' }) + T(57, 291.2, 'Fortluft', 3.4, { a: 'e' });
      fa += P('mass', 'M56 172V278M54.6 173.4l2.8 -2.8M54.6 279.4l2.8 -2.8') + T(22, 222, 'Abstand AUL / FOL', 3.2) + T(22, 226.6, 'gemäss SIA 382/1', 3.2);
      s += G(0.12, fa);
      s += G(0.18, kanalH('aul', 66, 170, 160, true) + kanalH('fol', 66, 170, 290, true) + pfeilH(120, 160, 'r', 'f-hgruen') + pfeilH(120, 290, 'l', 'f-blau') +
        flagge(84, 150, 'AUL', 3) + T(98, 151.1, 'DN 160, dampfdicht gedämmt', 3) + flagge(84, 300, 'FOL', 3) + T(98, 301.1, 'DN 160, dampfdicht gedämmt', 3));

      /* Komfortlüftungsgerät: Fühler, Vorheizregister, Filter, Wärmerückgewinnung, Sommer-Bypass, Ventilatoren, Kondensat */
      var g = P('geraet', rp(170, 118, 230, 200));
      g += P('m-aul d', 'M170 160H262') + P('m-abl d', 'M400 160H306') + P('m-fol d', 'M262 290H170') + P('m-zul d', 'M306 290H400');
      g += P('m-aul d', weg([[250, 160], [250, 136], [322, 136], [322, 290]], [[322, 160]])) + P('f-hgruen', 'M322 214l-1.8 -3.6h3.6z');
      g += P('sy', rp(262, 146, 44, 158)) + P('m-aul d', 'M262 160L284 225') + P('m-zul d', 'M284 225L306 290') + P('m-abl d', 'M306 160L284 225') + P('m-fol d', 'M284 225L262 290');
      g += T(258, 222, 'Wärmerückgewinnung', 4, { a: 'e' }) + T(258, 227, 'Gegenstrom-Plattentauscher', 3, { a: 'e' });
      g += P('sy-l', 'M180 160V165.6') + C('sy', 180, 168, 2.4) + T(180, 169.25, 'T', 3.4, { a: 'm' }) + bez(180, 180, '-B1', 'Fühler AUL', 'm');
      g += erhitzer(202, 160) + bez(202, 180, '-E1', 'Vorheizregister', 'm');
      g += filterL(232, 160) + T(232, 179, 'Filter', 3.6, { a: 'm' }) + T(232, 183.6, 'ISO ePM1 50 %', 3, { a: 'm' });
      g += filterL(372, 160) + T(372, 179, 'Filter', 3.6, { a: 'm' }) + T(372, 183.6, 'ISO ePM10 50 %', 3, { a: 'm' });
      g += klappe(286, 136) + bez(293, 127.6, '-Y1', 'Sommer-Bypass');
      g += luefterL(222, 290, 'l') + bez(222, 272, '-M2', 'Ventilator Fortluft', 'm') + luefterL(365, 290, 'r') + bez(365, 272, '-M1', 'Ventilator Zuluft', 'm');
      g += P('sy-l', 'M340 290V295.6') + C('sy', 340, 298, 2.4) + T(340, 299.25, 'T', 3.4, { a: 'm' }) + bez(340, 309.6, '-B2', 'Fühler ZUL', 'm');
      g += pfeilH(243, 160, 'r', 'f-hgruen', 1.8) + pfeilH(340, 160, 'l', 'f-gelb', 1.8) + pfeilH(190, 290, 'l', 'f-blau', 1.8) + pfeilH(388, 290, 'r', 'f-rot', 1.8);
      g += P('m-was d', 'M284 304V330a3.5 3.5 0 0 0 7 0V325H316V340') + P('f-braun', 'M316 344l-2 -4h4z') + T(320, 338, 'Kondensat mit Siphon', 3.2) + T(320, 342.4, 'an Schmutzabwasser', 3);
      g += T(215, 327.4, 'Komfortlüftungsgerät', 4.2, { a: 'm' }) + T(215, 333, 'Wohnungslüftung, Auslegung 130 m³/h', 3.4, { a: 'm' });
      s += G(0.25, g);

      /* Zuluft und Abluft mit Schalldämpfern zu Verteilkasten und Sammelkasten */
      var kz = kanalH('abl', 400, 462, 160) + kanalH('zul', 400, 462, 290) + daempferL(410, 434, 160) + daempferL(410, 434, 290);
      kz += pfeilH(452, 160, 'l', 'f-gelb') + pfeilH(452, 290, 'r', 'f-rot') + T(422, 150.4, 'Schalldämpfer', 3, { a: 'm' }) + T(422, 303.4, 'Schalldämpfer', 3, { a: 'm' });
      kz += flagge(404, 174, 'ABL', 3) + T(418, 175.1, 'DN 160', 3) + flagge(404, 278, 'ZUL', 3) + T(418, 279.1, 'DN 160', 3);
      kz += P('geraet', rp(462, 134, 26, 40)) + P('geraet', rp(462, 268, 26, 40)) + T(475, 180.6, 'Sammelkasten Abluft', 3, { a: 'm' }) + T(475, 314.6, 'Verteilkasten Zuluft', 3, { a: 'm' });
      s += G(0.6, kz);

      /* Wohnung als Zonenschema: Abluftzone, Überströmzone, Zuluftzone; Raumanschlüsse je 2 × DN 75 in der Betondecke */
      var AB = [[588.5, 140, 40, 'Küche'], [681.5, 146, 50, 'Bad'], [774, 152, 40, 'Dusche / WC']];
      var ZU = [[577, 274, 40, 'Wohnen / Essen'], [646.5, 282, 30, 'Schlafen'], [716, 290, 30, 'Zimmer 1'], [785.5, 298, 30, 'Zimmer 2']];
      var UA = [623, 716, 808], UZ = [600, 669, 739, 808];
      function wandH(y, gaps) { var d = 'M530 ' + y; gaps.forEach(function (x) { d += 'H' + (x - 4) + 'M' + (x + 4) + ' ' + y; }); return d + 'H820'; }
      var w = P('geraet', rp(530, 64, 290, 248)) + P('wand-l', wandH(164, UA) + wandH(212, UZ) + 'M542 64V312M635 64V164M728 64V164M612 212V312M681 212V312M751 212V312');
      w += T(530, 58.6, 'Wohnung, Zonenschema', 4.2, { b: 1, k: 0.9 });
      w += T(537.2, 114, 'Abluftzone', 3.4, { a: 'm', r: -90 }) + T(537.2, 188, 'Überströmzone', 3.4, { a: 'm', r: -90 }) + T(537.2, 262, 'Zuluftzone', 3.4, { a: 'm', r: -90 });
      w += T(681, 189.4, 'Korridor / Entrée', 3.8, { a: 'm' }) + T(681, 195, 'Überströmung zwischen den Zonen', 3, { a: 'm' });
      UA.forEach(function (x) { w += ueberL(x, 164); });
      UZ.forEach(function (x) { w += ueberL(x, 212); });
      s += G(0.9, w);
      var lt = '';
      AB.forEach(function (r) { lt += P('m-abl d', 'M488 ' + r[1] + 'H' + r[0] + 'V113.4') + T(r[0], 74, r[3], 3.8, { a: 'm' }) + ventilP(r[0], 110, false) + T(r[0] + 6, 111.2, r[2] + ' m³/h', 3.2); });
      ZU.forEach(function (r) { lt += P('m-zul d', 'M488 ' + r[1] + 'H' + r[0] + 'V253.4') + T(r[0], 222, r[3], 3.8, { a: 'm' }) + ventilP(r[0], 250, true) + T(r[0] + 6, 251.2, r[2] + ' m³/h', 3.2); });
      lt += T(588.5, 80, 'Dampfabzug Umluft *', 3, { a: 'm', c: 'tr' }) + T(594.5, 115.8, 'mit Fettfilter', 3);
      lt += T(492, 136.4, 'je 2 × DN 75', 3) + T(492, 270.4, 'je 2 × DN 75', 3);
      s += G(1.2, lt);

      /* Hinweis Küche (rot) */
      s += G(1.8, T(300, 362, '* Dampfabzug Küche:', 4.6, { b: 1, c: 'tr' }) + T(304, 368.6, '- im Umluftbetrieb mit Aktivkohlefilter', 4, { c: 'tr' }) +
        T(304, 374.6, '- nicht an die Komfortlüftung angeschlossen', 4, { c: 'tr' }));
      return s;
    }
    /* Zonenraster am Blattrand wie auf den Schemas (Spalten 1 bis 8, Zeilen A bis F) */
    function zonen() {
      var x0 = 13, y0 = 13, x1 = 827, y1 = 581, wx = (x1 - x0) / 8, wy = (y1 - y0) / 6, d = '', s = '';
      for (var i = 1; i < 8; i++) d += 'M' + R(x0 + i * wx) + ' 6V' + y0 + 'M' + R(x0 + i * wx) + ' ' + y1 + 'V588';
      for (var j = 1; j < 6; j++) d += 'M6 ' + R(y0 + j * wy) + 'H' + x0 + 'M' + x1 + ' ' + R(y0 + j * wy) + 'H834';
      for (i = 0; i < 8; i++) s += T(x0 + (i + 0.5) * wx, 11.3, String(i + 1), 4, { a: 'm' }) + T(x0 + (i + 0.5) * wx, 586.3, String(i + 1), 4, { a: 'm' });
      for (j = 0; j < 6; j++) s += T(9.5, y0 + (j + 0.5) * wy + 1.4, 'ABCDEF'.charAt(j), 4, { a: 'm' }) + T(830.5, y0 + (j + 0.5) * wy + 1.4, 'ABCDEF'.charAt(j), 4, { a: 'm' });
      return P('rahmen', rp(x0, y0, x1 - x0, y1 - y0)) + P('tab', d) + s;
    }
    /* Tabelle mit Titel: spalten = linke Kanten relativ zu x, zeilen = Listen von Texten; fett = Index der fetten Zeilen */
    function tabelle(x, y, w, h, titel, kopf, spalten, zeilen, o) {
      o = o || {};
      var g = o.g || 4.4, zh = o.zh || 7.6, s = T(x + w / 2, y + 10.6, titel, 8, { b: 1, k: 0.84, a: 'm' }), d = rp(x, y, w, h);
      var y1 = y + 15, y2 = y1 + 9;
      d += 'M' + x + ' ' + y1 + 'H' + (x + w) + 'M' + x + ' ' + y2 + 'H' + (x + w);
      spalten.slice(1).forEach(function (c) { d += 'M' + R(x + c) + ' ' + y1 + 'V' + R(o.bis || y + h); });
      kopf.forEach(function (k, i) { s += T(x + spalten[i] + 2.4, y2 - 2.6, k, g, { b: 1, k: 0.84 }); });
      var yy = y2;
      zeilen.forEach(function (z) {
        z.forEach(function (t, i) { if (t) s += T(x + spalten[i] + 2.4, yy + zh - 2.2, t, g, { k: 0.84, c: t.charAt(t.length - 1) === '*' ? 'tr' : '' }); });
        yy += zh; d += 'M' + x + ' ' + R(yy) + 'H' + (x + w);
      });
      return { s: P('tab', d) + s, y: yy };
    }

    function blatt(nr, label, inhalt, aktiv) {
      return '<svg class="pz' + (aktiv ? ' is-sicht' : '') + '" data-b="' + nr + '" viewBox="0 0 840 594" role="img" aria-label="' + label + '">' +
        '<rect class="papier" width="840" height="594"/><path class="rahmen" d="M6 6H834V588H6Z"/>' + inhalt + '</svg>';
    }

    /* Blatt A-01: Grundriss links, rechte Spalte mit Legenden und Plankopf */
    function blattA() {
      var xr = 598, w = 236, s = ausfuehrung();
      s += P('rahmen', 'M' + xr + ' 6V588');
      s += G(0, kennLegende(xr, 6, w, 112) + symLegende(xr, 118, w, 196));
      var k = plankopf(xr, 314, w, {
        felder: [['Gez. AP', 'Dat. 01.12.2026'], ['Mst. 1:50', 'Arch. 24.11.2026'], ['Gr. A1', 'Rev. 08.12.2026']], art: 'Ausführungsplan', artC: 'tg',
        zeilen: [['Untergeschoss', 'g'], ['Beispielprojekt', 'b'], ['Mehrfamilienhaus mit 6 Wohnungen', 'b'], ['Neubau', 'b'], ['Kanton Aargau', 'b']]
      });
      s += G(0, k.s + htLegende(xr, 314 + k.h, w, 588 - 314 - k.h));
      return s;
    }
    function blattS() {
      var s = sanitaer(), y0 = 392;
      s += P('rahmen', 'M6 ' + y0 + 'H834');
      var k = plankopf(6, y0, 232, {
        felder: [['Gez. AP', 'Dat. 01.12.2026'], ['Mst. A1 1:50', 'Nr. S-01'], ['Gr.', 'Rev.']], art: 'Sanitärschema', artC: 'tr',
        zeilen: [['MFH Neubau', 'bf'], ['Beispielprojekt', 'bf'], ['Eigentümer / Bauherr:', 'bf'], ['', 'l'], ['Architekt / Verwalter:', 'bf'], ['', 'l']]
      });
      s += G(0, k.s + htLegende(6, y0 + k.h, 232, 588 - y0 - k.h) + luTabelle(238, y0, 370, 196) + bewilligung(608, y0, 226, 196));
      return s;
    }

    function blattH() {
      var s = zonen() + heizung(), y0 = 410;
      var k = plankopf(13, y0, 232, {
        felder: [['Gez. AP', 'Dat. 01.12.2026'], ['Mst. o.M.', 'Nr. H-01'], ['Gr. A1', 'Rev.']], art: 'Heizungsschema', artC: 'tr',
        zeilen: [['MFH Neubau', 'bf'], ['Beispielprojekt', 'bf'], ['Prinzipschema Heizung', 'b'], ['Wärmepumpe, Puffer, Wassererwärmer', 'b']]
      });
      var kl = tabelle(245, y0, 330, 171, 'Komponentenliste', ['Pos.', 'Bezeichnung', 'Angaben'], [0, 34, 196], [
        ['-B1', 'Aussenfühler, Nordfassade', 'Witterungsführung WP'], ['WP', 'Luft/Wasser-Wärmepumpe, Innenaufstellung', 'A-7/W35: 18.5 kW'],
        ['-Q1', 'Ladepumpe Wärmepumpe', 'drehzahlgeregelt'], ['-Y1', 'Umschaltventil Heizung / Warmwasser', '3-Weg mit Antrieb'],
        ['EG', 'Ausdehnungsgefäss', '140 Liter, Vordruck 1.0 bar'], ['SV', 'Sicherheitsventil Heizung', '3 bar'],
        ['SA', 'Schlammabscheider mit Magnet', 'im Rücklauf vor der WP'], ['BA', 'Füllen und Nachspeisen', 'Systemtrenner BA'], ['PS', 'Pufferspeicher', '500 Liter'],
        ['-B2 / -B3', 'Fühler Puffer oben / unten', 'Tauchhülse'], ['-Y2', 'Mischventil Heizgruppe FBH', '3-Weg mit Antrieb'],
        ['-Q2', 'Pumpe Heizgruppe FBH', 'drehzahlgeregelt'], ['-B6', 'Fühler Vorlauf Heizgruppe', 'Anlegefühler'],
        ['-F1', 'Sicherheitstemperaturbegrenzer FBH', 'eingestellt auf 45 °C'], ['WE', 'Wassererwärmer mit Register', '800 Liter'],
        ['-B4 / -B5', 'Fühler Wassererwärmer oben / unten', 'Tauchhülse'], ['-E1', 'Heizeinsatz Wassererwärmer', '6 kW *'],
        ['-Q3', 'Zirkulationspumpe Warmwasser', 'mit Zeitprogramm'], ['WMZ', 'Wärmezähler je Wohnung', '6 Stück, im Rücklauf']]);
      var ew = tabelle(575, y0, 252, 171, 'Einstellwerte', ['Einstellung', 'Wert'], [0, 160], [
        ['Vorlauf Fussbodenheizung max.', '35 °C'], ['Sicherheitstemperaturbegrenzer', '45 °C'], ['Heizgrenze', '16 °C'], ['Warmwasser', '60 °C'],
        ['Zirkulation Rücklauf', 'min. 55 °C'], ['Anlagedruck kalt', '1.5 bar'], ['Vordruck Ausdehnungsgefäss', '1.0 bar']], { bis: y0 + 24 + 7 * 7.6 });
      var yh = ew.y, hi = '';
      hi += T(578, yh + 8, 'Hinweise', 4.6, { b: 1, k: 0.9 }) + T(578, yh + 14.6, 'Füllwasser nach SWKI BT 102-01', 4.2, { k: 0.9 }) +
        T(578, yh + 20.6, 'Hydraulischer Abgleich aller Heizkreise', 4.2, { k: 0.9 }) + T(578, yh + 26.6, 'Dämmung der Leitungen nach Energiegesetz AG', 4.2, { k: 0.9 });
      hi += P('tab', 'M575 ' + R(yh + 31) + 'H827') + T(578, yh + 39, 'Freigabe', 4.6, { b: 1, k: 0.9 }) + T(578, yh + 46, 'Gebäudetechnikplaner Heizung', 4.2, { k: 0.9 }) +
        T(578, yh + 52.6, 'Firma: Adera Partner GmbH', 4.2, { k: 0.9 }) + T(578, yh + 59.2, 'Ort / Datum:', 4.2, { k: 0.9 }) + T(578, yh + 65.8, 'Unterschrift:', 4.2, { k: 0.9 });
      s += G(0, P('rahmen', 'M13 ' + y0 + 'H827') + k.s + htLegende(13, y0 + k.h, 232, 581 - y0 - k.h) + kl.s + ew.s + hi);
      return s;
    }

    function blattL() {
      var s = zonen() + lueftung(), y0 = 410;
      var k = plankopf(13, y0, 232, {
        felder: [['Gez. AP', 'Dat. 01.12.2026'], ['Mst. o.M.', 'Nr. L-01'], ['Gr. A1', 'Rev.']], art: 'Lüftungsschema', artC: 'tb',
        zeilen: [['MFH Neubau', 'bf'], ['Beispielprojekt', 'bf'], ['Prinzipschema Lüftung', 'b'], ['Komfortlüftung je Wohnung', 'b']]
      });
      var lm = tabelle(245, y0, 330, 171, 'Luftmengen', ['Raum', 'Zone', 'Zuluft m³/h', 'Abluft m³/h', 'Anschluss'], [0, 70, 136, 196, 256], [
        ['Wohnen / Essen', 'Zuluft', '40', '', '2 × DN 75'], ['Schlafen', 'Zuluft', '30', '', '2 × DN 75'], ['Zimmer 1', 'Zuluft', '30', '', '2 × DN 75'],
        ['Zimmer 2', 'Zuluft', '30', '', '2 × DN 75'], ['Küche', 'Abluft', '', '40', '2 × DN 75'], ['Bad', 'Abluft', '', '50', '2 × DN 75'],
        ['Dusche / WC', 'Abluft', '', '40', '2 × DN 75'], ['Korridor / Entrée', 'Überströmung', '', '', 'Überströmelemente'], ['Total', '', '130', '130', 'ausgeglichen']],
        { bis: y0 + 24 + 9 * 7.6 });
      var yl = lm.y, kl = '';
      kl += T(248, yl + 8, 'Kanäle und Leitungen', 4.6, { b: 1, k: 0.9 }) + T(248, yl + 14.6, 'Aussenluft und Fortluft: DN 160, dampfdicht gedämmt', 4.2, { k: 0.9 }) +
        T(248, yl + 20.6, 'Zuluft und Abluft: DN 160 bis Verteilkasten und Sammelkasten', 4.2, { k: 0.9 }) +
        T(248, yl + 26.6, 'Raumanschlüsse: je 2 × DN 75 in der Betondecke', 4.2, { k: 0.9 }) + T(248, yl + 32.6, 'Abstand Aussenluft / Fortluft gemäss SIA 382/1', 4.2, { k: 0.9 });
      var gd = tabelle(575, y0, 252, 171, 'Gerätedaten', ['Angabe', 'Wert'], [0, 140], [
        ['Volumenstrom Stufe 2 (Auslegung)', '130 m³/h'], ['Stufe 1 / Stufe 3', '90 / 180 m³/h'], ['Wärmerückgewinnung', 'Gegenstrom, min. 80 %'],
        ['Filter Aussenluft', 'ISO ePM1 50 %'], ['Filter Abluft', 'ISO ePM10 50 %'], ['Frostschutz -E1', 'Vorheizregister 1 kW'], ['Sommer-Bypass -Y1', 'automatisch']],
        { bis: y0 + 24 + 7 * 7.6 });
      var yh = gd.y, hi = '';
      hi += T(578, yh + 8, 'Hinweise', 4.6, { b: 1, k: 0.9 }) + T(578, yh + 14.6, 'Lüftungskonzept nach SIA 382/1', 4.2, { k: 0.9 }) +
        T(578, yh + 20.6, 'Hygiene nach SWKI VA104-01, Filter nach SWKI VA101-01', 4.2, { k: 0.9 }) + T(578, yh + 26.6, 'Luftmengen einregulieren und protokollieren', 4.2, { k: 0.9 });
      hi += P('tab', 'M575 ' + R(yh + 31) + 'H827') + T(578, yh + 39, 'Freigabe', 4.6, { b: 1, k: 0.9 }) + T(578, yh + 46, 'Gebäudetechnikplaner Lüftung', 4.2, { k: 0.9 }) +
        T(578, yh + 52.6, 'Firma: Adera Partner GmbH', 4.2, { k: 0.9 }) + T(578, yh + 59.2, 'Ort / Datum:', 4.2, { k: 0.9 }) + T(578, yh + 65.8, 'Unterschrift:', 4.2, { k: 0.9 });
      s += G(0, P('rahmen', 'M13 ' + y0 + 'H827') + k.s + htLegende(13, y0 + k.h, 232, 581 - y0 - k.h) + lm.s + kl + gd.s + hi);
      return s;
    }

    /* ================= E-01: Kanalisationsplan wie die eigenen Entwässerungspläne =================
       Situation und Schnitt 1:100 (1 m = 10 mm). Ursprung Aussenkante Nordwest des Gebäudes, x nach Osten, y nach Süden.
       Gebäude, Räume im UG und die Fallleitungen FL 1 und FL 2 wie auf A-01. Koten in m ü. M., ±0.00 = 412.50.
       WAS-H unter der Bodenplatte mit 2 %, Anschlussleitung 160Ø mit 3 % und Sturz (30° Bogen) über Kämpfer in die Kanalisation. */
    var EX = 580, EY = 64, EZ = 380;
    function ep(x, y) { return [EX + x * 10, EY + y * 10]; }
    function eps(a) { return a.map(function (p) { return ep(p[0], p[1]); }); }
    /* Grundleitung: Rohrwände gestrichelt in der Farbe des Systems (h WAS-H, r WAR-R, v WAS-R, k Kanal), Mittellinie rot strichpunktiert,
       Fliesspfeile auf langen Strecken. Punkte in Fliessrichtung, b halber Abstand der Rohrwände. */
    function grundl(art, pts, o) {
      o = o || {};
      var b = o.b || 0.9, s = P('ge ge-' + art, pl(versatz(pts, b)) + pl(versatz(pts, -b))) + P('ge-m', pl(pts)), pf = '';
      for (var i = 0; i < pts.length - 1 && !o.ohne; i++) {
        var a = pts[i], c = pts[i + 1], dx = c[0] - a[0], dy = c[1] - a[1], l = Math.sqrt(dx * dx + dy * dy);
        if (l < 18) continue;
        var ux = dx / l, uy = dy / l, n = Math.max(1, Math.round(l / 40)), q = Math.min(0.62, b * 0.7);
        for (var k = 1; k <= n; k++) {
          var t = l * k / (n + 1), mx = a[0] + ux * t, my = a[1] + uy * t;
          pf += 'M' + R(mx + ux * 1.4) + ' ' + R(my + uy * 1.4) + 'L' + R(mx - ux * 1.1 - uy * q) + ' ' + R(my - uy * 1.1 + ux * q) +
            'L' + R(mx - ux * 1.1 + uy * q) + ' ' + R(my - uy * 1.1 - ux * q) + 'Z';
        }
      }
      return s + (pf ? P('gp-' + art, pf) : '');
    }
    /* Fallleitung im Grundriss: Ring mit Punkt in der Farbe des Systems; Ablauf (Kreis) und Bodenablauf (Quadrat mit Kreis) */
    function fallE(art, p) { return C('fall-' + art, p[0], p[1], 1.7) + C('gp-' + art, p[0], p[1], 0.55); }
    function ablaufE(p, ba) { return (ba ? P('ba', rp(p[0] - 1.3, p[1] - 1.3, 2.6, 2.6)) : '') + C('ab', p[0], p[1], ba ? 0.75 : 0.8); }
    /* Schacht im Grundriss: Schachtring mit Wand 12 cm, Konus mit Deckel 60 cm exzentrisch, Durchlaufrinne zu den Leitungen.
       o.r Innenradius (DN 1000: 5, DN 800: 4), o.rinne [[dx, dy, art], …], o.art 'o' für den Schacht der Gemeinde */
    function schachtE(p, o) {
      o = o || {};
      var r = o.r || 5, x = p[0], y = p[1], z = o.art ? ' es-' + o.art : '', s = C('es' + z, x, y, r + 0.6);
      (o.rinne || []).forEach(function (q) {
        var l = Math.sqrt(q[0] * q[0] + q[1] * q[1]);
        s += P('es-r ge-' + q[2], 'M' + R(x) + ' ' + R(y) + 'L' + R(x + q[0] / l * (r - 0.3)) + ' ' + R(y + q[1] / l * (r - 0.3)));
      });
      return s + C('es-k' + z, x + r * 0.24, y - r * 0.24, r * 0.6);
    }
    /* Angaben zum Schacht wie auf den Plänen: Kopf und Koten links, Angaben rechts. o.l Hinweislinie wie bei schild() */
    function schachtBox(x, y, kopf, li, re, o) {
      o = o || {};
      var g = o.g || 2.6, lh = g * 1.3, wl = o.wl || 15.5, wr = o.wr || 30, n = Math.max(li.length, re.length) + 1, h = R(n * lh + g * 0.5), w = wl + wr, s = '', l = '';
      if (o.re) x -= w;
      var d = rp(x, y, w, h) + 'M' + R(x + wl) + ' ' + R(y) + 'V' + R(y + h) + 'M' + R(x) + ' ' + R(y + lh + g * 0.25) + 'H' + R(x + w);
      s += T(x + g * 0.45, y + lh - g * 0.15, kopf, g, { k: 0.84, b: 1 }) + T(x + wl + g * 0.45, y + lh - g * 0.15, 'Angaben Schacht', g, { k: 0.84, b: 1 });
      li.forEach(function (t, i) { s += T(x + g * 0.45, y + (i + 2) * lh, t, g, { k: 0.84 }); });
      re.forEach(function (t, i) { s += T(x + wl + g * 0.45, y + (i + 2) * lh, t, g, { k: 0.84 }); });
      if (o.l) {
        var sd = o.l[0], ym = o.ly || y + h / 2, xm = o.lx || x + w / 2;
        l = pl([sd === 'l' ? [x, ym] : sd === 'r' ? [x + w, ym] : sd === 't' ? [xm, y] : [xm, y + h]].concat(o.l.slice(1)));
      }
      return P('sch', d) + (l ? P('leit', l) : '') + s;
    }
    /* Gefällspfeil wie auf den Plänen: rote Linie mit Spitze in Fliessrichtung (x0 nach x1), Text darüber */
    function gefaelle(x0, x1, y, txt, g) {
      var k = x1 < x0 ? -1 : 1;
      return P('rot-l', 'M' + R(x0) + ' ' + R(y) + 'H' + R(x1)) + P('f-rot', 'M' + R(x1) + ' ' + R(y) + 'l' + R(-k * 2.6) + ' -1.05v2.1z') +
        T((x0 + x1) / 2, y - 1.1, txt, g || 3.2, { a: 'm', c: 'tr' });
    }
    /* Schacht im Schnitt: Boden, Ringe, Konus exzentrisch (Steigseite links), Deckel. X(m) und Z(Kote) rechnen in Blatt-Koordinaten */
    function schachtS(xc, S, D, ri, X, Z) {
      var w = ri >= 0.5 ? 0.12 : 0.1, K = D - 0.1 - 0.6, xl = xc - ri - w, xr = xc + ri + w, dk = 0.3;
      var aussen = pl([[X(xl), Z(S - 0.15)], [X(xr), Z(S - 0.15)], [X(xr), Z(K)], [X(xl + 2 * dk + 2 * w), Z(D - 0.1)], [X(xl), Z(D - 0.1)]]) + 'Z';
      var innen = pl([[X(xc - ri), Z(S)], [X(xc + ri), Z(S)], [X(xc + ri), Z(K - 0.02)], [X(xc - ri + 2 * dk), Z(D - 0.1)], [X(xc - ri), Z(D - 0.1)]]) + 'Z';
      return P('es-f', aussen) + P('es-i', innen) + P('e-deckel', rp(X(xl + 0.02), Z(D), X(xl + 2 * dk + 2 * w - 0.02) - X(xl + 0.02), Z(D - 0.1) - Z(D)));
    }

    function kanalSituation() {
      var s = '', u = '', o = ep(-17, -4), H = 230;
      /* Umgebung: Strasse mit Randsteinen, Trottoir, Grundstück (Rasen), Belag Vorplatz und Zugang, Parkplätze */
      u += P('e-str', rp(o[0], o[1], 70, H)) + P('e-trott', rp(EX - 100, o[1], 20, H)) + P('e-gras', rp(EX - 80, o[1], 310, H));
      u += P('e-belag', pl(eps([[-8, -2.2], [11, -2.2], [11, -0.6], [9.8, -0.6], [9.8, 0], [8.2, 0], [8.2, -0.6], [-1, -0.6], [-1, 9.6], [-8, 9.6]])) + 'Z');
      u += P('e-rand', 'M' + R(EX - 170) + ' ' + R(o[1]) + 'V' + R(o[1] + H) + 'M' + R(EX - 100) + ' ' + R(o[1]) + 'V' + R(o[1] + H));
      var mk = '';
      [1.6, 4.1, 6.6, 9.1].forEach(function (y) { mk += 'M' + R(EX - 80) + ' ' + R(EY + y * 10) + 'h50'; });
      u += P('e-mark', mk) + T(EX - 38, EY + 30, 'PP 1', 2.8, { c: 'tz' }) + T(EX - 38, EY + 55, 'PP 2', 2.8, { c: 'tz' }) + T(EX - 38, EY + 80, 'PP 3', 2.8, { c: 'tz' });
      u += T(EX - 164, EY - 2, 'Gemeindestrasse', 4.4, { r: -90, a: 'm', c: 'tz' }) + T(EX - 89.6, EY + 40, 'Trottoir', 3, { r: -90, a: 'm', c: 'tz' });
      /* Rinne am Vorplatz mit Rost */
      var rr = '';
      for (var j = 0; j < 69; j++) rr += 'M' + R(EX - 74) + ' ' + R(EY + 17.2 + j * 1.2) + 'h2';
      u += P('e-rinne', rp(EX - 74, EY + 16, 2, 83)) + P('e-linie', rr);
      /* Retention unter den Parkplätzen: Rigole aus Füllkörpern, Geotextil */
      var rl = 'M' + R(EX - 60) + ' ' + R(EY + 20) + 'V' + R(EY + 68);
      for (j = 1; j < 6; j++) rl += 'M' + R(EX - 68) + ' ' + R(EY + 20 + j * 8) + 'h16';
      u += P('ret', rp(EX - 68, EY + 20, 16, 48)) + P('ret-l', rl) + P('geotex', rp(EX - 68.7, EY + 19.3, 17.4, 49.4));
      s += G(0, u);

      /* Gebäude: Fassade, Wände UG wie A-01 (grau), Treppe, Lift, Balkone (darüber, gestrichelt), Lichtschächte */
      var b = P('e-geb', rp(EX, EY, 200, 140)), wd = '', tr = '';
      UG_BET.concat(UG_MAU).forEach(function (r) { wd += rp(EX + r[0] / 10, EY + r[1] / 10, (r[2] - r[0]) / 10, (r[3] - r[1]) / 10); });
      for (var i = 0; i <= 11; i++) { var yt = R(EY + 59 - i * 2.4); tr += 'M' + (EX + 80) + ' ' + yt + 'h11M' + (EX + 92.5) + ' ' + yt + 'h10.5'; }
      tr += 'M' + (EX + 104.5) + ' ' + (EY + 3) + 'L' + (EX + 121.5) + ' ' + (EY + 23.5) + 'M' + (EX + 121.5) + ' ' + (EY + 3) + 'L' + (EX + 104.5) + ' ' + (EY + 23.5);
      b += P('e-wand', wd) + P('e-linie', tr);
      b += P('e-balk', rp(EX + 10, EY + 140, 50, 25) + rp(EX + 140, EY + 140, 50, 25)) + P('e-wand', rp(EX + 28, EY + 140, 18.5, 10.5) + rp(EX + 52, EY + 140, 18.5, 10.5));
      [['Keller 1', 2.05, 4.6], ['Keller 2', 5.0, 4.6], ['Keller 3', 14.2, 4.6], ['Keller 4', 17.9, 4.6], ['Lift', 11.3, 2.95], ['Korridor', 16.4, 7.3],
        ['Technik', 3.8, 9.6], ['Veloraum', 10.0, 9.6], ['Waschraum', 16.0, 9.6]].forEach(function (r) {
        b += T(EX + r[1] * 10, EY + r[2] * 10, r[0], 2.8, { a: 'm', c: 'tz' });
      });
      b += T(EX + 100, EY + 72, 'OK FB UG -2.80 = 409.70', 2.6, { a: 'm', c: 'tz' });
      b += T(EX + 35, EY + 158, 'Balkon', 2.6, { a: 'm', c: 'tz' }) + T(EX + 165, EY + 158, 'Balkon', 2.6, { a: 'm', c: 'tz' });
      b += P('pfeil-u', 'M' + (EX + 90) + ' ' + (EY - 1) + 'l-1.6 -3h3.2z') + T(EX + 90, EY - 5.2, 'Eingang', 2.6, { a: 'm' });
      s += G(0.05, b);

      /* Grenze Grundstück (strichpunktiert), Baulinie */
      var g0 = ep(-8, -4);
      s += G(0.1, P('e-grenze', rp(g0[0], g0[1], 310, H)) + P('e-bau', 'M' + R(EX - 10) + ' ' + R(g0[1]) + 'V' + R(g0[1] + H)) +
        T(EX - 81.2, EY + 150, 'Grenze Grundstück', 3.2, { r: -90, a: 'm', c: 'tg' }) + T(EX + 115, EY + 188.6, 'Grenze Grundstück', 3.2, { a: 'm', c: 'tg' }) +
        T(EX - 11.2, EY + 40, 'Baulinie', 3, { r: -90, a: 'm', c: 'tz' }));

      /* Öffentliche Kanalisation (Mischabwasser Ø 500, bestehend) mit Schacht der Gemeinde */
      s += G(0.25, grundl('k', eps([[-15.5, -4], [-15.5, 19]]), { b: 2.5 }) + schachtE(ep(-15.5, 2.0), { art: 'o', rinne: [[0, -1, 'k'], [0, 1, 'k']] }) +
        T(EX - 160, EY + 80, 'Öffentliche Kanalisation, Mischabwasser Ø 500 (bestehend)', 3, { r: -90, a: 'm' }) +
        T(EX - 145.6, EY + 24.4, 'Schacht Gemeinde (bestehend)', 2.6, { k: 0.9 }));

      /* WAS-R: Balkone (FL 3, FL 4) entlang der Südseite in ES 1; Vorplatz über Rinne und SS 2 in ES 1 */
      s += G(0.35, grundl('v', eps([[18.7, 16.2], [-1.8, 16.2], [-6, 12]])) + grundl('v', eps([[-7.3, 9.9], [-7.3, 10.7], [-6, 12]]), { ohne: 1 }) +
        fallE('v', ep(1.3, 16.2)) + fallE('v', ep(18.7, 16.2)));
      /* WAR-R: Flachdach (FL 1, FL 2) entlang der Nordseite über SS 1 in die Retention, gedrosselt über KS in ES 1 */
      s += G(0.45, grundl('r', eps([[18, -0.3], [18, -1], [-4.4, -1], [-6, 0.6]])) + grundl('r', eps([[2, -0.3], [2, -1]]), { ohne: 1 }) +
        grundl('r', eps([[-6, 0.6], [-6, 2]]), { ohne: 1 }) + grundl('r', eps([[-6, 6.8], [-6, 12]])) + fallE('r', ep(2, -0.3)) + fallE('r', ep(18, -0.3)));
      /* WAS-H unter der Bodenplatte: Waschraum, FL 2, FL 1, Technik; ES 2, ES 1, Anschlussleitung 160Ø in die Kanalisation */
      s += G(0.55, grundl('h', eps([[19, 8.45], [19, 11.4], [18.4, 12], [-6, 12]])) + grundl('h', eps([[7.1, 5.4], [7.1, 11.4], [6.5, 12]])) +
        grundl('h', eps([[12.9, 5.4], [12.9, 11.4], [12.3, 12]])) + grundl('h', eps([[16.4, 13.1], [15.3, 12]]), { ohne: 1 }) +
        grundl('h', eps([[7, 13.35], [5.65, 12]]), { ohne: 1 }) + grundl('h', eps([[-6, 12], [-15.25, 12]]), { b: 1.1 }) +
        fallE('h', ep(7.1, 5.4)) + fallE('h', ep(12.9, 5.4)) + ablaufE(ep(19, 8.45)) + ablaufE(ep(19, 9.65)) + ablaufE(ep(16.4, 13.1)) + ablaufE(ep(15, 12), 1) +
        ablaufE(ep(7, 13.35)) + ablaufE(ep(1.6, 11.8), 1));
      /* Schächte */
      s += G(0.7, schachtE(ep(-2, 12), { rinne: [[1, 0, 'h'], [-1, 0, 'h']] }) +
        schachtE(ep(-6, 12), { rinne: [[1, 0, 'h'], [-1, 0, 'h'], [0, -1, 'r'], [-1, -1, 'v'], [1, 1, 'v']] }) +
        schachtE(ep(-6, 0.6), { rinne: [[1, -1, 'r'], [0, 1, 'r']] }) + schachtE(ep(-7.3, 10.7), { rinne: [[0, -1, 'v'], [1, 1, 'v']] }) +
        schachtE(ep(-6, 7.7), { r: 4, rinne: [[0, -1, 'r'], [0, 1, 'r']] }) + P('drossel', rp(EX - 61.2, EY + 79.6, 2.4, 2.4)));

      /* Schnittlinie A-A (Blick nach Norden), Nordpfeil */
      var sa = function (x) {
        var p = ep(x, 12);
        return P('e-sl', 'M' + R(p[0] - 7) + ' ' + R(p[1]) + 'h14') + P('sy-f', 'M' + R(p[0]) + ' ' + R(p[1] - 7.5) + 'l-2.2 4.2h4.4z') + T(p[0], p[1] + 6.4, 'A', 4.6, { a: 'm', b: 1 });
      };
      var np = ep(21.4, -2.4);
      s += G(0.8, sa(-17.9) + sa(23.9) + C('sy', np[0], np[1], 3.4) + P('sy-f', 'M' + R(np[0]) + ' ' + R(np[1] - 3.4) + 'l-1.6 5.6l1.6 -1.2l1.6 1.2z') +
        T(np[0], np[1] - 4.6, 'N', 3.4, { a: 'm', b: 1 }));

      /* Beschriftung: Fallleitungen, Schächte, Koten, Durchflüsse, Gefälle */
      var t = '', g = 2.6;
      t += schild(586, 69.5, ['FL 1 WAS-H (Wohnungen 1, 3, 5)', 'Kote GLA: 408.98', 'Material: PE, 110Ø auf 125Ø', 'Anschluss: GLA Doppelbogen 45° nach oben', '(Berechnung siehe Tabelle)'],
        { g: g, kopf: 1, l: ['b', [651, 116.3]], lx: 626 });
      t += schild(716, 69.5, ['FL 2 WAS-H (Wohnungen 2, 4, 6)', 'Kote GLA: 409.09', 'Material: PE, 110Ø auf 125Ø', 'Anschluss: GLA Doppelbogen 45° nach oben', '(Berechnung siehe Tabelle)'],
        { g: g, kopf: 1, l: ['b', [709, 116.3]], lx: 722 });
      t += schild(598, 25.5, ['FL 1 WAR-R (Flachdach West)', 'Kote GLA: 410.85', 'Material: PE, 110Ø auf 125Ø', 'Anschluss: GLA Doppelbogen 45°'],
        { g: g, kopf: 1, l: ['b', [600, 59.3]], lx: 600 });
      t += schild(762, 25.5, ['FL 2 WAR-R (Flachdach Ost)', 'Kote GLA: 411.17', 'Material: PE, 110Ø auf 125Ø', 'Anschluss: GLA Doppelbogen 45°'],
        { g: g, kopf: 1, re: 1, l: ['b', [760, 59.3]], lx: 760 });
      t += schild(598, 234.4, ['FL 3 WAS-R (Balkone West)', 'Kote GLA: 410.80', 'Material: PE, 90Ø auf 125Ø', 'Anschluss: GLA Doppelbogen 45°'],
        { g: g, kopf: 1, l: ['t', [593, 227.7]], lx: 600 });
      t += schild(764, 234.4, ['FL 4 WAS-R (Balkone Ost)', 'Kote GLA: 411.15', 'Material: PE, 90Ø auf 125Ø', 'Anschluss: GLA Doppelbogen 45°'],
        { g: g, kopf: 1, re: 1, l: ['t', [767, 227.7]], lx: 762 });
      t += schild(655, 236, ['Alle Grundleitungen 125Ø,', 'wo nicht anders angegeben'], { g: 3, c: 'r' });
      /* Schächte (Angaben wie auf den Plänen) */
      t += schachtBox(430, 26, 'SS Nr. 1', ['D: 412.10', 'E: 410.66', 'A: 410.63', 'S: 409.63'], ['DN: 100 cm', 'H: 247 cm (Nutztiefe 1 m)', 'Deckel: 60 cm', 'Tauchbogen am Auslauf'],
        { l: ['r', [513.8, 70]], ly: 41 });
      t += schild(430, 50, ['Retention unter den Parkplätzen', 'Rigole L 4.80 × B 1.60 × H 0.66 m', 'Drossel im KS: 1.50 l/s'], { g: 2.6, c: 'b', kopf: 1, l: ['r', [511.3, 92]] });
      t += schachtBox(430, 95, 'KS Nr. 1', ['D: 412.05', 'E: 410.08', 'A: 410.08', 'S: 409.88'], ['DN: 80 cm', 'H: 217 cm', 'Drossel: 1.50 l/s', 'Notüberlauf: 410.60'],
        { l: ['r', [515.4, 141]], ly: 110 });
      t += schachtBox(430, 121, 'SS Nr. 2', ['D: 412.00', 'E: 411.45', 'A: 411.40', 'S: 410.40'], ['DN: 100 cm', 'H: 160 cm (Nutztiefe 1 m)', 'Deckel: 60 cm', 'Tauchbogen am Auslauf'],
        { l: ['r', [500.8, 171]], ly: 136 });
      t += schachtBox(430, 197, 'ES Nr. 1', ['D: 412.05', 'E1: 408.56', 'E2: 411.36', 'E3: 410.62', 'E4: 410.01', 'A: 408.52', 'S: 408.40'],
        ['DN: 100 cm', 'H: 365 cm', 'Deckel: 60 cm', 'W: 12 cm', 'Schachtring mit Konus', 'E2 bis E4 mit Absturz', 'Montage durch Baumeister'], { l: ['r', [515.6, 188.4]], ly: 200 });
      t += schachtBox(526, 157, 'ES Nr. 2', ['D: 412.15', 'E1: 408.67', 'A: 408.64', 'S: 408.52'], ['DN: 100 cm', 'H: 363 cm', 'Deckel: 60 cm', 'W: 12 cm'],
        { wl: 14.5, wr: 22, l: ['b', [557.6, 178.6]], lx: 556 });
      /* Koten, Dimensionen, Durchflüsse */
      t += schild(781.5, 141, ['409.15'], { g: 3, l: ['l', [770.8, 148.5]] });
      t += schild(583.5, 170.6, ['408.71'], { g: 3, l: ['b', [586, 183]], lx: 586 });
      t += schild(596, 187.4, ['125Ø'], { g: 3 }) + schild(608.6, 187.4, ['3.41 l/s'], { g: 3, c: 'r' });
      t += schild(491.2, 186.6, ['160Ø'], { g: 3 }) + schild(458, 172.6, ['Total 7.63 l/s'], { g: 3, c: 'r', l: ['r', [480.4, 182.2]], ly: 175.6 });
      t += schild(534, 64, ['2.40 l/s'], { g: 3, c: 'r' }) + schild(645, 56.2, ['125Ø'], { g: 3 });
      t += schild(521.6, 148, ['1.50 l/s'], { g: 3, c: 'r' });
      t += schild(482.4, 176.2, ['1.92 l/s'], { g: 3, c: 'r', l: ['r', [513.2, 178.0]], ly: 178.65 });
      t += schild(564, 230.4, ['0.80 l/s'], { g: 3, c: 'r' }) + schild(664, 228.6, ['125Ø'], { g: 3 });
      /* Gefälle */
      t += gefaelle(696, 664, 196, '2% Gefälle') + gefaelle(686, 652, 47.4, '2% Gefälle') + gefaelle(700, 666, 218.6, '2% Gefälle') + gefaelle(472, 436, 190.4, '3% Gefälle');
      /* Hinweis zur Anschlussleitung */
      t += schild(430, 236.4, ['Anschlussleitung in Kanalisation', 'vom ES 1 gerade bis in die', 'öffentliche Kanalisation führen.', 'Sturz mit 30° Bogen, über Kämpfer'], { g: 2.6, kopf: 1 });
      s += G(1.0, t);
      return T(398, 17.4, 'Situation 1:100', 6.4, { b: 1, k: 0.88 }) + s;
    }

    function kanalSchnitt() {
      var s = '', X = function (x) { return EX + x * 10; }, Z = function (k) { return EZ - (k - 412.5) * 10; }, h = function (r) { return 412.5 + r; };
      /* Erdreich (ohne Untergeschoss), Terrain mit Strasse, Trottoir und Vorplatz */
      var erd = pl([[X(-17), Z(h(-0.6))], [X(-10), Z(h(-0.6))], [X(-10), Z(h(-0.48))], [X(-8), Z(h(-0.48))], [X(0), Z(h(-0.3))], [X(0), Z(h(-3.15))],
        [X(20), Z(h(-3.15))], [X(20), Z(h(-0.3))], [X(24.6), Z(h(-0.3))], [X(24.6), Z(h(-5.6))], [X(-17), Z(h(-5.6))]]) + 'Z';
      var terr = pl([[X(-17), Z(h(-0.6))], [X(-10), Z(h(-0.6))], [X(-10), Z(h(-0.48))], [X(-8), Z(h(-0.48))], [X(0), Z(h(-0.3))]]) + pl([[X(20), Z(h(-0.3))], [X(24.6), Z(h(-0.3))]]);
      s += G(0, P('e-erd', erd) + P('e-terr', terr));
      /* Fallleitungen hinter der Schnittebene mit Hauptlüftung über Dach (unter den geschnittenen Bauteilen), Anschluss an die Grundleitung */
      var fl = function (x, xj, kGla, kJ) {
        return grundl('h', [[X(x), Z(h(9.8))], [X(x), Z(kGla + 0.06)], [X(xj), Z(kJ + 0.06)]], { b: 0.55, ohne: 1 }) +
          P('sy-l', 'M' + R(X(x) - 1.6) + ' ' + R(Z(h(9.8))) + 'h3.2M' + R(X(x) - 1.1) + ' ' + R(Z(h(9.8)) - 1) + 'h2.2');
      };
      s += G(0.4, fl(7.1, 6.5, 408.98, 408.84) + fl(12.9, 12.3, 409.09, 408.95) +
        T(X(7.1) - 2, Z(h(9.95)) - 1, 'FL 1 WAS-H 110Ø', 2.8, { a: 'e' }) + T(X(12.9) + 2, Z(h(9.95)) - 1, 'FL 2 WAS-H 110Ø', 2.8) +
        T(X(10), Z(h(10.25)) - 4.2, 'Hauptlüftung über Dach (FL hinter der Schnittebene)', 2.6, { a: 'm', c: 'tz' }));
      /* Gebäude im Schnitt: Bodenplatte, Wände UG, Decken, Fassaden mit Fenstern, Attika, Dach begrünt, Wohnungstrennwand */
      var cut = '', gl = '', dach = '';
      var re = function (x0, x1, r0, r1) { cut += rp(X(x0), Z(h(r1)), (x1 - x0) * 10, (r1 - r0) * 10); };
      re(0, 20, -3.15, -2.8); re(0, 0.3, -2.8, -0.3); re(19.7, 20, -2.8, -0.3); re(7.6, 7.85, -2.8, -0.3); re(12.15, 12.4, -2.8, -0.3);
      [0, 2.9, 5.8].forEach(function (f) {
        re(0, 20, f - 0.3, f); re(0, 0.3, f, f + 0.9); re(19.7, 20, f, f + 0.9); re(0, 0.3, f + 2.3, f + 2.6); re(19.7, 20, f + 2.3, f + 2.6); re(9.875, 10.125, f, f + 2.6);
        gl += 'M' + R(X(0.15)) + ' ' + R(Z(h(f + 0.9))) + 'V' + R(Z(h(f + 2.3))) + 'M' + R(X(19.85)) + ' ' + R(Z(h(f + 0.9))) + 'V' + R(Z(h(f + 2.3)));
      });
      re(0, 20, 8.4, 8.7); re(0, 0.3, 8.7, 9.3); re(19.7, 20, 8.7, 9.3);
      dach += rp(X(0.3), Z(h(9.1)), 194, 4);
      var lab = '';
      [['Technik', 3.8, -1.7], ['Veloraum', 10, -1.7], ['Waschraum', 16, -1.7], ['Wohnung 1', 5, 1.2], ['Wohnung 2', 15, 1.2], ['Wohnung 3', 5, 4.1], ['Wohnung 4', 15, 4.1],
        ['Wohnung 5', 5, 7.0], ['Wohnung 6', 15, 7.0]].forEach(function (r) { lab += T(X(r[1]), Z(h(r[2])), r[0], 3, { a: 'm', c: 'tz' }); });
      lab += T(X(10), Z(h(9.42)), 'Flachdach begrünt', 2.6, { a: 'm', c: 'tz' });
      s += G(0.05, P('e-dach', dach) + P('e-cut', cut) + P('e-glas', gl) + lab);
      /* Höhen rechts: Attika, Geschosse, Untergeschoss, Unterkant Bodenplatte (Text unter der Linie), Terrain */
      var hk = '';
      [['OK Attika +9.30', 9.3], ['2.OG +5.80', 5.8], ['1.OG +2.90', 2.9], ['EG ±0.00 = 412.50', 0], ['UG -2.80 = 409.70', -2.8], ['UK Bodenplatte 409.35', -3.15, 1]].forEach(function (r) {
        var y = Z(h(r[1]));
        hk += P('sy', 'M' + R(X(20.8)) + ' ' + R(y) + 'l-1.2 -2.1h2.4z') + P('e-linie', 'M' + R(X(20.2)) + ' ' + R(y) + 'H' + R(X(21.6))) + T(X(21.3), r[2] ? y + 3.4 : y - 1.2, r[0], 2.8);
      });
      hk += T(X(21.3), Z(412.2) + 3.6, 'Terrain 412.20', 2.8);
      s += G(0.1, hk);
      /* Rückstauebene = OK Strasse */
      s += G(0.15, P('e-rs', 'M' + R(X(-17)) + ' ' + R(Z(411.9)) + 'H' + R(X(20))) + T(X(-16.6), Z(411.9) - 1.3, 'Rückstauebene 411.90 (OK Strasse)', 2.8, { c: 'tb' }));
      /* Grundleitung WAS-H mit 2 %, ES 2, ES 1, Anschlussleitung mit 3 % und Sturz in die Kanalisation */
      var gh = function (x, k) { return [X(x), Z(k + 0.0625)]; };
      s += G(0.55, grundl('h', [gh(19, 409.09), gh(18.4, 409.074), gh(0, 408.706), gh(-2, 408.666)], { b: 0.625 }) +
        grundl('h', [gh(-2, 408.64), gh(-6, 408.56)], { b: 0.625, ohne: 1 }) +
        grundl('h', [[X(-6), Z(408.6)], [X(-14.56), Z(408.343)], [X(-15.25), Z(407.94)]], { b: 0.8 }));
      s += G(0.65, schachtS(-2, 408.52, 412.15, 0.5, X, Z) + schachtS(-6, 408.4, 412.05, 0.5, X, Z) +
        P('es-r ge-h', 'M' + R(X(-2.5)) + ' ' + R(Z(408.66)) + 'L' + R(X(-1.5)) + ' ' + R(Z(408.67)) + 'M' + R(X(-6.5)) + ' ' + R(Z(408.53)) + 'L' + R(X(-5.5)) + ' ' + R(Z(408.56))) +
        C('fall-v', X(-6.25), Z(411.43), 0.8) + C('fall-v', X(-5.75), Z(410.69), 0.8) + C('fall-r', X(-6.0), Z(410.07), 0.8) +
        C('e-kanal', X(-15.5), Z(407.7), 2.8) + C('ge-mk', X(-15.5), Z(407.7), 0.4));
      /* Beschriftung im Schnitt */
      var t = '';
      t += gefaelle(X(11.6), X(7.6), Z(408.95) + 4.6, '2% Gefälle') + gefaelle(X(-7.4), X(-11), Z(408.4) + 4.4, '3% Gefälle');
      t += schild(X(17.4), Z(409.09) + 2.6, ['409.09'], { g: 3, l: ['t', [X(19), Z(409.15)]], lx: X(18.6) });
      t += schild(X(0.6), Z(408.71) + 2.8, ['408.71'], { g: 3, l: ['l', [X(0.1), Z(408.77)]] });
      t += schild(535, 362, ['ES 2', 'D: 412.15', 'E1: 408.67 / A: 408.64'], { g: 2.6, kopf: 1, l: ['b', [557, 382.8]], lx: 555 });
      t += schild(489, 362, ['ES 1', 'D: 412.05', 'E1: 408.56 / A: 408.52'], { g: 2.6, kopf: 1, l: ['b', [517, 383.8]], lx: 510 });
      t += schild(X(-11.2), Z(407.7) + 1.6, ['Sturz 40 cm mit 30° Bogen', 'über Kämpfer in die Kanalisation'], { g: 2.6, l: ['l', [X(-14.9), Z(408.1)]], ly: Z(407.7) + 3.2 });
      t += schild(X(-17), Z(406.9) + 0.6, ['Mischabwasser Ø 500, Sohle 407.45 (Annahme)'], { g: 2.6 });
      s += G(1.0, t);
      return T(398, 274, 'Schnitt A-A 1:100', 6.4, { b: 1, k: 0.88 }) + s;
    }

    /* Detail Retention 1:50 (1 m = 20 mm): Schlammsammler, Rigole, Kontrollschacht mit Drossel und Notüberlauf; Angaben rechts */
    function kanalRetention(x0, y0, w, hh) {
      var s = '', X = function (u) { return 444 + u * 20; }, Z = function (k) { return y0 + 26 + (412.1 - k) * 20; };
      s += P('det', rp(x0, y0, w, hh)) + T(x0 + 5, y0 + 9.4, 'Detail Retention 1:50', 6, { b: 1, k: 0.88, c: 'tr' });
      s += P('e-erd', rp(X(-1.3), Z(412.05), 204, (412.05 - 409.45) * 20)) + P('e-asph', rp(X(-1.3), Z(412.05), 204, 1.6)) +
        P('e-terr', 'M' + R(X(-1.3)) + ' ' + R(Z(412.05)) + 'H' + R(X(8.9)));
      /* Rigole mit Füllkörpern (6 Module à 0.80 m), Geotextil, Wasserstand beim Stauziel */
      var mod = '', kr = '', ok = 410.76, uk = 410.1, sz = 410.6;
      for (var i = 1; i < 6; i++) mod += 'M' + R(X(1.4 + i * 0.8)) + ' ' + R(Z(ok)) + 'V' + R(Z(uk));
      for (i = 0; i < 6; i++) kr += C('ret-l', X(1.8 + i * 0.8), Z((ok + uk) / 2), 3.6);
      s += P('ret', rp(X(1.4), Z(ok), 96, R((ok - uk) * 20))) + P('ret-l', mod) + kr + P('geotex', rp(X(1.4) - 1.2, Z(ok) - 1.2, 98.4, R((ok - uk) * 20 + 2.4))) +
        P('e-wasser', 'M' + R(X(1.4)) + ' ' + R(Z(sz)) + 'H' + R(X(6.2)));
      /* Schlammsammler SS 1 mit Tauchbogen, Kontrollschacht KS mit Drossel und Notüberlauf */
      s += schachtS(0, 409.63, 412.1, 0.5, X, Z) + schachtS(7.1, 409.88, 412.05, 0.4, X, Z);
      s += grundl('r', [[X(-1.3), Z(410.72)], [X(-0.5), Z(410.72)]], { b: 1.25, ohne: 1 }) + grundl('r', [[X(0.5), Z(410.69)], [X(1.4), Z(410.67)]], { b: 1.25, ohne: 1 });
      s += P('es-r ge-r', 'M' + R(X(0.5)) + ' ' + R(Z(410.69)) + 'H' + R(X(0.3)) + 'V' + R(Z(410.38)));
      s += grundl('r', [[X(6.2), Z(410.16)], [X(6.7), Z(410.15)]], { b: 1.25, ohne: 1 }) + grundl('r', [[X(7.5), Z(410.14)], [X(8.9), Z(410.11)]], { b: 1.25 });
      s += P('drossel', rp(X(6.9), Z(410.14) - 1.6, 3.2, 3.2)) + P('es-r ge-r', 'M' + R(X(7.32)) + ' ' + R(Z(410.14)) + 'V' + R(Z(sz)) + 'm-1.2 0h2.4');
      /* Masse, Koten und Bezeichnungen */
      var t = masskette([X(1.4), X(6.2)], R(Z(uk) + 6.5), ['4.80'], 'tb', 3);
      t += T(X(0), Z(412.1) - 1.6, 'SS 1', 3, { a: 'm', b: 1 }) + T(X(7.1), Z(412.05) - 1.6, 'KS mit Drossel', 3, { a: 'm', b: 1 });
      t += T(X(-1.25), Z(410.72) - 5.6, 'WAR-R', 2.6, { c: 'tb' }) + T(X(-1.25), Z(410.72) - 2.2, '2.40 l/s', 2.6, { c: 'tb' });
      t += T(X(3.8), Z(ok) - 2.4, 'OK Rigole 410.76', 2.6, { a: 'm' }) + T(X(3.8), Z(uk) + 11.8, 'UK Rigole 410.10', 2.6, { a: 'm' });
      t += T(X(6.2), Z(ok) - 2.4, 'Stauziel 410.60', 2.4, { a: 'e', c: 'tb' }) + P('leit', 'M' + R(X(6.05)) + ' ' + R(Z(ok) - 1.9) + 'L' + R(X(5.9)) + ' ' + R(Z(sz)));
      t += T(X(6.75), Z(sz) - 1, 'Notüberlauf', 2.4) + T(X(7.7), Z(410.14) - 3.2, 'Drossel 1.50 l/s', 2.4) + T(X(7.7), Z(410.14) + 5, 'zu ES 1, E4: 410.01', 2.4, { c: 'tb' });
      t += T(X(-1.3), Z(412.1) - 1.6, 'Schnitt', 3.4, { b: 1 });
      s += t;
      /* Grundriss auf der gleichen Achse: SS 1, Rigole mit 6 × 2 Modulen, KS mit Drossel und Notüberlauf, Leitungen */
      var yg = 553, gr = '', ml = 'M' + R(X(1.4)) + ' ' + yg + 'H' + R(X(6.2));
      for (i = 1; i < 6; i++) ml += 'M' + R(X(1.4 + i * 0.8)) + ' ' + (yg - 16) + 'V' + (yg + 16);
      gr += P('ret', rp(X(1.4), yg - 16, 96, 32)) + P('ret-l', ml) + P('geotex', rp(X(1.4) - 1.2, yg - 17.2, 98.4, 34.4));
      gr += grundl('r', [[X(-1.3), yg], [X(-0.62), yg]], { b: 1.25, ohne: 1 }) + grundl('r', [[X(0.62), yg], [X(1.4), yg]], { b: 1.25, ohne: 1 }) +
        grundl('r', [[X(6.2), yg], [X(6.6), yg]], { b: 1.25, ohne: 1 }) + grundl('r', [[X(7.6), yg], [X(8.9), yg]], { b: 1.25 });
      gr += C('es es-g', X(0), yg, 11.2) + C('es-k', X(-0.2), yg, 6) + C('es es-g', X(7.1), yg, 9.1) + C('es-k', X(7.0), yg, 6) +
        P('drossel', rp(X(6.9), yg - 1.6, 3.2, 3.2)) + C('fall-r', X(7.32), yg + 4, 1.1);
      gr += T(X(-1.3), yg - 19.6, 'Grundriss', 3.4, { b: 1 }) + T(X(3.8), yg + 22.4, 'Füllkörper 6 × 2 Module à 0.80 × 0.80 m', 2.6, { a: 'm' });
      s += gr;
      /* Angaben wie auf den Plänen */
      var A = [['Retentionsanlage:', 'Rigole aus Füllkörpern'], ['Abmessung:', 'L 4.80 m × B 1.60 m × H 0.66 m'], ['Volumen Rigole:', '5.07 m³ brutto / 4.82 m³ netto'],
        ['Volumen wirksam:', '3.65 m³ bei Stauhöhe 0.50 m'], ['Überdeckung:', '1.34 m, befahrbar mit PW'],
        ['Deckelkote KS:', '412.05'], ['Drosselung:', '1.50 l/s'], ['Entlüftung:', 'über Schlammsammler SS 1'],
        ['Notüberlauf:', 'im KS auf 410.60, in ES 1'], ['Umhüllung:', 'Geotextil und Folie, dicht']];
      /* zwei Spalten mit je 5 Zeilen, damit der Kasten die Breite füllt */
      var xa = 634, ya = y0 + 14.6, zh = 7, hk = 5 * zh + 2.6;
      s += P('sch sch-r', rp(xa - 3, ya - 6, 192, hk)) + P('rot-l', 'M' + (xa + 93) + ' ' + R(ya - 6) + 'V' + R(ya - 6 + hk));
      A.forEach(function (a, i) {
        var x = i < 5 ? xa : xa + 98, y = ya + (i % 5) * zh, v = i < 5 ? 33 : 28;
        s += T(x, y, a[0], 3.6, { k: 0.86, c: 'tr' }) + T(x + v, y, a[1], 3.6, { k: 0.86, c: 'tr' });
      });
      var yb = ya - 6 + hk + 11;
      s += T(xa, yb, 'WAR-R 2.40 l/s = Total in Retention 2.40 l/s', 4.4, { k: 0.9 }) + T(xa, yb + 7.4, 'Auslauf nach Drosselung: 1.50 l/s (Einstellung Drossel)', 4.4, { k: 0.9 });
      /* Unterhalt auf der Höhe des Grundrisses */
      s += T(xa, yg - 19.6, 'Unterhalt', 4.4, { b: 1, k: 0.9 });
      ['Kontrolle und Spülung der Rigole über SS 1 und KS', 'Drossel und Notüberlauf jährlich kontrollieren', 'Schlammsammler bei Bedarf entleeren',
        'Schachtdeckel frei zugänglich halten'].forEach(function (z, i) { s += T(xa, yg - 12.6 + i * 6.4, '- ' + z, 3.8, { k: 0.9 }); });
      return G(0, s);
    }

    /* Legende wie auf den Entwässerungsplänen: Abkürzungen, Apparate mit Anschlusswert (DU), Rohre, Werkstoffe, Beschriftungen */
    function kanalLegende(x, y, w) {
      var g = 4, zh = 7.8, s = '', d = '', yy = y, c2 = x + 31, c3 = x + w - 24, bl = zh / 2 + 1.45;
      s += T(x + 2.4, yy + 8, 'Legende', 7, { b: 1, k: 0.86 });
      yy += 10.4; d += 'M' + x + ' ' + R(yy) + 'H' + R(x + w);
      s += T(x + 2.4, yy + bl, 'Abkürzungen', 4.3, { b: 1, k: 0.86 }) + T(c2 + 2.4, yy + bl, 'Bezeichnung und Definition', 4.3, { b: 1, k: 0.86 });
      var yv = yy; yy += zh; d += 'M' + x + ' ' + R(yy) + 'H' + R(x + w);
      var Z = [['Entwässerung'], ['WAR-B', 'Brunnenwasser'], ['WAR-G', 'Grund- und Quellwasser'], ['WAR-K', 'Kühlwasser aus Durchlaufsystemen'],
        ['WAR-R', 'Nicht verschmutztes Regenwasser'], ['WAR-S', 'Sickerwasser'], ['WAS-H', 'Häusliches Abwasser'], ['WAS-I', 'Industrielles Abwasser'],
        ['WAS-K', 'Kühlwasser aus Kreislaufsystemen'], ['WAS-R', 'Verschmutztes Regenwasser'],
        ['Apparate'], ['WC', 'Klosett, Spülkasten 6 l', '2.0 DU'], ['BA', 'Bodenablauf', '2.0 DU'], ['BW', 'Badewanne', '0.8 DU'], ['DU', 'Dusche', '0.8 DU'], ['WT', 'Waschtisch', '0.5 DU'],
        ['SP', 'Spülbecken', '0.8 DU'], ['GWA', 'Geschirrwaschmaschine', '0.8 DU'], ['AG', 'Ausguss, Waschtrog', '0.8 DU'], ['WM', 'Waschmaschine', '0.8 DU'],
        ['TW', 'Tropfwasser, Kondensat', '0.1 DU'],
        ['Rohre'], ['WAS-H', '#h'], ['WAS-R', '#v'], ['WAR-R', '#r'], ['WAR-S', '#s'],
        ['Werkstoffe'], ['PE', 'Polyethylen'], ['PE-S', 'Polyethylen, schallgedämmt'], ['PE-HD', 'Polyethylen hoher Dichte'], ['PP', 'Polypropylen'],
        ['SBR', 'Schleuderbetonrohre'], ['STZ', 'Steinzeugrohre'],
        ['Beschriftungen'], ['GLA', 'Grundleitungsanschluss'], ['ES', 'Einstiegsschacht'], ['SS', 'Schlammsammler'], ['KS', 'Kontrollschacht mit Drossel'],
        ['D / E / A / S', 'Deckel / Einlauf / Auslauf / Sohle']];
      var v3 = '';
      Z.forEach(function (z) {
        var yb = yy + bl;
        if (z.length === 1) s += T(x + 2.4, yb, z[0], 4.3, { b: 1, k: 0.86 });
        else {
          s += T(x + 2.4, yb, z[0], g, { k: 0.9 });
          if (z[1].charAt(0) === '#') {
            var a = z[1].charAt(1), ym = yy + zh / 2, l0 = c2 + 3, l1 = c2 + 62;
            s += P('ge ge-' + a, 'M' + l0 + ' ' + R(ym - 0.9) + 'H' + l1 + 'M' + l0 + ' ' + R(ym + 0.9) + 'H' + l1) + P('ge-m', 'M' + l0 + ' ' + R(ym) + 'H' + l1);
          } else s += T(c2 + 2.4, yb, z[1], g, { k: 0.9 });
          if (z[2]) { s += T(c3 + 2.4, yb, z[2], g, { k: 0.9 }); v3 += 'M' + R(c3) + ' ' + R(yy) + 'V' + R(yy + zh); }
        }
        yy += zh; d += 'M' + x + ' ' + R(yy) + 'H' + R(x + w);
      });
      d += 'M' + R(c2) + ' ' + R(yv) + 'V' + R(yy) + v3;
      return { s: P('tab', d) + s, y: yy };
    }

    /* Berechnungen wie auf den Plänen: Anschlusswerte je Fallleitung, Regenwasser QRW = A x r x C, Gesamtdurchfluss */
    function kanalBerechnung(x, y, w) {
      var g = 4, zh = 7.2, s = '', d = '', yy = y, cB = x + 42, cC = x + 68, bl = zh / 2 + 1.45;
      var li = function () { d += 'M' + x + ' ' + R(yy) + 'H' + R(x + w); };
      s += T(x + 2.4, yy + 7.6, 'Berechnungen Fallleitungen und Anschlüsse', 5.4, { b: 1, k: 0.86 }) + T(x + 2.4, yy + 13.4, 'Schmutzwasser und Regenwasser', 4.2, { k: 0.9 });
      yy += 16; li();
      var kopf = function (a, b2) {
        var wa = br(a, 4.1, 1) * 0.86;
        s += T(x + 2.4, yy + bl, a, 4.1, { b: 1, k: 0.86 }) + T(x + 4.2 + wa, yy + bl, '(' + b2 + ')', g, { k: 0.9 });
        yy += zh; li();
      };
      var zeile = function (a, b2, c, fett) {
        s += T(x + 2.4, yy + bl, a, g, { k: 0.9, b: fett }) + (b2 ? T(cB, yy + bl, b2, g, { k: 0.9 }) : '') + T(cC, yy + bl, c, g, { k: 0.9, b: fett });
        yy += zh; li();
      };
      var text = function (t) { s += T(x + 2.4, yy + bl, t, g, { k: 0.9 }); yy += zh; li(); };
      var f1 = function (v) { return (Math.round(v * 10) / 10).toFixed(1); };
      [['FL 1 WAS-H', 'Wohnungen 1, 3, 5', [[4, 'WC', 2.0], [4, 'WT', 0.5], [1, 'BW', 0.8], [3, 'DU', 0.8], [3, 'SP', 0.8], [3, 'GWA', 0.8], [3, 'TW', 0.1]], 'Fallleitung 110Ø, Grundleitung 125Ø'],
        ['FL 2 WAS-H', 'Wohnungen 2, 4, 6', [[5, 'WC', 2.0], [5, 'WT', 0.5], [2, 'BW', 0.8], [3, 'DU', 0.8], [3, 'SP', 0.8], [3, 'GWA', 0.8], [3, 'TW', 0.1]], 'Fallleitung 110Ø, Grundleitung 125Ø'],
        ['UG WAS-H', 'Waschraum, Technik', [[2, 'WM', 0.8], [1, 'AG', 0.8], [2, 'BA', 2.0], [1, 'TW', 0.1]], 'Unter der Rückstauebene: Rückstauverschluss']].forEach(function (b) {
        var sum = 0;
        kopf(b[0], b[1]);
        var ya = yy;
        b[2].forEach(function (a) { sum += a[0] * a[2]; zeile(a[0] + 'x ' + a[1], f1(a[2]) + ' DU', '= ' + f1(a[0] * a[2]) + ' DU'); });
        zeile('Total DU', '', '= ' + f1(sum) + ' DU', 1);
        d += 'M' + R(cB - 2.4) + ' ' + R(ya) + 'V' + R(yy) + 'M' + R(cC - 2.4) + ' ' + R(ya) + 'V' + R(yy);
        text(b[3]);
      });
      [['FL 1 WAR-R', 'Flachdach West', ['Flachdach begrünt, Aufbau 15–25 cm', 'Fläche: 125 m² / C = 0.3', 'Fläche nicht begehbar', 'QRW = A x r x C', '125 m² x 0.032 l/s·m² x 0.3 = 1.20 l/s', 'Einleitung in die Retention']],
        ['FL 2 WAR-R', 'Flachdach Ost', ['Flachdach begrünt, Aufbau 15–25 cm', 'Fläche: 125 m² / C = 0.3', 'Fläche nicht begehbar', 'QRW = A x r x C', '125 m² x 0.032 l/s·m² x 0.3 = 1.20 l/s', 'Einleitung in die Retention']],
        ['FL 3 WAS-R', 'Balkone West', ['Balkone mit Plattenbelag', 'Fläche: 12.5 m² / C = 1.0', 'Fläche begehbar', 'QRW = A x r x C', '12.5 m² x 0.032 l/s·m² x 1.0 = 0.40 l/s', 'Einleitung in die Kanalisation']],
        ['FL 4 WAS-R', 'Balkone Ost', ['Balkone mit Plattenbelag', 'Fläche: 12.5 m² / C = 1.0', 'Fläche begehbar', 'QRW = A x r x C', '12.5 m² x 0.032 l/s·m² x 1.0 = 0.40 l/s', 'Einleitung in die Kanalisation']],
        ['Rinne 1 WAS-R', 'Vorplatz, Parkplätze', ['Asphalt, befahrbar', 'Fläche: 60 m² / C = 1.0', 'QRW = A x r x C', '60 m² x 0.032 l/s·m² x 1.0 = 1.92 l/s', 'Über Schlammsammler SS 2 in die Kanalisation']]].forEach(function (b) {
        kopf(b[0], b[1]);
        b[2].forEach(function (t) { text(t); });
      });
      /* Gesamtdurchfluss */
      yy += 4;
      var gz = 5.6;
      var titel = function (t, c) { s += T(x + 2.4, yy + 6, t, 5, { b: 1, k: 0.86, c: c }); yy += 8; };
      var z2 = function (t, fett) { s += T(x + 2.4, yy + 4.2, t, g, { k: 0.9, b: fett }); yy += gz; };
      titel('Gesamtdurchfluss WAS-H', 'tr');
      z2('FL 1 (18.3 DU) + FL 2 (21.6 DU) + UG (6.5 DU) = 46.4 DU'); z2('Qww = K x √ΣDU = 0.5 x √46.4 = 3.41 l/s'); z2('Total Durchfluss WAS-H = 3.41 l/s', 1);
      yy += 2; titel('Gesamtdurchfluss WAR-R', 'tb');
      z2('FL 1 (1.20 l/s) + FL 2 (1.20 l/s) = 2.40 l/s'); z2('Total in Retention = 2.40 l/s'); z2('Auslauf nach Drosselung = 1.50 l/s', 1);
      yy += 2; titel('Gesamtdurchfluss WAS-R', 'tv');
      z2('FL 3 (0.40 l/s) + FL 4 (0.40 l/s) + Rinne 1 (1.92 l/s) = 2.72 l/s'); z2('Total Durchfluss WAS-R = 2.72 l/s', 1);
      yy += 2; titel('Total Abfluss in Kanalisation', 'tr');
      z2('WAS-H (3.41 l/s) + WAS-R (2.72 l/s)'); z2('+ Regenwasser nach Drosselung (1.50 l/s) = 7.63 l/s'); z2('Max. Abfluss in die Kanalisation = 7.63 l/s', 1);
      z2('Anschlussleitung PE 160Ø, Gefälle 3 %');
      return { s: P('tab', d) + s, y: yy };
    }

    function blattE() {
      var s = '';
      s += P('rahmen', 'M200 6V588M392 6V588');
      var k = plankopf(6, 6, 194, {
        felder: [['Gez. AP', 'Dat. 01.12.2026'], ['Mst. A1 1:100', 'Nr. E-01'], ['Gr.', 'Rev.']], art: 'Kanalisationsplan', artC: 'tr',
        zeilen: [['MFH Neubau', 'bf'], ['Beispielprojekt', 'bf'], ['Eigentümer / Bauherr:', 'bf'], ['', 'l'], ['Architekt / Verwalter:', 'bf'], ['', 'l']]
      });
      var le = kanalLegende(6, 6 + k.h, 194), ya = le.y + 9, hi = '';
      var HW = ['Planung und Ausführung nach SN 592 000', 'Grundleitungen PE 125Ø, Gefälle 2 %, wo nicht anders angegeben', 'Anschlussleitung PE 160Ø, Gefälle 3 %, Sturz mit 30° Bogen',
        'Versickerung nach Baugrund nicht möglich: Retention mit Drossel', 'Ablaufstellen im UG unter der Rückstauebene: mit Rückstauverschluss',
        'Dichtheitsprüfung der Grundleitungen vor dem Eindecken', 'Kanalfernsehen vor der Abnahme', 'Koten der öffentlichen Kanalisation vor Baubeginn prüfen',
        'Drosselabfluss und Einleitbewilligung gemäss Gemeinde'];
      hi += T(8.4, ya, 'Hinweise', 4.6, { b: 1, k: 0.9 });
      HW.forEach(function (t, i) { hi += T(8.4, ya + 6.4 + i * 5.8, '- ' + t, 3.8, { k: 0.9 }); });
      var yt = ya + 6.4 + HW.length * 5.8 + 4;
      hi += P('tab', 'M6 ' + R(yt - 4.4) + 'H200') + T(8.4, yt + 2.6, 'Systemtrennung', 4.6, { b: 1, k: 0.9 });
      ['Häusliches Abwasser (WAS-H), verschmutztes Regenwasser (WAS-R) von', 'Balkonen und Vorplatz sowie Regenwasser (WAR-R) vom Flachdach werden',
        'in getrennten Leitungen geführt. Die Systeme bleiben bis zum letzten', 'Einstiegsschacht ES 1 getrennt und werden erst dort zusammengeführt,',
        'bevor sie in die öffentliche Kanalisation eingeleitet werden.'].forEach(function (t, i) { hi += T(8.4, yt + 9 + i * 5.8, t, 3.8, { k: 0.9 }); });
      var yf = yt + 9 + 5 * 5.8 + 3;
      hi += P('tab', 'M6 ' + R(yf - 4.4) + 'H200') + T(8.4, yf + 2.6, 'Freigabe', 4.6, { b: 1, k: 0.9 }) + T(8.4, yf + 9, 'Gebäudetechnikplaner Sanitär', 3.8, { k: 0.9 }) +
        T(8.4, yf + 14.8, 'Firma: Adera Partner GmbH', 3.8, { k: 0.9 }) + T(8.4, yf + 20.6, 'Ort / Datum:', 3.8, { k: 0.9 }) + T(8.4, yf + 26.4, 'Unterschrift:', 3.8, { k: 0.9 });
      var be = kanalBerechnung(200, 6, 192);
      s += G(0, k.s + le.s + hi + be.s);
      s += kanalSituation() + kanalSchnitt() + kanalRetention(398, 446, 430, 136);
      return s;
    }

    var BL = [
      ['Grundriss', 'A-01', 'Ausführungsplan Untergeschoss', 'Ausführungsplan Untergeschoss im Massstab 1:50: Technikraum mit Wärmepumpe, Wassererwärmer, Pufferspeicher und Verteilbatterie, Leitungen zu zwei Steigzonen, Waschraum, Legenden nach SIA 410 und Plankopf', blattA()],
      ['Sanitär', 'S-01', 'Sanitärschema für die Bewilligung', 'Sanitärschema für die Bewilligung: Geschosse mit sechs Wohnungen, Steigzonen mit Belastungswerten, Verteilbatterie, Wassererwärmer, LU-Tabelle und Feld für die Bewilligung', blattS()],
      ['Heizung', 'H-01', 'Prinzipschema Heizung', 'Prinzipschema Heizung: Luft/Wasser-Wärmepumpe innen aufgestellt mit Ladegruppe, Umschaltventil, Pufferspeicher, Wassererwärmer mit Register und Heizeinsatz, Heizgruppe Fussbodenheizung mit Mischventil, sechs Wohnungen mit Wärmezähler, Komponentenliste und Einstellwerte', blattH()],
      ['Lüftung', 'L-01', 'Prinzipschema Lüftung', 'Prinzipschema Lüftung: Komfortlüftungsgerät je Wohnung mit Vorheizregister, Filtern, Wärmerückgewinnung, Sommer-Bypass und zwei Ventilatoren, Schalldämpfer, Verteilkasten und Sammelkasten, Wohnung als Zonenschema mit Luftmengen, Luftmengentabelle und Gerätedaten', blattL()],
      ['Entwässerung', 'E-01', 'Kanalisationsplan', 'Kanalisationsplan im Massstab 1:100: Situation mit Grundleitungen für häusliches Abwasser, Regenwasser und verschmutztes Regenwasser, Einstiegsschächte, Schlammsammler, Retention mit Drossel, Schnitt mit Gefälle bis in die öffentliche Kanalisation, Berechnungen nach SN 592 000, Legende und Plankopf', blattE()]
    ];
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
  /* Bildtext (bildtext): kurze Zeile unten links im Foto, wie bei den Projekten. Hinweis (z.B. «Visualisierung») oben rechts. */
  function leistMedia(x, i, sizes, cls) {
    var note = String(x.hinweis || '').trim(), zeile = x.bild ? String(x.bildtext || '').trim() : '';
    var inhalt = x.bild ? pic(x.bild, x.alt || '', sizes) : planBlaetter();
    /* fokus: Bildausschnitt wie «30% 50%» (Haustechnik, Runde 34: Querformate im Rahmen 4:5) */
    var f = x.bild ? String(x.fokus || '').trim() : '', fs = /^-?\d{1,3}(\.\d+)?% -?\d{1,3}(\.\d+)?%$/.test(f) ? ' style="--fokus:' + f + '"' : '';
    return '<figure class="' + cls + (x.bild ? '' : ' ' + cls + '--plan') + '" data-i="' + i + '"' + fs + '>' + inhalt +
      (zeile ? '<figcaption class="leist__pille">' + esc(zeile) + '</figcaption>' : '') +
      (note ? '<span class="hero__tag">' + esc(note) + '</span>' : '') + '</figure>';
  }
  /* ---------- Angebot als Grundriss (Immobilien, leistungen.darstellung = 'grundriss', genau 6 Angebote) ---------- */
  /* Beispiel-Grundriss einer 3½-Zimmer-Wohnung im Stil der eigenen Pläne, Masse in cm, ohne Massstab. Jeder Raum ist ein
     Angebot (Reihenfolge wie in der Liste, gelesen von links oben nach rechts unten). Raum oder Knopf wählen zeigt den
     Text daneben. Keine IDs, Muster oder clipPaths im SVG. Code: grundriss(), grundrissSvg(), initGrundriss().
     lx/ly: Mitte der Beschriftung, mw: grösste Breite der Beschriftung (sonst Raumbreite − 40). Beschriftungen stehen frei
     von Möbeln, Wänden und Türen (geprüft von 390 bis 1920 px Breite). */
  var GR_VB = [-130, -130, 1490, 1060]; /* Rand für Masslinien und Nordpfeil; Seitenverhältnis wie .gr__blatt in auftritt.css */
  var GR_RAUM = [
    { n: 'Wohnen/Essen', x: 30, y: 30, w: 490, h: 840, lx: 285, ly: 505 },
    { n: 'Küche', x: 532, y: 30, w: 288, h: 350, lx: 676, ly: 192, mw: 230 },
    { n: 'Zimmer', x: 832, y: 30, w: 438, h: 350, lx: 1085, ly: 282, mw: 250 },
    { n: 'Korridor', x: 532, y: 392, w: 738, h: 168, lx: 765, ly: 470 },
    { n: 'Bad', x: 532, y: 572, w: 288, h: 298, lx: 688, ly: 714 },
    { n: 'Zimmer', x: 832, y: 572, w: 438, h: 298, lx: 1005, ly: 712 }
  ];
  /* Blickpunkte (Runde 34, leistungen.ansichten): pro Raum ein Standort und die Blickrichtung in Grad (0 = Norden, im
     Uhrzeigersinn), wie die Kegel auf einem Architektenplan. Die Kegel sind Knöpfe über dem Plan (gr__blicke), damit man
     sie mit Tastatur und Finger erreicht; es gibt sie nur mit Ansichten. Gesetzt so, dass Kegel, Beschriftungen, Möbel und
     Türen frei bleiben (geprüft von 390 bis 1920 px Breite). */
  var GR_BLICK = [
    { x: 395, y: 98, r: 188 },    /* Wohnen/Essen: von der Nordwand zum Esstisch und zur Balkontür */
    { x: 640, y: 330, r: 0 },     /* Küche */
    { x: 930, y: 300, r: 0 },     /* Zimmer: von der Tür zum Fenster */
    { x: 1205, y: 476, r: 270 },  /* Korridor: vom Eingang */
    { x: 700, y: 594, r: 180 },   /* Bad: von der Tür zur Badewanne */
    { x: 1000, y: 606, r: 180 }   /* Zimmer */
  ];
  /* höchstens 3 Ansichten, je Raum eine, nur mit Bild */
  function grAnsichten(L) {
    var da = {};
    return list(L && L.ansichten).map(function (a) {
      var i = parseInt(a.raum, 10);
      if (!String(a.bild || '').trim() || !(i >= 0 && i < GR_RAUM.length) || da[i]) return null;
      da[i] = true;
      return { i: i, a: a };
    }).filter(Boolean).slice(0, 3);
  }
  function grundrissSvg() {
    var r = function (x, y, w, h) { return 'M' + x + ' ' + y + 'h' + w + 'v' + h + 'h' + (-w) + 'z'; };
    var P = function (c, d, lang) { return '<path class="' + c + '" d="' + d + '"' + (lang ? ' pathLength="1"' : '') + '/>'; };
    /* Räume (Flächen zum Anklicken), unter allem anderen */
    var raeume = GR_RAUM.map(function (q, i) { return '<path class="gr__raum" data-i="' + i + '" style="--d:' + (1.0 + i * 0.12).toFixed(2) + 's" d="' + r(q.x, q.y, q.w, q.h) + '"/>'; }).join('');
    /* Möbel, fein und hell */
    var m = '';
    m += r(60, 160, 90, 250) + 'M85 160v250M60 243h90M60 327h90' + r(225, 235, 80, 100) + r(468, 190, 46, 190);
    m += r(170, 640, 200, 100);
    [190, 250, 310].forEach(function (x) { m += r(x, 600, 40, 34) + r(x, 746, 40, 34); });
    m += r(537, 35, 278, 60) + r(588, 43, 80, 44) + 'M628 47v36';
    [[738, 54], [764, 54], [738, 78], [764, 78]].forEach(function (c) { m += 'M' + (c[0] + 9) + ' ' + c[1] + 'a9 9 0 1 0 -18 0a9 9 0 1 0 18 0'; });
    m += r(1066, 40, 200, 140) + r(1222, 48, 36, 58) + r(1222, 114, 36, 58) + 'M1150 40v140' + r(1228, 186, 38, 36) + r(837, 40, 60, 230) + 'M867 40v230';
    m += r(1125, 600, 140, 200) + r(1133, 607, 58, 34) + r(1199, 607, 58, 34) + 'M1125 680h140' + r(1081, 604, 40, 38) + r(837, 785, 60, 80) + 'M943 825a22 22 0 1 0 -44 0a22 22 0 1 0 44 0';
    m += r(640, 790, 172, 75) + 'M660 800h132a12 12 0 0 1 12 12v31a12 12 0 0 1 -12 12h-132a12 12 0 0 1 -12 -12v-31a12 12 0 0 1 12 -12z';
    m += r(537, 795, 20, 50) + 'M613 820a28 20 0 1 0 -56 0a28 20 0 1 0 56 0' + r(765, 600, 50, 70) + 'M803 635a17 24 0 1 0 -34 0a17 24 0 1 0 34 0';
    m += r(965, 502, 185, 54) + 'M965 529h185';
    /* Wände: aussen 30 cm, innen 12 cm */
    var wand = r(0, 0, 1300, 30) + r(0, 870, 1300, 30) + r(0, 30, 30, 840) + r(1270, 30, 30, 840) +
      r(520, 30, 12, 840) + r(820, 30, 12, 350) + r(820, 572, 12, 298) + r(532, 380, 738, 12) + r(532, 560, 738, 12);
    /* Öffnungen: Fenster [x, y, Breite, Höhe] und Türen [x, y, Breite, Höhe] werden aus der Wand ausgespart */
    var FEN = [[0, 110, 30, 280], [0, 500, 30, 300], [90, 870, 360, 30], [590, 0, 180, 30], [940, 0, 240, 30], [600, 870, 120, 30], [940, 870, 240, 30]];
    var TUER = [[1270, 420, 30, 100], [520, 420, 12, 120], [700, 380, 90, 12], [860, 380, 90, 12], [560, 560, 80, 12], [860, 560, 90, 12]];
    var aus = FEN.concat(TUER).map(function (o) { return r(o[0], o[1], o[2], o[3]); }).join('');
    var glas = FEN.map(function (o) {
      var quer = o[2] > o[3];
      return quer ? 'M' + o[0] + ' ' + (o[1] + 1) + 'h' + o[2] + 'M' + o[0] + ' ' + (o[1] + 13) + 'h' + o[2] + 'M' + o[0] + ' ' + (o[1] + 17) + 'h' + o[2] + 'M' + o[0] + ' ' + (o[1] + 29) + 'h' + o[2]
        : 'M' + (o[0] + 1) + ' ' + o[1] + 'v' + o[3] + 'M' + (o[0] + 13) + ' ' + o[1] + 'v' + o[3] + 'M' + (o[0] + 17) + ' ' + o[1] + 'v' + o[3] + 'M' + (o[0] + 29) + ' ' + o[1] + 'v' + o[3];
    }).join('');
    /* Türflügel und Aufschlag (Viertelkreis) */
    var fl = 'M1270 520H1170A100 100 0 0 1 1270 420' + 'M700 380V290A90 90 0 0 1 790 380' + 'M860 380V290A90 90 0 0 1 950 380' +
      'M560 572V652A80 80 0 0 0 640 572' + 'M860 572V662A90 90 0 0 0 950 572';
    /* Masslinien aussen: Teilmasse und Gesamtmass, mit Schrägstrichen */
    var ml = '', mz = '';
    var mx = function (xs, y, txt) {
      ml += 'M' + xs[0] + ' ' + y + 'H' + xs[xs.length - 1];
      xs.forEach(function (x) { ml += 'M' + (x - 9) + ' ' + (y + 9) + 'l18 -18M' + x + ' ' + (y - 16) + 'v32'; });
      txt.forEach(function (t, i) { mz += '<text x="' + ((xs[i] + xs[i + 1]) / 2) + '" y="' + (y - 12) + '" text-anchor="middle">' + t + '</text>'; });
    };
    var my = function (ys, x, txt) {
      ml += 'M' + x + ' ' + ys[0] + 'V' + ys[ys.length - 1];
      ys.forEach(function (y) { ml += 'M' + (x - 9) + ' ' + (y + 9) + 'l18 -18M' + (x - 16) + ' ' + y + 'h32'; });
      txt.forEach(function (t, i) { var yy = (ys[i] + ys[i + 1]) / 2; mz += '<text x="' + (x - 12) + '" y="' + yy + '" text-anchor="middle" transform="rotate(-90 ' + (x - 12) + ' ' + yy + ')">' + t + '</text>'; });
    };
    mx([0, 520, 820, 1300], -42, ['5.20', '3.00', '4.80']); mx([0, 1300], -86, ['13.00']);
    my([0, 380, 560, 900], -42, ['3.80', '1.80', '3.40']); my([0, 900], -86, ['9.00']);
    /* Nordpfeil */
    var nord = '<g class="gr__nord"><circle cx="1318" cy="-70" r="24"/><path d="M1318 -92l10 34l-10 -7l-10 7z"/><text x="1318" y="-100" text-anchor="middle">N</text></g>';
    return '<svg class="gr__svg" viewBox="' + GR_VB.join(' ') + '" aria-hidden="true" focusable="false">' +
      '<g class="gr__raeume">' + raeume + '</g>' +
      P('gr__moebel', m) +
      P('gr__wand', wand) + P('gr__aus', aus) + P('gr__glas', glas) + P('gr__tuer', fl, true) +
      '<g class="gr__mass">' + P('gr__ml', ml, true) + mz + '</g>' + nord + '</svg>';
  }
  /* weiche Trennung in langen Wörtern für die Marken im Plan («Projektent-wicklung») */
  function trennWeich(t) {
    return String(t || '').split(' ').map(function (w) {
      var z = Array.from(w), k = z.length >= 12 ? trennStelle(z) : -1;
      return k > 0 ? esc(z.slice(0, k).join('')) + '&shy;' + esc(z.slice(k).join('')) : esc(w);
    }).join(' ');
  }
  /* R35 Immobilien: o (Unterseite «verkauf», über T.grundriss) zeigt dieselbe Wohnung ohne das Angebot: o.raeume (die
     sechs Räume aus GR_RAUM mit Fläche statt der Leistungen), o.id (statt «angebot»), o.kopf (HTML statt head(L)) und
     o.bildText (Zeile unter den Blicken). Ohne o bleibt alles wie bisher. */
  function grundriss(co, L, items, o) {
    o = o || {};
    var pc = function (v, a, b) { return ((v - a) / b * 100).toFixed(2) + '%'; };
    var flaeche = function (q) { return (Math.round(q.w * q.h / 1000) / 10).toFixed(1) + ' m²'; };
    if (o.raeume) items = GR_RAUM.map(function (q) { return { titel: q.n, text: 'Fläche ' + flaeche(q) }; });
    var marken = items.map(function (x, i) {
      var q = GR_RAUM[i];
      return '<span class="gr__marke' + (i ? '' : ' is-an') + '" data-i="' + i + '" style="left:' + pc(q.lx, GR_VB[0], GR_VB[2]) + ';top:' + pc(q.ly, GR_VB[1], GR_VB[3]) +
        ';max-width:' + ((q.mw || q.w - 40) / GR_VB[2] * 100).toFixed(2) + '%;--d:' + (1.1 + i * 0.12).toFixed(2) + 's">' +
        '<b>' + pad(i + 1) + '</b><span>' + trennWeich(x.titel) + '</span><small>' + (o.raeume ? '' : esc(q.n) + ' ') + flaeche(q) + '</small></span>';
    }).join('');
    var panels = items.map(function (x, i) {
      return '<div class="gr__panel' + (i ? '' : ' is-an') + '" data-i="' + i + '" id="gr-text-' + i + '">' +
        '<p class="gr__kopf"><b>' + pad(i + 1) + '</b> / ' + pad(items.length) + '</p>' + (o.raeume ? '' : '<span class="gr__icon" aria-hidden="true">' + icon(x.icon) + '</span>') +
        '<h3>' + esc(x.titel) + '</h3>' + (x.text ? '<p>' + esc(x.text) + '</p>' : '') +
        (x.thema ? '<a class="arrow-link" href="#formular" data-thema="' + esc(x.thema) + '">Anfrage stellen' + icon('arrow') + '</a>' : '') + (o.raeume ? '' : mehrKarte(co, x)) + '</div>';
    }).join('');
    var knoepfe = items.map(function (x, i) {
      return '<button type="button" class="gr__knopf' + (i ? '' : ' is-an') + '" data-i="' + i + '" aria-pressed="' + (i ? 'false' : 'true') + '" aria-controls="gr-text-' + i + '">' +
        '<b>' + pad(i + 1) + '</b><span>' + trennWeich(x.titel) + '</span></button>';
    }).join('');
    /* Drei Blicke in die Wohnung (Runde 34): Kegel im Plan, das Bild gross daneben (am Handy darunter). Raum, Kegel oder
       Knopf wählen zeigt den Text des Angebots und, wenn der Raum einen Blick hat, sein Bild. */
    var V = grAnsichten(L);
    var blicke = V.length ? '<div class="gr__blicke">' + V.map(function (v, k) {
      var b = GR_BLICK[v.i];
      return '<button type="button" class="gr__blick' + (k ? '' : ' is-an') + '" data-i="' + v.i + '" data-v="' + k + '" style="left:' + pc(b.x, GR_VB[0], GR_VB[2]) + ';top:' + pc(b.y, GR_VB[1], GR_VB[3]) +
        ';--r:' + b.r + 'deg" aria-pressed="' + (k ? 'false' : 'true') + '" aria-controls="gr-ansicht" aria-label="Ansicht ' + esc(GR_RAUM[v.i].n) + '">' +
        '<svg viewBox="-20 -20 40 40" aria-hidden="true" focusable="false"><path class="gr__feld" d="M0 0L-11.7 -15A19 19 0 0 1 11.7 -15Z"/>' +
        '<path class="gr__kante" d="M-11.7 -15L0 0L11.7 -15"/><circle r="3.3"/></svg></button>';
    }).join('') + '</div>' : '';
    var ansicht = V.length ? '<figure class="gr__ansicht" id="gr-ansicht"><div class="gr__fenster">' + V.map(function (v, k) {
      var a = v.a, bild = String(a.bild).trim(), hoch = String(a.bildHoch || '').trim(), note = String(a.hinweis || '').trim() || 'Visualisierung';
      var gross = /-1200\.webp$/.test(bild) ? bild.replace(/-1200\.webp$/, '-2000.webp') : '';
      return '<div class="gr__bild' + (k ? '' : ' is-an') + '" data-v="' + k + '"><picture>' + (hoch ? '<source media="(max-width: 560px)" srcset="' + (standSet(hoch) ? standSet(hoch) + '" sizes="100vw' : esc(hoch)) + '">' : '') +
        '<img src="' + esc(bild) + '"' + (gross ? ' srcset="' + esc(bild) + ' 1200w, ' + esc(gross) + ' 2000w" sizes="(max-width: 1000px) 100vw, 50vw"' : '') +
        ' alt="' + esc(a.alt || '') + '" loading="lazy" decoding="async"></picture><span class="gr__tag">' + esc(note) + '</span></div>';
    }).join('') + '</div><figcaption class="gr__unter"><span data-gr-name>' + esc(GR_RAUM[V[0].i].n) + '</span><span>' + esc(o.bildText || 'Beispielwohnung, Bilder mit KI erstellt') + '</span></figcaption></figure>' : '';
    /* Grundriss in 3D (Runde 34, leistungen.modell): dieselbe Wohnung als Modell, im Blatt über dem Plan. Der Umschalter
       steht in der Zeile unter dem Plan. Bild mit -1600.webp im Namen: site.js setzt -960 und -2400 dazu. */
    var M = L.modell || {}, mBild = String(M.bild || '').trim(), mGross = /-1600\.webp$/.test(mBild);
    var modell = mBild ? '<div class="gr__modell" aria-hidden="true"><img src="' + esc(mBild) + '"' +
      (mGross ? ' srcset="' + esc(mBild.replace(/-1600\.webp$/, '-960.webp')) + ' 960w, ' + esc(mBild) + ' 1600w, ' + esc(mBild.replace(/-1600\.webp$/, '-2400.webp')) + ' 2400w"' +
        ' sizes="(max-width: 1000px) 100vw, 50vw"' : '') +
      ' alt="' + esc(M.alt || '') + '" loading="lazy" decoding="async"><span class="gr__tag">' + esc(String(M.hinweis || '').trim() || 'Visualisierung') + '</span></div>' : '';
    var art = mBild ? '<span class="gr__art" role="group" aria-label="Ansicht des Grundrisses">' +
      '<button type="button" class="gr__art-knopf is-an" data-art="plan" aria-pressed="true">Plan</button>' +
      '<button type="button" class="gr__art-knopf" data-art="modell" aria-pressed="false">3D</button></span>' : '';
    return '<section class="sec gr-sec' + (o.raeume ? ' gr-sec--wohnung' : '') + '" id="' + (o.id || 'angebot') + '"><div class="wrap">' + (o.kopf != null ? o.kopf : head(L)) +
      '<div class="gr' + (V.length ? ' gr--blicke' : '') + (mBild ? ' gr--modell' : '') + '" data-gr><figure class="gr__plan"><div class="gr__blatt">' + grundrissSvg() +
        '<div class="gr__marken" aria-hidden="true">' + marken + '</div>' + blicke + modell + '</div>' +
        '<figcaption class="gr__unter">' + art + '<span data-gr-art-text data-plan="Beispiel-Grundriss, ohne Massstab" data-modell="' + esc(String(M.text || '').trim() || 'Dieselbe Wohnung als Modell') + '">Beispiel-Grundriss, ohne Massstab</span>' +
        '<span class="gr__tipp" data-maus="Raum anklicken" data-finger="Raum antippen"></span></figcaption></figure>' +
      ansicht + '<div class="gr__seite"><div class="gr__panels">' + panels + '</div>' +
        '<div class="gr__wahl" role="group" aria-label="' + (o.raeume ? 'Raum' : esc(String(L.kicker || '').trim() || 'Angebot')) + ' wählen">' + knoepfe + '</div></div>' +
      '</div></div></section>';
  }

  function services(co) {
    var L = co.leistungen || {};
    var items = list(L.liste);
    if (L.darstellung === 'grundriss' && items.length === GR_RAUM.length) return grundriss(co, L, items);
    /* Runde 36: Verzeichnis mit Vorschau (angebotImmo) */
    if (L.darstellung === 'verzeichnis' && keyVon(co) === 'immobilien' && items.length) return angebotImmo(co, L, items);
    if (L.darstellung === 'karten' && keyVon(co) === 'immobilien' && items.length) return angebotKarten(co, L, items);
    var mitBild = items.filter(function (x) { return x.bild; }).length;
    var film = items.some(function (x) { return String(x.film || '').trim(); });
    if (keyVon(co) === 'haustechnik' && items.length > 1 && mitBild * 2 >= items.length && !film) return L.darstellung === 'karten' ? leistHaustechnik(co, L, items) : leistZeilen(co, L, items);
    if (items.length > 1 && mitBild * 2 >= items.length && !film) {
      return '<section class="sec leist" id="angebot"><div class="wrap">' + head(L) + '<div class="leist__grid">' +
        '<div class="leist__media">' + items.map(function (x, i) { return leistMedia(x, i, LEIST_SIZES, 'leist__bild' + (i ? '' : ' is-an')); }).join('') +
        '<span class="leist__zahl" aria-hidden="true"><b>01</b>/' + pad(items.length) + '</span></div>' +
        '<ol class="leist__liste">' + items.map(function (x, i) {
          return '<li class="leist__item' + (i ? '' : ' is-an') + '" data-i="' + i + '">' + leistMedia(x, i, '92vw', 'leist__bild-m') +
            '<span class="leist__nr" aria-hidden="true">' + pad(i + 1) + '</span><div class="leist__text"><h3>' + esc(x.titel) + '</h3>' +
            (x.text ? '<p>' + esc(x.text) + '</p>' : '') +
            (x.thema ? '<a class="arrow-link" href="#formular" data-thema="' + esc(x.thema) + '">Anfrage stellen' + icon('arrow') + '</a>' : '') + mehrKarte(co, x) + '</div></li>';
        }).join('') + '</ol></div></div></section>';
    }
    if (!mitBild) {
      return '<section class="sec legende-sec" id="angebot"><div class="wrap">' + head(L) + '<ol class="legende">' + items.map(function (x, i) {
        return '<li class="legende__feld"><span class="legende__nr" aria-hidden="true">' + pad(i + 1) + '</span>' +
          '<span class="legende__icon" aria-hidden="true">' + icon(x.icon) + '</span><h3>' + esc(x.titel) + '</h3>' + (x.text ? '<p>' + esc(x.text) + '</p>' : '') +
          (x.thema ? '<a class="arrow-link" href="#formular" data-thema="' + esc(x.thema) + '">Anfrage stellen' + icon('arrow') + '</a>' : '') + mehrKarte(co, x) + '</li>';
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
          (x.thema ? '<a class="arrow-link" href="#formular" data-thema="' + esc(x.thema) + '">Anfrage stellen' + icon('arrow') + '</a>' : '') + mehrKarte(co, x) + '</article>';
      }).join('') + '</div></div></section>';
  }

  /* Angebot Immobilien als Karten (Runde 35, leistungen.darstellung "karten"): Die Leistungen stehen nach Gruppen
     (liste[i].gruppe, in der Reihenfolge, in der eine Gruppe zuerst vorkommt). Jede Karte hat ein eigenes Foto (bild, alt,
     fokus, bildtext, Hinweis «Foto») oder, ohne Foto, eine Zeichnung im Stil des Situationsplans (zeichnung: parzelle, umbau,
     bewertung; Hinweis «Zeichnung, Beispiel»), den ersten Satz des Texts und «Mehr zu …» zur Unterseite (seite = Slug,
     sonst nach dem Titel). Ohne eingeschaltete Unterseite steht «Anfrage stellen». Die ganze Karte ist klickbar.
     PC ab 900 px: Raster mit drei Spalten, jede Gruppe mit Titel über ihren Karten. Darunter: eine Reihe zum Wischen,
     die Gruppe steht klein in der Karte. Keine KI-Bilder. */
  var KARTE_ZEICHNUNG = ['parzelle', 'umbau', 'bewertung'];
  function karteSvg(art) {
    var P = function (d, k) { return '<path class="kz-l' + (k ? ' ' + k : '') + '" d="' + d + '"/>'; };
    var T = function (x, y, t, k, a) { return '<text class="kz-t' + (k ? ' ' + k : '') + '" x="' + x + '" y="' + y + '"' + (a ? ' text-anchor="' + a + '"' : '') + '>' + t + '</text>'; };
    var nord = '<g class="kz-nord"><circle cx="374" cy="206" r="11"/><path d="M374 196l5 16l-5-3.5l-5 3.5z"/></g>' + T(374, 186, 'N', '', 'middle');
    var inhalt;
    if (art === 'umbau') {
      inhalt = P('M52 58H348V244H52Z', 'kz-wand') +
        P('M170 58V120M170 156V244M52 156H120M150 156H170', 'kz-innen') +
        P('M262 58V244', 'kz-abbruch') + P('M262 156H348', 'kz-neu') +
        P('M120 156A30 30 0 0 1 150 126', 'kz-tuer') +
        T(110, 112, 'Wohnen', '', 'middle') + T(110, 206, 'Zimmer', '', 'middle') + T(216, 206, 'Küche', '', 'middle') + T(305, 112, 'Bad', '', 'middle') +
        P('M52 276H84', 'kz-abbruch') + T(94, 280, 'Abbruch') + P('M184 276H216', 'kz-neu') + T(226, 280, 'Neu');
    } else if (art === 'bewertung') {
      var reihen = ['Lage', 'Grundstück', 'Gebäude', 'Zustand'];
      inhalt = P('M28 236H232') + P('M62 236V128H198V236') + P('M50 132L130 70L210 132') +
        P('M84 150H112V180H84ZM150 150H178V180H150ZM118 200H142V236') +
        P('M62 254H198M62 248V260M198 248V260', 'kz-mass') + P('M216 128V236M210 128H222M210 236H222', 'kz-mass') +
        reihen.map(function (t, i) {
          var y = 112 + i * 36;
          return T(254, y, t) + P('M254 ' + (y + 12) + 'H374', 'kz-leise') + P('M356 ' + (y - 6) + 'l5 5l9-10', 'kz-haken');
        }).join('') + T(254, 80, 'Einschätzung', 'kz-t--leise');
    } else {
      inhalt = P('M0 258H400M0 288H400', 'kz-leise') + T(200, 278, 'Strasse', 'kz-t--leise', 'middle') +
        P('M56 64L322 50L346 236L76 244Z') +
        '<path class="kz-bestand" d="M144 108H262V190H144Z"/>' + T(203, 153, 'Bestand', '', 'middle') +
        P('M76 244L56 64', 'kz-grenze') + T(74, 90, 'Parzelle') + nord;
    }
    return '<svg class="kz" viewBox="0 0 400 300" aria-hidden="true" focusable="false">' + inhalt + '</svg>';
  }
  function angebotKarten(co, L, items) {
    var gruppen = [], sizes = '(max-width: 899px) 78vw, 30vw';
    items.forEach(function (x) {
      var g = String(x.gruppe || '').trim(), G = gruppen.filter(function (q) { return q.t === g; })[0];
      if (!G) gruppen.push(G = { t: g, l: [] });
      G.l.push(x);
    });
    var karte = function (x, g) {
      var s = (x.seite && seiteFinden(co, x.seite)) || seiteZuKarte(co, x);
      var b = String(x.bild || '').trim(), z = String(x.zeichnung || '').trim(), f = String(x.fokus || '').trim();
      var note = String(x.hinweis || '').trim(), t = String(x.bildtext || '').trim(), satz = satzTeile(x.text)[0], media;
      if (b) {
        var k = kleinFassung(x);
        var img = /^assets\/img\/.+-(600|900|1200)\.jpg$/.test(b) ? pic(b, x.alt || '', sizes)
          : '<img src="' + esc(b) + '"' + webpAttr(k, b, sizes) + ' alt="' + esc(x.alt || '') + '" loading="lazy" decoding="async">';
        media = '<figure class="ika__bild"' + (/^-?\d{1,3}(\.\d+)?% -?\d{1,3}(\.\d+)?%$/.test(f) ? ' style="--fokus:' + f + '"' : '') + '>' + img +
          (t ? '<figcaption>' + esc(t) + '</figcaption>' : '') + '<span class="ika__tag">' + esc(note || 'Foto') + '</span></figure>';
      } else {
        media = '<figure class="ika__bild ika__bild--plan">' + karteSvg(KARTE_ZEICHNUNG.indexOf(z) >= 0 ? z : 'parzelle') +
          '<span class="ika__tag">Zeichnung, Beispiel</span></figure>';
      }
      var link = seiteAn(s) ? mehrLink(co, s, x.titel)
        : x.thema ? '<a class="arrow-link" href="#formular" data-thema="' + esc(x.thema) + '">Anfrage stellen' + icon('arrow') + '</a>' : '';
      return '<li class="ika' + (link ? ' ika--link' : '') + '">' + media + '<div class="ika__text">' +
        (g ? '<p class="ika__gruppe" aria-hidden="true">' + esc(g) + '</p>' : '') + '<h4>' + esc(x.titel) + '</h4>' +
        (satz ? '<p>' + esc(satz) + '</p>' : '') + link + '</div></li>';
    };
    return '<section class="sec ikk" id="angebot"><div class="wrap">' + head(L) + '<div class="ikk__gruppen">' + gruppen.map(function (G) {
      return '<div class="ikk__gruppe" style="--n:' + Math.min(3, G.l.length) + '">' + (G.t ? '<h3 class="ikk__titel">' + esc(G.t) + '</h3>' : '') +
        '<ul class="ikk__karten">' + G.l.map(function (x) { return karte(x, G.t); }).join('') + '</ul></div>';
    }).join('') + '</div></div></section>';
  }

  /* Angebot Haustechnik (Runde 35): sechs Karten, nichts klebt. PC drei Spalten (Tablet zwei), je ein gerahmtes Foto 3:2,
     höchstens 440 px breit (die 1200er-Bilder bleiben so auch auf Retina scharf), Bildzeile in Mono, Nummer, Titel, Text,
     «Anfrage stellen →» und «Mehr zu … →». Planung ohne Foto: im selben Rahmen ein Ausschnitt aus A-01 und «Planblatt
     öffnen» (Grossansicht mit allen Blättern, initPlanBlaetter; die Blätter dafür stehen unsichtbar im Abschnitt).
     Handy: eine Liste mit Nummer, Titel, dem ersten Satz und «Mehr zu …», ohne Fotos; «Anfrage stellen» einmal am Schluss.
     Die Fotos laden erst, wenn der Abschnitt in die Nähe kommt (spaet, bildNah). */
  function satzTeile(t) {
    t = String(t || '').trim();
    var m = /^(.{20,}?[.!?])\s+(?=[A-ZÄÖÜ«])/.exec(t);
    return m ? [m[1], t.slice(m[0].length)] : [t, ''];
  }
  /* Ausschnitt aus A-01 (Technikraum, 4:5, Einheiten wie das Blatt: 1 = 1 mm auf A1). Die Zeichnung kommt erst, wenn der
     Abschnitt in die Nähe kommt (initLeist, aus den Planblättern), bis dahin ist das Blatt leer.
     cls: Klassen des Rahmens (Karte im Angebot: «lk__foto lk__plan»), vb: anderer Ausschnitt (z.B. 3:2 für die Karte). */
  var PLAN_AUSZUG = [150, 180, 150, 187.5], PLAN_AUSZUG_QUER = [100, 150, 270, 180];
  function planAuszug(x, i, cls, vb) {
    var note = String(x.hinweis || '').trim();
    return '<figure class="' + (cls || 'leist__bild-m') + ' leist__bild-m--plan leist__auszug" data-i="' + i + '">' +
      '<svg class="pz is-sicht" data-auszug="0" viewBox="' + (vb || PLAN_AUSZUG).join(' ') + '" preserveAspectRatio="xMidYMid slice" role="img" ' +
      'aria-label="Ausschnitt aus dem Grundriss A-01, Untergeschoss mit Technikraum (Beispielprojekt)"></svg>' +
      '<button type="button" class="leist__plan-auf" data-plan-gross>Planblatt öffnen</button>' +
      (note ? '<span class="hero__tag">' + esc(note) + '</span>' : '') + '</figure>';
  }
  var LK_SIZES = '(max-width: 760px) 1px, (max-width: 1099px) 46vw, (max-width: 1599px) 27vw, 440px';
  function leistHaustechnik(co, L, items) {
    var plan = false;
    var karten = items.map(function (x, i) {
      var st = satzTeile(x.text), note = String(x.hinweis || '').trim(), zeile = x.bild ? String(x.bildtext || '').trim() : '';
      var f = String(x.fokus || '').trim(), fs = x.bild && /^-?\d{1,3}(\.\d+)?% -?\d{1,3}(\.\d+)?%$/.test(f) ? ' style="--fokus:' + f + '"' : '';
      var media;
      if (x.bild) {
        media = '<figure class="lk__foto"' + fs + '>' + spaet(pic(x.bild, x.alt || '', LK_SIZES)) +
          (zeile ? '<figcaption class="lk__pille">' + esc(zeile) + '</figcaption>' : '') + (note ? '<span class="hero__tag">' + esc(note) + '</span>' : '') + '</figure>';
      } else {
        plan = true;
        media = planAuszug(x, i, 'lk__foto lk__plan', PLAN_AUSZUG_QUER);
      }
      var anfrage = x.thema ? '<a class="arrow-link lk__anfrage" href="#formular" data-thema="' + esc(x.thema) + '">Anfrage stellen' + icon('arrow') + '</a>' : '';
      return '<li class="lk__karte" data-i="' + i + '">' + media + '<div class="lk__text"><span class="lk__nr" aria-hidden="true">' + pad(i + 1) + '</span>' +
        '<h3>' + esc(x.titel) + '</h3>' +
        (st[0] ? '<p><span class="leist__s1">' + esc(st[0]) + '</span>' + (st[1] ? ' <span class="leist__s2">' + esc(st[1]) + '</span>' : '') + '</p>' : '') +
        '<p class="lk__links">' + anfrage + mehrKarte(co, x) +
          (x.bild ? '' : '<button type="button" class="arrow-link lk__plan-link" data-plan-gross>Planblatt öffnen' + icon('arrow') + '</button>') + '</p></div></li>';
    }).join('');
    return '<section class="sec leist leist--ht" id="angebot"><div class="wrap">' + head(L) + '<ol class="lk" role="list">' + karten + '</ol>' +
      (plan ? '<div class="lk__plaene" hidden>' + planBlaetter() + '</div>' : '') +
      '<p class="lk__ende"><a class="btn" href="#formular">Anfrage stellen' + icon('arrow') + '</a></p></div></section>';
  }

  /* Runde 36: Angebot Haustechnik als Zeilen über die ganze Breite (leistungen.darstellung leer; «karten» = Runde 35).
     Jede Leistung ist ein Kreis am Verteiler, mit der Farbe ihres Mediums aus den eigenen Plänen (LZ_FARBE). Am PC
     (feiner Zeiger, ab 1100 px) folgt das Foto der Maus (initZeilen); am Handy und Tablet steht es in der Zeile und
     zeichnet sich wie ein Plan: zuerst die Linie, dann füllt sich das Bild. Planung zeigt den Ausschnitt aus A-01. */
  var LZ_FARBE = { heizung: '#e2001a', lueftung: '#f0b400', sanitaer: '#00933a', bad: '#8f4420', planung: '#12b3ec', service: '#f08a00' };
  var LZ_REIHE = ['#e2001a', '#1d3fdc', '#00933a', '#f0b400', '#12b3ec', '#f08a00'];
  var LZ_SIZES = '(max-width: 1099px) 92vw, 440px';
  function leistZeilen(co, L, items) {
    var plan = false;
    var zeilen = items.map(function (x, i) {
      var st = satzTeile(x.text), note = String(x.hinweis || '').trim();
      var f = String(x.fokus || '').trim(), fs = x.bild && /^-?\d{1,3}(\.\d+)?% -?\d{1,3}(\.\d+)?%$/.test(f) ? ' style="--fokus:' + f + '"' : '';
      var media;
      if (x.bild) media = '<figure class="lz__foto"' + fs + '>' + spaet(pic(x.bild, x.alt || '', LZ_SIZES)) + (note ? '<span class="hero__tag">' + esc(note) + '</span>' : '') + '</figure>';
      else { plan = true; media = planAuszug(x, i, 'lz__foto lz__plan', PLAN_AUSZUG_QUER); }
      var anfrage = x.thema ? '<a class="lz__link" href="#formular" data-thema="' + esc(x.thema) + '">Anfrage stellen</a>' : '';
      return '<li class="lz__zeile" data-i="' + i + '" style="--lz:' + (LZ_FARBE[x.icon] || LZ_REIHE[i % LZ_REIHE.length]) + '">' +
        '<span class="lz__kreis" aria-hidden="true"><i></i></span>' + media +
        '<h3 class="lz__titel">' + esc(x.titel) + '</h3>' +
        '<div class="lz__text">' + (st[0] ? '<p>' + esc(st[0]) + (st[1] ? ' ' + esc(st[1]) : '') + '</p>' : '') +
          '<p class="lz__links">' + anfrage + mehrKarte(co, x) + (x.bild ? '' : '<button type="button" class="lz__link" data-plan-gross>Planblatt öffnen</button>') + '</p></div></li>';
    }).join('');
    return '<section class="sec leist leist--ht lz" id="angebot" data-lz><div class="wrap">' + head(L) +
      '<ol class="lz__liste" role="list">' + zeilen + '</ol>' +
      (plan ? '<div class="lk__plaene" hidden>' + planBlaetter() + '</div>' : '') + '</div></section>';
  }

  /* ---------- Band ---------- */
  /* Situationsplan, Beispiel (band.zeichnung "situationsplan", Immobilien): Parzelle mit Strasse, Grenzabstand, Baufeld,
     Gebäude und Baugespann. Zeichnet sich Schritt für Schritt, wenn der Band erscheint (initRein, seite-immobilien.css).
     viewBox 600 × 420, ohne IDs, Muster und clipPaths. */
  function situationsSvg() {
    var L = function (d, k) { return '<path class="sp-l ' + k + '" pathLength="1" d="' + d + '"/>'; };
    var T = function (x, y, t, k, a) { return '<text class="sp-t ' + k + '" x="' + x + '" y="' + y + '"' + (a ? ' text-anchor="' + a + '"' : '') + '>' + t + '</text>'; };
    var innen = 'M106 102L468 78L508 300L128 316Z', haus = [[180, 130], [420, 130], [420, 280], [180, 280]];
    return '<svg class="sp" viewBox="0 0 600 420" aria-hidden="true" focusable="false">' +
      /* 1 Parzelle, Strasse, Nordpfeil, Massstab */
      L('M0 372H600M0 408H600', 'sp1') + T(300, 394, 'Strasse', 'sp1 sp-t--leise', 'middle') +
      L('M70 70L500 40L548 332L96 350Z', 'sp1') +
      '<g class="sp1 sp-nord"><circle cx="556" cy="78" r="15"/><path d="M556 64l7 22l-7-5l-7 5z"/>' + T(556, 54, 'N', '', 'middle') + '</g>' +
      L('M24 26H184M24 20V32M64 20V32M104 20V32M184 20V32', 'sp1') +
      T(24, 46, '0', 'sp1', 'middle') + T(64, 46, '5', 'sp1', 'middle') + T(104, 46, '10', 'sp1', 'middle') + T(184, 46, '20 m', 'sp1', 'middle') +
      /* 2 Grenzabstand mit Mass */
      '<path class="sp2 sp-grenze" d="' + innen + '"/>' + L('M83 214H117M83 208V220M117 208V220', 'sp2') + T(100, 204, '4.00', 'sp2', 'middle') +
      /* 3 Baufeld */
      '<path class="sp3 sp-feld" d="' + innen + '"/>' +
      /* 4 Gebäude */
      L('M180 130H420V280H180Z', 'sp4 sp-haus') + T(300, 210, 'Neubau · 3 Geschosse', 'sp4', 'middle') +
      /* 5 Baugespann: Profilstangen an den Ecken */
      '<g class="sp5 sp-gespann">' + haus.map(function (q, i) {
        var dx = i === 1 || i === 2 ? 12 : -12, dy = i < 2 ? -12 : 12;
        return '<circle cx="' + q[0] + '" cy="' + q[1] + '" r="5"/><path d="M' + q[0] + ' ' + q[1] + 'l' + dx + ' ' + dy + '"/>';
      }).join('') + '</g>' + T(194, 121, 'Baugespann', 'sp5', 'start') +
      T(24, 356, 'Beispiel', 'sp1 sp-t--leise') + '</svg>';
  }
  function band(co) {
    var b = co.band || {}, f = co.firma;
    if (!b.aktiv) return '';
    var tel = b.ziel === 'telefon', thema = tel ? '' : String(b.thema || '').trim(), plan = b.zeichnung === 'situationsplan';
    return '<section class="sec band' + (plan ? ' band--plan' : '') + '" id="band" aria-label="' + esc(b.kicker || b.titel) + '"><div class="wrap"><div class="band__box">' +
      '<div>' + (b.kicker ? '<p class="kicker">' + (tel ? '<span class="pulse" aria-hidden="true"></span>' : '') + esc(b.kicker) + '</p>' : '') +
      '<h2>' + esc(b.titel) + '</h2>' + (b.text ? '<p>' + esc(b.text) + '</p>' : '') + '</div>' +
      '<div class="band__act">' + (tel ? '<a class="band__tel" href="' + telHref(f.telefon) + '">' + icon('phone') + esc(f.telefon) + '</a>' : '') +
      /* Mit Thema direkt ins Formular, das Thema ist dort gewählt (wie «Anfrage stellen» im Angebot) */
      '<a class="btn" href="' + (tel ? telHref(f.telefon) : thema ? '#formular' : '#kontakt') + '"' + (thema ? ' data-thema="' + esc(thema) + '"' : '') + '>' + esc(b.button || 'Kontakt') + icon('arrow') + '</a></div>' +
      (plan ? '<figure class="band__plan">' + situationsSvg() + '<figcaption>Situationsplan, Beispiel</figcaption></figure>' : '') +
      '</div></div></section>';
  }

  /* ---------- Vom Plan zum Haus (immobilien.planhaus) ----------
     Ein Modell in three.js (assets/js/planhaus3d.js, Quelle werkzeuge/haus3d/planhaus.js) zeigt beim Scrollen sechs Schritte:
     Grundstück, Projektentwicklung, Bewilligung, Bau, fertig, verkauft. Am Schluss geht das Modell in das eigene Foto des Hauses
     in Würenlingen über: Die Kamera steht dort, wo das Foto aufgenommen wurde. Das Modell ist ein Beispiel (Hinweis im Bild).
     Ohne WebGL, mit «Bewegung reduzieren», wenn das Laden scheitert und in der Vorschau im Admin: dieselben Schritte als Knöpfe,
     mit Bildern aus dem Modell (assets/planhaus/stufe-<n>-960.webp am Handy, -1600.webp am PC). */
  var PH_BILDER = [
    ['assets/planhaus/stufe-1-960.webp', 'assets/planhaus/stufe-1-1600.webp'],
    ['assets/planhaus/stufe-2-960.webp', 'assets/planhaus/stufe-2-1600.webp'],
    ['assets/planhaus/stufe-3-960.webp', 'assets/planhaus/stufe-3-1600.webp'],
    ['assets/planhaus/stufe-4-960.webp', 'assets/planhaus/stufe-4-1600.webp'],
    ['assets/planhaus/stufe-5-960.webp', 'assets/planhaus/stufe-5-1600.webp']
  ];
  var PH_ALT = [
    'Modell, Schritt 1: Situationsplan von oben mit dem Grundstück, seinen Massen, der Strasse und den Umrissen der Nachbarhäuser.',
    'Modell, Schritt 2: Das Grundstück schräg von oben, darauf der Grenzabstand, das Baufeld und der Umriss des geplanten Hauses.',
    'Modell, Schritt 3: Stangen und Latten des Baugespanns zeigen die Umrisse und die Höhe des Hauses.',
    'Modell, Schritt 4: Der Rohbau mit Untergeschoss, drei Geschossen und Attika, dahinter ein Baukran.',
    'Modell, Schritt 5: Das fertige Haus als weisses Modell mit Fenstern und verglastem Treppenhaus im Licht am späten Nachmittag.'
  ];
  /* Haltepunkte im Modell (0 bis 6): dort steht die Kamera still. Beim Scrollen läuft das Modell von PH_VON bis PH_BIS.
     Der Situationsplan zeichnet sich schon, während der Bereich hereinkommt (0 bis PH_VON), damit die Bühne beim Anhalten nicht leer ist. */
  var PH_HALT = [0.84, 1.86, 2.86, 3.86, 4.86, 6], PH_VON = 0.6, PH_BIS = 6;
  /* Bereich fehlt in älteren gespeicherten Inhalten: dann gilt, was content.js mitbringt */
  function planhausOf(co) {
    var P = co && co.planhaus;
    if (P === undefined) { var d = W.ADERA_CONTENT && W.ADERA_CONTENT.immobilien; P = d && d.planhaus; }
    return P && typeof P === 'object' ? P : null;
  }
  function planhaus(co) {
    var P = planhausOf(co), S = P ? list(P.stufen).filter(function (x) { return String(x.titel || '').trim(); }) : [];
    if (!P || !P.aktiv || S.length !== 6) return '';
    var n = S.length, foto = String(P.foto || '').trim();
    return '<section class="sec ph ph--3d" id="vom-plan-zum-haus" data-ph data-eigene-bewegung aria-labelledby="ph-titel">' +
      '<div class="wrap">' + head(P, 'ph-titel') + '</div>' +
      '<div class="ph__bahn"><div class="ph__buehne">' +
        '<div class="ph__bild">' +
          '<div class="ph__gl" aria-hidden="true"></div>' +
          '<div class="ph__ersatz">' + PH_BILDER.map(function (b, i) {
            return '<picture class="ph__eb' + (i ? '' : ' is-an') + '" data-ph-bild="' + i + '"><source media="(max-width: 760px)" srcset="' + b[0] + '" width="960" height="1200">' +
              '<img src="' + b[1] + '" width="1600" height="1067" alt="' + esc(PH_ALT[i]) + '" loading="lazy" decoding="async"></picture>';
          }).join('') + '</div>' +
          (foto ? '<figure class="ph__foto" data-ph-foto><div class="ph__fotobox"><img src="' + esc(foto) + '" alt="' + esc(P.fotoAlt || '') + '" loading="lazy" decoding="async"></div>' +
            (P.fotoHinweis ? '<span class="ph__tag">' + esc(P.fotoHinweis) + '</span>' : '') +
            (P.fotoText ? '<figcaption>' + komma(P.fotoText) + '</figcaption>' : '') + '</figure>' : '') +
          (P.hinweis ? '<p class="ph__hinweis">' + esc(P.hinweis) + '</p>' : '') +
        '</div>' +
        '<div class="ph__unten">' +
          '<ol class="ph__texte">' + S.map(function (x, i) {
            return '<li class="ph__text' + (i ? '' : ' is-an') + '" data-ph-text="' + i + '"><p class="ph__kz"><b>' + pad(i + 1) + '</b><span> / ' + pad(n) + '</span></p>' +
              '<h3>' + esc(x.titel) + '</h3>' + (x.text ? '<p>' + esc(x.text) + '</p>' : '') +
              (i === n - 1 && P.knopf ? '<a class="btn ph__knopf" href="' + ((immoTeil(co, 'interessenten') || {}).aktiv ? '#interessent' : '#kontakt') + '" tabindex="-1">' + esc(P.knopf) + icon('arrow') + '</a>' : '') + '</li>';
          }).join('') + '</ol>' +
          '<div class="ph__leiste" role="group" aria-label="' + esc(P.leisteLabel || 'Schritte') + '">' + S.map(function (x, i) {
            return '<button type="button" class="ph__schritt" data-ph-i="' + i + '" aria-pressed="' + (i ? 'false' : 'true') + '" aria-label="' + esc(pad(i + 1) + ' ' + x.titel) + '">' +
              '<i class="ph__lauf" aria-hidden="true"><i></i></i><span aria-hidden="true">' + pad(i + 1) + '</span><b aria-hidden="true">' + esc(x.titel).replace(/\B(entwicklung|bewilligung|vermietung|verwaltung)/gi, '&shy;$1') + '</b></button>';
          }).join('') + '</div>' +
        '</div>' +
      '</div></div>' +
    '</section>';
  }

  /* Farbe einer CSS-Angabe als #rrggbb (für das Modell, das die Farbe der Fläche braucht); leer, wenn sie durchsichtig ist */
  function farbeHex(el, wert) {
    var p = D.createElement('i'), m;
    p.style.cssText = 'position:absolute;width:0;height:0;color:' + wert;
    el.appendChild(p);
    m = (getComputedStyle(p).color || '').match(/[\d.]+/g);
    el.removeChild(p);
    if (!m || m.length < 3 || (m.length > 3 && +m[3] < 1)) return '';
    return '#' + m.slice(0, 3).map(function (v) { var h = Math.round(+v).toString(16); return h.length < 2 ? '0' + h : h; }).join('');
  }

  /* Vom Plan zum Haus: three.js wird erst geladen, wenn der Bereich etwa anderthalb Bildschirme entfernt ist */
  var phLaden = null;
  function ladePlanHaus() {
    if (W.AderaPlanHaus) return Promise.resolve();
    if (!phLaden) {
      phLaden = new Promise(function (ok, nein) {
        var s = D.createElement('script');
        s.src = 'assets/js/planhaus3d.js';
        s.async = true;
        s.onload = function () { if (W.AderaPlanHaus) ok(); else { phLaden = null; nein(); } };
        s.onerror = function () { phLaden = null; nein(); };
        D.head.appendChild(s);
      });
    }
    return phLaden;
  }
  /* WebGL 2 vorhanden? Der Prüf-Kontext wird gleich wieder freigegeben. */
  function webgl2() {
    if (!W.WebGL2RenderingContext) return false;
    try {
      var g = D.createElement('canvas').getContext('webgl2');
      if (!g) return false;
      var x = g.getExtension('WEBGL_lose_context');
      if (x) x.loseContext();
      return true;
    } catch (e) { return false; }
  }
  function initPlanHaus() {
    var sec = D.querySelector('[data-ph]');
    if (!sec) return;
    var bahn = sec.querySelector('.ph__bahn'), bild = sec.querySelector('.ph__bild'), gl = sec.querySelector('.ph__gl');
    var foto = sec.querySelector('[data-ph-foto]'), unten = sec.querySelector('.ph__unten'), knopf = sec.querySelector('.ph__knopf');
    var texte = [].slice.call(sec.querySelectorAll('[data-ph-text]')), schritte = [].slice.call(sec.querySelectorAll('[data-ph-i]'));
    var laeufe = schritte.map(function (b) { return b.querySelector('.ph__lauf i'); }), ebs = [].slice.call(sec.querySelectorAll('[data-ph-bild]'));
    var n = texte.length, api = null, tot = false, io = null, raf = 0, tLetzt = 0;
    var modus = '3d', akt = -1, gewaehlt = 0, ziel = 0, t = 0, fr = null, alt = { w: -1, g: -1, l: [] };
    function ruhig() { return REDUCED || PREVIEW || !!(RUHIG && RUHIG.matches) || W.innerHeight < 300; }
    function hdr() { return parseFloat(W.getComputedStyle(D.documentElement).getPropertyValue('--header-h')) || 70; }
    /* Text, Knöpfe und (ohne Modell) Bild des Schritts */
    function zeige(i) {
      if (i === akt) return;
      akt = i;
      texte.forEach(function (li, j) { li.classList.toggle('is-an', j === i); });
      schritte.forEach(function (b, j) { b.setAttribute('aria-pressed', String(j === i)); b.classList.toggle('is-vorbei', j < i); });
      if (knopf) knopf.tabIndex = i === n - 1 ? 0 : -1;
      if (modus === 'stufen') {
        ebs.forEach(function (e, j) { e.classList.toggle('is-an', j === i); });
        sec.classList.toggle('is-foto', i === n - 1);
      }
    }
    /* Fläche fürs Modell: was die Texte unten (Handy quer: links) frei lassen */
    function sicht() {
      var b = bild.getBoundingClientRect(), u = unten.getBoundingClientRect(), o = Math.min(hdr() + 10, b.height * 0.18);
      if (u.width < b.width * 0.6 && u.left - b.left < b.width * 0.2) {
        var x = u.right - b.left + 8;
        return { x: x, y: 10, w: Math.max(80, b.width - x - 10), h: Math.max(80, b.height - 20) };
      }
      return { x: 0, y: o, w: b.width, h: Math.max(80, u.top - b.top - o - 6) };
    }
    /* Rahmen fürs Foto am Schluss: quer 4:3, hoch 4:5 (dann mit dem Treppenhaus in der Mitte) */
    function fotoRahmen() {
      var s = sicht(), hoch = s.w < s.h * 0.95, ar = hoch ? 4 / 5 : 4 / 3;
      var h = s.h * (hoch ? 0.96 : 0.92), w = h * ar;
      if (w > s.w * (hoch ? 0.92 : 0.74)) { w = s.w * (hoch ? 0.92 : 0.74); h = w / ar; }
      return { x: s.x + (s.w - w) / 2, y: s.y + (s.h - h) / 2, w: w, h: h, px: hoch ? 0.69 : 0.5, py: 0.5 };
    }
    function rahmenSetzen() {
      if (!foto || modus !== '3d') return;
      fr = fotoRahmen();
      foto.style.cssText = 'left:' + fr.x.toFixed(1) + 'px;top:' + fr.y.toFixed(1) + 'px;width:' + fr.w.toFixed(1) + 'px;height:' + fr.h.toFixed(1) + 'px;';
      var im = foto.querySelector('img');
      if (im) im.style.objectPosition = (fr.px * 100) + '% ' + (fr.py * 100) + '%';
      alt.w = -1; alt.g = -1;
    }
    /* Scrollen -> Stand im Modell: beim Hereinkommen zeichnet sich das Grundstück, dann klebt die Bühne */
    function ausScroll() {
      var r = bahn.getBoundingClientRect(), vh = W.innerHeight, total = r.height - vh;
      if (r.top > 0) return PH_VON * clamp(1 - r.top / vh, 0, 1);
      return PH_VON + (total > 0 ? clamp(-r.top / total, 0, 1) : 1) * (PH_BIS - PH_VON);
    }
    function zeichnen() {
      if (api) api.setProgress(t);
      zeige(clamp(Math.floor(t + 0.04), 0, n - 1));
      laeufe.forEach(function (el, i) {
        var k = Math.round(clamp(i === 0 ? (t - PH_VON) / (1 - PH_VON) : t - i, 0, 1) * 1000) / 1000;
        if (el && alt.l[i] !== k) { el.style.transform = 'scaleX(' + k + ')'; alt.l[i] = k; }
      });
      if (foto) {
        /* Am Schluss das echte Foto: zuerst im Rahmen über dem Modell (von links nach rechts), dann wächst es vor dem
           letzten Halt auf die ganze Bühne (Runde 34, wie ein kleines Foto, das auf Bildschirmgrösse wächst) */
        var w = clamp((t - 5.32) / 0.3, 0, 1), g = clamp((t - 5.64) / 0.28, 0, 1);
        w = Math.round(w * w * (3 - 2 * w) * 1000) / 1000;
        g = Math.round(g * g * (3 - 2 * g) * 1000) / 1000;
        if (w !== alt.w) {
          alt.w = w;
          foto.style.clipPath = w >= 1 ? 'none' : 'inset(0 ' + ((1 - w) * 100).toFixed(2) + '% 0 0)';
          bild.style.setProperty('--ph-w', w);
          sec.classList.toggle('is-foto', w > 0.001);
          sec.classList.toggle('is-foto-da', w > 0.92);
        }
        if (g !== alt.g && fr) {
          alt.g = g;
          var BW = bild.clientWidth, BH = bild.clientHeight, im2 = foto.querySelector('img');
          foto.style.left = (fr.x * (1 - g)).toFixed(1) + 'px';
          foto.style.top = (fr.y * (1 - g)).toFixed(1) + 'px';
          foto.style.width = (fr.w + (BW - fr.w) * g).toFixed(1) + 'px';
          foto.style.height = (fr.h + (BH - fr.h) * g).toFixed(1) + 'px';
          if (im2) im2.style.objectPosition = ((fr.px + (0.5 - fr.px) * g) * 100).toFixed(2) + '% ' + ((fr.py + (0.3 - fr.py) * g) * 100).toFixed(2) + '%';
          bild.style.setProperty('--ph-g', g);
          sec.classList.toggle('is-foto-gross', g > 0.001);
          sec.classList.toggle('is-foto-ganz', g > 0.96);
        }
      }
    }
    function schritt(now) {
      raf = 0;
      var dt = Math.min(64, now - (tLetzt || now));
      tLetzt = now;
      var d = ziel - t;
      t = Math.abs(d) < 0.0008 ? ziel : t + d * (1 - Math.exp(-dt / 110));
      zeichnen();
      if (t !== ziel) raf = requestAnimationFrame(schritt); else tLetzt = 0;
    }
    function scrollen() {
      if (modus !== '3d') return;
      ziel = ausScroll();
      if (!raf) raf = requestAnimationFrame(schritt);
    }
    /* Ohne Modell: Schritte als Knöpfe, Bilder aus dem Modell, am Schluss das Foto */
    function stufen() {
      if (raf) { cancelAnimationFrame(raf); raf = 0; }
      if (api) { api.destroy(); api = null; }
      modus = 'stufen';
      sec.classList.remove('ph--3d', 'is-bereit', 'is-foto-da');
      sec.classList.add('ph--stufen');
      if (foto) { foto.style.cssText = ''; var im = foto.querySelector('img'); if (im) im.style.objectPosition = ''; }
      akt = -1;
      zeige(gewaehlt);
    }
    function fehler() { if (!tot && modus === '3d') stufen(); }
    function los() {
      if (tot || modus !== '3d') return;
      ladePlanHaus().then(function () {
        if (tot || modus !== '3d') return;
        try {
          api = W.AderaPlanHaus.start(gl, { klein: W.innerWidth < 760 || W.innerHeight < 500, grund: farbeHex(sec, 'var(--ph-grund, #fff)'), sicht: sicht, foto: function () { return fr || fotoRahmen(); }, onFehler: fehler });
        } catch (e) { api = null; }
        if (!api) return fehler();
        api.setProgress(t);
        sec.classList.add('is-bereit');
      }, fehler);
    }
    on(sec, 'click', function (e) {
      var b = e.target.closest('[data-ph-i]');
      if (!b) return;
      var i = +b.getAttribute('data-ph-i');
      gewaehlt = i;
      if (modus === 'stufen') { zeige(i); return; }
      var r = bahn.getBoundingClientRect(), total = r.height - W.innerHeight;
      var k = clamp((PH_HALT[i] - PH_VON) / (PH_BIS - PH_VON), 0, 1);
      W.scrollTo({ top: Math.round(W.scrollY + r.top + k * total), behavior: 'smooth' });
    });
    /* ohne WebGL gleich die Schritte, damit die Seite später nicht springt */
    if (ruhig() || !webgl2()) { stufen(); return; }
    on(W, 'scroll', scrollen, { passive: true });
    on(W, 'resize', function () { if (modus !== '3d') return; rahmenSetzen(); if (api) api.resize(); scrollen(); });
    ruhigAn(function () { if (modus === '3d') stufen(); });
    rahmenSetzen();
    t = ziel = ausScroll();
    zeichnen();
    io = 'IntersectionObserver' in W ? new IntersectionObserver(function (en) {
      if (!en.some(function (x) { return x.isIntersecting; }) || !io) return;
      /* R33 Technik: noch nicht zu sehen und noch nicht bedient: three.js erst bei der ersten Bedienung */
      if (!r33Jetzt(en[en.length - 1])) { r33NachBedienung(function () { if (io && !tot) { io.disconnect(); io = null; los(); } }); return; }
      io.disconnect();
      io = null;
      los();
    }, { rootMargin: '150% 0px' }) : null;
    if (io) io.observe(sec); else los();
    running.push({ destroy: function () { tot = true; if (io) io.disconnect(); if (raf) cancelAnimationFrame(raf); raf = 0; if (api) api.destroy(); api = null; } });
  }

  /* ---------- Projekte (horizontal) ---------- */
  /* Haustechnik: Projektfotos. Immobilien: Referenzen. Pro Foto freiwillig ein Bildbeschrieb (alt), ein Hinweis
     im Bild (z.B. «Foto» oder «Visualisierung») und eine grosse Fassung für die Grossansicht (gross, gleicher
     Name mit Zusatz, z.B. «-gross»; gilt nicht mehr, wenn im Admin ein anderes Bild gewählt wird). */
  function projektGross(x) {
    var b = String(x.bild || ''), g = String(x.gross || '');
    return g && g.indexOf(b.replace(/\.[a-z0-9]+$/i, '') + '-') === 0 ? g : b;
  }
  /* Teile mit Komma statt Mittelpunkt («Würenlingen, Treppenhaus»): Immobilien ab Runde 34 */
  function komma(t) { return esc(String(t || '').split(/\s+·\s+/).map(function (x) { return x.trim(); }).filter(Boolean).join(', ')); }
  /* Bildtitel als Faktenzeile («Würenlingen · Mehrfamilienhaus · fertig 2024»): Umbruch nur zwischen den Teilen */
  function fakten(t) {
    var teile = String(t || '').split(/\s+·\s+/);
    if (teile.length < 2) return esc(t);
    return teile.map(function (x, i) { return '<span class="fakt">' + esc(x) + (i < teile.length - 1 ? ' ·' : '') + '</span>'; }).join(' ');
  }
  /* Projektkarte vor dem ersten Foto eines Projekts (Immobilien, im Admin «Projekte»): Nummer, Ort und Eckdaten
     wie in einem Plankopf. Ein Foto gehört zum Projekt, wenn sein Titel mit dem Namen beginnt («Würenlingen · …»).
     Die Karte ist kein Knopf und hat kein data-lb, die Nummern der Grossansicht bleiben gleich. */
  /* Immobilien (Runde 34): statt der Karte ein schmaler Raumstempel unten links auf dem ersten Foto des Projekts,
     wie auf einem Plan: Name (Art), Ort, Jahr und Stand. Aus den Fakten («Mehrfamilienhaus · Bauzeit … · fertig 2024 ·
     verkauft») gilt der erste Teil als Name, «fertig 2024» als Jahr und der letzte übrige Teil als Stand. Weitere Teile
     stehen in der Liste über den Fotos. Projekte ohne Foto stehen nur in dieser Liste (kein leeres Planblatt). */
  function projektStempel(co, g) {
    var ort = String(g.name || '').trim(), L = faktenListe(g.fakten);
    var von = function (n) { for (var i = 0; i < L.length; i++) if (L[i].name.toLowerCase() === n) return L.splice(i, 1)[0].wert; return ''; };
    var name = von('art') || ort, jahr = von('fertig'), stand = von('stand');
    /* Runde 35: weitere Eckdaten (z.B. Bauzeit) als kleine Zeile unter dem Ort, statt sie wegzulassen */
    var zeile = L.map(function (x) { return (x.name ? '<span>' + esc(x.name) + '</span> ' : '') + esc(x.wert); }).join('<br>');
    return '<div class="hs__kapitel hs__kapitel--stempel" role="group" aria-label="' + esc(ort) + '">' +
      '<h3>' + esc(name) + '</h3><p class="hs__ort">' + esc(ort) + '</p>' +
      (zeile ? '<p class="hs__zeile">' + zeile + '</p>' : '') +
      (jahr || stand ? '<dl class="hs__stand">' + (jahr ? '<div><dt>Fertig</dt><dd>' + esc(jahr) + '</dd></div>' : '') + (stand ? '<div><dt>Stand</dt><dd>' + esc(stand) + '</dd></div>' : '') + '</dl>' : '') +
      mehrProjekt(co, ort) + '</div>';
  }
  function projektKarten(P, co) {
    var offen = list(P.gruppen).filter(function (g) { return String(g.name || '').trim(); }), nr = 0, stempel = PAGE === 'immobilien';
    var karte = function (g, ohne) {
      if (stempel) return ohne ? '' : projektStempel(co, g);
      var n = String(g.name).trim(), teile = faktenText(g.fakten).split(/\s+·\s+/).filter(function (s) { return s.trim(); });
      nr++;
      return '<div class="hs__kapitel' + (ohne ? ' hs__kapitel--ohne' : '') + '" role="group" aria-label="' + esc(n) + '"><span class="hs__nr" aria-hidden="true">' + (nr < 10 ? '0' : '') + nr + '</span>' +
        '<h3>' + esc(n) + '</h3>' + (teile.length ? '<ul class="hs__fakten">' + teile.map(function (s) { return '<li>' + esc(s.trim()) + '</li>'; }).join('') + '</ul>' : '') + mehrProjekt(co, n) + '</div>';
    };
    var f = function (x) {
      var t = String(x.titel || '').trim();
      for (var k = 0; k < offen.length; k++) {
        var n = String(offen[k].name).trim();
        if (t !== n && t.indexOf(n + ' ') !== 0) continue;
        return karte(offen.splice(k, 1)[0]);
      }
      return '';
    };
    /* Projekte ohne Foto (z.B. bewilligt und verkauft) stehen als Karte am Schluss der Reihe */
    f.rest = function () { return offen.splice(0).map(function (g) { return karte(g, true); }).join(''); };
    return f;
  }
  /* Text über den Referenzen: eine Zeile pro Projekt ergibt eine Faktenliste («Ort · Art · fertig 2024 · verkauft»),
     ein Absatz bleibt ein Absatz. Dazu freiwillig ein Hinweis zu den Bildern (hinweis).
     Immobilien (Runde 34): statt der Kette eine kurze Liste mit Ort, Art, Fertig und Stand. Der erste Teil ist der Ort,
     der zweite die Art, «fertig 2024» kommt unter Fertig, der Rest unter Stand. */
  function projektZeile(t) {
    var teile = String(t || '').split(/\s+·\s+/).map(function (x) { return x.trim(); }).filter(Boolean), z = { ort: teile[0] || '', art: teile[1] || '', fertig: '', stand: [] };
    if (teile.length < 2) return null;
    teile.slice(2).forEach(function (x) { var m = /^fertig\s+(.+)$/i.exec(x); if (m && !z.fertig) z.fertig = m[1]; else z.stand.push(x); });
    z.stand = z.stand.join(', ');
    return z;
  }
  function projektText(P) {
    var z = String(P.text || '').split('\n').map(function (s) { return s.trim(); }).filter(Boolean), h = String(P.hinweis || '').trim();
    var Z = PAGE === 'immobilien' && z.length > 1 ? z.map(projektZeile) : [];
    if (Z.length && Z.every(Boolean)) {
      var zelle = function (l, w) { return '<td data-l="' + l + '">' + (w ? esc(w) : '<span aria-label="keine Angabe">–</span>') + '</td>'; };
      return '<table class="hs__tabelle"><caption class="sr">Unsere Projekte</caption><thead><tr><th scope="col">Ort</th><th scope="col">Art</th><th scope="col">Fertig</th><th scope="col">Stand</th></tr></thead><tbody>' +
        Z.map(function (x) { return '<tr><th scope="row">' + esc(x.ort) + '</th>' + zelle('Art', x.art) + zelle('Fertig', x.fertig) + zelle('Stand', x.stand) + '</tr>'; }).join('') +
        '</tbody></table>' + (h ? '<p class="hs__hinweis">' + esc(h) + '</p>' : '');
    }
    return (z.length > 1 ? '<ul class="hs__liste">' + z.map(function (s) { return '<li>' + fakten(s) + '</li>'; }).join('') + '</ul>' :
      z.length ? '<p class="lead">' + esc(z[0]) + '</p>' : '') + (h ? '<p class="hs__hinweis">' + esc(h) + '</p>' : '');
  }
  /* Bäder und Küchen (Haustechnik, Runde 34): eine Reihe zum Wischen (Handy) oder Ziehen mit der Maus (PC), klebt nie
     (initGallery). Fotos 3:4 ohne Rundung, darunter die Zeile, was zu sehen ist, rechts «Foto» (oder der Hinweis).
     Pro Foto freiwillig ein Film (film, MP4, 4 bis 6 s): läuft einmal ohne Ton, sobald das Foto zur Hälfte zu sehen ist
     (initKartenfilme); solange er läuft, steht rechts filmHinweis (leer: «Visualisierung»). Mit filmBild (erstes Bild
     des Films, z.B. Licht aus) steht dieses Bild schon da, wenn man zum Abschnitt kommt, damit der Film nicht springt.
     Runde 35: Angaben für echte Referenzen (ort, art, umfang, gewerke, jahr) stehen unter dem Titel, nur wenn ausgefüllt. */
  var HS_REF = [['ort', 'Ort'], ['art', 'Art'], ['umfang', 'Umfang'], ['gewerke', 'Gewerke'], ['jahr', 'Jahr']];
  function projektRef(x) {
    var r = HS_REF.map(function (f) { var v = String(x[f[0]] || '').trim(); return v ? '<span><span class="sr">' + f[1] + ': </span>' + esc(v) + '</span>' : ''; }).filter(Boolean);
    return r.length ? '<span class="hs__ref">' + r.join('<i aria-hidden="true"> · </i>') + '</span>' : '';
  }
  function projekteHaustechnik(P, items) {
    var sizes = '(max-width: 760px) 80vw, (max-width: 1500px) 34vw, 540px';
    return '<section class="hs hs--wisch" id="projekte"><div class="hs__sticky">' +
      '<div class="wrap"><div class="sec-head"><div>' + kicker(P.kicker) + '<h2>' + esc(P.titel) + '</h2></div>' +
      '<div>' + projektText(P) + '</div></div></div>' +
      '<div class="hs__row" tabindex="0" role="region" aria-label="' + esc(P.titel || P.kicker || 'Projektfotos') + '">' + items.map(function (x, i) {
        var note = String(x.hinweis || '').trim() || 'Foto', film = String(x.film || '').trim();
        var alt = x.alt && x.alt !== x.titel ? x.alt : '';
        var fb = film ? String(x.filmBild || '').trim() : '';
        return '<figure class="hs__fig"' + (film ? ' data-film="' + esc(film) + '" data-text-film="' + esc(String(x.filmHinweis || '').trim() || 'Visualisierung') + '"' +
          (fb ? ' data-film-bild="' + esc(fb) + '"' : '') : '') + '>' +
          '<button type="button" class="hs__item" data-lb="' + i + '">' + pic(x.bild, alt, sizes) + '<span class="sr">' + esc(x.titel ? x.titel + ' vergrössern' : 'Foto vergrössern') + '</span></button>' +
          '<figcaption class="hs__unter"><span>' + esc(x.titel) + '</span><small class="hs__marke">' + esc(note) + '</small>' + projektRef(x) + '</figcaption></figure>';
      }).join('') + '</div>' +
      '<div class="hs__fuss"><div class="hs__bar" aria-hidden="true"><span></span></div>' +
      '<div class="hs__nav"><button type="button" data-hs="-1" aria-label="Zurück">' + icon('left') + '</button><button type="button" data-hs="1" aria-label="Weiter">' + icon('right') + '</button></div></div>' +
      '</div></section>';
  }
  function projects(co) {
    var P = co.projekte || {}, items = list(P.liste).filter(function (x) { return x.bild; });
    if (!P.aktiv || !items.length) return '';
    if (keyVon(co) === 'haustechnik') return projekteHaustechnik(P, items);
    var quer = P.format === 'quer', karte = projektKarten(P, co);
    var sizes = quer ? '(max-width: 700px) 88vw, (max-width: 1500px) 60vw, 960px' : '(max-width: 700px) 78vw, 30vw';
    return '<section class="hs' + (quer ? ' hs--quer' : '') + '" id="projekte"><div class="hs__sticky">' +
      '<div class="wrap"><div class="sec-head"><div>' + kicker(P.kicker) + '<h2>' + esc(P.titel) + '</h2></div>' +
      '<div>' + projektText(P) +
      '<div class="hs__nav"><button type="button" data-hs="-1" aria-label="Zurück">' + icon('left') + '</button><button type="button" data-hs="1" aria-label="Weiter">' + icon('right') + '</button></div></div></div></div>' +
      '<div class="hs__row" tabindex="0" role="region" aria-label="' + esc(P.kicker || 'Projektfotos') + '">' + items.map(function (x, i) {
        var note = String(x.hinweis || '').trim();
        /* Alt-Text nur, wenn er mehr sagt als der Titel darunter (sonst wird alles doppelt vorgelesen) */
        var alt = x.alt && x.alt !== x.titel ? x.alt : '';
        var k = karte(x), foto = '<button type="button" class="hs__item" data-lb="' + i + '">' + pic(x.bild, alt, sizes) +
          (note ? '<span class="hero__tag">' + esc(note) + '</span>' : '') +
          '<span class="hs__cap">' + (PAGE === 'immobilien' ? komma(x.titel) : fakten(x.titel)) + '</span></button>';
        /* Raumstempel (Immobilien): Foto und Stempel in einem Rahmen, der Stempel liegt unten links im Foto */
        return k && k.indexOf('hs__kapitel--stempel') > 0 ? '<div class="hs__projekt">' + foto + k + '</div>' : k + foto;
      }).join('') + karte.rest() + '</div>' +
      '<div class="hs__bar" aria-hidden="true"><span></span></div>' +
      '</div></section>';
  }

  /* ---------- R35 Immobilien: «Im Verkauf» (nach den Referenzen) ----------
     Karten der eingeschalteten Unterseiten vom Typ «projekt» (content.immobilien.vermarktung: aktiv, kicker, titel, text,
     seiten = Adressen in der gewünschten Reihenfolge, leer = alle). Erscheint nur, wenn der Bereich eingeschaltet und
     mindestens ein Projekt online ist. Keine Preise auf der Karte, die stehen auf der Projektseite. */
  function vermarktungSeiten(co) {
    var alle = seitenVon(co).filter(function (s) { return s.typ === 'projekt' && seiteAn(s); });
    var wahl = list(co.vermarktung && co.vermarktung.seiten).map(function (x) { return String(x).trim().toLowerCase(); });
    if (!wahl.length) return alle;
    return wahl.map(function (slug) { return alle.filter(function (s) { return s.slug === slug; })[0]; }).filter(function (s, i, a) { return s && a.indexOf(s) === i; });
  }
  function vermarktung(co) {
    var V = co.vermarktung || {}, S = V.aktiv ? vermarktungSeiten(co) : [], key = keyVon(co);
    if (!S.length) return '';
    var tx = function (v) { return String(v == null ? '' : v).trim(); };
    return '<section class="sec imv" id="im-verkauf" aria-labelledby="imv-t"><div class="wrap">' +
      '<div class="sec-head"><div>' + kicker(tx(V.kicker) || 'Im Verkauf') + '<h2 id="imv-t">' + esc(tx(V.titel) || 'Aktuelle Projekte.') + '</h2></div>' + (tx(V.text) ? '<p class="lead">' + esc(V.text) + '</p>' : '') + '</div>' +
      '<ul class="imv__liste imv__liste--' + Math.min(S.length, 3) + '" role="list">' + S.map(function (s) {
        var st = list(s.stand).filter(function (x) { return x && x.erledigt === true && tx(x.titel); });
        var stand = tx(s.standText) || (st.length ? tx(st[st.length - 1].titel) : '');
        var W = list(s.wohnungen).filter(function (x) { return x && typeof x === 'object' && (tx(x.nr) || tx(x.zimmer) || tx(x.flaeche)); });
        var frei = W.filter(function (x) { return !/^(verkauft|vergeben|vermietet|reserviert)/i.test(tx(x.status)); }).length;
        var haus = s.einheit === 'haus', einheit = W.length === 1 ? (haus ? 'Haus' : 'Wohnung') : (haus ? 'Häuser' : 'Wohnungen');
        var anzahl = !W.length ? '' : W.length === 1 ? (frei ? 'frei' : 'reserviert oder verkauft') : W.length + ', ' + (frei === W.length ? 'alle frei' : frei ? 'davon ' + frei + ' frei' : 'keine frei');
        var Z = [['Stand', stand], ['Bezug', tx(s.bezug)], [einheit, anzahl]].filter(function (d) { return d[1]; });
        var ort = [tx(s.gemeinde), tx(s.art)].filter(Boolean).join(' · '), hw = tx(s.hinweis), href = seiteHref(key, s.slug);
        return '<li class="imv__karte">' + (tx(s.bild) ? '<span class="imv__bild">' + pic(s.bild, s.alt, '(max-width: 700px) 92vw, (max-width: 1100px) 46vw, 560px') +
            (hw ? '<span class="hero__tag">' + esc(hw) + '</span>' : '') + '</span>' : '') +
          '<div class="imv__text">' + (ort ? '<p class="imv__ort">' + esc(ort) + '</p>' : '') +
          '<h3 class="imv__titel"><a class="imv__link" href="' + esc(href) + '" data-us-seite="' + esc(s.slug) + '">' + esc(tx(s.titel) || s.slug) + '</a></h3>' +
          (Z.length ? '<dl class="imv__daten">' + Z.map(function (d) { return '<div><dt>' + esc(d[0]) + '</dt><dd>' + esc(d[1]) + '</dd></div>'; }).join('') + '</dl>' : '') +
          '<span class="btn btn--sm imv__mehr" aria-hidden="true">Projekt ansehen' + icon('arrow') + '</span></div></li>';
      }).join('') + '</ul></div></section>';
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
  /* Immobilien (Runde 35): auf der Startseite nur die Schritte ohne «aufStart: false»; die ganze Folge steht auf der Unterseite */
  function bauschrittListe(co) {
    var B = co.bauablauf || {};
    return B.aktiv ? list(B.liste).filter(function (x) { return x.bild && !(PAGE === 'immobilien' && x.aufStart === false); }) : [];
  }
  function bauschritte(co) {
    var B = co.bauablauf || {}, items = bauschrittListe(co), t = String(B.titel || '').trim();
    if (!items.length) return '';
    /* 6 oder 9 Schritte: am PC 3 pro Reihe, damit keine Reihe halb leer bleibt. Immobilien (Runde 34): jede Reihe hat
       ein grosses und zwei kleine Fotos, abwechselnd links und rechts gross (seite-immobilien.css «Bauablauf»). */
    /* Runde 35: drei Schritte stehen gleich gross nebeneinander, sonst bliebe neben dem grossen Foto eine leere Fläche */
    var drei = items.length % 4 !== 0 && items.length % 3 === 0, rhythmus = drei && PAGE === 'immobilien' && items.length >= 6;
    var gross = function (i) { return rhythmus && i % 3 === (Math.floor(i / 3) % 2 ? 2 : 0); };
    return '<section class="sec bauschritte" id="bauablauf" ' + (t ? 'aria-labelledby="bauablauf-titel"' : 'aria-label="' + esc(String(B.kicker || '').trim() || 'Bauablauf') + '"') + '><div class="wrap">' +
      '<div class="sec-head"><div>' + kicker(B.kicker) + (t ? '<h2 id="bauablauf-titel">' + esc(t) + '</h2>' : '') + '</div>' + (B.text ? '<p class="lead">' + esc(B.text) + '</p>' : '') + '</div>' +
      '<ol class="bauschritte__liste' + (drei ? ' bauschritte__liste--drei' : '') + (rhythmus ? ' bauschritte__liste--rhythmus' : '') + '" role="list">' + items.map(function (x, i) {
        var note = String(x.hinweis || '').trim(), d = String(x.datum || '').trim(), dm = datumMaschine(d), k = kleinFassung(x), gr = gross(i);
        var sz = rhythmus ? (gr ? '(max-width: 699px) 88vw, (max-width: 1279px) 50vw, 620px' : '(max-width: 699px) 88vw, (max-width: 1279px) 25vw, 300px')
          : '(max-width: 699px) 80vw, (max-width: 1099px) 31vw, ' + (drei ? '400px' : '300px');
        var img = '<img src="' + esc(x.bild) + '"' + (k ? ' srcset="' + webpSet(k, x.bild) + '" sizes="' + sz + '"' : '') +
          ' alt="' + esc(x.alt || '') + '" loading="lazy" decoding="async">';
        /* Reihenfolge für Screenreader: Titel, Datum, Text, Foto. Zu sehen ist das Foto oben (site.css). */
        return '<li class="bauschritt' + (gr ? ' bauschritt--gross' : '') + '"><span class="bauschritt__nr" aria-hidden="true">' + pad(i + 1) + '</span>' +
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
  /* ---------- So arbeiten wir (werte) ----------
     Pro Punkt Titel, Text und ein eigenes Foto: bild, alt, bildtext (kurze Zeile im Bild), fokus (Bildausschnitt wie
     «50% 40%», als --fokus für object-position), klein (kleinere Fassung wie beim Bauablauf, nur ausserhalb assets/img).
     Hat kein Punkt ein Foto, bleibt es wie bisher: nur Text. Gestaltet wird je Seite in auftritt.css (.values--bild). */
  function werteBild(x) {
    var b = String(x.bild || '').trim();
    if (!b) return '';
    var f = String(x.fokus || '').trim(), t = String(x.bildtext || '').trim(), alt = x.alt || '';
    var sizes = '(max-width: 860px) 92vw, 30vw', img;
    if (/^assets\/img\/.+-(600|900|1200)\.jpg$/.test(b)) img = pic(b, alt, sizes, false, true);
    else {
      var k = kleinFassung(x);
      img = '<img src="' + esc(b) + '"' + webpAttr(k, b, sizes) + ' alt="' + esc(alt) + '" loading="lazy" decoding="async">';
    }
    return '<figure class="value__bild"' + (/^-?\d{1,3}(\.\d+)?% -?\d{1,3}(\.\d+)?%$/.test(f) ? ' style="--fokus:' + f + '"' : '') + '>' + img +
      (t ? '<figcaption>' + esc(t) + '</figcaption>' : '') + '</figure>';
  }
  /* Runde 36 (Haustechnik, werte.darstellung «protokoll»): «So arbeiten wir» als Protokoll. Jeder Punkt ist eine Zeile mit
     Prüffeld, Titel, Text und Phase (werte.liste[i].phase). Das Häkchen setzt sich, wenn die Zeile ins Bild kommt (initProtokoll);
     ohne Bewegung und im Admin sind alle gesetzt. Ohne Fotos: die Fotos von früher stehen schon in Rohbau und Projekten. */
  function protokoll(co, V, L) {
    var mitPhase = L.some(function (x) { return String(x.phase || '').trim(); });
    return '<section class="sec prot" id="werte" data-prot><div class="wrap">' +
      '<div class="prot__kopf">' + kicker(V.kicker) + '<h2 class="values-title">' + esc(V.titel) + '</h2></div>' +
      '<div class="prot__blatt' + (mitPhase ? '' : ' prot--ohne-phase') + '">' +
      '<p class="prot__spalten" aria-hidden="true"><span>Prüfpunkt</span>' + (mitPhase ? '<span>Phase</span>' : '') + '</p>' +
      '<ol class="prot__liste" role="list">' + L.map(function (x, i) {
        var ph = String(x.phase || '').trim();
        return '<li class="prot__zeile" style="--i:' + i + '">' +
          '<span class="prot__feld" aria-hidden="true"><svg viewBox="0 0 40 40" focusable="false"><path class="prot__kasten" d="M4 4h32v32H4z"/>' +
          '<path class="prot__haken" pathLength="1" d="M10.5 21.5l6.5 6.5 13-15"/></svg></span>' +
          '<h3 class="prot__titel">' + esc(x.titel) + '</h3>' + (x.text ? '<p class="prot__text">' + esc(x.text) + '</p>' : '') +
          (mitPhase ? '<p class="prot__phase">' + (ph ? '<span class="sr">Phase: </span>' + esc(ph) : '') + '</p>' : '') + '</li>';
      }).join('') + '</ol></div></div></section>';
  }
  function values(co) {
    var V = co.werte || {};
    if (!V.aktiv) return '';
    var L = list(V.liste);
    if (V.darstellung === 'protokoll' && keyVon(co) === 'haustechnik' && L.length) return protokoll(co, V, L);
    var mitBild = L.some(function (x) { return String(x.bild || '').trim(); });
    return '<section class="sec" id="werte"><div class="wrap">' + kicker(V.kicker) + '<h2 class="values-title">' + esc(V.titel) + '</h2><div class="values' + (L.length === 2 ? ' values--2' : '') + (mitBild ? ' values--bild' : '') + '">' +
      L.map(function (x) {
        return '<div class="value">' + (mitBild ? werteBild(x) + '<span class="value__anschluss" aria-hidden="true"></span>' : icon('check')) + '<h3>' + esc(x.titel) + '</h3><p>' + esc(x.text) + '</p></div>';
      }).join('') +
      '</div></div></section>';
  }

  /* ---------- Unternehmen ---------- */
  /* Plankopf (team.plankopf): die Firma als Kopf eines Plans, Zeilen mit Titel und Wert, unten Logos, Massstab, Index
     und Plan-Nummer. Nur Fakten, keine Namen. Steht er, sind die Logos im Plankopf statt unter dem Text. */
  function plankopf(co, logos) {
    var P = (co.team || {}).plankopf || {};
    if (!P.aktiv) return '';
    var Z = list(P.zeilen).filter(function (z) { return String(z.titel || '').trim() && String(z.wert || '').trim(); });
    if (!Z.length) return '';
    var d = co.design || {}, inhalt = String(P.inhalt || '').trim();
    var zelle = function (t, w, c) { w = String(w || '').trim(); return w ? '<div class="pk__zelle' + (c ? ' ' + c : '') + '"><dt>' + t + '</dt><dd>' + esc(w) + '</dd></div>' : ''; };
    var fuss = zelle('Massstab', P.massstab) + zelle('Index', P.index) + zelle('Plan-Nr.', P.plannr, 'pk__zelle--nr');
    return '<div class="pk">' +
      '<div class="pk__kopf">' + (d.logo ? '<img class="pk__logo" src="' + esc(d.logo) + '"' + (LOGO_MASS[d.logo] || '') + ' alt="">' : '') +
        (inhalt ? '<p class="pk__inhalt"><span>Planinhalt</span>' + esc(inhalt) + '</p>' : '') + '</div>' +
      '<dl class="pk__daten">' + Z.map(function (z, i) {
        return '<div class="pk__zeile" style="--i:' + i + '"><dt>' + esc(z.titel) + '</dt><dd>' + esc(z.wert) + '</dd></div>';
      }).join('') + '</dl>' +
      (logos || fuss ? '<div class="pk__fuss">' + (logos ? '<div class="pk__logos">' + logos + '</div>' : '') + (fuss ? '<dl class="pk__felder">' + fuss + '</dl>' : '') + '</div>' : '') +
      '</div>';
  }
  function team(co) {
    var T = co.team || {};
    if (!T.aktiv) return '';
    var people = list(T.personen).filter(function (p) { return p.name; });
    var logoBilder = co.logos ? '<img src="assets/img/logo-suissetec.svg" alt="Mitglied bei suissetec" width="150" height="54"><img src="assets/img/vignette-lehrbetrieb.svg" alt="Lehrbetrieb" width="54" height="54">' : '';
    var pk = people.length ? '' : plankopf(co, logoBilder);
    var logos = logoBilder && !pk ? '<div class="logos">' + logoBilder + '</div>' : '';
    /* freiwilliges Bild (3:2): am PC neben dem Text, am Handy darunter (site.css «Unternehmen»).
       Mit Plankopf (Runde 34): breit über Text und Plankopf, 21:9 (am Handy 3:2), Klassen team--pk team--bild. */
    var bild = String(T.bild || '').trim(), bh = String(T.bildHinweis || '').trim();
    var fig = bild ? '<figure class="team__bild">' + pic(bild, String(T.bildAlt || '').trim() || altFor(co, bild),
      pk ? '(max-width: 860px) 92vw, (max-width: 1600px) 90vw, 1380px' : '(max-width: 860px) 92vw, (max-width: 1300px) 45vw, 600px') +
      (bh ? '<span class="hero__tag">' + esc(bh) + '</span>' : '') + '</figure>' : '';
    return '<section class="sec sec--soft" id="unternehmen"><div class="wrap team' + (people.length ? '' : pk ? ' team--pk' + (bild ? ' team--bild' : '') : bild ? ' team--bild' : ' team--ohne') + '">' +
      (pk ? fig : '') + '<div>' + kicker(T.kicker) + '<h2>' + esc(T.titel) + '</h2>' +
      (T.text ? '<p class="lead">' + esc(T.text) + '</p>' : '') + logos + '</div>' +
      (people.length ? '<div class="team__people">' + people.map(function (p) {
        return '<div class="person"><div><b>' + esc(p.name) + '</b>' + (String(p.rolle || '').trim() ? '<span>' + esc(p.rolle) + '</span>' : '') + '</div></div>';
      }).join('') + '</div>' : '') + pk + (pk ? '' : fig) +
      '</div></section>';
  }

  /* ---------- Jobs ---------- */
  /* Telefonnummern im Fliesstext nicht umbrechen («056 402 10 00» mit geschützten Leerzeichen) */
  function nummerZusammen(html) { return String(html).replace(/(0\d{2}) (\d{3}) (\d{2}) (\d{2})/g, '$1\u00a0$2\u00a0$3\u00a0$4'); }
  function jobs(co) {
    var J = co.jobs || {};
    if (!J.aktiv) return '';
    return '<section class="sec" id="jobs"><div class="wrap">' + nummerZusammen(head(J)) + '<div class="jobs">' +
      list(J.liste).map(function (x) {
        return '<article class="job">' + (x.art ? '<span class="tag">' + esc(x.art) + '</span>' : '') + '<h3>' + esc(x.titel) + '</h3>' +
          (x.text ? '<p>' + nummerZusammen(esc(x.text)) + '</p>' : '') +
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
  /* R36 Fuss (Gestaltung): ganz unten die Telefonnummer der Firma über die ganze Breite, als Link zum Anrufen
     (feinschliff.js passt die Grösse an die Breite an). Ersetzt das hell umgefärbte ADERA-Zeichen: das Logo wird nie
     umgefärbt oder nachgezeichnet. Startseite ohne (dort stehen beide Firmen). Name bleibt ftrMarke für die Aufrufe. */
  function ftrMarke() {
    var k = PAGE === 'haustechnik' || PAGE === 'immobilien' ? PAGE : null, f = k && C[k] && C[k].firma;
    if (!f || !f.telefon) return '';
    return '<div class="ftr__finale"><a class="ftr__tel" href="' + telHref(f.telefon) + '" aria-label="' + esc(f.name + ' anrufen: ' + f.telefon) + '">' +
      esc(f.telefon) + '</a></div>';
  }
  function footer(key, co, basis) {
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
      '<div><h2 class="ftr__titel">Inhalt</h2><ul class="ftr__links">' + mitBasis(navItems(key, co), basis).map(function (x) { return '<li><a href="' + x.href + '">' + esc(x.t) + '</a></li>'; }).join('') + '</ul></div>' +
      fussSeiten(key, co) + '</div><div class="ftr__bottom"><span>© ' + year + ' ' + esc(f.name) + '</span>' + legalLinks() + '</div></div>' + ftrMarke() + '</footer>';
  }

  /* === R33 Haustechnik: Störungsdienst, Heizungsersatz, Lehre, Kontakt und Fuss ===
     Eigene Varianten der gemeinsamen Abschnitte für haustechnik.html (companyPage, Zeile Haustechnik):
     - bandHaustechnik: Störungsdienst mit Uhr (Zeit in der Schweiz, 24 h gefüllt: rund um die Uhr), «Jetzt erreichbar», die Nummer
       als grösstes Element und zwei Wege ohne Anruf: Störung mit Fotos melden, Wartung anmelden.
     - checkHaustechnik: Heizungsersatz-Check auf einem Planblatt. Die erste Frage steht schon da, der Rest lädt beim ersten Klick.
     - jobsHaustechnik: Lehre mit den Berufen als Planliste. Jeder Beruf öffnet die Anfrage für eine Schnupperlehre.
     - kontaktHaustechnik: Anfrage als Planblatt mit Plankopf, Gewerken als Plansymbolen, Leitung als Fortschritt und Stempel.
     - fussHaustechnik: Fuss mit Zellen wie ein Plankopf, «Störung melden» und Firmenprofil (firma.profilPdf, leer: kein Link).
     Formulare und Check laden erst, wenn man sie braucht: assets/js/ht-formulare.js, assets/js/ht-check.js, assets/css/ht-formulare.css.
     Gesendet wird an api/kontakt.php mit «art» (anfrage, stoerung, wartung, schnupperlehre, check). Fehlen neue Felder in älteren
     gespeicherten Inhalten, gelten die aus content.js (htOf). */
  function htStd(k) { var c = W.ADERA_CONTENT; return (c && c.haustechnik && c.haustechnik[k]) || {}; }
  function htOf(co, k) {
    var o = co && co[k], d = htStd(k), r = {}, n;
    if (o === d) return o || {};
    for (n in d) if (Object.prototype.hasOwnProperty.call(d, n)) r[n] = d[n];
    if (o && typeof o === 'object') for (n in o) if (Object.prototype.hasOwnProperty.call(o, n) && o[n] !== undefined) r[n] = o[n];
    return r;
  }
  var HT_ICONS = {
    kamera: '<path d="M3.5 8.5h3.6l1.7-2.6h6.4l1.7 2.6h3.6V19h-17z"/><circle cx="12" cy="13.3" r="3.4"/>',
    download: '<path d="M12 3.5v11.5M7 10l5 5 5-5M4.5 20h15"/>'
  };
  function htIcon(n) { return '<svg class="i" viewBox="0 0 24 24" aria-hidden="true">' + (HT_ICONS[n] || '') + '</svg>'; }
  /* Firmenprofil: Pfad oder Adresse aus firma.profilPdf, leer (oder kein gültiger Link): kein Link */
  function htPdf(f) { var p = String(f && f.profilPdf || '').trim(); return /^(javascript|data|vbscript):/i.test(p) ? '' : p; }
  function htProfil(pdf, cls) {
    return '<a class="' + cls + '" href="' + esc(pdf) + '" target="_blank" rel="noopener">' + htIcon('download') +
      '<span>Firmenprofil (PDF)<span class="sr"> (öffnet in neuem Fenster)</span></span></a>';
  }

  /* ---------- Störungsdienst ---------- */
  /* Zeit in der Schweiz, auch wenn der Rechner anders eingestellt ist */
  function htZeit() {
    var d = new Date();
    try {
      var t = new Intl.DateTimeFormat('de-CH', { timeZone: 'Europe/Zurich', hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(d);
      var teil = function (n) { return +t.filter(function (x) { return x.type === n; })[0].value; };
      return { h: teil('hour') % 24, m: teil('minute') };
    } catch (err) { return { h: d.getHours(), m: d.getMinutes() }; }
  }
  function htUhrText(z) { return pad(z.h) + ':' + pad(z.m); }
  function htWinkel(z) { return ((z.h + z.m / 60) / 24 * 360).toFixed(1); }
  /* 24-Stunden-Uhr: 00 oben, 12 unten. Der Ring ist ganz gefüllt (rund um die Uhr), der Zeiger zeigt die Zeit jetzt.
     Der Zeiger liegt aussen, damit «24 h» in der Mitte frei steht. */
  function htUhr(z) {
    var s = '', i, a, r1, P = function (v) { return v.toFixed(1); };
    for (i = 0; i < 24; i++) {
      a = i / 24 * Math.PI * 2; r1 = i % 6 ? 72 : 64;
      s += '<line' + (i % 6 ? '' : ' class="sd__lang"') + ' x1="' + P(100 + Math.sin(a) * r1) + '" y1="' + P(100 - Math.cos(a) * r1) +
        '" x2="' + P(100 + Math.sin(a) * 78) + '" y2="' + P(100 - Math.cos(a) * 78) + '"/>';
    }
    var lab = [['00', 100, 52], ['06', 148, 100], ['12', 100, 148], ['18', 52, 100]].map(function (x) {
      return '<text x="' + x[1] + '" y="' + x[2] + '">' + x[0] + '</text>';
    }).join('');
    return '<div class="sd__uhr" aria-hidden="true"><svg viewBox="0 0 200 200" focusable="false">' +
      '<circle class="sd__spur" cx="100" cy="100" r="90"/><circle class="sd__ring" cx="100" cy="100" r="90" pathLength="1" transform="rotate(-90 100 100)"/>' +
      '<g class="sd__striche">' + s + '</g><g class="sd__ziffern">' + lab + '</g>' +
      '<g class="sd__zeiger" data-sd-zeiger transform="rotate(' + htWinkel(z) + ' 100 100)"><line x1="100" y1="40" x2="100" y2="18"/>' +
        '<circle class="sd__halo" cx="100" cy="10" r="6"/><circle cx="100" cy="10" r="6"/></g></svg><span class="sd__uhr-t">24 h</span></div>';
  }
  function htTakt() {
    var z = htZeit(), w = 'rotate(' + htWinkel(z) + ' 100 100)', t = htUhrText(z);
    [].forEach.call(D.querySelectorAll('[data-sd-zeit]'), function (el) { if (el.textContent !== t) el.textContent = t; });
    [].forEach.call(D.querySelectorAll('[data-sd-zeiger]'), function (el) { el.setAttribute('transform', w); });
  }
  function bandHaustechnik(co) {
    var b = htOf(co, 'band'), f = co.firma;
    if (!b.aktiv) return '';
    if (b.ziel !== 'telefon') return band(co);   /* anderes Ziel: das gemeinsame Band */
    var z = htZeit(), T = function (k) { return String(b[k] || '').trim(); };
    var jetzt = T('jetzt'), sofort = T('sofort'), melden = T('melden'), mt = T('meldenText'), wartung = T('wartung');
    return '<section class="sec band band--ht" id="band" aria-labelledby="sd-titel"><div class="wrap"><div class="band__box">' +
      '<div class="sd__kopf">' + (b.kicker ? '<p class="kicker"><span class="pulse" aria-hidden="true"></span>' + esc(b.kicker) + '</p>' : '') +
        (jetzt ? '<p class="sd__jetzt"><span>' + esc(jetzt) + '</span><time data-sd-zeit>' + htUhrText(z) + '</time></p>' : '') + '</div>' +
      '<div class="sd__haupt"><div class="sd__text"><h2 id="sd-titel">' + esc(b.titel) + '</h2>' + (b.text ? '<p>' + esc(b.text) + '</p>' : '') + '</div>' + htUhr(z) + '</div>' +
      '<div class="band__act">' + (sofort ? '<p class="sd__sofort">' + esc(sofort) + '</p>' : '') +
        '<a class="band__tel" href="' + telHref(f.telefon) + '">' + icon('phone') + '<span>' + esc(f.telefon) + '</span></a>' +
        '<div class="sd__wege"><a class="btn" href="' + telHref(f.telefon) + '">' + icon('phone') + esc(b.button || 'Anrufen') + '</a>' +
          (melden ? '<button class="btn btn--ghost" type="button" data-ht-formular="stoerung">' + htIcon('kamera') + esc(melden) + '</button>' : '') +
          (wartung ? '<button class="btn btn--ghost" type="button" data-ht-formular="wartung">' + icon('service') + esc(wartung) + '</button>' : '') +
          (melden && mt ? '<p class="sd__notiz">' + esc(mt) + '</p>' : '') + '</div>' +
      '</div></div></div></section>';
  }
  /* Handy-Menü: unter dem Anruf-Knopf «Störung melden» (Aufruf in mnav) */
  function htMnav(co) {
    var b = htOf(co, 'band'), t = String(b.melden || '').trim();
    return b.aktiv && b.ziel === 'telefon' && t ? '<a class="btn btn--ghost mnav__melden" href="#band" data-ht-formular="stoerung">' + htIcon('kamera') + esc(t) + '</a>' : '';
  }

  /* ---------- Heizungsersatz-Check ---------- */
  var HC_FRAGEN = ['Gebäude', 'Baujahr', 'Heizung heute', 'Verbrauch', 'Warmwasser', 'Standort'];
  var HC_GEBAEUDE = [
    ['efh', 'Einfamilienhaus', '<path d="M4 24V12.5L15 4l11 8.5V24z"/><path d="M12.5 24v-6.5h5V24"/>'],
    ['mfh', 'Mehrfamilienhaus', '<path d="M5 24V3.5h20V24z"/><path d="M5 8.5h20M5 13.5h20M5 18.5h20M15 3.5V24"/>'],
    ['gewerbe', 'Gewerbe oder Büro', '<path d="M2.5 24V11l6.5-5v5l6.5-5v5l6.5-5v18z"/><path d="M11 24v-6h6v6"/>']
  ];
  function checkHaustechnik(co) {
    var K = htOf(co, 'check'), f = co.firma;
    if (!K.aktiv) return '';
    var hw = String(K.hinweis || '').trim(), pn = String(K.planname || '').trim() || 'Heizungsersatz';
    var zonen = function (z) { return z.split('').map(function (c) { return '<span>' + c + '</span>'; }).join(''); };
    return '<section class="sec sec--soft hc" id="heizungsersatz" aria-labelledby="hc-titel"><div class="wrap">' +
      '<div class="sec-head"><div>' + kicker(K.kicker) + '<h2 id="hc-titel">' + esc(K.titel) + '</h2></div>' + (K.text ? '<p class="lead">' + esc(K.text) + '</p>' : '') + '</div>' +
      '<div class="hc__blatt" data-hc>' +
        '<div class="hc__zonen hc__zonen--o" aria-hidden="true">' + zonen('ABCDEF') + '</div><div class="hc__zonen hc__zonen--l" aria-hidden="true">' + zonen('123') + '</div>' +
        '<div class="hc__innen">' +
          '<ol class="hc__legende" aria-label="Fragen">' + HC_FRAGEN.map(function (t, i) {
            return '<li' + (i ? '' : ' class="is-jetzt"') + ' data-hc-nr="' + (i + 1) + '"><b>' + pad(i + 1) + '</b><span>' + esc(t) + '</span><em data-hc-wert></em></li>';
          }).join('') + '</ol>' +
          '<div class="hc__buehne" data-hc-buehne>' +
            '<fieldset class="hc__frage"><legend><b>01</b>Was für ein Gebäude ist es?</legend><div class="hc__optionen">' + HC_GEBAEUDE.map(function (g) {
              return '<label class="hc__opt"><input type="radio" name="hc-gebaeude" value="' + g[0] + '"><span class="hc__opt-bild" aria-hidden="true">' +
                '<svg viewBox="0 0 30 26" focusable="false">' + g[2] + '</svg></span><span class="hc__opt-t">' + esc(g[1]) + '</span></label>';
            }).join('') + '</div></fieldset>' +
            '<div class="hc__nav"><span class="hc__zaehler">Frage 1 von 6</span><button class="btn" type="button" data-hc-weiter>Weiter' + icon('arrow') + '</button></div>' +
          '</div>' +
        '</div>' +
        '<div class="hc__kopf"><span class="hc__kopf-firma">' + esc(f.name) + '</span><span>' + esc(pn) + '</span>' +
          (K.stand ? '<span>Stand ' + esc(K.stand) + '</span>' : '') + (hw ? '<span class="hc__kopf-hw">' + esc(hw) + '</span>' : '') + '</div>' +
      '</div></div></section>';
  }

  /* ---------- Lehre und Stellen ---------- */
  function htSym(t) { return /heiz|wärmepumpe/i.test(t) ? 'h' : /lüft/i.test(t) ? 'l' : /sanitär/i.test(t) ? 's' : ''; }
  function jobsHaustechnik(co) {
    var J = htOf(co, 'jobs'), f = co.firma;
    if (!J.aktiv) return '';
    var L = list(J.liste), lehre = L.filter(function (x) { return /lehr|schnupper/i.test(String(x.art || '') + ' ' + String(x.titel || '')); })[0] || null;
    var rest = L.filter(function (x) { return x !== lehre; }), berufe = lines(J.berufe), knopf = String(J.schnupper || '').trim() || 'Schnupperlehre anfragen';
    var job = function (x) {
      return '<article class="job">' + (x.art ? '<span class="tag">' + esc(x.art) + '</span>' : '') + '<h3>' + esc(x.titel) + '</h3>' +
        (x.text ? '<p>' + nummerZusammen(esc(x.text)) + '</p>' : '') +
        '<a class="btn btn--ghost" href="' + esc(mailHref(f.email, 'Bewerbung: ' + x.titel)) + '">' + icon('mail') + 'Bewerbung per E-Mail</a></article>';
    };
    var lb = lehre ? '<article class="lehre">' +
      '<div class="lehre__text">' + (lehre.art ? '<span class="tag">' + esc(lehre.art) + '</span>' : '') + '<h3>' + esc(lehre.titel) + '</h3>' +
        (lehre.text ? '<p>' + nummerZusammen(esc(lehre.text)) + '</p>' : '') +
        '<div class="lehre__knoepfe"><button class="btn" type="button" data-ht-formular="schnupperlehre">' + esc(knopf) + icon('arrow') + '</button>' +
        '<a class="btn btn--ghost" href="' + esc(mailHref(f.email, 'Bewerbung: ' + lehre.titel)) + '">' + icon('mail') + 'Bewerbung per E-Mail</a></div></div>' +
      (berufe.length ? '<div class="lehre__berufe"><p class="lehre__k" id="lehre-k">Schnuppern als</p><ul aria-labelledby="lehre-k">' + berufe.map(function (b, i) {
        var s = htSym(b);
        return '<li><button type="button" class="lehre__beruf' + (s ? ' lehre__beruf--' + s : '') + '" data-ht-formular="schnupperlehre" data-beruf="' + esc(b) + '">' +
          '<span class="lehre__nr" aria-hidden="true">' + pad(i + 1) + '</span><span class="lehre__sym" aria-hidden="true">' + s.toUpperCase() + '</span>' +
          '<span class="lehre__name"><span class="sr">Schnupperlehre anfragen: </span>' + esc(b) + '</span>' + icon('arrow') + '</button></li>';
      }).join('') + '</ul></div>' : '') +
      '</article>' : '';
    return '<section class="sec" id="jobs"><div class="wrap">' + nummerZusammen(head(J)) + lb +
      (rest.length ? '<div class="jobs">' + rest.map(job).join('') + '</div>' : '') + '</div></section>';
  }

  /* ---------- Kurzantworten (Runde 35) ----------
     haustechnik.fragen: aktiv, kicker, titel, text, liste mit frage, antwort, link und linkText. Gleich gebaut wie die
     Fragen auf den Unterseiten (unterseiten.css). Die Telefonnummer der Firma in einer Antwort wird zum Link. Link: https,
     ein Abschnitt der Seite (#…) oder der Slug einer eingeschalteten Unterseite (z.B. «stoerungsdienst»), sonst keiner.
     Dieselben Fragen und Antworten gehen als FAQPage in die strukturierten Daten (ldFragen). */
  function htFragenListe(co) {
    var F = htOf(co, 'fragen'), T = function (v) { return String(v || '').trim(); };
    if (!F.aktiv) return [];
    return list(F.liste).map(function (x) { return { frage: T(x.frage), antwort: T(x.antwort), link: T(x.link), linkText: T(x.linkText) }; })
      .filter(function (x) { return x.frage && x.antwort; });
  }
  function htFrageLink(co, x) {
    var l = x.link, href = '';
    if (!l || !x.linkText) return '';
    if (/^https:\/\/[^\s"'<>]+$/i.test(l) || /^#[\w-]+$/.test(l)) href = l;
    else { var sl = seitenVon(co).filter(function (p) { return p.slug === l; })[0]; if (seiteAn(sl)) href = seiteHref('haustechnik', sl.slug); }
    if (!href) return '';
    var fremd = /^https:/i.test(href) && !/^https:\/\/www\.aderapartner\.ch\//i.test(href);
    return '<p class="ht-frage__link"><a class="arrow-link" href="' + esc(href) + '"' + (fremd ? ' target="_blank" rel="noopener"' : '') + '>' + esc(x.linkText) +
      (fremd ? '<span class="sr"> (öffnet in neuem Fenster)</span>' : '') + icon('arrow') + '</a></p>';
  }
  function fragenHaustechnik(co) {
    var F = htOf(co, 'fragen'), Q = htFragenListe(co), tel = String(co.firma.telefon || '').trim();
    if (!Q.length) return '';
    var absatz = function (text) {
      return text.split(/\r?\n+/).map(function (p) { return p.trim(); }).filter(Boolean).map(function (p) {
        var h = esc(p);
        if (tel && h.indexOf(esc(tel)) > -1) h = h.split(esc(tel)).join('<a href="' + telHref(tel) + '">' + esc(tel).replace(/ /g, '&nbsp;') + '</a>');
        return '<p>' + h + '</p>';
      }).join('');
    };
    return '<section class="sec us-fragen-sec ht-fragen" id="fragen" aria-labelledby="ht-fragen-t"><div class="wrap us-fragen-grid">' +
      '<div class="sec-head"><div>' + (F.kicker ? '<p class="kicker">' + esc(F.kicker) + '</p>' : '') + '<h2 id="ht-fragen-t">' + esc(F.titel || 'Häufige Fragen.') + '</h2>' +
        (F.text ? '<p class="lead">' + esc(F.text) + '</p>' : '') + '</div></div>' +
      '<div class="us-fragen">' + Q.map(function (x, i) {
        return '<details class="us-frage"' + (i === 0 ? ' open' : '') + '><summary><span class="us-frage__t">' + esc(x.frage) + '</span><span class="us-frage__zu" aria-hidden="true"></span></summary>' +
          '<div class="us-frage__a">' + absatz(x.antwort) + htFrageLink(co, x) + '</div></details>';
      }).join('') + '</div></div></section>';
  }

  /* ---------- Kontakt: Anfrage als Planblatt ---------- */
  function htHeute() { var d = new Date(); return pad(d.getDate()) + '.' + pad(d.getMonth() + 1) + '.' + d.getFullYear(); }
  var KF_SCHRITTE = ['Nachricht', 'Vorname', 'Nachname', 'E-Mail', 'Datenschutz'];
  function kontaktHaustechnik(key, co) {
    var K = htOf(co, 'kontakt'), f = co.firma, T = themen(co), pdf = htPdf(f);
    var gross = T.filter(htSym), klein = T.filter(function (t) { return !htSym(t); });
    var thema = function (t) {
      var s = htSym(t);
      return '<label class="kf__thema' + (s ? ' kf__thema--gross kf__thema--' + s : '') + '"><input type="checkbox" name="kf-thema" value="' + esc(t) + '">' +
        (s ? '<span class="kf__sym" aria-hidden="true">' + s.toUpperCase() + '</span>' : '') + '<span class="kf__thema-t">' + esc(t) + '</span></label>';
    };
    var zelle = function (k, v, cls) { return '<span class="kf__zelle' + (cls ? ' ' + cls : '') + '"><small>' + k + '</small>' + v + '</span>'; };
    return '<section class="sec sec--soft" id="kontakt"><div class="wrap contact kf">' +
      '<div class="contact__info">' + kicker(K.kicker) + '<h2>' + esc(K.titel) + '</h2>' + (K.text ? '<p class="lead">' + esc(K.text) + '</p>' : '') +
        contactList(f) + (pdf ? htProfil(pdf, 'kf__profil') : '') + '</div>' +
      '<form class="form kf__blatt" id="formular" novalidate data-ht-kontakt>' +
        '<div class="kf__kopf" aria-hidden="true">' + zelle('Firma', esc(f.name), 'kf__zelle--firma') + zelle('Planinhalt', 'Anfrage') +
          zelle('Datum', '<span data-kf-datum>' + htHeute() + '</span>') + zelle('Status', '<span data-kf-status>Entwurf</span>', 'kf__zelle--status') + '</div>' +
        '<div class="kf__leitung" aria-hidden="true"><span class="kf__rohr"><i></i></span>' + KF_SCHRITTE.map(function (t, i) {
          return '<span class="kf__knoten" style="--k:' + i + '" data-kf-knoten="' + i + '"><i></i><small>' + t + '</small></span>';
        }).join('') + '<b class="kf__zahl" data-kf-zahl>0/' + KF_SCHRITTE.length + '</b></div>' +
        (T.length ? '<fieldset class="kf__themen"><legend>Worum geht es? <small>Mehrere möglich</small></legend>' +
          (gross.length ? '<div class="kf__gross">' + gross.map(thema).join('') + '</div>' : '') +
          (klein.length ? '<div class="kf__klein">' + klein.map(thema).join('') + '</div>' : '') + '</fieldset>' : '') +
        '<div class="form__grid">' +
          '<div class="field form__full"><label for="f-nachricht">Ihre Nachricht*</label><textarea id="f-nachricht" name="nachricht" required></textarea></div>' +
          '<div class="field"><label for="f-vorname">Vorname*</label><input id="f-vorname" name="vorname" autocomplete="given-name" required></div>' +
          '<div class="field"><label for="f-nachname">Nachname*</label><input id="f-nachname" name="nachname" autocomplete="family-name" required></div>' +
          '<div class="field"><label for="f-email">E-Mail*</label><input id="f-email" name="email" type="email" autocomplete="email" required></div>' +
          '<div class="field"><label for="f-telefon">Telefon</label><input id="f-telefon" name="telefon" type="tel" autocomplete="tel"></div>' +
          '<div class="field"><label for="f-plz">PLZ</label><input id="f-plz" name="plz" inputmode="numeric" autocomplete="postal-code" maxlength="4"></div>' +
          '<div class="field"><label for="f-ort">Ort</label><input id="f-ort" name="ort" autocomplete="address-level2"></div>' +
          '<div class="hp" aria-hidden="true"><label for="f-hp">Bitte leer lassen</label><input id="f-hp" name="hp_adera" tabindex="-1" autocomplete="off"></div>' +
          '<div class="check form__full"><input id="f-dsg" type="checkbox" name="datenschutz" value="ja" required><label for="f-dsg">Ich habe die <a href="datenschutz.html#kontaktformular" target="_blank" rel="noopener">Datenschutzerklärung<span class="sr"> (öffnet in neuem Fenster)</span></a> gelesen.*</label></div>' +
        '</div>' +
        '<div class="form__foot"><button class="btn" type="submit">Anfrage senden' + icon('arrow') + '</button><span class="soft">*Pflichtfelder</span></div>' +
        '<p class="form__msg" role="status" hidden></p>' +
        '<div class="kf__stempel" aria-hidden="true" hidden><b>Eingegangen</b><span data-kf-zeit></span></div>' +
      '</form></div></section>';
  }

  /* ---------- Fuss ---------- */
  function fussHaustechnik(key, co) {
    var f = co.firma, year = new Date().getFullYear(), pdf = htPdf(f), b = htOf(co, 'band');
    var melden = b.aktiv && b.ziel === 'telefon' ? String(b.melden || '').trim() : '';
    return '<footer class="ftr ftr--ht" id="fuss"><div class="wrap"><div class="ftr__grid fh' + (pdf ? ' fh--pdf' : '') + '">' +
      '<div class="fh__firma">' + brandLink(co, pageOf(key), f.name) + addr(f) + '</div>' +
      /* Runde 34, Handy: Telefon und E-Mail stehen zuoberst, darunter die Adresse; Inhalt und Angebot in zwei Spalten,
         die Unterseiten zum Aufklappen (initFussAuf, seite-haustechnik.css «Fuss am Handy») */
      '<div class="fh__kontakt"><h2 class="ftr__titel">Kontakt</h2><ul class="ftr__links"><li><a class="fh__tel" href="' + telHref(f.telefon) + '">' + esc(f.telefon) + '</a>' + (f.hinweis ? '<small>' + esc(f.hinweis) + '</small>' : '') + '</li>' +
        '<li><a href="' + esc(mailHref(f.email)) + '">' + esc(f.email) + '</a></li>' +
        (melden ? '<li><button class="fh__melden" type="button" data-ht-formular="stoerung">' + htIcon('kamera') + esc(melden) + '</button></li>' : '') + '</ul></div>' +
      '<div class="fh__inhalt"><h2 class="ftr__titel">Inhalt</h2><ul class="ftr__links">' + navItems(key, co).map(function (x) { return '<li><a href="' + x.href + '">' + esc(x.t) + '</a></li>'; }).join('') + '</ul></div>' +
      fussSeiten(key, co, '', true) +   /* R33 Unterseiten */
      (pdf ? '<div class="fh__unterlagen"><h2 class="ftr__titel">Unterlagen</h2><ul class="ftr__links"><li>' + htProfil(pdf, 'fh__profil') + '</li></ul></div>' : '') +
      '</div><div class="ftr__bottom"><span>© ' + year + ' ' + esc(f.name) + '</span>' + legalLinks() + '</div></div>' + ftrMarke() + '</footer>';
  }

  /* ---------- Laden, wenn man es braucht ---------- */
  var htLaden = {};
  function htCss() {
    if (!htLaden.css) htLaden.css = new Promise(function (ok) {
      var l = D.createElement('link');
      l.rel = 'stylesheet'; l.href = 'assets/css/ht-formulare.css';
      l.onload = l.onerror = function () { ok(); };
      D.head.appendChild(l);
    });
    return htLaden.css;
  }
  function htSkript(src, glob) {
    return new Promise(function (ok, nein) {
      if (W[glob]) { ok(W[glob]); return; }
      var s = D.createElement('script');
      s.src = src; s.async = true;
      s.onload = function () { if (W[glob]) ok(W[glob]); else nein(new Error(src)); };
      s.onerror = function () { nein(new Error(src)); };
      D.head.appendChild(s);
    });
  }
  function htLade(name) {
    if (htLaden[name]) return htLaden[name];
    var p = name === 'check'
      ? htLade('formulare').then(function () { return htSkript('assets/js/ht-check.js', 'AderaHTCheck'); })
      : Promise.all([htSkript('assets/js/ht-formulare.js', 'AderaHT'), htCss()]).then(function (r) { return r[0]; });
    htLaden[name] = p;
    p.catch(function () { if (htLaden[name] === p) htLaden[name] = null; });
    return p;
  }
  function htVorladen(name) { htLade(name).catch(function () { /* beim Klick nochmals */ }); }
  /* Was die Formulare und der Check von der Seite brauchen */
  function htCtx() {
    var co = C.haustechnik;
    return { co: co, of: function (k) { return htOf(co, k); }, vorschau: PREVIEW || DEMO, ruhig: REDUCED, esc: esc, icon: icon, htIcon: htIcon,
      tel: telHref, mail: mailHref, lines: lines, pad: pad, list: list, heute: htHeute };
  }
  /* Laden gescheitert (z.B. offline): zum Kontakt, dort steht Telefon und E-Mail */
  function htNotweg(art) {
    if (art !== 'schnupperlehre') htThema('Störung oder Reparatur');
    var k = D.getElementById('kontakt');
    if (k) k.scrollIntoView({ behavior: REDUCED ? 'auto' : 'smooth' });
  }
  /* «Anfrage stellen» im Angebot (data-thema): das Gewerk im Formular wählen */
  function htThema(v) {
    var form = D.querySelector('form[data-ht-kontakt]');
    var box = form && v ? [].filter.call(form.querySelectorAll('input[name="kf-thema"]'), function (i) { return i.value === v; })[0] : null;
    if (box && !box.checked) { box.checked = true; box.dispatchEvent(new Event('change', { bubbles: true })); }
  }
  if (PAGE === 'haustechnik') {
    D.addEventListener('click', function (e) {
      var t = e.target && e.target.closest ? e.target : null;
      if (!t) return;
      var b = t.closest('[data-ht-formular]');
      if (b) {
        e.preventDefault();
        var art = b.getAttribute('data-ht-formular');
        htLade('formulare').then(function (m) { m.oeffnen(art, { beruf: b.getAttribute('data-beruf') || '', von: b }, htCtx()); })
          .catch(function () { htNotweg(art); });
        return;
      }
      var a = t.closest('[data-thema]');
      if (a && !e.defaultPrevented) htThema(a.getAttribute('data-thema'));
    });
    /* Check: der erste Klick oder die erste Wahl lädt den Rest (ht-check.js übernimmt das Blatt) */
    var hcAn = function (e) {
      var t = e.target && e.target.closest ? e.target : null, root = t && t.closest('[data-hc]');
      if (!root || root.hasAttribute('data-hc-an')) return;
      var info = { weiter: !!t.closest('[data-hc-weiter]'), zeiger: e.type === 'click' && e.detail > 0 && !!t.closest('.hc__opt') };
      htLade('check').then(function (m) { m.an(root, htCtx(), info); }).catch(function () { /* das Blatt bleibt bei Frage 1 */ });
    };
    D.addEventListener('click', hcAn);
    D.addEventListener('change', hcAn);
    /* Kontakt: der erste Fokus lädt Prüfung, Fortschritt und Senden (ht-formulare.js) */
    var kfAn = function (e) {
      var form = e.target && e.target.closest ? e.target.closest('form[data-ht-kontakt]') : null;
      if (!form || form.hasAttribute('data-kf-an')) return;
      var senden = e.type === 'submit';
      if (senden) e.preventDefault();
      htLade('formulare').then(function (m) { m.kontakt(form, htCtx(), senden); }).catch(function () {
        if (!senden) return;
        var f = C.haustechnik.firma, msg = form.querySelector('.form__msg');
        if (msg) { msg.hidden = false; msg.className = 'form__msg is-err'; msg.innerHTML = 'Das Formular konnte nicht geladen werden. Schreiben Sie uns an <a href="' + esc(mailHref(f.email)) + '">' + esc(f.email) + '</a> oder rufen Sie an: <a href="' + telHref(f.telefon) + '">' + esc(f.telefon) + '</a>.'; }
      });
    };
    ['focusin', 'input', 'change'].forEach(function (n) { D.addEventListener(n, kfAn); });
    D.addEventListener('submit', kfAn, true);
    /* Vorladen, sobald man in die Nähe kommt (Maus darüber, Fokus) */
    var vor = function (e) {
      var t = e.target && e.target.closest ? e.target : null;
      if (!t) return;
      if (t.closest('[data-hc]')) htVorladen('check');
      else if (t.closest('[data-ht-formular], form[data-ht-kontakt]')) htVorladen('formulare');
    };
    D.addEventListener('pointerover', vor, { passive: true });
    D.addEventListener('focusin', vor);
    /* Uhr im Störungsdienst */
    W.setInterval(htTakt, 15000);
    D.addEventListener('visibilitychange', function () { if (!D.hidden) htTakt(); });
  }

  /* ======================================================================
     Seiten
     ====================================================================== */
  /* ======================================================================
     Runde 38: Haustechnik als Fotoseite (haustechnik.vollbild, aktiv: true)
     Eigene Fotos randlos über die ganze Breite, wenig Text, ruhige Bewegung. Reihenfolge: Start (Foto mit langsamer
     Fahrt), Zahlen, Bodenaufbau (klebt), Angebot (sechs Fotos, am PC 3 × 2), Störungsdienst, Bäder und Küchen (zum
     Wischen, Filme wie bisher), Kameraflug Bad (klebt), Unternehmen, Stellen, Kontakt, Fuss. Nie zwei klebende Bühnen
     hintereinander. Ohne vollbild.aktiv steht die Seite wie in Runde 37 (companyPage). Stil: assets/css/vollbild-
     haustechnik.css (alles unter main.vb-ht), Bewegung und spätes Laden: initVbHt(). Felder in content.js
     (haustechnik.vollbild): start (bild, bildGross, bildHandy, alt, text, hinweis, fokus, fokusHandy; Runde 39 film,
     filmBild, filmHandy, filmBildHandy, filmHinweis: vbFilmDaten, vbFilm), boden (aktiv,
     titel, text), angebot (zeilen: eine pro Leistung, ersatzBild, ersatzAlt), band, team, kontakt (bild, alt, hinweis;
     team auch bildGross und text), flug (text, nurTitel), jobs (text). Admin: buildHtVollbild().
     Runde 40: dazu die Flüge Technikraum und Heizung (vollbild.flugTechnikraum, vollbild.flugHeizung; Felder zeigen, text,
     nurTitel, auch vollbild.flug hat zeigen), Reihenfolge in vbHtSeite().
     ====================================================================== */
  var VB_HANDY = '(max-width: 760px) and (orientation: portrait)';
  function vbHtAn(co) { return htOf(co, 'vollbild').aktiv === true; }
  function vbHtStamm(x) { return String(x || '').replace(/-(600|900|1200|1600)\.jpg$/, ''); }
  /* Bildausschnitt «x% y%» (object-position), sonst leer */
  function vbFokus(v) { var m = /^(\d{1,3}(?:\.\d+)?)%\s+(\d{1,3}(?:\.\d+)?)%$/.exec(String(v || '').trim()); return m ? clamp(+m[1], 0, 100) + '% ' + clamp(+m[2], 0, 100) + '%' : ''; }
  function vbHinweis(o) { return String(o && o.hinweis || '').trim() || 'Foto'; }
  /* Foto aus assets/img: 600/900/1200 (mit o.gross zum selben Foto auch 1600), AVIF ausser in der Vorschau ohne Server
     (DEMO). o.handy: anderes Foto am Handy hochkant (600/900/1200), o.eager: sofort und zuerst laden (nur Start),
     o.stil: Bildausschnitt (--vb-fokus, --vb-fokus-handy). Andere Dateien (z.B. hochgeladen) stehen ohne srcset. */
  function vbHtBild(src, alt, sizes, o) {
    o = o || {};
    src = String(src || '').trim();
    if (!src) return '';
    var gross = String(o.gross || '').trim(), hd = String(o.handy || '').trim(), q = '';
    var mit1600 = /-1600\.jpg$/.test(gross) && vbHtStamm(gross) === vbHtStamm(src) && !!stufen(src, 'jpg', [600]);
    var br = mit1600 ? [600, 900, 1200, 1600] : [600, 900, 1200], basis = mit1600 ? gross : src;
    if (hd) {
      if (stufen(hd, 'jpg', [600])) {
        if (!DEMO) q += '<source media="' + VB_HANDY + '" type="image/avif" srcset="' + stufen(hd, 'avif', [600, 900, 1200]) + '" sizes="100vw">';
        q += '<source media="' + VB_HANDY + '" srcset="' + stufen(hd, 'jpg', [600, 900, 1200]) + '" sizes="100vw">';
      } else q += '<source media="' + VB_HANDY + '" srcset="' + esc(hd) + '">';
    }
    var a = ' alt="' + esc(alt || '') + '"' + (o.eager ? ' fetchpriority="high"' : ' loading="lazy"') + ' decoding="async" draggable="false"' +
      (o.stil ? ' style="' + esc(o.stil) + '"' : '');
    var img;
    if (stufen(basis, 'jpg', [600])) {
      if (!DEMO) q += '<source type="image/avif" srcset="' + stufen(basis, 'avif', br) + '" sizes="' + sizes + '">';
      img = '<img src="' + esc(vbHtStamm(basis)) + '-1200.jpg" srcset="' + stufen(basis, 'jpg', br) + '" sizes="' + sizes + '"' + a + '>';
    } else img = '<img src="' + esc(src) + '"' + (standSet(src) ? ' srcset="' + standSet(src) + '" sizes="' + sizes + '"' : '') + a + '>';
    return '<picture>' + q + img + '</picture>';
  }
  function vbFokusStil(o) {
    var fk = vbFokus(o && o.fokus), fh = vbFokus(o && o.fokusHandy);
    return (fk ? '--vb-fokus:' + fk + ';' : '') + (fh ? '--vb-fokus-handy:' + fh + ';' : '');
  }
  /* Runde 39: Film über einem Standbild (Fotoseite Haustechnik: Start, vollbild.start; Immobilien Vollbild: das grosse
     Foto eines Projekts bei den Referenzen, vollbild.referenzen.bilder[i]). Felder: film (Computer, 16:9), filmBild (sein
     erstes Bild), filmHandy und filmBildHandy (am Handy hochkant, nur zusammen), filmHinweis (leer: «Visualisierung auf
     Basis eigener Fotos»). Mit Film steht statt des Fotos das erste Bild des Films, schon mit dem Hinweis des Films; der
     Film liegt darüber und erscheint erst, wenn er läuft (vbFilm): nichts springt. Ohne Film (Bewegung reduzieren,
     Datensparen, langsames Netz, Admin, kein MP4) steht das Foto mit seinem eigenen Hinweis. */
  function vbFilmDaten(o) {
    var q = String(o && o.film || '').trim(), b = String(o && o.filmBild || '').trim();
    if (!q || !b || PREVIEW || !filmeErlaubt()) return null;
    var qh = String(o.filmHandy || '').trim(), bh = String(o.filmBildHandy || '').trim();
    if (!qh || !bh) qh = bh = '';   /* ohne beides am Handy der Film für den Computer, mittig zugeschnitten */
    return { film: q, bild: b, filmHandy: qh, bildHandy: bh, hinweis: String(o.filmHinweis || '').trim() || 'Visualisierung auf Basis eigener Fotos' };
  }
  function vbFilmAttr(F, schleife) {
    return ' data-vb-film="' + esc(F.film) + '"' + (F.filmHandy ? ' data-vb-film-handy="' + esc(F.filmHandy) + '"' : '') + (schleife ? ' data-vb-schleife' : '');
  }
  /* Lädt erst nach dem Laden der Seite und wenn er höchstens einen Bildschirm entfernt ist, läuft nur, solange er zu sehen
     ist: mit data-vb-schleife immer wieder (die Fahrt hin und zurück, ohne Schnitt), sonst einmal, dann bleibt sein letztes
     Bild. Am Handy hochkant (VB_HANDY) der Film fürs Handy; dreht man das Gerät, kommt der andere Film (darunter steht
     schon sein erstes Bild). Lehnt der Browser das Abspielen ab, fehlt die Datei oder schaltet man «Bewegung reduzieren»
     ein, bleibt das Standbild. Läuft noch das Intro (feinschliff.js, Klasse fs-intro-an an <html>, höchstens 1.25 s),
     wartet der Film, bis es weg ist: Er lädt schon, beginnt aber erst, wenn man ihn sieht. */
  function vbFilm(box) {
    var quer = box.getAttribute('data-vb-film') || '', hoch = box.getAttribute('data-vb-film-handy') || quer;
    if (!quer || box._vbFilm) return;
    box._vbFilm = true;
    var mq = W.matchMedia ? W.matchMedia(VB_HANDY) : null, schleife = box.hasAttribute('data-vb-schleife');
    var io = 'IntersectionObserver' in W, nah = !io, sichtbar = !io, geladen = D.readyState === 'complete', aus = false, v = null;
    var warten = false;
    function quelle() { return mq && mq.matches ? hoch : grossFilm(quer); }
    function aufgeben() { aus = true; filmWeg(v); v = null; }
    function intro() {
      var R = D.documentElement;
      if (!R.classList.contains('fs-intro-an') || !W.MutationObserver) return false;
      if (!warten) {
        warten = true;
        var mo = new MutationObserver(function () { if (!R.classList.contains('fs-intro-an')) { mo.disconnect(); warten = false; pruefen(); } });
        mo.observe(R, { attributes: true, attributeFilter: ['class'] });
        offs.push(function () { mo.disconnect(); });
      }
      return true;
    }
    function laden() {
      var el = v = filmEl('vb-film', quelle(), '', schleife, 'auto');
      on(el, 'playing', function () { nachBild(el, function () { if (el === v) el.classList.add('is-an'); }); });
      on(el, 'error', function () { if (el === v) aufgeben(); });
      box.appendChild(el);
    }
    function pruefen() {
      if (aus || !geladen || !(nah || sichtbar)) return;
      if (!v) laden();
      if (sichtbar) { if (v.paused && !v.ended && !intro()) abspielen(v, aufgeben); }
      else if (!v.paused) v.pause();
    }
    if (io) {
      var ioNah = new IntersectionObserver(function (en) { nah = en[en.length - 1].isIntersecting; pruefen(); }, { rootMargin: '100% 0px' });
      var ioDa = new IntersectionObserver(function (en) { sichtbar = en[en.length - 1].isIntersecting; pruefen(); });
      ioNah.observe(box);
      ioDa.observe(box);
      offs.push(function () { ioNah.disconnect(); ioDa.disconnect(); });
    }
    if (!geladen) on(W, 'load', function () { geladen = true; pruefen(); });
    if (mq && mq.addEventListener) on(mq, 'change', function () {
      if (aus || !v || quelle() === v.getAttribute('src')) return;
      v.classList.remove('is-an');
      v.src = quelle();
      v.load();
      pruefen();
    });
    ruhigAn(aufgeben);
    offs.push(aufgeben);
    pruefen();
  }
  /* Runde 39: Zahl und Einheit bleiben auf einer Zeile («10 bis 15 cm», «35 °C», «70 mm») */
  function vbEinheit(html) { return String(html).replace(/(\d) (mm|cm|m|m²|m³|°C|kW|l\/s|l|h|%)(?![\wäöü])/g, '$1\u00a0$2'); }
  /* Titel mit Kommas (z.B. «Heizung, Lüftung, Sanitär.») steht Teil für Teil auf einer eigenen Zeile */
  /* Runde 41: jede Zeile in einer eigenen Maske (vb-z, innen vb-zi), für den Auftritt beim Laden (initVbHt, vbAuftritt) */
  function vbZeilen(t) {
    var teile = String(t || '').split(/,\s+/);
    var z = function (x) { return '<span class="vb-z"><span class="vb-zi">' + x + '</span></span>'; };
    return teile.length > 1 ? teile.map(function (x, i) { return z(esc(x) + (i < teile.length - 1 ? ',' : '')); }).join(' ') : z(esc(t));
  }

  /* Start: eigenes Foto über die ganze Breite unter der Kopfzeile, langsame Fahrt (Ken Burns, nur solange zu sehen),
     unten links Titel, eine Zeile, die Knöpfe und der Link zum Heizungsersatz-Check. Runde 39: Die Zeile «Störungsdienst»
     (firma.hinweis) nur mit start.dienst: true, sonst stünde er dreimal im ersten Bildschirm (Kopf, Telefon-Knopf, Zeile).
     Runde 39: mit start.film statt der Fahrt der Film über der Armierung (vbFilmDaten, vbFilm): einmal, dann bleibt sein
     letztes Bild. Standbild und Film liegen mittig (kein Bildausschnitt), damit sie genau übereinander passen. */
  function vbHtStart(co, V) {
    var h = co.hero || {}, f = co.firma || {}, S = V.start || {}, b = String(S.bild || '').trim(), F = b ? vbFilmDaten(S) : null;
    var dienst = S.dienst === true ? String(f.hinweis || '').trim() : '', band = htOf(co, 'band');
    var dienstZiel = band.aktiv && band.ziel === 'telefon' ? '#band' : telHref(f.telefon);
    var bild = !b ? '' : F ? '<div class="vb-start__bild"' + vbFilmAttr(F, false) + '>' + vbHtBild(F.bild, S.alt, '100vw', { handy: F.bildHandy, eager: true }) + '</div>'
      : '<div class="vb-start__bild">' + vbHtBild(b, S.alt, '100vw', { gross: S.bildGross, handy: S.bildHandy, eager: true, stil: vbFokusStil(S) }) + '</div>';
    return '<section class="vb-start' + (F ? ' vb-start--film' : '') + '" id="start" aria-labelledby="vb-start-t" data-vb-bewegung data-ruhig>' +
      bild +
      '<div class="vb-start__text">' +
        '<h1 id="vb-start-t">' + vbZeilen(h.titel) + '</h1>' +
        (String(S.text || '').trim() ? '<p class="vb-start__lead">' + esc(S.text) + '</p>' : '') +
        heroBtns(h, f) +
        (dienst ? '<p class="vb-start__dienst"><a href="' + esc(dienstZiel) + '"><span class="pulse" aria-hidden="true"></span>' + esc(dienst) + '</a></p>' : '') +
        heroCheckLink(co, h) +
      '</div>' +
      (b ? '<span class="vb-tag vb-tag--oben">' + esc(F ? F.hinweis : vbHinweis(S)) + '</span>' : '') +
    '</section>';
  }

  /* Zahlen: vier grosse Zahlen, darunter knapp, was sie zählen; Stand und Hinweis in einer Zeile */
  function vbHtZahlen(co) {
    var Z = co.zahlen || {};
    var items = list(Z.liste).filter(function (x) { return String(x.wert || '').trim(); });
    if (!Z.aktiv || !items.length) return '';
    var fuss = [String(Z.kicker || '').trim(), String(Z.hinweis || '').trim()].filter(Boolean).join(' · ');
    return '<section class="vb-zahlen" id="zahlen" aria-labelledby="vb-zahlen-t" data-ruhig><div class="wrap">' +
      '<h2 class="sr" id="vb-zahlen-t">' + esc(String(Z.titel || '').trim() || 'Zahlen') + '</h2>' +
      '<ul class="zahlen__liste vb-zahlen__liste">' + items.map(function (x) {
        var w = String(x.wert).trim();
        return '<li class="vb-zahl"><p class="vb-zahl__wert"><span aria-hidden="true" data-zahl="' + esc(w) + '">' + esc(w) + '</span><span class="sr">' + esc(w) + '</span></p>' +
          (x.titel ? '<p class="vb-zahl__titel">' + esc(x.titel) + '</p>' : '') + (x.text ? '<p class="vb-zahl__text">' + esc(x.text) + '</p>' : '') + '</li>';
      }).join('') + '</ul>' +
      (fuss ? '<p class="vb-zahlen__fuss">' + esc(fuss) + '</p>' : '') + '</div></section>';
  }

  /* Bodenaufbau als eigener Abschnitt (gleiche Teile wie heroSchichten, initSchichten macht die Bewegung): ohne Planrahmen,
     Zonen, Plankopf und «Scrollen», auf dunklem Grund. Die Lagen laden erst in der Nähe (spaet), die echten Schnitte
     ebenso (data-vb-schnitt, initVbHt). Der Hinweis steht beim Titel. */
  /* Runde 40: Auf der Fotoseite ist der Boden grösser als im Startbereich (SCH_SIZES): gemessen erscheint die Schicht am
     Handy und Tablet bis 78vw, am PC bis 37vw breit. So nimmt ein Handy mit doppelter Dichte die 600er-Fassung (vorher die
     400er für 600 Bildpunkte). */
  var VB_SCH_SIZES = '(max-width: 1099px) 74vw, 36vw';
  function vbHtBoden(co, V) {
    var h = co.hero || {}, S = schichtenOf(h), B = V.boden || {};
    if (!S || B.aktiv === false) return '';
    var L = S.liste, echt = S.s.echt === true, hw = String(S.s.hinweis || '').trim();
    var titel = String(B.titel || '').trim() || String(S.s.planname || '').trim() || 'Bodenaufbau';
    var lagen = L.map(function (x) {
      var a = schichtArt(x);
      return '<div class="sch__lage" data-art="' + a + '"><div class="sch__f sch__oben">' + schichtBild(String(x.bild).trim()) + '</div>' +
        schnittFlaeche(a, echt, true, '<i class="sch__anker"></i>') + schnittFlaeche(a, echt, false, '') + '</div>';
    }).join('').replace(/ data-schnitt(-klein)?="/g, ' data-vb-schnitt$1="').split('sizes="' + SCH_SIZES + '"').join('sizes="' + VB_SCH_SIZES + '"');
    var leg = L.map(function (x, i) {
      return '<li class="sch__marke"><b>' + pad(i + 1) + '</b><span><strong>' + esc(x.titel || '') + '</strong>' +
        (String(x.text || '').trim() ? '<em>' + vbEinheit(esc(x.text)) + '</em>' : '') + '</span></li>';
    }).join('');
    return '<section class="sch vb-boden' + (echt ? ' sch--echt' : '') + '" id="bodenaufbau" aria-labelledby="vb-boden-t" data-sch data-ton="anthrazit" data-ruhig data-vb-nah>' +
      '<div class="sch__buehne">' +
        '<div class="sch__text">' + (hw ? '<p class="sch__hinweis">' + esc(hw) + '</p>' : '') +
          '<div class="sch__box"><h2 id="vb-boden-t">' + esc(titel) + '</h2>' + (String(B.text || '').trim() ? '<p class="lead">' + esc(B.text) + '</p>' : '') + '</div></div>' +
        '<div class="sch__szene" aria-hidden="true"><div class="sch__kamera"><div class="sch__schatten"></div>' + spaet(lagen) + '</div></div>' +
        '<svg class="sch__linien" aria-hidden="true"></svg>' +
        '<ol class="sch__legende" aria-label="' + esc(S.s.planname || 'Bodenaufbau') + ', von oben nach unten"' + (hw ? ' data-hinweis="' + esc(hw) + '"' : '') + '>' + leg + '</ol>' +
        '<div class="sch__nummern" aria-hidden="true">' + L.map(function (x, i) { return '<span>' + pad(i + 1) + '</span>'; }).join('') + '</div>' +
      '</div></section>';
  }

  /* Angebot: sechs Fotos randlos (PC 3 × 2, Handy untereinander), je Titel, eine Zeile (vollbild.angebot.zeilen, sonst der
     erste Satz), Link zur Unterseite (ganze Fläche) und «Anfrage» (wählt im Kontakt das Thema). Ohne Foto (Planung):
     angebot.ersatzBild. «Foto» nur bei Fotos (sonst der Hinweis der Leistung). */
  /* Runde 40: Die Kachel ist am Handy höher (5:6) und am Tablet fast quadratisch, die Fotos sind 3:2 und füllen sie
     (object-fit: cover): Das Foto erscheint dort 1.8- und 1.4-mal so breit wie die Kachel. Ohne das nahm ein Handy die
     900er-Fassung für 1400 Bildpunkte (unscharf). */
  var VB_KACHEL_SIZES = '(max-width: 760px) 180vw, (max-width: 1100px) 70vw, 34vw';
  function vbHtAngebot(co, V) {
    var L = co.leistungen || {}, A = V.angebot || {};
    var items = list(L.liste).filter(function (x) { return String(x.titel || '').trim(); });
    if (!items.length) return '';
    var zeilen = String(A.zeilen || '').split(/\r?\n/).map(function (x) { return x.trim(); }), ersatz = String(A.ersatzBild || '').trim();
    var kacheln = items.map(function (x, i) {
      var bild = String(x.bild || '').trim(), alt = x.alt || '', tag = bild ? String(x.hinweis || '').trim() || 'Foto' : 'Foto', plan = false;
      /* Runde 39: Hinweis zum Ersatzbild; ein gezeichneter Plan steht dunkel wie im CAD am Bildschirm (ersatzPlan) */
      if (!bild && ersatz) { bild = ersatz; alt = String(A.ersatzAlt || '').trim(); tag = String(A.ersatzHinweis || '').trim() || 'Foto'; plan = A.ersatzPlan === true; }
      var s = seiteZuKarte(co, x), href = seiteAn(s) ? seiteHref('haustechnik', s.slug) : '';
      var zeile = zeilen[i] || satzTeile(x.text)[0], t = esc(x.titel);
      return '<li class="vb-kachel' + (bild ? '' : ' vb-kachel--ohne') + (plan ? ' vb-kachel--plan' : '') + '">' +
        (bild ? '<div class="vb-kachel__bild">' + vbHtBild(bild, alt, VB_KACHEL_SIZES, { stil: vbFokusStil(x) }) +
          '<span class="vb-tag">' + esc(tag) + '</span></div>' : '') +
        '<div class="vb-kachel__text"><h3>' + (href ? '<a class="vb-kachel__link" href="' + esc(href) + '" data-us-seite="' + esc(s.slug) + '">' + t + icon('arrow') + '</a>' : t) + '</h3>' +
          (zeile ? '<p>' + esc(zeile) + '</p>' : '') +
          (x.thema ? '<a class="vb-kachel__anfrage" href="#formular" data-thema="' + esc(x.thema) + '">Anfrage<span class="sr"> zu ' + t + '</span></a>' : '') + '</div></li>';
    }).join('');
    return '<section class="vb-angebot" id="angebot" aria-labelledby="vb-angebot-t" data-ruhig data-vb-nah>' +
      '<div class="wrap vb-kopf"><h2 id="vb-angebot-t">' + esc(L.titel || 'Angebot') + '</h2></div>' +
      '<ul class="vb-kacheln">' + kacheln + '</ul></section>';
  }

  /* Störungsdienst: dunkle Fläche mit der Nummer gross, daneben das Foto des Heizraums (am PC mit leichter Parallaxe).
     Knöpfe Anrufen, «Störung melden» und «Wartung anmelden» (ht-formulare.js), keine Uhr. */
  function vbHtBand(co, V) {
    var b = htOf(co, 'band'), f = co.firma || {}, B = V.band || {};
    if (!b.aktiv) return '';
    if (b.ziel !== 'telefon') return bandHaustechnik(co);
    var T = function (k) { return String(b[k] || '').trim(); }, melden = T('melden'), wartung = T('wartung'), sofort = T('sofort');
    var bild = String(B.bild || '').trim();
    return '<section class="vb-band' + (bild ? ' vb-band--bild' : '') + '" id="band" aria-labelledby="vb-band-t" data-ton="anthrazit" data-ruhig data-vb-nah>' +
      '<div class="vb-band__text">' +
        (T('kicker') ? '<p class="vb-marke"><span class="pulse" aria-hidden="true"></span>' + esc(T('kicker')) + '</p>' : '') +
        '<h2 id="vb-band-t">' + esc(b.titel) + '</h2>' +
        '<p class="vb-band__nr"><a class="vb-band__tel" href="' + telHref(f.telefon) + '">' + esc(f.telefon) + '</a></p>' +
        (sofort ? '<p class="vb-band__sofort">' + esc(sofort) + '</p>' : '') +
        '<div class="vb-band__wege"><a class="btn" href="' + telHref(f.telefon) + '">' + icon('phone') + esc(b.button || 'Anrufen') + '</a>' +
          (melden ? '<button class="btn btn--ghost" type="button" data-ht-formular="stoerung">' + htIcon('kamera') + esc(melden) + '</button>' : '') +
          (wartung ? '<button class="btn btn--ghost" type="button" data-ht-formular="wartung">' + icon('service') + esc(wartung) + '</button>' : '') + '</div>' +
      '</div>' +
      (bild ? '<div class="vb-band__bild"><div class="vb-par" data-vb-par>' + vbHtBild(bild, B.alt, '(max-width: 760px) 100vw, 50vw', { stil: vbFokusStil(B) }) + '</div>' +
        '<span class="vb-tag">' + esc(vbHinweis(B)) + '</span></div>' : '') +
    '</section>';
  }

  /* Bäder und Küchen: dieselben Fotos und Filme wie bisher (initGallery, initKartenfilme, Grossansicht), aber randlos und
     so hoch wie der Bildschirm: am PC drei nebeneinander, am Handy eines. Titel und Zeile liegen oben auf dem Foto. */
  function vbHtProjekte(co) {
    var P = co.projekte || {}, items = list(P.liste).filter(function (x) { return x.bild; });
    if (!P.aktiv || !items.length) return '';
    var sizes = '(max-width: 760px) 115vw, 45vw', text = satzTeile(String(P.text || '').split('\n')[0])[0];
    return '<section class="hs hs--wisch vb-bad" id="projekte" aria-labelledby="vb-bad-t" data-ruhig><div class="hs__sticky">' +
      '<div class="vb-bad__kopf"><h2 id="vb-bad-t">' + esc(P.titel) + '</h2>' + (text ? '<p>' + esc(text) + '</p>' : '') + '</div>' +
      '<div class="hs__row" tabindex="0" role="region" aria-label="' + esc(P.titel || 'Projektfotos') + '">' + items.map(function (x, i) {
        var note = String(x.hinweis || '').trim() || 'Foto', film = String(x.film || '').trim();
        var alt = x.alt && x.alt !== x.titel ? x.alt : '', fb = film ? String(x.filmBild || '').trim() : '';
        return '<figure class="hs__fig"' + (film ? ' data-film="' + esc(film) + '" data-text-film="' + esc(String(x.filmHinweis || '').trim() || 'Visualisierung') + '"' +
          (fb ? ' data-film-bild="' + esc(fb) + '"' : '') : '') + '>' +
          '<button type="button" class="hs__item" data-lb="' + i + '">' + pic(x.bild, alt, sizes) + '<span class="sr">' + esc(x.titel ? x.titel + ' vergrössern' : 'Foto vergrössern') + '</span></button>' +
          '<figcaption class="hs__unter"><span>' + esc(x.titel) + '</span><small class="hs__marke">' + esc(note) + '</small>' + projektRef(x) + '</figcaption></figure>';
      }).join('') + '</div>' +
      '<div class="hs__fuss"><div class="hs__bar" aria-hidden="true"><span></span></div>' +
      '<div class="hs__nav"><button type="button" data-hs="-1" aria-label="Zurück">' + icon('left') + '</button><button type="button" data-hs="1" aria-label="Weiter">' + icon('right') + '</button></div></div>' +
      '</div></section>';
  }

  /* Kameraflüge der Fotoseite wie bisher (rundgang), Texte kürzer: eine Zeile unter dem Titel (F.text) und bei nurTitel
     nur die Titel der Schritte. Ohne Kicker. R: der Flug aus dem Inhalt, F: seine Einstellungen auf der Fotoseite, id: der
     Abschnitt (wie im Admin). Runde 40: drei Flüge (VB_FLUEGE): Bad (flugBad, vollbild.flug), Technikraum (flug,
     vollbild.flugTechnikraum) und Heizung (flugHeizung, vollbild.flugHeizung). F.zeigen sagt, ob der Flug auf der Fotoseite
     steht; fehlt das Feld, gilt wie bisher «aufStart» des Flugs. «aufStart: false» gilt so nur für die Seite ohne Fotoseite
     (Runde 37), auf den Unterseiten steht der Flug ohnehin (seiten[i].flug). */
  var VB_FLUEGE = { bad: ['flugBad', 'flug', 'kameraflug-bad'], technikraum: ['flug', 'flugTechnikraum', 'technikraum'], heizung: ['flugHeizung', 'flugHeizung', 'kameraflug-heizung'] };
  function vbHtFlug(co, V, wer) {
    var w = VB_FLUEGE[wer], R = w && co[w[0]], F = (w && V[w[1]]) || {};
    if (!R || typeof R !== 'object') return '';
    if (F.zeigen !== undefined ? F.zeigen !== true : !aufStart(R)) return '';
    var R2 = {}, k;
    for (k in R) if (Object.prototype.hasOwnProperty.call(R, k)) R2[k] = R[k];
    R2.kicker = '';
    R2.ton = 'anthrazit';   /* wie Bodenaufbau, Störungsdienst und Fotos: ein dunkler Ton auf der ganzen Seite */
    R2.aufStart = true;     /* hier entscheidet F.zeigen (oben) */
    if (F.text !== undefined) R2.text = String(F.text || '').trim();
    if (F.nurTitel !== false) R2.schritte = list(R.schritte).map(function (s) { return { titel: s.titel, bei: s.bei }; });
    return rundgang(co, R2, w[2]);
  }

  /* Unternehmen: eigenes Foto über die ganze Breite, darauf der Titel, ein Satz und die Zeichen suissetec und Lehrbetrieb.
     Runde 39: mit team.format «seite» steht das Foto (auch hochkant) neben dem Text auf hellem Grund, am Handy darüber;
     die Zeichen stehen dann ohne Kasten mit einer kurzen Zeile darunter. */
  function vbHtTeam(co, V) {
    var T = co.team || {}, B = V.team || {};
    if (!T.aktiv) return '';
    var bild = String(B.bild || '').trim(), text = String(B.text || '').trim() || String(T.text || '').trim();
    if (bild && B.format === 'seite') {
      var zeichen = co.logos ? '<ul class="vb-team__zeichen" role="list">' +
        '<li><img src="assets/img/logo-suissetec.svg" alt="" width="200" height="30"><span>Mitglied bei suissetec</span></li>' +
        '<li><img src="assets/img/vignette-lehrbetrieb.svg" alt="" width="54" height="54"><span>Lehrbetrieb</span></li></ul>' : '';
      return '<section class="vb-team vb-team--seite" id="unternehmen" aria-labelledby="vb-team-t" data-ruhig data-vb-nah><div class="wrap vb-team__innen">' +
        '<div class="vb-team__text"><h2 id="vb-team-t">' + esc(T.titel) + '</h2>' + (text ? '<p>' + esc(text) + '</p>' : '') + zeichen + '</div>' +
        '<figure class="vb-team__foto">' + vbHtBild(bild, B.alt, '(max-width: 760px) 100vw, min(44vw, 720px)', { gross: B.bildGross, stil: vbFokusStil(B) }) +
          '<span class="vb-tag">' + esc(vbHinweis(B)) + '</span></figure></div></section>';
    }
    var logos = co.logos ? '<p class="vb-team__logos"><img src="assets/img/logo-suissetec.svg" alt="Mitglied bei suissetec" width="200" height="30">' +   /* Seitenverhältnis wie das SVG (6.67 : 1) */
      '<img src="assets/img/vignette-lehrbetrieb.svg" alt="Lehrbetrieb" width="54" height="54"></p>' : '';
    return '<section class="vb-team' + (bild ? ' vb-team--bild' : '') + '" id="unternehmen" aria-labelledby="vb-team-t" data-ruhig data-vb-nah>' +
      (bild ? '<div class="vb-team__bild"><div class="vb-par" data-vb-par>' + vbHtBild(bild, B.alt, '100vw', { gross: B.bildGross, stil: vbFokusStil(B) }) + '</div></div>' : '') +
      '<div class="vb-team__text"><h2 id="vb-team-t">' + esc(T.titel) + '</h2>' + (text ? '<p>' + esc(text) + '</p>' : '') + logos + '</div>' +
      (bild ? '<span class="vb-tag vb-tag--oben">' + esc(vbHinweis(B)) + '</span>' : '') +
    '</section>';
  }

  /* Stellen: Titel, ein Satz, die drei Lehrberufe als schlichte Liste (öffnet «Schnupperlehre» mit dem Beruf), Knöpfe */
  function vbHtJobs(co, V) {
    var J = htOf(co, 'jobs'), f = co.firma || {}, B = V.jobs || {};
    if (!J.aktiv) return '';
    var L = list(J.liste), lehre = L.filter(function (x) { return /lehr|schnupper/i.test(String(x.art || '') + ' ' + String(x.titel || '')); })[0] || null;
    var rest = L.filter(function (x) { return x !== lehre && String(x.titel || '').trim(); }), berufe = lines(J.berufe);
    var knopf = String(J.schnupper || '').trim() || 'Schnupperlehre anfragen', text = String(B.text || '').trim();
    return '<section class="vb-jobs" id="jobs" aria-labelledby="vb-jobs-t" data-ruhig><div class="wrap vb-jobs__innen">' +
      '<div class="vb-jobs__kopf"><h2 id="vb-jobs-t">' + nummerZusammen(esc(J.titel)) + '</h2>' + (text ? '<p>' + nummerZusammen(esc(text)) + '</p>' : '') + '</div>' +
      '<div class="vb-jobs__teil"><div class="vb-jobs__liste">' +   /* Runde 39: Lehrberufe und Spontanbewerbung untereinander */
        (berufe.length ? '<ul class="vb-jobs__berufe" aria-label="Lehrberufe">' + berufe.map(function (b) {
          return '<li><button type="button" class="vb-jobs__beruf" data-ht-formular="schnupperlehre" data-beruf="' + esc(b) + '"><span class="sr">Schnupperlehre anfragen: </span>' +
            '<span>' + esc(b) + '</span>' + icon('arrow') + '</button></li>';
        }).join('') + '</ul>' : '') +
        (rest.length ? '<ul class="vb-jobs__weitere">' + rest.map(function (x) {
          return '<li>' + (x.art ? '<small>' + esc(x.art) + '</small>' : '') + '<a class="arrow-link" href="' + esc(mailHref(f.email, 'Bewerbung: ' + x.titel)) + '">' + esc(x.titel) + icon('arrow') + '</a></li>';
        }).join('') + '</ul>' : '') + '</div>' +
        '<div class="btns"><button class="btn" type="button" data-ht-formular="schnupperlehre">' + esc(knopf) + icon('arrow') + '</button>' +
          '<a class="vb-jobs__mail" href="' + esc(mailHref(f.email, 'Bewerbung: ' + (lehre ? lehre.titel : 'Lehrstelle'))) + '">' + icon('mail') + 'Bewerbung per E-Mail</a></div>' +   /* Runde 39: Link statt zweitem Knopf */
      '</div></div></section>';
  }

  /* Kontakt: das bisherige Formular (kontaktHaustechnik, Felder und Prüfung unverändert) auf einer hellen Fläche über
     einem eigenen Foto; ohne Plankopf, Leitung und Stempel (vollbild-haustechnik.css). */
  var VB_KONTAKT = '<section class="sec sec--soft" id="kontakt">';
  function vbHtKontakt(key, co, V) {
    var B = V.kontakt || {}, bild = String(B.bild || '').trim(), html = kontaktHaustechnik(key, co);
    if (html.indexOf(VB_KONTAKT) !== 0) return html;
    /* Runde 40: am PC liegt das Foto über die ganze Breite (60vw nahm dort die 900er-Fassung) */
    var fig = bild ? '<div class="vb-kontakt__bild">' + spaet(vbHtBild(bild, B.alt, '100vw', { stil: vbFokusStil(B) })) +
      '<span class="vb-tag vb-tag--oben">' + esc(vbHinweis(B)) + '</span></div>' : '';
    return '<section class="sec sec--soft vb-kontakt' + (bild ? ' vb-kontakt--bild' : '') + '" id="kontakt" data-ruhig' + (bild ? ' data-vb-nah' : '') + '>' + fig + html.slice(VB_KONTAKT.length);
  }

  /* Fuss: nur diese Firma, ohne Planzellen: Name und Adresse, Telefon, E-Mail, «Störung melden», die Unterseiten,
     Impressum und Datenschutz */
  function vbHtFuss(key, co) {
    var f = co.firma, year = new Date().getFullYear(), b = htOf(co, 'band');
    var melden = b.aktiv && b.ziel === 'telefon' ? String(b.melden || '').trim() : '';
    return '<footer class="ftr vb-fuss" id="fuss"><div class="wrap"><div class="vb-fuss__oben">' +
      '<div class="vb-fuss__firma">' + brandLink(co, pageOf(key), f.name) + addr(f) + '</div>' +
      '<div class="vb-fuss__spalte"><h2 class="ftr__titel">Kontakt</h2><ul class="ftr__links"><li><a href="' + telHref(f.telefon) + '">' + esc(f.telefon) + '</a>' +
        (f.hinweis ? '<small>' + esc(f.hinweis) + '</small>' : '') + '</li><li><a href="' + esc(mailHref(f.email)) + '">' + esc(f.email) + '</a></li>' +
        (melden ? '<li><button class="fh__melden" type="button" data-ht-formular="stoerung">' + htIcon('kamera') + esc(melden) + '</button></li>' : '') + '</ul></div>' +
      fussSeiten(key, co, 'vb-fuss__spalte', false) +
      '</div><div class="ftr__bottom"><span>© ' + year + ' ' + esc(f.name) + '</span>' + legalLinks() + '</div></div></footer>';
  }

  /* Töne (data-ton): hell (papier), dunkel (anthrazit) für Bodenaufbau und Störungsdienst (im Markup), die Fotos «Bäder und
     Küchen» und den Flug (vbHtFlug). Unter den Fotos (Start, Unternehmen, Kontakt) bleibt der helle Ton. */
  var VB_TON = { start: 'papier', zahlen: 'papier', angebot: 'papier', projekte: 'anthrazit', unternehmen: 'papier', jobs: 'papier', kontakt: 'papier' };
  /* Runde 40: Reihenfolge Start, Zahlen, Bodenaufbau (klebt), Angebot, Flug Technikraum, Störungsdienst, Bäder und Küchen,
     Flug Bad, Unternehmen, Stellen, Flug Heizung, Kontakt. Der Flug Technikraum endet im Technikraum mit dem Schild von
     Adera, darum danach der Störungsdienst und nicht «Unternehmen» (dasselbe Foto); der Flug Heizung steht nicht gleich
     nach dem Angebot (sein Technikraum ist das Foto «Service und Wartung») und endet in einer fertigen Wohnung vor dem
     Kontakt. Wie bei Immobilien (immoSeite): Ein Flug, der an eine andere klebende Bühne stösst (Bodenaufbau oder ein
     Flug, z.B. wenn ein Abschnitt dazwischen ausgeschaltet ist), fällt weg, ebenso jeder nach dem vierten. */
  function vbHtSeite(key, co) {
    var V = htOf(co, 'vollbild');
    var flug = function (wer) { return { h: vbHtFlug(co, V, wer), flug: true, klebt: true }; };
    var T = [{ h: vbHtStart(co, V) }, { h: vbHtZahlen(co) }, { h: vbHtBoden(co, V), klebt: true }, { h: vbHtAngebot(co, V) },
      flug('technikraum'), { h: vbHtBand(co, V) }, { h: vbHtProjekte(co) }, flug('bad'), { h: vbHtTeam(co, V) }, { h: vbHtJobs(co, V) },
      flug('heizung'), { h: vbHtKontakt(key, co, V) }].filter(function (t) { return t.h; });
    var raus = [], letzte = null, n = 0;
    T.forEach(function (t, i) {
      if (t.flug) {
        var j = i + 1;
        while (T[j] && T[j].flug) j++;
        if ((letzte && letzte.klebt) || (T[j] && T[j].klebt) || n >= 4) return;
        n++;
      }
      raus.push(t);
      letzte = t;
    });
    return htToene(header(key, co) + '<main id="inhalt" class="vb-ht">' + raus.map(function (t) { return t.h; }).join('') + '</main>' +
      vbHtFuss(key, co), VB_TON);
  }

  /* Bewegung und spätes Laden der Fotoseite. Ruhig (Bewegung reduzieren, Datensparen, Vorschau im Admin): keine Fahrt,
     keine Parallaxe (Klasse vb-ruhig an <html>). Die Fahrt im Start läuft nur, solange er zu sehen ist (vb-an). */
  /* Runde 41: Auftritt des Starts, nur beim ersten Aufbau der Seite. Die Zeilen des Titels steigen nacheinander aus ihrer
     Maske, danach Text und Knöpfe (vollbild-haustechnik.css, vb-start--auf und is-los). Ob das Intro läuft (feinschliff.js,
     html.fs-intro-an), steht erst nach dem Laden der Skripte fest (DOMContentLoaded): mit Intro beginnt es, während das
     Planblatt weggeht, sonst gleich. Danach fallen die Klassen weg, der Titel steht wie ohne Auftritt. Der Hinweis im Foto
     bleibt immer stehen. Nicht bei «Bewegung reduzieren», Datensparen und im Admin (ruhig in initVbHt). */
  var vbAuftrittGewesen = false;
  function vbAuftritt(main) {
    var st = main.querySelector('.vb-start');
    if (vbAuftrittGewesen || !st || !st.querySelector('.vb-z') || W.scrollY > 40) return;
    vbAuftrittGewesen = true;
    st.classList.add('vb-start--auf');
    var t0 = 0, t1 = 0, t2 = 0, lief = false;
    function los() {
      if (lief) return;
      lief = true;
      clearTimeout(t0);
      t1 = setTimeout(function () {
        st.classList.add('is-los');
        t2 = setTimeout(function () { st.classList.remove('vb-start--auf', 'is-los'); }, 2200);
      }, D.documentElement.classList.contains('fs-intro-an') ? 760 : 90);
    }
    if (D.readyState === 'loading' || D.readyState === 'interactive') {
      D.addEventListener('DOMContentLoaded', los, { once: true });
      t0 = setTimeout(los, 3000);   /* Sicherheitsnetz: der Titel kommt auch, wenn DOMContentLoaded schon vorbei war */
    } else los();
    offs.push(function () { clearTimeout(t0); clearTimeout(t1); clearTimeout(t2); D.removeEventListener('DOMContentLoaded', los); st.classList.remove('vb-start--auf', 'is-los'); });
  }

  function initVbHt() {
    var main = D.querySelector('main.vb-ht, main.us--vb-ht');   /* Runde 39: auch Unterseiten (Kopf hell, Zeiger des Browsers) */
    if (!main) return;
    var ROOT = D.documentElement, nc = navigator.connection;
    var ruhig = REDUCED || PREVIEW || !!(RUHIG && RUHIG.matches) || !!(nc && nc.saveData);
    ROOT.classList.add('vb-ht-an');
    ROOT.classList.toggle('vb-ruhig', ruhig);
    offs.push(function () { ROOT.classList.remove('vb-ht-an', 'vb-ruhig'); });
    [].forEach.call(main.querySelectorAll('[data-vb-nah]'), function (el) { bildNah(el); });
    /* echte Schnitte im Bodenaufbau: erst in der Nähe, am Handy die kleine Fassung (wie initSchichten) */
    var sn = [].slice.call(main.querySelectorAll('[data-vb-schnitt]'));
    if (sn.length) {
      var klein = W.matchMedia && W.matchMedia(SCH_HANDY).matches, setzen = function () {
        sn.forEach(function (el) { el.style.backgroundImage = 'url("' + ((klein && el.getAttribute('data-vb-schnitt-klein')) || el.getAttribute('data-vb-schnitt')) + '")'; });
        sn = [];
      };
      var boden = main.querySelector('.vb-boden');
      if (!boden || !('IntersectionObserver' in W)) setzen();
      else {
        var io0 = new IntersectionObserver(function (en) { if (en.some(function (e) { return e.isIntersecting; })) { io0.disconnect(); setzen(); } }, { rootMargin: '150% 0px' });
        io0.observe(boden);
        offs.push(function () { io0.disconnect(); });
      }
    }
    if (!ruhig) [].forEach.call(main.querySelectorAll('[data-vb-film]'), vbFilm);   /* Runde 39: Startfilm */
    if (!ruhig) vbAuftritt(main);   /* Runde 41: Auftritt des Titels */
    var bew = [].slice.call(main.querySelectorAll('[data-vb-bewegung]'));
    if (!ruhig && bew.length && 'IntersectionObserver' in W) {
      var io = new IntersectionObserver(function (en) { en.forEach(function (e) { e.target.classList.toggle('vb-an', e.isIntersecting); }); });
      bew.forEach(function (el) { io.observe(el); });
      offs.push(function () { io.disconnect(); });
    }
    /* Parallaxe: nur am PC mit Maus; das Foto ist etwas höher als sein Rahmen und läuft langsamer als die Seite */
    var par = [].slice.call(main.querySelectorAll('[data-vb-par]'));
    if (ruhig || !par.length || !W.matchMedia || !W.matchMedia('(hover: hover) and (pointer: fine) and (min-width: 761px)').matches) return;
    var raf = 0;
    function lauf() {
      raf = 0;
      var vh = W.innerHeight;
      par.forEach(function (el) {
        var r = el.parentNode.getBoundingClientRect();
        if (r.bottom < -80 || r.top > vh + 80) return;
        var k = clamp((r.top + r.height / 2 - vh / 2) / (vh + r.height), -0.5, 0.5);
        el.style.transform = 'translate3d(0,' + (k * -11).toFixed(2) + '%,0)';
      });
    }
    function bald() { if (!raf) raf = requestAnimationFrame(lauf); }
    ROOT.classList.add('vb-par-an');
    offs.push(function () { cancelAnimationFrame(raf); ROOT.classList.remove('vb-par-an'); });
    on(W, 'scroll', bald, { passive: true });
    on(W, 'resize', bald);
    lauf();
  }

  function companyPage(key) {
    var co = C[key];
    /* Immobilien (Runde 34): zuerst das Ergebnis (Referenzen), dann die Zahlen und «Vom Plan zum Haus» (endet im Foto),
       im einzigen Fenster das Haus in Würenlingen und gleich danach sein Bauablauf in Fotos, dann Klingnau im Zeitraffer mit
       der Zeitlinse, Vorher – nachher, Angebot, Werte, Band und Kontakt. Klebende Abschnitte (Start, Referenzen, Planhaus,
       Zeitraffer) stehen nie direkt hintereinander. Das Menü folgt derselben Reihenfolge (navItems). */
    /* Runde 35: Zeitlinse und Vorher – nachher nur mit aufStart (fehlt das Feld, wie bisher); auf Unterseiten bleiben sie */
    /* Immobilien (Runde 36): Reihenfolge und Töne in immoSeite() */
    if (key === 'immobilien') return header(key, co) + '<main id="inhalt">' + immoSeite(co) + '</main>' + footerImmobilien(key, co) + immoLeiste(co);
    if (key === 'haustechnik' && vbHtAn(co)) return vbHtSeite(key, co);   /* Runde 38: Fotoseite (vbHtSeite, oben) */
    /* Haustechnik (Runde 35): Start (Planblatt mit Bodenaufbau, klebt), Zahlen, Haus in 3D (klebt), Angebot (klebt nicht),
       Störungsdienst-Band, Rohbau (klebt am PC), Bäder und Küchen, Hinter der Wand, Heizungsersatz-Check, So arbeiten wir,
       Unternehmen, Stellen, Kurzantworten und Kontakt. Zwischen zwei klebenden Bühnen steht immer ein Abschnitt, der nicht
       klebt. Vorher – nachher ist auf der Firmenseite aus (steht auf der Unterseite Badumbau); wird es eingeschaltet,
       kommt es nach dem Rohbau. Das Menü folgt derselben Reihenfolge (navItems). */
    /* Runde 36: dazu die Kameraflüge (rundgang(), zuerst aktiv: false, bis die Filme da sind): «Vom Plan in die Decke» nach dem
       Angebot, Bad nach «Bäder und Küchen», Technikraum nach «Hinter der Wand», Heizung nach dem Heizungsersatz-Check, Lüftung
       nach «So arbeiten wir» (Standard nur auf der Unterseite, aufStart: false). Auf der Firmenseite höchstens vier Flüge.
       Jeder Flug steht zwischen zwei Abschnitten, die nicht kleben. Die Töne der Abschnitte setzt htToene(); läuft der Flug
       Bad vor «Hinter der Wand», steht die Wand auf Sichtbeton, sonst kämen drei dunkle Abschnitte hintereinander. */
    var flugBad = rundgang(co, co.flugBad, 'kameraflug-bad');
    return htToene(header(key, co) + '<main id="inhalt">' + hero(key, co) + ticker(co) + zahlen(co) + durchblick(co) + services(co) +
      rundgang(co, co.flugPlan, 'vom-plan-in-die-decke') + bandHaustechnik(co) +
      rohbau(co) + vergleich(co) + projects(co) + flugBad + wand(co) + rundgang(co, co.flug, 'technikraum') +
      (aufStart(htOf(co, 'check')) ? checkHaustechnik(co) : '') + rundgang(co, co.flugHeizung, 'kameraflug-heizung') + values(co) + rundgang(co, co.flugLueftung, 'kameraflug-lueftung') +
      team(co) + jobsHaustechnik(co) + fragenHaustechnik(co) +
      kontaktHaustechnik(key, co) + '</main>' + fussHaustechnik(key, co), flugBad ? { wand: 'beton' } : null);
  }
  /* Runde 36: Ton jedes Abschnitts der Haustechnik (data-ton, die Seitenfarbe geht beim Scrollen von Ton zu Ton, gestaltung.css).
     papier: Planpapier (Standard), beton: Sichtbeton, blaupause: dunkles Planblau (Kino: Flüge, hinter der Wand), wasser: helles
     Wasserblau, waerme: helles warmes Rot-Beige. Was schon einen Ton hat (die Flüge aus rundgang()), behält ihn. */
  var HT_TON = { start: 'papier', zahlen: 'beton', haus3d: 'papier', angebot: 'papier', band: 'wasser', rohbau: 'beton', 'vorher-nachher': 'papier',
    projekte: 'papier', wand: 'blaupause', heizungsersatz: 'waerme', werte: 'papier', unternehmen: 'beton', jobs: 'papier', fragen: 'papier', kontakt: 'wasser',
    /* Unterseiten (unterseiten.js) */
    ueberblick: 'papier', schritte: 'beton', fotos: 'papier', mehr: 'papier' };
  var TON_DUNKEL = { blaupause: 1, abend: 1, anthrazit: 1 };
  function htToene(html, extra) {
    return html.replace(/<section\b([^>]*)>/g, function (m, a) {
      var id = (/\bid="([^"]+)"/.exec(a) || [])[1], vorh = (/\bdata-ton="([^"]+)"/.exec(a) || [])[1], ton = vorh || (extra && extra[id]) || HT_TON[id];
      if (!ton) return m;
      return '<section' + (vorh ? '' : ' data-ton="' + ton + '"') + (TON_DUNKEL[ton] && !/data-ton-dunkel/.test(a) ? ' data-ton-dunkel' : '') + a + '>';
    });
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

  /* Datenschutz: wer verantwortlich ist und wohin die Anfrage geht. Auf der Domain einer Firma nur diese Firma. */
  function dsVerantwortlich(co) {
    var adr = function (f) { return f.name + ', ' + f.strasse + ', ' + f.plz + ' ' + f.ort; };
    if (co) {
      var f = co.firma;
      return 'Verantwortlich für diese Website ist die ' + adr(f) + ', Telefon ' + f.telefon + ', ' + f.email + '. Für Fragen zum Datenschutz erreichen Sie uns unter diesen Angaben.';
    }
    var H = C.haustechnik.firma, I = C.immobilien.firma, d = LIVE.domain;
    return 'Auf dieser Website stellen sich zwei Firmen vor. Verantwortlich ist:\n' +
      '- für die Website www.' + d.haustechnik + ' und für Anfragen zur Haustechnik: ' + adr(H) + ', ' + H.email + '\n' +
      '- für die Website www.' + d.immobilien + ' und für Anfragen zu Immobilien: ' + adr(I) + ', ' + I.email + '\n\n' +
      (H.telefon === I.telefon ? 'Telefon für beide Firmen: ' + H.telefon : 'Telefon: ' + H.name + ' ' + H.telefon + ', ' + I.name + ' ' + I.telefon) +
      '. Für Fragen zum Datenschutz erreichen Sie uns unter diesen Angaben.';
  }
  function dsAnfrage(co) {
    return co ? 'Die Anfrage geht nur an die ' + co.firma.name + '.'
      : 'Je nach Seite geht die Anfrage an die ' + C.haustechnik.firma.name + ' oder an die ' + C.immobilien.firma.name + ', nie an beide.';
  }
  /* === R33 Technik: Statistik (Matomo ohne Cookies) und Datenschutz je Firma === */
  /* Ziel der Statistik: Adresse von Matomo und Website-ID der Firma, nur wenn eingeschaltet und vollständig.
     Ohne Firma (neutrale Seite) die erste Firma mit einer ID. Sonst null. */
  function r33StatistikZiel(key) {
    var s = C.statistik || {}, ids = s.siteId || {};
    var url = String(s.matomoUrl || '').trim().replace(/(?:matomo|piwik)\.(?:php|js)$/i, '');
    if (s.aktiv !== true || !/^https:\/\/[a-z0-9.-]+(?::\d+)?(?:\/[\w.~%\/-]*)?$/i.test(url)) return null;
    if (url.slice(-1) !== '/') url += '/';
    var id = (key ? [ids[key]] : [ids.haustechnik, ids.immobilien]).map(function (v) { return String(v == null ? '' : v).trim(); })
      .filter(function (v) { return /^\d{1,6}$/.test(v); })[0];
    return id ? { url: url, id: id } : null;
  }
  /* Datenschutz: «{nur:haustechnik}», «{nur:immobilien}», «{nur:statistik}» oder «{ohne:statistik}» am Ende einer Zeile.
     Bei einem Zwischentitel gilt die Marke für den ganzen Abschnitt bis zum nächsten Titel. Ohne Firma gelten beide Firmen. */
  function r33DsFiltern(text, co) {
    var key = co === C.haustechnik ? 'haustechnik' : co === C.immobilien ? 'immobilien' : null;
    var gilt = { haustechnik: !co || key === 'haustechnik', immobilien: !co || key === 'immobilien', statistik: !!r33StatistikZiel(key) };
    var weg = false, MARKE = /\s*\{(nur|ohne):(\w+)\}\s*$/;
    return String(text || '').split(/\r?\n/).filter(function (l) {
      var m = MARKE.exec(l), zeigen = !m || (m[1] === 'nur') === !!gilt[m[2]];
      if (/^\s*#{2,3}\s/.test(l)) weg = !zeigen;
      return zeigen && !weg;
    }).map(function (l) { return l.replace(MARKE, ''); }).join('\n');
  }
  /* Statistik laden: nur auf den zwei Domains und auf der Seite einer Firma, nicht in Vorschau und Programm,
     nicht bei «Do Not Track» oder «Global Privacy Control», erst wenn die Seite fertig geladen ist und der
     Browser Zeit hat. Matomo ohne Cookies und ohne Abfrage der Browser-Funktionen. */
  function r33StatistikLaden() {
    var key = PAGE === 'haustechnik' || PAGE === 'immobilien' ? PAGE : FIRMA, n = W.navigator;
    var host = location.hostname.toLowerCase().replace(/^www\./, '').replace(/\.$/, '');
    var ziel = key ? r33StatistikZiel(key) : null;
    if (!ziel || PREVIEW || DEMO || location.protocol !== 'https:' || (host !== LIVE.domain.haustechnik && host !== LIVE.domain.immobilien)) return;
    if (n.globalPrivacyControl === true || n.doNotTrack === '1' || n.doNotTrack === 'yes' || W.doNotTrack === '1' || n.msDoNotTrack === '1') return;
    function laden() {
      var q = W._paq = W._paq || [];
      q.push(['setTrackerUrl', ziel.url + 'matomo.php'], ['setSiteId', ziel.id], ['disableCookies'], ['disableBrowserFeatureDetection'],
        ['setDoNotTrack', true], ['trackPageView'], ['enableLinkTracking']);
      var s = D.createElement('script');
      s.async = true;
      s.src = ziel.url + 'matomo.js';
      D.head.appendChild(s);
    }
    function spaeter() { (W.requestIdleCallback || function (f) { return setTimeout(f, 1500); })(laden, { timeout: 4000 }); }
    if (D.readyState === 'complete') spaeter(); else W.addEventListener('load', spaeter, { once: true });
  }

  function legalPage(kind) {
    var R = C.rechtliches || {};
    var co = FIRMA ? C[FIRMA] : null, key = FIRMA || 'start', basis = FIRMA ? pageOf(FIRMA) : '';
    var body;
    if (kind === 'impressum') {
      var box = function (c) {
        var f = c.firma, i = c.impressum || {};
        var rows = [
          ['Adresse', f.strasse + '\n' + f.plz + ' ' + f.ort + '\nSchweiz'],
          ['Sitz', i.sitz],
          ['Telefon', f.telefon],
          ['E-Mail', f.email],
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
      /* auf der Domain einer Firma nur diese Firma, auf der neutralen Adresse beide */
      var boxes = co ? box(co) : box(C.haustechnik) + box(C.immobilien);
      /* der Satz zu suissetec und Lehrbetrieb nur dort, wo die Logos stehen ({logos} im Text) */
      var logos = (co ? co.logos : C.haustechnik.logos || C.immobilien.logos) ? 'Das Logo von suissetec und die Vignette «Lehrbetrieb» gehören den jeweiligen Organisationen.' : '';
      body = '<h1>Impressum</h1><div class="legal__cols' + (co ? ' legal__cols--eins' : '') + '">' + boxes + '</div><div class="prose">' + md(R.impressumText, { logos: logos }) + '</div>';
    } else {
      /* nur Text vom Admin; HTML nur, wenn es von hier kommt */
      var hoster = typeof R.hoster === 'string' && R.hoster.trim() ? R.hoster : (PREVIEW || DEMO ? { html: todo('Hoster eintragen') } : 'unserem Hosting-Anbieter');
      /* R33 Technik: Abschnitte und Absätze mit {nur:…} oder {ohne:…} nur, wo sie gelten */
      body = '<h1>Datenschutzerklärung</h1><div class="prose">' + md(r33DsFiltern(R.datenschutz, co), { hoster: hoster, verantwortlich: dsVerantwortlich(co), anfrage: dsAnfrage(co) }) + '</div>';
    }
    return header(key, co, basis) + '<main id="inhalt" class="legal"><div class="wrap">' + body +
      (R.stand ? '<p class="legal__stand">Stand: ' + esc(R.stand) + '</p>' : '') + '</div></main>' + footer(key, co, basis);
  }

  /* ======================================================================
     Verhalten
     ====================================================================== */
  function initHeader() {
    /* R36 Kopf (Gestaltung): Firma am <html>, damit Schrift und Töne je Firma auch auf Impressum und Datenschutz gelten */
    var fk = PAGE === 'haustechnik' || PAGE === 'immobilien' ? PAGE : (PAGE === 'impressum' || PAGE === 'datenschutz') && FIRMA ? FIRMA : '';
    if (fk) D.documentElement.setAttribute('data-firma', fk); else D.documentElement.removeAttribute('data-firma');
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
      /* Runde 35: ganze Seite ohne Fenster (kapitel.fenster leer): Bühne zu, kein Zeichnen, kein Nachladen, kein Film */
      var ohneFenster = seite && bereich.getAttribute('data-fenster') === '';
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
      var filmWartet = false, filmBedienung = false;
      function filmStart() {
        if (film || !filmPfad || !filmCv || !W.fetch || sparen()) return;
        /* R33 Technik: die Einzelbilder erst nach der ersten Bedienung (Scrollen, Tippen, Maus, Taste). Bis dahin
           steht der Bau still hinter dem Startbereich, wer nicht scrollt, lädt den Film nicht. */
        if (!r33Bedient) {
          if (!filmBedienung) { filmBedienung = true; r33NachBedienung(function () { if (bereich.isConnected) { filmStart(); einplanen(); } }); }
          return;
        }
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
        fenster.forEach(function (el) { el.style.marginTop = ''; el.style.removeProperty('--fenster'); el.classList.remove('ist-fenster'); });
        fenster = [];
        if (!an || ohneFenster) return;
        /* die Kamerafahrt am Anfang (#flug) deckt zwar zu, bekommt aber kein Fenster */
        var L = deckel().filter(function (el) { return !el.classList.contains('ftr') && el.id !== 'flug'; }).slice(1), T = n - 1, S, k = [], i;
        /* feste Stellen (data-fenster): nur vor diesen Abschnitten, die übrigen bleiben zu */
        var vor = (bereich.getAttribute('data-fenster') || '').split(/\s+/).filter(Boolean);
        if (vor.length) { var fest = L.filter(function (el) { return vor.indexOf(el.id) >= 0; }); if (fest.length) L = fest; }
        S = L.length;
        if (!S || T < 1) return;
        for (i = 0; i < S; i++) k.push(T >= S ? Math.floor(T / S) + (i < T % S ? 1 : 0) : 0);
        if (T < S) for (i = 0; i < T; i++) k[Math.round((i + 1) * S / T) - 1] = 1;
        /* ist-fenster und --fenster: für die Kante oben am Fenster (seite-immobilien.css) */
        L.forEach(function (el, j) { if (k[j]) { el.style.marginTop = (k[j] * FENSTER) + SVH; el.style.setProperty('--fenster', (k[j] * FENSTER) + SVH); el.classList.add('ist-fenster'); fenster.push(el); } });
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
          if (ohneFenster) { buehne.style.visibility = 'hidden'; return; }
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
      var spaet = ohneFenster ? [] : imgs.filter(function (im) { return im && im.hasAttribute('data-src'); });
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
          /* ganze Seite: ab dem ersten Fenster (davor deckt der Startbereich die Bühne zu), sonst die Bühne */
          io2.observe(seite ? (fenster[0] || buehne) : bereich);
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
    /* Haustechnik (Runde 35): zählt wieder hoch, wie vor Runde 34 */
    if (!els.length || REDUCED || PREVIEW || !('IntersectionObserver' in W)) return;
    function ende(el) { cancelAnimationFrame(el._raf); el.textContent = el.getAttribute('data-zahl'); el.style.minWidth = ''; el._zahl = null; }
    function alleEnde() { els.forEach(function (el) { if (el._zahl) ende(el); }); }
    /* Immobilien (Runde 35): die Zahlen stehen sofort richtig da, ohne Hochzählen */
    if (PAGE === 'immobilien') return;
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
  /* Einblick: Fahrt durch einen Buchstaben ins Foto. Fortschritt k (0..1) über die Höhe des Abschnitts:
     0.04–0.56 Wörter werden gross, 0.32–0.52 Weiss geht weg, 0–0.8 das Foto geht vom engen Ausschnitt (fokus, nah) aufs
     ganze Haus, danach steht es. Titel und Knöpfe stehen darunter auf Weiss (keine Karte über dem Foto).
     Am Handy (eb--handy-ohne, bis 760 px), ohne Bewegung und im Admin: keine Wörter und keine Fahrt, nur das Foto. */
  function initEinblick() {
    var sec = D.querySelector('[data-eb]');
    if (!sec) return;
    var buehne = sec.querySelector('.eb__buehne'), worte = sec.querySelector('.eb__worte'), anker = sec.querySelector('.eb__anker');
    var maske = sec.querySelector('.eb__maske'), fig = sec.querySelector('.eb__foto'), zoom = sec.querySelector('.eb__zoom'), foto = sec.querySelector('.eb__foto img');
    var unter = sec.querySelector('.eb__unterschrift');
    var mqHandy = sec.classList.contains('eb--handy-ohne') && W.matchMedia ? W.matchMedia('(max-width: 760px)') : null;
    /* Runde 35 (Immobilien, hero.einblick.pcOhneWorte): am PC Titel und Film nebeneinander, ohne Wörter und ohne Fahrt */
    var mqPc = sec.classList.contains('eb--pc-ohne') && W.matchMedia ? W.matchMedia('(min-width: 761px)') : null;
    function ruhig() { return REDUCED || PREVIEW || !!(RUHIG && RUHIG.matches) || !!(mqHandy && mqHandy.matches) || !!(mqPc && mqPc.matches); }
    var ax = 0, ay = 0, smax = 40, raf = 0, aktiv = false;
    /* enger Ausschnitt: Punkt im Foto (data-fokus, Anteile) und Vergrösserung (data-nah) */
    var fk = (fig.getAttribute('data-fokus') || '').split(' ').map(parseFloat), nah = parseFloat(fig.getAttribute('data-nah')) || 1;
    if (!(fk.length === 2 && fk[0] >= 0 && fk[1] >= 0)) { fk = null; nah = 1.16; }
    var fx = 0, fy = 0, tx0 = 0, ty0 = 0;
    function sanft(t) { return t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t); }
    function teil(k, a, b) { return clamp((k - a) / (b - a), 0, 1); }
    var trennbar = !!worte.querySelector('.eb__teil');
    /* Schriftgrösse: breiteste Zeile füllt die Breite, alle Zeilen passen in die Höhe. Mit zwei Zeilen pro Wort (eb--zwei)
       nur, wenn die Buchstaben so mindestens ein Fünftel grösser werden: auf Tablets hochkant, nicht am PC. */
    function groesse(zwei) {
      sec.classList.toggle('eb--zwei', zwei);
      /* Beginnt der Abschnitt unter dem Kopf (Immobilien: im Bau über die ganze Seite), ragt die Bühne am Anfang unten
         um so viel hinaus: mit zwei Zeilen pro Wort bleibt dieser Teil frei, damit kein Wort abgeschnitten ist */
      var off = zwei ? Math.max(0, Math.round(sec.getBoundingClientRect().top + W.scrollY)) : 0;
      maske.style.paddingBottom = off ? 'calc(4vh + ' + off + 'px)' : '';
      worte.style.fontSize = '100px';
      var spans = worte.children, breit = 0, zeilen = 0;
      for (var i = 0; i < spans.length; i++) {
        breit = Math.max(breit, spans[i].getBoundingClientRect().width);
        zeilen += zwei && spans[i].querySelector('.eb__teil') ? 2 : 1;
      }
      var cs = W.getComputedStyle(maske), frei = maske.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
      var hoch = maske.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
      var lh = parseFloat(W.getComputedStyle(worte).lineHeight) / 100 || 0.84;
      return Math.min(frei / Math.max(breit, 1) * 100 * 0.985, hoch / (Math.max(zeilen, 1) * lh) * 0.96);
    }
    function passen() {
      var fs = groesse(false), fs2 = trennbar ? groesse(true) : 0, zwei = fs2 > fs * 1.2;
      sec.classList.toggle('eb--zwei', zwei);
      if (!zwei) maske.style.paddingBottom = '';
      worte.style.fontSize = Math.max(32, Math.floor(zwei ? fs2 : fs)) + 'px';
    }
    /* Lage des Fokus auf der Bühne (object-fit: cover mit object-position) und Weg zur Mitte der Wörter */
    function fokusMessen() {
      var W0 = buehne.clientWidth, H0 = buehne.clientHeight;
      if (!fk) { fx = W0 / 2; fy = H0 * 0.6; tx0 = ty0 = 0; zoom.style.transformOrigin = '50% 60%'; return; }
      var iw = foto.naturalWidth || 4, ih = foto.naturalHeight || 3, c = Math.max(W0 / iw, H0 / ih), dw = iw * c, dh = ih * c;
      var op = (W.getComputedStyle(foto).objectPosition || '50% 50%').split(' '), px = (parseFloat(op[0]) || 50) / 100, py = (parseFloat(op[1] || op[0]) || 50) / 100;
      fx = (W0 - dw) * px + fk[0] * dw; fy = (H0 - dh) * py + fk[1] * dh;
      var br = buehne.getBoundingClientRect(), wr = worte.getBoundingClientRect();
      var s1 = nah - 1;
      tx0 = clamp(wr.left + wr.width / 2 - br.left - fx, -(W0 - fx) * s1, fx * s1);
      ty0 = clamp(wr.top + wr.height / 2 - br.top - fy, -(H0 - fy) * s1, fy * s1);
      zoom.style.transformOrigin = fx.toFixed(1) + 'px ' + fy.toFixed(1) + 'px';
    }
    function messen() {
      worte.style.transform = 'none';
      passen();
      /* Lage des Ankers in der Zeile plus Lage der Zeile im Block (offsetLeft/-Top): stimmt auch, solange die Zeilen beim
         Laden noch einlaufen (seite-immobilien.css, translate) */
      var zeile = anker.parentNode; while (zeile.parentNode !== worte) zeile = zeile.parentNode;
      var zr = zeile.getBoundingClientRect(), ar = anker.getBoundingClientRect();
      /* gerader Strich des Buchstabens: linkes Fünftel, auf halber Höhe der Grossbuchstaben */
      ax = zeile.offsetLeft - worte.offsetLeft + ar.left - zr.left + ar.width * (parseFloat(anker.getAttribute('data-st')) || 0.5);
      ay = zeile.offsetTop - worte.offsetTop + ar.top - zr.top + ar.height * 0.56;
      worte.style.transformOrigin = ax.toFixed(1) + 'px ' + ay.toFixed(1) + 'px';
      var strich = Math.max(8, ar.width * 0.22);
      smax = clamp(Math.max(W.innerWidth, W.innerHeight) / strich * 1.25, 18, 90);
      fokusMessen();
    }
    function zeichnen() {
      raf = 0;
      var r = sec.getBoundingClientRect(), total = r.height - W.innerHeight;
      var k = total > 0 ? clamp(-r.top / total, 0, 1) : 1;
      var z = sanft(teil(k, 0.04, 0.56));
      var s = Math.exp(Math.log(smax) * z * z);
      /* Anker wandert dabei zur Mitte, damit der Strich den Bildschirm sicher füllt */
      var br = buehne.getBoundingClientRect(), wr0x = worte.offsetLeft, wr0y = worte.offsetTop;
      var dx = (br.width / 2 - (wr0x + ax)) * z, dy = (br.height / 2 - (wr0y + ay)) * z;
      worte.style.transform = 'translate3d(' + dx.toFixed(1) + 'px,' + dy.toFixed(1) + 'px,0) scale(' + s.toFixed(4) + ')';
      maske.style.opacity = (1 - sanft(teil(k, 0.32, 0.52))).toFixed(3);
      maske.style.visibility = k >= 0.52 ? 'hidden' : '';
      /* Foto: vom engen Ausschnitt in den Buchstaben aufs ganze Haus */
      var n0 = 1 - sanft(teil(k, 0, 0.8));
      zoom.style.transform = 'translate3d(' + (tx0 * n0).toFixed(1) + 'px,' + (ty0 * n0).toFixed(1) + 'px,0) scale(' + (1 + (nah - 1) * n0).toFixed(4) + ')';
      if (unter) unter.style.opacity = sanft(teil(k, 0.6, 0.8)).toFixed(3);
    }
    function an() {
      var r = ruhig();
      sec.classList.toggle('eb--ruhig', r);
      if (r) {
        aktiv = false;
        sec.classList.remove('eb--zwei');
        [worte, maske, zoom, unter].forEach(function (el) { if (el) el.removeAttribute('style'); });
        return;
      }
      aktiv = true; messen(); zeichnen();
    }
    /* Foto weich einblenden, sobald es geladen ist; bis dahin die Grundfarbe des Fotos (seite-immobilien.css) */
    if (foto && !(foto.complete && foto.naturalWidth)) {
      sec.classList.add('eb--laedt');
      var geladen = function () { sec.classList.remove('eb--laedt'); if (aktiv) { fokusMessen(); zeichnen(); } };
      on(foto, 'load', geladen); on(foto, 'error', geladen);
    }
    on(W, 'scroll', function () { if (!raf && aktiv) raf = requestAnimationFrame(zeichnen); }, { passive: true });
    on(W, 'resize', function () { if (aktiv && !ruhig()) { messen(); zeichnen(); } else an(); });
    if (mqHandy && mqHandy.addEventListener) on(mqHandy, 'change', an);
    if (mqPc && mqPc.addEventListener) on(mqPc, 'change', an);
    ruhigAn(an);
    if (D.fonts && D.fonts.ready) D.fonts.ready.then(function () { if (aktiv) { messen(); zeichnen(); } });
    an();
  }

  /* Bodenaufbau: Masse aus der Bildschirmgrösse, dann pro Bild Lage der Schichten, Kamera und Beschriftung.
     PC quer: Text links, Boden in der Mitte, Beschriftung rechts. Handy und Hochformat: Boden oben, Text unten; beim
     Scrollen geht der Text weg und der Boden öffnet sich in der Mitte. */
  function initSchichten() {
    var sec = D.querySelector('[data-sch]');
    if (!sec) return;
    var buehne = sec.querySelector('.sch__buehne'), szene = sec.querySelector('.sch__szene'), kam = sec.querySelector('.sch__kamera');
    var text = sec.querySelector('.sch__text'), svg = sec.querySelector('.sch__linien'), scroll = sec.querySelector('.sch__scroll');
    var lagen = [].slice.call(sec.querySelectorAll('.sch__lage')), marken = [].slice.call(sec.querySelectorAll('.sch__marke'));
    var nummern = [].slice.call(sec.querySelectorAll('.sch__nummern span')), legende = sec.querySelector('.sch__legende');
    var kopf = sec.querySelector('.sch__kopf'), raster = sec.querySelector('.sch__raster'), rahmenR = 0;
    /* Erstes Bild (sch--vor): zuerst das Foto über den ganzen Bildschirm. Beim Scrollen (Anteil vorK des Wegs) wird es kleiner
       und legt sich auf die Oberfläche der untersten Schicht (vier Ecken .sch__ecke, matrix3d), dann fallen die anderen
       Schichten darauf und der Bodenaufbau läuft wie ohne Foto (kb statt k). Am PC steht der Titel dabei zuerst unten links
       auf einer weissen Fläche und geht an seinen Platz (nur transform). Ohne Bewegung und im Admin: das Foto mit dem Titel
       als erster Bildschirm, darunter der offene Boden (ordnen). */
    var vor = sec.querySelector('.sch__vor'), vorR = vor && vor.querySelector('.sch__vor-rahmen'), box = sec.querySelector('.sch__box');
    var ecken = [].slice.call(sec.querySelectorAll('.sch__ecke')), vorTag = vor && vor.querySelector('.sch__vor-tag'), vorImg = vorR && vorR.querySelector('img');
    var vorK = 0, vorDy = 0, vorZu = false, vorAn = false, kvJetzt = 0;
    if (vor && ecken.length !== 4) { vor.parentNode.removeChild(vor); sec.classList.remove('sch--vor'); vor = vorR = null; }
    /* Echte Schnittflächen (data-schnitt): mit erstem Bild erst nach dem Laden der Seite, dann sind sie noch verdeckt und
       bremsen das Foto nicht. Ohne erstes Bild sofort. Am Handy die kleine Fassung (data-schnitt-klein); wird das Fenster
       breiter (Handy quer, Tablet), kommen die grossen nach. */
    var schnitte = [].slice.call(sec.querySelectorAll('[data-schnitt]')), schnittMq = W.matchMedia ? W.matchMedia(SCH_HANDY) : null;
    function schnitteSetzen(gross) {
      var klein = !gross && !!(schnittMq && schnittMq.matches);
      schnitte.forEach(function (el) {
        el.style.backgroundImage = 'url("' + ((klein && el.getAttribute('data-schnitt-klein')) || el.getAttribute('data-schnitt')) + '")';
      });
      if (!klein) { schnitte = []; return; }
      if (schnittMq.addEventListener) on(schnittMq, 'change', function () { if (!schnittMq.matches && schnitte.length) schnitteSetzen(true); });
    }
    if (schnitte.length) {
      if (vor && D.readyState !== 'complete') W.addEventListener('load', function () { schnitteSetzen(false); }, { once: true });
      else schnitteSetzen(false);
    }
    /* Signature «Die Leitung beginnt im Boden» (nur PC): Vor- und Rücklauf kommen unter dem Boden hervor, laufen unter dem
       Text nach links und gehen am Rand in den Strang über (initStrang beginnt dann an der Unterkante des Starts). */
    var qsvg = sec.querySelector('.sch__quelle'), qWeg = [], qText = [], qOk = false, buehneH = 0, textUnten = 0, kopfQ = null, blockUnten = 0;
    if (qsvg) ['kalt', 'warm'].forEach(function (a) {
      var p = D.createElementNS('http://www.w3.org/2000/svg', 'path'), t = D.createElementNS('http://www.w3.org/2000/svg', 'text');
      p.setAttribute('pathLength', '1'); p.setAttribute('class', 'strang--' + a);
      t.setAttribute('class', 'strang--' + a); t.textContent = a === 'warm' ? 'VORLAUF' : 'RÜCKLAUF';
      qsvg.appendChild(p); qsvg.appendChild(t); qWeg.push(p); qText.push(t);
    });
    var n = lagen.length, NS = 'http://www.w3.org/2000/svg';
    var Wp = 300, T = [], basis = [], zGes = 0, gap = 0, stapel = false, quer = false, ruhigAktiv = false;
    var sk0 = 1, sk1 = 1, ruheHandy = false, untenR = 0, untenO = 0, hinweis = sec.querySelector('.sch__hinweis');
    var X0 = 0, Y0 = 0, Y1 = 0, raf = 0, t0 = 0, intro = 1, ruhe = 1, mx = 0, my = 0, zx = 0, zy = 0;
    var linien = lagen.map(function () {
      var g = D.createElementNS(NS, 'g'), p = D.createElementNS(NS, 'path'), c = D.createElementNS(NS, 'circle');
      p.setAttribute('pathLength', '1'); c.setAttribute('r', '2.6');
      g.appendChild(p); g.appendChild(c); svg.appendChild(g);
      return { g: g, p: p, c: c };
    });
    function ruhig() { return REDUCED || PREVIEW || (RUHIG && RUHIG.matches); }
    function sanft(t) { return t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t); }
    function teil(k, a, b) { return clamp((k - a) / (b - a), 0, 1); }
    function aus(t) { t = clamp(t, 0, 1); return 1 - Math.pow(1 - t, 3); }
    /* Ohne Bewegung: das Foto als eigener Block vor dem Boden, Titel und Knöpfe darauf. Mit Bewegung alles in der Bühne. */
    function ordnen() {
      if (!vor) return;
      if (ruhigAktiv) {
        if (vor.parentNode !== sec) sec.insertBefore(vor, buehne);
        if (text.parentNode !== vor) vor.appendChild(text);
        vorR.style.transform = vorR.style.clipPath = vorR.style.opacity = vorR.style.left = vorR.style.bottom = '';
        vor.style.visibility = ''; vorZu = false;
      } else {
        if (vor.parentNode !== buehne) buehne.appendChild(vor);
        if (text.parentNode !== buehne) buehne.insertBefore(text, szene);
      }
    }
    function messen() {
      ruhigAktiv = ruhig();
      sec.classList.toggle('sch--ruhig', ruhigAktiv);
      vorAn = !!vor && !ruhigAktiv;
      ordnen();
      if (vorAn) text.style.transform = '';
      else if (vor) { sec.style.removeProperty('--vor-o'); if (hinweis) hinweis.style.opacity = ''; }
      sk0 = sk1 = 1; ruheHandy = false;
      var vw = W.innerWidth, vh = W.innerHeight;
      stapel = vw < 1100 || vh > vw * 1.05;
      /* Handy quer: Text links, Boden rechts, Tabelle beim Öffnen links (seite-haustechnik.css) */
      quer = stapel && !ruhigAktiv && vh < 560 && vw > vh * 1.3;
      sec.classList.toggle('sch--stapel', stapel);
      sec.classList.toggle('sch--quer', quer);
      sec.classList.remove('sch--knapp', 'sch--kurz');
      var hh = parseFloat(W.getComputedStyle(D.documentElement).getPropertyValue('--header-h')) || 70;
      if (vor && ruhigAktiv) hh = 0;   /* der Boden steht dann unter dem Foto, nicht unter der Kopfzeile */
      var bh = buehne.clientHeight;
      if (stapel) {
        marken.forEach(function (m) { m.style.width = ''; m.style.transform = ''; });
        text.style.transform = '';
        var g0 = parseFloat(W.getComputedStyle(text).left) || 20;
        /* Handy: der Hinweis steht über dem Text, also gleich unter dem Boden (auftritt.css), oben bleibt frei */
        var oben = hh + 14;
        /* reicht die Höhe nicht, fällt der Lead weg (Text) bzw. die Beschreibung in der Tabelle */
        if (quer && text.offsetTop < hh + 6) sec.classList.add('sch--knapp');
        if (quer && legende.offsetTop < hh + 6) sec.classList.add('sch--kurz');
        var tTop = text.offsetTop, lTop = legende.offsetTop;
        if (quer) {
          var bq = buehne.getBoundingClientRect(), qa = text.getBoundingClientRect().right - bq.left + 28, qb = vw - g0, ob = hh + 12, un = bh - 14;
          var hwT = hinweis && hinweis.offsetParent ? hinweis.getBoundingClientRect().top - bq.top : un;
          var wq = Math.min((qb - qa - 44) / 1.44, 380), q2 = Math.min(wq, (un - ob) / 2.05), q1 = Math.min(wq, (hwT - 12 - ob) / 1.29);
          ruheHandy = q1 >= 110;
          if (!ruheHandy) q1 = Math.min(wq, (hwT - 12 - ob) / 1.16);
          q1 = Math.max(q1, 40); q2 = Math.max(q2, 40);
          Wp = Math.round(Math.max(q1, q2));
          sk0 = q1 / Wp; sk1 = q2 / Wp;
          X0 = (qa + qb) / 2 - 14;
          Y0 = (ob + hwT - 12) / 2 - 0.0001 * q1 * q1; Y1 = (ob + un) / 2;
          untenR = hwT - 8; untenO = un;
        } else if (ruhigAktiv) {
          /* quer: der geöffnete Boden passt in die Fensterhöhe */
          Wp = Math.round(Math.min((vw - 2 * g0 - 44) / 1.44, Math.max(140, (vh - hh - 30) / 2.1), 380));
          X0 = vw / 2 - 14; Y0 = Y1 = oben + Wp * 1.04;
        } else {
          /* Erster Bildschirm: Boden so gross, wie es über dem Text Platz hat, leicht geöffnet und mit Nummern, wenn es
             reicht. Beim Öffnen wird er kleiner (sk0 bis sk1), damit er geöffnet über der Tabelle Platz hat. Gezeichnet wird
             in der grösseren Grösse und nur verkleinert, so bleiben die Fotos scharf. */
          var wMax = Math.min((vw - 2 * g0 - 44) / 1.44, 380), w2 = Math.min(wMax, (lTop - oben - 12) / 2.05);
          var w1 = Math.min(wMax, (tTop - oben - 16) / 1.29);
          ruheHandy = w1 >= 120;
          if (!ruheHandy) w1 = Math.min(wMax, (tTop - oben - 16) / 1.16);
          w1 = Math.max(w1, 40); w2 = Math.max(w2, 40);
          Wp = Math.round(Math.max(w1, w2));
          sk0 = w1 / Wp; sk1 = w2 / Wp;
          X0 = vw / 2 - 14;
          /* mit der Perspektive reicht der Boden unten etwas weiter als oben */
          Y0 = (oben + tTop) / 2 - 0.0001 * w1 * w1; Y1 = (oben + lTop) / 2;
          untenR = tTop - 8; untenO = lTop - 8;
        }
      } else {
        /* Boden zwischen Kopfzeile und Plankopf, Beschriftung bis an den rechten Rand */
        var kTop = kopf && kopf.offsetParent ? kopf.offsetTop : bh - 12, obenD = hh + 30, untenD = kTop - 14;
        Wp = Math.round(Math.min(vw * 0.22, (untenD - obenD) / 1.95, 440));
        var tr = text.getBoundingClientRect(), br = buehne.getBoundingClientRect(), tIn = buehne.contains(text);
        var lw = vw < 1300 ? 220 : 250, gR = clamp(vw * 0.04, 20, 48);
        var lo = (tIn ? tr.right - br.left + 36 : 60) + Wp * 0.74, hi = vw - gR - lw - 40 - Wp * 0.74;
        X0 = lo <= hi ? clamp(vw * (tIn ? 0.6 : 0.46), lo, hi) : (lo + hi) / 2;
        Y0 = Y1 = (obenD + untenD) / 2;
        marken.forEach(function (m) { m.style.width = lw + 'px'; });
      }
      /* rechter Rand des Planrahmens (nur PC), damit die Beschriftungen nicht über die Linie laufen */
      var rq = !stapel && raster && raster.offsetParent ? raster.getBoundingClientRect() : null;
      rahmenR = rq ? rq.right - buehne.getBoundingClientRect().left : 0;
      buehneH = bh;
      textUnten = buehne.contains(text) ? text.getBoundingClientRect().bottom - buehne.getBoundingClientRect().top : 0;
      kopfQ = !stapel && kopf && kopf.offsetParent ? { l: kopf.offsetLeft, t: kopf.offsetTop } : null;
      qOk = !!qsvg && !stapel && textUnten + 30 <= bh - 40;
      sec.classList.toggle('sch--quelle', qOk);
      sec.style.setProperty('--w', Wp + 'px');
      lagen.forEach(function (el, i) {
        var t = Math.max(3, Math.round((SCHNITT[el.getAttribute('data-art')] || 0.06) * Wp));
        T[i] = t;
        el.style.setProperty('--t', t + 'px');
        el.children[0].style.transform = 'translateZ(' + t + 'px)';
        el.children[1].style.transform = 'translate3d(0,' + Wp + 'px,' + t + 'px) rotateX(-90deg)';
        el.children[2].style.transform = 'translateZ(' + t + 'px) rotateZ(90deg) rotateX(-90deg)';
      });
      zGes = 0;
      for (var i = n - 1; i >= 0; i--) { basis[i] = zGes; zGes += T[i]; }
      gap = Wp * (stapel ? 0.27 : 0.25);
      if (vorAn) {
        /* Anteil des Scrollwegs für das Foto: 60 % der Fensterhöhe (die Bühne ist dafür um so viel länger, auftritt.css) */
        var tot = sec.offsetHeight - W.innerHeight;
        vorK = tot > 0 ? clamp(0.6 * W.innerHeight / tot, 0.1, 0.5) : 0;
        vorR.style.left = vorR.style.bottom = '';
        /* Handy: Foto bis zum Titel; quer: rechts vom Text. PC: Titel unten links in der weissen Fläche */
        if (quer) vorR.style.left = Math.round(text.getBoundingClientRect().right - buehne.getBoundingClientRect().left + 20) + 'px';
        else if (stapel) vorR.style.bottom = Math.max(0, Math.round(bh - text.offsetTop - box.offsetTop + 2)) + 'px';
        var padU = parseFloat(W.getComputedStyle(sec).getPropertyValue('--vor-pad')) || 40;
        vorDy = stapel ? 0 : bh - padU - text.offsetHeight / 2 - text.offsetTop;
      }
    }
    /* Rechteck (0,0)–(w,h) auf ein Viereck q (oben links, oben rechts, unten rechts, unten links) als matrix3d (Heckbert) */
    function viereck(w, h, q) {
      var x0 = q[0][0], y0 = q[0][1], x1 = q[1][0], y1 = q[1][1], x2 = q[2][0], y2 = q[2][1], x3 = q[3][0], y3 = q[3][1];
      var dx1 = x1 - x2, dx2 = x3 - x2, sx = x0 - x1 + x2 - x3, dy1 = y1 - y2, dy2 = y3 - y2, sy = y0 - y1 + y2 - y3, g = 0, k = 0;
      var det = dx1 * dy2 - dx2 * dy1;
      if (Math.abs(det) > 1e-9 && (Math.abs(sx) > 1e-6 || Math.abs(sy) > 1e-6)) { g = (sx * dy2 - dx2 * sy) / det; k = (dx1 * sy - sx * dy1) / det; }
      var a = x1 - x0 + g * x1, b = x3 - x0 + k * x3, d = y1 - y0 + g * y1, e = y3 - y0 + k * y3;
      return 'matrix3d(' + [a / w, d / w, 0, g / w, b / h, e / h, 0, k / h, 0, 0, 1, 0, x0, y0, 0, 1].map(function (v) { return +v.toFixed(7); }).join(',') + ')';
    }
    /* Foto: ein Quadrat aus dem unteren Teil des Fotos (die Decke, ohne Himmel und Nachbarhäuser) legt sich auf die
       Oberfläche der untersten Schicht. Zuerst wird der Rand weggeschnitten (clip-path), dann gleitet das Quadrat auf
       die Fläche und blendet in das Foto der Schicht über. Das Quadrat: zwei Drittel der Bildhöhe, mittig, unten bündig,
       umgerechnet wie object-fit: cover mit object-position 50 % 58 % (CSS .sch__vor-rahmen img). */
    function vorZeichnen(kv) {
      var zu = kv >= 0.8;
      if (zu !== vorZu) { vorZu = zu; vor.style.visibility = zu ? 'hidden' : ''; }
      if (vorTag) vorTag.style.opacity = (1 - teil(kv, 0, 0.08)).toFixed(3);
      if (zu) return;
      var g = sanft(teil(kv, 0.03, 0.66)), c = sanft(teil(kv, 0.03, 0.5));
      if (g <= 0) { vorR.style.transform = vorR.style.clipPath = vorR.style.opacity = ''; return; }
      var w = vorR.offsetWidth, h = vorR.offsetHeight, br = buehne.getBoundingClientRect(), ox = br.left + vorR.offsetLeft, oy = br.top + vorR.offsetTop;
      var Q = ecken.map(function (el) { var b = el.getBoundingClientRect(); return [b.left + b.width / 2 - ox, b.top + b.height / 2 - oy]; });
      var nw = (vorImg && vorImg.naturalWidth) || 16, nh = (vorImg && vorImg.naturalHeight) || 9, sc = Math.max(w / nw, h / nh);
      var qs = Math.min(nh * 2 / 3, nw), S = Math.min(qs * sc, w, h);
      var sx = clamp((w - nw * sc) * 0.5 + (nw - qs) / 2 * sc, 0, w - S), sy = clamp((h - nh * sc) * 0.58 + (nh - qs) * sc, 0, h - S);
      var P = [[sx, sy], [sx + S, sy], [sx + S, sy + S], [sx, sy + S]];
      var q = P.map(function (p, i) { return [p[0] + (Q[i][0] - p[0]) * g, p[1] + (Q[i][1] - p[1]) * g]; });
      vorR.style.transform = viereck(S, S, q) + ' translate(' + (-sx).toFixed(2) + 'px,' + (-sy).toFixed(2) + 'px)';
      vorR.style.clipPath = 'inset(' + [sy * c, (w - sx - S) * c, (h - sy - S) * c, sx * c].map(function (v) { return v.toFixed(1) + 'px'; }).join(' ') + ')';
      vorR.style.opacity = (1 - sanft(teil(kv, 0.64, 0.79))).toFixed(3);
    }
    function zeichnen(now) {
      raf = 0;
      var r = sec.getBoundingClientRect(), total = r.height - W.innerHeight;
      var k = ruhigAktiv ? 1 : total > 0 ? clamp(-r.top / total, 0, 1) : 1;
      /* mit erstem Bild: kv = Fortschritt des Fotos (1 = gelandet), kb = Fortschritt des Bodenaufbaus wie ohne Foto */
      var kv = vorAn && vorK > 0 ? k / vorK : 9, kb = vorAn ? clamp((k - vorK) / (1 - vorK), 0, 1) : k;
      kvJetzt = kv;
      var tf = stapel && !ruhigAktiv ? sanft(teil(kb, 0.02, 0.26)) : 0;
      var it = 1, tn = now || performance.now();
      if (intro < 1) { it = intro = clamp((tn - t0) / 2000, 0, 1); }
      /* Ruhezustand am PC: nach dem Einfallen öffnet sich der Boden leicht und die Beschriftungen erscheinen (70 %),
         damit schon der erste Bildschirm sagt, was der Block zeigt. Beim Scrollen geht es von dort aus weiter. */
      if (ruhe < 1) ruhe = clamp((tn - t0 - 1700) / 1100, 0, 1);
      var rr = ruhigAktiv || (stapel && !ruheHandy) ? 0 : sanft(ruhe);
      /* mit erstem Bild fallen die Schichten erst, wenn das Foto gelandet ist (gescrollt, nicht nach Zeit) */
      if (vorAn) {
        it = clamp((kv - 0.8) / 0.4, 0, 1);
        rr = stapel && !ruheHandy ? 0 : sanft(teil(kv, 1, 1.35));
        if (kv < 1.2) mx = my = 0;
      }
      var e = ruhigAktiv ? 1 : Math.max(sanft(teil(kb, stapel ? 0.14 : 0.04, stapel ? 0.66 : 0.6)), 0.14 * rr);
      /* Schichten: unten zuerst, jede fällt von oben auf die darunter (mit erstem Bild liegt die unterste schon da) */
      lagen.forEach(function (el, i) {
        var j = n - 1 - i, d = vorAn ? (j ? aus((it * (n + 0.4) - (j - 1)) / 1.7) : 1) : aus((it * (n + 1.4) - j) / 1.7);
        var z = basis[i] + e * gap * j + (1 - d) * Wp * 1.5;
        el.style.transform = 'translate3d(0,0,' + z.toFixed(1) + 'px)';
        el.style.visibility = d > 0 ? '' : 'hidden';
      });
      var zTop = zGes + e * gap * (n - 1);
      zx += (mx - zx) * 0.08; zy += (my - zy) * 0.08;
      var rx = 57 + 5 * e - zy * 3, rz = -45 + 8 * e + zx * 5;
      var sk = sk0 + (sk1 - sk0) * tf;
      kam.style.transform = (sk < 0.999 ? 'scale3d(' + sk.toFixed(4) + ',' + sk.toFixed(4) + ',' + sk.toFixed(4) + ') ' : '') +
        'rotateX(' + rx.toFixed(2) + 'deg) rotateZ(' + rz.toFixed(2) + 'deg) translateZ(' + (-zTop / 2).toFixed(1) + 'px)';
      var y = Y0 + (Y1 - Y0) * tf;
      szene.style.transform = 'translate3d(' + X0.toFixed(1) + 'px,' + y.toFixed(1) + 'px,0)';
      if (stapel && !ruhigAktiv) {
        text.style.opacity = (1 - tf).toFixed(3);
        text.style.transform = 'translate3d(0,' + (tf * 36).toFixed(1) + 'px,0)';
        text.style.visibility = tf >= 1 ? 'hidden' : '';
      } else if (vorAn) {
        /* PC: der Titel geht von der weissen Fläche unten links an seinen Platz, die Fläche wird durchsichtig */
        text.style.transform = 'translate3d(0,' + (vorDy * (1 - sanft(teil(kv, 0.15, 0.85)))).toFixed(1) + 'px,0) translateY(-50%)';
      }
      if (vorAn) {
        sec.style.setProperty('--vor-o', (1 - sanft(teil(kv, 0.45, 0.85))).toFixed(3));
        if (hinweis) hinweis.style.opacity = teil(kv, 0.9, 1.15).toFixed(3);
      }
      if (scroll) scroll.style.opacity = (1 - teil(k, 0, 0.06)).toFixed(3);
      beschriften(e, rr, tf);
      quelleZeichnen(kb, y);
      if (vorAn) vorZeichnen(kv);
      if (intro < 1 || ruhe < 1 || Math.abs(mx - zx) > 0.002 || Math.abs(my - zy) > 0.002) raf = requestAnimationFrame(zeichnen);
    }
    function quelleZeichnen(k, sy) {
      if (!qOk) return;
      var L = strangLage, pr = ruhigAktiv ? 1 : sanft(teil(k, 0.5, 0.88));
      if (!L || L.klein) pr = 0;
      /* Höhe der Leitung: unter dem Boden, mit Abstand zum Text, über dem Planrahmen und nicht durch den Plankopf */
      var yr = clamp(blockUnten + 34, textUnten + 30, buehneH - 40), r = 7, xs = [X0 - 3, X0 + 3], xe = [L ? L.x1 : 0, L ? L.x2 : 0];
      if (kopfQ && X0 + 12 > kopfQ.l) yr = Math.min(yr, kopfQ.t - 22);
      /* Vorlauf und Rücklauf nur anschreiben, wenn zwischen Text und Planrahmen genug Luft ist */
      var schrift = yr - textUnten >= 40 && yr + 30 <= buehneH - 12 ? sanft(teil(pr, 0.8, 1)) : 0;
      qText.forEach(function (t) { t.style.opacity = schrift.toFixed(3); });
      qWeg.forEach(function (p) { p.style.strokeDashoffset = (1 - pr).toFixed(4); });
      if (!pr) return;
      qWeg.forEach(function (p, i) {
        var x = xs[i], y = yr + i * 6, z = xe[i];
        p.setAttribute('d', 'M' + x.toFixed(1) + ' ' + sy.toFixed(1) + 'V' + (y - r).toFixed(1) + 'Q' + x.toFixed(1) + ' ' + y.toFixed(1) + ' ' + (x - r).toFixed(1) + ' ' + y.toFixed(1) +
          'H' + (z + r) + 'Q' + z + ' ' + y.toFixed(1) + ' ' + z + ' ' + (y + r).toFixed(1) + 'V' + buehneH);
      });
      qText[0].setAttribute('x', L.x2 + 18); qText[0].setAttribute('y', (yr - 8).toFixed(1));
      qText[1].setAttribute('x', L.x2 + 18); qText[1].setAttribute('y', (yr + 6 + 18).toFixed(1));
    }
    function beschriften(e, rr, tf) {
      var br = buehne.getBoundingClientRect(), rechts = -1e9, P = [];
      lagen.forEach(function (el, i) {
        var a = el.querySelector('.sch__anker').getBoundingClientRect();
        P[i] = { x: a.left + a.width / 2 - br.left, y: a.top + a.height / 2 - br.top };
        var o = el.children[0].getBoundingClientRect();
        rechts = Math.max(rechts, o.right - br.left);
        if (i === n - 1 && qOk) blockUnten = Math.max(el.children[1].getBoundingClientRect().bottom, el.children[2].getBoundingClientRect().bottom) - br.top;
      });
      /* PC: Titel und Text neben dem Boden. Handy: nur die Nummer am Boden, Titel und Text in der Tabelle unten */
      var ziel = stapel ? nummern : marken, vw = br.width, lx = rechts + (stapel ? 12 : 44), tp = [], hs = [], off = [], lw = 0;
      /* tp: Oberkante jeder Beschriftung; die Linie trifft beim PC die Titelzeile, am Handy die Mitte der Nummer */
      ziel.forEach(function (m, i) { hs[i] = m.offsetHeight; off[i] = stapel ? hs[i] / 2 : 11; tp[i] = P[i].y - off[i]; lw = Math.max(lw, m.offsetWidth); });
      if (lx + lw > vw - 8) lx = Math.max(rechts - 24, vw - 8 - lw);
      if (!stapel && rahmenR && lx + lw > rahmenR - 10) lx = Math.max(rechts + 16, rahmenR - 10 - lw);
      var abst = stapel ? 4 : 16;
      for (var i = 1; i < n; i++) tp[i] = Math.max(tp[i], tp[i - 1] + hs[i - 1] + abst);
      var unten = br.height - 24;
      if (!stapel && kopf && kopf.offsetParent) unten = Math.min(unten, kopf.offsetTop - 14);
      /* Handy: über dem Hinweis (erster Bildschirm), geöffnet über der Tabelle */
      if (stapel && !ruhigAktiv) unten = Math.min(unten, untenR + (untenO - untenR) * (tf || 0));
      else if (stapel) unten = Math.min(unten, legende.offsetTop - 8);
      if (n && tp[n - 1] + hs[n - 1] > unten) {
        var zu = tp[n - 1] + hs[n - 1] - unten;
        for (i = 0; i < n; i++) tp[i] -= zu;
      }
      var ys = tp.map(function (t, i) { return t + off[i]; });
      ziel.forEach(function (m, i) {
        /* oS: beim Scrollen, oR: Ruhezustand (eine Beschriftung nach der anderen, Linie ganz, Text 70 %) */
        var oS = sanft(teil(e, 0.22 + i * 0.1, 0.42 + i * 0.1)), oR = 0.7 * sanft(clamp((rr || 0) * 1.6 - i * 0.15, 0, 1));
        var o = Math.max(oS, oR), oL = Math.max(oS, oR / 0.7);
        var top = tp[i];
        m.style.transform = 'translate3d(' + lx.toFixed(1) + 'px,' + top.toFixed(1) + 'px,0)';
        m.style.opacity = o.toFixed(3);
        /* Handy: in Ruhe nur die Nummern; die Tabelle und der Hinweis darunter kommen erst beim Öffnen */
        if (stapel && marken[i]) marken[i].style.opacity = oS.toFixed(3);
        if (i === n - 1) legende.style.setProperty('--hw-o', (stapel ? oS : o).toFixed(3));
        var L = linien[i], ly = ys[i];
        L.p.setAttribute('d', 'M' + P[i].x.toFixed(1) + ' ' + P[i].y.toFixed(1) + 'L' + (lx - (stapel ? 8 : 16)).toFixed(1) + ' ' + ly.toFixed(1) + 'L' + (lx - 4).toFixed(1) + ' ' + ly.toFixed(1));
        L.p.style.strokeDashoffset = (1 - oL).toFixed(3);
        L.c.setAttribute('cx', P[i].x.toFixed(1)); L.c.setAttribute('cy', P[i].y.toFixed(1));
        L.c.style.opacity = oL.toFixed(3);
      });
    }
    function los() { if (!raf) raf = requestAnimationFrame(zeichnen); }
    function an() {
      ['opacity', 'transform', 'visibility'].forEach(function (p) { text.style[p] = ''; });
      messen();
      if (ruhigAktiv) intro = 1;
      zeichnen();
    }
    on(W, 'scroll', function () { if (!ruhigAktiv) los(); }, { passive: true });
    on(W, 'resize', an);
    on(W, 'adera:strang', los);
    ruhigAn(an);
    if (W.matchMedia && W.matchMedia('(pointer: fine)').matches) {
      on(buehne, 'pointermove', function (ev) {
        if (ruhigAktiv || (vorAn && kvJetzt < 1.2)) return;
        var r = buehne.getBoundingClientRect();
        mx = clamp((ev.clientX - r.left) / r.width * 2 - 1, -1, 1); my = clamp((ev.clientY - r.top) / r.height * 2 - 1, -1, 1);
        los();
      });
      on(buehne, 'pointerleave', function () { mx = my = 0; los(); });
    }
    if (D.fonts && D.fonts.ready) D.fonts.ready.then(function () { if (!sec.isConnected) return; messen(); zeichnen(); });
    /* Tastatur: Fokus im Text, solange er am Handy weggescrollt ist: zurück an den Anfang */
    on(text, 'focusin', function () { if (stapel && !ruhigAktiv && text.style.visibility === 'hidden') W.scrollTo({ top: sec.getBoundingClientRect().top + W.scrollY, behavior: 'instant' }); });
    messen();
    if (!ruhigAktiv && !vor && sec.getBoundingClientRect().top > -20) { intro = 0; ruhe = 0; t0 = performance.now(); }
    zeichnen();
  }

  /* Angebot als Grundriss: Raum anklicken oder antippen, Knöpfe darunter (Tastatur). Beim ersten Anblick zeichnet sich der
     Plan und die Räume leuchten der Reihe nach kurz auf (ohne Bewegung und im Admin: gleich fertig). */
  function initGrundriss() {
    var gr = D.querySelector('[data-gr]');
    if (!gr) return;
    var raeume = [].slice.call(gr.querySelectorAll('.gr__raum')), marken = [].slice.call(gr.querySelectorAll('.gr__marke'));
    var panels = [].slice.call(gr.querySelectorAll('.gr__panel')), knoepfe = [].slice.call(gr.querySelectorAll('.gr__knopf'));
    var tipp = gr.querySelector('.gr__tipp'), svg = gr.querySelector('.gr__svg');
    var maus = !!(W.matchMedia && W.matchMedia('(pointer: fine)').matches);
    if (tipp) tipp.textContent = tipp.getAttribute(maus ? 'data-maus' : 'data-finger');
    /* Blicke in die Wohnung: Kegel im Plan und die Bilder daneben (nur mit leistungen.ansichten) */
    var blicke = [].slice.call(gr.querySelectorAll('.gr__blick')), ansBilder = [].slice.call(gr.querySelectorAll('.gr__bild'));
    var ansName = gr.querySelector('[data-gr-name]'), raumBlick = {};
    blicke.forEach(function (b) { raumBlick[b.getAttribute('data-i')] = +b.getAttribute('data-v'); });
    function zeigeBlick(v) {
      blicke.forEach(function (el, k) { el.classList.toggle('is-an', k === v); el.setAttribute('aria-pressed', String(k === v)); });
      ansBilder.forEach(function (el, k) { el.classList.toggle('is-an', k === v); });
      if (ansName && blicke[v]) ansName.textContent = GR_RAUM[+blicke[v].getAttribute('data-i')].n;
    }
    function waehle(i) {
      raeume.forEach(function (el, j) { el.classList.toggle('is-an', j === i); });
      marken.forEach(function (el, j) { el.classList.toggle('is-an', j === i); });
      panels.forEach(function (el, j) { el.classList.toggle('is-an', j === i); });
      knoepfe.forEach(function (el, j) { el.classList.toggle('is-an', j === i); el.setAttribute('aria-pressed', String(j === i)); });
      if (raumBlick[i] !== undefined) zeigeBlick(raumBlick[i]);
    }
    var hover = -1;
    function schwebe(i) {
      if (i === hover) return;
      hover = i;
      /* Raum, Marke und Eintrag in der Liste zeigen dasselbe an (Maus über dem Plan oder über der Liste) */
      [marken, raeume, knoepfe].forEach(function (L) { L.forEach(function (el, j) { el.classList.toggle('is-hover', j === i); }); });
    }
    on(svg, 'click', function (e) {
      var r = e.target.closest && e.target.closest('.gr__raum');
      if (!r) return;
      var ri = +r.getAttribute('data-i');
      waehle(ri);
      /* am Handy steht der Text unter dem Plan: so weit scrollen, dass er ganz zu sehen ist. Mit Blick steht das Bild
         direkt unter dem Plan und wechselt sichtbar: dann nicht scrollen. */
      if (!maus && raumBlick[ri] === undefined) {
        var p = gr.querySelector('.gr__panels').getBoundingClientRect();
        if (p.bottom > W.innerHeight - 12) W.scrollBy({ top: p.bottom - W.innerHeight + 24, behavior: REDUCED ? 'auto' : 'smooth' });
      }
    });
    if (maus) {
      on(svg, 'pointermove', function (e) { var r = e.target.closest && e.target.closest('.gr__raum'); schwebe(r ? +r.getAttribute('data-i') : -1); });
      on(svg, 'pointerleave', function () { schwebe(-1); });
      knoepfe.forEach(function (b) { on(b, 'pointerenter', function () { schwebe(+b.getAttribute('data-i')); }); on(b, 'pointerleave', function () { schwebe(-1); }); });
    }
    knoepfe.forEach(function (b) { on(b, 'click', function () { waehle(+b.getAttribute('data-i')); }); });
    /* Plan | 3D: das Modell liegt im Blatt über dem Plan. Im Modell sind Räume, Marken und Kegel ausgeblendet; Text und
       Knöpfe daneben bleiben, ebenso das Bild des gewählten Raums. */
    var artKnoepfe = [].slice.call(gr.querySelectorAll('.gr__art-knopf')), mod = gr.querySelector('.gr__modell'), artText = gr.querySelector('[data-gr-art-text]');
    function zeigeArt(a) {
      var m3 = a === 'modell';
      gr.classList.toggle('gr--3d', m3);
      artKnoepfe.forEach(function (b) { var an = b.getAttribute('data-art') === a; b.classList.toggle('is-an', an); b.setAttribute('aria-pressed', String(an)); });
      if (mod) {
        mod.setAttribute('aria-hidden', String(!m3));
        var img = mod.querySelector('img');
        if (m3 && img && img.loading === 'lazy') img.loading = 'eager';
      }
      if (artText) artText.textContent = artText.getAttribute(m3 ? 'data-modell' : 'data-plan');
      blicke.forEach(function (b) { b.tabIndex = m3 ? -1 : 0; });
    }
    artKnoepfe.forEach(function (b) { on(b, 'click', function () { zeigeArt(b.getAttribute('data-art')); }); });
    /* das Modell schon laden, wenn der Plan fast im Bild ist, damit der Wechsel ohne Warten geht */
    if (mod && 'IntersectionObserver' in W) {
      var vor = new IntersectionObserver(function (en) {
        if (!en[0].isIntersecting) return;
        var img = mod.querySelector('img');
        if (img) img.loading = 'eager';
        vor.disconnect();
      }, { rootMargin: '600px 0px' });
      vor.observe(gr);
      offs.push(function () { vor.disconnect(); });
    }
    blicke.forEach(function (b) {
      on(b, 'click', function () { waehle(+b.getAttribute('data-i')); });
      if (maus) { on(b, 'pointerenter', function () { schwebe(+b.getAttribute('data-i')); }); on(b, 'pointerleave', function () { schwebe(-1); }); }
    });
    gr.classList.add('gr--an');
    if (REDUCED || PREVIEW || !('IntersectionObserver' in W)) { gr.classList.add('gr--da', 'gr--ruhig'); return; }
    var io = new IntersectionObserver(function (en) {
      if (!en[0].isIntersecting) return;
      gr.classList.add('gr--da');
      io.disconnect();
    }, { threshold: 0.3 });
    io.observe(gr.querySelector('.gr__plan'));
    offs.push(function () { io.disconnect(); });
  }

  /* Hinter der Wand: Lupe folgt der Maus (PC) oder dem Finger (Handy). Bevor jemand etwas macht, fährt sie selbst
     über die wichtigen Stellen, solange der Abschnitt zu sehen ist. «Wand öffnen» zeigt die ganze Zeichnung. */
  function initWand() {
    var rahmen = D.querySelector('[data-hw]');
    if (!rahmen) return;
    var sec = rahmen.closest('.hw'), innen = rahmen.querySelector('.hw__innen'), linse = rahmen.querySelector('.hw__linse');
    var roe = rahmen.querySelector('.hw__roentgen'), ring = rahmen.querySelector('.hw__ring'), knopf = sec.querySelector('.hw__knopf');
    var tipp = sec.querySelector('.hw__tipp');
    var maus = !!(W.matchMedia && W.matchMedia('(pointer: fine)').matches);
    if (tipp) tipp.textContent = tipp.getAttribute(maus ? 'data-maus' : 'data-finger');
    /* Stellen für die Fahrt, in Koordinaten des Fotos (1200 × 2134); im Rohbau die Teile aus WAND_PUNKTE mit ihren Namen */
    var roh = rahmen.getAttribute('data-hw') === 'rohbau';
    var STELLEN = roh ? WAND_PUNKTE : [[606, 1180], [726, 760], [800, 1060], [300, 1130], [610, 640], [560, 1430]];
    var teile = [].slice.call(sec.querySelectorAll('.hw__teil')), name = ring.querySelector('span');
    var NAMEN = STELLEN.map(function (p, i) { var b = sec.querySelector('.hw__teil[data-i="' + i + '"]'); return b ? b.textContent : ''; });
    var nameStd = name ? name.textContent : '', aktiv = -1;
    /* zeigt, welches Teil unter der Lupe liegt: Name am Ring und markierter Knopf */
    function markieren(i) {
      if (i === aktiv) return;
      aktiv = i;
      if (name) name.textContent = i >= 0 && NAMEN[i] ? NAMEN[i] : nameStd;
      teile.forEach(function (b) { var an = +b.getAttribute('data-i') === i; b.classList.toggle('is-an', an); b.setAttribute('aria-pressed', an ? 'true' : 'false'); });
    }
    function naechstes(px, py) {
      var best = -1, d = Infinity;
      STELLEN.forEach(function (p, i) { if (!NAMEN[i]) return; var q = bild(p), e = Math.hypot(q[0] - px, q[1] - py); if (e < d) { d = e; best = i; } });
      return d < Math.max(zr * 0.8, 40) ? best : -1;
    }
    /* x, y: Mitte der Lupe; fx, fy: Stelle im Bild, die vergrössert in der Mitte steht (bei Teilen am Rand nicht dieselbe) */
    var x = 0, y = 0, zx = 0, zy = 0, fx = 0, fy = 0, zfx = 0, zfy = 0, r = 0, zr = 0, m = 1, zm = 1, offen = false, selbst = !REDUCED && !PREVIEW, sichtbar = false;
    var raf = 0, stelle = 0, naechste = 0, fb = { w: 1, h: 1, ox: 0, oy: 0, s: 1 };
    function masse() {
      var rw = rahmen.clientWidth, rh = rahmen.clientHeight, iw = innen.offsetWidth, ih = innen.offsetHeight;
      fb = { w: rw, h: rh, ox: innen.offsetLeft, oy: innen.offsetTop, s: iw / 1200 };
      zr = offen ? Math.hypot(rw, rh) : clamp(Math.min(rw, rh) * 0.27, 92, 168);
      zm = offen ? 1 : (rw < 520 ? 1.7 : 1.35);
      if (!r) { r = zr; m = zm; }
    }
    function bild(p) { return [fb.ox + p[0] * fb.s, fb.oy + p[1] * fb.s]; }
    /* Stelle im Rahmen, die Lupe ganz sichtbar (für die Fahrt und die Knöpfe; die Maus darf bis an den Rand) */
    function stelleIm(p) {
      var q = bild(p), rr = Math.min(zr, fb.w / 2, fb.h / 2);
      return [clamp(q[0], rr, fb.w - rr), clamp(q[1], rr, fb.h - rr)];
    }
    /* Lupe zu einer Stelle der Fahrt oder einem Teil: ganz im Rahmen, das Teil selbst in der Mitte der Lupe */
    function hin(i) {
      var p = stelleIm(STELLEN[i]), q = bild(STELLEN[i]);
      zx = p[0]; zy = p[1]; zfx = clamp(q[0], 0, fb.w); zfy = clamp(q[1], 0, fb.h);
    }
    function ziel(px, py) { zx = zfx = clamp(px, 0, fb.w); zy = zfy = clamp(py, 0, fb.h); if (roh && !offen) markieren(naechstes(zx, zy)); los(); }
    function zeichnen(t) {
      raf = 0;
      if (selbst && sichtbar && !offen && t >= naechste) {
        var i0 = stelle % STELLEN.length; stelle++; naechste = t + 2600;
        hin(i0);
        if (roh) markieren(i0);
      }
      var k = REDUCED ? 1 : 0.12;
      x += (zx - x) * k; y += (zy - y) * k; fx += (zfx - fx) * k; fy += (zfy - fy) * k;
      r += (zr - r) * (REDUCED ? 1 : 0.14); m += (zm - m) * (REDUCED ? 1 : 0.14);
      /* Lupe in Koordinaten von .hw__innen; die Stelle fx, fy erscheint vergrössert in der Mitte der Lupe */
      var lx = x - fb.ox, ly = y - fb.oy, px = fx - fb.ox, py = fy - fb.oy;
      linse.style.clipPath = 'circle(' + r.toFixed(1) + 'px at ' + lx.toFixed(1) + 'px ' + ly.toFixed(1) + 'px)';
      roe.style.transform = 'translate(' + lx.toFixed(1) + 'px,' + ly.toFixed(1) + 'px) scale(' + m.toFixed(3) + ') translate(' + (-px).toFixed(1) + 'px,' + (-py).toFixed(1) + 'px)';
      ring.style.transform = 'translate3d(' + (x - r).toFixed(1) + 'px,' + (y - r).toFixed(1) + 'px,0)';
      ring.style.width = ring.style.height = (2 * r).toFixed(1) + 'px';
      ring.style.opacity = offen && r > Math.min(fb.w, fb.h) ? '0' : '';
      var weiter = Math.abs(zx - x) > 0.3 || Math.abs(zy - y) > 0.3 || Math.abs(zfx - fx) > 0.3 || Math.abs(zfy - fy) > 0.3 ||
        Math.abs(zr - r) > 0.3 || Math.abs(zm - m) > 0.002;
      if (weiter || (selbst && sichtbar && !offen)) raf = requestAnimationFrame(zeichnen);
    }
    function los() { if (!raf) raf = requestAnimationFrame(zeichnen); }
    function stopSelbst() { selbst = false; }
    function punkt(ev) { var b = rahmen.getBoundingClientRect(); return [ev.clientX - b.left, ev.clientY - b.top]; }
    on(rahmen, 'pointermove', function (ev) {
      if (ev.pointerType === 'mouse' || ziehen) { stopSelbst(); var p = punkt(ev); ziel(p[0], p[1]); }
    });
    var ziehen = false;
    on(rahmen, 'pointerdown', function (ev) {
      stopSelbst(); var p = punkt(ev); ziel(p[0], p[1]);
      /* auf der Lupe: ziehen ohne die Seite zu scrollen */
      if (ev.pointerType !== 'mouse' && Math.hypot(p[0] - x, p[1] - y) < r) { ziehen = true; try { rahmen.setPointerCapture(ev.pointerId); } catch (e) {} }
    });
    on(rahmen, 'pointerup', function () { ziehen = false; });
    on(rahmen, 'pointercancel', function () { ziehen = false; });
    on(rahmen, 'touchmove', function (ev) { if (ziehen) ev.preventDefault(); }, { passive: false });
    /* Knopf eines Teils: Lupe fährt hin (eine offene Wand geht dafür zu) */
    teile.forEach(function (b) {
      on(b, 'click', function () {
        var i = +b.getAttribute('data-i');
        stopSelbst();
        if (offen) knopf.click();
        hin(i);
        markieren(i); los();
      });
    });
    /* mit der Tastatur auf einem Teil: die Fahrt hält an, damit die Lupe beim gewählten Teil bleibt */
    var liste = sec.querySelector('.hw__teile');
    if (liste) on(liste, 'focusin', stopSelbst);
    on(knopf, 'click', function () {
      offen = !offen; stopSelbst();
      if (roh) markieren(-1);
      knopf.setAttribute('aria-pressed', offen ? 'true' : 'false');
      knopf.textContent = knopf.getAttribute(offen ? 'data-zu' : 'data-auf');
      rahmen.classList.toggle('is-offen', offen);
      masse(); if (offen) { zx = zfx = fb.w / 2; zy = zfy = fb.h / 2; }
      los();
    });
    if ('IntersectionObserver' in W) {
      var io = new IntersectionObserver(function (e) { sichtbar = e[0].isIntersecting; if (sichtbar) { naechste = 0; los(); } }, { threshold: 0.35 });
      io.observe(rahmen); offs.push(function () { io.disconnect(); });
    }
    /* neue Grösse (auch Handy gedreht): beim gewählten Teil bleiben, sonst nur im Rahmen halten */
    on(W, 'resize', function () {
      masse();
      if (offen) { zx = zfx = fb.w / 2; zy = zfy = fb.h / 2; }
      else if (aktiv >= 0) hin(aktiv);
      else { zx = zfx = clamp(zx, 0, fb.w); zy = zfy = clamp(zy, 0, fb.h); }
      x = zx; y = zy; fx = zfx; fy = zfy; los();
    });
    masse();
    hin(0); x = zx; y = zy; fx = zfx; fy = zfy;
    if (roh) markieren(0);
    zeichnen(0);
  }

  /* Zeitlinse: Linse folgt der Maus oder dem Finger und gleitet von selbst über die Häuser, solange niemand etwas macht.
     Die Zeitleiste wählt den Monat in der Linse (Klick, Tasten oder Ziehen). «Ganzes Bild» zeigt den Monat über das ganze Bild. */
  function initZeitlinse() {
    var rahmen = D.querySelector('[data-zl]');
    if (!rahmen) return;
    var sec = rahmen.closest('.zl'), linse = rahmen.querySelector('.zl__linse'), frueher = rahmen.querySelector('.zl__frueher');
    var ring = rahmen.querySelector('.zl__ring'), marke = rahmen.querySelector('.zl__marke');
    var ms = [].slice.call(sec.querySelectorAll('button.zl__m')), leiste = sec.querySelector('.zl__leiste'), fuell = sec.querySelector('.zl__fuell');
    var text = sec.querySelector('.zl__text'), knopf = sec.querySelector('.zl__knopf'), tipp = sec.querySelector('.zl__tipp');
    if (!ms.length) return;
    var maus = !!(W.matchMedia && W.matchMedia('(pointer: fine)').matches);
    if (tipp) tipp.textContent = tipp.getAttribute(maus ? 'data-maus' : 'data-finger');
    var akt = -1, cache = {}, fw = 1, fh = 1;
    var x = 0, y = 0, zx = 0, zy = 0, r = 0, zr = 0, offen = false, selbst = !REDUCED && !PREVIEW, sichtbar = false, nah = false, raf = 0, t0 = 0;
    function src(i) { var b = ms[i].getAttribute('data-bild'); return /\.(webp|jpe?g|png|avif)$/i.test(b) ? b : b + '-' + (rahmen.clientWidth * (W.devicePixelRatio || 1) > 1000 ? 1600 : 960) + '.webp'; }
    function lade(i) {
      if (i < 0 || i >= ms.length) return null;
      var s = src(i);
      if (!cache[s]) { var im = new Image(); im.decoding = 'async'; im.src = s; cache[s] = im; }
      return cache[s];
    }
    function zeige(i) {
      i = clamp(i, 0, ms.length - 1);
      if (i === akt) return;
      akt = i;
      ms.forEach(function (m, j) { var an = j === i; m.classList.toggle('is-an', an); m.setAttribute('aria-pressed', an ? 'true' : 'false'); });
      fuell.style.transform = 'scaleX(' + ((ms.length - i) / ms.length).toFixed(4) + ')';
      var mo = ms[i].getAttribute('data-monat') || '', tx = ms[i].getAttribute('data-text') || '';
      marke.textContent = mo;
      text.innerHTML = '<b>' + esc(mo) + '</b> <span>' + esc(tx) + '</span>';
      if (!nah) return;
      var im = lade(i), s = im.src;
      var setz = function () { if (akt === i) frueher.src = s; };
      if (im.complete && im.naturalWidth) setz(); else im.addEventListener('load', setz, { once: true });
      lade(i - 1); lade(i + 1);
    }
    function masse() {
      fw = rahmen.clientWidth; fh = rahmen.clientHeight;
      zr = offen ? Math.hypot(fw, fh) : clamp(Math.min(fw, fh) * (fw < 560 ? 0.34 : 0.3), 80, 230);
      if (!r) r = zr;
    }
    /* Gleitweg über die Häuser (Anteile der Breite und Höhe) */
    function weg(t) { return [fw * (0.42 + 0.24 * Math.sin(t * 0.00031)), fh * (0.5 + 0.12 * Math.sin(t * 0.00062 + 1.1))]; }
    function zeichnen(t) {
      raf = 0;
      if (selbst && sichtbar && !offen) { if (!t0) t0 = t; var p = weg(t - t0); zx = p[0]; zy = p[1]; }
      var k = REDUCED ? 1 : 0.14;
      x += (zx - x) * k; y += (zy - y) * k; r += (zr - r) * (REDUCED ? 1 : 0.14);
      linse.style.clipPath = 'circle(' + r.toFixed(1) + 'px at ' + x.toFixed(1) + 'px ' + y.toFixed(1) + 'px)';
      ring.style.transform = 'translate3d(' + (x - r).toFixed(1) + 'px,' + (y - r).toFixed(1) + 'px,0)';
      ring.style.width = ring.style.height = (2 * r).toFixed(1) + 'px';
      ring.style.opacity = offen && r > Math.min(fw, fh) ? '0' : '';
      var weiter = Math.abs(zx - x) > 0.3 || Math.abs(zy - y) > 0.3 || Math.abs(zr - r) > 0.3;
      if (weiter || (selbst && sichtbar && !offen)) raf = requestAnimationFrame(zeichnen);
    }
    function los() { if (!raf) raf = requestAnimationFrame(zeichnen); }
    function punkt(ev) { var b = rahmen.getBoundingClientRect(); return [clamp(ev.clientX - b.left, 0, fw), clamp(ev.clientY - b.top, 0, fh)]; }
    var ziehen = false;
    on(rahmen, 'pointermove', function (ev) { if (ev.pointerType === 'mouse' || ziehen) { selbst = false; var p = punkt(ev); zx = p[0]; zy = p[1]; los(); } });
    on(rahmen, 'pointerdown', function (ev) {
      selbst = false; var p = punkt(ev); zx = p[0]; zy = p[1]; los();
      if (ev.pointerType !== 'mouse') { ziehen = true; try { rahmen.setPointerCapture(ev.pointerId); } catch (e) {} }
    });
    on(rahmen, 'pointerup', function () { ziehen = false; });
    on(rahmen, 'pointercancel', function () { ziehen = false; });
    on(rahmen, 'touchmove', function (ev) { if (ziehen) ev.preventDefault(); }, { passive: false });
    /* Zeitleiste: Klick, Pfeiltasten, Ziehen */
    ms.forEach(function (m, i) {
      on(m, 'click', function () { zeige(i); });
      on(m, 'keydown', function (ev) {
        var d = ev.key === 'ArrowRight' || ev.key === 'ArrowUp' ? 1 : ev.key === 'ArrowLeft' || ev.key === 'ArrowDown' ? -1 : 0;
        if (ev.key === 'Home') d = -i; if (ev.key === 'End') d = ms.length - 1 - i;
        if (!d) return;
        ev.preventDefault(); var j = clamp(i + d, 0, ms.length - 1); zeige(j); ms[j].focus();
      });
    });
    var leisteZiehen = false;
    function amOrt(ev) { var b = leiste.getBoundingClientRect(), n = ms.length + 1; zeige(Math.round((ev.clientX - b.left) / b.width * n - 0.5)); }
    on(leiste, 'pointerdown', function (ev) { if (ev.button) return; leisteZiehen = true; amOrt(ev); try { leiste.setPointerCapture(ev.pointerId); } catch (e) {} });
    on(leiste, 'pointermove', function (ev) { if (leisteZiehen) amOrt(ev); });
    on(leiste, 'pointerup', function () { leisteZiehen = false; });
    on(leiste, 'pointercancel', function () { leisteZiehen = false; });
    on(knopf, 'click', function () {
      offen = !offen; selbst = false;
      knopf.setAttribute('aria-pressed', offen ? 'true' : 'false');
      knopf.textContent = knopf.getAttribute(offen ? 'data-zu' : 'data-auf');
      rahmen.classList.toggle('is-offen', offen);
      masse(); if (offen) { zx = fw / 2; zy = fh / 2; }
      los();
    });
    function start() {
      if (nah) return;
      nah = true; var i = akt; akt = -1; zeige(i);
    }
    var i0 = 0; ms.forEach(function (m, i) { if (m.classList.contains('is-an')) i0 = i; });
    zeige(i0);
    if ('IntersectionObserver' in W) {
      var io = new IntersectionObserver(function (e) { e.forEach(function (en) { if (en.isIntersecting) start(); }); }, { rootMargin: '800px 0px' });
      io.observe(rahmen);
      var io2 = new IntersectionObserver(function (e) { sichtbar = e[0].isIntersecting; if (sichtbar) los(); }, { threshold: 0.3 });
      io2.observe(rahmen);
      offs.push(function () { io.disconnect(); io2.disconnect(); });
    } else { start(); sichtbar = true; }
    on(W, 'resize', function () { masse(); zx = clamp(zx, 0, fw); zy = clamp(zy, 0, fh); los(); });
    masse();
    var p0 = weg(0); x = zx = p0[0]; y = zy = p0[1];
    zeichnen(0);
  }

  /* Vorher – nachher: Grenzen ziehen (Maus, Finger), Tasten auf der Grenze, Klick ins Bild, Stufen in der Leiste und
     Film vom Umbau. Beim ersten Hereinscrollen gleitet die Grenze einmal von «Vorher» in die Ruhestellung. */
  function initVergleich() {
    [].slice.call(D.querySelectorAll('[data-vg]')).forEach(function (rahmen) {
      var sec = rahmen.closest('.vg'), fig = rahmen.parentNode, n = +rahmen.getAttribute('data-n') || 2;
      var lagen = [].slice.call(rahmen.querySelectorAll('[data-vg-lage]'));
      var grenzen = [].slice.call(rahmen.querySelectorAll('[data-vg-grenze]'));
      var namen = [].slice.call(fig.querySelectorAll('[data-vg-name]'));     /* Masskette unter dem Bild */
      var striche = [].slice.call(fig.querySelectorAll('[data-vg-strich]')), enden = [].slice.call(fig.querySelectorAll('[data-vg-ende]'));
      var massEl = fig.querySelector('.vg__mass'), frei = sec.classList.contains('vg--frei'), M = [0, 100], modellSetzen = null;
      var stufen = [].slice.call(sec.querySelectorAll('[data-vg-stufe]'));
      var alle = sec.querySelector('[data-vg-alle]'), filmK = sec.querySelector('[data-vg-film]');
      var schmal = vgSchmal(), ruhe = vgRuhe(n, schmal), L = ruhe.slice(), anim = 0, breite = 1, nameB = [], gesehen = !!(REDUCED || PREVIEW), video = null;
      var namenTxt = namen.map(function (x) { return x.textContent; });
      [].slice.call(rahmen.querySelectorAll('img')).forEach(function (im) { im.draggable = false; });
      function messen() { breite = rahmen.clientWidth || 1; nameB = namen.map(function (x) { return x.offsetWidth; }); }
      /* welche Stufe ganz zu sehen ist; -2 = Ruhestellung, -1 = irgendwo dazwischen */
      /* Ganze Stufe: alle Grenzen am Rand des Bildes, freigestellt am Rand des Modells (M), sonst stünde die Linie im leeren Weiss */
      function ganzVon(A) {
        for (var s = 0; s < n; s++) {
          var ganz = true;
          for (var j = 0; j < n - 1; j++) if (j < s ? A[j] > M[0] + .5 : A[j] < M[1] - .5) { ganz = false; break; }
          if (ganz) return s;
        }
        return -1;
      }
      function stufeGanz() {
        var s = ganzVon(L);
        if (s >= 0) return s;
        for (var k = 0; k < n - 1; k++) if (Math.abs(L[k] - ruhe[k]) > .5) return -1;
        return -2;
      }
      function zeigen() {
        grenzen.forEach(function (g, j) {
          var p = L[j];
          lagen[j + 1].style.clipPath = 'inset(0 0 0 ' + p + '%)';
          g.style.left = p + '%';
          g.setAttribute('aria-valuenow', String(Math.round(p)));
          g.setAttribute('aria-valuetext', namenTxt[j] + ' bis ' + Math.round(p) + ' Prozent, danach ' + namenTxt[j + 1]);
          g.classList.toggle('is-links', p < 3);
          g.classList.toggle('is-rechts', p > 97);
        });
        /* Masskette über dem Modell (M): Striche an den Enden und an den Grenzen, jeder Name mitten im Teil seiner Stufe,
           der auf dem Modell liegt; ist der Teil zu schmal, fehlt der Name */
        striche.forEach(function (el, j) { el.style.left = clamp(L[j], M[0], M[1]) + '%'; });
        namen.forEach(function (el, i) {
          var a = Math.max(i ? L[i - 1] : 0, M[0]), b = Math.min(i < n - 1 ? L[i] : 100, M[1]), hb = (nameB[i] || 70) / 2;
          el.style.left = clamp((a + b) / 200 * breite, hb, Math.max(hb, breite - hb)) + 'px';   /* nie über den Rand */
          el.classList.toggle('is-weg', (b - a) / 100 * breite < (nameB[i] || 70) + 20);
        });
        var g = stufeGanz();
        stufen.forEach(function (b, i) { b.setAttribute('aria-pressed', String(g === i)); });
        if (alle) alle.setAttribute('aria-pressed', String(g === -2));
      }
      var animZiel = null;
      function halt() { if (anim) cancelAnimationFrame(anim); anim = 0; }
      function nach(ziel, dauer) {
        halt();
        animZiel = ziel;
        if (REDUCED || !dauer) { L = ziel.slice(); zeigen(); return; }
        var von = L.slice(), t0 = 0;
        function schritt(t) {
          if (!t0) t0 = t;
          var u = Math.min(1, (t - t0) / dauer), e = u < .5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
          L = von.map(function (v, j) { return v + (ziel[j] - v) * e; });
          zeigen();
          anim = u < 1 ? requestAnimationFrame(schritt) : 0;
        }
        anim = requestAnimationFrame(schritt);
      }
      function stufeZiel(s) { var z = []; for (var j = 0; j < n - 1; j++) z.push(j < s ? M[0] : M[1]); return z; }
      /* eine Grenze setzen, ohne die Nachbarn zu überholen */
      function grenzeBei(j, p) { return clamp(p, j ? L[j - 1] : 0, j < n - 2 ? L[j + 1] : 100); }

      /* Ziehen: die nächste Grenze folgt. Liegen zwei aufeinander, entscheidet die Richtung der ersten Bewegung. */
      var zug = null;
      function xVon(e) { var r = rahmen.getBoundingClientRect(); return clamp((e.clientX - r.left) / (r.width || 1) * 100, 0, 100); }
      function naechste(x) {
        var best = Infinity, kand = [];
        L.forEach(function (p, j) { var d = Math.abs(p - x); if (d < best - .2) { best = d; kand = [j]; } else if (Math.abs(d - best) <= .2) kand.push(j); });
        return { d: best, kand: kand };
      }
      on(rahmen, 'pointerdown', function (e) {
        if ((e.pointerType === 'mouse' && e.button !== 0) || video) return;
        halt(); gesehen = true; messen();
        var x = xVon(e), nb = naechste(x);
        zug = { id: e.pointerId, x0: x, j: nb.kand.length === 1 ? nb.kand[0] : -1, kand: nb.kand, nah: nb.d / 100 * breite < 28, los: false };
        if (e.pointerType === 'mouse') {
          e.preventDefault();   /* kein Ziehen des Bildes, keine Textauswahl */
          var gz = e.target.closest && e.target.closest('[data-vg-grenze]');
          if (gz) gz.focus({ preventScroll: true });
        }
      });
      on(rahmen, 'pointermove', function (e) {
        if (!zug || e.pointerId !== zug.id) return;
        var x = xVon(e);
        if (!zug.los) {
          if (Math.abs(x - zug.x0) / 100 * breite < 4) return;
          zug.los = true;
          if (zug.j < 0) zug.j = x < zug.x0 ? zug.kand[0] : zug.kand[zug.kand.length - 1];
          try { rahmen.setPointerCapture(e.pointerId); } catch (err) { /* Finger schon weg */ }
          rahmen.classList.add('is-ziehen');
        }
        L[zug.j] = grenzeBei(zug.j, x);
        zeigen();
      });
      function ende(e) {
        if (!zug || (e && e.pointerId !== zug.id)) return;
        var z = zug;
        zug = null;
        rahmen.classList.remove('is-ziehen');
        if (z.los || !e || e.type !== 'pointerup') return;
        /* Klick ins Bild: die nächste Grenze gleitet dorthin */
        var j = z.j >= 0 ? z.j : (z.x0 < L[z.kand[0]] ? z.kand[0] : z.kand[z.kand.length - 1]);
        var ziel = L.slice();
        ziel[j] = grenzeBei(j, z.x0);
        nach(ziel, z.nah ? 0 : 420);
      }
      on(rahmen, 'pointerup', ende);
      on(rahmen, 'pointercancel', ende);
      on(rahmen, 'lostpointercapture', function (e) { if (zug && zug.los && e.pointerId === zug.id) ende(null); });
      grenzen.forEach(function (g, j) {
        on(g, 'keydown', function (e) {
          var d = { ArrowLeft: -2, ArrowDown: -2, ArrowRight: 2, ArrowUp: 2, PageDown: -10, PageUp: 10, Home: -100, End: 100 }[e.key];
          if (!d) return;
          e.preventDefault();
          halt(); gesehen = true;
          L[j] = grenzeBei(j, L[j] + d);
          zeigen();
        });
      });

      /* Film vom Umbau: läuft im Bild, stumm. Ein Klick auf den Film startet ihn nochmals. */
      function filmZu() {
        if (!video) return;
        video.pause();
        video.removeAttribute('src');
        video.load();
        if (video.parentNode) video.parentNode.removeChild(video);
        video = null;
        rahmen.classList.remove('is-film');
        filmK.setAttribute('aria-pressed', 'false');
        filmK.querySelector('span').textContent = filmK.getAttribute('data-auf');
      }
      if (filmK) {
        offs.push(filmZu);
        on(filmK, 'click', function () {
          if (video) { filmZu(); return; }
          halt();
          var hoch = filmK.getAttribute('data-hoch'), klein = W.matchMedia && W.matchMedia('(max-width: 720px)').matches;
          var v = video = D.createElement('video');
          v.className = 'vg__video';
          v.muted = true; v.defaultMuted = true; v.playsInline = true;
          v.setAttribute('muted', ''); v.setAttribute('playsinline', '');
          v.preload = 'auto';
          if (filmK.getAttribute('data-bild')) v.poster = filmK.getAttribute('data-bild');
          v.src = (klein && hoch) || filmK.getAttribute('data-film');
          v.setAttribute('aria-label', filmK.getAttribute('data-auf'));
          v.addEventListener('click', function () { v.currentTime = 0; var q = v.play(); if (q && q.catch) q.catch(function () {}); });
          rahmen.insertBefore(v, rahmen.querySelector('.vg__tag'));
          rahmen.classList.add('is-film');
          filmK.setAttribute('aria-pressed', 'true');
          filmK.querySelector('span').textContent = filmK.getAttribute('data-zu');
          var p = v.play();
          if (p && p.catch) p.catch(function () { v.controls = true; });
        });
      }
      stufen.forEach(function (b, i) {
        on(b, 'click', function () { filmZu(); gesehen = true; nach(stufeGanz() === i ? ruhe : stufeZiel(i), 700); });
      });
      if (alle) on(alle, 'click', function () { filmZu(); gesehen = true; nach(ruhe, 700); });

      /* Von aussen eine Stufe zeigen (Unterseite: der Schritt in der Mitte des Fensters, unterseiten.js) */
      on(rahmen, 'vg:stufe', function (e) {
        var i = e.detail | 0;
        if (video || i < 0 || i >= n) return;
        gesehen = true;
        /* läuft gerade die Einführung (zur Ruhe), gilt ihr Ziel, nicht der Stand */
        if ((anim ? ganzVon(animZiel) : stufeGanz()) !== i) nach(stufeZiel(i), 700);
      });

      offs.push(halt);
      /* neue Ruhestellung (Handy quer und zurück, Modell gemessen): steht der Vergleich in Ruhe, geht er mit */
      /* Neue Ruhe (und neues Modell Mneu): Stand die Linie in Ruhe oder auf einer ganzen Stufe (oder lief sie dorthin),
         geht sie mit; hat jemand gezogen, bleibt sie, wo sie ist */
      function ruheNeu(Mneu) {
        var zurRuhe = anim ? animZiel === ruhe : stufeGanz() === -2, g0 = zurRuhe ? -1 : ganzVon(anim ? animZiel : L);
        if (Mneu) M = Mneu;
        ruhe = vgRuhe(n, schmal, M);
        var neu = zurRuhe ? ruhe : g0 >= 0 ? stufeZiel(g0) : null;
        if (neu) { if (anim) nach(neu, 900); else L = neu.slice(); }
        if (massEl) { massEl.style.setProperty('--vg-l', M[0] + '%'); massEl.style.setProperty('--vg-r', (100 - M[1]) + '%'); }
        enden.forEach(function (el, i) { el.style.left = M[i] + '%'; });
      }
      on(W, 'resize', function () {
        var s2 = vgSchmal();
        if (s2 !== schmal) { schmal = s2; ruheNeu(); }
        if (modellSetzen) modellSetzen();   /* Rahmen kann ein anderes Format haben (Handy, neben dem Ablauf) */
        messen(); zeigen();
      });
      /* Freigestellt: das Modell in allen Bildern messen (zusammen), bei jedem neuen Bild (quer oder hoch) nochmals.
         Am Handy schneidet der Rahmen dann das leere Weiss über und unter dem Modell weg (--vg-zu, --vg-y). */
      if (frei) {
        var bilder = lagen.map(function (l) { return l.querySelector('img'); }).filter(Boolean), roh = null;
        /* Mass in Prozent des Bildes, alle Stufen zusammen; neu bei jedem geladenen Bild (quer oder hoch) */
        var rohMessen = function () {
          var u = null;
          bilder.forEach(function (im) {
            var m = im.complete && im.naturalWidth ? vgModell(im) : null;
            if (m) u = u ? [Math.min(u[0], m[0]), Math.max(u[1], m[1]), Math.min(u[2], m[2]), Math.max(u[3], m[3])] : m;
          });
          roh = u;
        };
        modellSetzen = function () {
          if (!roh) return;
          var u = roh, im0 = bilder[0], iw = im0.naturalWidth, ih = im0.naturalHeight;
          var hoch = schmal && sec.classList.contains('vg--hoch') && ih > iw;
          var t = Math.max(0, u[2] / 100 - .05), f = Math.min(1, u[3] / 100 + .05) - t;
          if (hoch && f < .92) {
            rahmen.classList.add('vg--zu');
            rahmen.style.setProperty('--vg-zu', String(Math.round(iw / ih / f * 1000) / 1000));
            rahmen.style.setProperty('--vg-y', Math.round(t / (1 - f) * 1000) / 10 + '%');
          } else {
            rahmen.classList.remove('vg--zu');
            rahmen.style.removeProperty('--vg-zu'); rahmen.style.removeProperty('--vg-y');
          }
          /* Bild im Rahmen mit object-fit: cover (Mitte): ist das Bild breiter als der Rahmen (z.B. 16:9 im Rahmen 4:3
             neben dem Ablauf), fehlt links und rechts je ein Teil; die Grenzen rechnen in Prozent des Rahmens */
          var fw = rahmen.clientWidth, fh = rahmen.clientHeight, v = fw && fh && iw / ih > fw / fh ? (fw / fh) / (iw / ih) : 1, o = (1 - v) / 2;
          var x = function (p) { return Math.round(clamp((p / 100 - o) / v * 100, 0, 100) * 10) / 10; };
          ruheNeu([x(u[0]), x(u[1])]); messen(); zeigen();
        };
        var neuGeladen = function () { rohMessen(); modellSetzen(); };
        bilder.forEach(function (im) { on(im, 'load', neuGeladen); });
        neuGeladen();
      }
      if (!gesehen && 'IntersectionObserver' in W) {
        L = stufeZiel(0);   /* bis man hinschaut, steht alles auf «Vorher» */
        var io = new IntersectionObserver(function (es) {
          if (!es[0].isIntersecting) return;
          io.disconnect();
          if (gesehen) return;
          gesehen = true;
          nach(ruhe, 1700);
        }, { threshold: .45 });
        io.observe(rahmen);
        offs.push(function () { io.disconnect(); });
      }
      messen();
      zeigen();
      if (D.fonts && D.fonts.ready) D.fonts.ready.then(function () { if (rahmen.isConnected) { messen(); zeigen(); } });
    });
  }

  /* ======================================================================
     Runde 36 (Immobilien): «Material und Licht»
     Die Seite folgt dem Licht eines Tages. Sie beginnt am Abend (Startfilm: die Lichter gehen an, danach fährt der
     Kameraflug von derselben Strasse ins Haus), wird hell wie Putz, Stein und Eiche und endet wieder am Abend (Band).
     Jeder Abschnitt trägt seinen Ton (data-ton, dunkle Töne zusätzlich data-ton-dunkel). Die Farben kommen aus der
     Ton-Technik in gestaltung.css und feinschliff.* (--ton-<name>-bg …). Fehlt sie, malt seite-immobilien.css die
     Flächen selbst (Klasse im-ton-selbst am <body>, initImmo36).
     Reihenfolge: immoSeite(). Klebende Bühnen (Kameraflüge, Vom Plan zum Haus, Zeitraffer) stehen nie direkt
     hintereinander: Ein Flug, der an eine andere klebende Bühne stösst, fällt auf der Startseite weg, ebenso jeder Flug
     nach dem vierten und jeder mit aufStart: false.
     ====================================================================== */
  /* TON_DUNKEL steht oben bei htToene() und gilt für beide Firmen (ein zweites var hier hat blaupause überschrieben). */
  function kommaRoh(t) { return String(t || '').split(/\s+·\s+/).map(function (x) { return x.trim(); }).filter(Boolean).join(', '); }
  function mitTon(html, ton) {
    html = String(html || '');
    if (!html || !ton || /^\s*<section\b[^>]*\sdata-ton=/.test(html)) return html;
    return html.replace(/<section\b/, '<section data-ton="' + ton + '"' + (TON_DUNKEL[ton] ? ' data-ton-dunkel' : ''));
  }
  /* Kameraflüge der Startseite (Felder wie immobilien.flug, rundgang(); Schlüssel: flug, rundgang, flugModell,
     flugWohnung, flugInnen). aufStart: false = nur auf der Unterseite (seiten[i].flug). */
  var IM_FLUG_ID = { flug: 'kameraflug', rundgang: 'rundgang', flugModell: 'flug-modell', flugWohnung: 'flug-wohnung', flugInnen: 'flug-innen' };
  /* ======================================================================
     Runde 38 (Immobilien): Variante «Vollbild» (immobilien.vollbild, Schalter aktiv)
     Eigene Fotos über die ganze Breite, wenig Text. Die Reihenfolge bleibt die von immoSeite(); für Start, Kameraflug,
     Referenzen, Zahlen, Zeitraffer, Angebot und Kontakt gibt es eigene Bausteine (vbIm…). Haken, IDs und Attribute der
     bisherigen Abschnitte bleiben (initStartfilm, initRundgang, initZeitraffer, Grossansicht über data-imr, Formulare
     über data-ik, Anker #projekte, #angebot, #verkaufen, #interessent, #kontakt), darum laufen dieselben init-Funktionen.
     Die Gestaltung steht in assets/css/vollbild-immobilien.css und gilt nur unter <main id="inhalt" class="vbim">;
     vbImInit setzt die Klasse, sobald immoSeite gezeichnet ist. Ist der Schalter aus, bleibt die Seite wie Runde 37.
     Felder (alle frei, leer gilt der bisherige Inhalt): start.text (eine Zeile unter dem Titel); referenzen.titel und
     referenzen.bilder (pro Projekt ein grosses Foto: name wie projekte.gruppen, bild, alt, hinweis, fokus, fokusHandy;
     ohne Eintrag das erste Foto des Projekts; Runde 39 dazu film, filmBild, filmHandy, filmBildHandy, filmHinweis: ein Film
     in Schleife über dem Foto, vbFilmDaten und vbFilm in der Fotoseite Haustechnik); zahlen.titel; zeitraffer.text; angebot.titel und angebot.liste (nach
     Position wie leistungen.liste: zeile, bild, alt, fokus, hinweis); kontakt (bild, alt, hinweis, fokus, text).
     Ein Foto gehört wie bisher zu einem Projekt, wenn sein Titel mit dem Namen beginnt («Klingnau · Eingang»): Neue Fotos
     in projekte.liste erscheinen ohne Änderung am Code in der Reihe unter dem grossen Foto und in der Grossansicht.
     Grosse Fassung: assets/img/<name>-1920.webp neben <name>-600/900/1200.jpg (werkzeuge: klassisch aus dem Master).
     ====================================================================== */
  function vbImAn(co) { var V = co && co.vollbild; return !!(V && typeof V === 'object' && V.aktiv); }
  function vbImTeil(V, k) { var x = V && V[k]; return x && typeof x === 'object' && !Array.isArray(x) ? x : {}; }
  function vbImFokus(f) { f = String(f || '').trim(); return /^-?\d{1,3}(\.\d+)?% -?\d{1,3}(\.\d+)?%$/.test(f) ? f : ''; }
  function vbImBasis(b) { return String(b || '').trim().replace(/(-(600|900|1200|1600|1920|2x))?\.(jpe?g|webp|avif|png)$/i, ''); }
  /* Runde 39 Immobilien: Eckdaten ohne Umbruch zwischen Zahl und Einheit («ca. 800 m²», «8 Wohnungen») */
  function vbImNb(s) { return String(s || '').replace(/\bca\. /g, 'ca.\u00a0').replace(/(\d[\d’'½]*) (?=m²|m2\b|Zimmer|Wohnung|Häuser|Haus\b|Monate|Jahre)/g, '$1\u00a0'); }
  /* Eckdaten als einzelne Angaben (Runde 40): jede bleibt zusammen, der Punkt gehört zur folgenden Angabe und steht
     so nie am Ende einer Zeile; am Anfang einer Zeile schneidet vollbild-immobilien.css ihn ab. Lange Angaben dürfen umbrechen. */
  function vbImFakten(s) {
    var t = String(s || '').split(/\s+·\s+/).map(function (x) { return x.trim(); }).filter(Boolean);
    return t.length ? '<p class="vbr__fakten"><span class="vbr__fz">' + t.map(function (x, i) {
      return '<span class="vbr__f' + (x.length > 34 ? ' vbr__f--lang' : '') + '">' + (i ? '<span class="vbr__t"> · </span>' : '') + esc(x) + '</span>';
    }).join('<wbr>') + '</span></p>' : '';
  }
  function vbImStil(f, fh) { var s = (f ? '--vb-fokus:' + f + ';' : '') + (fh ? '--vb-fokus-handy:' + fh + ';' : ''); return s ? ' style="' + s + '"' : ''; }
  var VB_GROSS = /^(assets\/img\/.+)-1920\.webp$/;
  /* Runde 43: am Handy hoch ist die Bühne bis 150vw hoch, ein Foto 3:2 oder 16:9 also 225 bis 267vw breit */
  var VB_VOLL = '(max-width: 760px) and (orientation: portrait) 250vw, 100vw';
  function vbImBild(x, sizes, eager) {
    var b = String(x.bild || '').trim();
    if (!b) return '';
    var a = ' alt="' + esc(x.alt || '') + '" loading="' + (eager ? 'eager' : 'lazy') + '" decoding="async"', m = VB_GROSS.exec(b);
    if (m) {
      /* Runde 43: dazu die grossen Fassungen (groessen.js), als AVIF ausser in der Vorschau ohne Server (DEMO) */
      var basis = esc(m[1]), mehr = grossBreiten(m[1]), ueber = mehr.filter(function (w) { return w > 1920; });
      var img = '<img src="' + basis + '-1200.jpg" srcset="' + [600, 900, 1200].map(function (w) { return basis + '-' + w + '.jpg ' + w + 'w'; }).join(', ') +
        ', ' + esc(b) + ' 1920w' + ueber.map(function (w) { return ', ' + basis + '-' + w + '.jpg ' + w + 'w'; }).join('') + '" sizes="' + sizes + '"' + a + '>';
      return !ueber.length || DEMO ? img : '<picture><source type="image/avif" srcset="' + [600, 900, 1200].concat(mehr).map(function (w) {
        return basis + '-' + w + '.avif ' + w + 'w'; }).join(', ') + '" sizes="' + sizes + '">' + img + '</picture>';
    }
    if (/^assets\/img\/.+-(600|900|1200)\.jpg$/.test(b)) return pic(b, x.alt || '', sizes, eager, true);
    var k = kleinFassung(x);
    return '<img src="' + esc(b) + '"' + webpAttr(k, b, sizes) + a + '>';
  }
  /* Runde 39: Standbild unter dem Film (vbFilmDaten): erstes Bild des Films, am Handy hochkant das des Handy-Films */
  function vbImStill(F, alt) {
    var ss = standSet(F.bild);
    return '<picture>' + (F.bildHandy ? '<source media="' + VB_HANDY + '" srcset="' + esc(F.bildHandy) + '">' : '') +
      '<img src="' + esc(F.bild) + '"' + (ss ? ' srcset="' + ss + '" sizes="100vw"' : '') + ' alt="' + esc(alt || '') + '" loading="lazy" decoding="async"></picture>';
  }
  /* Start: der Abendfilm wie bisher (immoStart), mit einer kurzen Zeile statt des Textes */
  function vbImStart(co, V) {
    var html = immoStart(co);
    if (!html) return '';
    var h = co.hero || {}, z = String(vbImTeil(V, 'start').text || '').trim(), neu = z ? '<p class="ims__lead">' + esc(z) + '</p>' : '';
    var alt = h.text ? '<p class="ims__lead">' + esc(h.text) + '</p>' : '';
    if (alt && html.indexOf(alt) >= 0) html = html.replace(alt, function () { return neu; });
    else if (neu) html = html.replace('<div class="ims__unten">', function (m) { return m + neu; });
    return html.replace('<section class="hero ims"', '<section data-vbim class="hero ims vbs"');
  }
  /* Kameraflug: der Titel steht im Film (kein Textblock davor), die Schritte nur mit Titel */
  function vbImFlug(co, R, id) {
    if (!R) return '';
    var R2 = {};
    Object.keys(R).forEach(function (k) { R2[k] = R[k]; });
    R2.kicker = ''; R2.text = '';
    R2.schritte = list(R.schritte).map(function (s) { return { titel: s.titel, text: '', bei: s.bei }; });
    var html = rundgang(co, R2, id);
    if (!html) return '';
    var t = String(R.titel || '').trim(), z = String(R.kicker || '').trim(), tid = 'vbf-' + slugVon(id);
    var kopf = t ? '<div class="vbf__kopf"><h2 id="' + tid + '">' + esc(t) + '</h2>' + (z ? '<p>' + esc(z) + '</p>' : '') + '</div>' : '';
    html = html.replace(/<div class="wrap rg__kopf">[\s\S]*?<\/div><div class="rg__bahn"><div class="rg__buehne">/, function () { return '<div class="rg__bahn"><div class="rg__buehne">' + kopf; });
    return html.replace('<section class="sec rg ', function () { return '<section data-vbim' + (t ? ' aria-labelledby="' + tid + '"' : '') + ' class="sec rg vbf '; });
  }
  /* Referenzen: pro Projekt ein Foto über die ganze Fläche, darauf der Ort, die Eckdaten als eine Zeile und «Mehr zu …»;
     die übrigen Fotos des Projekts als Reihe darunter (Grossansicht wie bisher über data-imr und data-lb) */
  function vbImReferenzen(co, V) {
    var P = co.projekte || {}, R = vbImTeil(V, 'referenzen'), items = list(P.liste).filter(function (x) { return x && x.bild; });
    if (!P.aktiv || !items.length || !list(P.gruppen).length) return '';
    var G = list(P.gruppen).filter(function (g) { return g && String(g.name || '').trim(); });
    var gehoert = function (x, n) { var t = String(x.titel || '').trim(); return t === n || t.indexOf(n + ' ') === 0; };
    var vergeben = {};
    var tafeln = G.map(function (g) {
      var n = String(g.name).trim(), idx = [];
      items.forEach(function (x, i) { if (!vergeben[i] && gehoert(x, n)) { idx.push(i); vergeben[i] = true; } });
      return { g: g, n: n, idx: idx };
    });
    var ohneOrt = function (t, n) { var s = String(t || '').trim(); return n && s.indexOf(n) === 0 ? s.slice(n.length).replace(/^\s*[·,]\s*/, '') : kommaRoh(s); };
    var tag = function (x) { return '<span class="vb-tag">' + esc(String(x.hinweis || '').trim() || 'Foto') + '</span>'; };
    var bilder = list(R.bilder);
    var html = tafeln.filter(function (t) { return t.idx.length; }).map(function (t) {
      var B = bilder.filter(function (b) { return b && String(b.name || '').trim() === t.n && String(b.bild || '').trim(); })[0];
      var F = B ? vbFilmDaten(B) : null;   /* Runde 39: Film über dem grossen Foto (Schleife), das Standbild ist sein erstes Bild */
      var gross = B || items[t.idx[0]], basis = vbImBasis(gross.bild), haupt = -1;
      t.idx.forEach(function (i) { if (haupt < 0 && !F && vbImBasis(items[i].bild) === basis) haupt = i; });   /* mit Film: alle Fotos in der Reihe */
      var hx = haupt >= 0 ? items[haupt] : {}, rest = t.idx.filter(function (i) { return i !== haupt; });
      var x = { bild: gross.bild, klein: B ? '' : gross.klein, alt: String((B && B.alt) || hx.alt || '').trim(), hinweis: F ? F.hinweis : String((B && B.hinweis) || hx.hinweis || '').trim() };
      var id = 'vbr-' + slugVon(t.n), fakten = vbImNb(faktenText(t.g.fakten)), bild = F ? vbImStill(F, x.alt) : vbImBild(x, VB_VOLL, false);
      var foto = F ? '<div class="vbr__foto vbr__foto--film"' + vbFilmAttr(F, true) + '>' + bild + '</div>'
        : haupt >= 0 ? '<button type="button" class="vbr__foto" data-lb="' + haupt + '">' + bild + '<span class="sr">' + esc(t.n + ': Foto vergrössern') + '</span></button>'
        : '<div class="vbr__foto">' + bild + '</div>';
      /* Reihe: bis 5 Fotos nebeneinander, mehr in Reihen zu 3 oder 4 (ein weiteres Foto braucht keinen Code) */
      var n = rest.length, sp = n <= 5 ? Math.max(1, n) : n % 3 === 0 ? 3 : 4, sizes = '(max-width: 760px) 78vw, ' + Math.ceil(100 / sp) + 'vw';
      return '<article class="vbr__projekt" aria-labelledby="' + id + '">' +
        '<div class="vbr__buehne"' + (F ? '' : vbImStil(vbImFokus(B && B.fokus), vbImFokus(B && B.fokusHandy))) + '><div class="vbr__bild"><div class="vbr__par" data-vb-par>' + foto + '</div></div>' + tag(x) +
          '<div class="vbr__text"><h3 class="vbr__ort" id="' + id + '">' + esc(t.n) + '</h3>' + vbImFakten(fakten) + mehrProjekt(co, t.n) + '</div></div>' +
        (n ? '<ul class="vbr__reihe" style="--n:' + sp + '" aria-label="' + esc('Weitere Fotos: ' + t.n) + '">' + rest.map(function (i) {
          var y = items[i], tt = ohneOrt(y.titel, t.n);
          return '<li><button type="button" class="vbr__klein" data-lb="' + i + '">' + vbImBild({ bild: y.bild, klein: y.klein, alt: '' }, sizes, false) + tag(y) +
            (tt ? '<span class="vbr__klein-t">' + esc(tt) + '</span>' : '') + '<span class="sr">' + esc((tt || 'Foto') + ' vergrössern') + '</span></button></li>';
        }).join('') + '</ul>' : '') + '</article>';
    }).join('');
    var ohne = tafeln.filter(function (t) { return !t.idx.length; });
    if (ohne.length) html += '<div class="vbr__weitere wrap">' + ohne.map(function (t) {
      var fk = vbImNb(faktenText(t.g.fakten)), mehr = mehrProjekt(co, t.n);
      return '<article class="vbr__zeile" aria-labelledby="vbr-' + slugVon(t.n) + '"><h3 id="vbr-' + slugVon(t.n) + '">' + esc(t.n) + '</h3>' +
        (fk || mehr ? '<div class="vbr__zeile-text">' + (fk ? '<p>' + fk.split(' · ').map(esc).join('<br>') + '</p>' : '') + mehr + '</div>' : '') + '</article>';   /* eine Angabe pro Zeile */
    }).join('') + '</div>';
    var titel = String(R.titel || '').trim() || String(P.titel || '').trim();
    return '<section data-vbim class="sec vbr" id="projekte" data-imr' + (titel ? ' aria-labelledby="vbr-titel"' : ' aria-label="Referenzen"') + '>' +
      (titel ? '<div class="vbr__kopf wrap"><h2 id="vbr-titel">' + esc(titel) + '</h2></div>' : '') + html + '</section>';
  }
  /* Zahlen: ruhig und gross nebeneinander, darunter Stand und der Satz zur Familie */
  function vbImZahlen(co, V) {
    var Z = co.zahlen || {}, items = list(Z.liste).filter(function (x) { return String(x.wert || '').trim(); });
    if (!Z.aktiv || !items.length) return '';
    var t = String(vbImTeil(V, 'zahlen').titel || '').trim() || String(Z.titel || '').trim();
    var stand = String(Z.kicker || '').trim(), hw = String(Z.hinweis || '').trim();
    var unten = [stand ? stand.replace(/[.\s]*$/, '.') : '', hw].filter(Boolean).join(' ');
    return '<section data-vbim class="sec vbn" id="zahlen" ' + (t ? 'aria-labelledby="vbn-titel"' : 'aria-label="Zahlen"') + '><div class="wrap">' +
      (t ? '<h2 class="vbn__titel" id="vbn-titel">' + esc(t) + '</h2>' : '') +
      '<ul class="vbn__liste">' + items.map(function (x) {
        return '<li class="vbn__zahl"><p class="vbn__wert">' + esc(String(x.wert).trim()) + '</p>' + (x.titel ? '<p class="vbn__name">' + esc(x.titel) + '</p>' : '') +
          (x.text ? '<p class="vbn__text">' + esc(x.text) + '</p>' : '') + '</li>';
      }).join('') + '</ul>' + (unten ? '<p class="vbn__hinweis">' + esc(unten) + '</p>' : '') + '</div></section>';
  }
  /* Klingnau im Bau: der echte Zeitraffer über die ganze Fläche (zeitrafferImmo), Titel im Bild, ohne Kicker */
  function vbImZeitraffer(co, V) {
    var html = zeitrafferImmo(co);
    if (!html) return '';
    var z = String(vbImTeil(V, 'zeitraffer').text || '').trim(), neu = z ? '<p class="imz__text">' + esc(z) + '</p>' : '';
    html = html.replace(/(<div class="imz__kopf">)<p class="kicker">[\s\S]*?<\/p>/, '$1');
    if (/<p class="imz__text">/.test(html)) html = html.replace(/<p class="imz__text">[\s\S]*?<\/p>/, function () { return neu; });
    else if (neu) html = html.replace(/<h2 id="imz-titel">[\s\S]*?<\/h2>/, function (m) { return m + neu; });
    return html.replace('<section class="sec imz', '<section data-vbim class="sec vbz imz');
  }
  /* Angebot: sechs Fotos Kante an Kante (am PC 3 × 2, am Handy untereinander), Titel und eine Zeile, Links wie bisher */
  function vbImAngebot(co, V) {
    var L = co.leistungen || {}, A = vbImTeil(V, 'angebot'), items = list(L.liste).filter(function (x) { return x && String(x.titel || '').trim(); });
    if (!items.length) return '';
    var extra = list(A.liste), titel = String(A.titel || '').trim() || String(L.titel || '').trim();
    /* anderes Foto: kleine Fassung und Beschrieb vom gleichen Foto unter «Referenzen», wenn es dort steht */
    var gleich = function (p) { return list((co.projekte || {}).liste).filter(function (y) { return y && String(y.bild || '').trim() === p; })[0] || {}; };
    var n = items.length, spalten = n % 3 === 0 || n > 4 ? 3 : n === 4 ? 2 : n;
    var kacheln = items.map(function (x, i) {
      var E = extra[i] && typeof extra[i] === 'object' ? extra[i] : {}, eb = String(E.bild || '').trim();
      var gl = eb ? gleich(eb) : {};
      var b = eb ? { bild: eb, klein: gl.klein, alt: E.alt || gl.alt || '', hinweis: E.hinweis || gl.hinweis } : { bild: String(x.bild || '').trim(), klein: x.klein, alt: x.alt || '', hinweis: x.hinweis };
      var zeile = String(E.zeile || '').trim() || satzTeile(x.text)[0] || '', f = vbImFokus(E.fokus || (eb ? '' : x.fokus));
      var s = (x.seite && seiteFinden(co, x.seite)) || seiteZuKarte(co, x);
      var auf = seiteAn(s) ? '<a class="vba__link" href="' + esc(seiteHref('immobilien', s.slug)) + '" data-us-seite="' + esc(s.slug) + '">'
        : x.thema ? '<a class="vba__link" href="#formular" data-thema="' + esc(x.thema) + '">' : '<div class="vba__link">';
      var zu = /^<a/.test(auf) ? '</a>' : '</div>';
      return '<li class="vba__kachel">' + auf + '<span class="vba__bild"' + (f ? ' style="--vb-fokus:' + f + '"' : '') + '>' +
        /* Runde 43: Kachel 5:4 (am Handy 4:3, quer 3:2), ein Foto 3:2 füllt sie mit object-fit cover etwa 1.2-mal so breit */
        (b.bild ? vbImBild(b, '(max-width: 760px) and (orientation: landscape) 50vw, (max-width: 760px) 113vw, (max-width: 1100px) 57vw, ' + Math.ceil(120 / spalten) + 'vw', false) : '') + '</span>' +
        (b.bild ? '<span class="vb-tag">' + esc(String(b.hinweis || '').trim() || 'Foto') + '</span>' : '') +
        '<span class="vba__text"><h3 class="vba__titel">' + esc(x.titel) + '</h3>' + (zeile ? '<span class="vba__zeile">' + esc(zeile) + '</span>' : '') + '</span>' + zu + '</li>';
    }).join('');
    return '<section data-vbim class="sec vba" id="angebot"' + (titel ? ' aria-labelledby="vba-titel"' : ' aria-label="Angebot"') + '>' +
      (titel ? '<div class="vba__kopf wrap"><h2 id="vba-titel">' + esc(titel) + '</h2></div>' : '') +
      '<ul class="vba__raster" style="--spalten:' + spalten + '">' + kacheln + '</ul></section>';
  }
  /* Kontakt: das bisherige Formular mit den vier Wegen (kontaktImmobilien) auf einer hellen Fläche, dahinter ein eigenes Foto */
  function vbImKontakt(co, V) {
    var html = kontaktImmobilien('immobilien', co);
    if (!html || html.indexOf('<section class="sec sec--soft ik"') !== 0) return html;
    var K = vbImTeil(V, 'kontakt'), KK = co.kontakt || {}, b = String(K.bild || '').trim(), z = String(K.text || '').trim();
    if (z && KK.text) html = html.replace('<p class="lead">' + esc(KK.text) + '</p>', function () { return '<p class="lead">' + esc(z) + '</p>'; });
    html = html.replace(/(<div class="sec-head"><div>)<p class="kicker">[\s\S]*?<\/p>/, '$1');
    var f = vbImFokus(K.fokus), kh = String(K.hinweis || '').trim() || 'Foto';   /* ein langer Hinweis passt am PC nicht in den Rand */
    var bild = b ? '<div class="vbk__bild" aria-hidden="true"' + (f ? ' style="--vb-fokus:' + f + '"' : '') + '><div class="vbk__halt">' + vbImBild({ bild: b, alt: '' }, '(max-aspect-ratio: 3/2) 150vh, 100vw', false) +
      '<span class="vb-tag' + (kh.length > 8 ? ' vb-tag--lang' : '') + '">' + esc(kh) + '</span></div></div>' : '';
    return html.replace(/^<section class="sec sec--soft ik"([^>]*)>/, function (m, a) { return '<section data-vbim class="sec sec--soft ik vbk' + (b ? ' vbk--bild' : '') + '"' + a + '>' + bild; });
  }
  /* Nach dem Zeichnen: Klasse am <main>, langsames Gleiten der grossen Fotos beim Scrollen (nicht bei «Bewegung
     reduzieren», Datensparen und im Admin), Zahlen erscheinen einmal weich */
  var vbImPlan = false;
  function vbImPlanen() {
    if (vbImPlan) return;
    vbImPlan = true;
    Promise.resolve().then(function () { vbImPlan = false; vbImInit(); });
  }
  function vbImInit() {
    var main = D.getElementById('inhalt');
    if (!main || !main.querySelector('[data-vbim]')) return;
    main.classList.add('vbim');
    var nc = navigator.connection, still = REDUCED || PREVIEW || !!(RUHIG && RUHIG.matches) || !!(nc && nc.saveData);
    var par = [].slice.call(main.querySelectorAll('[data-vb-par]'));
    var zahlen = [].slice.call(main.querySelectorAll('.vbn__zahl'));
    if (zahlen.length) {
      if (still || !('IntersectionObserver' in W)) zahlen.forEach(function (z) { z.classList.add('is-da'); });
      else {
        var io = new IntersectionObserver(function (en) {
          en.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('is-da'); io.unobserve(e.target); } });
        }, { threshold: 0.35 });
        zahlen.forEach(function (z) { z.classList.add('is-wartet'); io.observe(z); });
        offs.push(function () { io.disconnect(); });
      }
    }
    if (!still) [].forEach.call(main.querySelectorAll('[data-vb-film]'), vbFilm);   /* Runde 39: Drohnenfilm bei den Referenzen */
    if (!par.length || still) return;
    var raf = 0;
    function takt() {
      raf = 0;
      var vh = W.innerHeight;
      par.forEach(function (el) {
        var r = el.parentNode.getBoundingClientRect();
        if (r.bottom < -vh * 0.2 || r.top > vh * 1.2) return;
        var k = clamp((r.top + r.height / 2 - vh / 2) / (vh + r.height), -0.5, 0.5);
        el.style.transform = 'translate3d(0,' + (k * 8).toFixed(2) + '%,0)';
      });
    }
    function los() { if (!raf) raf = requestAnimationFrame(takt); }
    on(W, 'scroll', los, { passive: true });
    on(W, 'resize', los);
    ruhigAn(function () { if (raf) cancelAnimationFrame(raf); raf = 0; par.forEach(function (el) { el.style.transform = ''; }); par = []; });
    offs.push(function () { if (raf) cancelAnimationFrame(raf); raf = 0; });
    takt();
  }
  function immoSeite(co) {
    var VB = vbImAn(co) ? co.vollbild : null;   /* Runde 38: Variante «Vollbild» (vbIm…), aus: wie Runde 37 */
    var T = [
      { h: (VB && vbImStart(co, VB)) || immoStart(co) || hero('immobilien', co) },
      { h: VB ? '' : ticker(co) },
      VB ? { h: '' } : { flug: 'flug', ton: 'abend' },
      { h: (VB && mitTon(vbImReferenzen(co, VB), 'putz')) || mitTon(referenzenImmo(co) || projects(co), 'putz') },
      /* Runde 39 Vollbild: Start am Abend, dann die Referenzen (Würenlingen von oben am Tag, Klingnau), erst danach der
         Kameraflug am Abend von der Strasse in die Küche; so folgen nicht zwei fast gleiche Abendbilder aufeinander */
      VB ? { flug: 'flug', ton: 'abend' } : { h: '' },
      { h: mitTon(vermarktung(co), 'putz') },
      { h: mitTon(planhaus(co), 'stein'), klebt: true },
      { h: (VB && mitTon(vbImZahlen(co, VB), 'stein')) || mitTon(zahlenImmo(co), 'stein') },
      { h: VB ? vbImZeitraffer(co, VB) : zeitrafferImmo(co), klebt: true },   /* Runde 37: Klingnau im Bau gleich nach den Zahlen */
      { h: zeitrafferKapitel(co) ? '' : mitTon(story('immobilien', co), 'stein') },
      { flug: 'flugModell', ton: 'putz' },
      { h: (VB && mitTon(vbImAngebot(co, VB), 'putz')) || mitTon(services(co), 'putz') },
      { h: mitTon(objekt3d(co), 'putz') },
      { h: mitTon(objects(co), 'putz') },
      { h: aufStart(co.zeitlinse) ? mitTon(zeitlinse(co), 'stein') : '' },
      { h: aufStart(co.vergleich) ? mitTon(vergleich(co), 'stein') : '' },
      { h: aufStart(co.bauablauf) ? mitTon(bauschritte(co), 'stein') : '' },
      { h: mitTon(werteImmo(co), 'eiche') },
      { flug: 'rundgang', ton: 'eiche' },
      { h: mitTon(bandImmobilien(co), 'abend') },
      { flug: 'flugWohnung', ton: 'abend' },
      { flug: 'flugInnen', ton: 'abend' },
      { h: mitTon(team(co), 'putz') },
      { h: mitTon(jobs(co), 'putz') },
      { h: (VB && mitTon(vbImKontakt(co, VB), 'putz')) || mitTon(kontaktImmobilien('immobilien', co), 'putz') }
    ];
    T.forEach(function (t) {
      if (!t.flug) return;
      var R = co[t.flug];
      t.h = R && R.aufStart !== false ? mitTon(VB ? vbImFlug(co, R, IM_FLUG_ID[t.flug]) : rundgang(co, R, IM_FLUG_ID[t.flug]), t.ton) : '';
      t.klebt = true;
    });
    T = T.filter(function (t) { return t.h; });
    /* ein Flug fällt weg, wenn davor eine klebende Bühne steht oder der nächste Abschnitt, der kein Flug ist, klebt */
    var fluege = 0, raus = [], letzte = null;
    T.forEach(function (t, i) {
      if (t.flug) {
        var j = i + 1;
        while (T[j] && T[j].flug) j++;
        if ((letzte && letzte.klebt) || (T[j] && T[j].klebt) || fluege >= 4) return;
        fluege++;
      }
      raus.push(t);
      letzte = t;
    });
    if (VB) vbImPlanen();
    return raus.map(function (t) { return t.h; }).join('');
  }

  /* ---------- Start (Runde 36) ----------
     Der Abendfilm über die ganze Breite, die Lichter gehen an (hero.startfilm, hero.startfilmHandy; erstes Bild
     einblick.filmbild und filmbildHandy). Am PC liegt der Titel unten auf der dunklen Strasse, am Handy steht das Bild
     hochkant 3:4 unter dem Kopf und der Titel beginnt auf der Strasse. Darunter Text, Wege (einblick.wege) und die Zeile
     zum Haus (einblick.unterschrift). Der Film läuft einmal (initStartfilm, wie im Einblick); am Schluss steht das Foto
     mit Licht (einblick.bild, bildGross, bildHandy). Ohne Film (Bewegung reduzieren, Datensparen, Admin) gleich das Foto.
     Der Hinweis (einblick.hinweis) steht immer im Bild. Darunter folgt der Kameraflug Würenlingen mit demselben Bild. */
  var IMS_HANDY = '(max-width: 760px) and (orientation: portrait)';
  function immoStart(co) {
    var h = co.hero || {}, E = einblickOf(h), f = co.firma || {};
    if (!E) return '';
    var b = String(E.bild).trim(), hb = String(E.bildHandy || '').trim(), bg = String(E.bildGross || '').trim();
    var fq = String(h.startfilm || '').trim(), fh = String(h.startfilmHandy || '').trim();
    var sb0 = String(E.filmbild || '').trim(), sbh = String(E.filmbildHandy || '').trim();
    var mitFilm = !!((fq || fh) && sb0 && !PREVIEW && filmeErlaubt());
    var ohneEnd = function (x) { return x.replace(/\.[a-z0-9]+$/i, ''); };
    var jpg = !!stufen(b, 'jpg', [600]);
    var doppelt = !jpg && bg && ohneEnd(bg).indexOf(ohneEnd(b) + '-') === 0 ? bg : '';
    var set = doppelt ? b + ' 1600w, ' + doppelt + ' 3200w' : '';
    var quellen = '', img;
    if (mitFilm) {
      if (sbh) quellen = '<source media="' + IMS_HANDY + '" srcset="' + esc(sbh) + '">';
      img = '<img src="' + esc(sb0) + '"' + (standSet(sb0) ? ' srcset="' + standSet(sb0) + '" sizes="100vw"' : '');
    } else {
      if (hb) quellen = '<source media="' + IMS_HANDY + '" srcset="' + (stufen(hb, 'jpg', [600]) ? stufen(hb, 'jpg', [600, 900, 1200]) + '" sizes="100vw' : esc(hb)) + '">';
      img = jpg ? '<img src="' + esc(b.replace(/-(600|900|1600)\.jpg$/, '-1200.jpg')) + '" srcset="' + stufen(b, 'jpg', [600, 900, 1200]) + '" sizes="100vw"'
        : '<img src="' + esc(b) + '"' + (set ? ' srcset="' + esc(set) + '" sizes="100vw"' : '');
    }
    img += ' alt="' + esc(E.alt || '') + '" fetchpriority="high" decoding="async">';
    var film = mitFilm ? ' data-film="' + esc(fq || fh) + '"' + (fh ? ' data-film-handy="' + esc(fh) + '"' : '') + (h.startfilmSchleife ? ' data-schleife' : '') +
      ' data-ende="' + esc(b) + '"' + (set ? ' data-ende-set="' + esc(set) + '"' : '') + (hb ? ' data-ende-handy="' + esc(hb) + '"' : '') : '';
    var wege = einblickWege(co, E), wk = wege.filter(function (x) { return !x.link; }), wl = wege.filter(function (x) { return x.link; });
    var knoepfe = wk.length ? '<div class="ims__wege">' + wk.map(function (x, i) {
      return '<a class="btn ims__weg' + (i ? ' btn--ghost' : '') + (x.tel ? ' ims__weg--tel' : '') + '" href="' + esc(x.href) + '">' + (x.tel ? icon('phone') : '') + esc(x.t) + '</a>';
    }).join('') + '</div>' : heroBtns(h, f);
    var hw = String(E.hinweis || (mitFilm ? h.startfilmHinweis : '') || '').trim(), unter = String(E.unterschrift || '').trim();
    return '<section class="hero ims" id="start" aria-labelledby="ims-titel" data-ton="abend" data-ton-dunkel data-ims>' +
      '<div class="ims__bild"><div class="eb__foto ims__foto"' + film + '><div class="eb__zoom"><picture>' + quellen + img + '</picture></div></div>' +
        (hw ? '<p class="ims__hinweis">' + esc(hw) + '</p>' : '') + '</div>' +
      '<div class="wrap ims__text"><h1 id="ims-titel">' + esc(h.titel) + '</h1>' +
        '<div class="ims__unten">' + (h.text ? '<p class="ims__lead">' + esc(h.text) + '</p>' : '') +
          '<div class="ims__tun">' + knoepfe + (wl.length ? '<p class="ims__frage"><a href="' + esc(wl[0].href) + '">' + esc(wl[0].t) + '</a></p>' : '') + '</div>' +
          (unter ? '<p class="ims__ort">' + esc(unter) + '</p>' : '') + '</div></div>' +
      '</section>';
  }

  /* ---------- Referenzen (Runde 36): «Gebaut und verkauft.» ----------
     Pro Projekt eine grosse Tafel: der Ort sehr gross, darunter das erste Foto (eigene Fotos, «Foto»), daneben die
     Eckdaten aus projekte.gruppen[i].fakten (Art, Bauzeit, Fertig, Stand) und die übrigen Fotos klein (Grossansicht).
     Ein Foto gehört zum Projekt, wenn sein Titel mit dem Namen beginnt («Würenlingen · Küche»). Projekte ohne Foto
     (z.B. bewilligt und verkauft) stehen am Schluss als Zeile mit ihren Eckdaten. Nichts klebt, der Ort gleitet beim
     Scrollen etwas seitwärts (initImmo36). Der Text mit den Zeilen pro Projekt (projekte.text) steht nicht mehr auf
     der Startseite: dieselben Angaben stehen auf den Tafeln. */
  function referenzenImmo(co) {
    var P = co.projekte || {}, items = list(P.liste).filter(function (x) { return x && x.bild; });
    if (!P.aktiv || !items.length || !list(P.gruppen).length) return '';
    var G = list(P.gruppen).filter(function (g) { return g && String(g.name || '').trim(); });
    var gehoert = function (x, n) { var t = String(x.titel || '').trim(); return t === n || t.indexOf(n + ' ') === 0; };
    var vergeben = {};
    var tafeln = G.map(function (g) {
      var n = String(g.name).trim(), idx = [];
      items.forEach(function (x, i) { if (!vergeben[i] && gehoert(x, n)) { idx.push(i); vergeben[i] = true; } });
      return { g: g, n: n, idx: idx };
    });
    var rest = items.map(function (x, i) { return i; }).filter(function (i) { return !vergeben[i]; });
    var ohneOrt = function (t, n) { var s = String(t || '').trim(); return n && s.indexOf(n) === 0 ? s.slice(n.length).replace(/^\s*[·,]\s*/, '') : kommaRoh(s); };
    var bildTag = function (x, sizes, gross) {
      var alt = x.alt && x.alt !== x.titel ? x.alt : '', b = String(x.bild).trim(), k = kleinFassung(x);
      if (/^assets\/img\/.+-(600|900|1200)\.jpg$/.test(b)) return pic(b, alt, sizes, false, gross);
      return '<img src="' + esc(b) + '"' + webpAttr(k, b, sizes) + ' alt="' + esc(alt) + '" loading="lazy" decoding="async">';
    };
    var klein = function (i, n) {
      var x = items[i], t = ohneOrt(x.titel, n);
      return '<li><button type="button" class="imr__klein" data-lb="' + i + '">' + bildTag(x, '(max-width: 760px) 30vw, 200px') +
        '<span class="sr">' + esc((t || 'Foto') + ' vergrössern') + '</span></button><span class="imr__klein-t" aria-hidden="true">' + esc(t) + '</span></li>';
    };
    var fakten = function (g) {
      var L = faktenListe(g.fakten);
      return L.length ? '<dl class="imr__fakten">' + L.map(function (x) {
        return '<div><dt' + (x.name ? '>' + esc(x.name) : ' class="sr">Angabe') + '</dt><dd>' + esc(x.wert) + '</dd></div>';
      }).join('') + '</dl>' : '';
    };
    var mitFoto = tafeln.filter(function (t) { return t.idx.length; }), ohne = tafeln.filter(function (t) { return !t.idx.length; });
    var html = mitFoto.map(function (t, j) {
      var i0 = t.idx[0], x0 = items[i0], note = String(x0.hinweis || '').trim() || 'Foto', zeile = ohneOrt(x0.titel, t.n);
      return '<article class="imr__projekt' + (j % 2 ? ' imr__projekt--rechts' : '') + '" aria-labelledby="imr-' + slugVon(t.n) + '">' +
        '<h3 class="imr__name" id="imr-' + slugVon(t.n) + '"><span>' + esc(t.n) + '</span></h3>' +
        '<figure class="imr__bild"><button type="button" class="imr__foto" data-lb="' + i0 + '">' +
          bildTag(x0, '(max-width: 760px) 100vw, (max-width: 1279px) 64vw, 860px', true) +
          '<span class="sr">' + esc((zeile || t.n) + ' vergrössern') + '</span></button>' +
          '<span class="imr__tag">' + esc(note) + '</span>' + (zeile ? '<figcaption>' + esc(zeile) + '</figcaption>' : '') + '</figure>' +
        '<div class="imr__daten">' + fakten(t.g) +
          (t.idx.length > 1 ? '<ul class="imr__reihe" aria-label="' + esc('Weitere Fotos: ' + t.n) + '">' + t.idx.slice(1).map(function (i) { return klein(i, t.n); }).join('') + '</ul>' : '') +
          mehrProjekt(co, t.n) + '</div></article>';
    }).join('');
    html += ohne.length ? '<div class="imr__weitere">' + ohne.map(function (t) {
      return '<article class="imr__zeile" aria-labelledby="imr-' + slugVon(t.n) + '"><h3 class="imr__name imr__name--klein" id="imr-' + slugVon(t.n) + '"><span>' + esc(t.n) + '</span></h3>' +
        fakten(t.g) + mehrProjekt(co, t.n) + '</article>';
    }).join('') + '</div>' : '';
    if (rest.length) html += '<ul class="imr__reihe imr__reihe--rest" aria-label="Weitere Fotos">' + rest.map(function (i) { return klein(i, ''); }).join('') + '</ul>';
    var hw = String(P.hinweis || '').trim();
    return '<section class="sec imr" id="projekte" aria-labelledby="imr-titel" data-imr><div class="wrap">' +
      '<div class="imr__kopf">' + kicker(P.kicker) + '<h2 id="imr-titel">' + esc(P.titel) + '</h2>' + (hw ? '<p class="imr__hinweis">' + esc(hw) + '</p>' : '') + '</div>' +
      html + '</div></section>';
  }

  /* ---------- Zahlen (Runde 36) ----------
     Jede Zahl sehr gross, rechts davon eine Masslinie, deren Länge zur Zahl passt (die grösste Zahl ist die ganze Linie,
     alle beginnen am selben Strich). Die Linien ziehen sich beim ersten Anschauen (initImmo36), die Zahlen stehen sofort
     richtig da. Der Satz zur Familie bleibt darunter (zahlen.hinweis). */
  function zahlenImmo(co) {
    var Z = co.zahlen || {};
    var items = list(Z.liste).filter(function (x) { return String(x.wert || '').trim(); });
    if (!Z.aktiv || !items.length) return '';
    var num = function (w) { var m = /\d+(?:['’]\d{3})*(?:[.,]\d+)?/.exec(String(w)); return m ? parseFloat(m[0].replace(/['’]/g, '').replace(',', '.')) : NaN; };
    var max = 0;
    items.forEach(function (x) { var v = num(x.wert); if (v > max) max = v; });
    var t = String(Z.titel || '').trim();
    return '<section class="sec imzahl" id="zahlen" ' + (t ? 'aria-labelledby="zahlen-titel"' : 'aria-label="Zahlen"') + ' data-imzahl><div class="wrap">' +
      '<div class="imzahl__kopf">' + kicker(Z.kicker) + (t ? '<h2 class="zahlen__titel" id="zahlen-titel">' + esc(t) + '</h2>' : '') + '</div>' +
      '<ul class="imzahl__liste">' + items.map(function (x) {
        var w = String(x.wert).trim(), v = num(w), a = max > 0 && v >= 0 ? clamp(v / max, 0.03, 1) : 1;
        return '<li class="imzahl__zeile" style="--anteil:' + a.toFixed(4) + '"><p class="imzahl__wert">' + esc(w) + '</p>' +
          '<div class="imzahl__rechts"><div class="imzahl__mass" aria-hidden="true"><i></i></div>' +
          '<div class="imzahl__info">' + (x.titel ? '<p class="imzahl__titel">' + esc(x.titel) + '</p>' : '') + (x.text ? '<p class="imzahl__text">' + esc(x.text) + '</p>' : '') + '</div></div></li>';
      }).join('') + '</ul>' +
      (String(Z.hinweis || '').trim() ? '<p class="zahlen__hinweis imzahl__hinweis">' + esc(Z.hinweis) + '</p>' : '') +
      '</div></section>';
  }

  /* ---------- Klingnau im Bau (Runde 36): der Zeitraffer folgt dem Scrollen ----------
     story.zeitraffer: aktiv, film (4:3), filmHandy (2:3, Ausschnitt), hinweis (leer: «Zeitraffer»), laenge (Bildschirme,
     1.5 bis 6), kapitel (Name des Ablaufs mit den Monaten, leer: der Ablauf mit «Zeitraffer» im Hinweis). Die Monate sind
     die Bilder dieses Ablaufs (story.kapitel[i].phasen: titel = Monat und Jahr, text, bild, alt); im Film liegen sie
     gleichmässig verteilt, das erste Bild des Films ist der erste Monat, das letzte der letzte. Unten eine Zeitleiste
     mit allen Monaten dazwischen. Ein Klick auf einen Monat scrollt dorthin. Ohne Bewegung, beim Datensparen, im Admin
     und auf niedrigen Bildschirmen klebt nichts: Das Bild des gewählten Monats steht, die Monate sind Knöpfe.
     Filme: echter Zeitraffer der Baustellenkamera (Bilder aus assets/filme/klingnau-zeitraffer), H.264 ohne B-Frames,
     Schlüsselbild alle 8 Bilder, ohne Ton und Metadaten. Fehlt der Bereich, gilt der Ablauf wie bisher (story()). */
  var IMZ_MONATE = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
  function monatVon(t) {
    var m = /([A-Za-zÄÖÜäöü]+)\s+(\d{4})/.exec(String(t || ''));
    if (!m) return null;
    var i = IMZ_MONATE.indexOf(m[1].charAt(0).toUpperCase() + m[1].slice(1).toLowerCase());
    return i < 0 ? null : (+m[2]) * 12 + i;
  }
  function zeitrafferKapitel(co) {
    var s = co.story || {}, Z = s.zeitraffer || {};
    if (!s.aktiv || !Z.aktiv || !(String(Z.film || '').trim() || String(Z.filmHandy || '').trim())) return null;
    var K = list(s.kapitel).filter(function (k) { return k && k.aktiv !== false && phasenOf(k).length > 1; });
    var name = String(Z.kapitel || '').trim();
    var k = (name && K.filter(function (x) { return String(x.name || '').trim() === name; })[0]) ||
      K.filter(function (x) { return /zeitraffer/i.test(String(x.hinweis || '') + ' ' + String(x.film || '')); })[0];
    return k ? { s: s, Z: Z, k: k, P: phasenOf(k) } : null;
  }
  function zeitrafferFilm() { return !PREVIEW && filmeErlaubt() && W.innerHeight >= 500; }
  function zeitrafferImmo(co) {
    var zk = zeitrafferKapitel(co);
    if (!zk) return '';
    var s = zk.s, Z = zk.Z, P = zk.P, n = P.length, letzte = P[n - 1];
    var hw = String(Z.hinweis || zk.k.hinweis || '').trim() || 'Zeitraffer';
    var M = P.map(function (p) { return monatVon(p.titel); });
    var mitSkala = M.every(function (m, i) { return m !== null && (!i || m > M[i - 1]); }) && M[n - 1] - M[0] <= 48;
    var laenge = clamp(zahl(Z.laenge) || 2.5, 1.5, 6), film = zeitrafferFilm();
    var phasen = P.map(function (p, i) {
      var an = i === n - 1;
      return '<li class="imz__phase' + (an ? ' is-an' : '') + '" data-bild="' + esc(p.bild) + '" data-titel="' + esc(p.titel || '') + '" data-alt="' + esc(p.alt || p.titel || '') + '">' +
        '<button type="button" data-imz-i="' + i + '" aria-pressed="' + an + '"><span class="imz__monat">' + esc(p.titel || '') + '</span>' +
        (p.text ? '<span class="imz__satz">' + esc(p.text) + '</span>' : '') + '</button></li>';
    }).join('');
    var skala = '';
    if (mitSkala) {
      var a = M[0], e = M[n - 1], span = Math.max(1, e - a), striche = '';
      for (var m = a; m <= e; m++) {
        var mon = m % 12, key = M.indexOf(m) >= 0;
        striche += '<span class="imz__strich' + (key ? ' imz__strich--monat' : '') + '" style="--x:' + ((m - a) / span).toFixed(4) + '"><i>' + IMZ_MONATE[mon].charAt(0) + '</i>' +
          (mon === 0 || (m === a && mon <= 9) ? '<b>' + Math.floor(m / 12) + '</b>' : '') + '</span>';   /* Jahr am Januar (am Anfang nur mit Platz bis zum Januar) */
      }
      skala = '<div class="imz__skala" aria-hidden="true" style="--imz-p:1">' + striche + '<span class="imz__marke"></span></div>';
    }
    return '<section class="sec imz' + (film ? ' imz--film' : ' imz--ruhig') + '" id="ablauf" aria-labelledby="imz-titel" data-ton="anthrazit" data-ton-dunkel data-imz data-eigene-bewegung' +
      ' data-film="' + esc(String(Z.film || '').trim()) + '" data-film-handy="' + esc(String(Z.filmHandy || '').trim()) + '"' +
      ' data-monate="' + (mitSkala ? M.join(',') : '') + '" style="--imz-l:' + laenge + '">' +
      '<div class="imz__bahn"><div class="imz__buehne">' +
        '<div class="imz__kopf">' + kicker(s.kicker) + '<h2 id="imz-titel">' + esc(s.titel) + '</h2>' + (s.text ? '<p class="imz__text">' + esc(s.text) + '</p>' : '') + '</div>' +
        '<figure class="imz__rahmen" role="img" aria-label="' + esc(letzte.alt || letzte.titel || s.titel || '') + '">' +
          '<img class="imz__bild" src="' + esc(letzte.bild) + '" alt="" loading="lazy" decoding="async">' +
          '<span class="imz__hinweis">' + esc(hw) + '</span><span class="imz__datum" aria-hidden="true">' + esc(letzte.titel || '') + '</span></figure>' +
        '<div class="imz__zeit"><ol class="imz__phasen" aria-label="Monate">' + phasen + '</ol>' + skala + '</div>' +
      '</div></div></section>';
  }

  /* ---------- Angebot (Runde 36, leistungen.darstellung «verzeichnis») ----------
     Ein Verzeichnis statt Karten: die Gruppen (Für Eigentümer, Eigene Projekte, Für Käufer und Mieter) mit grossen
     Titeln, darunter der erste Satz. Der Titel führt zur Unterseite (oder zum Formular mit dem Thema). Am PC steht rechts
     eine Vorschau, die mitläuft: das Foto oder die Zeichnung der Leistung, auf die man zeigt oder die in der Mitte steht.
     Am Handy nur die Liste. */
  function angebotImmo(co, L, items) {
    var gruppen = [], sizes = '(max-width: 960px) 1px, 34vw';
    items.forEach(function (x, i) {
      var g = String(x.gruppe || '').trim(), G = gruppen.filter(function (q) { return q.t === g; })[0];
      if (!G) gruppen.push(G = { t: g, l: [] });
      G.l.push({ x: x, i: i });
    });
    var reihe = [];
    gruppen.forEach(function (G) { G.l.forEach(function (o) { reihe.push(o); }); });
    var vorschau = reihe.map(function (o, j) {
      var x = o.x, b = String(x.bild || '').trim(), z = String(x.zeichnung || '').trim(), f = String(x.fokus || '').trim(), media;
      if (b) {
        var k = kleinFassung(x);
        media = spaet(/^assets\/img\/.+-(600|900|1200)\.jpg$/.test(b) ? pic(b, '', sizes) :
          '<img src="' + esc(b) + '"' + webpAttr(k, b, sizes) + ' alt="" loading="lazy" decoding="async">') +
          '<span class="ima__tag">' + esc(String(x.hinweis || '').trim() || 'Foto') + '</span>' + (x.bildtext ? '<span class="ima__unter">' + esc(x.bildtext) + '</span>' : '');
      } else {
        media = '<div class="ima__plan">' + karteSvg(KARTE_ZEICHNUNG.indexOf(z) >= 0 ? z : 'parzelle') + '</div><span class="ima__tag">Zeichnung, Beispiel</span>';
      }
      return '<figure class="ima__bild' + (b ? '' : ' ima__bild--plan') + (j ? '' : ' is-an') + '" data-i="' + o.i + '"' +
        (b && /^-?\d{1,3}(\.\d+)?% -?\d{1,3}(\.\d+)?%$/.test(f) ? ' style="--fokus:' + f + '"' : '') + '>' + media + '</figure>';
    }).join('');
    var liste = gruppen.map(function (G) {
      return '<li class="ima__gruppe">' + (G.t ? '<h3 class="ima__gtitel">' + esc(G.t) + '</h3>' : '') + '<ul>' + G.l.map(function (o) {
        var x = o.x, s = (x.seite && seiteFinden(co, x.seite)) || seiteZuKarte(co, x), satz = satzTeile(x.text)[0];
        var titel = seiteAn(s) ? '<a href="' + esc(seiteHref('immobilien', s.slug)) + '" data-us-seite="' + esc(s.slug) + '">' + esc(x.titel) + '</a>'
          : x.thema ? '<a href="#formular" data-thema="' + esc(x.thema) + '">' + esc(x.titel) + '</a>' : esc(x.titel);
        return '<li class="ima__zeile' + (o === reihe[0] ? ' is-an' : '') + '" data-i="' + o.i + '"><h4 class="ima__titel">' + titel + '</h4>' +
          (satz ? '<p class="ima__satz">' + esc(satz) + '</p>' : '') + '</li>';
      }).join('') + '</ul></li>';
    }).join('');
    return '<section class="sec ima" id="angebot" aria-labelledby="ima-titel" data-ima><div class="wrap">' +
      '<div class="ima__kopf">' + kicker(L.kicker) + '<h2 id="ima-titel">' + esc(L.titel) + '</h2>' + (L.text ? '<p class="lead">' + esc(L.text) + '</p>' : '') + '</div>' +
      '<div class="ima__raster"><ul class="ima__liste">' + liste + '</ul>' +
      '<div class="ima__vorschau" aria-hidden="true"><div class="ima__vorschau-in">' + vorschau + '</div></div></div>' +
      '</div></section>';
  }

  /* ---------- So arbeiten wir (Runde 36) ----------
     Drei Punkte versetzt wie Seiten eines Bildbands, jedes Foto in eigener Grösse (hoch, quer, hoch). Die Fotos laufen
     beim Scrollen etwas langsamer als die Seite (initImmo36, nicht am Handy). Ohne Fotos bleibt die Liste wie bisher. */
  function werteImmo(co) {
    var V = co.werte || {};
    if (!V.aktiv) return '';
    var L = list(V.liste).filter(function (x) { return x && (String(x.titel || '').trim() || String(x.text || '').trim()); });
    if (!L.length) return '';
    if (!L.some(function (x) { return String(x.bild || '').trim(); })) return values(co);
    return '<section class="sec imw" id="werte" aria-labelledby="imw-titel"><div class="wrap">' +
      '<div class="imw__kopf">' + kicker(V.kicker) + '<h2 class="values-title" id="imw-titel">' + esc(V.titel) + '</h2></div>' +
      '<ul class="imw__liste">' + L.map(function (x, i) {
        var b = String(x.bild || '').trim();
        return '<li class="imw__punkt imw__punkt--' + (i % 3 + 1) + '">' + (b ? '<div class="imw__bild" data-imw-par>' + werteBild(x) + '</div>' : '') +
          '<div class="imw__text"><h3>' + esc(x.titel) + '</h3>' + (x.text ? '<p>' + esc(x.text) + '</p>' : '') + '</div></li>';
      }).join('') + '</ul></div></section>';
  }

  /* ---------- Bewegung (Runde 36) ----------
     Ein Scroll-Takt für alles: Startbild atmet (etwas langsamer als die Seite, leicht grösser), die Orte der Referenzen
     gleiten seitwärts, die Fotos bei «So arbeiten wir» laufen langsamer, das Angebot zeigt die Leistung in der Mitte.
     Masslinien der Zahlen ziehen sich einmal. Nichts davon bei «Bewegung reduzieren», im Admin und am Handy (ausser
     den Masslinien, dem Zeitraffer und dem Angebot am PC). */
  function initImmo36() {
    if (PAGE !== 'immobilien' || !D.querySelector('[data-ims], [data-imr], [data-imzahl], [data-imz], [data-ima], .imw')) return;
    var cs = W.getComputedStyle(D.documentElement);
    if (!String(cs.getPropertyValue('--ton-putz-bg') || '').trim()) BODY.classList.add('im-ton-selbst');
    var ruhig = function () { return REDUCED || PREVIEW || !!(RUHIG && RUHIG.matches); };
    var mqKlein = W.matchMedia ? W.matchMedia('(max-width: 760px), (hover: none) and (pointer: coarse)') : null;
    var mqPc = W.matchMedia ? W.matchMedia('(min-width: 961px)') : null;
    var ims = D.querySelector('[data-ims]'), zoom = ims && ims.querySelector('.eb__zoom');
    var namen = [].slice.call(D.querySelectorAll('.imr__name > span'));
    var par = [].slice.call(D.querySelectorAll('[data-imw-par]'));
    var ima = D.querySelector('[data-ima]');
    /* Orte der Referenzen: Schrift so gross, dass auch lange Namen in die Zeile passen */
    function namenPassen() {
      namen.forEach(function (sp) {
        var h = sp.parentNode;
        h.style.fontSize = '';
        var w = h.clientWidth, s = sp.scrollWidth;
        if (w > 0 && s > w) h.style.fontSize = (parseFloat(W.getComputedStyle(h).fontSize) * w / s * 0.98).toFixed(1) + 'px';
      });
    }
    namenPassen();
    on(W, 'resize', namenPassen);
    if (D.fonts && D.fonts.ready) D.fonts.ready.then(function () { if (namen.length && namen[0].isConnected) namenPassen(); });
    /* Grossansicht der Referenzen */
    var imr = D.querySelector('[data-imr]');
    if (imr) {
      var P = (C.immobilien && C.immobilien.projekte) || {};
      var lbItems = list(P.liste).filter(function (x) { return x && x.bild; }).map(function (x) {
        return { bild: projektGross(x), titel: kommaRoh(x.titel), hinweis: String(x.hinweis || '').trim(), alt: x.alt || '' };
      });
      on(imr, 'click', function (e) { var b = e.target.closest && e.target.closest('[data-lb]'); if (b) lightbox(lbItems, +b.getAttribute('data-lb'), b); });
    }
    /* Masslinien: ziehen sich, sobald die Zeile zur Hälfte zu sehen ist */
    var zeilen = [].slice.call(D.querySelectorAll('.imzahl__zeile'));
    if (zeilen.length) {
      if (ruhig() || !('IntersectionObserver' in W)) zeilen.forEach(function (z) { z.classList.add('is-da'); });
      else {
        var zio = new IntersectionObserver(function (en) {
          en.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('is-da'); zio.unobserve(e.target); } });
        }, { threshold: 0.5 });
        zeilen.forEach(function (z) { z.classList.add('is-wartet'); zio.observe(z); });
        offs.push(function () { zio.disconnect(); });
        ruhigAn(function () { zio.disconnect(); zeilen.forEach(function (z) { z.classList.add('is-da'); }); });
      }
    }
    /* Angebot: Vorschau zur Leistung, auf die man zeigt (Maus, Fokus) oder die in der Mitte steht */
    var imaZeilen = ima ? [].slice.call(ima.querySelectorAll('.ima__zeile')) : [], imaBilder = ima ? [].slice.call(ima.querySelectorAll('.ima__bild')) : [];
    var imaZeig = -1, imaHand = 0;
    function imaSetzen(i) {
      if (i === imaZeig) return;
      imaZeig = i;
      imaZeilen.forEach(function (z) { z.classList.toggle('is-an', z.getAttribute('data-i') === String(i)); });
      imaBilder.forEach(function (b) { b.classList.toggle('is-an', b.getAttribute('data-i') === String(i)); });
    }
    if (ima) {
      bildNah(ima, '120% 0px');
      imaZeilen.forEach(function (z) {
        var i = +z.getAttribute('data-i');
        on(z, 'mouseenter', function () { imaHand = Date.now(); imaSetzen(i); });
        on(z, 'focusin', function () { imaHand = Date.now(); imaSetzen(i); });
      });
    }
    var raf = 0;
    function takt() {
      raf = 0;
      var vh = W.innerHeight, bewegt = !ruhig(), klein = !!(mqKlein && mqKlein.matches);
      if (zoom && bewegt) {
        var r = ims.getBoundingClientRect();
        if (r.bottom > 0) {
          var k = clamp(-r.top / Math.max(1, r.height), 0, 1);
          zoom.style.transform = 'translate3d(0,' + (k * r.height * 0.2).toFixed(1) + 'px,0) scale(' + (1 + k * 0.06).toFixed(4) + ')';
        }
      }
      if (bewegt && !klein) {
        namen.forEach(function (sp) {
          var r = sp.parentNode.getBoundingClientRect();
          if (r.bottom < -vh * 0.2 || r.top > vh * 1.2) return;
          var k = clamp((vh - r.top) / (vh + r.height), 0, 1);
          sp.style.transform = 'translate3d(' + ((0.5 - k) * 7).toFixed(2) + 'vw,0,0)';
        });
        par.forEach(function (el) {
          var r = el.getBoundingClientRect();
          if (r.bottom < -vh * 0.2 || r.top > vh * 1.2) return;
          var d = (r.top + r.height / 2 - vh / 2) / vh;
          el.style.transform = 'translate3d(0,' + (d * 46).toFixed(1) + 'px,0)';
        });
      }
      if (ima && mqPc && mqPc.matches && Date.now() - imaHand > 1600) {
        var best = -1, bd = Infinity;
        imaZeilen.forEach(function (z) {
          var r = z.getBoundingClientRect(), d = Math.abs(r.top + r.height / 2 - vh * 0.48);
          if (r.bottom > 0 && r.top < vh && d < bd) { bd = d; best = +z.getAttribute('data-i'); }
        });
        if (best >= 0) imaSetzen(best);
      }
    }
    function los() { if (!raf) raf = requestAnimationFrame(takt); }
    on(W, 'scroll', los, { passive: true });
    on(W, 'resize', los);
    ruhigAn(function () {
      if (zoom) zoom.style.transform = '';
      namen.forEach(function (sp) { sp.style.transform = ''; });
      par.forEach(function (el) { el.style.transform = ''; });
    });
    offs.push(function () { if (raf) cancelAnimationFrame(raf); raf = 0; });
    takt();
    initZeitraffer();
  }

  /* Zeitraffer: Film als Blob (wie die Kameraflüge, CSP media-src blob:), lädt etwa einen Bildschirm vor dem Abschnitt.
     Bis er da ist, steht das Bild des Monats, der gerade dran ist. */
  function initZeitraffer() {
    var sec = D.querySelector('[data-imz]');
    if (!sec) return;
    var bahn = sec.querySelector('.imz__bahn'), buehne = sec.querySelector('.imz__buehne'), rahmen = sec.querySelector('.imz__rahmen');
    var img = sec.querySelector('.imz__bild'), datum = sec.querySelector('.imz__datum'), skala = sec.querySelector('.imz__skala');
    var ph = [].slice.call(sec.querySelectorAll('.imz__phase')), n = ph.length;
    if (!n || !bahn || !buehne || !rahmen) return;
    var M = (sec.getAttribute('data-monate') || '').split(',').filter(function (x) { return x !== ''; }).map(Number);
    var quer = sec.getAttribute('data-film') || '', hoch = sec.getAttribute('data-film-handy') || quer;
    var mqHoch = W.matchMedia ? W.matchMedia(IMS_HANDY) : null;
    var aktiv = -1, v = null, url = '', geladen = '', dauer = 0, bereit = false, ist = -1, raf = 0, nah = false, tot = false;
    function filmModus() { return sec.classList.contains('imz--film'); }
    function phase(i) {
      if (i === aktiv) return;
      aktiv = i;
      ph.forEach(function (li, j) {
        li.classList.toggle('is-an', j === i);
        var b = li.querySelector('button');
        if (b) b.setAttribute('aria-pressed', j === i ? 'true' : 'false');
      });
      if (datum) datum.textContent = ph[i].getAttribute('data-titel') || '';
      rahmen.setAttribute('aria-label', ph[i].getAttribute('data-alt') || '');
    }
    function bild(i) { var b = ph[i].getAttribute('data-bild'); if (b && img.getAttribute('src') !== b) img.setAttribute('src', b); }
    function kalender(f) {
      if (M.length !== n || n < 2) return f;
      var x = f * (n - 1), i = Math.min(n - 2, Math.floor(x)), t = x - i;
      return (M[i] + (M[i + 1] - M[i]) * t - M[0]) / Math.max(1, M[n - 1] - M[0]);
    }
    function marke(f) { if (skala) skala.style.setProperty('--imz-p', kalender(f).toFixed(4)); }
    function fortschritt() {
      var r = bahn.getBoundingClientRect(), top = parseFloat(W.getComputedStyle(buehne).top) || 0;
      var strecke = bahn.offsetHeight - buehne.offsetHeight;
      return strecke > 0 ? clamp((top - r.top) / strecke, 0, 1) : 1;
    }
    function aufgeben() {
      tot = true;
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      if (v) { filmWeg(v); v = null; }
      if (url) { URL.revokeObjectURL(url); url = ''; }
      sec.classList.remove('imz--film', 'imz--laeuft');
      sec.classList.add('imz--ruhig');
      phase(n - 1); bild(n - 1); marke(1);
    }
    function laden() {
      if (tot || !filmModus()) return;
      var src = mqHoch && mqHoch.matches ? hoch : quer;
      if (!src || geladen === src) return;
      geladen = src; bereit = false;
      if (v) v.classList.remove('is-an');
      sec.classList.remove('imz--laeuft');
      if (!W.fetch || !W.URL || !URL.createObjectURL) { aufgeben(); return; }
      fetch(src, { credentials: 'same-origin' }).then(function (res) {
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res.blob();
      }).then(function (blob) {
        if (tot || geladen !== src || !sec.isConnected) return;
        if (url) URL.revokeObjectURL(url);
        url = URL.createObjectURL(blob);
        if (!v) {
          v = filmEl('imz__film', url, '', false, 'auto');
          on(v, 'loadeddata', function () {
            dauer = v.duration || 0;
            bereit = isFinite(dauer) && dauer > 0;
            if (!bereit) return;
            try { v.currentTime = Math.max(0, ist) * dauer; } catch (e) { /* egal */ }
          });
          on(v, 'seeked', function () {
            if (bereit && !v.classList.contains('is-an')) nachBild(v, function () { if (v && bereit) { v.classList.add('is-an'); sec.classList.add('imz--laeuft'); } });
            weiter();
          });
          on(v, 'error', aufgeben);
          rahmen.insertBefore(v, img.nextSibling);
        } else {
          v.src = url;
          v.load();
        }
      }).catch(aufgeben);
    }
    function schritt() {
      raf = 0;
      if (tot || !filmModus()) return;
      var ziel = fortschritt();
      ist = ist < 0 ? ziel : ist + (ziel - ist) * 0.24;
      if (Math.abs(ziel - ist) < 0.0008) ist = ziel;
      var i = Math.round(ist * (n - 1));
      phase(i); marke(ist);
      if (bereit && v) {
        var t = ist * dauer;
        if (!v.seeking && Math.abs(v.currentTime - t) > 0.04) { try { v.currentTime = t; } catch (e) { /* egal */ } }
      } else bild(i);
      if (ist !== ziel) raf = requestAnimationFrame(schritt);
    }
    function weiter() { if (!raf && nah && !tot && filmModus()) raf = requestAnimationFrame(schritt); }
    function modus() {
      if (tot) return;
      var film = zeitrafferFilm() && !!(quer || hoch);
      sec.classList.toggle('imz--film', film);
      sec.classList.toggle('imz--ruhig', !film);
      if (!film) { sec.classList.remove('imz--laeuft'); if (v) v.classList.remove('is-an'); phase(n - 1); bild(n - 1); marke(1); return; }
      if (nah) laden();
      ist = -1; weiter();
    }
    on(sec, 'click', function (e) {
      var b = e.target.closest && e.target.closest('[data-imz-i]');
      if (!b) return;
      var i = +b.getAttribute('data-imz-i'), f = n > 1 ? i / (n - 1) : 1;
      if (!filmModus()) { phase(i); bild(i); marke(f); return; }
      var r = bahn.getBoundingClientRect(), top = parseFloat(W.getComputedStyle(buehne).top) || 0;
      var y = W.scrollY + r.top - top + f * (bahn.offsetHeight - buehne.offsetHeight);
      W.scrollTo({ top: Math.round(y), behavior: REDUCED ? 'auto' : 'smooth' });
    });
    if ('IntersectionObserver' in W) {
      var io = new IntersectionObserver(function (en) {
        nah = en[en.length - 1].isIntersecting;
        if (nah) { laden(); weiter(); }
      }, { rootMargin: '100% 0px 100% 0px' });
      io.observe(sec);
      offs.push(function () { io.disconnect(); });
    } else { nah = true; laden(); }
    on(W, 'scroll', weiter, { passive: true });
    on(W, 'resize', modus);
    if (mqHoch && mqHoch.addEventListener) on(mqHoch, 'change', function () { if (filmModus()) laden(); });
    ruhigAn(aufgeben);
    offs.push(function () { tot = true; if (raf) cancelAnimationFrame(raf); if (v) filmWeg(v); v = null; if (url) URL.revokeObjectURL(url); url = ''; });
    modus();
  }

  /* === R33 Immobilien: Verkaufen, Interessentenliste und Kontakt mit drei Wegen ===
     Nur auf der Seite der Adera Immobilien AG. Der Kontakt hat drei Wege als Reiter (Planregister): Grundstück oder
     Liegenschaft anbieten (immobilien.verkaufen, art=grundstueck), Interessentenliste für neue Projekte
     (immobilien.interessenten, art=interessent) und die allgemeine Anfrage (das bisherige Formular, unverändert).
     Die zwei neuen Formulare samt Situationsplan liegen in assets/js/immo-kontakt.js und assets/css/immo-kontakt.css.
     Sie kommen erst, wenn der Kontakt näher kommt oder ein Link dorthin führt. Gesendet wird an api/kontakt.php.
     Links mit #formular und einem Thema (Angebot, Band, Objekte) gehen auf den passenden Weg.
     Fehlt ein Bereich in älteren gespeicherten Inhalten, gilt content.js (wie planhausOf). */
  function immoTeil(co, k) {
    var v = co && co[k];
    if (v === undefined) { var d = W.ADERA_CONTENT && W.ADERA_CONTENT.immobilien; v = d && d[k]; }
    return v && typeof v === 'object' ? v : null;
  }
  /* Runde 35: vierter Weg «Bewertung» (immobilien.bewertung, art=bewertung), nach Verkaufen */
  var IK_STD = { verkaufen: ['Verkaufen', 'Grundstück oder Liegenschaft anbieten'], bewertung: ['Bewertung', 'Was ist meine Liegenschaft wert?'],
    interessent: ['Kaufen und mieten', 'Interessentenliste für neue Projekte'], anfrage: ['Allgemeine Anfrage', 'Umbau, Vermietung oder eine andere Frage'] };
  function ikWege(co) {
    var K = co.kontakt || {}, w = list(K.wege), V = immoTeil(co, 'verkaufen'), I = immoTeil(co, 'interessenten'), B = immoTeil(co, 'bewertung');
    if (!w.length) { var d = immoTeil(W.ADERA_CONTENT && W.ADERA_CONTENT.immobilien, 'kontakt'); w = list(d && d.wege); }
    return ['verkaufen', 'bewertung', 'interessent', 'anfrage'].filter(function (id) {
      return id === 'anfrage' || (id === 'verkaufen' ? V && V.aktiv : id === 'bewertung' ? B && B.aktiv : I && I.aktiv);
    }).map(function (id) {
      var x = w.filter(function (y) { return y && y.id === id; })[0] || {};
      return { id: id, titel: String(x.titel || '').trim() || IK_STD[id][0], text: String(x.text || '').trim() || IK_STD[id][1] };
    });
  }
  /* Thema eines Links (data-thema) -> Weg */
  function ikThemaWeg(co, th) {
    var V = immoTeil(co, 'verkaufen'), I = immoTeil(co, 'interessenten'), B = immoTeil(co, 'bewertung');
    if (!th) return null;
    if (V && V.aktiv && lines(V.themen).indexOf(th) > -1) return 'verkaufen';
    if (B && B.aktiv && lines(B.themen).indexOf(th) > -1) return 'bewertung';
    if (I && I.aktiv && lines(I.themen).indexOf(th) > -1) return 'interessent';
    return null;
  }
  var IK_SCHLOSS = '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"/></svg>';
  /* Firmenprofil (firma.profilPdf): leer = kein Link */
  function profilLink(co, cls) {
    var p = htPdf(co.firma);   /* ohne javascript:, data: und vbscript: */
    return p ? '<a class="' + cls + '" href="' + esc(p) + '" target="_blank" rel="noopener">' + icon('doc') + '<span>Firmenprofil (PDF)<span class="sr"> (öffnet in neuem Fenster)</span></span></a>' : '';
  }
  function kontaktImmobilien(key, co, vor) {   /* vor: Weg ohne Anker in der Adresse (Unterseiten: nach knopf.art) */
    var wege = ikWege(co);
    if (wege.length < 2) return contact(key, co);
    var K = co.kontakt || {}, f = co.firma;
    var h = String(location.hash || '').slice(1), wahl = h === 'formular' ? 'anfrage' : h;
    if (!wege.some(function (x) { return x.id === wahl; })) wahl = wege.some(function (x) { return x.id === vor; }) ? vor : wege[0].id;
    /* das bisherige Formular unverändert (gleiche IDs, initForms, data-thema) */
    var alt = contact(key, co), fm = alt.slice(alt.indexOf('<form'), alt.lastIndexOf('</form>') + 7);
    /* dort zuerst die Themen, die zu keinem anderen Weg gehören (Bewertung, Umbau, Anderes) */
    var th = themen(co), vorne = th.filter(function (t) { return !ikThemaWeg(co, t); });
    fm = fm.replace('<label for="f-thema">Worum geht es?</label>', '<label for="f-thema">Thema</label>');
    if (vorne.length && vorne.length < th.length) fm = fm.replace(/(<select id="f-thema" name="thema">)[\s\S]*?(<\/select>)/, function (m, a, b) {
      return a + vorne.concat(th.filter(function (t) { return ikThemaWeg(co, t); })).map(function (t) { return '<option>' + esc(t) + '</option>'; }).join('') + b;
    });
    var direkt = '<p class="ik__laden-alt">Lieber direkt? <a href="' + telHref(f.telefon) + '">' + esc(f.telefon).replace(/ /g, '&nbsp;') + '</a> oder <a href="' + esc(mailHref(f.email)) + '">' + esc(f.email) + '</a></p>';
    ikPlanen();
    return '<section class="sec sec--soft ik" id="kontakt" data-ik aria-labelledby="ik-titel"><div class="wrap">' +
      '<div class="sec-head"><div>' + kicker(K.kicker) + '<h2 id="ik-titel">' + esc(K.titel) + '</h2></div>' + (K.text ? '<p class="lead">' + esc(K.text) + '</p>' : '') + '</div>' +
      '<div class="ik__wege' + (wege.length > 3 ? ' ik__wege--vier' : '') + '" role="tablist" aria-label="' + esc(K.titel || 'Kontakt') + '" style="--n:' + wege.length + '">' + wege.map(function (x, i) {
        var an = x.id === wahl;
        return '<button type="button" class="ik__weg" role="tab" id="ik-tab-' + x.id + '" aria-controls="' + x.id + '" aria-selected="' + an + '"' + (an ? '' : ' tabindex="-1"') + ' data-ik-weg="' + x.id + '">' +
          '<b>' + esc(x.titel) + '</b><span class="ik__sub">' + esc(x.text) + '</span></button>';   /* Runde 36: ohne Nummern und Pfeil (keine Abfolge) */
      }).join('') + '</div>' +
      wege.map(function (x) {
        var an = x.id === wahl;
        return '<div class="ik__blatt ik__blatt--' + x.id + '" role="tabpanel" id="' + x.id + '" aria-labelledby="ik-tab-' + x.id + '" tabindex="0"' + (an ? '' : ' hidden') + '>' +
          (x.id === 'anfrage' ? '<div class="ik__anfrage"><div class="ik__anfrage-text"><h3>' + esc(x.titel) + '</h3><p>' + esc(x.text) + '.</p></div>' + fm + '</div>' :
            '<div class="ik__laden" data-ik-laden><p class="ik__laden-t">Formular wird geladen</p><p class="ik__laden-f">Das Formular lässt sich gerade nicht laden.</p>' + direkt + '</div>') + '</div>';
      }).join('') +
      '<div class="ik__direkt">' + contactList(f) + profilLink(co, 'ik__profil') + '</div>' +
    '</div></section>';
  }

  /* Band «Sie möchten verkaufen?»: vier Objektarten zeichnen einen Situationsplan (Beispiel), der Knopf nimmt die
     gewählte Art mit ins Formular. Ohne Verkaufen-Formular bleibt das bisherige Band. */
  function ibPlanSvg() {
    var L = function (d, k) { return '<path class="ib-l' + (k ? ' ' + k : '') + '" pathLength="1" d="' + d + '"/>'; };
    var P = function (d, k) { return '<path class="' + k + '" d="' + d + '"/>'; };
    var T = function (x, y, t, k, a) { return '<text class="ib-t' + (k ? ' ' + k : '') + '" x="' + x + '" y="' + y + '"' + (a ? ' text-anchor="' + a + '"' : '') + '>' + t + '</text>'; };
    var feld = 'M132 112L484 92L514 322L150 336Z';
    var stellen = function (x0, y, n) { var s = ''; for (var i = 0; i < n; i++) s += 'M' + (x0 + i * 26) + ' ' + y + 'v34'; return s + 'M' + x0 + ' ' + y + 'h' + (n - 1) * 26; };
    var haus = function (d) { return P(d, 'ib-haus-f') + L(d, 'ib-haus'); };
    return '<svg class="ib-svg" viewBox="0 0 640 440" aria-hidden="true" focusable="false">' +
      /* Nachbarn, Strasse, Parzelle, Baufeld, Nordpfeil, Massstab, Grenzabstand */
      P('M0 92L96 86M520 60L640 52M556 352L640 349M120 368L0 372M96 86L80 0M520 60L512 0', 'ib-nachbar') +
      L('M0 392H640M0 428H640', 'ib-strasse') + T(320, 414, 'Strasse', 'ib-t--leise', 'middle') +
      L('M96 86L520 60L556 352L120 368Z', 'ib-parzelle') +
      P(feld, 'ib-feld') +
      '<g class="ib-nord"><circle cx="596" cy="104" r="15"/><path d="M596 90l7 22l-7-5l-7 5z"/>' + T(596, 80, 'N', '', 'middle') + '</g>' +
      L('M28 30H188M28 24V36M68 24V36M108 24V36M188 24V36') + T(28, 50, '0', '', 'middle') + T(68, 50, '5', '', 'middle') + T(108, 50, '10', '', 'middle') + T(188, 50, '20 m', '', 'middle') +
      L('M107 228H141M107 222V234M141 222V234') + T(124, 216, '4.00', '', 'middle') +
      /* noch nichts gewählt */
      '<g class="ib-v ib-v--x">' + T(322, 214, 'Ihr Grundstück', 'ib-t--gross', 'middle') + T(322, 236, 'Wählen Sie die Objektart', 'ib-t--leise', 'middle') + '</g>' +
      /* 0 Bauland: Baufeld */
      '<g class="ib-v ib-v--0">' + P(feld, 'ib-feld ib-feld--an') + T(322, 214, 'Bauland', 'ib-t--gross', 'middle') + T(322, 236, 'Baufeld innerhalb der Grenzabstände', 'ib-t--leise', 'middle') + '</g>' +
      /* 1 Einfamilienhaus: Haus mit First, Zufahrt, Bäume */
      '<g class="ib-v ib-v--1">' + haus('M252 158H392V262H252Z') + P('M252 210H392', 'ib-first') + P('M402 262V392M442 262V392', 'ib-weg') +
        '<circle class="ib-baum" cx="190" cy="292" r="16"/><circle class="ib-baum" cx="468" cy="142" r="20"/><circle class="ib-baum" cx="214" cy="150" r="12"/>' +
        T(322, 292, 'Einfamilienhaus', 'ib-t--gross', 'middle') + '</g>' +
      /* 2 Mehrfamilienhaus: Baukörper mit Treppenhaus, Balkone, Parkplätze */
      '<g class="ib-v ib-v--2">' + haus('M192 134H456V286H192Z') + L('M306 184H346V236H306Z', 'ib-kern') +
        L('M204 286v16h70v-16M290 286v16h70v-16M376 286v16h70v-16', 'ib-balkon') + L(stellen(176, 342, 9), 'ib-pp') +
        T(324, 164, 'Mehrfamilienhaus', 'ib-t--gross', 'middle') + '</g>' +
      /* 3 Gewerbe oder gemischt: Winkelbau, Vorplatz, Parkplätze */
      '<g class="ib-v ib-v--3">' + haus('M170 126H474V222H334V304H170Z') + P('M334 222H474V304H334', 'ib-platz') +
        P('M352 304l38-80M384 304l38-80M416 304l38-80M448 304l26-56', 'ib-schraff') + L(stellen(186, 338, 6), 'ib-pp') +
        T(252, 180, 'Gewerbe oder gemischt', 'ib-t--gross', 'middle') + T(404, 270, 'Vorplatz', 'ib-t--leise', 'middle') + '</g>' +
      T(30, 382, 'Beispiel', 'ib-t--leise') + '</svg>';
  }
  /* Band «Sie möchten verkaufen?» (Runde 35): weitere Angaben aus «verkaufen», nur wenn ausgefüllt. leiste: eine Zeile unter
     dem Knopf (Teile mit « · »), antwortzeit, kriterien (name, wert: «Was wir prüfen»), modelle (titel, text). */
  function ibMehr(V) {
    var teile = String(V.leiste || '').split('·').map(function (x) { return x.trim(); }).filter(Boolean);
    var antwort = String(V.antwortzeit || '').trim();
    var kr = list(V.kriterien).filter(function (x) { return x && String(x.name || '').trim() && String(x.wert || '').trim(); }).slice(0, 4);
    var mo = list(V.modelle).filter(function (x) { return x && String(x.titel || '').trim(); }).slice(0, 3);
    return (teile.length ? '<p class="ib__leiste">' + teile.map(function (x) { return '<span>' + esc(x) + '</span>'; }).join('') + '</p>' : '') +
      (antwort ? '<p class="ib__antwort">' + esc(antwort) + '</p>' : '') +
      (kr.length ? '<dl class="ib__kriterien">' + kr.map(function (x) { return '<div><dt>' + esc(String(x.name).trim()) + '</dt><dd>' + esc(String(x.wert).trim()) + '</dd></div>'; }).join('') + '</dl>' : '') +
      (mo.length ? '<ul class="ib__modelle">' + mo.map(function (x) { return '<li><b>' + esc(String(x.titel).trim()) + '</b>' + (String(x.text || '').trim() ? '<span>' + esc(String(x.text).trim()) + '</span>' : '') + '</li>'; }).join('') + '</ul>' : '');
  }
  function bandImmobilien(co) {
    var b = co.band || {}, f = co.firma, V = immoTeil(co, 'verkaufen');
    if (!b.aktiv) return '';
    if (!V || !V.aktiv || b.ziel === 'telefon') return band(co);
    var arten = lines(V.objektarten).slice(0, 4), schritte = lines(V.schritte);
    ikPlanen();
    return '<section class="sec band band--plan ib" id="band" data-ib aria-labelledby="ib-titel"><div class="wrap"><div class="band__box ib__box">' +
      '<div class="ib__text">' + kicker(b.kicker) + '<h2 id="ib-titel">' + esc(b.titel) + '</h2>' + (b.text ? '<p>' + esc(b.text) + '</p>' : '') +
        (arten.length ? '<p class="ib__frage" id="ib-frage">' + esc(V.frage || 'Was möchten Sie verkaufen?') + '</p>' +
          '<div class="ib__arten" role="group" aria-labelledby="ib-frage">' + arten.map(function (x, i) {
            return '<button type="button" class="ib__art" aria-pressed="false" data-ib-art="' + esc(x) + '" data-ib-i="' + i + '"><i aria-hidden="true"></i>' + esc(x) + '</button>';
          }).join('') + '</div>' : '') +
        '<div class="band__act ib__act"><a class="btn" href="#verkaufen" data-ib-los>' + esc(b.button || 'Angaben erfassen') + icon('arrow') + '</a>' +
          '<a class="ib__tel" href="' + telHref(f.telefon) + '">' + icon('phone') + '<span>' + esc(f.telefon) + '</span></a></div>' +
        ibMehr(V) +
      '</div>' +
      '<figure class="band__plan ib__plan" data-art="">' + ibPlanSvg() + '<figcaption>Situationsplan, Beispiel</figcaption></figure>' +
      (schritte.length ? '<ol class="ib__schritte">' + schritte.map(function (x, i) {
        return '<li><span class="ib__nr" aria-hidden="true">' + pad(i + 1) + '</span>' + esc(x) + '</li>';
      }).join('') + '</ol>' : '') +
      (V.vertraulich ? '<p class="ib__vertraulich">' + IK_SCHLOSS + esc(V.vertraulich) + '</p>' : '') +
      '</div></div></section>';
  }

  /* Leiste am Handy (Immobilien, Runde 35, kontakt.leiste: aktiv, knoepfe mit text und ziel): unten fest, höchstens drei
     Knöpfe. Ziel «telefon» oder ein Weg im Kontakt (verkaufen, bewertung, interessent, anfrage), den es gibt. Erscheint
     erst nach dem Start und verschwindet, solange Band, Kontakt oder Fuss zu sehen sind, das Menü offen ist oder die
     Tastatur steht (initImmoLeiste). Runde 40: auch über den grossen Fotos und dem Drohnenfilm der Referenzen auf der
     Fotoseite (.vbr__buehne), damit sie Film, Ort, Eckdaten und «Mehr zu …» nie verdeckt. Nur bis 760 px Breite. */
  function immoLeiste(co) {
    var Lz = (co.kontakt || {}).leiste || {}, f = co.firma || {};
    if (!Lz.aktiv) return '';
    var wege = ikWege(co).map(function (x) { return x.id; });
    var kn = list(Lz.knoepfe).filter(function (x) {
      return x && String(x.text || '').trim() && (x.ziel === 'telefon' ? !!f.telefon : wege.indexOf(x.ziel) > -1);
    }).slice(0, 3);
    if (!kn.length) return '';
    return '<nav class="iml" data-iml aria-label="Direkt zum Kontakt" style="--n:' + kn.length + '">' + kn.map(function (x) {
      var tel = x.ziel === 'telefon';
      return '<a class="iml__k' + (tel ? ' iml__k--tel' : '') + '" href="' + (tel ? telHref(f.telefon) : '#' + x.ziel) + '">' +
        (tel ? icon('phone') : '') + '<span>' + esc(String(x.text).trim()) + '</span></a>';
    }).join('') + '</nav>';
  }
  function initImmoLeiste() {
    var bar = D.querySelector('[data-iml]');
    if (!bar || bar._iml) return;
    bar._iml = true;
    var mq = W.matchMedia('(max-width: 760px)'), sperre = {}, tast = false;
    /* auch nicht über den klebenden Bühnen, dort steht unten Text */
    /* Runde 36: auch nicht über dem Zeitraffer, solange er klebt (unten stehen Monate und Zeitleiste) */
    var ziele = ['start', 'vom-plan-zum-haus', 'band', 'kontakt', 'fuss'].map(function (id) { return D.getElementById(id); })
      .concat([].slice.call(D.querySelectorAll('.imz--film[id]'))).filter(Boolean)
      .concat([].slice.call(D.querySelectorAll('[data-rundgang]')).filter(function (el) { return !!el.id; }))   /* Kameraflüge (Runde 36: auch im Rahmen am Handy) */
      .concat([].slice.call(D.querySelectorAll('.vbr__buehne')));   /* Runde 40: grosse Fotos und Drohnenfilm der Referenzen (Fotoseite) */
    function setze() {
      var zu = !mq.matches || tast || BODY.classList.contains('nav-open') || Object.keys(sperre).some(function (k) { return sperre[k]; });
      bar.classList.toggle('is-da', !zu);
      BODY.classList.toggle('mit-iml', !zu);
    }
    /* Tastatur: ein Eingabefeld hat den Fokus oder das sichtbare Fenster ist deutlich kleiner als die Seite */
    function feld(el) { return !!(el && el.matches && el.matches('input, textarea, select, [contenteditable="true"]')); }
    on(D, 'focusin', function (e) { tast = feld(e.target); setze(); });
    on(D, 'focusout', function () { setTimeout(function () { tast = feld(D.activeElement); setze(); }, 50); });
    var vv = W.visualViewport;
    if (vv) on(vv, 'resize', function () { tast = feld(D.activeElement) || vv.height < W.innerHeight * 0.72; setze(); });
    if (mq.addEventListener) mq.addEventListener('change', setze);
    if (W.MutationObserver) { var mo = new MutationObserver(setze); mo.observe(BODY, { attributes: true, attributeFilter: ['class'] }); offs.push(function () { mo.disconnect(); }); }
    if (!('IntersectionObserver' in W)) { setze(); return; }
    /* Schlüssel pro Ziel statt der id: die Bühnen der Referenzen haben keine */
    var io = new IntersectionObserver(function (en) {
      en.forEach(function (e) { sperre[e.target._imlZiel] = e.isIntersecting; });
      setze();
    });
    ziele.forEach(function (z, i) { z._imlZiel = 'z' + i; sperre[z._imlZiel] = true; io.observe(z); });
    offs.push(function () { io.disconnect(); });
  }

  /* Fuss der Immobilien-Seite: oben die zwei Wege (Verkaufen, Interessentenliste), darunter ein Plankopf mit Firma,
     Kontakt, Inhalt und, wenn gesetzt, dem Firmenprofil. Kein Verweis auf die andere Firma. */
  function footerImmobilien(key, co) {
    var f = co.firma, year = new Date().getFullYear();
    var wege = ikWege(co).filter(function (x) { return x.id !== 'anfrage'; }), profil = profilLink(co, 'fim__profil');
    if (wege.length) ikPlanen();
    return '<footer class="ftr fim" id="fuss"><div class="wrap">' +
      (wege.length ? '<nav class="fim__wege" aria-label="Direkt zum Formular" style="--n:' + Math.min(3, wege.length) + '">' + wege.map(function (x, i) {
        return '<a class="fim__weg" href="#' + x.id + '"><span class="fim__nr" aria-hidden="true">' + pad(i + 1) + '</span><b>' + esc(x.text) + '</b>' + icon('arrow') + '</a>';
      }).join('') + '</nav>' : '') +
      '<div class="fim__kopf">' +
        '<div class="fim__zelle fim__zelle--firma">' + brandLink(co, pageOf(key), f.name) + addr(f) + '</div>' +
        '<div class="fim__zelle"><h2 class="ftr__titel">Kontakt</h2><ul class="ftr__links"><li><a href="' + telHref(f.telefon) + '">' + esc(f.telefon) + '</a></li>' +
          '<li><a href="' + esc(mailHref(f.email)) + '">' + esc(f.email) + '</a></li>' + (profil ? '<li>' + profil + '</li>' : '') + '</ul></div>' +
        '<div class="fim__zelle"><h2 class="ftr__titel">Inhalt</h2><ul class="ftr__links fim__inhalt">' + navItems(key, co).map(function (x) { return '<li><a href="' + x.href + '">' + esc(x.t) + '</a></li>'; }).join('') + '</ul></div>' +
        fussSeiten(key, co, 'fim__zelle') +   /* R33 Unterseiten */
      '</div>' +
      '<div class="ftr__bottom"><span>© ' + year + ' ' + esc(f.name) + '</span>' + legalLinks() +
        '<a class="fim__hoch" href="#inhalt">Nach oben<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19.5v-15M6 10.5l6-6 6 6"/></svg></a></div>' +
    '</div>' + ftrMarke() + '</footer>';
  }

  /* Formulare nachladen (wie ladePlanHaus): Stil und Skript, dann mount() */
  var ikLaden = null, ikPlan = false;
  function ladeImmoKontakt() {
    if (W.AderaImmoKontakt) return Promise.resolve();
    if (!ikLaden) {
      ikLaden = new Promise(function (ok, nein) {
        var n = 0, weiter = function () { if (++n === 2) { if (W.AderaImmoKontakt) ok(); else { ikLaden = null; nein(); } } };
        var l = D.createElement('link');
        l.rel = 'stylesheet'; l.href = 'assets/css/immo-kontakt.css';
        l.onload = weiter; l.onerror = weiter;   /* ohne Stil trotzdem weiter */
        var s = D.createElement('script');
        s.src = 'assets/js/immo-kontakt.js'; s.async = true;
        s.onload = weiter; s.onerror = function () { ikLaden = null; nein(); };
        D.head.appendChild(l); D.head.appendChild(s);
      });
    }
    return ikLaden;
  }
  /* Start nach dem Aufbau der Seite (render setzt erst danach innerHTML); Listener über on(), teardown räumt auf */
  function ikPlanen() {
    if (ikPlan) return;
    ikPlan = true;
    Promise.resolve().then(function () { ikPlan = false; initImmoKontakt(); });
  }
  function ikCtx(co, id) {
    var cfg = immoTeil(co, id === 'verkaufen' ? 'verkaufen' : id === 'bewertung' ? 'bewertung' : 'interessenten') || {};
    return { id: id, art: id === 'verkaufen' ? 'grundstueck' : id === 'bewertung' ? 'bewertung' : 'interessent', cfg: cfg, firma: co.firma, key: 'immobilien',
      api: 'api/kontakt.php', vorschau: PREVIEW || DEMO, ruhig: REDUCED, datenschutz: 'datenschutz.html#kontaktformular',
      esc: esc, icon: icon, lines: lines, pad: pad, pic: pic, telHref: telHref, mailHref: mailHref, schloss: IK_SCHLOSS };
  }
  function initImmoBand() {
    var b = D.querySelector('[data-ib]');
    if (!b || b._ib) return;
    b._ib = true;
    var fig = b.querySelector('.ib__plan'), los = b.querySelector('[data-ib-los]'), arten = [].slice.call(b.querySelectorAll('[data-ib-art]')), wahl = '';
    var zeige = function (i) { if (fig) fig.setAttribute('data-art', i); };
    arten.forEach(function (x) {
      on(x, 'click', function () {
        var an = x.getAttribute('aria-pressed') !== 'true';
        arten.forEach(function (y) { y.setAttribute('aria-pressed', y === x && an ? 'true' : 'false'); });
        wahl = an ? x.getAttribute('data-ib-i') : '';
        zeige(wahl);
        if (!los) return;
        if (an) los.setAttribute('data-objektart', x.getAttribute('data-ib-art')); else los.removeAttribute('data-objektart');
      });
      /* mit der Maus: Vorschau der Zeichnung */
      on(x, 'pointerenter', function (e) { if (e.pointerType === 'mouse') zeige(x.getAttribute('data-ib-i')); });
      on(x, 'pointerleave', function (e) { if (e.pointerType === 'mouse') zeige(wahl); });
    });
  }
  function initImmoKontakt() {
    if (PAGE !== 'immobilien') return;
    var co = C.immobilien;
    initImmoBand();
    initImmoLeiste();
    var sec = D.querySelector('[data-ik]');
    if (!sec || sec._ik) return;
    sec._ik = true;
    var tabs = [].slice.call(sec.querySelectorAll('[data-ik-weg]'));
    var wege = tabs.map(function (t) { return t.getAttribute('data-ik-weg'); });
    var reihe = sec.querySelector('.ik__wege');
    function masse() {
      if (reihe) sec.style.setProperty('--ik-wege-h', reihe.offsetHeight + 'px');
      /* #formular steht im Blatt unter Titel und Text (am Handy darunter): Abstand messen, damit die Reiter sichtbar bleiben */
      var bl = D.getElementById('anfrage'), fo = D.getElementById('formular');
      if (bl && fo && !bl.hidden) sec.style.setProperty('--ik-form-off', Math.max(0, Math.round(fo.getBoundingClientRect().top - bl.getBoundingClientRect().top)) + 'px');
    }
    function mount(id, vor) {
      var p = D.getElementById(id);
      if (!p || id === 'anfrage') return;
      if (p._ik) { if (vor) p._ik.setze(vor); return; }
      if (vor) p._ikVor = vor;
      if (p._ikLaedt) return;
      p._ikLaedt = true;
      ladeImmoKontakt().then(function () {
        p._ikLaedt = false;
        if (!p.isConnected || p._ik) return;
        p._ik = W.AderaImmoKontakt.mount(p, ikCtx(co, id));
        if (p._ikVor) { p._ik.setze(p._ikVor); p._ikVor = null; }
      }, function () {
        p._ikLaedt = false;
        var l = p.querySelector('[data-ik-laden]');
        if (l) l.classList.add('is-fehler');
      });
    }
    function waehle(id, fokus) {
      if (wege.indexOf(id) < 0) return;
      tabs.forEach(function (t) {
        var an = t.getAttribute('data-ik-weg') === id, p = D.getElementById(t.getAttribute('data-ik-weg'));
        t.setAttribute('aria-selected', an ? 'true' : 'false');
        if (an) t.removeAttribute('tabindex'); else t.setAttribute('tabindex', '-1');
        if (p) p.hidden = !an;
        if (an && fokus) t.focus();
      });
      sec.setAttribute('data-ik-wahl', id);
      if (id === 'anfrage') masse();
      mount(id);
    }
    sec.setAttribute('data-ik-wahl', (tabs.filter(function (t) { return t.getAttribute('aria-selected') === 'true'; })[0] || tabs[0]).getAttribute('data-ik-weg'));
    on(sec, 'click', function (e) {
      var t = e.target.closest && e.target.closest('[data-ik-weg]');
      if (t) waehle(t.getAttribute('data-ik-weg'));
    });
    on(sec, 'keydown', function (e) {
      var t = e.target.closest && e.target.closest('[data-ik-weg]');
      if (!t) return;
      var i = tabs.indexOf(t), n = tabs.length, j = -1;
      if (e.key === 'ArrowRight') j = (i + 1) % n;
      else if (e.key === 'ArrowLeft') j = (i - 1 + n) % n;
      else if (e.key === 'Home') j = 0;
      else if (e.key === 'End') j = n - 1;
      if (j < 0) return;
      e.preventDefault();
      waehle(wege[j], true);
    });
    /* Links auf einen Weg (vor feinschliff.js und dem Browser): Reiter wählen, Formular laden, Ziel richtig setzen.
       Zeigt ein Link auf #formular, das Thema aber auf einen anderen Weg, zeigt er für diesen Klick auf das Blatt. */
    on(D, 'click', function (e) {
      if (e.button) return;
      var a = e.target.closest && e.target.closest('a[href*="#"]');
      if (!a || a.pathname !== location.pathname || a.search !== location.search) return;   /* auch «/<adresse>/#…» (Unterseiten mit <base>) */
      var roh = a.getAttribute('href'), href = a.hash, th = a.getAttribute('data-thema') || '', ziel = null, vor = null;
      if (href === '#verkaufen' || href === '#bewertung' || href === '#interessent' || href === '#anfrage') ziel = href.slice(1);
      else if (href === '#formular') ziel = a.hasAttribute('data-nachricht') ? 'anfrage' : ikThemaWeg(co, th) || 'anfrage';
      if (!ziel) return;
      if (wege.indexOf(ziel) < 0) ziel = 'anfrage';
      if (ziel === 'verkaufen') vor = { objektart: a.getAttribute('data-objektart') || '' };
      if (ziel === 'interessent') vor = { suche: /miet/i.test(th) ? 'mieten' : /kauf/i.test(th) ? 'kaufen' : '' };
      waehle(ziel);
      if (vor) mount(ziel, vor);
      var neu = ziel === 'anfrage' ? (href === '#anfrage' ? href : '#formular') : '#' + ziel;
      if (neu !== href) { a.setAttribute('href', roh.slice(0, roh.indexOf('#')) + neu); setTimeout(function () { a.setAttribute('href', roh); }, 0); }
    }, true);
    /* zurück und vor im Browser */
    on(W, 'popstate', function () {
      var h = String(location.hash || '').slice(1);
      if (h === 'formular') h = 'anfrage';
      if (wege.indexOf(h) > -1) waehle(h);
    });
    on(W, 'resize', masse);
    masse();
    /* vorladen, wenn der Kontakt oder das Band näher kommen */
    var los = function () { wege.forEach(function (id) { mount(id); }); };
    if ('IntersectionObserver' in W) {
      var io = new IntersectionObserver(function (en) {
        if (en.some(function (x) { return x.isIntersecting; })) { io.disconnect(); los(); }
      }, { rootMargin: '150% 0px' });
      io.observe(sec);
      var bd = D.querySelector('[data-ib]');
      if (bd) io.observe(bd);
      offs.push(function () { io.disconnect(); });
    } else los();
    /* sofort laden nur, wenn die Adresse direkt auf ein Blatt zeigt; sonst lädt der Beobachter oben (spart Bandbreite beim Start) */
    var an = sec.getAttribute('data-ik-wahl');
    if (an !== 'anfrage' && String(location.hash || '').slice(1) === an) mount(an);
  }

  /* Rohbau-Strecke: am PC klebt der Abschnitt, die Fotos fahren seitwärts; Zähler und Leitung laufen mit.
     Die Fotos verschieben sich im Rahmen leicht gegen die Fahrt (Tiefe). Am Handy und ohne Bewegung: wischen. */
  /* Rundgang (Runde 35): Fortschritt aus der Bahn (0 oben, 1 unten), der Film folgt weich nach (kein Springen bei grossen
     Schritten am Mausrad). Der Film kommt erst in der Nähe des Abschnitts und ganz in den Speicher (fetch → blob), damit
     das Vor- und Zurückspulen ohne Nachladen geht. Fehlt etwas (kein Film, Fehler, Bewegung aus), bleibt das Standbild. */
  function initRundgang() {
    [].forEach.call(D.querySelectorAll('[data-rundgang]'), function (sec) {
      var bahn = sec.querySelector('.rg__bahn'), rahmen = sec.querySelector('.rg__rahmen');
      var stufen = [].slice.call(sec.querySelectorAll('.rg__schritt'));
      var von = stufen.map(function (s) { return parseFloat(s.getAttribute('data-rg-von')) || 0; });
      var quer = sec.getAttribute('data-film') || '', hochSrc = sec.getAttribute('data-film-handy') || '';
      var mqHoch = W.matchMedia ? W.matchMedia(RG_HANDY) : null;
      var v = null, src = '', dauer = 0, ist = 0, raf = 0, bereit = false, blob = '', aktiv = 0, nah = false, kaputt = false;
      /* Runde 36: Marken auf der Linie (eine pro Schritt) und der Schein hinter dem Hochformat am PC (Haustechnik) */
      var marken = [].slice.call(sec.querySelectorAll('.rg__marke')), schein = sec.querySelector('.rg__schein'), sctx = null;
      function scheinMalen(q) {
        if (!schein || !q || schein.offsetParent === null) return;
        try { sctx = sctx || schein.getContext('2d'); if (sctx) sctx.drawImage(q, 0, 0, schein.width, schein.height); } catch (e) { /* Bild noch nicht bereit */ }
      }
      if (schein) {
        var sImg = sec.querySelector('.rg__bild--start img');
        if (sImg) on(sImg, 'load', function () { if (!sec.classList.contains('rg--film')) scheinMalen(sImg); });
      }
      bildNah(sec, '150% 0px');
      function quelle() { return mqHoch && mqHoch.matches && hochSrc ? hochSrc : grossFilm(quer || hochSrc); }
      function ruhig() { return kaputt || !filmeErlaubt() || PREVIEW || W.innerHeight < 420; }
      function fortschritt() {
        var r = bahn.getBoundingClientRect(), total = r.height - W.innerHeight;
        return total > 0 ? clamp(-r.top / total, 0, 1) : 0;
      }
      function zeigeStufe(p) {
        var i = 0;
        for (var j = 0; j < von.length; j++) if (p >= von[j] - 0.001) i = j;
        marken.forEach(function (m, j) { m.classList.toggle('is-an', j <= i); });
        if (i === aktiv) return;
        aktiv = i;
        stufen.forEach(function (s, j) { s.classList.toggle('is-an', j === i); s.classList.toggle('is-vorbei', j < i); });
      }
      function tick() {
        raf = 0;
        if (sec.classList.contains('rg--ruhig')) return;
        var p = fortschritt();
        sec.style.setProperty('--rg-p', p.toFixed(4));   /* Linie: quer scaleX, am PC neben dem Hochformat scaleY */
        zeigeStufe(p);
        if (!v || !bereit || !dauer) return;
        var ziel = p * Math.max(0, dauer - 0.06);
        ist += (ziel - ist) * 0.2;
        if (Math.abs(ziel - ist) < 0.004) ist = ziel;
        if (!v.seeking && Math.abs(v.currentTime - ist) > 0.01) { try { v.currentTime = ist; } catch (e) { /* noch nicht bereit */ } }
        if (ist !== ziel || v.seeking) raf = requestAnimationFrame(tick);
      }
      function weiter() { if (!raf) raf = requestAnimationFrame(tick); }
      function weg() {
        if (v) filmWeg(v);
        v = null;
        if (blob) { try { URL.revokeObjectURL(blob); } catch (e) { /* egal */ } }
        blob = ''; bereit = false; dauer = 0; src = '';
        sec.classList.remove('rg--film');
      }
      function laden() {
        var s = quelle();
        if (!s || s === src || ruhig()) return;
        weg();
        src = s;
        var el = v = filmEl('rg__film', '', '', false, 'auto');
        el.removeAttribute('src');
        rahmen.insertBefore(el, rahmen.querySelector('.rg__hinweis'));
        on(el, 'loadedmetadata', function () {
          if (el !== v) return;
          /* iOS zeigt Bilder eines pausierten Films erst nach einem kurzen play() */
          var pr; try { pr = el.play(); } catch (e) { pr = null; }
          if (pr && pr.then) pr.then(function () { el.pause(); weiter(); }, function () { /* bleibt pausiert */ });
        });
        on(el, 'loadeddata', function () {
          if (el !== v) return;
          dauer = el.duration || 0; bereit = dauer > 0 && isFinite(dauer);
          if (!bereit) return;
          el.pause();
          ist = fortschritt() * dauer;
          try { el.currentTime = ist; } catch (e) { /* egal */ }
          requestAnimationFrame(function () { if (el === v) sec.classList.add('rg--film'); });
          weiter();
        });
        on(el, 'seeked', function () { if (el === v) { scheinMalen(el); weiter(); } });
        on(el, 'error', function () { if (el !== v) return; weg(); kaputt = true; layout(); });
        function direkt() { if (el === v) { el.src = s; el.load(); } }
        if (W.fetch && W.URL && URL.createObjectURL) {
          fetch(s).then(function (r) { if (!r.ok) throw new Error(String(r.status)); return r.blob(); }).then(function (b) {
            if (el !== v) return;
            blob = URL.createObjectURL(b); el.src = blob; el.load();
          }).catch(direkt);
        } else direkt();
      }
      function layout() {
        var r = ruhig();
        sec.classList.toggle('rg--ruhig', r);
        if (r) { weg(); stufen.forEach(function (s) { s.classList.remove('is-vorbei'); s.classList.add('is-an'); }); marken.forEach(function (m) { m.classList.add('is-an'); }); aktiv = -1; return; }
        if (aktiv < 0) { aktiv = -1; stufen.forEach(function (s) { s.classList.remove('is-an', 'is-vorbei'); }); }
        if (nah) laden();
        weiter();
      }
      if ('IntersectionObserver' in W) {
        var io = new IntersectionObserver(function (en) {
          nah = en.some(function (e) { return e.isIntersecting; });
          if (nah) { laden(); weiter(); }
        }, { rootMargin: '120% 0px' });
        io.observe(sec);
        offs.push(function () { io.disconnect(); });
      } else nah = true;
      on(W, 'scroll', function () { if (nah) weiter(); }, { passive: true });
      on(W, 'resize', function () { if (v && quelle() !== src) weg(); layout(); });
      ruhigAn(layout);
      on(W, 'beforeprint', function () { sec.classList.add('rg--ruhig'); });
      layout();
    });
  }

  /* Runde 36: Töne der Abschnitte (data-ton, htToene). Fehlt die Ton-Technik der Seite (Variablen --ton-…), färbt
     seite-haustechnik.css jede Fläche selbst (body.ht-ton-ersatz). Nur Haustechnik (Firmenseite und Unterseiten). */
  function initTonErsatz() {
    if (PAGE !== 'haustechnik') return;
    var cs = W.getComputedStyle(BODY), da = !!String(cs.getPropertyValue('--ton-papier-bg') || '').trim();
    BODY.classList.toggle('ht-ton-ersatz', !da);
  }
  /* Runde 36: Angebot als Zeilen. PC (feiner Zeiger, ab 1100 px, mit Bewegung): das Foto der Zeile unter der Maus folgt dem
     Zeiger weich (--lz-x, --lz-y an der Zeile, .is-zeigt an der Zeile). Es folgt waagrecht der Maus und hängt senkrecht
     unter der Zeile (in der oberen Fensterhälfte) oder über ihr, so deckt es nie Titel und Text der Zeile, auf der man
     ist. Mit der Tastatur steht es gleich. Sonst: jede Zeile zeichnet sich, wenn sie ins Bild kommt (.is-gezeichnet). */
  function initZeilen() {
    var sec = D.querySelector('[data-lz]');
    if (!sec) return;
    var liste = sec.querySelector('.lz__liste'), Z = [].slice.call(sec.querySelectorAll('.lz__zeile'));
    var mq = W.matchMedia ? W.matchMedia('(hover: hover) and (pointer: fine) and (min-width: 1100px)') : null;
    var x = 0, y = 0, zx = 0, zy = 0, raf = 0, an = null, erst = true;
    function folgen() { return !!(mq && mq.matches) && !REDUCED && !PREVIEW && !(RUHIG && RUHIG.matches); }
    /* Fotos fest in der Zeile, wo sie nicht der Maus folgen dürfen (Admin-Vorschau, Bewegung reduzieren) */
    function fest() { sec.classList.toggle('lz--fest', REDUCED || PREVIEW || !!(RUHIG && RUHIG.matches)); }
    fest();
    ruhigAn(fest);
    function ziehen() {
      raf = 0;
      if (!an) return;
      zx += (x - zx) * 0.16; zy += (y - zy) * 0.16;
      if (Math.abs(x - zx) < 0.3 && Math.abs(y - zy) < 0.3) { zx = x; zy = y; }
      an.style.setProperty('--lz-x', zx.toFixed(1) + 'px'); an.style.setProperty('--lz-y', zy.toFixed(1) + 'px');
      if (zx !== x || zy !== y) raf = requestAnimationFrame(ziehen);
    }
    function zeige(z, px, py, sofort) {
      if (an !== z) { if (an) an.classList.remove('is-zeigt'); an = z; erst = true; if (z) z.classList.add('is-zeigt'); }
      if (!z) return;
      x = px; y = py;
      if (sofort || erst) { zx = x; zy = y; erst = false; }
      if (!raf) raf = requestAnimationFrame(ziehen);
    }
    function lage(z, px) {
      var r = z.getBoundingClientRect(), lr = liste.getBoundingClientRect(), f = z.querySelector('.lz__foto');
      var w = f ? f.offsetWidth : 400, h = f ? f.offsetHeight : 300, vh = W.innerHeight;
      var x = clamp(px - w * 0.3, lr.left, lr.right - w);
      var unten = vh - r.bottom, oben = r.top - (parseFloat(getComputedStyle(D.documentElement).getPropertyValue('--header-h')) || 80);
      var y = (r.top + r.height / 2 < vh * 0.5 || unten >= h + 16) && unten > oben ? r.bottom + 10 : r.top - h - 10;
      return [x - r.left, y - r.top];   /* das Foto steht absolut in seiner Zeile (robust gegen Transformationen darüber) */
    }
    on(liste, 'pointermove', function (e) {
      if (!folgen() || e.pointerType === 'touch') return;
      var z = e.target.closest && e.target.closest('.lz__zeile');
      if (!z) return;
      var q = lage(z, e.clientX);
      zeige(z, q[0], q[1]);
    });
    on(liste, 'pointerleave', function () { if (an) an.classList.remove('is-zeigt'); an = null; erst = true; });
    on(liste, 'focusin', function (e) {
      if (!folgen()) return;
      var z = e.target.closest('.lz__zeile');
      if (!z) return;
      var r = z.getBoundingClientRect(), q = lage(z, r.left + r.width * 0.45);
      zeige(z, q[0], q[1], true);
    });
    on(liste, 'focusout', function (e) { if (!liste.contains(e.relatedTarget) && an) { an.classList.remove('is-zeigt'); an = null; erst = true; } });
    on(W, 'scroll', function () { if (an && !liste.matches(':hover')) { an.classList.remove('is-zeigt'); an = null; erst = true; } }, { passive: true });
    if (REDUCED || PREVIEW || !('IntersectionObserver' in W)) { Z.forEach(function (z) { z.classList.add('is-gezeichnet'); }); return; }
    sec.classList.add('lz--bewegt');
    var io = new IntersectionObserver(function (en) {
      en.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('is-gezeichnet'); io.unobserve(e.target); } });
    }, { rootMargin: '0px 0px -18% 0px' });
    Z.forEach(function (z) { io.observe(z); });
    offs.push(function () { io.disconnect(); if (raf) cancelAnimationFrame(raf); });
    ruhigAn(function () { Z.forEach(function (z) { z.classList.add('is-gezeichnet'); }); });
  }

  /* Runde 36: Protokoll (Haustechnik, «So arbeiten wir»): jede Zeile setzt ihr Häkchen, wenn sie im unteren Drittel des
     Fensters ankommt. Ohne Bewegung, ohne IntersectionObserver und im Admin: alle gesetzt. */
  function initProtokoll() {
    var sec = D.querySelector('[data-prot]');
    if (!sec) return;
    var Z = [].slice.call(sec.querySelectorAll('.prot__zeile'));
    function alle() { Z.forEach(function (z) { z.classList.add('is-ok'); }); }
    if (REDUCED || PREVIEW || !('IntersectionObserver' in W)) { alle(); return; }
    sec.classList.add('prot--bewegt');
    var io = new IntersectionObserver(function (en) {
      en.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('is-ok'); io.unobserve(e.target); } });
    }, { rootMargin: '0px 0px -28% 0px' });
    Z.forEach(function (z) { io.observe(z); });
    offs.push(function () { io.disconnect(); });
    ruhigAn(function () { if (RUHIG && RUHIG.matches) alle(); });
    on(W, 'beforeprint', alle);
  }

  function initRohbau() {
    var sec = D.querySelector('.rb');
    if (!sec) return;
    var bahn = sec.querySelector('.rb__bahn'), pin = sec.querySelector('.rb__pin'), nr = sec.querySelector('[data-rb-nr]');
    var lauf = sec.querySelector('.rb__linie i'), bilder = [].slice.call(sec.querySelectorAll('.rb__bild')), dist = 0, raf = 0;
    var kopf = sec.querySelector('.rb__kopf');
    bildNah(sec);
    function kleben() { return W.innerWidth >= 960 && W.innerHeight >= 560 && !REDUCED && !PREVIEW && !(RUHIG && RUHIG.matches); }
    /* klebend: der Kopf ist das erste Feld der Bahn und läuft mit den Fotos; sonst steht er darüber */
    function kopfIn(p) {
      if (!kopf) return;
      if (p && kopf.parentNode !== bahn) bahn.insertBefore(kopf, bahn.firstChild);
      else if (!p && kopf.parentNode !== pin) pin.insertBefore(kopf, bahn);
    }
    function layout() {
      var p = kleben();
      sec.classList.toggle('is-pinned', p);
      kopfIn(p);
      bahn.style.transform = '';
      if (p) {
        var last = bahn.lastElementChild, br = bahn.getBoundingClientRect();
        var pad = parseFloat(W.getComputedStyle(bahn).paddingRight) || 0;
        dist = last ? Math.max(0, Math.round(last.getBoundingClientRect().right + pad - br.right)) : 0;
        if (dist < 48) { p = false; sec.classList.remove('is-pinned'); kopfIn(false); }
      }
      sec.style.height = p ? Math.round(W.innerHeight + dist * 1.15) + 'px' : '';
      upd();
    }
    function upd() {
      raf = 0;
      var k;
      if (sec.classList.contains('is-pinned')) {
        var r = sec.getBoundingClientRect(), total = r.height - W.innerHeight;
        k = total > 0 ? clamp(-r.top / total, 0, 1) : 0;
        bahn.style.transform = 'translate3d(' + (-k * dist).toFixed(1) + 'px,0,0)';
      } else {
        var max = bahn.scrollWidth - bahn.clientWidth;
        k = max > 0 ? bahn.scrollLeft / max : 0;
      }
      if (lauf) lauf.style.transform = 'scaleX(' + k.toFixed(4) + ')';
      /* Zähler wie die Striche auf der Linie: am Anfang 01, am Schluss die letzte Nummer */
      var mitte = W.innerWidth / 2, best = Math.round(k * (bilder.length - 1));
      bilder.forEach(function (b, i) {
        var r = b.getBoundingClientRect(), c = r.left + r.width / 2, d = c - mitte;
        var im = b.querySelector('img');
        if (im && sec.classList.contains('is-pinned')) im.style.transform = 'translate3d(' + clamp(-d / W.innerWidth * 3.5, -3.5, 3.5).toFixed(2) + '%,0,0) scale(1.08)';
        else if (im) im.style.transform = '';
      });
      if (nr) nr.textContent = pad(best + 1);
    }
    on(W, 'scroll', function () { if (sec.classList.contains('is-pinned') && !raf) raf = requestAnimationFrame(upd); }, { passive: true });
    on(bahn, 'scroll', function () { if (!raf) raf = requestAnimationFrame(upd); }, { passive: true });
    on(W, 'resize', layout);
    ruhigAn(layout);
    bilder.forEach(function (b) { var im = b.querySelector('img'); if (im && !im.complete) on(im, 'load', layout); });
    /* Tastatur in der klebenden Strecke: Seite so scrollen, dass das Foto mit dem Fokus in der Mitte steht */
    on(bahn, 'keydown', function (e) {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      e.preventDefault();
      if (!sec.classList.contains('is-pinned')) { bahn.scrollBy({ left: (e.key === 'ArrowRight' ? 1 : -1) * bahn.clientWidth * 0.7, behavior: REDUCED ? 'auto' : 'smooth' }); return; }
      var total = sec.offsetHeight - W.innerHeight, schritt = total / Math.max(1, bilder.length - 1);
      W.scrollBy({ top: (e.key === 'ArrowRight' ? 1 : -1) * schritt, behavior: REDUCED ? 'auto' : 'smooth' });
    });
    on(pin, 'scroll', function () { if (pin.scrollLeft) pin.scrollLeft = 0; });
    layout();
  }

  function initGallery() {
    var sec = D.querySelector('.hs');
    if (!sec) return;
    var row = sec.querySelector('.hs__row'), bar = sec.querySelector('.hs__bar span'), dist = 0;
    var sticky = sec.querySelector('.hs__sticky'), ROOT = D.documentElement;
    var wisch = sec.classList.contains('hs--wisch');   /* Haustechnik: Reihe zum Wischen und Ziehen, klebt nie */
    function pinned() { return !wisch && W.innerWidth >= 960 && W.innerHeight >= 600 && !REDUCED; }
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
      /* Immobilien (Runde 35): höchstens zwei Bildschirme Strecke, die Fotos laufen dann schneller */
      sec.style.height = Math.round(W.innerHeight + Math.min(dist / 1.8, W.innerHeight * (PAGE === 'immobilien' ? 2 : 5))) + 'px';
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
    /* höchstens einmal pro Bild rechnen, auch wenn beim schnellen Scrollen mehrere Ereignisse kommen */
    var updRaf = 0;
    function updBild() { if (updRaf) return; updRaf = requestAnimationFrame(function () { updRaf = 0; upd(); }); }
    on(W, 'scroll', function () { if (sec.classList.contains('is-pinned')) updBild(); }, { passive: true });
    on(row, 'scroll', updBild, { passive: true });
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
      var item = e.target.closest && e.target.closest('.hs__projekt, .hs__item');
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
    if (wisch) ziehReihe(row);
    layout();
  }
  /* Ziehen mit der Maus (Runde 34): die Reihe folgt der Maus, beim Loslassen rastet sie am nächsten Foto ein.
     Ein Klick nach dem Ziehen öffnet keine Grossansicht. Finger und Stift wischen wie gewohnt (Browser). */
  function ziehReihe(row) {
    var id = null, x0 = 0, s0 = 0, zieh = false, sperre = false, warte = 0;
    function einrasten() {
      var pl = parseFloat(W.getComputedStyle(row).scrollPaddingLeft) || 0, best = row.scrollLeft, d = Infinity;
      [].forEach.call(row.children, function (el) {
        var z = clamp(el.offsetLeft - pl, 0, row.scrollWidth - row.clientWidth);
        if (Math.abs(z - row.scrollLeft) < d) { d = Math.abs(z - row.scrollLeft); best = z; }
      });
      row.scrollTo({ left: best, behavior: REDUCED ? 'auto' : 'smooth' });
      clearTimeout(warte);
      warte = setTimeout(function () { row.classList.remove('is-ziehen'); }, REDUCED ? 0 : 520);
    }
    on(row, 'pointerdown', function (e) {
      if (e.pointerType !== 'mouse' || e.button !== 0) return;
      id = e.pointerId; x0 = e.clientX; s0 = row.scrollLeft; zieh = false;
    });
    on(row, 'pointermove', function (e) {
      if (id !== e.pointerId) return;
      var dx = e.clientX - x0;
      if (!zieh && Math.abs(dx) > 6) {
        zieh = true; clearTimeout(warte); row.classList.add('is-ziehen');
        try { row.setPointerCapture(id); } catch (x) { /* egal */ }
      }
      if (zieh) row.scrollLeft = s0 - dx;
    });
    function los(e) {
      if (id === null || e.pointerId !== id) return;
      id = null;
      if (!zieh) return;
      zieh = false; sperre = true;
      setTimeout(function () { sperre = false; }, 0);
      einrasten();
    }
    on(row, 'pointerup', los);
    on(row, 'pointercancel', los);
    on(row, 'lostpointercapture', los);
    on(row, 'click', function (e) { if (sperre) { e.preventDefault(); e.stopPropagation(); sperre = false; } }, true);
    on(row, 'dragstart', function (e) { e.preventDefault(); });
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
      var bs = bigSet(it.bild);   /* Runde 43: grosse Fassungen, wenn es sie gibt */
      if (bs) { img.sizes = '100vw'; img.srcset = bs; } else img.removeAttribute('srcset');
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
        /* Runde 36: die kleine zweite Zeile im Starttitel (hero.titelZusatz) zählt nicht, sie hat ihre eigene Grösse */
        var zs = h.querySelector('.sch__zusatz'), tx = h.textContent || '';
        if (zs) tx = tx.replace(zs.textContent, ' ');
        var woerter = tx.replace(/\u00ad/g, '').split(/\s+/);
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
    /* Runde 36: nach dem Laden der Schrift noch einmal (breitere Schrift als die Ersatzschrift) */
    if (D.fonts && D.fonts.ready) D.fonts.ready.then(function () { if (!tick && hs[0] && hs[0].isConnected) { tick = true; requestAnimationFrame(passen); } });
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
  /* Einblick mit Startfilm: am Schluss des Films (oder ohne Film) steht das Foto mit Licht (data-ende, data-ende-set,
     data-ende-handy). Am PC ist das letzte Filmbild genau dieses Foto: der Film geht weg, sobald das Foto bereit ist.
     Am Handy hochkant ohne eigenes Foto (data-ende-handy) bleibt das letzte Filmbild stehen. */
  function einblickEnde(fig, v, hoch) {
    var img = fig.querySelector('img'), sb = fig.querySelector('source'), e = fig.getAttribute('data-ende') || '';
    if (!img || !e) return;
    if (!fig._ende) {
      fig._ende = true;
      var set = fig.getAttribute('data-ende-set') || '', eh = fig.getAttribute('data-ende-handy') || '';
      if (sb) { if (eh) sb.srcset = eh; else sb.parentNode.removeChild(sb); }
      if (set) { img.sizes = '100vw'; img.srcset = set; } else img.removeAttribute('srcset');
      img.src = e;
    }
    if (!v || (hoch && !fig.getAttribute('data-ende-handy'))) return false;
    var weg = function () { v.classList.remove('is-an'); setTimeout(function () { filmWeg(v); }, 450); };
    if (img.decode) img.decode().then(weg, weg); else if (img.complete) weg(); else img.addEventListener('load', weg, { once: true });
    return true;
  }
  function initStartfilm() {
    /* auch der Film in den Wörtern (.eb__foto) und das erste Bild vor dem Bodenaufbau (.sch__vor-rahmen, Poster aus
       data-poster und data-poster-handy) */
    [].forEach.call(D.querySelectorAll('.hero__start, .eb__foto[data-film], .sch__vor-rahmen[data-film]'), function (fig) {
      var eb = fig.classList.contains('eb__foto');
      var held = fig.closest('.hero'), foto = !eb && !!held && held.classList.contains('hero--foto');
      var quer = fig.getAttribute('data-film') || '', hoch = fig.getAttribute('data-film-handy') || quer;
      function zoom(z) { if (foto && !PREVIEW) held.classList.toggle('hero--zoom', z); }
      if (!(quer || hoch) || !filmeErlaubt() || (eb && PREVIEW)) { zoom(true); if (eb) einblickEnde(fig); return; }
      var img = fig.querySelector('img'), sb = fig.querySelector('source'), tag = eb ? null : fig.querySelector('.hero__start-hinweis');
      var bild = fig.getAttribute('data-poster') || (img ? img.getAttribute('src') : ''), bildHoch = fig.getAttribute('data-poster-handy') || (sb ? sb.getAttribute('srcset') : '');
      /* Einblick: Handy-Film wie das Bild im <picture> (bis 760 px hochkant), im Rahmen, der beim Scrollen mitzoomt */
      var mqHoch = W.matchMedia ? W.matchMedia(eb ? '(max-width: 760px) and (orientation: portrait)' : '(orientation: portrait)') : null;
      var rahmen = eb ? fig.querySelector('.eb__zoom') || fig : fig, fertig = false;
      var v = null, sichtbar = !('IntersectionObserver' in W), aus = false, tPause = 0;
      /* erst nach dem Laden der Seite: sonst teilt sich der Film die Leitung mit dem Startbild (Handy: Bild viel später) */
      var geladen = D.readyState === 'complete';
      function istHoch() { return !!(mqHoch && mqHoch.matches); }
      function quelle() { return istHoch() ? hoch : grossFilm(quer); }
      /* Runde 43: als Poster das Bild, das der Browser aus dem srcset gewählt hat (sonst lädt er das Standbild ein zweites Mal) */
      function poster() { return istHoch() && bildHoch ? bildHoch : (!fig.getAttribute('data-poster') && img && img.currentSrc) || bild; }
      function hinweis(film) {
        if (!tag || !tag.hasAttribute('data-text-film')) return;
        var t = tag.getAttribute(film ? 'data-text-film' : 'data-text-bild') || '';
        tag.textContent = t;
        tag.hidden = !t;
      }
      function zeigen(an) { if (v) { v.classList.toggle('is-an', an); hinweis(an); } }
      /* läuft, solange der Startbereich zu sehen ist (auch beim Wegscrollen; kein Zurückspringen aufs Standbild) */
      function soll() { return geladen && sichtbar; }
      function aufgeben() { aus = true; clearTimeout(tPause); filmWeg(v); v = null; hinweis(false); zoom(true); if (eb) einblickEnde(fig); }
      function laden() {
        var src = quelle();
        zoom(!src);
        if (!src) return;
        var el = v = filmEl(eb ? 'eb__film' : 'hero__film', src, poster(), fig.hasAttribute('data-schleife'), 'metadata');
        el.autoplay = true;
        on(el, 'playing', function () { nachBild(el, function () { if (el === v && soll() && !el.paused) zeigen(true); }); });
        on(el, 'error', function () { if (el === v) aufgeben(); });
        /* Einblick: am Schluss das Foto mit Licht (einblickEnde) */
        if (eb && !el.loop) on(el, 'ended', function () {
          if (el !== v) return;
          fertig = true;
          if (einblickEnde(fig, el, istHoch())) { v = null; aus = true; }   /* der Film geht weg, das Foto bleibt */
        });
        rahmen.insertBefore(el, eb ? null : tag);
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
        /* Einblick nach dem Film: nur noch das Foto, es passt zum neuen Format */
        if (fertig) { if (v) { filmWeg(v); v = null; } return; }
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
    /* Projektfotos Haustechnik (.hs__fig): der Film liegt im Knopf über dem Foto, der Hinweis steht in der Zeile darunter */
    var box = fig.querySelector('.hs__item') || fig, img = box.querySelector('img'), tag = fig.querySelector('.card__tag, .hs__marke');
    var text = tag ? tag.textContent : '', textFilm = fig.getAttribute('data-text-film') || 'Visualisierung';
    /* einmal abspielen; der Film endet auf seinem ersten Bild, danach steht wieder das Foto mit seinem Hinweis */
    var vorBild = fig.getAttribute('data-film-bild') || '';
    var v = filmEl(box === fig ? 'card__film' : 'hs__film', fig.getAttribute('data-film'), vorBild || (img ? img.currentSrc || img.getAttribute('src') : ''), false, 'none');
    var tot = false, warte = 0;
    function hinweis(film) { if (tag) { var t = film ? textFilm : text; tag.textContent = t; tag.hidden = !t; } }
    function weg() { if (tot) return; tot = true; clearTimeout(warte); filmWeg(v); hinweis(false); fertig(); }
    on(v, 'playing', function () { nachBild(v, function () { if (!tot && !v.paused) { v.classList.add('is-an'); hinweis(true); } }); });
    on(v, 'ended', function () { v.classList.remove('is-an'); hinweis(false); warte = setTimeout(weg, 700); });
    on(v, 'error', weg);
    if (tag && tag.parentNode === box) box.insertBefore(v, tag); else box.appendChild(v);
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
    /* mit Startbild: das erste Bild des Films steht schon da (als Vorschaubild des Films), bevor er läuft */
    function vorab() { if (!tot && vorBild) { v.classList.add('is-an'); hinweis(true); } }
    return { an: an, aus: function () { clearTimeout(warte); if (!tot) v.pause(); }, weg: weg, vorab: vorab };
  }
  function initKartenfilme() {
    var figs = [].slice.call(D.querySelectorAll('.card__bild[data-film], .hs__fig[data-film]'));
    if (!figs.length || !filmeErlaubt() || !('IntersectionObserver' in W)) return;
    function film(fig) { if (!fig._film) fig._film = kartenFilm(fig, function () { io.unobserve(fig); }); return fig._film; }
    var io = new IntersectionObserver(function (en) {
      en.forEach(function (e) {
        var fig = e.target;
        if (e.isIntersecting && e.intersectionRatio >= 0.49) film(fig).an();
        else if (fig._film) fig._film.aus();
      });
    }, { threshold: [0, 0.5] });
    figs.forEach(function (f) { io.observe(f); });
    /* Filme mit Startbild: sobald der Abschnitt nahe ist (auch Karten weiter rechts in der Reihe), das Startbild zeigen */
    var mitBild = figs.filter(function (f) { return f.hasAttribute('data-film-bild'); });
    var nah = mitBild.length ? new IntersectionObserver(function (en) {
      en.forEach(function (e) {
        if (!e.isIntersecting) return;
        nah.unobserve(e.target);
        mitBild.forEach(function (f) { if ((f.closest('section') || f) === e.target) film(f).vorab(); });
      });
    }, { rootMargin: '60% 0px 60% 0px' }) : null;
    if (nah) mitBild.map(function (f) { return f.closest('section') || f; }).filter(function (x, i, a) { return a.indexOf(x) === i; }).forEach(function (x) { nah.observe(x); });
    function alleWeg() { io.disconnect(); if (nah) nah.disconnect(); figs.forEach(function (f) { if (f._film) f._film.weg(); f._film = null; }); }
    ruhigAn(alleWeg);
    offs.push(alleWeg);
  }

  /* Einblenden beim Scrollen: Titel, Texte und Karten kommen beim ersten Anschauen 16 px von unten und werden sichtbar,
     Fotos gehen dabei von 1.04 auf 1 (Projekte und Referenzen: nur das Foto). Karten nebeneinander kurz nacheinander.
     Nur, was beim Laden unter dem Bildschirm liegt; was man gleich sieht, steht sofort da. Versteckt wird nur über die
     Klassen von hier: ohne JavaScript, ohne IntersectionObserver, bei «Bewegung reduzieren» und in der Vorschau im
     Admin ist alles sofort sichtbar. Nach dem Einblenden fallen die Klassen wieder weg. */
  /* Runde 34: nur noch Köpfe mit Titel; deren Titelzeilen steigen in feinschliff.js aus einer Maske. Karten, Texte und
     Fotos stehen sofort (keine Abschnitte, die hochgleiten). Auf der Startseite öffnen sich die zwei Türen. */
  var REIN = '.sec-head, .story__intro, .zahlen__titel, .band__box, .values-title, .contact__info, .team > div:first-child, .split > .door';
  var REIN_FOTO = '';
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
      var kand = [].filter.call(D.querySelectorAll(REIN_FOTO ? REIN + ', ' + REIN_FOTO : REIN), function (el) {
        return !el.closest('.hero, .bau, .flug, .story__track, .h3d, .lb') && el.getBoundingClientRect().top >= vh;
      });
      kand.forEach(function (el) {
        if (el.parentNode.closest('.rein, .rein-foto')) return;
        el.classList.add(REIN_FOTO && el.matches(REIN_FOTO) ? 'rein-foto' : 'rein');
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
    bildNah(sec);   /* Angebot Haustechnik (Runde 35): Fotos erst in der Nähe (spaet) */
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
    /* PC: der quadratische Rahmen steht senkrecht in der Mitte (CSS braucht seine Höhe) */
    var media = sec.querySelector('.leist__media');
    function hoehe() { if (media && media.offsetHeight) media.style.setProperty('--lm-h', media.offsetHeight + 'px'); }
    hoehe();
    on(W, 'resize', hoehe);
    /* Ausschnitt aus A-01 (Haustechnik, Handy): die Zeichnung aus den Planblättern übernehmen, sobald der Abschnitt
       in die Nähe kommt, und nur, wenn der Ausschnitt zu sehen ist (am PC steht das ganze Planblatt) */
    var auszuege = [].slice.call(sec.querySelectorAll('svg[data-auszug]')), nah = false;
    function auszugZeichnen(alle) {
      auszuege.forEach(function (svg) {
        if (svg.firstChild || (!alle && !svg.getClientRects().length)) return;
        var teile = r33Plan && r33Plan.inhalte ? r33Plan : r33PlanTeilen(planBlaetter());
        var nr = +svg.getAttribute('data-auszug') || 0;
        if (teile && teile.inhalte && teile.inhalte[nr] != null) svg.innerHTML = teile.inhalte[nr];
      });
    }
    if (auszuege.length) {
      if ('IntersectionObserver' in W) {
        var io3 = new IntersectionObserver(function (en) {
          if (en.some(function (e) { return e.isIntersecting; })) { nah = true; auszugZeichnen(); }
        }, { rootMargin: '100% 0px' });
        io3.observe(sec);
        offs.push(function () { io3.disconnect(); });
      } else { nah = true; auszugZeichnen(); }
      on(W, 'resize', function () { if (nah) auszugZeichnen(); });
      on(W, 'beforeprint', function () { auszugZeichnen(true); });
    }
    /* Handy und Tablet: das Planblatt zeichnet sich, sobald die Karte ins Bild kommt (nicht erst in der Mitte) */
    var plaene = [].slice.call(sec.querySelectorAll('.leist__bild-m--plan'));
    if (plaene.length && 'IntersectionObserver' in W) {
      var io2 = new IntersectionObserver(function (en) {
        en.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('is-zu-sehen'); io2.unobserve(e.target); } });
      }, { threshold: 0.2 });
      plaene.forEach(function (f) { io2.observe(f); });
      offs.push(function () { io2.disconnect(); });
    } else plaene.forEach(function (f) { f.classList.add('is-zu-sehen'); });
  }

  /* ---------- Planblätter (Karte «Planung», Haustechnik) ----------
     Vier Blätter mit Reitern. Solange die Karte aktiv und zu sehen ist, kommt alle 9 Sekunden das nächste Blatt, bis
     jemand einen Reiter wählt oder den Plan vergrössert. Klick auf das Blatt oder auf «Vergrössern»: der Plan über der
     ganzen Seite, Esc schliesst. Mit + und − (Tasten oder Knöpfe, Doppelklick) wird er grösser, dann lässt er sich mit der
     Maus oder dem Finger verschieben. Am Handy ist der grosse Plan schon zu Beginn breiter als der Bildschirm. */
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
        '<div class="pzv__fuss"><p class="pzv__hinweis">Mit + und − vergrössern, dann den Plan verschieben.</p><div class="pzv__lupe">' +
        '<button type="button" class="pzv__z" data-z="-1" aria-label="Plan verkleinern" disabled>' + icon('minus') + '</button>' +
        '<button type="button" class="pzv__z" data-z="1" aria-label="Plan vergrössern">' + icon('plus') + '</button></div></div>';
      BODY.appendChild(v);
      planZeige(v, k);
      box._fest = true;
      var bl = v.querySelector('.pzv__blatt'), fl = v.querySelector('.pzv__flaeche'), STUFEN = [1, 1.5, 2.25, 3.4], zi = 0, zieh = null;
      /* Lupe: Mitte des sichtbaren Ausschnitts bleibt stehen */
      function lupe(d) {
        var n = Math.max(0, Math.min(STUFEN.length - 1, zi + d));
        if (n === zi) return;
        var cx = (bl.scrollLeft + bl.clientWidth / 2) / bl.scrollWidth, cy = (bl.scrollTop + bl.clientHeight / 2) / bl.scrollHeight;
        zi = n;
        fl.style.setProperty('--pz-z', STUFEN[zi]);
        v.classList.toggle('is-zoom', zi > 0);
        bl.scrollLeft = cx * bl.scrollWidth - bl.clientWidth / 2;
        bl.scrollTop = cy * bl.scrollHeight - bl.clientHeight / 2;
        /* Wird der Knopf mit dem Fokus gesperrt, geht der Fokus zum anderen Knopf (sonst wäre er weg) */
        var minus = v.querySelector('[data-z="-1"]'), plus = v.querySelector('[data-z="1"]'), aktiv = D.activeElement;
        minus.disabled = zi === 0;
        plus.disabled = zi === STUFEN.length - 1;
        if (aktiv === minus && minus.disabled) plus.focus();
        else if (aktiv === plus && plus.disabled) minus.focus();
      }
      function taste(e) {
        if (e.key === 'Escape') zu();
        else if ((e.key === '+' || e.key === '=') && !e.ctrlKey && !e.metaKey) lupe(1);
        else if (e.key === '-' && !e.ctrlKey && !e.metaKey) lupe(-1);
      }
      v.addEventListener('click', function (e) {
        var t = e.target.closest('.pzb__tab'), z = e.target.closest('.pzv__z');
        if (t) planZeige(v, +t.getAttribute('data-b'));
        else if (z) lupe(+z.getAttribute('data-z'));
        else if (e.target.closest('.pzv__zu')) zu();
      });
      bl.addEventListener('dblclick', function () { lupe(zi < STUFEN.length - 1 ? 1 : -zi); });
      /* Mit der Maus ziehen wie am Handy mit dem Finger */
      bl.addEventListener('pointerdown', function (e) {
        if (e.pointerType !== 'mouse' || e.button !== 0) return;
        zieh = { x: e.clientX, y: e.clientY, l: bl.scrollLeft, t: bl.scrollTop };
        bl.classList.add('is-zieh');
        bl.setPointerCapture(e.pointerId);
      });
      bl.addEventListener('pointermove', function (e) {
        if (!zieh) return;
        bl.scrollLeft = zieh.l - (e.clientX - zieh.x);
        bl.scrollTop = zieh.t - (e.clientY - zieh.y);
      });
      function los() { zieh = null; bl.classList.remove('is-zieh'); }
      bl.addEventListener('pointerup', los);
      bl.addEventListener('pointercancel', los);
      D.addEventListener('keydown', taste);
      BODY.style.overflow = 'hidden';
      if (app) app.inert = true;
      void v.offsetWidth;   /* erst zeichnen, dann öffnen: so baut sich der Plan auf */
      v.classList.add('is-offen');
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
        var zurueck = auf && auf.offsetParent ? auf : box.querySelector('.pzb__gross');
        auf = null;
        if (!sofort && zurueck) zurueck.focus({ preventScroll: true });
      };
    }
    /* «Planblatt öffnen» (Angebot am Handy, Ausschnitt aus A-01): die Grossansicht der Planblätter im Angebot */
    var auf = null;
    on(D, 'click', function (e) {
      var b = e.target.closest && e.target.closest('[data-plan-gross]');
      if (!b || zu) return;
      var box = D.querySelector('.leist__media .pzb') || boxen[0];
      if (!box) return;
      r33PlanFuellen(box, true);
      planZeige(box, 0);
      auf = b;
      gross(box);
    });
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
        if (jetzt - box._seit >= 9000) { planZeige(box, ((+box.getAttribute('data-k') || 0) + 1) % box.querySelectorAll('.pz').length); box._seit = jetzt; }
      });
    }, 250);
    offs.push(function () { clearInterval(uhr); });
  }

  /* ---------- Abschnitte (beide Firmen) ----------
     Gibt die Abschnitte mit ihrem Bezugspunkt zurück (Kicker oder Titel), für das Strangschema und die Fortschrittslinie.
     Seit Runde 34 ohne Nummern vor den Kickern: Nummern stehen nur noch bei echten Abfolgen. */
  function abschnitte(main) {
    var out = [];
    [].forEach.call(main.children, function (sec) {
      if (sec.id === 'start' || sec.classList.contains('hero') || sec.classList.contains('ticker')) return;
      var k = sec.querySelector('.kicker') || sec.querySelector('h2');
      if (!k) return;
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
    var st = el.closest('.hs__sticky, .rb__pin');
    if (!st) return docOben(el);
    return docOben(sec) + (el.getBoundingClientRect().top - st.getBoundingClientRect().top);
  }
  /* Lage der zwei Leitungen (x), für die Leitungen im Startbereich (initSchichten) */
  var strangLage = null;
  function initStrang() {
    if (PAGE !== 'haustechnik') return;
    var main = D.getElementById('inhalt');
    if (!main) return;
    if (main.classList.contains('vb-ht') || main.classList.contains('us--vb-ht')) return;   /* Runde 38: auf der Fotoseite keine Leitung und keine Nummern; Runde 39: auch nicht auf ihren Unterseiten */
    var A = abschnitte(main), eb = main.querySelector('[data-eb]') || main.querySelector('[data-sch]'), startK = eb ? null : main.querySelector('#start .kicker');
    /* Runde 35: Planpositionen wie vor Runde 34, die Kicker der Abschnitte bekommen ihre Nummer (seite-haustechnik.css).
       Auch in der Vorschau im Admin; die Leitungen nicht. */
    var nr = 0;
    A.forEach(function (a) { if (a.el.classList.contains('kicker') && !a.el.querySelector('.pulse')) a.el.setAttribute('data-nr', pad(++nr)); });
    if (PREVIEW || !A.length) return;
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
      strangLage = { x1: x1, x2: x2, klein: klein };
      /* Bodenaufbau am PC: die Leitungen kommen aus dem Startbereich, der Strang beginnt nahtlos an dessen Unterkante */
      var ausBoden = !!eb && !klein && eb.classList.contains('sch--quelle');
      /* Einblick: die Leitungen beginnen erst unter dem Startbereich */
      var y0 = startK ? docOben(startK) + startK.offsetHeight / 2 - oben : eb ? docOben(eb) + eb.offsetHeight - oben + (ausBoden ? 0 : 24) : 24;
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
      if (!ausBoden) [[x1, 'kalt'], [x2, 'warm']].forEach(function (p) { svg.appendChild(svgEl('circle', { 'class': 'strang__anfang strang--' + p[1], cx: p[0], cy: y0, r: klein ? 1.8 : 2.6 })); });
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
      W.dispatchEvent(new Event('adera:strang'));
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
      strangLage = null;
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
      /* Runde 36: nicht in Abschnitten mit Ton (data-ton): dort tragen Fläche und Licht, nicht der Plan */
      if (!s.classList.contains('sec') || s.classList.contains('sec--soft') || s.classList.contains('band') || s.hasAttribute('data-ton')) return;
      var w = [].filter.call(s.children, function (c) { return c.classList.contains('wrap'); })[0];
      if (!w) return;
      var a = D.createElement('div');
      /* Runde 35: die Kreise A bis D nur im ersten Abschnitt, darunter nur noch die feinen Linien */
      a.className = 'plan-achsen' + (achsen.length ? ' plan-achsen--ohne' : '');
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

  /* Kurzantworten Haustechnik (Runde 35): FAQPage nur auf der Firmenseite, mit denselben Texten, die dort stehen.
     Die Unterseiten haben ihre eigenen Fragen (unterseiten.js, ld-seite). */
  function ldFragen(key, co, us) {
    var alt = D.getElementById('ld-fragen');
    if (alt) alt.parentNode.removeChild(alt);
    var Q = key === 'haustechnik' && co && !us && !SEITE ? htFragenListe(co) : [];
    if (!Q.length) return;
    var s = D.createElement('script');
    s.type = 'application/ld+json';
    s.id = 'ld-fragen';
    s.textContent = JSON.stringify({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: Q.map(function (x) {
      return { '@type': 'Question', name: x.frage, acceptedAnswer: { '@type': 'Answer', text: x.antwort } };
    }) });
    D.head.appendChild(s);
  }

  function meta(title, desc) {
    if (title) D.title = title;
    var m = D.querySelector('meta[name="description"]');
    if (m && desc) m.setAttribute('content', desc);
  }

  /* === R33 Technik: Laden nach Bedarf === */
  /* Schneller Start. Die Firmenseiten laden nur content.js, site.js und feinschliff.js (mit defer), der Rest kommt später:
     - iso.js mit scene-<firma>.js (gezeichneter Ablauf, Standbilder) und tropfen.js (Startbereich mit Tropfen) nur, wenn
       der Inhalt sie braucht. Danach baut sich die Seite einmal neu auf. Die Startseite lädt sie wie bisher selbst.
     - Planblätter (Karte «Planung»): Der Text dafür entsteht einmal; die Zeichnungen kommen erst ins Blatt, wenn die Karte
       in die Nähe kommt (zwei Bildschirme), beim Antippen, mit der Tastatur und beim Drucken.
     - 3D (Haus in 3D, Vom Plan zum Haus): three.js erst nach der ersten Bedienung (Scrollen, Tippen, Taste, Maus) oder
       wenn der Bereich schon zu sehen ist.
     Die Dateinamen stehen ausgeschrieben, damit die Bauskripte (Programm, Vorschau) sie finden. */
  var R33_SKRIPTE = { iso: 'assets/js/iso.js', haustechnik: 'assets/js/scene-haustechnik.js', immobilien: 'assets/js/scene-immobilien.js', tropfen: 'assets/js/tropfen.js' };
  var r33Versucht = {};
  function r33Skript(src) {
    return new Promise(function (ok, nein) {
      var s = D.createElement('script');
      s.src = src;
      s.async = false;   /* in dieser Reihenfolge ausführen: iso.js vor den Szenen */
      s.onload = ok;
      s.onerror = nein;
      D.head.appendChild(s);
    });
  }
  function r33Bedarf() {
    var L = [], keys = [];
    if (D.querySelector('[data-tropfen]') && !W.AderaTropfen) L.push(R33_SKRIPTE.tropfen);
    [].forEach.call(D.querySelectorAll('[data-story], [data-still], [data-door]'), function (el) {
      var k = el.getAttribute('data-story') || el.getAttribute('data-still') || el.getAttribute('data-door');
      if (R33_SKRIPTE[k] && keys.indexOf(k) < 0) keys.push(k);
    });
    if (keys.length && !W.AderaIso) L.push(R33_SKRIPTE.iso);
    keys.forEach(function (k) { if (!sceneFor(k)) L.push(R33_SKRIPTE[k]); });
    /* jede Datei nur einmal versuchen (fehlt sie, bleibt die Seite, wie sie ist) */
    return L.filter(function (src) { return !r33Versucht[src]; });
  }
  function r33Nachladen() {
    var L = r33Bedarf();
    if (!L.length) return;
    L.forEach(function (src) { r33Versucht[src] = true; });
    Promise.all(L.map(r33Skript)).then(function () {
      var y = W.scrollY;
      render();
      W.scrollTo(0, y);
    }, function () { /* ohne Zeichnung: die Seite bleibt, wie sie ist */ });
  }

  /* Erste Bedienung: Scrollen, Rad, Tippen, Taste oder Maus */
  var r33Bedient = false, r33Warten = [];
  (function () {
    var arten = ['scroll', 'wheel', 'touchstart', 'pointerdown', 'keydown', 'mousemove'];
    function los() {
      if (r33Bedient) return;
      r33Bedient = true;
      arten.forEach(function (a) { W.removeEventListener(a, los, true); });
      var L = r33Warten;
      r33Warten = [];
      L.forEach(function (fn) { fn(); });
    }
    arten.forEach(function (a) { W.addEventListener(a, los, { capture: true, passive: true }); });
  })();
  function r33NachBedienung(fn) { if (r33Bedient) fn(); else r33Warten.push(fn); }
  /* Für die 3D-Bereiche: in der Nähe (IntersectionObserver) und schon bedient oder schon zu sehen */
  function r33Jetzt(e) {
    var r = e.boundingClientRect;
    return r33Bedient || (r.top < W.innerHeight && r.bottom > 0);
  }

  /* Planblätter: Text einmal bauen, die Zeichnungen getrennt aufbewahren */
  var r33Plan = null;
  planBlaetter = (function (bauen) {
    return function () {
      if (arguments.length) return bauen.apply(null, arguments);
      if (!r33Plan) {
        var voll = bauen(), teile = r33PlanTeilen(voll);
        r33Plan = teile || { html: voll, inhalte: null };
      }
      return r33Plan.html;
    };
  })(planBlaetter);
  /* <svg class="pz …">Zeichnung</svg> -> <svg class="pz …"></svg>, Zeichnung in r33Plan.inhalte (verschachtelte svg beachtet) */
  function r33PlanTeilen(html) {
    var re = /<svg class="pz[\s"]/g, m, aus = '', pos = 0, inhalte = [];
    while ((m = re.exec(html))) {
      var offen = html.indexOf('>', m.index) + 1, tiefe = 1, i = offen;
      if (!offen) return null;
      while (tiefe > 0) {
        var a = html.indexOf('<svg', i), z = html.indexOf('</svg>', i);
        if (z < 0) return null;
        if (a >= 0 && a < z) { tiefe++; i = a + 4; } else { tiefe--; i = z + 6; }
      }
      inhalte.push(html.slice(offen, i - 6));
      aus += html.slice(pos, offen) + '</svg>';
      pos = i;
      re.lastIndex = i;
    }
    return inhalte.length ? { html: aus + html.slice(pos), inhalte: inhalte } : null;
  }
  function r33PlanFuellen(box, alle) {
    if (!r33Plan || !r33Plan.inhalte || box._r33Voll) return;
    var blaetter = [].slice.call(box.querySelectorAll('.pzb__blatt > .pz'));
    var reihe = blaetter.map(function (s, i) { return i; }).filter(function (i) { return !blaetter[i].firstChild; });
    /* das sichtbare Blatt zuerst */
    reihe.sort(function (a, b) { return (blaetter[b].classList.contains('is-sicht') ? 1 : 0) - (blaetter[a].classList.contains('is-sicht') ? 1 : 0); });
    function eins(i) { if (blaetter[i] && !blaetter[i].firstChild && r33Plan.inhalte[i] != null) blaetter[i].innerHTML = r33Plan.inhalte[i]; }
    if (alle) { reihe.forEach(eins); box._r33Voll = true; return; }
    if (!reihe.length) { box._r33Voll = true; return; }
    eins(reihe.shift());
    /* die übrigen Blätter einzeln, wenn der Browser Zeit hat */
    (function weiter() {
      if (!reihe.length) { box._r33Voll = true; return; }
      var spaeter = W.requestIdleCallback || function (f) { return setTimeout(f, 60); };
      spaeter(function () { if (!box.isConnected) return; eins(reihe.shift()); weiter(); }, { timeout: 600 });
    })();
  }
  function r33PlaeneSpaet() {
    var boxen = [].slice.call(D.querySelectorAll('.pzb'));
    if (!boxen.length || !r33Plan || !r33Plan.inhalte) return;
    boxen.forEach(function (box) {
      /* vor dem Klick in initPlanBlaetter (Grossansicht kopiert die Blätter) und beim Hineingehen mit der Tastatur */
      ['click', 'focusin', 'pointerdown'].forEach(function (a) { on(box, a, function () { r33PlanFuellen(box, true); }, true); });
    });
    on(W, 'beforeprint', function () { boxen.forEach(function (box) { r33PlanFuellen(box, true); }); });
    if (!('IntersectionObserver' in W)) { boxen.forEach(function (box) { r33PlanFuellen(box, true); }); return; }
    var io = new IntersectionObserver(function (en) {
      en.forEach(function (e) { if (e.isIntersecting) { io.unobserve(e.target); r33PlanFuellen(e.target, false); } });
    }, { rootMargin: '200% 0px' });
    boxen.forEach(function (box) { io.observe(box); });
    offs.push(function () { io.disconnect(); });
  }

  /* Bodenaufbau (Haustechnik): Die Lagen sind Schmuck (alt=""), das grösste Element am Anfang ist der Text. Die
     vorgeladene Lage (Preload in haustechnik.html) bleibt, wie sie ist, die übrigen laden mit niedriger Priorität.
     Sonst stuft der Browser sie je nach Zeitpunkt hoch, und Lighthouse rechnet sie zum ersten Bild (Schwankung bis
     etwa 10 Punkte). Zu sehen ist kein Unterschied: Beim Start lädt sonst nichts mehr, das ihnen vorgehen könnte. */
  function r33Prio(src) {
    var b = String(src || '').replace(/-(?:400|600|1000)\.jpg$/, '');
    if (!b) return '';
    var pl = D.querySelectorAll('link[rel="preload"][as="image"]');
    for (var i = 0; i < pl.length; i++) if ((pl[i].getAttribute('imagesrcset') || pl[i].getAttribute('href') || '').indexOf(b) >= 0) return '';
    return ' fetchpriority="low"';
  }

  /* Bilder unter dem Start: Faule Bilder (loading="lazy") holt der Browser bei langsamer Verbindung schon bis
     etwa 2500 px unter dem Fenster, also gleichzeitig mit dem grossen Startbild. Diese Bilder (nicht im Startbereich,
     noch nicht geladen, unter dem Fenster) sind kurz unsichtbar (display: none) und kommen erst, wenn das Startbild
     gemalt und die Seite geladen ist, bei der ersten Bedienung oder spätestens nach 4 s. Sie liegen in festen
     Rahmen; ändert sich ein Rahmen trotzdem, wird dieses Bild nicht gehalten (die Seite springt nicht). */
  var r33Gehalten = [];
  function r33Freigeben() {
    var L = r33Gehalten;
    r33Gehalten = [];
    L.forEach(function (e) { if (e.im.style.display === 'none') e.im.style.display = e.d; });
  }
  function r33BilderHalten() {
    r33Freigeben();
    var app = D.getElementById('app'), start = app && app.querySelector('section');
    if (r33Bedient || PREVIEW || !start || (location.hash && location.hash.length > 1) || !W.PerformanceObserver) return;
    var vh = W.innerHeight || 800, kand = [];
    [].forEach.call(app.querySelectorAll('img[loading="lazy"]'), function (im) {
      if (start.contains(im) || im.complete || !im.parentNode) return;
      var r = im.getBoundingClientRect();
      if (r.top < vh || r.top > vh + 2600 || !(r.width || r.height)) return;
      kand.push({ im: im, d: im.style.display, p: im.parentNode, w: im.parentNode.offsetWidth, h: im.parentNode.offsetHeight });
    });
    if (!kand.length) return;
    kand.forEach(function (e) { e.im.style.display = 'none'; });
    kand.forEach(function (e) { if (e.p.offsetWidth !== e.w || e.p.offsetHeight !== e.h) e.im.style.display = e.d; else r33Gehalten.push(e); });
    if (!r33Gehalten.length) return;
    var fertig = false, t = 0, gemalt = false, geladen = D.readyState === 'complete', po = null;
    function los() {
      if (fertig) return;
      fertig = true;
      clearTimeout(t);
      if (po) po.disconnect();
      r33Freigeben();
    }
    function pruefen() { if (gemalt && geladen && !fertig) setTimeout(los, 100); }
    var arten = PerformanceObserver.supportedEntryTypes || [];
    if (arten.indexOf('largest-contentful-paint') >= 0) {
      po = new PerformanceObserver(function () { gemalt = true; pruefen(); });
      po.observe({ type: 'largest-contentful-paint', buffered: true });
    } else gemalt = true;
    if (!geladen) on(W, 'load', function () { geladen = true; pruefen(); }); else pruefen();
    r33NachBedienung(los);
    on(W, 'beforeprint', los);
    t = setTimeout(los, 4000);
    offs.push(function () { fertig = true; clearTimeout(t); if (po) po.disconnect(); });
  }
  /* === R33 Unterseiten: Weiche, Links und Laden === */
  /* Unterseiten pro Firma (content.<firma>.seiten): Leistung, Referenz, Gebiet. Live liefert seite.php die Adresse /<slug>/
     mit data-seite im body und dem Text für Suchmaschinen, ohne PHP (Vorschau, Programm) gilt <firma>.html?seite=<slug>.
     Die Darstellung steht in assets/js/unterseiten.js und lädt erst, wenn eine Unterseite gebraucht wird.
     Links gibt es nur auf eingeschaltete Seiten (aktiv). Eine Leistung gehört zur Karte im Angebot mit demselben Titel oder
     mit allen Wörtern der Adresse im Titel («heizung-waermepumpen» zu «Heizung und Wärmepumpen»), eine Referenz zum
     Projekt mit demselben Namen («wuerenlingen» zu «Würenlingen»). */
  var SLUG_OK = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
  var SEITE = (function () {
    if (PAGE !== 'haustechnik' && PAGE !== 'immobilien') return '';
    var s = BODY.getAttribute('data-seite');
    if (s === null && !LIVE.home) s = (/[?&]seite=([^&#]*)/.exec(location.search) || [])[1] || '';
    try { s = decodeURIComponent(String(s || '')); } catch (err) { s = ''; }
    return s.toLowerCase().slice(0, 80);
  })();
  function slugVon(t) {
    var s = String(t || '').toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss');
    if (s.normalize) s = s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    return s.replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  }
  function keyVon(co) { return co && co === C.immobilien ? 'immobilien' : 'haustechnik'; }
  function seitenVon(co) {
    return list(co && co.seiten).filter(function (s) { return typeof s === 'object' && SLUG_OK.test(String(s.slug || '')); });
  }
  function seiteFinden(co, slug) { return seitenVon(co).filter(function (s) { return s.slug === slug; })[0] || null; }
  function seiteAn(s) { return !!(s && s.aktiv); }
  /* Adresse einer Unterseite: live «<slug>/» (auf Unterseiten setzt seite.php <base href="/">), sonst über ?seite= */
  function seiteHref(key, slug) {
    if (LIVE.home) return key === LIVE.home ? slug + '/' : 'https://www.' + LIVE.domain[key] + '/' + slug + '/';
    return key + '.html?seite=' + slug + (PREVIEW ? '&vorschau=1' : '');
  }
  function passtZu(s, titel) {
    var t = String(titel || '').trim();
    if (!t) return false;
    if (String(s.titel || '').trim() === t) return true;
    var w = slugVon(t).split('-');
    return String(s.slug).split('-').every(function (x) { return w.indexOf(x) >= 0; });
  }
  function seiteZuKarte(co, x) {
    return x ? seitenVon(co).filter(function (s) { return (s.typ || 'leistung') === 'leistung' && passtZu(s, x.titel); })[0] || null : null;
  }
  function seiteZuProjekt(co, name) {
    var n = slugVon(name);
    return n ? seitenVon(co).filter(function (s) { return s.typ === 'referenz' && (s.slug === n || passtZu(s, name)); })[0] || null : null;
  }
  /* «Mehr zu …» in den Karten des Angebots und in den Projektkarten, nur wenn die Unterseite eingeschaltet ist */
  function mehrLink(co, s, titel) {
    if (!seiteAn(s)) return '';
    return '<a class="arrow-link us-mehr" href="' + esc(seiteHref(keyVon(co), s.slug)) + '" data-us-seite="' + esc(s.slug) + '">Mehr zu ' + esc(titel || s.titel) + icon('arrow') + '</a>';
  }
  function mehrKarte(co, x) { return mehrLink(co, seiteZuKarte(co, x), x && x.titel); }
  function mehrProjekt(co, name) { return mehrLink(co, seiteZuProjekt(co, name), name); }
  /* Fuss: eingeschaltete Unterseiten als eigene Spalten (Angebot, Referenzen, Gebiete); zelle = Klasse der Spalte im
     Fuss der Firma (z.B. «fim__zelle» im Fuss der Immobilien) */
  /* auf (Haustechnik, Runde 34): jede Gruppe als <details>, am Handy zugeklappt, am PC offen (initFussAuf) */
  function fussSeiten(key, co, zelle, auf) {
    var an = seitenVon(co).filter(seiteAn);
    /* R35 Immobilien: Projekte im Verkauf (typ «projekt») als eigene Spalte */
    return [['leistung', 'Angebot'], ['referenz', 'Referenzen'], ['projekt', 'Im Verkauf'], ['gebiet', 'Gebiete']].map(function (g) {
      var l = an.filter(function (s) { return (s.typ || 'leistung') === g[0]; });
      var links = '<ul class="ftr__links">' + l.map(function (s) {
        return '<li><a href="' + esc(seiteHref(key, s.slug)) + '" data-us-seite="' + esc(s.slug) + '">' + esc(String(s.kurztitel || '').trim() || s.titel || s.slug) + '</a></li>';   /* Runde 39: kurztitel */
      }).join('') + '</ul>';
      if (!l.length) return '';
      return auf ? '<details class="ftr__seiten fh__auf' + (zelle ? ' ' + zelle : '') + '" open><summary class="ftr__titel">' + g[1] + '</summary>' + links + '</details>'
        : '<div class="ftr__seiten' + (zelle ? ' ' + zelle : '') + '"><h2 class="ftr__titel">' + g[1] + '</h2>' + links + '</div>';
    }).join('');
  }
  /* Fuss Haustechnik (Runde 34): die Unterseiten sind am Handy zugeklappt, am PC immer offen (dort ist der Titel kein Knopf) */
  function initFussAuf() {
    var ds = [].slice.call(D.querySelectorAll('details.fh__auf'));
    if (!ds.length || !W.matchMedia) return;
    var mq = W.matchMedia('(max-width: 600px)');
    function setzen() {
      ds.forEach(function (d) {
        var su = d.querySelector('summary');
        d.open = !mq.matches;
        if (!su) return;
        if (mq.matches) su.removeAttribute('tabindex'); else su.tabIndex = -1;
      });
    }
    ds.forEach(function (d) { var su = d.querySelector('summary'); if (su) on(su, 'click', function (e) { if (!mq.matches) e.preventDefault(); }); });
    if (mq.addEventListener) on(mq, 'change', setzen);
    setzen();
  }
  /* Handy-Menü: die eingeschalteten Unterseiten unter den Punkten (auftritt.css «Menü», unterseiten.css) */
  function mnavSeiten(co, i) {
    var an = co ? seitenVon(co).filter(seiteAn) : [];
    if (!an.length) return '';
    var key = keyVon(co);
    return '<div class="mnav__seiten" style="--i:' + i + '"><p class="mnav__seiten-k">Mehr dazu</p><ul>' + an.map(function (s) {
      return '<li><a href="' + esc(seiteHref(key, s.slug)) + '" data-us-seite="' + esc(s.slug) + '"><span>' + esc(String(s.kurztitel || '').trim() || s.titel || s.slug) + '</span></a></li>';   /* Runde 39: kurztitel */
    }).join('') + '</ul></div>';
  }
  /* Darstellung laden: Läuft site.js noch im Parser, kommt unterseiten.js direkt dahinter (vor feinschliff.js).
     Im Livebetrieb setzt seite.php das Script schon vor site.js. */
  var US_DATEI = 'assets/js/unterseiten.js';
  var usStand = { lief: false, fehler: false };
  function usFehlt() { usStand.fehler = true; if (W.AderaSite) W.AderaSite.render(); }
  function usLaden() {
    if (usStand.lief) return;
    usStand.lief = true;
    var cur = D.currentScript;
    if (cur && cur.src && !cur.async && !cur.defer && D.readyState === 'loading') {
      try {
        D.write('<script src="' + US_DATEI + '"><\/script>');
        D.addEventListener('DOMContentLoaded', function () { if (!W.AderaUnterseiten) usFehlt(); });
        return;
      } catch (err) { /* unten weiter */ }
    }
    var s = D.createElement('script');
    s.src = US_DATEI;
    s.onerror = usFehlt;
    D.head.appendChild(s);
  }
  /* Unterseite bauen: false = unterseiten.js lädt noch (es ruft render() danach selbst), null = keine Unterseite */
  /* Runde 39: Mit der Fotoseite (haustechnik.vollbild.aktiv) sehen die Unterseiten aus wie die Firmenseite: Kontakt ohne
     Plankopf und Stempel, Fuss ohne Planzellen, Kameraflug im dunklen Ton der Seite, nur helle Töne, keine Leitung, keine
     Kicker, Zeiger des Browsers (main.us--vb-ht, vollbild-haustechnik.css). */
  var VB_TON_US = { ueberblick: 'papier', schritte: 'beton', fotos: 'papier', mehr: 'papier', heizungsersatz: 'beton', fragen: 'papier', kontakt: 'papier' };
  function vbUsFlug(c, R, id, o) {
    var R2 = {}, k;
    for (k in R) if (Object.prototype.hasOwnProperty.call(R, k)) R2[k] = R[k];
    R2.kicker = '';
    R2.ton = 'anthrazit';
    return rundgang(c, R2, id, o);
  }
  function unterseite(key, co) {
    var U = W.AderaUnterseiten;
    if (!U) { if (usStand.fehler) return null; usLaden(); return false; }
    var vbUs = key === 'haustechnik' && vbHtAn(co);
    var html = U.seite({
      C: C, key: key, co: co, slug: SEITE, PREVIEW: PREVIEW, DEMO: DEMO, REDUCED: REDUCED, LIVE: LIVE,
      esc: esc, icon: icon, pic: pic, bigSrc: bigSrc, bigSet: bigSet, webpSet: webpSet, pad: pad, list: list, kicker: kicker, telHref: telHref, mailHref: mailHref, telIntl: telIntl,
      header: header, themen: themen,
      /* nach dem Zusammenführen: Kontakt und Fuss wie auf der Firmenseite */
      contact: function (k, c) {
        if (k !== 'immobilien') return vbUs ? vbHtKontakt(k, c, {}) : kontaktHaustechnik(k, c);
        var s = seiteFinden(c, SEITE), art = s && s.knopf && typeof s.knopf === 'object' ? s.knopf.art : '';
        if (s && s.typ === 'projekt') art = 'interessent';   /* R35: Projekt im Verkauf, immer die Interessentenliste */
        return kontaktImmobilien(k, c, { grundstueck: 'verkaufen', bewertung: 'bewertung', interessent: 'interessent', anfrage: 'anfrage' }[art] || '');
      },
      footer: function (k, c) { return k === 'immobilien' ? footerImmobilien(k, c) : vbUs ? vbHtFuss(k, c) : fussHaustechnik(k, c); }, pageOf: pageOf, lightbox: lightbox, on: on, offs: offs, LOGO_MASS: LOGO_MASS,
      seiteHref: seiteHref, seitenVon: seitenVon, seiteFinden: seiteFinden, seiteAn: seiteAn, seiteZuKarte: seiteZuKarte,
      seiteZuProjekt: seiteZuProjekt, slugVon: slugVon, keyVon: keyVon,
      vergleich: vergleich,   /* Runde 34: Vorher – nachher der Firma, auf Wunsch auch auf der Unterseite (Feld «vergleich») */
      rundgang: vbUs ? vbUsFlug : rundgang, FLUEGE: FLUEGE,   /* Runde 36: Kameraflug der Firma auf der Unterseite (Feld «flug») */
      check: function (c) { return key === 'haustechnik' ? checkHaustechnik(c) : ''; },   /* Runde 37: Heizungsersatz-Check auf der Unterseite (Feld «check») */
      toene: function (h) { return key === 'haustechnik' ? htToene(h, vbUs ? VB_TON_US : null) : h; },   /* Runde 36: Töne der Abschnitte (Haustechnik) */
      grundriss: grundriss    /* R35 Immobilien: Beispielwohnung auf der Unterseite «verkauf» (Feld «grundriss») */
    });
    /* Runde 39: Die Zeile «Störungsdienst …» im Kopf nur mit vollbild.start.dienst (sonst steht er schon im Kopf der Seite) */
    var VS = (co.vollbild && co.vollbild.start) || {}, ohneHw = VS.dienst === true ? '' : 'us--ohne-hinweis ';
    var mk = function (h) { return h.replace('<main id="inhalt" class="us ', '<main id="inhalt" class="us us--vb-ht ' + ohneHw); };
    if (vbUs && html && typeof html === 'object' && typeof html.html === 'string') html.html = mk(html.html);
    else if (vbUs && typeof html === 'string') html = mk(html);
    return html;
  }
  /* Übergang zur Unterseite (View Transitions, nur wo der Browser es kann, ohne «Bewegung reduzieren», unterseiten.css):
     Das Foto der angeklickten Karte wird zum grossen Foto der Unterseite. Nur zu Seiten aus seite.php (live «/» und
     «/<adresse>/»): Sie zeigen sich erst, wenn site.js sie gebaut hat (rel=expect). Sonst (Vorschau, Impressum, andere
     Domain) den Übergang auslassen, damit der Browser ihn nicht mit einem Fehler abbricht. */
  var usKlick = null;
  D.addEventListener('click', function (e) { usKlick = (e.target.closest && e.target.closest('a[data-us-seite]')) || null; }, true);
  function usAuslassen(vt) {
    var still = function () { /* ausgelassen, kein Fehler */ };
    ['ready', 'finished', 'updateCallbackDone'].forEach(function (p) { if (vt[p] && vt[p].catch) vt[p].catch(still); });
    vt.skipTransition();
  }
  function usUebergangZiel(url) {
    if (!LIVE.home || !url) return false;
    try { url = new URL(url); } catch (err) { return false; }
    return url.origin === location.origin && (url.pathname === '/' || /^\/[a-z0-9]+(?:-[a-z0-9]+)*\/$/.test(url.pathname));
  }
  W.addEventListener('pageswap', function (e) {
    if (!e.viewTransition) return;
    if (REDUCED || !usUebergangZiel(e.activation && e.activation.entry && e.activation.entry.url)) { usAuslassen(e.viewTransition); return; }
    if (!usKlick) return;
    var a = usKlick, el = null, i = a.closest('[data-i]'), kap = a.closest('.hs__kapitel');
    var sichtbar = function (x) { var r = x && x.getBoundingClientRect(); return r && r.width > 0 && r.bottom > 0 && r.top < W.innerHeight ? x : null; };
    if (i && i.classList.contains('leist__item')) el = sichtbar(i.querySelector('.leist__bild-m img')) || sichtbar(D.querySelector('.leist__bild[data-i="' + i.getAttribute('data-i') + '"] img'));
    else if (i && i.classList.contains('lk__karte')) el = sichtbar(i.querySelector('.lk__foto img'));   /* Angebot Haustechnik (Runde 35) */
    else if (a.closest('.card')) el = sichtbar(a.closest('.card').querySelector('.card__bild img'));
    else if (kap && kap.parentNode.classList.contains('hs__projekt')) el = sichtbar(kap.parentNode.querySelector('.hs__item img'));
    else if (kap && kap.nextElementSibling) el = sichtbar(kap.nextElementSibling.querySelector('img'));
    if (!el) return;
    el.style.viewTransitionName = 'us-bild';
    e.viewTransition.finished.then(function () { el.style.viewTransitionName = ''; }, function () { el.style.viewTransitionName = ''; });
  });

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
    kiHinweise(C, 0);   /* Runde 43: KI-hochgerechnete Fotos mit «Visualisierung auf Basis eigener Fotos» */
    var key = PAGE === 'haustechnik' || PAGE === 'immobilien' ? PAGE : null;
    var co = key ? C[key] : null;
    var recht = PAGE === 'impressum' || PAGE === 'datenschutz', lf = recht && FIRMA ? C[FIRMA].firma : null;
    setRootBrand(co ? co.design : lf ? C[FIRMA].design : C.haustechnik.design);
    var html, us = co && SEITE ? unterseite(key, co) : null;   /* R33 Unterseiten: false = unterseiten.js lädt noch */
    if (us === false) return;
    if (us) html = us.html;
    else if (co) html = companyPage(key);
    else if (PAGE === 'impressum' || PAGE === 'datenschutz') html = legalPage(PAGE);
    else html = startPage();
    app.innerHTML = html;
    initTonErsatz();
    if (co) meta(co.seo && co.seo.titel, co.seo && co.seo.beschreibung);
    else if (lf && PAGE === 'impressum') meta('Impressum – ' + lf.name, 'Impressum der ' + lf.name + ', ' + lf.strasse + ', ' + lf.plz + ' ' + lf.ort + ': Handelsregister, UID und Kontakt.');
    else if (lf) meta('Datenschutzerklärung – ' + lf.name, 'Datenschutzerklärung der ' + lf.name + ': welche Daten wir bearbeiten, wozu, wie lange und welche Rechte Sie haben.');
    else if (PAGE === 'impressum') meta('Impressum – Adera Partner GmbH und Adera Immobilien AG');
    else if (PAGE === 'datenschutz') meta('Datenschutzerklärung – Adera Partner GmbH und Adera Immobilien AG');
    else meta(C.start.seo && C.start.seo.titel, C.start.seo && C.start.seo.beschreibung);
    jsonld(key, co);
    ldFragen(key, co, us);
    initHeader();
    initStories();
    initPhasen();
    initFlug();
    initTropfen();
    initHaus3D();
    initStills();
    initEinblick();
    initSchichten();
    initVbHt();   /* Runde 38: Fotoseite Haustechnik */
    initDurchblick();
    initWand();
    initGrundriss();
    initPlanHaus();
    initImmo36();   /* Runde 36 Immobilien: Töne, Bewegung, Zeitraffer */
    initZeitlinse();
    initVergleich();
    initRohbau();
    initRundgang();
    initProtokoll();
    initZeilen();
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
    initFussAuf();
    initStrang();
    /* zuletzt: misst die fertige Seite (Fenster im Bauablauf, Höhe der Projekte, Schriftgrössen) */
    initRein();
    initStartfilm();
    initKartenfilme();
    /* R33 Technik: Planblätter später zeichnen, fehlende Skripte nachladen, Bilder unter dem Start kurz halten */
    r33PlaeneSpaet();
    r33Nachladen();
    r33BilderHalten();
    if (us) us.danach();   /* R33 Unterseiten: Titel, Meta, strukturierte Daten, Verhalten */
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
  /* R33 Technik: Statistik erst nach dem Laden, nur wenn eingeschaltet (siehe r33StatistikLaden) */
  r33StatistikLaden();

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
        /* Antwort an den Admin: Steht der Bereich auf dieser Seite? Sonst zeigt er einen Hinweis über der Vorschau */
        try {
          W.parent.postMessage({ type: 'adera:ziel', ziel: d.ziel, da: d.ziel === 'top' || !!(el && el.getClientRects().length) },
            location.origin && location.origin !== 'null' ? location.origin : '*');
        } catch (err) { /* kein Admin */ }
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
      if (W.parent !== W) W.parent.postMessage({ type: 'adera:ready', page: PAGE, seite: SEITE }, location.origin && location.origin !== 'null' ? location.origin : '*');
    } catch (err) { /* kein Admin */ }
  }

  /* stories(): laufende Scroll-Animationen, gebraucht von werkzeuge/videos-erzeugen.js */
  W.AderaSite = { render: render, stories: function () { return running.filter(function (r) { return r.track; }); } };
})(window, document);
