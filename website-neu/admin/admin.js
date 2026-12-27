/* ==========================================================================
   ADERA – Admin
   Inhalte der Website bearbeiten, mit Live-Vorschau rechts.
   Mit Server (PHP): Anmelden, Speichern, Sicherungen, Bilder hochladen.
   Ohne Server: Änderungen bleiben in diesem Browser, content.js zum Herunterladen.
   ========================================================================== */
(function (W, D) {
  'use strict';

  var API = '../api/';
  var KEY_DRAFT = 'adera-admin-entwurf';
  var KEY_LOCAL = 'adera-admin-lokal';
  var KEY_UI = 'adera-admin-ansicht';
  var FIRMEN = ['haustechnik', 'immobilien'];
  var NAME = { haustechnik: 'Adera Partner GmbH', immobilien: 'Adera Immobilien AG' };
  var KURZ = { haustechnik: 'Haustechnik', immobilien: 'Immobilien' };
  var MAIL = { haustechnik: 'info@aderapartner.ch', immobilien: 'info@aderaimmobilien.ch' };
  /* mitgelieferte Fotos (assets/img/<name>-600|900|1200.jpg) */
  var FOTOS = ['karte-heizung-waermepumpen', 'karte-lueftung-gitter', 'karte-sanitaer-wc', 'karte-badumbau-eiche',
    'karte-service-technikraum', 'bad-marmor-schwarz-v2', 'bad-rundspiegel-dusche-v3',
    'doppellavabo-rundspiegel-v2', 'dusche-armatur-bronze-v2', 'heizraum-v3',
    'kueche-armatur-schwarz-v2', 'kueche-spuele-v2', 'wanne-ecke-hell-v2', 'wanne-marmor-v2', 'wanne-armatur-schwarz', 'waschtisch-blau-led-v2'];
  var ICONS = [['heizung', 'Heizung'], ['lueftung', 'Lüftung'], ['sanitaer', 'Sanitär'], ['bad', 'Bad'], ['planung', 'Planung'],
    ['service', 'Service'], ['grundstueck', 'Grundstück'], ['verkauf', 'Verkauf'], ['vermietung', 'Vermietung'],
    ['bewertung', 'Bewertung'], ['umbau', 'Umbau'], ['phone', 'Telefon'], ['doc', 'Dokument'], ['route', 'Route'], ['clock', 'Uhr'], ['check', 'Haken']];
  var PAGES = [['index', 'Startseite'], ['haustechnik', 'Haustechnik'], ['immobilien', 'Immobilien'], ['impressum', 'Impressum'], ['datenschutz', 'Datenschutz']];
  /* Anderer Speicher statt PHP, z.B. das Programm in Claude (werkzeuge/programm/backend.js).
     Er übernimmt api() und send(). Ohne window.ADERA_BACKEND läuft alles wie bisher über den Ordner api/. */
  var BACKEND = W.ADERA_BACKEND || null;
  var ROOT = BACKEND && typeof BACKEND.root === 'string' ? BACKEND.root : '../';
  function pageFile(p) { return ROOT + ((BACKEND && BACKEND.seiten && BACKEND.seiten[p]) || p) + '.html'; }

  var S = {
    mode: '',            // 'server' | 'lokal'
    note: '',            // warum ohne Server
    csrf: '',
    status: null,
    c: null,             // Inhalte (Arbeitskopie)
    saved: '',           // JSON des gespeicherten Stands
    savedAt: '',
    saving: false,
    sec: '',
    device: 'computer',
    page: '',
    ready: false,
    goto: 'top',
    medien: null,
    lokalDateien: []
  };
  var ui = {};
  var uid = 0;

  /* ======================================================================
     Hilfen
     ====================================================================== */
  function h(tag, attrs, kids) {
    var el = (MIT ? MIT.doc : D).createElement(tag);
    if (attrs) {
      for (var k in attrs) {
        var v = attrs[k];
        if (v == null || v === false) continue;
        if (k === 'class') el.className = v;
        else if (k === 'text') el.textContent = v;
        else if (k === 'html') el.innerHTML = v; /* nur feste Zeichenfolgen (Symbole) */
        else if (k.slice(0, 2) === 'on') el.addEventListener(k.slice(2), v);
        else el.setAttribute(k, v === true ? '' : v);
      }
    }
    add(el, kids);
    return el;
  }
  function add(el, kids) {
    if (kids == null || kids === false) return;
    if (Array.isArray(kids)) { kids.forEach(function (k) { add(el, k); }); return; }
    el.appendChild(typeof kids === 'string' ? D.createTextNode(kids) : kids);
  }
  function $(sel, root) { return (root || D).querySelector(sel); }
  function val(v) { return v == null ? '' : String(v); }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  /* Mehrere Abläufe pro Seite (story.kapitel). Ältere Inhalte haben nur die Liste «phasen»:
     Sind darin eigene, hochgeladene Bilder, wird sie zum ersten Ablauf. Sonst gelten die Abläufe aus content.js.
     Gleiche Funktion auf der Website (site.js). */
  function kapitelUpgrade(s, d) {
    var dk = d && Array.isArray(d.kapitel) ? d.kapitel : null;
    if (!Array.isArray(s.kapitel)) {
      var alt = Array.isArray(s.phasen) ? s.phasen.filter(function (x) { return x && x.bild; }) : [];
      var eigene = alt.some(function (x) { return !/^assets\//.test(x.bild); });
      s.kapitel = dk ? clone(dk) : [];
      if (alt.length && (eigene || !s.kapitel.length)) {
        if (s.kapitel.length) s.kapitel[0].phasen = alt;
        else s.kapitel = [{ name: '', titel: '', text: '', phasen: alt }];
      }
    }
    s.kapitel = s.kapitel.filter(function (k) { return k && typeof k === 'object'; });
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
  /* Ältere gespeicherte Inhalte: neue Felder ergänzen. Hat content.js für Immobilien Bauphasen
     und stand dort noch die gezeichnete Animation, werden die Bauphasen übernommen (gleich wie in site.js). */
  /* Runde 36: alle Flug-Plätze beider Firmen (site.js FLUEGE), Namen für die Auswahl auf den Unterseiten */
  var FLUEGE = ['flug', 'rundgang', 'flugPlan', 'flugHeizung', 'flugLueftung', 'flugBad', 'flugWohnung', 'flugModell', 'flugInnen'];
  /* Runde 42: Namen wie im Inhaltsverzeichnis (Wörter des Inhabers: «Kameraflug Technikraum» statt «Vom Bad in den Technikraum») */
  var FLUG_NAMEN = { haustechnik: { flug: 'Kameraflug Technikraum', flugPlan: 'Kameraflug Planung', flugHeizung: 'Kameraflug Heizung', flugLueftung: 'Kameraflug Lüftung', flugBad: 'Kameraflug Bad' },
    immobilien: { flug: 'Kameraflug Würenlingen', rundgang: 'Rundgang Klingnau', flugWohnung: 'Kameraflug Wohnung', flugModell: 'Kameraflug Modell', flugInnen: 'Kameraflug Bad Klingnau' } };
  /* Runde 40: Der Film fürs Handy «Vom Bad in den Technikraum» (technikraum.mp4) ist verworfen und gelöscht (Nebel und
     unmögliche Leitungen im Schacht). Runde 41: Neu ist technikraum-handy.mp4 (9:16). Steht im gespeicherten Inhalt noch
     der alte Film oder ist der Handy-Film leer wie in Runde 40 (Film für den Computer unverändert), kommt der neue aus
     content.js; ohne ihn dort läuft am Handy der Film für den Computer im Rahmen 4:5 (fokusHandy). Gleich in site.js. */
  function technikraumHandy(ht, dht) {
    var R = ht && ht.flug, D = dht && dht.flug;
    if (!R) return;
    var neu = D && String(D.filmHandy || '').trim() && D.filmHandy !== 'assets/rundgang/technikraum.mp4' ? D : null;
    var alt = R.filmHandy === 'assets/rundgang/technikraum.mp4';
    var leer = !String(R.filmHandy || '').trim() && !String(R.bildHandy || '').trim() && neu && R.film === neu.film;
    if (!alt && !leer) return;
    R.filmHandy = neu ? neu.filmHandy : ''; R.bildHandy = neu ? neu.bildHandy || '' : ''; R.bildEndeHandy = neu ? neu.bildEndeHandy || '' : '';
    if (!String(R.fokusHandy || '').trim() && D && D.fokusHandy) R.fokusHandy = D.fokusHandy;
  }
  function upgrade(c) {
    var def = W.ADERA_CONTENT;
    if (!c) return c;
    /* === R33 Haustechnik: neue Bereiche (Heizungsersatz, Formulare) und neue Felder (Störungsdienst, Lehre, Firmenprofil), solange sie noch nie gespeichert wurden === */
    var ht = c.haustechnik, dht = def && def.haustechnik;
    if (ht && dht) {
      /* Runde 35: Kurzantworten (fragen) neu, im Startbereich der Link zum Check (hero.checkLink) */
      ['check', 'formulare', 'fragen'].forEach(function (n) { if (ht[n] === undefined && dht[n]) ht[n] = clone(dht[n]); });
      if (ht.vollbild === undefined && dht.vollbild) ht.vollbild = clone(dht.vollbild);   /* Runde 38: Fotoseite */
      /* Runde 40: die Flüge Technikraum und Heizung auf der Fotoseite, solange sie dort noch nie gespeichert wurden */
      if (ht.vollbild && dht.vollbild) ['flugTechnikraum', 'flugHeizung'].forEach(function (n) { if (ht.vollbild[n] === undefined && dht.vollbild[n]) ht.vollbild[n] = clone(dht.vollbild[n]); });
      technikraumHandy(ht, dht);
      [['band', ['jetzt', 'sofort', 'melden', 'meldenText', 'wartung']], ['jobs', ['berufe', 'schnupper']], ['firma', ['profilPdf']], ['hero', ['checkLink']]].forEach(function (x) {
        var o = ht[x[0]], d = dht[x[0]];
        if (o && d) x[1].forEach(function (n) { if (o[n] === undefined && d[n] !== undefined) o[n] = clone(d[n]); });
      });
    }
    /* Hat eine Firma noch keine eigenen Bilder und läuft noch die gezeichnete Animation, kommen einmal
       die Bauphasen aus content.js. Danach gilt, was gespeichert ist (phasenGeprueft). */
    ['haustechnik', 'immobilien'].forEach(function (key) {
      var s = c[key] && c[key].story, d = def && def[key] && def[key].story;
      if (!s) return;
      var dp = d && (Array.isArray(d.phasen) ? d.phasen : Array.isArray(d.kapitel) && d.kapitel[0] && d.kapitel[0].phasen);
      var p = Array.isArray(dp) ? dp.filter(function (x) { return x && x.bild; }) : [];
      var eigene = Array.isArray(s.phasen) && s.phasen.some(function (x) { return x && x.bild; });
      if ((s.phasen === undefined || (!eigene && !s.phasenGeprueft)) && p.length) {
        s.phasen = clone(p);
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
      if (ih.alt === undefined && di.alt) ih.alt = clone(di.alt);
    }
    /* Kacheln der Startseite: Bild statt Zeichnung, solange das Feld noch nie gespeichert wurde */
    ['haustechnik', 'immobilien'].forEach(function (key) {
      var t = c.start && c.start[key], dt = def && def.start && def.start[key];
      if (!t || !dt || t.bild !== undefined || !dt.bild) return;
      t.bild = dt.bild;
      if (t.hinweis === undefined) t.hinweis = dt.hinweis || '';
      if (t.alt === undefined && dt.alt) t.alt = clone(dt.alt);
    });
    /* neuer Bereich «Zahlen» (gleich wie in site.js) */
    ['haustechnik', 'immobilien'].forEach(function (key) {
      if (c[key] && c[key].zahlen === undefined && def && def[key] && def[key].zahlen) c[key].zahlen = clone(def[key].zahlen);
    });
    /* neuer Bereich «Rohbau» und Startbereich «Grosse Wörter» (Einblick), solange sie noch nie gespeichert wurden */
    ['haustechnik', 'immobilien'].forEach(function (key) {
      if (c[key] && c[key].rohbau === undefined && def && def[key] && def[key].rohbau) c[key].rohbau = clone(def[key].rohbau);
      /* neuer Bereich «Hinter der Wand» (Haustechnik) */
      if (c[key] && c[key].wand === undefined && def && def[key] && def[key].wand) c[key].wand = clone(def[key].wand);
      /* neuer Bereich «Haus in 3D» (Haustechnik) */
      if (c[key] && c[key].durchblick === undefined && def && def[key] && def[key].durchblick) c[key].durchblick = clone(def[key].durchblick);
      var hh = c[key] && c[key].hero, dh = def && def[key] && def[key].hero;
      if (hh && dh && hh.einblick === undefined && dh.einblick) { hh.einblick = clone(dh.einblick); if (dh.effekt === 'einblick') hh.effekt = 'einblick'; }
      /* Startbereich «Bodenaufbau in 3D» (Haustechnik) */
      if (hh && dh && hh.schichten === undefined && dh.schichten) { hh.schichten = clone(dh.schichten); if (dh.effekt === 'schichten') hh.effekt = 'schichten'; }
      /* Erstes Bild vor dem Bodenaufbau (Runde 34, gleich wie in site.js) */
      if (hh && hh.schichten && dh && dh.schichten && hh.schichten.vorspann === undefined && dh.schichten.vorspann) hh.schichten.vorspann = clone(dh.schichten.vorspann);
    });
    /* neuer Bereich «Referenzen» Immobilien (gleich wie in site.js) */
    if (c.immobilien && c.immobilien.projekte === undefined && def && def.immobilien && def.immobilien.projekte) c.immobilien.projekte = clone(def.immobilien.projekte);
    /* neuer Bereich «Vom Plan zum Haus» Immobilien (site.js nimmt sonst den Bereich aus content.js) */
    if (c.immobilien && c.immobilien.planhaus === undefined && def && def.immobilien && def.immobilien.planhaus) c.immobilien.planhaus = clone(def.immobilien.planhaus);
    /* R33 Immobilien: neue Bereiche «Verkaufen» und «Interessentenliste», drei Wege im Kontakt, Firmenprofil (site.js nimmt sonst content.js) */
    if (c.immobilien && def && def.immobilien) ['verkaufen', 'interessenten'].forEach(function (x) { if (c.immobilien[x] === undefined && def.immobilien[x]) c.immobilien[x] = clone(def.immobilien[x]); });
    if (c.immobilien && c.immobilien.kontakt && c.immobilien.kontakt.wege === undefined && def && def.immobilien && def.immobilien.kontakt && def.immobilien.kontakt.wege) c.immobilien.kontakt.wege = clone(def.immobilien.kontakt.wege);
    if (c.immobilien && c.immobilien.firma && c.immobilien.firma.profilPdf === undefined) c.immobilien.firma.profilPdf = (def && def.immobilien && def.immobilien.firma && def.immobilien.firma.profilPdf) || '';
    /* Runde 34: neuer Bereich «Vorher – nachher» (beide Firmen, gleich wie in site.js) */
    ['haustechnik', 'immobilien'].forEach(function (key) {
      if (c[key] && c[key].vergleich === undefined && def && def[key] && def[key].vergleich) c[key].vergleich = clone(def[key].vergleich);
    });
    /* neuer Bereich «Zeitlinse» Immobilien (gleich wie in site.js) */
    if (c.immobilien && c.immobilien.zeitlinse === undefined && def && def.immobilien && def.immobilien.zeitlinse) c.immobilien.zeitlinse = clone(def.immobilien.zeitlinse);
    /* neuer Bereich «Bauschritte» Immobilien, Bauablauf in Fotos (gleich wie in site.js) */
    if (c.immobilien && c.immobilien.bauablauf === undefined && def && def.immobilien && def.immobilien.bauablauf) c.immobilien.bauablauf = clone(def.immobilien.bauablauf);
    /* R33 Technik: Einstellungen «Statistik» (Matomo), solange sie noch nie gespeichert wurden */
    if (c.statistik === undefined && def && def.statistik) c.statistik = clone(def.statistik);
    /* Runde 34 Immobilien: neue Felder im Einblick und im Angebot (gleich wie immoRunde34 in site.js). Vorher lief im
       Einblick kein Film: Fehlt sein erstes Bild, kommen Film und erstes Bild zusammen aus content.js. */
    (function () {
      var hh = c.immobilien && c.immobilien.hero, dh = def && def.immobilien && def.immobilien.hero;
      var e = hh && hh.einblick, de = dh && dh.einblick;
      if (e && de) {
        ['fokus', 'nah', 'handyOhneWorte', 'wege'].forEach(function (x) { if (e[x] === undefined && de[x] !== undefined) e[x] = clone(de[x]); });
        if (e.filmbild === undefined && de.filmbild && hh.effekt === 'einblick') {
          ['filmbild', 'filmbildHandy', 'bildGross'].forEach(function (x) { if (de[x] !== undefined) e[x] = clone(de[x]); });
          ['startfilm', 'startfilmHandy', 'startfilmSchleife', 'startfilmHinweis'].forEach(function (x) { if (dh[x] !== undefined) hh[x] = clone(dh[x]); });
        }
      }
      var l = c.immobilien && c.immobilien.leistungen, dl = def && def.immobilien && def.immobilien.leistungen;
      if (l && dl && l.ansichten === undefined && dl.ansichten) l.ansichten = clone(dl.ansichten);
      if (l && dl && l.modell === undefined && dl.modell) l.modell = clone(dl.modell);
    })();
    /* R35 Immobilien: neuer Bereich «Im Verkauf» (vermarktung), solange er noch nie gespeichert wurde */
    if (c.immobilien && c.immobilien.vermarktung === undefined && def && def.immobilien && def.immobilien.vermarktung) c.immobilien.vermarktung = clone(def.immobilien.vermarktung);
    /* Runde 35: Kameraflüge beim Scrollen (flug bei beiden Firmen, rundgang bei Immobilien), solange sie noch nie gespeichert wurden.
       Runde 36: alle Flug-Plätze (FLUEGE, gleich wie in site.js) */
    ['haustechnik', 'immobilien'].forEach(function (key) {
      FLUEGE.forEach(function (f) { if (c[key] && c[key][f] === undefined && def && def[key] && def[key][f]) c[key][f] = clone(def[key][f]); });
    });
    /* Runde 36 Haustechnik (gleich wie in site.js): Flug auf den Unterseiten, So arbeiten wir als Protokoll, Titel in zwei Teilen */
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
      if (h.hero && dh.hero && h.hero.titelZusatz === undefined && dh.hero.titelZusatz !== undefined && h.hero.titel === 'Heizung, Lüftung und Sanitär aus Spreitenbach.') {
        h.hero.titel = dh.hero.titel; h.hero.titelZusatz = dh.hero.titelZusatz;
      }
    })();
    /* Runde 35 Immobilien: neue Felder (gleich wie immoRunde35 in site.js). Fehlende Felder kommen aus content.js,
       gespeicherte Werte bleiben. Die Fenster im Bau über die ganze Seite sind im Admin nicht änderbar und kommen darum
       immer aus content.js (Kapitel mit demselben Namen). */
    (function () {
      var ci = c.immobilien, di = def && def.immobilien;
      if (!ci || !di) return;
      function feld(o, d, x) { if (o && d && o[x] === undefined && d[x] !== undefined) o[x] = clone(d[x]); }
      var e = ci.hero && ci.hero.einblick, de = di.hero && di.hero.einblick;
      feld(e, de, 'pcOhneWorte');
      ['bewertung'].forEach(function (x) { feld(ci, di, x); });
      feld(ci.vergleich, di.vergleich, 'aufStart');
      feld(ci.zeitlinse, di.zeitlinse, 'aufStart');
      ['kriterien', 'modelle', 'antwortzeit', 'leiste'].forEach(function (x) { feld(ci.verkaufen, di.verkaufen, x); });
      feld(ci.kontakt, di.kontakt, 'leiste');
      /* vierter Reiter «Bewertung» in der festen Liste der Wege */
      var w = ci.kontakt && ci.kontakt.wege, dw = di.kontakt && di.kontakt.wege;
      if (Array.isArray(w) && Array.isArray(dw) && !w.some(function (x) { return x && x.id === 'bewertung'; })) {
        var i = -1;
        dw.forEach(function (x, j) { if (x && x.id === 'bewertung') i = j; });
        if (i > -1) w.splice(Math.min(i, w.length), 0, clone(dw[i]));
      }
      /* Angebot als Karten: Foto, Ausschnitt und Unterseite pro Leistung (nach dem Titel) */
      var l = ci.leistungen, dl = di.leistungen;
      if (l && dl && Array.isArray(l.liste) && Array.isArray(dl.liste)) l.liste.forEach(function (it) {
        var d = it && dl.liste.filter(function (x) { return x && x.titel === it.titel; })[0];
        if (d) ['bild', 'klein', 'alt', 'fokus', 'bildtext', 'hinweis', 'zeichnung', 'seite', 'gruppe'].forEach(function (x) { feld(it, d, x); });
      });
      /* Bauablauf: «aufStart» pro Schritt (gleiches Bild wie in content.js) */
      var ba = ci.bauablauf, dba = di.bauablauf;
      if (ba && dba && Array.isArray(ba.liste) && Array.isArray(dba.liste)) ba.liste.forEach(function (it) {
        var d = it && dba.liste.filter(function (x) { return x && x.bild && x.bild === it.bild; })[0];
        if (d) feld(it, d, 'aufStart');
      });
      var st = ci.story, ds = di.story;
      if (st && ds && Array.isArray(st.kapitel) && Array.isArray(ds.kapitel)) st.kapitel.forEach(function (kp) {
        var d = kp && ds.kapitel.filter(function (x) { return x && x.name === kp.name; })[0];
        if (d && d.fenster !== undefined) kp.fenster = clone(d.fenster);
      });
    })();
    /* Runde 36 Immobilien: gleich wie immoRunde36 in site.js. Neue Felder kommen aus content.js, gespeicherte Werte bleiben.
       Einmal (Merker runde36): Foto der Fassade Würenlingen als erstes Bild der Referenz, keine doppelten Fotos in
       «So arbeiten wir», Angebot als Verzeichnis, Handy-Bild und Unterschrift im Start. */
    (function () {
      var ci = c.immobilien, di = def && def.immobilien;
      if (!ci || !di) return;
      function feld(o, d, x) { if (o && d && o[x] === undefined && d[x] !== undefined) o[x] = clone(d[x]); }
      ['flugModell', 'flugWohnung', 'flugInnen'].forEach(function (x) { feld(ci, di, x); });
      feld(ci.story, di.story, 'zeitraffer');
      feld(ci.bauablauf, di.bauablauf, 'aufStart');
      var ds = Array.isArray(di.seiten) ? di.seiten : [];
      if (Array.isArray(ci.seiten)) ci.seiten.forEach(function (sx) {
        var d = sx && ds.filter(function (x) { return x && x.slug === sx.slug; })[0];
        if (d) feld(sx, d, 'flug');
      });
      if (ci.runde36) return;
      ci.runde36 = true;
      var e = ci.hero && ci.hero.einblick, de = di.hero && di.hero.einblick;
      if (e && de && e.bild === de.bild) ['bildHandy', 'unterschrift'].forEach(function (x) { if (!String(e[x] || '').trim() && de[x]) e[x] = de[x]; });
      var P = ci.projekte, dP = di.projekte, FASSADE = 'assets/wuerenlingen-bau/07-fertig.webp';
      var d7 = dP && Array.isArray(dP.liste) && dP.liste.filter(function (x) { return x && x.bild === FASSADE; })[0];
      if (P && d7 && Array.isArray(P.liste) && !P.liste.some(function (x) { return x && x.bild === FASSADE; })) {
        var i = -1;
        P.liste.forEach(function (x, j) { if (i < 0 && x && /^Würenlingen\b/.test(String(x.titel || ''))) i = j; });
        if (i > -1) P.liste.splice(i, 0, clone(d7));
      }
      var V = ci.werte, dV = di.werte, ALT = ['assets/img/klingnau-gartenseite-900.jpg', FASSADE];
      if (V && dV && Array.isArray(V.liste) && Array.isArray(dV.liste)) V.liste.forEach(function (it) {
        var d = it && dV.liste.filter(function (x) { return x && x.titel === it.titel; })[0];
        if (d && d.bild && d.bild !== it.bild && ALT.indexOf(it.bild) > -1) ['bild', 'klein', 'alt', 'fokus', 'bildtext'].forEach(function (x) { it[x] = d[x] !== undefined ? clone(d[x]) : ''; });
      });
      var L = ci.leistungen, dL = di.leistungen;
      if (L && dL && L.darstellung === 'karten' && dL.darstellung === 'verzeichnis') L.darstellung = 'verzeichnis';
    })();
    /* R33 Unterseiten: neue Liste «Unterseiten» (content.<firma>.seiten), solange sie noch nie gespeichert wurde */
    ['haustechnik', 'immobilien'].forEach(function (key) {
      if (c[key] && c[key].seiten === undefined && def && def[key] && def[key].seiten) c[key].seiten = clone(def[key].seiten);
    });
    return c;
  }
  function lines(s) { return String(s || '').split(/\r?\n/).map(function (x) { return x.trim(); }).filter(Boolean); }
  function obj(parent, key) { if (!parent[key] || typeof parent[key] !== 'object' || Array.isArray(parent[key])) parent[key] = {}; return parent[key]; }
  function arr(parent, key) { if (!Array.isArray(parent[key])) parent[key] = []; return parent[key]; }
  function pad4(i) { var s = String(i); while (s.length < 4) s = '0' + s; return s; }
  function two(n) { return (n < 10 ? '0' : '') + n; }
  function today() { var d = new Date(); return d.getFullYear() + '-' + two(d.getMonth() + 1) + '-' + two(d.getDate()); }
  function fmtTime(v) {
    var d = v ? new Date(v) : null;
    if (!d || isNaN(d)) return '';
    return two(d.getDate()) + '.' + two(d.getMonth() + 1) + '.' + d.getFullYear() + ', ' + two(d.getHours()) + ':' + two(d.getMinutes());
  }
  function kb(n) { return n > 1048576 ? (n / 1048576).toFixed(1).replace('.', ',') + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB'; }
  function joinDe(a) { return a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' und ' + a[a.length - 1]; }
  function readJSON(key) { try { return JSON.parse(W.localStorage.getItem(key) || 'null'); } catch (e) { return null; } }
  function writeJSON(key, v) { try { W.localStorage.setItem(key, JSON.stringify(v)); return true; } catch (e) { return false; } }
  function drop(key) { try { W.localStorage.removeItem(key); } catch (e) { /* egal */ } }
  /* Pfad aus den Inhalten (relativ zur Website) für den Admin auflösen */
  function src(u) { u = val(u); return /^(data:|blob:|https?:|\/)/.test(u) ? u : ROOT + u; }
  function thumbRel(u) { u = val(u); return /^assets\/img\/.+-(900|1200)\.jpg$/.test(u) ? u.replace(/-(900|1200)\.jpg$/, '-600.jpg') : u; }
  function thumb(u) { var r = thumbRel(u); return r !== val(u) ? ROOT + r : src(u); }
  /* Programm: Dateien, die dort nicht mitgeliefert sind (z.B. die Fassungen fürs Handy), gar nicht erst laden.
     Im normalen Admin gibt es BACKEND.hatDatei nicht, dann fehlt nie etwas. */
  function fehlt(u) { return !!(BACKEND && BACKEND.hatDatei) && BACKEND.hatDatei(thumbRel(u)) === false; }
  var FEHLT_TEXT = 'Im Programm nicht dabei (zu viele Dateien), auf der Website vorhanden';
  function fileName(u) { u = val(u); var n = BACKEND && BACKEND.dateiname ? BACKEND.dateiname(u) : ''; if (n) return n; if (/^data:/.test(u)) return 'Bild aus diesem Browser'; if (/^blob:/.test(u)) return 'Datei aus diesem Browser'; return u.split('/').pop(); }
  function bytes(s) { var m = /^(\d+(?:\.\d+)?)\s*([kmg]?)/i.exec(String(s || '')); if (!m) return 0; var n = parseFloat(m[1]), u = m[2].toLowerCase(); return Math.round(n * (u === 'g' ? 1073741824 : u === 'm' ? 1048576 : u === 'k' ? 1024 : 1)); }
  function rgb(hex) { var m = /^#?([0-9a-f]{6})$/i.exec(val(hex)); if (!m) return null; var n = parseInt(m[1], 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
  function lum(c) { return c.map(function (v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }).reduce(function (a, v, i) { return a + v * [0.2126, 0.7152, 0.0722][i]; }, 0); }
  function contrast(a, b) { var x = rgb(a), y = rgb(b); if (!x || !y) return 21; var l1 = lum(x), l2 = lum(y); return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05); }

  var PATHS = {
    plus: 'M12 5v14M5 12h14', up: 'M12 19V5M6 11l6-6 6 6', down: 'M12 5v14M6 13l6 6 6-6',
    trash: 'M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3', upload: 'M12 16V4M7 9l5-5 5 5M5 20h14',
    image: 'M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4M15 9h.01', close: 'M6 6l12 12M18 6L6 18', check: 'M5 12l5 5 9-10',
    desktop: 'M3 5h18v11H3zM8 20h8M12 16v4', mobile: 'M7 3h10v18H7zM11 18h2', ext: 'M14 4h6v6M20 4l-9 9M18 14v6H4V6h6',
    menu: 'M4 7h16M4 12h16M4 17h16', eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 9.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z',
    film: 'M4 4h16v16H4zM8 4v16M16 4v16M4 9h4M4 15h4M16 9h4M16 15h4', doc: 'M6 3h8l4 4v14H6zM14 3v4h4',
    download: 'M12 4v12M7 11l5 5 5-5M5 20h14', copy: 'M8 8h12v12H8zM4 16V4h12', save: 'M5 4h11l3 3v13H5zM8 4v5h7V4M8 20v-6h8v6',
    warn: 'M12 4l9 16H3zM12 10v4M12 17v.01', logout: 'M14 4h5v16h-5M10 8l-4 4 4 4M6 12h10',
    spark: 'M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9zM19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z',
    send: 'M21 3L10 14M21 3l-7 18-4-7-7-4z'
  };
  function ic(n) { return '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + (PATHS[n] || '') + '"/></svg>'; }
  function icn(n) { return h('span', { html: ic(n), style: 'display:contents' }); }
  function btn(text, onclick, cls, iconName) { return h('button', { type: 'button', class: 'btn' + (cls ? ' ' + cls : ''), onclick: onclick }, [iconName ? icn(iconName) : null, text]); }
  function ibtn(iconName, label, onclick, disabled, cls) { return h('button', { type: 'button', class: 'ibtn' + (cls ? ' ' + cls : ''), title: label, 'aria-label': label, disabled: !!disabled, onclick: onclick, html: ic(iconName) }); }

  /* ======================================================================
     Meldungen und Dialoge
     ====================================================================== */
  function toast(text, o) {
    o = o || {};
    if (!ui.toasts) { ui.toasts = h('div', { class: 'tsts' }); D.body.appendChild(ui.toasts); }
    var t = h('span', { class: 'tst__t', text: text });
    var el = h('div', { class: 'tst' + (o.err ? ' tst--err' : ''), role: o.err ? 'alert' : 'status' }, [t]);
    var bar = null, timer = 0;
    if (o.action) el.appendChild(h('button', { type: 'button', text: o.action, onclick: function () { close(); o.onAction(); } }));
    if (!o.sticky) el.appendChild(h('button', { type: 'button', 'aria-label': 'Schliessen', html: ic('close'), onclick: close }));
    if (o.progress != null) { bar = h('span'); el.appendChild(h('div', { class: 'bar' }, bar)); }
    ui.toasts.appendChild(el);
    function close() { clearTimeout(timer); if (el.parentNode) el.parentNode.removeChild(el); }
    if (!o.sticky) timer = setTimeout(close, o.ms || (o.err ? 9000 : o.action ? 7000 : 3500));
    var api = {
      set: function (text2, p) { if (text2) t.textContent = text2; if (bar && p != null) bar.style.width = Math.round(p * 100) + '%'; },
      close: close
    };
    if (bar) api.set(null, o.progress);
    return api;
  }
  function errToast(e) { toast(e && e.message ? e.message : 'Unbekannter Fehler.', { err: true }); }

  function dialog(o) {
    var prev = D.activeElement;
    var box = h('div', { class: 'dlg__box' + (o.wide ? ' dlg__box--wide' : ''), role: 'dialog', 'aria-modal': 'true', 'aria-label': o.title });
    var back = h('div', { class: 'dlg', onmousedown: function (e) { if (e.target === back && o.esc !== false) close(); } }, box);
    if (o.head) box.appendChild(h('div', { class: 'dlg__head' }, [h('h2', { text: o.title }), ibtn('close', 'Schliessen', close)]));
    else box.appendChild(h('h2', { text: o.title }));
    if (o.text) box.appendChild(h('p', { text: o.text }));
    if (o.body) add(box, o.body);
    if (o.buttons) {
      box.appendChild(h('div', { class: 'dlg__btns' }, o.buttons.map(function (b) {
        return btn(b[0], function () { if (b[1] && b[1]() === false) return; close(); }, b[2] === 'primary' ? '' : b[2] === 'danger' ? 'btn--danger' : 'btn--ghost');
      })));
    }
    function key(e) { if (e.key === 'Escape' && o.esc !== false) { e.preventDefault(); close(); } }
    function close() {
      D.removeEventListener('keydown', key, true);
      if (back.parentNode) back.parentNode.removeChild(back);
      if (prev && prev.focus) try { prev.focus(); } catch (e) { /* egal */ }
      if (o.onClose) o.onClose();
    }
    D.addEventListener('keydown', key, true);
    D.body.appendChild(back);
    var f = box.querySelector('input, select, textarea') || box.querySelector('.dlg__btns .btn') || box.querySelector('button');
    if (f) setTimeout(function () { f.focus(); }, 30);
    return { close: close, box: box };
  }

  /* ======================================================================
     Server
     ====================================================================== */
  function noServer(msg) { var e = new Error(msg || 'Kein Server'); e.noServer = true; return e; }
  function api(path, o) {
    o = o || {};
    if (BACKEND) return BACKEND.api(path, o);
    var init = { method: o.method || 'GET', credentials: 'same-origin', headers: { Accept: 'application/json' }, cache: 'no-store' };
    if (o.json !== undefined) { init.headers['Content-Type'] = 'application/json'; init.body = JSON.stringify(o.json); }
    if (init.method !== 'GET' && S.csrf) init.headers['X-CSRF-Token'] = S.csrf;
    return fetch(API + path, init).then(function (r) {
      var ct = r.headers.get('content-type') || '';
      if (ct.indexOf('json') < 0) throw noServer('Der Server antwortet nicht wie erwartet (HTTP ' + r.status + ').');
      return r.json().then(function (d) {
        if (!d || typeof d.ok !== 'boolean') throw noServer('Der Server antwortet nicht wie erwartet.');
        if (r.ok && d.ok) return d;
        var e = new Error(d.error || ('Fehler ' + r.status)); e.status = r.status; e.data = d; throw e;
      }, function () { throw noServer('Der Server antwortet nicht wie erwartet.'); });
    }, function () { var e = noServer('Keine Verbindung zum Server.'); e.offline = true; throw e; });
  }
  /* Upload mit Fortschritt */
  function send(path, form, onP) {
    if (BACKEND) return BACKEND.send(path, form, onP);
    return new Promise(function (resolve, reject) {
      var x = new XMLHttpRequest();
      x.open('POST', API + path);
      x.withCredentials = true;
      if (S.csrf) x.setRequestHeader('X-CSRF-Token', S.csrf);
      x.setRequestHeader('Accept', 'application/json');
      if (onP) x.upload.onprogress = function (e) { if (e.lengthComputable) onP(e.loaded / e.total); };
      x.onload = function () {
        var d = null;
        try { d = JSON.parse(x.responseText); } catch (e) { /* kein JSON */ }
        if (d && d.ok) return resolve(d);
        var err = new Error(d && d.error ? d.error : 'Hochladen fehlgeschlagen (HTTP ' + x.status + ').');
        err.status = x.status; err.data = d;
        reject(err);
      };
      x.onerror = function () { var e = new Error('Keine Verbindung zum Server. Bitte nochmals versuchen.'); e.offline = true; reject(e); };
      x.send(form);
    });
  }
  /* abgelaufene Anmeldung: neu anmelden und weitermachen */
  function guard(fn) {
    return function () {
      var args = arguments;
      return fn.apply(null, args).catch(function (e) {
        if (e.status === 401 && e.data && e.data.loginRequired) return relogin().then(function () { return fn.apply(null, args); });
        if (e.status === 403 && /CSRF/.test(e.message)) {
          return api('auth.php?action=status').then(function (st) {
            if (!st.loggedIn) return relogin().then(function () { return fn.apply(null, args); });
            S.csrf = st.csrf;
            return fn.apply(null, args);
          });
        }
        throw e;
      });
    };
  }

  /* ======================================================================
     Start
     ====================================================================== */
  function root() { var r = D.getElementById('admin'); r.className = ''; r.textContent = ''; return r; }

  function boot() {
    var pref = readJSON(KEY_UI) || {};
    if (pref.device === 'handy' || (!pref.device && W.innerWidth < 860)) S.device = 'handy';
    api('auth.php?action=status').then(function (st) {
      S.mode = 'server';
      S.status = st;
      if (st.setupNeeded) return setupScreen();
      if (!st.loggedIn) return loginScreen();
      S.csrf = st.csrf;
      loadServer();
    }, function (e) {
      if (e.noServer) return startLocal(e.why || (e.offline ? 'Keine Verbindung zum Server.' : 'Auf diesem Server läuft kein PHP (oder der Ordner «api» fehlt).'));
      fatal(e.message);
    });
  }

  function fatal(text) {
    var r = root(); r.className = 'boot';
    r.appendChild(h('div', { class: 'gate' }, [logo(), h('h1', { text: 'Admin kann nicht starten' }), h('div', { class: 'msg msg--err', text: text }), btn('Neu laden', function () { location.reload(); })]));
  }
  function logo() { return h('div', { class: 'logo' }, [h('span', { class: 'logo__sq' }), h('span', null, ['Adera ', h('small', { text: 'Admin' })])]); }

  function pwField(label, id, auto) {
    var inp = h('input', { class: 'in', type: 'password', id: id, autocomplete: auto, required: true });
    var show = h('button', { type: 'button', class: 'ibtn', 'aria-label': 'Passwort zeigen', title: 'Passwort zeigen', html: ic('eye'), onclick: function () { inp.type = inp.type === 'password' ? 'text' : 'password'; } });
    return { input: inp, el: h('div', { class: 'fld' }, [h('label', { class: 'fld__l', for: id, text: label }), h('div', { class: 'row' }, [inp, show])]) };
  }

  function loginScreen(msg) {
    var r = root(); r.className = 'boot';
    var pw = pwField('Passwort', 'pw', 'current-password');
    var note = h('div', { class: 'msg msg--err', hidden: !msg, text: msg || '' });
    var go = h('button', { type: 'submit', class: 'btn', text: 'Anmelden' });
    var form = h('form', { class: 'gate', onsubmit: function (e) {
      e.preventDefault();
      go.disabled = true; note.hidden = true;
      login(pw.input.value).then(loadServer, function (err) {
        go.disabled = false; note.textContent = err.message; note.hidden = false; pw.input.select();
      });
    } }, [logo(), h('h1', { text: 'Anmelden' }), h('p', { text: 'Inhalte der Websites von Adera Partner GmbH und Adera Immobilien AG bearbeiten.' }), note, pw.el, go]);
    r.appendChild(form);
    pw.input.focus();
  }
  function login(password) {
    /* danach den Status neu holen: PHP-Version, GD und uploadMax gibt der Server erst nach der Anmeldung heraus */
    return api('auth.php?action=login', { method: 'POST', json: { password: password } }).then(function (d) {
      S.csrf = d.csrf;
      return api('auth.php?action=status').then(function (st) { S.status = st; if (st && st.csrf) S.csrf = st.csrf; return d; }, function () { return d; });
    });
  }
  var reloginWait = null;
  function relogin() {
    if (reloginWait) return reloginWait;
    reloginWait = new Promise(function (resolve, reject) {
      var pw = pwField('Passwort', 'pw2', 'current-password');
      var note = h('div', { class: 'msg msg--err', hidden: true });
      var d = dialog({
        title: 'Bitte neu anmelden', esc: false,
        text: 'Die Anmeldung ist abgelaufen. Die Änderungen bleiben erhalten.',
        body: h('form', { onsubmit: function (e) { e.preventDefault(); ok(); } }, [note, pw.el]),
        buttons: [['Abbrechen', function () { reject(new Error('Nicht angemeldet. Die Änderungen sind noch nicht gespeichert.')); }], ['Anmelden', function () { ok(); return false; }, 'primary']],
        onClose: function () { reloginWait = null; }
      });
      function ok() {
        login(pw.input.value).then(function () { d.close(); resolve(); }, function (err) { note.textContent = err.message; note.hidden = false; });
      }
    });
    return reloginWait;
  }

  function setupScreen() {
    var r = root(); r.className = 'boot';
    var p1 = pwField('Passwort (mindestens 10 Zeichen)', 'pw', 'new-password');
    var p2 = pwField('Passwort wiederholen', 'pw-2', 'new-password');
    var note = h('div', { class: 'msg msg--err', hidden: true });
    var go = h('button', { type: 'submit', class: 'btn', text: 'Weiter' });
    var form = h('form', { class: 'gate', onsubmit: function (e) {
      e.preventDefault();
      note.hidden = true;
      if (p1.input.value.length < 10) { note.textContent = 'Das Passwort muss mindestens 10 Zeichen lang sein.'; note.hidden = false; return; }
      if (p1.input.value !== p2.input.value) { note.textContent = 'Die beiden Passwörter sind nicht gleich.'; note.hidden = false; return; }
      go.disabled = true;
      api('auth.php?action=hash', { method: 'POST', json: { password: p1.input.value } }).then(function (d) { setupDone(d.line, d.file); }, function (err) {
        go.disabled = false; note.textContent = err.message; note.hidden = false;
      });
    } }, [logo(), h('h1', { text: 'Admin einrichten' }),
      h('p', { text: 'Zuerst ein Passwort für den Admin festlegen. Es wird nirgends im Klartext gespeichert.' }), note, p1.el, p2.el, go]);
    r.appendChild(form);
    p1.input.focus();
  }
  function setupDone(line, file) {
    var r = root(); r.className = 'boot';
    var inhalt = file || ('<?php\n' + line + '\n');
    var laden = function () {
      var a = h('a', { href: URL.createObjectURL(new Blob([inhalt], { type: 'application/x-php' })), download: 'passwort.php' });
      D.body.appendChild(a); a.click(); a.remove();
    };
    r.appendChild(h('div', { class: 'gate' }, [logo(), h('h1', { text: 'Noch ein Schritt' }),
      h('p', { text: 'Aus Sicherheitsgründen speichert der Admin das Passwort nicht selbst. Es braucht einmal eine Datei auf dem Server:' }),
      h('ol', null, [
        h('li', { text: 'Datei passwort.php herunterladen (Knopf unten).' }),
        h('li', { text: 'Beim Hoster im Dateimanager (Plesk) den Ordner api/daten/ öffnen und die Datei dort hochladen.' }),
        h('li', { text: 'Diese Seite neu laden und mit dem Passwort anmelden.' })
      ]),
      h('div', { class: 'row', style: 'margin-bottom:18px' }, [
        btn('Datei herunterladen', laden, '', 'download'),
        btn('Inhalt kopieren', function () { copy(inhalt); }, 'btn--ghost btn--sm', 'copy')
      ]),
      h('p', { class: 'muted', text: 'Die Datei enthält nur einen Prüfwert, nicht das Passwort. Sie ist nicht im Git und wird bei Updates nie überschrieben.' }),
      btn('Neu laden', function () { location.reload(); })]));
  }

  function loadServer() {
    api('content.php').then(function (d) {
      S.c = upgrade(d.content);
      S.saved = JSON.stringify(S.c);
      S.savedAt = d.savedAt;
      offerDraft(startEditor);
    }, function (e) { fatal(e.message); });
  }

  function startLocal(why) {
    S.mode = 'lokal';
    S.note = why;
    if (!W.ADERA_CONTENT || !W.ADERA_CONTENT.haustechnik) return fatal('Die Inhalte (content/content.js) konnten nicht geladen werden.');
    var l = readJSON(KEY_LOCAL);
    S.c = l && l.content && l.content.haustechnik ? upgrade(l.content) : clone(W.ADERA_CONTENT);
    S.saved = JSON.stringify(S.c);
    S.savedAt = l && l.at ? new Date(l.at).toISOString() : '';
    offerDraft(startEditor);
  }

  function offerDraft(next) {
    var d = readJSON(KEY_DRAFT);
    if (!d || !d.content || !d.content.haustechnik || d.mode !== S.mode || JSON.stringify(d.content) === S.saved) { drop(KEY_DRAFT); return next(); }
    var r = root(); r.className = 'boot';
    var changed = d.base && S.savedAt && d.base !== S.savedAt;
    dialog({
      title: 'Nicht gespeicherte Änderungen', esc: false,
      text: 'In diesem Browser gibt es Änderungen vom ' + fmtTime(d.at) + ', die noch nicht gespeichert sind.' +
        (changed ? ' Achtung: Seither wurde neu gespeichert. Wer die alten Änderungen übernimmt und speichert, überschreibt den neueren Stand.' : ''),
      buttons: [['Verwerfen', function () { drop(KEY_DRAFT); next(); }], ['Übernehmen', function () { S.c = upgrade(d.content); next(); }, 'primary']]
    });
  }

  /* ======================================================================
     Bereiche
     ====================================================================== */
  var SECS = [];
  function def(id, group, label, page, ziel, build, o) { SECS.push({ id: id, group: group, label: label, page: page, ziel: ziel, build: build, o: o || {} }); }

  function defineSections() {
    SECS = [];
    def('start', 'Startseite', 'Startseite', 'index', 'top', buildStart);
    def('start-google', 'Startseite', 'Google & Titel', 'index', 'top', function () { return seo(obj(S.c.start, 'seo'), 'www.aderapartner.ch'); });
    FIRMEN.forEach(function (k) {
      var g = KURZ[k];
      def(k + '-firma', g, 'Firma & Farben', k, 'fuss', function () { return buildFirma(k); });
      def(k + '-oben', g, 'Startbereich', k, 'top', function () { return buildHero(k); });
      if (k === 'immobilien') def(k + '-vollbild', g, 'Grosse Fotos (Vollbild)', k, 'top', function () { return buildImVollbild(k); }, { flag: 'vollbild' });   /* Runde 38 */
      if (k === 'haustechnik') def(k + '-vollbild', g, 'Fotoseite', k, 'top', function () { return buildHtVollbild(k); }, { flag: 'vollbild' });   /* Runde 38 */
      def(k + '-ablauf', g, 'Bauablauf', k, 'ablauf', function () { return buildStory(k); }, { flag: 'story' });
      if (k === 'haustechnik') def(k + '-rohbau', g, 'Rohbau-Fotos', k, 'rohbau', function () { return buildRohbau(k); }, { flag: 'rohbau' });
      def(k + '-zahlen', g, 'Zahlen', k, 'zahlen', function () { return buildZahlen(k); }, { flag: 'zahlen' });
      if (k === 'immobilien') def(k + '-referenzen', g, 'Referenzen', k, 'projekte', function () { return buildReferenzen(k); }, { flag: 'projekte' });
      if (k === 'immobilien') def(k + '-kameraflug', g, 'Kameraflug Würenlingen', k, 'kameraflug', function () { return buildRundgang(k, 'flug', 'Von der Strasse am Abend durchs Fenster in die Küche. Steht nach dem Startbereich, mit den grossen Fotos (Vollbild) nach den Referenzen. Beim Scrollen läuft der Film vor und zurück, die Schritte erscheinen nacheinander.'); }, { flag: 'flug' });   /* Runde 35, Ort Runde 36 */
      if (k === 'immobilien') def(k + '-vermarktung', g, 'Im Verkauf', k, 'im-verkauf', function () { return buildVermarktung(k); }, { flag: 'vermarktung' });   /* R35 Immobilien */
      if (k === 'immobilien') def(k + '-planhaus', g, 'Vom Plan zum Haus', k, 'vom-plan-zum-haus', function () { return buildPlanhaus(k); }, { flag: 'planhaus' });
      if (k === 'immobilien') def(k + '-flug-modell', g, 'Kameraflug Modell', k, 'flug-modell', function () { return buildRundgang(k, 'flugModell', 'Vom eigenen Foto zum Haus als weisses Modell. Auf der Unterseite «Projektentwicklung»; mit «Auf der Startseite zeigen» auch nach den Zahlen. Auf der Startseite stehen höchstens vier Kameraflüge, nie zwei Bereiche, die beim Scrollen stehen bleiben, direkt hintereinander.'); }, { flag: 'flugModell' });   /* Runde 36 */
      if (k === 'immobilien') def(k + '-zeitlinse', g, 'Zeitlinse', k, 'zeitlinse', function () { return buildZeitlinse(k); }, { flag: 'zeitlinse' });
      if (k === 'immobilien') def(k + '-bauschritte', g, 'Bauschritte', k, 'bauablauf', function () { return buildBauschritte(k); }, { flag: 'bauablauf' });
      if (k === 'immobilien') def(k + '-vergleich', g, 'Vorher – nachher', k, 'vorher-nachher', function () { return buildVergleich(k); }, { flag: 'vergleich' });
      def(k + '-angebot', g, 'Angebot', k, 'angebot', function () { return buildAngebot(k); });
      if (k === 'haustechnik') def(k + '-flug-plan', g, 'Kameraflug Planung', k, 'vom-plan-in-die-decke', function () { return buildRundgang(k, 'flugPlan', 'Vom Plan in die Decke: Planblatt, Plan für die Decke, Decke vor dem Betonieren, Steigzone. Auf der Unterseite «Planung»; ohne Fotoseite mit «Auf der Startseite zeigen» auch nach dem Angebot. Beim Scrollen läuft der Film vor und zurück, die Schritte erscheinen nacheinander.'); }, { flag: 'flugPlan' });   /* Runde 36 */
      if (k === 'immobilien') def(k + '-rundgang', g, 'Rundgang Klingnau', k, 'rundgang', function () { return buildRundgang(k, 'rundgang', 'Von der Haustüre durch Küche, Treppe und Zimmer auf die Dachterrasse. Steht nach dem Angebot. Beim Scrollen läuft der Film vor und zurück, die Schritte erscheinen nacheinander.'); }, { flag: 'rundgang' });   /* Runde 35 */
      def(k + '-band', g, k === 'haustechnik' ? 'Störungsdienst' : 'Hinweis-Band', k, 'band', function () { return buildBand(k); }, { flag: 'band' });
      if (k === 'immobilien') def(k + '-flug-wohnung', g, 'Kameraflug Wohnung', k, 'flug-wohnung', function () { return buildRundgang(k, 'flugWohnung', 'Gang durch die leere Wohnung in Würenlingen vor der Übergabe. Auf der Unterseite «Verkauf»; mit «Auf der Startseite zeigen» auch nach dem Band.'); }, { flag: 'flugWohnung' });   /* Runde 36 */
      if (k === 'immobilien') def(k + '-flug-innen', g, 'Kameraflug Bad Klingnau', k, 'flug-innen', function () { return buildRundgang(k, 'flugInnen', 'Durch das Bad in Klingnau bis zur Dusche. Für die Unterseite «Klingnau» (dort im Feld «Kameraflug»).'); }, { flag: 'flugInnen' });   /* Runde 36 */
      if (k === 'haustechnik') def(k + '-haus3d', g, 'Haus in 3D', k, 'haus3d', function () { return buildDurchblick(k); }, { flag: 'durchblick' });
      if (k === 'haustechnik') def(k + '-check', g, 'Heizungsersatz', k, 'heizungsersatz', function () { return buildHtCheck(k); }, { flag: 'check' });
      if (k === 'haustechnik') def(k + '-melden', g, 'Störung melden und Wartung', k, 'band', function () { return buildHtMelden(k); });
      if (k === 'haustechnik') def(k + '-vergleich', g, 'Vorher – nachher', k, 'vorher-nachher', function () { return buildVergleich(k); }, { flag: 'vergleich' });
      if (k === 'haustechnik') def(k + '-wand', g, 'Hinter der Wand', k, 'wand', function () { return buildWand(k); }, { flag: 'wand' });
      if (k === 'haustechnik') def(k + '-kameraflug', g, 'Kameraflug Technikraum', k, 'technikraum', function () { return buildRundgang(k, 'flug', 'Vom fertigen Bad durch den Schacht in den Technikraum. Auf der Fotoseite nach dem Angebot, dazu auf der Unterseite «Service». Beim Scrollen läuft der Film vor und zurück, die Schritte erscheinen nacheinander.'); }, { flag: 'flug' });   /* Runde 35 */
      if (k === 'haustechnik') def(k + '-projekte', g, 'Bäder und Küchen', k, 'projekte', function () { return buildProjekte(k); }, { flag: 'projekte' });
      /* Runde 36: weitere Kameraflüge der Haustechnik (zuerst aus, bis die Filme da sind) */
      if (k === 'haustechnik') def(k + '-flug-bad', g, 'Kameraflug Bad', k, 'kameraflug-bad', function () { return buildRundgang(k, 'flugBad', 'Dasselbe Bad in vier Phasen. Steht nach «Bäder und Küchen» und auf der Unterseite «Badumbau».'); }, { flag: 'flugBad' });
      if (k === 'haustechnik') def(k + '-flug-heizung', g, 'Kameraflug Heizung', k, 'kameraflug-heizung', function () { return buildRundgang(k, 'flugHeizung', 'Von der Wärmepumpe vor dem Haus bis in den Boden der Wohnung. Auf der Fotoseite vor dem Kontakt, dazu auf der Unterseite «Heizung und Wärmepumpen».'); }, { flag: 'flugHeizung' });
      if (k === 'haustechnik') def(k + '-flug-lueftung', g, 'Kameraflug Lüftung', k, 'kameraflug-lueftung', function () { return buildRundgang(k, 'flugLueftung', 'Auf der Unterseite «Lüftung»; ohne Fotoseite mit «Auf der Startseite zeigen» auch nach «So arbeiten wir».'); }, { flag: 'flugLueftung' });
      else def(k + '-objekte', g, 'Objekte', k, 'objekte', function () { return buildObjekte(k); }, { flag: 'objekte' });
      def(k + '-werte', g, 'Werte', k, 'werte', function () { return buildWerte(k); }, { flag: 'werte' });
      def(k + '-unternehmen', g, 'Unternehmen', k, 'unternehmen', function () { return buildTeam(k); }, { flag: 'team' });
      if (k === 'haustechnik') def(k + '-jobs', g, 'Lehre und Stellen', k, 'jobs', function () { return buildJobs(k).concat(buildHtLehre(k)); }, { flag: 'jobs' });
      if (k === 'haustechnik') def(k + '-fragen', g, 'Kurzantworten', k, 'fragen', function () { return buildHtFragen(k); }, { flag: 'fragen' });
      def(k + '-kontakt', g, 'Kontakt', k, 'kontakt', function () { return buildKontakt(k); });
      if (k === 'immobilien') def(k + '-wege', g, 'Kontakt: Reiter', k, 'kontakt', function () { return buildImmoWege(k); });   /* R33 Immobilien */
      if (k === 'immobilien') def(k + '-verkaufen', g, 'Verkaufen', k, 'kontakt', function () { return buildImmoVerkaufen(k); }, { flag: 'verkaufen' });
      if (k === 'immobilien') def(k + '-interessenten', g, 'Interessentenliste', k, 'kontakt', function () { return buildImmoInteressenten(k); }, { flag: 'interessenten' });
      if (k === 'immobilien') def(k + '-bewertung', g, 'Bewertung', k, 'kontakt', function () { return buildImmoBewertung(k); }, { flag: 'bewertung' });   /* Runde 35 */
      def(k + '-seiten', g, 'Unterseiten', k, 'top', function () { return buildSeiten(k); });   /* R33 Unterseiten */
      def(k + '-impressum', g, 'Impressum-Angaben', 'impressum', 'top', function () { return buildImpressum(k); });
      def(k + '-google', g, 'Google & Titel', k, 'top', function () { return seo(obj(S.c[k], 'seo'), k === 'haustechnik' ? 'www.aderapartner.ch › haustechnik' : 'www.aderaimmobilien.ch › immobilien'); });
    });
    def('recht-impressum', 'Rechtliches', 'Impressum-Text', 'impressum', 'top', buildRechtImpressum);
    def('recht-datenschutz', 'Rechtliches', 'Datenschutz', 'datenschutz', 'top', buildDatenschutz);
    def('medien', 'Verwaltung', 'Bilder & Dateien', '', '', buildMedien);
    if (S.mode === 'server') def('sicherungen', 'Verwaltung', 'Sicherungen', '', '', buildSicherungen);
    if (S.mode === 'lokal') def('veroeffentlichen', 'Verwaltung', 'Veröffentlichen', '', '', buildLokal);
    def('einstellungen', 'Verwaltung', 'Einstellungen', 'index', 'top', buildEinstellungen);
  }
  function secById(id) { for (var i = 0; i < SECS.length; i++) if (SECS[i].id === id) return SECS[i]; return null; }
  function firmOf(id) { var k = id.split('-')[0]; return S.c[k] && FIRMEN.indexOf(k) >= 0 ? k : ''; }

  /* ---------- Feld-Bausteine ---------- */
  function fld(label, input, o) {
    o = o || {};
    if (!input.id) input.id = 'f' + (++uid);
    var lab = h('label', { class: 'fld__l', for: input.id }, [label, o.req ? h('span', { class: 'req', text: '*', 'aria-hidden': 'true' }) : null]);
    var w = h('div', { class: 'fld' }, [lab, o.inner || input, o.hint ? h('p', { class: 'fld__h' + (o.warnHint ? ' fld__h--warn' : ''), text: o.hint }) : null]);
    merken(w, label, 'feld');
    return w;
  }
  function counter(inp, max, wrap) {
    if (!max) return;
    var c = h('span', { class: 'cnt' });
    function upd() { var n = inp.value.length; c.textContent = n + ' / ' + max; c.classList.toggle('is-over', n > max); }
    inp.addEventListener('input', upd); upd();
    wrap.querySelector('.fld__l').appendChild(c);
  }
  function markReq(inp, on) { if (!on) return; function upd() { inp.classList.toggle('is-empty-req', !inp.value.trim()); } inp.addEventListener('input', upd); upd(); }
  /* Textfeld */
  function txt(o2, key, label, o) {
    o = o || {};
    var inp = h('input', { type: o.type || 'text', class: 'in', placeholder: o.ph, autocomplete: 'off', spellcheck: o.spell === false ? 'false' : null, inputmode: o.mode });
    inp.value = val(o2[key]);
    var dl = null;
    if (o.list) {
      dl = h('datalist', { id: 'dl' + (++uid) }, o.list.map(function (x) { return h('option', { value: x }); }));
      inp.setAttribute('list', dl.id);
    }
    inp.addEventListener('input', function () { o2[key] = inp.value; changed(o.redo ? 'redo' : ''); if (o.on) o.on(); });
    var w = fld(label, inp, o);
    if (dl) w.appendChild(dl);
    counter(inp, o.max, w);
    markReq(inp, o.req);
    return w;
  }
  /* mehrzeiliger Text, wächst mit */
  function area(o2, key, label, o) {
    o = o || {};
    var ta = h('textarea', { class: 'in in--area' + (o.md ? ' in--md' : ''), rows: o.rows || 3, placeholder: o.ph });
    ta.value = val(o2[key]);
    ta.addEventListener('input', function () { o2[key] = ta.value; grow(ta); changed(); if (o.on) o.on(); });
    var w = fld(label, ta, o);
    counter(ta, o.max, w);
    markReq(ta, o.req);
    return w;
  }
  function grow(ta) { if (!ta.offsetParent) return; ta.style.height = 'auto'; ta.style.height = Math.min(ta.scrollHeight + 2, 720) + 'px'; }
  function growAll(el) { [].forEach.call((el || D).querySelectorAll('textarea'), grow); }
  function linesF(o2, key, label, hint, rows) { return area(o2, key, label, { hint: hint || 'Ein Eintrag pro Zeile.', rows: rows || 4 }); }
  /* Schalter */
  function sw(o2, key, label, o) {
    o = o || {};
    var cb = h('input', { type: 'checkbox', class: 'sw__in' });
    cb.checked = o2[key] === undefined ? !!o.def : !!o2[key];
    cb.addEventListener('change', function () { o2[key] = cb.checked; changed(o.redo === false ? '' : 'redo'); });
    var l = h('label', { class: 'sw' + (o.main ? ' sw--main' : '') }, [cb, h('span', { class: 'sw__ui', 'aria-hidden': 'true' }),
      h('span', { class: 'sw__t' }, [label, o.hint ? h('small', { text: o.hint }) : null])]);
    merken(l, label, 'schalter');
    return l;
  }
  function aktiv(o2, text) { return sw(o2, 'aktiv', 'Auf der Website zeigen', { main: true, hint: text || 'Ausgeschaltet bleibt alles gespeichert, wird aber nicht gezeigt.' }); }
  /* Auswahl */
  function pick(o2, key, label, opts, o) {
    o = o || {};
    var s = h('select', { class: 'in' });
    var cur = val(o2[key]), has = false;
    opts.forEach(function (op) { var e = h('option', { value: op[0], text: op[1] }); if (op[0] === cur) { e.selected = true; has = true; } s.appendChild(e); });
    if (!has) { var e = h('option', { value: cur, text: cur || '(keine Auswahl)' }); e.selected = true; s.insertBefore(e, s.firstChild); }
    s.addEventListener('change', function () { o2[key] = s.value; changed(o.redo ? 'redo' : ''); if (o.on) o.on(); });
    return fld(label, s, o);
  }
  /* Farbe */
  function color(o2, key, label, o) {
    o = o || {};
    var c = h('input', { type: 'color', class: 'in in--color', 'aria-label': label });
    var t = h('input', { type: 'text', class: 'in in--hex', maxlength: '7', spellcheck: 'false', autocomplete: 'off' });
    var note = h('p', { class: 'fld__h' });
    function upd() {
      if (!o.check) return;
      var k = contrast(o2[key], '#ffffff');
      note.textContent = k < 4.5 ? 'Auf Weiss schlecht lesbar (Kontrast ' + k.toFixed(1).replace('.', ',') + ' : 1). Für Schrift dunkler wählen.' : 'Auf Weiss gut lesbar.';
      note.className = 'fld__h' + (k < 4.5 ? ' fld__h--warn' : '');
    }
    c.value = rgb(o2[key]) ? o2[key] : '#000000';
    t.value = val(o2[key]);
    c.addEventListener('input', function () { o2[key] = c.value; t.value = c.value; upd(); changed(); });
    t.addEventListener('input', function () { var v = t.value.trim(); if (v.charAt(0) !== '#') v = '#' + v; if (rgb(v)) { o2[key] = v.toLowerCase(); c.value = o2[key]; upd(); changed(); } });
    upd();
    return fld(label, t, { inner: h('div', null, [h('div', { class: 'row' }, [c, t]), o.check ? note : null]), hint: o.hint });
  }
  /* Bild, Video oder PDF */
  function media(o2, key, label, kind, o) {
    o = o || {};
    var box = h('div', { class: 'med' });
    var path = o.path ? h('input', { class: 'in med__path', type: 'text', spellcheck: 'false', 'aria-label': label + ' (Pfad)', placeholder: 'Pfad, z.B. assets/img/logo.svg' }) : null;
    function draw() {
      box.textContent = '';
      var v = val(o2[key]);
      var prev;
      var weg = v && fehlt(v);
      if (kind === 'image' && v && !weg) prev = h('img', { class: 'med__img', src: thumb(v), alt: '', style: /\.svg$/i.test(v) ? 'object-fit:contain;padding:8px;background:#fff' : null });
      else prev = h('div', { class: 'med__img', html: ic(kind === 'image' ? 'image' : kind === 'video' ? 'film' : 'doc'), title: weg ? FEHLT_TEXT : null });
      box.appendChild(prev);
      box.appendChild(h('div', { class: 'med__info' }, [
        h('div', { class: 'med__name', title: v }, v ? fileName(v) : h('span', { text: o.none || 'Keine Datei gewählt' })),
        weg ? h('div', { class: 'med__fehlt', text: FEHLT_TEXT + '.' }) : null,
        h('div', { class: 'med__btns' }, [
          btn('Hochladen', function () { chooseFile(kind, function (u) { set(u); }, o.maxMb); }, 'btn--sm', 'upload'),
          btn('Auswählen', function () { pickMedia(kind, function (u) { set(u); }, o.maxMb); }, 'btn--sm btn--ghost'),
          v ? btn('Entfernen', function () { set(''); }, 'btn--sm btn--ghost') : null
        ])
      ]));
      if (path && D.activeElement !== path) path.value = v;
    }
    function set(u) { o2[key] = u; draw(); changed(o.redo ? 'redo' : ''); if (o.on) o.on(); }
    if (path) path.addEventListener('change', function () { set(path.value.trim()); });
    draw();
    var w = fld(label, box, { inner: h('div', null, [box, path]), hint: o.hint });
    w.querySelector('label').removeAttribute('for');
    return w;
  }
  function grp(title, hint, kids) {
    return h('section', { class: 'grp' }, [title ? h('h2', { class: 'grp__t', text: title }) : null, hint ? h('p', { class: 'grp__h', text: hint }) : null, kids]);
  }
  /* Liste mit Hinzufügen, Verschieben, Entfernen */
  function listEd(o2, key, label, o) {
    var a = arr(o2, key);
    var lp = MIT ? MIT.merk.last : '';   /* Verzeichnis: Pfad der Liste */
    var wrap = h('div', { class: 'lst' });
    function title(it, i) { return (o.title ? o.title(it, i) : it.titel) || ''; }
    function draw(openIdx) {
      wrap.textContent = '';
      wrap.appendChild(h('div', { class: 'lst__head' }, [
        h('h2', { class: 'lst__t' }, [label, h('span', { class: 'lst__n', text: String(a.length) })]),
        o.fixed || (o.max && a.length >= o.max) ? null : btn(o.item + ' hinzufügen', function () { a.push(o.make()); changed(); draw(a.length - 1); var last = wrap.querySelector('.itm:last-child'); if (last) { last.scrollIntoView({ block: 'nearest' }); var f = last.querySelector('input, textarea'); if (f) f.focus(); } }, 'btn--sm', 'plus')
      ]));
      if (o.hint) wrap.appendChild(h('p', { class: 'grp__h', text: o.hint }));
      if (!a.length) wrap.appendChild(h('p', { class: 'lst__empty', text: o.empty || 'Noch keine Einträge.' }));
      a.forEach(function (it, i) {
        if (o.limit && i >= o.limit) return;
        var open = openIdx === i || (openIdx == null && (o.open || a.length <= 3));
        var card = h('div', { class: 'itm' + (open ? ' is-open' : '') });
        var t = h('span', { class: 'itm__t' });
        function retitle() { var s = title(it, i); t.textContent = s || '(noch ohne Titel)'; t.classList.toggle('is-empty', !s); }
        retitle();
        var th = h('img', { class: 'itm__th', alt: '', hidden: true });
        function rethumb() { var u = o.thumb && o.thumb(it); if (u && fehlt(u)) u = ''; th.hidden = !u; if (u) th.src = thumb(u); else th.removeAttribute('src'); }
        if (o.thumb) rethumb();
        var tog = h('button', { type: 'button', class: 'itm__tog', 'aria-expanded': String(open) }, [o.num ? h('span', { class: 'itm__no', text: String(i + 1) }) : null, o.thumb ? th : null, t]);
        tog.addEventListener('click', function () { var on = !card.classList.contains('is-open'); card.classList.toggle('is-open', on); tog.setAttribute('aria-expanded', String(on)); if (on) growAll(card); });
        /* Position erst beim Klick bestimmen, die Liste kann sich seither verändert haben */
        card.appendChild(h('div', { class: 'itm__sum' }, [tog, o.fixed ? null : h('div', { class: 'itm__act' }, [
          ibtn('up', 'Nach oben', function () { move(a.indexOf(it), -1); }, i === 0),
          ibtn('down', 'Nach unten', function () { move(a.indexOf(it), 1); }, i === a.length - 1),
          ibtn('trash', 'Entfernen', function () { remove(a.indexOf(it)); }, a.length <= (o.min || 0), 'ibtn--del')
        ])]));
        if (MIT && lp) MIT.felder.push({ el: card, pfad: lp + '.' + i, feld: title(it, i) || (o.item + ' ' + (i + 1)), art: 'eintrag' });
        if (MIT) MIT.merk.last = '';
        var body = h('div', { class: 'itm__body' }, o.fields(it, i, function () { retitle(); if (o.thumb) rethumb(); }));
        body.addEventListener('input', retitle);
        card.appendChild(body);
        wrap.appendChild(card);
      });
      if (!MIT) setTimeout(function () { growAll(wrap); }, 0);
    }
    var home = S.sec;
    function move(i, d) { var j = i + d; if (i < 0 || j < 0 || j >= a.length) return; var x = a[i]; a[i] = a[j]; a[j] = x; changed(); draw(j); }
    function remove(i) {
      if (i < 0) return;
      var x = a.splice(i, 1)[0];
      changed(); draw(-1);
      toast('«' + (title(x, i) || o.item) + '» entfernt.', { action: 'Rückgängig', onAction: function () {
        if (a.indexOf(x) >= 0) return;
        a.splice(Math.min(i, a.length), 0, x); changed();
        /* wurde der Bereich inzwischen neu aufgebaut, die sichtbare Liste neu zeichnen */
        if (wrap.isConnected) draw(i); else if (S.sec === home) show(S.sec, true);
      } });
    }
    draw();
    if (MIT && lp) MIT.felder.push({ el: wrap, pfad: lp, feld: textVon(label), art: 'liste' });
    return wrap;
  }

  /* ---------- Startseite ---------- */
  function kachel(x) {
    return [txt(x, 'kicker', 'Kleine Zeile'), txt(x, 'titel', 'Titel', { hint: 'Erscheint auch im Fuss aller Seiten. Kurz halten, ein Wort.' }), area(x, 'text', 'Text'), txt(x, 'button', 'Button'),
      media(x, 'bild', 'Bild', 'image', { none: 'Kein Bild, es wird die Zeichnung gezeigt' }),
      txt(x, 'hinweis', 'Hinweis im Bild', { ph: 'z.B. Visualisierung', hint: 'Bei Renderings oder KI-Bildern «Visualisierung» eintragen. Bei eigenen Fotos leer lassen.' })];
  }
  function buildStart() {
    var s = S.c.start;
    var H = obj(s, 'haustechnik'), I = obj(s, 'immobilien');
    return [
      h('p', { class: 'sec__intro', text: 'Die Startseite zeigt beide Firmen. Adresse, Telefon und E-Mail kommen aus «Firma & Farben» der jeweiligen Firma.' }),
      grp('Oben', null, [txt(s, 'kicker', 'Kleine Zeile über dem Titel'), area(s, 'titel', 'Titel', { rows: 2 }), area(s, 'text', 'Text')]),
      grp('Kachel Haustechnik', 'Führt zur Seite der ' + NAME.haustechnik + '.', kachel(H)),
      grp('Kachel Immobilien', 'Führt zur Seite der ' + NAME.immobilien + '.', kachel(I)),
      grp('Adresse unten', null, [txt(s, 'adresseTitel', 'Titel'), area(s, 'adresseText', 'Text', { hint: 'Der Text steht auch im Fuss von Impressum und Datenschutz.' })])
    ];
  }

  function seo(o2, host) {
    var t = h('div', { class: 'serp__t' }), d = h('div', { class: 'serp__d' });
    function upd() { t.textContent = o2.titel || 'Titel fehlt'; d.textContent = o2.beschreibung || 'Beschreibung fehlt'; }
    upd();
    return [
      h('p', { class: 'sec__intro', text: 'So erscheint die Seite ungefähr bei Google. Titel bis 60 Zeichen, Beschreibung bis 160 Zeichen, sonst wird gekürzt.' }),
      h('div', { class: 'serp', 'aria-hidden': 'true' }, [h('div', { class: 'serp__u', text: host }), t, d]),
      grp(null, null, [txt(o2, 'titel', 'Titel', { max: 60, on: upd }), area(o2, 'beschreibung', 'Beschreibung', { max: 160, on: upd })])
    ];
  }

  /* ---------- Firma ---------- */
  function buildFirma(k) {
    var co = S.c[k], f = obj(co, 'firma'), d = obj(co, 'design');
    var mailHint = 'Anfragen über das Formular gehen fest an ' + MAIL[k] + ' (eingestellt auf dem Server).';
    var mailWarn = function () {
      var other = k === 'haustechnik' ? /aderaimmobilien/i : /aderapartner/i;
      return other.test(f.email || '') ? 'Diese Adresse gehört zur anderen Firma. Die Firmen nicht vermischen.' : '';
    };
    var mailNote = h('p', { class: 'fld__h fld__h--warn' });
    function updMail() { mailNote.textContent = mailWarn(); mailNote.hidden = !mailNote.textContent; }
    var mail = txt(f, 'email', 'E-Mail', { type: 'email', req: true, hint: mailHint, spell: false, on: updMail });
    mail.appendChild(mailNote); updMail();
    return [
      grp('Firma', 'Steht im Kopf, in der Fusszeile, im Impressum und in den Daten für Google.', [
        txt(f, 'name', 'Name', { req: true }),
        txt(f, 'kurz', 'Kurzname'),
        txt(f, 'strasse', 'Strasse'),
        h('div', { class: 'row2' }, [txt(f, 'plz', 'PLZ', { mode: 'numeric' }), txt(f, 'ort', 'Ort')]),
        txt(f, 'telefon', 'Telefon', { type: 'tel', req: true }),
        mail,
        txt(f, 'hinweis', 'Zusatz beim Telefon', { ph: 'z.B. Störungsdienst rund um die Uhr' }),
        k === 'haustechnik' ? media(f, 'profilPdf', 'Firmenprofil (PDF)', 'pdf', { path: true, none: 'Kein Firmenprofil, es steht kein Link', hint: 'Steht als «Firmenprofil (PDF)» beim Kontakt und im Fuss. Ohne PDF steht kein Link.' }) : null   /* R33 Haustechnik */
      ]),
      grp('Farben und Logo', null, [
        h('div', { class: 'row2 row2--even' }, [color(d, 'farbe', 'Firmenfarbe', { hint: 'Für Flächen, Linien und Symbole.' }), color(d, 'farbeDunkel', 'Dunkle Variante', { check: true })]),
        media(d, 'logo', 'Logo', 'image', { path: true, none: 'Kein eigenes Logo, es wird das Adera-Zeichen in der Firmenfarbe gezeigt', hint: 'SVG-Logos per FTP in assets/img/ ablegen und den Pfad eintragen. Hochladen geht für PNG, JPG und WebP.' }),
        txt(d, 'logoUnterzeile', 'Zeile unter dem Zeichen', { ph: k === 'haustechnik' ? 'Partner GmbH' : 'Immobilien AG' })
      ])
    ];
  }

  /* ---------- Startbereich ---------- */
  function buildHero(k) {
    var co = S.c[k], x = obj(co, 'hero');
    var kids = [txt(x, 'kicker', 'Kleine Zeile über dem Titel'), area(x, 'titel', 'Titel', { rows: 2 }),
      /* Runde 36: zweite, kleinere Zeile im Titel (nur Bodenaufbau, Haustechnik) */
      k === 'haustechnik' ? txt(x, 'titelZusatz', 'Zweite Zeile im Titel', { ph: 'Aus Spreitenbach.', hint: 'Steht kleiner unter dem grossen Titel und gehört für Google zum Titel. Leer: keine zweite Zeile.' }) : null,
      area(x, 'text', 'Text'),
      txt(x, 'button', 'Button', { hint: 'Führt zum Kontaktformular.' }),
      /* Runde 35: kleiner Link unter den Knöpfen zum Heizungsersatz-Check (nur Haustechnik) */
      k === 'haustechnik' ? txt(x, 'checkLink', 'Link zum Heizungsersatz-Check', { ph: 'Heizung ersetzen? Zum Check', hint: 'Steht klein unter den Knöpfen und springt zum Check. Leer: kein Link. Erscheint nur, wenn der Check eingeschaltet ist.' }) : null,
      linesF(x, 'punkte', 'Punkte', 'Ein Punkt pro Zeile, am besten drei. Sie stehen unten nebeneinander.')];
    var pics = grp('Bilder', 'Bis zu vier eigene Fotos. Sie stehen rechts über die ganze Höhe und wechseln sich langsam ab. ' +
      'Ohne Bilder zeigt die Seite die Zeichnung aus dem Bauablauf' + (k === 'immobilien' ? ' (das fertige Haus).' : '.'),
      [media(x, 'bild1', 'Bild 1', 'image', { none: 'Kein Bild, es wird die Zeichnung gezeigt' }), media(x, 'bild2', 'Bild 2', 'image', { none: 'Kein zweites Bild' }),
        media(x, 'bild3', 'Bild 3', 'image', { none: 'Kein drittes Bild' }), media(x, 'bild4', 'Bild 4', 'image', { none: 'Kein viertes Bild' }),
        txt(x, 'hinweis', 'Hinweis im Bild', { ph: 'z.B. Visualisierung', hint: 'Bei Renderings oder KI-Bildern «Visualisierung» eintragen. Bei eigenen Fotos leer lassen.' })]);
    var abl = (co.story && Array.isArray(co.story.kapitel) ? co.story.kapitel : []).map(function (kp, i) { var n = String(kp.name || kp.titel || 'Ablauf ' + (i + 1)); return [n, n]; });
    var start = grp('Start mit dem Bauablauf', 'Statt der Startbilder füllt der Bauablauf den ganzen Bildschirm, Titel und Buttons stehen darauf. Beim Scrollen baut sich alles Schritt für Schritt auf. Die Bilder unten werden dann nicht gezeigt.', [
      sw(x, 'buehne', 'Seite mit dem Bauablauf im Vollbild beginnen', { def: false, hint: 'Geht nur, wenn der Bauablauf eingeschaltet ist und als Bauphasen läuft.' }),
      abl.length ? pick(x, 'ablauf', 'Welcher Ablauf', [['', 'Der erste Ablauf']].concat(abl), { redo: true }) : null,
      sw(x, 'ganzeSeite', 'Bauablauf über die ganze Seite', { def: true, hint: 'Das Bild bleibt beim Scrollen hinter allen Abschnitten stehen. Zwischen den Abschnitten sieht man den Bau, dort kommt jeweils ein Schritt dazu. Aus: Der Ablauf läuft nur oben im Startbereich.' }),
      media(x, 'startbild', 'Eigenes Startbild', 'image', { none: 'Kein eigenes Startbild, Titel und Buttons stehen auf dem ersten Bild vom Ablauf', hint: 'Mit Ablauf über die ganze Seite: Oben steht dieses Bild, der Ablauf beginnt beim Scrollen. Ohne Ablauf (Bühne aus): Das Foto füllt den ganzen Startbereich, Titel und Buttons stehen darauf.' }),
      media(x, 'startbildHandy', 'Startbild Handy (Hochformat)', 'image', { none: 'Kein eigenes Bild für Handys, dort steht das Startbild', hint: 'Optional. Wird auf Handys und Tablets im Hochformat gezeigt, z.B. dasselbe Motiv hochkant fotografiert.' }),
      txt(x, 'startbildAlt', 'Bildbeschreibung Startbild', { ph: 'z.B. Rohinstallation mit Lüftungsrohren im Vorwand-Gestell' }),
      txt(x, 'startbildHinweis', 'Hinweis im Startbild', { ph: 'z.B. Foto von unserer Baustelle', hint: 'Bei KI-Bildern und Renderings «Visualisierung» eintragen.' })]);
    var film = grp('Startfilm', 'Kurzer Film ohne Ton über dem eigenen Startbild. Bis er läuft, steht das Startbild. Bei «Bewegung reduzieren» und «Datensparen» bleibt das Startbild. Mit dem Bauablauf über die ganze Seite läuft der Film nur ganz oben.', [
      media(x, 'startfilm', 'Startfilm (Computer)', 'video', { maxMb: 30, path: true, none: 'Kein Film, es steht das Startbild', hint: 'MP4 (H.264), ohne Ton, höchstens 30 MB. Gleicher Ausschnitt wie das Startbild, erstes Bild gleich wie das Startbild. Nur mit eigenem Startbild. Mit «Grosse Wörter» läuft er in den Buchstaben, dafür dort das erste Bild des Films setzen.' }),
      media(x, 'startfilmHandy', 'Startfilm (Handy)', 'video', { maxMb: 30, path: true, none: 'Kein eigener Film für Handys, dort läuft der Film für den Computer', hint: 'Optional. Hochformat, passend zum Startbild Handy.' }),
      txt(x, 'startfilmHinweis', 'Hinweis zum Film', { ph: 'Visualisierung', hint: 'Steht im Bild, solange der Film läuft. Leer: «Visualisierung». Das Startbild behält seinen eigenen Hinweis.' }),
      sw(x, 'startfilmSchleife', 'Film wiederholen', { def: false, hint: 'Aus: Der Film läuft einmal und bleibt auf dem letzten Bild stehen. Für die Schleife müssen erstes und letztes Bild gleich sein.' })]);
    var eb = obj(x, 'einblick');
    var einblick = grp('Grosse Wörter am Anfang', 'Ganz oben stehen grosse Wörter, durch die man einen engen Ausschnitt eines eigenen Fotos sieht. Beim Scrollen geht es durch einen Buchstaben ins ganze Foto. Titel, Text und Knöpfe stehen darunter auf Weiss. Mit dem Bauablauf über die ganze Seite steht der Bau danach wie gewohnt dahinter. Bei «Bewegung reduzieren» steht das Foto mit dem Titel darunter.', [
      pick(x, 'effekt', 'Anfang der Seite', [['', 'Wie unten eingestellt (Startbild, Bauablauf oder Bilder)'], ['einblick', 'Grosse Wörter mit Foto']].concat(k === 'haustechnik' ? [['schichten', 'Bodenaufbau in 3D'], ['tropfen', 'Foto mit Wassertropfen']] : []), { redo: true }),
      linesF(eb, 'worte', 'Wörter', 'Ein Wort pro Zeile, am besten drei kurze. Die Fahrt geht durch einen Buchstaben im mittleren Wort.', 3),
      media(eb, 'bild', 'Foto', 'image', { none: 'Kein Foto, der Anfang bleibt wie unten eingestellt', hint: 'Querformat mit kräftigen Farben. Eine weisse Fassade oder viel Himmel verschwindet in den Buchstaben.' }),
      media(eb, 'bildGross', 'Foto in doppelter Grösse', 'image', { none: 'Kein grösseres Foto', hint: 'Optional, für grosse Bildschirme: dasselbe Foto in doppelter Breite, Name wie das Foto mit Zusatz (z.B. haus-2x.webp zu haus.webp). Wird oben ein anderes Foto gewählt, gilt es nicht mehr.' }),
      media(eb, 'bildHandy', 'Foto Handy (Hochformat)', 'image', { none: 'Kein eigenes Foto für Handys, dort steht das Foto oben', hint: 'Optional, z.B. Leitungen von oben fotografiert.' }),
      txt(eb, 'fokus', 'Ausschnitt in den Wörtern', { ph: 'z.B. 45% 40%', spell: false, hint: 'Wo im Foto der Ausschnitt in den Buchstaben liegt: zuerst von links, dann von oben, in Prozent (z.B. die hellen Fenster). Leer: die Mitte, kaum vergrössert.' }),
      pick(eb, 'nah', 'Vergrösserung in den Wörtern', [['', 'Standard (1.8)'], ['1.2', 'Leicht (1.2)'], ['1.4', 'Etwas (1.4)'], ['1.8', 'Deutlich (1.8)'], ['2.2', 'Stark (2.2)'], ['2.6', 'Sehr stark (2.6)']], { hint: 'Nur mit Ausschnitt. Beim Scrollen geht das Foto davon aufs ganze Bild zurück.' }),
      sw(eb, 'handyOhneWorte', 'Handy: nur das Foto, ohne Wörter', { def: true, hint: 'Unter 760 px Breite beginnt die Seite mit dem Foto im Format 4:5, Titel und Knöpfe stehen darunter. Aus: die Wörter wie am Computer.' }),
    ].concat(k === 'immobilien' ? [sw(eb, 'pcOhneWorte', 'Computer: Foto und Titel nebeneinander, ohne Wörter', { def: false, hint: 'Ab 761 px Breite stehen links auf Weiss die Wörter klein über dem Titel, darunter Text und Knöpfe, rechts das Foto oder der Film bis an den Rand. Ein Bildschirm hoch, ohne Fahrt durch die Buchstaben. Aus: die grossen Wörter wie bisher.' })] : []).concat([
      media(eb, 'filmbild', 'Erstes Bild des Startfilms', 'image', { none: 'Kein Film in den Wörtern', hint: 'Mit Startfilm (unten): Der Film läuft in den Buchstaben. Bis er läuft, steht dieses Bild, am Schluss das Foto oben. Erstes Bild des Films genau gleich, letztes Bild gleich wie das Foto.' }),
      media(eb, 'filmbildHandy', 'Erstes Bild des Startfilms (Handy)', 'image', { none: 'Kein eigenes Bild für Handys', hint: 'Zum Startfilm Handy: erstes Bild im Hochformat.' }),
      txt(eb, 'alt', 'Bildbeschreibung', { ph: k === 'haustechnik' ? 'z.B. Decke vor dem Betonieren mit Leitungen' : 'z.B. Mehrfamilienhaus am Abend' }),
      txt(eb, 'hinweis', 'Hinweis im Bild', { ph: 'z.B. Visualisierung auf Basis eigener Fotos', hint: 'Steht immer im Bild, unten rechts. Bei Bildern, die mit KI bearbeitet wurden, immer ausfüllen. Bei eigenen Fotos leer lassen.' }),
      txt(eb, 'unterschrift', 'Bildunterschrift am Schluss', { ph: 'z.B. Decke vor dem Betonieren, eigenes Foto' }),
      listEd(eb, 'wege', 'Knöpfe unter dem Titel', {
        item: 'Knopf', max: k === 'immobilien' ? 4 : 3, open: true,
        hint: k === 'immobilien' ? 'Höchstens drei Knöpfe, der erste ist blau, dazu ein Textlink zur Bewertung. Leer: der Button aus «Text». Telefon: ohne Text steht die Nummer.' : 'Höchstens drei, der erste ist blau. Leer: der Button aus «Text». Telefon: ohne Text steht die Nummer.',
        title: function (it) { return val(it.text).trim() || (it.ziel === 'telefon' ? 'Telefon' : ''); },
        make: function () { return { text: '', ziel: 'anfrage' }; },
        fields: function (it) {
          return [txt(it, 'text', 'Text', { ph: 'z.B. Grundstück anbieten' }),
            pick(it, 'ziel', 'Führt zu', (k === 'immobilien' ? [['verkaufen', 'Kontakt: Verkaufen (Grundstück anbieten)'], ['interessent', 'Kontakt: Interessentenliste (Vormerken)'], ['bewertung', 'Kontakt: Bewertung (als Textlink unter den Knöpfen)']] : []).concat([['anfrage', 'Kontakt: Allgemeine Anfrage'], ['telefon', 'Telefon']]))];
        }
      })]));
    var schichten = null, vorspannG = null;
    if (k === 'haustechnik') {
      var sc = obj(x, 'schichten'), vs = obj(sc, 'vorspann');
      vorspannG = grp('Erstes Bild', 'Gilt mit dem Bodenaufbau. Ein eigenes Foto füllt den ersten Bildschirm, Titel und Buttons stehen am Computer unten links auf einer weissen Fläche, am Handy unter dem Foto. Beim Scrollen legt sich das Foto auf die unterste Schicht (Rohdecke), danach öffnet sich der Boden wie bisher. Bei «Bewegung reduzieren» steht das Foto, darunter der offene Boden. Ohne Foto beginnt die Seite direkt mit dem Bodenaufbau.', [
        media(vs, 'bild', 'Foto (Querformat)', 'image', { none: 'Kein Foto, die Seite beginnt mit dem Bodenaufbau', hint: 'Eigenes Foto, quer (16:9), z.B. die Decke vor dem Betonieren. Ohne Personen, Autokennzeichen und fremde Logos. Am schnellsten mit den vorbereiteten Grössen aus assets/schichten (…-600, -1000 und -1600.jpg).' }),
        media(vs, 'bildHandy', 'Foto Handy (4:5)', 'image', { none: 'Kein eigenes Foto für Handys, dort steht ein Ausschnitt aus dem Querformat', hint: 'Optional. Hochformat 4:5, gleicher Ort wie das Foto oben.' }),
        txt(vs, 'alt', 'Bildbeschreibung', { ph: 'z.B. Decke vor dem Betonieren mit Leitungen auf der Armierung' }),
        media(vs, 'film', 'Film (Computer)', 'video', { maxMb: 30, path: true, none: 'Kein Film, es steht das Foto', hint: 'MP4 (H.264), 16:9, ohne Ton, erstes Bild gleich wie das Foto. Läuft erst, wenn die Seite geladen ist. Bei «Bewegung reduzieren» und «Datensparen» bleibt das Foto.' }),
        media(vs, 'filmHandy', 'Film (Handy)', 'video', { maxMb: 30, path: true, none: 'Kein eigener Film für Handys, dort läuft der Film für den Computer', hint: 'Optional. 4:5, passend zum Foto Handy.' }),
        txt(vs, 'hinweis', 'Hinweis, solange der Film läuft', { ph: 'Visualisierung', hint: 'Leer: «Visualisierung». Steht das Foto, heisst der Hinweis «Foto».' })]);
      schichten = grp('Bodenaufbau in 3D', 'Gilt, wenn oben bei «Anfang der Seite» der Bodenaufbau gewählt ist. Ein Boden aus Schichten: oben die Oberfläche als Foto, an den Seiten der Schnitt wie auf dem Plan. Beim Scrollen gehen die Schichten auseinander und bekommen Nummer, Titel und Text. Bei «Bewegung reduzieren» steht der Boden geöffnet still.', [
        txt(sc, 'planname', 'Name im Plankopf', { ph: 'z.B. Bodenaufbau mit Bodenheizung' }),
        txt(sc, 'hinweis', 'Hinweis', { ph: 'z.B. Beispiel, nicht massstäblich. Rohdecke, Bodenheizung und Belag aus eigenen Fotos.', hint: 'Steht im Plankopf, am Handy oben. Bei Bildern, die mit KI bearbeitet wurden, «Visualisierung» dazuschreiben.' }),
        sw(sc, 'echt', 'Echte Schnitte an den Seiten', { def: false, hint: 'Ein: Die Seiten der Schichten zeigen echte Schnitte durch Platten, Unterlagsboden, Heizrohre, Dämmung und Beton (Visualisierung auf Basis eigener Fotos). Aus: Schnitt gezeichnet wie auf dem Plan, dann gilt unten «Schnitt an der Seite». Ist es ein, oben im Hinweis «Visualisierung» stehen lassen.' }),
        listEd(sc, 'liste', 'Schichten (von oben nach unten)', {
          item: 'Schicht', open: false, thumb: function (it) { return it.bild; },
          hint: 'Zwei bis sieben Schichten, die oberste zuerst. Foto quadratisch, von oben fotografiert, ohne Personen, fremde Logos und Aufdrucke von Herstellern.',
          title: function (it) { return val(it.titel).trim(); },
          make: function () { return { titel: '', text: '', bild: '', art: '' }; },
          fields: function (it, i, re) {
            return [txt(it, 'titel', 'Titel', { ph: 'z.B. Unterlagsboden' }), area(it, 'text', 'Text', { rows: 2 }),
              media(it, 'bild', 'Foto der Oberfläche', 'image', { on: re }),
              pick(it, 'art', 'Schnitt an der Seite', [['', 'Schraffur (allgemein)'], ['belag', 'Belag mit Fugen'], ['unterlagsboden', 'Unterlagsboden (Punkte)'],
                ['bodenheizung', 'Bodenheizung (Rohre rot und blau)'], ['daemmung', 'Dämmung (Zickzack)'], ['rohdecke', 'Rohdecke Beton mit Rohren']])];
          }
        })]);
    }
    var fl = obj(x, 'flug');
    var flug = grp('Kamerafahrt am Anfang', 'Ganz oben läuft beim Scrollen ein Film über den ganzen Bildschirm, Titel und Buttons stehen auf dem ersten Bild. Die Filmbilder liegen in einem Ordner mit flug.json (gemacht mit werkzeuge/ki-medien.js). Zurzeit nicht verwendbar: Die Filmbilder (Ordner assets/flug) kommen nicht auf den Server und sind nicht im Programm (Entscheid 13.12.2026). Einschalten nur zusammen mit Claude.', [
      sw(fl, 'aktiv', 'Seite mit der Kamerafahrt beginnen', { def: false }),
      txt(fl, 'pfad', 'Ordner mit den Filmbildern', { ph: k === 'haustechnik' ? 'assets/flug/bad' : 'assets/flug/haus', spell: false }),
      txt(fl, 'wort', 'Grosses Wort hinter dem Haus', { ph: 'z.B. ADERA', hint: 'Geht nur, wenn im Ordner der Ausschnitt dazu liegt (vorne-d.webp und vorne-m.webp). Leer lassen für kein Wort.' }),
      linesF(fl, 'zeilen', 'Zeilen während der Fahrt', 'Eine Zeile pro Schritt, am besten drei kurze.', 3),
      txt(fl, 'ende', 'Satz am Schluss', { ph: k === 'haustechnik' ? 'z.B. Dann gehört das Bad Ihnen.' : 'z.B. Willkommen zu Hause.' }),
      sw(fl, 'hell', 'Helles Bild (dunkle Schrift)', { def: false, hint: 'Für helle Räume wie ein Bad. Aus: weisse Schrift auf dunklerem Bild.' }),
      txt(fl, 'alt', 'Bildbeschreibung', { ph: 'z.B. Visualisierung: neues Mehrfamilienhaus am Abend' }),
      txt(fl, 'hinweis', 'Hinweis im Bild', { ph: 'Visualisierung', hint: 'Bei KI-Filmen und Renderings immer «Visualisierung» stehen lassen.' })]);
    return [grp('Text', null, kids), einblick, vorspannG, schichten, flug, start, film, pics, grp('Laufband', 'Läuft unter dem Startbereich durch.', [linesF(co, 'laufband', 'Wörter', 'Ein Wort pro Zeile.', 5)])];
  }

  /* ---------- Bauablauf ---------- */
  /* Bilder eines Ablaufs: gleicher Standort, jedes neue Bild wird über dem alten aufgedeckt */
  function phasenListe(kap, re) {
    return listEd(kap, 'phasen', 'Bilder', {
      item: 'Bild', num: true, min: 0, limit: 10, open: false,
      hint: 'Höchstens zehn Bilder, alle vom gleichen Standort. Titel und Text stehen gross neben dem Bild, die Bildbeschreibung ist für Screenreader und Google.',
      empty: 'Noch keine Bilder. Ohne Bilder wird dieser Ablauf nicht gezeigt.',
      thumb: function (it) { return it.bild; },
      make: function () { return { bild: '', titel: '', text: '', alt: '' }; },
      fields: function (it, i, re2) {
        return [media(it, 'bild', 'Bild', 'image', { on: function () { re2(); if (re) re(); } }), txt(it, 'titel', 'Titel', { ph: 'z.B. Rohbau' }),
          area(it, 'text', 'Text', { rows: 2, max: 180, hint: 'Ein bis zwei kurze Sätze.' }),
          i > 0 ? pick(it, 'uebergang', 'So kommt das Bild', [['', 'Automatisch (letztes Bild von oben, sonst von unten)'], ['unten', 'Von unten nach oben (das Haus wächst)'], ['oben', 'Von oben nach unten (z.B. Gerüst kommt weg)'], ['blende', 'Teil um Teil, dort wo es eingebaut wird'], ['licht', 'Abend: es wird dunkel, dann gehen die Lichter an']]) : null,
          txt(it, 'alt', 'Bildbeschreibung', { ph: 'z.B. Das Gebäude im Rohbau' }),
          txt(it, 'hinweis', 'Hinweis bei diesem Bild', { ph: 'leer = Hinweis vom Ablauf', hint: 'Nur ausfüllen, wenn es bei diesem Bild anders ist, z.B. «Foto von unserer Baustelle» beim echten Foto am Schluss.' })];
      }
    });
  }
  function buildStory(k) {
    var co = S.c[k], s = obj(co, 'story');
    if (!s.medium) s.medium = 'animation';
    var steps = arr(s, 'schritte');
    var phasen = s.medium === 'phasen';
    var anim = s.medium !== 'bilder' && s.medium !== 'video' && !phasen;
    if (anim) while (steps.length < 9) steps.push({ titel: '', text: '' });
    var out = [aktiv(s), grp('Text', null, [txt(s, 'kicker', 'Kleine Zeile'), area(s, 'titel', 'Titel', { rows: 2 }), area(s, 'text', 'Text'),
      txt(s, 'menu', 'Name im Menü', { ph: 'Ablauf', hint: 'Menüpunkt und Link im Fuss zu diesem Abschnitt. Leer lassen: «Ablauf», oder der Name des Ablaufs, wenn unter dem Startbereich nur einer folgt.' })]),
      grp('Bild neben dem Titel', 'Zeigt zuerst das Ergebnis neben dem Titel, darunter läuft der Ablauf. Leer lassen, wenn der Titel allein stehen soll.', [
        media(s, 'titelbild', 'Bild', 'image', { none: 'Kein Bild, nur der Titel' }),
        txt(s, 'titelbildAlt', 'Bildbeschreibung', { ph: 'z.B. Die fertigen Reihenhäuser im März 2026', hint: 'Für Screenreader und Google.' }),
        txt(s, 'titelzeile', 'Zeile unter dem Text', { ph: 'z.B. Zeitraffer · Dezember 2024 bis März 2026 · eine Kamera', hint: 'Kleine Schrift unter dem Text. Teile mit « · » trennen.' })])];
    out.push(grp('Was beim Scrollen läuft', null, [
      pick(s, 'medium', 'Darstellung', [['animation', 'Gezeichnete Animation'], ['phasen', 'Bauphasen: Bilder, die ineinander überblenden'], ['bilder', 'Eigenes Video oder Fotos (Bildfolge)'], ['video', 'Video direkt (MP4)']], { redo: true }),
      phasen ? h('p', { class: 'fld__h', style: 'margin:-6px 0 14px', text: 'Die Bilder füllen beim Scrollen den ganzen Bildschirm. Jedes neue Bild wird über dem alten aufgedeckt, zum Beispiel von unten nach oben, als würde das Haus wachsen. Alle Bilder vom gleichen Standort aus und im gleichen Format (am besten 3:2, mindestens 1600 Pixel breit).' }) : null,
      anim ? h('p', { class: 'fld__h', style: 'margin:-6px 0 14px', text: k === 'haustechnik' ? 'Die Zeichnung baut Schritt für Schritt Heizung, Lüftung und Sanitär ein, bis zur Fertigmontage.' : 'Die Zeichnung baut das Haus vom leeren Grundstück bis zur Schlüsselübergabe.' }) : null,
      anim ? media(s, 'schlussbild', 'Echtes Foto am Schluss', 'image', { hint: 'Am Ende der Animation blendet die Zeichnung in dieses Foto über. Leer lassen, wenn kein passendes Foto da ist.' }) : null,
      anim ? txt(s, 'schlussText', 'Text zum Foto', { ph: 'z.B. Echtes Projekt von uns' }) : null,
      s.medium === 'video' ? media(s, 'video', 'Video', 'video', { hint: 'MP4, am besten 10 bis 30 Sekunden und ohne Ton. Ruckelt es beim Scrollen, besser «Bildfolge» wählen.' }) : null,
      txt(s, 'hinweis', 'Hinweis im Bild', { ph: 'z.B. Visualisierung', hint: 'Bei Bildern oder Videos, die mit KI erstellt wurden, hier «Visualisierung» eintragen. Sonst könnte es als Irreführung gelten.' })
    ]));
    if (s.medium === 'bilder') out.push(framesTool(k, s));
    if (phasen && k === 'immobilien') {   /* Runde 36: ein Ablauf als Film, der beim Scrollen läuft */
      var Z = obj(s, 'zeitraffer');
      out.push(grp('Zeitraffer', 'Ein Ablauf (Name unten) läuft als Film beim Scrollen, mit Monaten an der Zeitleiste. Ohne Film (Datensparen, «Bewegung reduzieren», Admin) stehen die Bilder des Ablaufs.', [
        sw(Z, 'aktiv', 'Als Film beim Scrollen zeigen', { def: true }),
        txt(Z, 'kapitel', 'Name des Ablaufs', { ph: 'Klingnau', hint: 'Gleich wie der Name des Ablaufs unten.' }),
        media(Z, 'film', 'Film für den Computer', 'video', { hint: 'MP4 4:3, ohne Ton. Damit das Spulen nicht ruckelt: ohne B-Frames, alle 8 Bilder ein Schlüsselbild (wie werkzeuge/rundgang/filme.py).' }),
        media(Z, 'filmHandy', 'Film für das Handy', 'video', { hint: 'MP4 2:3 hoch. Leer lassen: der Film für den Computer.' }),
        txt(Z, 'hinweis', 'Hinweis im Bild', { ph: 'Zeitraffer', hint: 'Echte Aufnahmen: «Zeitraffer». Mit KI bearbeitet: «Visualisierung».' }),
        txt(Z, 'laenge', 'Länge beim Scrollen (Bildschirme)', { ph: '3', hint: '1.5 bis 6 Bildschirmhöhen.' })
      ]));
    }
    if (phasen) {
      if (!Array.isArray(s.kapitel)) s.kapitel = [{ name: '', titel: '', text: '', thema: '', phasen: arr(s, 'phasen') }];
      var themen = val(obj(co, 'kontakt').themen).split('\n').map(function (t) { return t.trim(); }).filter(Boolean);
      out.push(listEd(s, 'kapitel', 'Abläufe', {
        item: 'Ablauf', num: true, min: 1, limit: 6, open: false,
        hint: 'Jeder Ablauf hat eigene Bilder, zum Beispiel Bad, Heizung und Lüftung. Gibt es mehr als einen, steht oben eine Auswahl und die Abläufe kommen nacheinander. Ein Ablauf ohne Bilder wird nicht gezeigt.',
        title: function (it) { return it.name || it.titel; },
        thumb: function (it) { var p = (it.phasen || []).filter(function (x) { return x && x.bild; }); return p.length ? p[p.length - 1].bild : ''; },
        make: function () { return { name: '', titel: '', text: '', thema: '', phasen: [] }; },
        fields: function (it, i, re) {
          return [
            sw(it, 'aktiv', 'Diesen Ablauf zeigen', { redo: false, def: true }),
            txt(it, 'name', 'Name in der Auswahl', { ph: k === 'haustechnik' ? 'z.B. Heizung' : 'z.B. Umbau Wohnung', on: re }),
            txt(it, 'titel', 'Titel über dem Ablauf', { ph: 'z.B. Von der Ölheizung zur Wärmepumpe' }),
            area(it, 'text', 'Text', { rows: 2, max: 220 }),
            themen.length ? pick(it, 'thema', 'Thema im Kontaktformular', [['', 'Keins vorauswählen']].concat(themen.map(function (t) { return [t, t]; })), { hint: 'Wird beim Button im letzten Bild vorausgewählt.' }) : null,
            txt(it, 'hinweis', 'Hinweis im Bild', { ph: 'leer = wie oben', hint: 'Gilt für die Bilder und den Film dieses Ablaufs. Nur ausfüllen, wenn es anders ist als oben, z.B. «Zeitraffer» bei Bildern einer Zeitraffer-Kamera. Mit Film und ohne Hinweis steht «Visualisierung».' }),
            txt(it, 'film', 'Film zwischen den Bildern', { ph: 'z.B. assets/filme/bad', hint: 'Ordner mit den Filmbildern (film.json, erstellt mit werkzeuge/ki-medien.js filmteile oder aus einem Zeitraffer). Beim Scrollen läuft dann zwischen zwei Bildern ein kurzer Film: Teil 1 von Bild 1 zu Bild 2 usw. Die Bilder unten müssen dazu passen. Leer lassen für den normalen Übergang.' }),
            phasenListe(it, re)
          ];
        }
      }));
      return out;
    }
    out.push(listEd(s, 'schritte', 'Schritte', {
      item: 'Schritt', num: true, fixed: anim, min: 1, limit: anim ? 9 : 0,
      hint: anim ? 'Die Animation hat neun Schritte. Pro Schritt ein Titel und ein kurzer Text.' : 'Die Texte erscheinen nacheinander, verteilt über die ganze Bildfolge.',
      make: function () { return { titel: '', text: '' }; },
      fields: function (it) { return [txt(it, 'titel', 'Titel'), area(it, 'text', 'Text', { rows: 2 })]; }
    }));
    return out;
  }

  /* Video oder Fotos in eine Bildfolge umwandeln */
  /* Laufende Bildfolgen pro Firma. Sie überleben einen Neuaufbau des Bereichs,
     die Anzeige wird dann wieder angehängt. */
  var JOBS = {};
  function revokeFrames(bf) { if (bf && bf.lokal && bf.urls) bf.urls.forEach(function (u) { try { URL.revokeObjectURL(u); } catch (e) { /* egal */ } }); }
  function framesTool(k, s) {
    var o = { count: '120', width: '1280' };
    var bf = s.bilderfolge;
    var has = bf && (bf.count || (bf.urls && bf.urls.length));
    var first = has ? (bf.urls ? bf.urls[0] : bf.base + pad4(0) + '.' + (bf.ext || 'jpg')) : '';
    var bar = h('span'), barBox = h('div', { class: 'bar', hidden: true }, bar), stateTxt = h('p', { class: 'muted', hidden: true });
    var stopBtn = btn('Abbrechen', function () { if (JOBS[k]) JOBS[k].cancel = true; }, 'btn--sm btn--ghost'); stopBtn.hidden = true;
    var b1 = btn('Video umwandeln', function () { chooseRaw('video/*,.mp4,.mov,.m4v', false, function (f) { run('video', f); }); }, 'btn--sm', 'film');
    var b2 = btn('Fotos verwenden', function () { chooseRaw('image/*', true, function (f) { run('fotos', f); }); }, 'btn--sm btn--ghost', 'image');
    var view = { bar: bar, barBox: barBox, stateTxt: stateTxt, b1: b1, b2: b2, stopBtn: stopBtn };
    function paint(job) {
      var v = job.view;
      v.b1.disabled = v.b2.disabled = job.running; v.stopBtn.hidden = !job.running;
      v.barBox.hidden = !job.running; v.bar.style.width = Math.round(job.p * 100) + '%';
      v.stateTxt.hidden = !job.text; v.stateTxt.textContent = job.text; v.stateTxt.className = job.err ? 'err' : 'muted';
    }
    function run(kind, files) {
      if (JOBS[k] && JOBS[k].running) return;
      var job = JOBS[k] = { running: true, cancel: false, p: 0, text: 'Wird vorbereitet …', err: false, view: view };
      function prog(text, p) { job.text = text; job.p = p; paint(job); }
      paint(job);
      var count = parseInt(o.count, 10), width = parseInt(o.width, 10), isC = function () { return job.cancel; };
      var make = kind === 'video'
        ? extractVideo(files[0], count, width, function (p) { prog('Bilder aus dem Video holen … ' + Math.round(p * 100) + ' %', p * 0.5); }, isC)
        : extractPhotos(files, width, function (p) { prog('Fotos vorbereiten … ' + Math.round(p * 100) + ' %', p * 0.5); }, isC);
      make.then(function (res) {
        if (S.mode === 'lokal') {
          return { urls: res.blobs.map(function (b) { return URL.createObjectURL(b); }), count: res.blobs.length, width: res.width, height: res.height, lokal: true };
        }
        var set = k + '-' + Date.now().toString(36);
        return uploadFrames(set, res, function (p) { prog('Hochladen … ' + Math.round(p * 100) + ' %', 0.5 + p * 0.5); }, isC).then(function (d) {
          var m = { base: d.base, count: d.count, width: d.width, height: d.height, ext: d.ext, pad: d.pad };
          if (Array.isArray(d.urls)) m.urls = d.urls; /* Speicher ohne Ordner (Programm): eine Adresse pro Bild */
          return m;
        });
      }).then(function (m) {
        job.running = false; job.text = ''; paint(job);
        /* in den aktuellen Inhalten ablegen; die gewählte Darstellung bleibt, wie sie ist */
        var live = obj(S.c[k], 'story');
        if (live.bilderfolge !== m) revokeFrames(live.bilderfolge);
        live.bilderfolge = m;
        changed();
        if (S.sec === k + '-ablauf') show(S.sec, true);
        toast(S.mode === 'lokal' ? 'Bildfolge erstellt. Ohne Server bleibt sie nur, bis diese Seite neu geladen wird.' : 'Bildfolge mit ' + m.count + ' Bildern erstellt. ' + (BACKEND ? 'Jetzt speichern.' : 'Zum Veröffentlichen speichern.'));
      }, function (e) {
        job.running = false; job.cancel = false; job.text = e.cancelled ? 'Abgebrochen.' : (e.message || 'Das ging nicht.'); job.err = !e.cancelled; paint(job);
      });
    }
    /* läuft noch eine Bildfolge (Bereich neu aufgebaut): Anzeige wieder anhängen */
    var cur = JOBS[k];
    if (cur && cur.running && !MIT) { cur.view = view; paint(cur); }
    var info = has
      ? h('div', { class: 'frm__state' }, [h('img', { src: src(first), alt: '' }), h('div', null, [h('b', { text: 'Bildfolge vorhanden' }), h('p', { class: 'muted', text: (bf.count || bf.urls.length) + ' Bilder, ' + bf.width + ' × ' + bf.height + ' Pixel' + (bf.lokal ? ', nur in diesem Browser' : '') }),
        btn('Entfernen', function () { revokeFrames(s.bilderfolge); s.bilderfolge = null; changed('redo'); }, 'btn--sm btn--ghost')])])
      : h('div', { class: 'frm__state' }, h('p', { class: 'muted', text: 'Noch keine Bildfolge. Bis dahin zeigt die Website die gezeichnete Animation.' }));
    return h('section', { class: 'frm' }, [
      h('h2', { class: 'grp__t', text: 'Bildfolge' }),
      h('p', { class: 'grp__h', text: 'Ein Video oder eine Fotoserie wird in Einzelbilder zerlegt. Beim Scrollen läuft es dann vor und zurück, auch auf dem Handy flüssig.' }),
      info,
      h('div', { class: 'frm__opts' }, [
        pick(o, 'count', 'Anzahl Bilder (bei Video)', [['60', '60, schnell geladen'], ['90', '90'], ['120', '120, empfohlen'], ['180', '180, sehr flüssig']]),
        pick(o, 'width', 'Breite', [['960', '960 Pixel'], ['1280', '1280 Pixel, empfohlen'], ['1600', '1600 Pixel']])
      ]),
      h('div', { class: 'frm__btns' }, [b1, b2, stopBtn]),
      barBox, stateTxt,
      h('ul', { class: 'tips' }, [
        h('li', { text: 'Video: langsam und ruhig filmen, am besten vom Rohbau bis zum fertigen Raum (Zeitraffer oder mehrere Clips zusammengeschnitten).' }),
        h('li', { text: 'Fotos: mehrere Fotos derselben Baustelle, immer vom gleichen Standort. Die Reihenfolge richtet sich nach dem Dateinamen.' }),
        h('li', { text: 'Nur eigene Aufnahmen, ohne Personen und ohne Adresse. Aufnahmen vor der Schlüsselübergabe sind in Ordnung. In bewohnten Wohnungen vorher das Einverständnis der Kunden einholen.' })
      ])
    ]);
  }

  function cancelled() { var e = new Error('Abgebrochen.'); e.cancelled = true; return e; }
  function chooseRaw(accept, multiple, cb) {
    var inp = h('input', { type: 'file', accept: accept, multiple: multiple, style: 'position:fixed;left:-999px' });
    inp.addEventListener('change', function () { if (inp.files && inp.files.length) cb(inp.files); inp.remove(); });
    D.body.appendChild(inp);
    inp.click();
  }
  function extractVideo(file, count, maxW, onP, isC) {
    return new Promise(function (resolve, reject) {
      var v = h('video', { muted: true, playsinline: true, preload: 'auto', style: 'position:fixed;left:-9999px;top:0;width:2px;height:2px;opacity:0' });
      var url = URL.createObjectURL(file), out = [], i = 0, cv, ctx, w, hh, dur, done = false, tmo = 0;
      v.muted = true; v.playsInline = true;
      /* Abbrechen wirkt sofort, nicht erst nach dem nächsten Bild */
      var poll = setInterval(function () { if (isC()) end(cancelled()); }, 250);
      function end(err, res) {
        if (done) return;
        done = true; clearInterval(poll); clearTimeout(tmo);
        v.onseeked = v.onerror = v.onloadedmetadata = null;
        v.removeAttribute('src'); v.load(); v.remove(); URL.revokeObjectURL(url);
        if (err) reject(err); else resolve(res);
      }
      function wait(ms, text) { clearTimeout(tmo); tmo = setTimeout(function () { end(new Error(text)); }, ms); }
      var STUCK = 'Das Video lässt sich in diesem Browser nicht durchspulen. Bitte als MP4 (H.264) speichern oder einen anderen Browser verwenden.';
      v.onerror = function () { end(new Error('Dieses Video kann der Browser nicht öffnen. Bitte als MP4 speichern und nochmals versuchen.')); };
      v.onloadedmetadata = function () {
        dur = v.duration;
        if (!isFinite(dur) || dur <= 0 || !v.videoWidth) return end(new Error('Die Länge des Videos ist unbekannt. Bitte als MP4 speichern.'));
        w = Math.min(maxW, v.videoWidth); hh = Math.round(v.videoHeight * w / v.videoWidth);
        cv = D.createElement('canvas'); cv.width = w; cv.height = hh; ctx = cv.getContext('2d');
        next();
      };
      v.onseeked = grab;
      function grab() {
        if (done) return;
        /* Bild noch nicht da: auf die Daten warten (die Zeitgrenze läuft weiter) */
        if (v.readyState < 2) { v.addEventListener('loadeddata', grab, { once: true }); return; }
        ctx.drawImage(v, 0, 0, w, hh);
        cv.toBlob(function (b) {
          if (done) return;
          if (!b) return end(new Error('Ein Einzelbild konnte nicht erstellt werden. Bitte eine kleinere Breite wählen.'));
          out.push(b); i++; onP(i / count); next();
        }, 'image/jpeg', 0.82);
      }
      function next() {
        if (isC()) return end(cancelled());
        if (i >= count) return end(null, { blobs: out, width: w, height: hh });
        wait(8000, STUCK);
        v.currentTime = Math.max(0.001, count < 2 ? 0 : i * (dur - 0.08) / (count - 1));
      }
      D.body.appendChild(v);
      wait(20000, 'Das Video lässt sich nicht öffnen. Bitte als MP4 (H.264) speichern und nochmals versuchen.');
      v.src = url;
      v.load();
    });
  }
  function loadImage(file) {
    if (W.createImageBitmap) {
      return createImageBitmap(file, { imageOrientation: 'from-image' }).catch(function () { return createImageBitmap(file); }).catch(function () { return viaImg(file); });
    }
    return viaImg(file);
  }
  function viaImg(file) {
    return new Promise(function (resolve, reject) {
      var u = URL.createObjectURL(file), im = new Image();
      im.onload = function () { resolve(im); setTimeout(function () { URL.revokeObjectURL(u); }, 1000); };
      im.onerror = function () { URL.revokeObjectURL(u); reject(new Error('«' + file.name + '» kann der Browser nicht öffnen. iPhone-Fotos (HEIC) bitte als JPEG speichern.')); };
      im.src = u;
    });
  }
  function extractPhotos(files, maxW, onP, isC) {
    var list = [].slice.call(files).filter(function (f) { return /^image\//.test(f.type) || /\.(jpe?g|png|webp|heic)$/i.test(f.name); })
      .sort(function (a, b) { return a.name.localeCompare(b.name, 'de', { numeric: true }); });
    if (list.length < 2) return Promise.reject(new Error('Bitte mindestens zwei Fotos auswählen.'));
    if (list.length > 400) return Promise.reject(new Error('Höchstens 400 Fotos auf einmal.'));
    var out = [], w = 0, hh = 0, cv = D.createElement('canvas'), ctx = cv.getContext('2d');
    function one(i) {
      if (isC()) return Promise.reject(cancelled());
      if (i >= list.length) return Promise.resolve({ blobs: out, width: w, height: hh });
      return loadImage(list[i]).then(function (im) {
        var iw = im.width || im.naturalWidth, ih = im.height || im.naturalHeight;
        if (!w) { w = Math.min(maxW, iw); hh = Math.round(ih * w / iw); cv.width = w; cv.height = hh; }
        var k = Math.max(w / iw, hh / ih), dw = iw * k, dh = ih * k;
        ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, w, hh);
        ctx.drawImage(im, (w - dw) / 2, (hh - dh) / 2, dw, dh);
        if (im.close) im.close();
        return new Promise(function (r, j) {
          cv.toBlob(function (b) { if (b) r(b); else j(new Error('«' + list[i].name + '» konnte nicht verarbeitet werden. Bitte eine kleinere Breite wählen.')); }, 'image/jpeg', 0.85);
        });
      }).then(function (b) { out.push(b); onP((i + 1) / list.length); return one(i + 1); });
    }
    return one(0);
  }
  function uploadFrames(set, res, onP, isC) {
    var n = res.blobs.length, done = 0, next = 0, active = 0, failed = false;
    var up = guard(function (path, form) { return send(path, form); });
    return new Promise(function (resolve, reject) {
      function fail(e) { if (!failed) { failed = true; reject(e); } }
      function pump() {
        if (failed) return;
        if (isC()) return fail(cancelled());
        while (active < 4 && next < n) start(next++, 0);
        if (done === n) resolve();
      }
      function start(i, tries) {
        if (failed) return;
        if (isC()) return fail(cancelled());
        var f = new FormData();
        try { f.append('file', res.blobs[i], pad4(i) + '.jpg'); } catch (e) { return fail(new Error('Ein Einzelbild fehlt. Bitte nochmals versuchen.')); }
        active++;
        up('upload.php?action=frame&set=' + set + '&i=' + i, f).then(function () {
          active--; done++; onP(done / n); pump();
        }, function (e) {
          active--;
          if (failed) return;
          if (isC()) return fail(cancelled());
          if (tries < 2 && (e.offline || e.status >= 500)) setTimeout(function () { start(i, tries + 1); }, 900);
          else fail(e);
        });
      }
      pump();
    }).then(function () {
      return guard(function () { return api('upload.php?action=frames_done&set=' + set, { method: 'POST', json: { count: n, width: res.width, height: res.height, ext: 'jpg' } }); })();
    });
  }

  /* ---------- Angebot, Band, Projekte, Objekte ---------- */
  function buildAngebot(k) {
    var co = S.c[k], L = obj(co, 'leistungen');
    var topics = function () { return [['', '(kein Thema)']].concat(lines(co.kontakt && co.kontakt.themen).map(function (t) { return [t, t]; })); };
    return [
      grp('Text', null, [txt(L, 'kicker', 'Kleine Zeile'), area(L, 'titel', 'Titel', { rows: 2 }), area(L, 'text', 'Text')].concat(k === 'haustechnik' ? [
        /* Runde 36: Zeilen über die ganze Breite (site.js leistZeilen) oder die Karten von Runde 35 */
        pick(L, 'darstellung', 'Darstellung', [['', 'Zeilen über die ganze Breite, am PC folgt das Foto der Maus'], ['karten', 'Sechs Karten mit Foto']],
          { hint: 'Zeilen: Jede Leistung hat eine Leitung in der Farbe der eigenen Pläne. Am Handy steht das Foto in der Zeile.' })] : []).concat(k === 'immobilien' ? [
        pick(L, 'darstellung', 'Darstellung', [['', 'Liste'], ['verzeichnis', 'Verzeichnis nach Gruppen, daneben Foto oder Zeichnung'], ['karten', 'Karten nach Gruppen, mit Foto oder Zeichnung'], ['grundriss', 'Grundriss: jeder Raum ein Angebot']],
          { hint: 'Verzeichnis: grosse Titel nach «Gruppe», am PC zeigt der Titel unter der Maus sein Foto oder seine Zeichnung, am Handy eine ruhige Liste. Karten: Die Leistungen stehen nach «Gruppe», jede mit eigenem Foto oder, ohne Foto, mit einer Zeichnung, dem ersten Satz und «Mehr zu …» zur Unterseite. Am Handy wischt man durch die Karten. Der Grundriss braucht genau 6 Leistungen, sonst zeigt die Website die Liste. Die Reihenfolge gilt von links oben nach rechts unten.' })] : [])),
      listEd(L, 'liste', 'Leistungen', {
        item: 'Leistung', thumb: function (it) { return it.bild; },
        hint: k === 'haustechnik' ? 'Am Computer steht links ein grosses Foto (Hochformat 4:5), rechts pro Leistung Titel, Text (zwei Sätze) und «Mehr zu …», wenn es die Unterseite gibt. Am Handy wischt man durch die Leistungen, dort steht nur der erste Satz. «Anfrage stellen» steht einmal am Schluss. Ohne Foto (Planung) stehen die Planblätter da.'
          : 'Jede Leistung ist eine Karte. Mit der Darstellung «Karten» zählen Gruppe, Foto oder Zeichnung und Unterseite; ohne eingeschaltete Unterseite öffnet der Button das Formular mit dem passenden Thema. Nur eigene Fotos, keine KI-Bilder.',
        make: function () { return { icon: 'service', titel: '', text: '', thema: '', bild: '', alt: '', bildtext: '', hinweis: '', film: '', filmHinweis: '' }; },
        fields: function (it, i, re) {
          return [pick(it, 'icon', 'Symbol', ICONS), txt(it, 'titel', 'Titel'), area(it, 'text', 'Text'),
            pick(it, 'thema', 'Thema im Formular', topics(), { hint: 'Die Themen stehen unter «Kontakt».' }),
            media(it, 'bild', 'Bild (freiwillig)', 'image', { on: re }),
            txt(it, 'alt', 'Bildbeschrieb', { hint: 'Was auf dem Bild zu sehen ist. Für Suchmaschinen und Screenreader.' })].concat(k === 'immobilien' ? [
            /* Runde 35: Karten (site.js angebotKarten) */
            txt(it, 'gruppe', 'Gruppe (Karten)', { ph: 'z.B. Für Eigentümer', hint: 'Nur mit der Darstellung «Karten». Leistungen mit derselben Gruppe stehen zusammen, die Gruppen in der Reihenfolge, in der sie zuerst vorkommen.' }),
            pick(it, 'zeichnung', 'Zeichnung ohne Foto (Karten)', [['', 'Parzelle mit Bestand'], ['umbau', 'Grundriss mit Abbruch und Neu'], ['bewertung', 'Haus mit Kriterien der Einschätzung']],
              { hint: 'Steht nur, wenn kein Bild gewählt ist, mit dem Hinweis «Zeichnung, Beispiel».' }),
            pick(it, 'seite', 'Unterseite (Karten)', [['', '(nach dem Titel)']].concat((Array.isArray(co.seiten) ? co.seiten : []).filter(function (q) { return q && q.slug && (q.typ || 'leistung') === 'leistung'; }).map(function (q) { return [q.slug, q.titel || q.slug]; })),
              { hint: '«Mehr zu …» führt auf diese Unterseite, wenn sie eingeschaltet ist. Sonst steht «Anfrage stellen».' }),
            txt(it, 'bildtext', 'Zeile im Foto', { ph: 'z.B. Klingnau, Zimmer', hint: 'Kurz, steht klein unten links im Foto. Leer lassen, wenn keine Zeile gewünscht ist.' }),
            txt(it, 'fokus', 'Bildausschnitt', { ph: 'z.B. 50% 50%', spell: false, hint: 'Die Karten zeigen das Foto im Format 4:3. Welcher Teil sichtbar bleibt: zuerst waagrecht (0% links, 100% rechts), dann senkrecht (0% oben, 100% unten). Leer = Mitte.' })] : []).concat(k === 'haustechnik' ? [
            txt(it, 'bildtext', 'Zeile im Foto', { ph: 'z.B. Lüftungsverteiler im Rohbau', hint: 'Kurz, steht klein unten links im Foto, nur am Computer. Leer lassen, wenn keine Zeile gewünscht ist.' }),
            txt(it, 'fokus', 'Bildausschnitt', { ph: 'z.B. 30% 50%', spell: false, hint: 'Querformate werden im Hochformat 4:5 gezeigt. Welcher Teil sichtbar bleibt: zuerst waagrecht (0% links, 100% rechts), dann senkrecht (0% oben, 100% unten). Leer = Mitte.' })] : []).concat([
            txt(it, 'hinweis', 'Hinweis im Bild', { ph: k === 'immobilien' ? 'Foto' : 'z.B. Visualisierung', hint: k === 'immobilien' ? 'Bei eigenen Fotos «Foto». Bilder, die mit KI erstellt wurden, gehören nicht in die Karten.' : 'Bei Bildern, die mit KI erstellt wurden, «Visualisierung» eintragen. Bei eigenen Fotos leer lassen.' }),
            media(it, 'film', 'Film (MP4)', 'video', { maxMb: 30, path: true, none: 'Kein Film', hint: 'Optional, nur mit Bild. Läuft ohne Ton in Schleife, sobald die Karte zu sehen ist. MP4 (H.264), höchstens 30 MB, gleicher Ausschnitt wie das Bild.' }),
            txt(it, 'filmHinweis', 'Hinweis zum Film', { ph: 'Visualisierung', hint: 'Steht im Bild, solange der Film läuft. Leer: «Visualisierung».' })]);
        }
      })
    ].concat(k === 'immobilien' ? [
      /* Runde 34: Blicke in die Wohnung (site.js grundriss(), leistungen.ansichten) */
      listEd(L, 'ansichten', 'Blicke in die Wohnung', {
        item: 'Blick', max: 3, thumb: function (it) { return it.bild; },
        hint: 'Nur mit der Darstellung «Grundriss». Höchstens drei, je Raum einer. Im Plan steht ein kleiner Kegel, das Bild erscheint gross neben dem Plan. Unter den Bildern steht «Beispielwohnung, Bilder mit KI erstellt».',
        title: function (it) { var r = GR_RAEUME[+it.raum]; return r ? r[1] : ''; },
        make: function () { return { raum: 0, bild: '', bildHoch: '', alt: '', hinweis: 'Visualisierung' }; },
        fields: function (it, i, re) {
          return [pick(it, 'raum', 'Raum im Plan', GR_RAEUME, { on: function () { it.raum = parseInt(it.raum, 10) || 0; }, hint: 'Der Kegel steht in diesem Raum. Wählt man den Raum, erscheint das Bild.' }),
            media(it, 'bild', 'Bild quer', 'image', { on: re, hint: 'Querformat 3:2, mindestens 1200 px breit.' }),
            media(it, 'bildHoch', 'Bild hoch (Handy)', 'image', { hint: 'Hochformat 4:5. Leer: das Bild quer.' }),
            txt(it, 'alt', 'Bildbeschrieb', { hint: 'Was auf dem Bild zu sehen ist. Für Suchmaschinen und Screenreader.' }),
            txt(it, 'hinweis', 'Hinweis im Bild', { ph: 'Visualisierung', hint: 'Bilder, die mit KI erstellt wurden, tragen immer «Visualisierung».' })];
        }
      }),
      /* Runde 34: Grundriss in 3D (site.js grundriss(), leistungen.modell) */
      (function () {
        var M = obj(L, 'modell');
        return grp('Grundriss in 3D', 'Nur mit der Darstellung «Grundriss». Unter dem Plan stehen dann zwei Knöpfe «Plan» und «3D»; «3D» zeigt dieselbe Wohnung als Modell im gleichen Rahmen. Ohne Bild gibt es nur den Plan.', [
          media(M, 'bild', 'Modell (Bild)', 'image', { hint: 'Querformat 3:2 auf weissem Grund, mindestens 1600 px breit. Endet der Name auf -1600.webp, nimmt die Website auch -960.webp und -2400.webp mit demselben Namen.' }),
          txt(M, 'alt', 'Bildbeschrieb', { hint: 'Was auf dem Bild zu sehen ist. Für Suchmaschinen und Screenreader.' }),
          txt(M, 'text', 'Zeile unter dem Modell', { ph: 'Dieselbe Wohnung als Modell', hint: 'Steht unter dem Bild, solange «3D» gewählt ist.' }),
          txt(M, 'hinweis', 'Hinweis im Bild', { ph: 'Visualisierung', hint: 'Gerechnete Bilder und Bilder, die mit KI erstellt wurden, tragen immer «Visualisierung».' })]);
      })()] : []);
  }
  /* Räume des Grundrisses (wie GR_RAUM in site.js, gleiche Reihenfolge) */
  var GR_RAEUME = [['0', 'Wohnen/Essen'], ['1', 'Küche'], ['2', 'Zimmer oben rechts'], ['3', 'Korridor'], ['4', 'Bad'], ['5', 'Zimmer unten rechts']];
  function buildBand(k) {
    var b = obj(S.c[k], 'band');
    return [aktiv(b), grp(null, k === 'haustechnik' ? 'Auffälliger Streifen mit der Telefonnummer für Störungen.' : 'Auffälliger Streifen mit einem Hinweis und einem Button.', [
      txt(b, 'kicker', 'Kleine Zeile'), area(b, 'titel', 'Titel', { rows: 2 }), area(b, 'text', 'Text'), txt(b, 'button', 'Button'),
      pick(b, 'ziel', 'Der Button', [['telefon', 'ruft an (Telefonnummer der Firma)'], ['kontakt', 'führt zum Kontaktformular']])
    ].concat(k === 'haustechnik' ? [sw(b, 'imMenu', 'Im Menü oben zeigen', { def: true, hint: 'Der Störungsdienst steht schon rechts im Kopf. Ausgeschaltet fehlt der Punkt im Menü, der Streifen bleibt.' }),
      txt(b, 'menu', 'Name im Menü', { ph: 'Service', hint: 'Führt am Computer im Menü oben zu diesem Streifen. Leer: «Service».' })] : [pick(b, 'thema', 'Thema im Formular', [['', '(kein Thema)']].concat(lines(S.c[k].kontakt && S.c[k].kontakt.themen).map(function (t) { return [t, t]; })),
      { hint: 'Führt der Button zum Kontaktformular, ist dort dieses Thema schon gewählt.' }),
      pick(b, 'zeichnung', 'Zeichnung', [['', 'keine'], ['situationsplan', 'Situationsplan (Beispiel), zeichnet sich beim Scrollen']], { redo: true })]))];
  }
  function buildProjekte(k) {
    var P = obj(S.c[k], 'projekte');
    return [aktiv(P), grp('Text', null, [txt(P, 'kicker', 'Kleine Zeile'), area(P, 'titel', 'Titel', { rows: 2 }), area(P, 'text', 'Text'),
        k === 'haustechnik' ? txt(P, 'menu', 'Name im Menü', { ph: 'z.B. Projekte', hint: 'Steht im Menü oben. Leer: «Ausführung». Am Computer muss das Menü in eine Zeile passen, darum kurz.' }) : null]),
      listEd(P, 'liste', 'Fotos', {
        item: 'Foto', open: false, thumb: function (it) { return it.bild; },
        hint: (k === 'haustechnik' ? 'Die Fotos stehen in einer Reihe zum Wischen (Handy) oder Ziehen mit der Maus (Computer), Hochformat 3:4. ' : '') +
          'Nur eigene Fotos, ohne Personen und ohne Adresse. Fotos vor der Schlüsselübergabe sind in Ordnung, bei Bädern in bewohnten Wohnungen vorher das Einverständnis der Kunden einholen. Der Titel ist auch der Text für Suchmaschinen und Screenreader.',
        make: function () { return k === 'haustechnik' ? { bild: '', titel: '', film: '', filmHinweis: '', filmBild: '' } : { bild: '', titel: '' }; },
        fields: function (it, i, re) {
          return [media(it, 'bild', 'Foto', 'image', { on: re }), txt(it, 'titel', 'Titel', k === 'haustechnik' ? { hint: 'Steht unter dem Foto. Sagen, was zu sehen ist, z.B. «Waschtisch mit Lichtband».' } : {})].concat(k === 'haustechnik' ? [
            media(it, 'film', 'Film (MP4)', 'video', { maxMb: 30, path: true, none: 'Kein Film', hint: 'Optional. Läuft einmal ohne Ton, sobald das Foto zur Hälfte zu sehen ist, danach steht wieder das Foto. MP4 (H.264), 4 bis 6 Sekunden, höchstens 1.5 MB, gleicher Ausschnitt wie das Foto (Hochformat 3:4).' }),
            txt(it, 'filmHinweis', 'Hinweis zum Film', { ph: 'Visualisierung', hint: 'Steht unter dem Foto, solange der Film läuft. Leer: «Visualisierung». Sonst steht dort «Foto».' }),
            media(it, 'filmBild', 'Startbild des Films', 'image', { path: true, none: 'Kein Startbild, bis zum Film steht das Foto', hint: 'Optional, nur mit Film. Das erste Bild des Films (z.B. Licht aus). Es steht schon da, wenn man zum Abschnitt kommt, und trägt den Hinweis zum Film. So springt das Bild nicht, wenn der Film beginnt.' }),
            /* Runde 35: Angaben für echte Referenzen, erscheinen nur, wenn sie ausgefüllt sind */
            grp('Angaben zur Referenz', 'Optional. Stehen klein unter dem Titel, nur was ausgefüllt ist. Nur eintragen, was stimmt und was die Kunden erlauben, keine Adresse und keine Namen.', [
              h('div', { class: 'row2 row2--even' }, [txt(it, 'ort', 'Ort', { ph: 'z.B. Spreitenbach' }), txt(it, 'jahr', 'Jahr', { ph: 'z.B. 2025' })]),
              txt(it, 'art', 'Art', { ph: 'z.B. Badumbau im Mehrfamilienhaus', list: ['Neubau', 'Umbau', 'Badumbau', 'Sanierung', 'Reparatur'] }),
              txt(it, 'umfang', 'Umfang', { ph: 'z.B. 2 Bäder, 1 Küche' }),
              txt(it, 'gewerke', 'Gewerke', { ph: 'z.B. Sanitär, Lüftung' })])] : []);
        }
      })];
  }
  function buildObjekte(k) {
    var O = obj(S.c[k], 'objekte');
    return [aktiv(O), grp('Text', null, [txt(O, 'kicker', 'Kleine Zeile'), area(O, 'titel', 'Titel', { rows: 2 }), area(O, 'text', 'Text')]),
      listEd(O, 'liste', 'Objekte', {
        item: 'Objekt', thumb: function (it) { return it.bild; },
        empty: 'Zurzeit keine Objekte. Die Website zeigt dann den Text unten.',
        make: function () { return { titel: '', art: 'Eigentumswohnung', status: 'Verfügbar', ort: '', zimmer: '', flaeche: '', preis: '', bezug: '', bild: '', video: '', text: '', dokument: '', hinweis: '' }; },
        fields: function (it, i, re) {
          return [
            txt(it, 'titel', 'Titel', { ph: 'z.B. 4.5-Zimmer-Wohnung mit Gartensitzplatz' }),
            h('div', { class: 'row2 row2--even' }, [
              txt(it, 'art', 'Art', { list: ['Eigentumswohnung', 'Mietwohnung', 'Einfamilienhaus', 'Doppeleinfamilienhaus', 'Reiheneinfamilienhaus', 'Mehrfamilienhaus', 'Grundstück', 'Gewerbe'] }),
              txt(it, 'status', 'Status', { list: ['Verfügbar', 'Reserviert', 'Verkauft', 'Vermietet', 'In Planung', 'Im Bau'] })]),
            txt(it, 'ort', 'Ort', { ph: 'z.B. 8957 Spreitenbach' }),
            h('div', { class: 'row2 row2--even' }, [txt(it, 'zimmer', 'Zimmer', { ph: 'z.B. 4.5' }), txt(it, 'flaeche', 'Fläche', { ph: 'z.B. 112 m²' })]),
            h('div', { class: 'row2 row2--even' }, [txt(it, 'preis', 'Preis', { ph: 'z.B. CHF 1 150 000' }), txt(it, 'bezug', 'Bezug', { ph: 'z.B. ab Sommer 2027' })]),
            area(it, 'text', 'Beschreibung'),
            media(it, 'bild', 'Bild', 'image', { on: re }),
            media(it, 'video', 'Video (optional)', 'video', { hint: 'Zum Beispiel ein Rundgang. MP4, ohne Ton.' }),
            txt(it, 'hinweis', 'Hinweis auf dem Bild', { ph: 'z.B. Visualisierung', hint: 'Bei Renderings oder KI-Bildern «Visualisierung» eintragen.' }),
            media(it, 'dokument', 'Dokumentation (PDF)', 'pdf')
          ];
        }
      }),
      grp('Wenn keine Objekte ausgeschrieben sind', null, [sw(O, 'leerZeigen', 'Abschnitt trotzdem zeigen', { def: false, hint: 'Aus: Ohne Objekte verschwindet der Abschnitt samt Menüpunkt, damit kein leerer Kasten auf der Seite steht.' }), txt(O, 'leerTitel', 'Titel'), area(O, 'leerText', 'Text')])];
  }
  /* Referenzen Immobilien: gleiche Darstellung wie die Projektfotos der Haustechnik, dazu Bildbeschrieb und Hinweis im Bild.
     «gross» (grosse Fassung für die Grossansicht) gilt nur, solange das Bild nicht ausgetauscht wird. */
  function buildReferenzen(k) {
    var P = obj(S.c[k], 'projekte');
    return [aktiv(P), grp('Text', null, [txt(P, 'kicker', 'Kleine Zeile'), area(P, 'titel', 'Titel', { rows: 2 }),
      area(P, 'text', 'Text', { hint: 'Eine Zeile pro Projekt ergibt eine Liste, z.B. «Würenlingen · Mehrfamilienhaus · fertig 2024 · verkauft».' }),
      txt(P, 'hinweis', 'Hinweis zu den Bildern', { hint: 'Kleine Zeile unter dem Text, z.B. dass alle Fotos eigene sind.' })]),
      grp('Darstellung', null, [pick(P, 'format', 'Format der Fotos', [['', 'Hochformat (3:4)'], ['quer', 'Querformat (3:2)']], { redo: true })]),
      listEd(P, 'gruppen', 'Projekte', {
        item: 'Projekt', open: false, num: true,
        hint: 'Vor dem ersten Foto eines Projekts steht eine Karte mit Nummer, Ort und Eckdaten. Ein Foto gehört zum Projekt, wenn sein Titel mit dem Namen beginnt, z.B. «Würenlingen · Küche».',
        title: function (it) { return val(it.name).trim(); },
        make: function () { return { name: '', fakten: '' }; },
        fields: function (it) {
          /* Runde 35: Eckdaten als Text (« · » getrennt) oder als Liste aus Name und Wert; die Website nimmt beides */
          if (Array.isArray(it.fakten)) return [txt(it, 'name', 'Name', { ph: 'z.B. Würenlingen' }),
            listEd(it, 'fakten', 'Eckdaten', {
              item: 'Angabe', open: true, hint: 'Art, Fertig und Stand stehen im Stempel auf dem ersten Foto, alles andere (z.B. Bauzeit) als kleine Zeile darüber.',
              title: function (x) { return (val(x.name).trim() ? val(x.name).trim() + ': ' : '') + val(x.wert).trim(); },
              make: function () { return { name: '', wert: '' }; },
              fields: function (x) { return [txt(x, 'name', 'Name', { list: ['Art', 'Bauzeit', 'Fertig', 'Stand'], ph: 'z.B. Fertig' }), txt(x, 'wert', 'Wert', { ph: 'z.B. 2024' })]; }
            })];
          return [txt(it, 'name', 'Name', { ph: 'z.B. Würenlingen' }),
            txt(it, 'fakten', 'Eckdaten', { ph: 'z.B. Mehrfamilienhaus · Bauzeit 12 Monate ab Bodenplatte · fertig 2024 · verkauft', hint: 'Mit « · » getrennt: zuerst die Art, «fertig 2024» kommt unter Fertig, «Bauzeit …» als kleine Zeile, die letzte Angabe unter Stand.' })];
        }
      }),
      listEd(P, 'liste', 'Bilder', {
        item: 'Bild', open: false, thumb: function (it) { return it.bild; },
        hint: 'Nur eigene Bauten. Keine Gesichter, keine Autokennzeichen, keine fremden Logos. Ortsnamen erst nach Freigabe.',
        make: function () { return { bild: '', titel: '', alt: '', hinweis: '' }; },
        fields: function (it, i, re) {
          return [media(it, 'bild', 'Bild', 'image', { on: re }), txt(it, 'titel', 'Titel', { ph: 'z.B. Mehrfamilienhaus, Neubau' }),
            txt(it, 'alt', 'Bildbeschrieb', { hint: 'Was auf dem Bild zu sehen ist. Für Suchmaschinen und Screenreader.' }),
            txt(it, 'hinweis', 'Hinweis im Bild', { list: ['Visualisierung auf Basis eigener Fotos'], hint: 'Eigene Fotos: leer lassen. Mit KI bearbeitete Bilder: «Visualisierung auf Basis eigener Fotos».' })];
        }
      })];
  }
  /* Bauablauf in Fotos: nummerierte Schritte mit Foto, Titel, Datum und einem Satz (steht nach den Referenzen) */
  function buildBauschritte(k) {
    var B = obj(S.c[k], 'bauablauf');
    return [aktiv(B), sw(B, 'aufStart', 'Auf der Startseite', { def: true, hint: 'Aus: Die Bauschritte stehen nicht auf der Startseite, weil der Zeitraffer und «Vom Plan zum Haus» den Bau dort schon zeigen.' }), grp('Text', null, [txt(B, 'kicker', 'Kleine Zeile', { ph: 'z.B. Bauablauf Würenlingen' }), area(B, 'titel', 'Titel', { rows: 2 }), area(B, 'text', 'Text')]),
      listEd(B, 'liste', 'Schritte', {
        item: 'Schritt', open: false, num: true, thumb: function (it) { return it.bild; },
        hint: 'In der Reihenfolge des Baus, die Nummern setzt die Website. Am besten Fotos im Querformat 4:3. Nur eigene Fotos, keine Gesichter, keine Autokennzeichen, keine fremden Logos und keine Schilder der Adera Partner GmbH.',
        make: function () { return { bild: '', titel: '', datum: '', text: '', alt: '', hinweis: '' }; },
        fields: function (it, i, re) {
          return [media(it, 'bild', 'Foto', 'image', { on: re }), txt(it, 'titel', 'Titel', { ph: 'z.B. Rohbau' }),
            txt(it, 'datum', 'Datum', { ph: 'z.B. Februar 2024', hint: 'Nur wenn bekannt. Sonst leer lassen.' }),
            area(it, 'text', 'Text', { rows: 2, hint: 'Ein kurzer Satz.' }),
            txt(it, 'alt', 'Bildbeschrieb', { hint: 'Was auf dem Foto zu sehen ist. Für Suchmaschinen und Screenreader.' }),
            txt(it, 'hinweis', 'Hinweis im Bild', { list: ['Visualisierung auf Basis eigener Fotos'], hint: 'Eigene Fotos: leer lassen. Mit KI bearbeitete Bilder: «Visualisierung auf Basis eigener Fotos».' }),
            sw(it, 'aufStart', 'Auf der Startseite', { def: true, hint: 'Auf der Startseite stehen nur einige Schritte (am besten 3 oder 6), die ganze Folge steht auf der Unterseite des Projekts.' })];
        }
      })];
  }
  function buildRohbau(k) {
    var R = obj(S.c[k], 'rohbau');
    return [aktiv(R), grp('Text', null, [txt(R, 'kicker', 'Kleine Zeile'), area(R, 'titel', 'Titel', { rows: 2 }), area(R, 'text', 'Text')]),
      listEd(R, 'liste', 'Fotos', {
        item: 'Foto', open: false, thumb: function (it) { return it.bild; },
        hint: 'Nur eigene Fotos von der Baustelle, ohne Personen, fremde Logos und Autokennzeichen. Am PC fahren die Fotos beim Scrollen seitwärts, am Handy wischt man.',
        title: function (it) { return val(it.titel).trim(); },
        make: function () { return { bild: '', format: 'hoch', titel: '', text: '', alt: '', hinweis: '' }; },
        fields: function (it, i, re) {
          return [media(it, 'bild', 'Foto', 'image', { on: re }),
            pick(it, 'format', 'Format', [['hoch', 'Hochformat'], ['quer', 'Querformat']]),
            txt(it, 'titel', 'Titel', { ph: 'z.B. Lüftung in der Decke' }), area(it, 'text', 'Text', { rows: 2 }),
            txt(it, 'alt', 'Bildbeschreibung', { ph: 'z.B. Leitungen in der Decke vor dem Betonieren' }),
            txt(it, 'hinweis', 'Hinweis im Bild', { ph: 'z.B. Visualisierung', hint: 'Bei Bildern, die mit KI bearbeitet wurden, «Visualisierung» eintragen. Bei eigenen Fotos leer lassen.' })];
        }
      })];
  }
  function buildWand(k) {
    var Wd = obj(S.c[k], 'wand');
    return [aktiv(Wd), grp('Text', 'Foto und Zeichnung der Leitungen gehören fest zusammen. Sie lassen sich hier nicht austauschen.', [
      txt(Wd, 'kicker', 'Kleine Zeile'), area(Wd, 'titel', 'Titel', { rows: 2 }), area(Wd, 'text', 'Text'),
      txt(Wd, 'knopf', 'Knopf', { ph: 'Wand öffnen' }), txt(Wd, 'knopfZu', 'Knopf, wenn die Wand offen ist', { ph: 'Wand schliessen' }),
      txt(Wd, 'alt', 'Bildbeschreibung', { hint: 'Was auf dem Foto zu sehen ist. Für Suchmaschinen und Screenreader.' }),
      txt(Wd, 'hinweis', 'Hinweis unter dem Bild', { ph: 'Zeichnung: Beispiel, schematisch.', hint: 'Gilt für die Zeichnung. Mit dem Rohbau in der Lupe steht der Hinweis zum Rohbau.' })]),
      grp('Rohbau in der Lupe', 'Statt der gezeichneten Leitungen zeigt die Lupe dasselbe Bad im Rohbau: Vorwand mit WC-Element, Kalt- und Warmwasser und Abwasser. Das Bild ist eine Visualisierung auf Basis des eigenen Fotos und liegt genau darüber, darum lässt es sich nicht austauschen.', [
        sw(Wd, 'rohbau', 'Rohbau statt Zeichnung zeigen', { def: false }),
        txt(Wd, 'rohbauTag', 'Hinweis im Bild', { ph: 'In der Lupe: Visualisierung', hint: 'Steht oben rechts im Bild. Bitte nicht leer lassen (KI-Bild).' }),
        txt(Wd, 'rohbauHinweis', 'Hinweis unter dem Bild', { ph: 'In der Lupe: Visualisierung auf Basis eigener Fotos.' }),
        area(Wd, 'rohbauTeile', 'Teile in der Wand', { rows: 5, ph: 'WC-Element mit Spülkasten\nAnschlüsse für den Waschtisch\nKalt- und Warmwasser, Abwasser\nUnterputz-Armatur der Dusche\nDuschrinne und Abdichtung',
          hint: 'Eine Zeile pro Stelle, in dieser Reihenfolge. Die Stellen im Bild sind fest; ein Klick auf einen Namen führt die Lupe hin. Leer: die Namen aus dem Beispiel.' })])];
  }
  /* Runde 35: Kameraflug beim Scrollen (site.js rundgang() und initRundgang()). Neue Filme rechnet Claude mit
     werkzeuge/rundgang/filme.py: kurze Abstände der Schlüsselbilder und ohne B-Frames, sonst ruckelt das Spulen. */
  function buildRundgang(k, feld, info) {
    var R = obj(S.c[k], feld);
    arr(R, 'schritte');
    return [aktiv(R, 'Ohne Film erscheint der Abschnitt nicht. Ausgeschaltet bleibt alles gespeichert.'),
      /* Runde 36: nur auf einer Unterseite zeigen (dort im Feld «Kameraflug» wählen) */
      sw(R, 'aufStart', 'Auf der Startseite zeigen', { def: true, hint: 'Aus: Der Flug erscheint nur auf der Unterseite, die ihn unter «Kameraflug» gewählt hat. Auf der Startseite höchstens vier Flüge.' +
        (k === 'haustechnik' && ['flug', 'flugBad', 'flugHeizung'].indexOf(feld) > -1 ? ' Ist die Fotoseite eingeschaltet, gilt dort der Schalter «Auf der Fotoseite zeigen» unter «Fotoseite».' : '') }),   /* Runde 40 */
      grp('Text', info, [
        txt(R, 'kicker', 'Kleine Zeile'), area(R, 'titel', 'Titel', { rows: 2 }), area(R, 'text', 'Text'),
        txt(R, 'alt', 'Beschreibung des Films', { hint: 'Was im Film zu sehen ist. Für Suchmaschinen und Screenreader.' }),
        txt(R, 'hinweis', 'Hinweis im Bild', { list: ['Visualisierung auf Basis eigener Fotos', 'Visualisierung'], ph: 'Visualisierung auf Basis eigener Fotos', hint: 'Steht oben rechts im Bild. Für Filme, die mit KI gerechnet sind, Pflicht. Leer: «Visualisierung auf Basis eigener Fotos».' })]),
      listEd(R, 'schritte', 'Schritte', {
        item: 'Schritt', num: true, max: 8, hint: 'Erscheinen beim Scrollen nacheinander. «Bei» sagt, wo im Film der Schritt beginnt: 0 ist der Anfang, 100 der Schluss.',
        title: function (it) { return val(it.titel).trim(); },
        make: function () { return { titel: '', text: '', bei: '' }; },
        fields: function (it) { return [txt(it, 'titel', 'Titel'), area(it, 'text', 'Text', { rows: 2, hint: 'Ein kurzer Satz.' }),
          txt(it, 'bei', 'Bei (Prozent des Films)', { ph: 'z.B. 40', hint: 'Leer: gleichmässig verteilt.' })]; }
      }),
      grp('Film und Bilder', 'MP4 (H.264) ohne Ton. Das erste Bild steht, bis der Film geladen ist, das letzte bei «Bewegung reduzieren» und «Datensparen». Damit das Spulen ruckelfrei geht, braucht der Film kurze Abstände der Schlüsselbilder: neue Filme am besten über «An Claude» einbauen lassen.', [
        pick(R, 'format', 'Format', [['quer', 'Quer (16:9), über den ganzen Bildschirm; am Handy der Film fürs Handy (9:16) über den ganzen Bildschirm'], ['hoch', 'Hoch (9:16), am PC im Rahmen neben den Schritten']], { redo: true }),
        media(R, 'film', 'Film (Computer)', 'video', { maxMb: 30, path: true, none: 'Kein Film, der Abschnitt erscheint nicht' }),
        media(R, 'filmHandy', 'Film (Handy)', 'video', { maxMb: 30, path: true, none: 'Kein eigener Film fürs Handy, dort läuft der Film für den Computer',
          hint: R.format === 'hoch' ? 'Hochformat 9:16, über den ganzen Bildschirm.' : 'Hochformat 9:16 über den ganzen Bildschirm, oder mit «Am Handy im Rahmen 4:5» ein Ausschnitt 4:5.' }),
        R.format === 'hoch' ? null : sw(R, 'handyRahmen', 'Am Handy im Rahmen 4:5', { def: false, hint: 'Der Film fürs Handy ist dann ein Ausschnitt 4:5 (kleinere Datei). Ohne Film fürs Handy steht der Film für den Computer im Rahmen 4:5.' }),
        media(R, 'bild', 'Erstes Bild (Computer)', 'image', { path: true }),
        media(R, 'bildHandy', 'Erstes Bild (Handy)', 'image', { path: true }),
        media(R, 'bildEnde', 'Letztes Bild (Computer)', 'image', { path: true }),
        media(R, 'bildEndeHandy', 'Letztes Bild (Handy)', 'image', { path: true }),
        txt(R, 'laenge', 'Länge beim Scrollen (Bildschirme)', { ph: '4', hint: 'Wie viele Bildschirmhöhen man scrollt, bis der Film fertig ist (2 bis 12). Etwa eine pro 2 bis 3 Sekunden Film.' }),
        R.format === 'hoch' ? null : txt(R, 'fokusHandy', 'Ausschnitt am Handy', { ph: '50% 50%', hint: 'Nur wenn der Film für den Computer am Handy im Rahmen 4:5 steht: welcher Teil sichtbar ist (waagrecht, senkrecht).' })])];
  }
  /* «Vom Plan zum Haus»: Das Modell ist gezeichnet (Beispiel) und hat genau sechs Schritte. Änderbar sind die Texte und das
     Foto am Schluss. Die Kamera im Modell endet dort, wo das Foto in Würenlingen aufgenommen wurde. */
  function buildPlanhaus(k) {
    var P = obj(S.c[k], 'planhaus');
    return [aktiv(P), grp('Text', 'Das Modell ist ein gezeichnetes Beispiel und lässt sich hier nicht ändern. Beim Scrollen läuft es vom Grundstück bis zum fertigen Haus, am Schluss erscheint das Foto.', [
      txt(P, 'kicker', 'Kleine Zeile'), area(P, 'titel', 'Titel', { rows: 2 }), area(P, 'text', 'Text'),
      txt(P, 'hinweis', 'Hinweis im Bild', { ph: 'Modell: Beispiel, nicht massstäblich.', hint: 'Steht oben rechts über dem Modell. Bitte nicht leer lassen: Das Modell zeigt kein echtes Projekt.' })]),
      listEd(P, 'stufen', 'Sechs Schritte', {
        item: 'Schritt', fixed: true, num: true, hint: 'Jeder Schritt gehört zu einem Bild im Modell: Grundstück, Projektentwicklung, Bewilligung, Bau, fertig, verkauft. Titel und Text stehen beim Scrollen unten im Bild.',
        title: function (it) { return val(it.titel).trim(); },
        fields: function (it) { return [txt(it, 'titel', 'Titel'), area(it, 'text', 'Text', { rows: 2, hint: 'Ein bis zwei kurze Sätze.' })]; }
      }),
      grp('Foto am Schluss', 'Ein eigenes Foto des fertigen Hauses. Die Kamera im Modell passt zum Foto aus Würenlingen; mit einem anderen Foto blendet das Modell einfach über.', [
        media(P, 'foto', 'Foto', 'image'),
        txt(P, 'fotoAlt', 'Bildbeschreibung', { hint: 'Was auf dem Foto zu sehen ist. Für Suchmaschinen und Screenreader.' }),
        txt(P, 'fotoText', 'Zeile im Foto', { ph: 'Würenlingen · Mehrfamilienhaus · fertig 2024 · verkauft' }),
        txt(P, 'fotoHinweis', 'Hinweis im Foto', { list: ['Foto', 'Visualisierung auf Basis eigener Fotos'], hint: 'Eigene Fotos: «Foto». Mit KI bearbeitete Bilder: «Visualisierung auf Basis eigener Fotos».' }),
        txt(P, 'knopf', 'Knopf beim letzten Schritt', { ph: 'Kontakt aufnehmen' })])];
  }
  /* === Runde 38 Immobilien: Variante «Vollbild» (site.js vbIm…, assets/css/vollbild-immobilien.css) ===
     Eigene Fotos über die ganze Breite, wenig Text. Leere Felder nehmen den bisherigen Inhalt. */
  function buildImVollbild(k) {
    var V = obj(S.c[k], 'vollbild'), St = obj(V, 'start'), R = obj(V, 'referenzen'), Z = obj(V, 'zahlen'), T = obj(V, 'zeitraffer'), A = obj(V, 'angebot'), K = obj(V, 'kontakt');
    arr(R, 'bilder'); arr(A, 'liste');
    var c = S.c[k], P = c.projekte || {}, Ls = (c.leistungen && Array.isArray(c.leistungen.liste)) ? c.leistungen.liste : [];
    var orte = (Array.isArray(P.gruppen) ? P.gruppen : []).map(function (g) { return val(g && g.name).trim(); }).filter(Boolean);
    var HW = ['Foto', 'Visualisierung auf Basis eigener Fotos'];
    var fokusHint = 'Welcher Teil des Fotos sichtbar bleibt (waagrecht, senkrecht), z.B. 50% 40%. Leer: die Mitte.';
    return [sw(V, 'aktiv', 'Variante «Vollbild» zeigen', { main: true, def: false, hint: 'Ein: Die Startseite zeigt grosse eigene Fotos über die ganze Breite und wenig Text. Aus: die bisherige Startseite. Die Unterseiten bleiben gleich.' }),
      grp('Start', 'Der Abendfilm über die ganze Fläche. Titel und Knöpfe stehen unter «Startbereich».', [
        txt(St, 'text', 'Zeile unter dem Titel', { max: 70, ph: 'Ankauf, Neubau, Sanierung, Verkauf und Vermietung.', hint: 'Ein kurzer Satz. Leer: kein Text unter dem Titel.' })]),
      grp('Referenzen', 'Pro Projekt ein grosses Foto, darauf der Ort, die Eckdaten und «Mehr zu …». Die übrigen Fotos des Projekts (unter «Referenzen», Titel beginnt mit dem Ort) stehen als Reihe darunter. Ein grosses Foto kann einen Film haben, der in Schleife läuft.', [
        txt(R, 'titel', 'Titel', { ph: val(P.titel) || 'Gebaut und verkauft.', hint: 'Leer: der Titel unter «Referenzen».' }),
        listEd(R, 'bilder', 'Grosse Fotos', {
          item: 'Foto', max: 8, thumb: function (it) { return it.bild; }, title: function (it) { return val(it.name).trim(); },
          hint: 'Ohne Eintrag steht das erste Foto des Projekts. Nur eigene Fotos, keine Gesichter, keine Autokennzeichen, keine fremden Logos.',
          make: function () { return { name: '', bild: '', alt: '', hinweis: 'Foto', fokus: '', fokusHandy: '' }; },
          fields: function (it, i, re) {
            return [txt(it, 'name', 'Projekt', { list: orte, ph: orte[0] || 'z.B. Würenlingen', hint: 'Genau wie der Name unter «Referenzen» → «Projekte».' }),
              media(it, 'bild', 'Foto', 'image', { path: true, on: re, hint: 'Am besten 1920 Pixel breit.' }),
              txt(it, 'alt', 'Bildbeschrieb', { hint: 'Leer: der Beschrieb des gleichen Fotos unter «Referenzen».' }),
              txt(it, 'hinweis', 'Hinweis im Bild', { list: HW, ph: 'Foto' }),
              txt(it, 'fokus', 'Ausschnitt am Computer', { ph: '50% 50%', hint: fokusHint }),
              txt(it, 'fokusHandy', 'Ausschnitt am Handy', { ph: '50% 50%', hint: 'Am Handy steht das Foto hochkant: welcher Teil sichtbar bleibt.' }),
              media(it, 'film', 'Film (Computer, optional)', 'video', { maxMb: 30, path: true, none: 'Kein Film, es steht das Foto', hint: 'Zum Beispiel der Drohnenfilm von Würenlingen. MP4 (H.264), 16:9, ohne Ton. Läuft in Schleife, solange das Foto zu sehen ist (am besten hin und zurück, ohne Schnitt). Nur zusammen mit «Erstes Bild des Films». Bei «Bewegung reduzieren» und «Datensparen» steht das Foto.' }),
              media(it, 'filmBild', 'Erstes Bild des Films (Computer)', 'image', { path: true, hint: 'Genau das erste Bild des Films, gleich gross und gleicher Ausschnitt. Es steht da, bis der Film läuft.' }),
              media(it, 'filmHandy', 'Film am Handy (hochkant, optional)', 'video', { maxMb: 30, path: true, none: 'Kein eigener Film fürs Handy, dort läuft der Film für den Computer (mittig zugeschnitten)', hint: '2:3, ohne Ton. Nur zusammen mit «Erstes Bild des Films (Handy)».' }),
              media(it, 'filmBildHandy', 'Erstes Bild des Films (Handy)', 'image', { path: true }),
              txt(it, 'filmHinweis', 'Hinweis im Bild zum Film', { list: HW, ph: 'Visualisierung auf Basis eigener Fotos', hint: 'Steht schon auf dem ersten Bild des Films. Leer: «Visualisierung auf Basis eigener Fotos».' })];
          }
        })]),
      grp('Zahlen', 'Die Zahlen und der Satz zur Familie stehen unter «Zahlen». Der Stand (kleine Zeile dort) steht vor dem Satz.', [
        txt(Z, 'titel', 'Titel', { ph: val(c.zahlen && c.zahlen.titel), hint: 'Leer: der Titel unter «Zahlen».' })]),
      grp('Klingnau im Bau', 'Der Zeitraffer über die ganze Fläche, der Titel steht im Bild (Titel unter «Bauablauf»).', [
        txt(T, 'text', 'Zeile unter dem Titel', { max: 70, ph: 'Von der Baugrube bis zum fertigen Haus.', hint: 'Ein kurzer Satz. Leer: nur der Titel.' })]),
      grp('Angebot', 'Sechs Fotos Kante an Kante, je mit Titel und einer Zeile. Titel, Links und Fotos kommen aus «Angebot»; hier nur, was in dieser Variante anders sein soll.', [
        txt(A, 'titel', 'Titel', { ph: val(c.leistungen && c.leistungen.titel), hint: 'Leer: der Titel unter «Angebot».' }),
        listEd(A, 'liste', 'Kacheln', {
          item: 'Kachel', num: true, max: Math.max(1, Ls.length), thumb: function (it) { return it.bild; },
          hint: 'In der Reihenfolge der Leistungen unter «Angebot»: die erste Kachel gehört zur ersten Leistung.',
          title: function (it, i) { var L = Ls[i]; return (L && val(L.titel).trim() ? val(L.titel).trim() : 'Kachel ' + (i + 1)) + (val(it.zeile).trim() ? ': ' + val(it.zeile).trim() : ''); },
          make: function () { return { zeile: '', bild: '', alt: '', hinweis: '', fokus: '' }; },
          fields: function (it, i, re) {
            return [txt(it, 'zeile', 'Zeile', { max: 70, on: re, hint: 'Ein kurzer Satz. Leer: der erste Satz der Leistung.' }),
              media(it, 'bild', 'Anderes Foto', 'image', { path: true, on: re, none: 'Kein anderes Foto, es steht das Foto der Leistung' }),
              txt(it, 'alt', 'Bildbeschrieb', { hint: 'Nur mit anderem Foto.' }),
              txt(it, 'hinweis', 'Hinweis im Bild', { list: HW, ph: 'Foto' }),
              txt(it, 'fokus', 'Ausschnitt', { ph: '50% 50%', hint: fokusHint })];
          }
        })]),
      grp('Kontakt', 'Die vier Wege und das Formular wie unter «Kontakt», auf einer hellen Fläche. Dahinter ein eigenes Foto.', [
        media(K, 'bild', 'Foto im Hintergrund', 'image', { path: true, none: 'Kein Foto, der Kontakt steht auf hellem Grund' }),
        txt(K, 'hinweis', 'Hinweis im Bild', { list: HW, ph: 'Foto' }),
        txt(K, 'fokus', 'Ausschnitt', { ph: '50% 50%', hint: fokusHint }),
        txt(K, 'text', 'Zeile unter dem Titel', { max: 70, ph: 'Ein paar Angaben genügen.', hint: 'Leer: der Text unter «Kontakt».' })])];
  }
  /* === R33 Immobilien: Verkaufen, Interessentenliste, drei Wege im Kontakt (site.js kontaktImmobilien, assets/js/immo-kontakt.js) === */
  function buildImmoWege(k) {
    var x = obj(S.c[k], 'kontakt'), f = obj(S.c[k], 'firma');
    return [grp('Wege', 'Der Kontakt zeigt bis zu vier Reiter: Verkaufen, Bewertung, Kaufen und mieten (Interessentenliste) und die allgemeine Anfrage. Die Reihenfolge ist fest. Ist «Verkaufen», «Bewertung» oder «Interessentenliste» ausgeschaltet, fällt der Reiter weg. Titel und Text des Kontakts stehen unter «Kontakt».', [
        listEd(x, 'wege', 'Reiter', { item: 'Reiter', fixed: true, num: true, title: function (it) { return val(it.titel).trim(); },
          fields: function (it) { return [txt(it, 'titel', 'Titel', { ph: 'z.B. Verkaufen' }), txt(it, 'text', 'Zeile darunter', { hint: 'Am Handy steht nur der Titel.' })]; } })]),
      /* Runde 35: Leiste am Handy (site.js immoLeiste) */
      (function () {
        var Lz = obj(x, 'leiste');
        return grp('Leiste am Handy', 'Unten fest am Handy, höchstens drei Knöpfe. Sie erscheint nach dem Startbild und verschwindet bei «Vom Plan zum Haus», beim Band, beim Kontakt, im Fuss, bei offenem Menü und solange man tippt. Ein Knopf zu einem ausgeschalteten Reiter fällt weg.', [
          sw(Lz, 'aktiv', 'Leiste zeigen', { def: false }),
          listEd(Lz, 'knoepfe', 'Knöpfe', { item: 'Knopf', max: 3, title: function (it) { return val(it.text).trim(); },
            make: function () { return { text: '', ziel: 'verkaufen' }; },
            fields: function (it) { return [txt(it, 'text', 'Text', { ph: 'z.B. Grundstück anbieten', hint: 'Kurz, am Handy ist wenig Platz. Der mittlere Knopf ist blau.' }),
              pick(it, 'ziel', 'Ziel', [['telefon', 'Anrufen (Telefon der Firma)'], ['verkaufen', 'Reiter «Verkaufen»'], ['bewertung', 'Reiter «Bewertung»'], ['interessent', 'Reiter «Kaufen und mieten»'], ['anfrage', 'Allgemeine Anfrage']])]; } })]);
      })(),
      grp('Firmenprofil', 'Mit einer PDF-Datei steht «Firmenprofil (PDF)» im Kontakt und im Fuss der Seite. Ohne Datei erscheint kein Link.', [
        media(f, 'profilPdf', 'Firmenprofil (PDF)', 'pdf', { path: true, none: 'Kein Firmenprofil' })])];
  }
  function buildImmoVerkaufen(k) {
    var V = obj(S.c[k], 'verkaufen');
    return [aktiv(V, 'Ausgeschaltet: kein Reiter «Verkaufen» im Kontakt, kein «Verkaufen» im Menü, das Band zeigt den einfachen Hinweis.'),
      sw(V, 'plan', 'Situationsplan neben dem Formular', { def: false, hint: 'Ein: Neben dem Formular zeichnet sich aus den Angaben ein Situationsplan. Aus (Standard seit Runde 37): nur das Formular.' }),
      grp('Text', 'Formular «Grundstück oder Liegenschaft anbieten». Die Angaben gehen mit bis zu 3 Fotos per E-Mail an ' + MAIL[k] + '. Auf der Website wird nichts gespeichert.', [
        area(V, 'titel', 'Titel', { rows: 2 }), area(V, 'text', 'Text'),
        txt(V, 'frage', 'Frage zur Objektart', { ph: 'Was möchten Sie verkaufen?' }),
        area(V, 'vertraulich', 'Satz zur Vertraulichkeit', { rows: 2, hint: 'Steht im Band und über dem Knopf. Er muss stimmen: Die Angaben gehen nur per E-Mail an die Firma und werden auf der Website nicht gespeichert.' }),
        txt(V, 'knopf', 'Knopf', { ph: 'Angaben senden' }), area(V, 'danke', 'Text nach dem Senden', { rows: 2 })]),
      grp('Auswahl', 'Ein Eintrag pro Zeile.', [
        linesF(V, 'objektarten', 'Objektarten', 'Vier Zeilen. In dieser Reihenfolge gehören sie zu den Zeichnungen im Band: Bauland, Einfamilienhaus, Mehrfamilienhaus, Gewerbe oder gemischt.', 4),
        linesF(V, 'zonen', 'Bauzonen', '«Weiss ich nicht» kommt von selbst dazu. Die Farbe im Plan richtet sich nach dem Wort: Wohn gelb, Wohn- und Gewerbe orange, Kern oder Dorf braun, Gewerbe oder Industrie violett, Andere grau.', 5),
        linesF(V, 'zustand', 'Zustand', null, 5), linesF(V, 'zeitrahmen', 'Zeitrahmen', null, 4)]),
      grp('Band und Links', null, [
        linesF(V, 'schritte', 'Drei Schritte im Band', 'Ein Schritt pro Zeile. Titel, Text und Knopf des Bands stehen unter «Hinweis-Band».', 3),
        linesF(V, 'themen', 'Themen, die hierher führen', 'Links mit diesem Thema (z.B. «Anfrage stellen» im Angebot) öffnen dieses Formular statt der allgemeinen Anfrage.', 2)]),
      /* Runde 35: weitere Angaben im Band (site.js bandImmobilien), erscheinen nur, wenn sie ausgefüllt sind */
      grp('Band: weitere Angaben', 'Erscheinen im Band nur, wenn sie ausgefüllt sind. Bitte nur eintragen, was stimmt: keine Preise, Fristen oder Versprechen, die nicht eingehalten werden können.', [
        txt(V, 'leiste', 'Zeile unter dem Knopf', { ph: 'Vertraulich · Unverbindlich · Sitz in Spreitenbach', hint: 'Teile mit « · » trennen.' }),
        txt(V, 'antwortzeit', 'Antwortzeit', { ph: 'z.B. Antwort innert zwei Arbeitstagen', hint: 'Nur eintragen, wenn sie sicher eingehalten wird. Leer: keine Angabe.' }),
        listEd(V, 'kriterien', 'Was wir prüfen', { item: 'Punkt', max: 4, title: function (it) { return val(it.name).trim(); },
          make: function () { return { name: '', wert: '' }; },
          fields: function (it) { return [txt(it, 'name', 'Name', { ph: 'z.B. Lage' }), txt(it, 'wert', 'Text', { ph: 'z.B. Gemeinde, Erschliessung, Lärm' })]; } }),
        listEd(V, 'modelle', 'Möglichkeiten', { item: 'Möglichkeit', max: 3, title: function (it) { return val(it.titel).trim(); },
          make: function () { return { titel: '', text: '' }; },
          fields: function (it) { return [txt(it, 'titel', 'Titel', { ph: 'z.B. Verkauf' }), area(it, 'text', 'Text', { rows: 2 })]; } })])];
  }
  /* Runde 35: Bewertung «Was ist meine Liegenschaft wert?» (assets/js/immo-kontakt.js bewertung(), art=bewertung) */
  function buildImmoBewertung(k) {
    var B = obj(S.c[k], 'bewertung');
    return [aktiv(B, 'Ausgeschaltet: kein Reiter «Bewertung» im Kontakt und kein Link «Was ist meine Liegenschaft wert?» im Startbereich. Links dorthin öffnen die allgemeine Anfrage.'),
      grp('Text', 'Kurzes Formular ohne Fotos: Objektart, PLZ und Gemeinde, Baujahr und Fläche (freiwillig), Zustand und Kontakt mit Telefon. Die Angaben gehen per E-Mail an ' + MAIL[k] + '. Auf der Website wird nichts gespeichert. Bitte keine Preise, Kosten oder Fristen versprechen.', [
        area(B, 'titel', 'Titel', { rows: 2 }), area(B, 'text', 'Text'),
        txt(B, 'frage', 'Frage zur Objektart', { ph: 'Was möchten Sie bewerten lassen?' }),
        area(B, 'vertraulich', 'Satz zur Vertraulichkeit', { rows: 2, hint: 'Steht über dem Knopf. Er muss stimmen: Die Angaben gehen nur per E-Mail an die Firma und werden auf der Website nicht gespeichert.' }),
        txt(B, 'knopf', 'Knopf', { ph: 'Anfrage senden' }), area(B, 'danke', 'Text nach dem Senden', { rows: 2 })]),
      grp('Auswahl', 'Ein Eintrag pro Zeile.', [
        linesF(B, 'objektarten', 'Objektarten', null, 5), linesF(B, 'zustand', 'Zustand', null, 5),
        linesF(B, 'themen', 'Themen, die hierher führen', 'Links mit diesem Thema (z.B. die Karte «Bewertung» im Angebot) öffnen dieses Formular statt der allgemeinen Anfrage.', 2)])];
  }
  function buildImmoInteressenten(k) {
    var I = obj(S.c[k], 'interessenten');
    return [aktiv(I, 'Ausgeschaltet: kein Reiter «Kaufen oder mieten» im Kontakt; Links dorthin öffnen die allgemeine Anfrage.'),
      grp('Text', 'Interessentenliste für neue Projekte. Bitte nichts versprechen: Ob und wann ein passendes Projekt entsteht, ist offen. Die Angaben gehen per E-Mail an ' + MAIL[k] + '.', [
        area(I, 'titel', 'Titel', { rows: 2 }), area(I, 'text', 'Text'), area(I, 'hinweis', 'Hinweis', { rows: 2 }),
        area(I, 'einwilligung', 'Einwilligung (Pflicht-Häkchen)', { rows: 3, hint: 'Wer sich einträgt, bestätigt das. Der Widerruf muss jederzeit möglich sein.' }),
        txt(I, 'knopf', 'Knopf', { ph: 'Eintragen' }), area(I, 'danke', 'Text nach dem Senden', { rows: 2 })]),
      grp('Auswahl', 'Ein Eintrag pro Zeile.', [linesF(I, 'objektarten', 'Objektarten', null, 3), linesF(I, 'zimmer', 'Zimmer', null, 4),
        linesF(I, 'themen', 'Themen, die hierher führen', 'Links mit diesem Thema öffnen die Interessentenliste. Enthält das Thema «miet», ist «Mieten» schon gewählt, sonst «Kaufen».', 2)]),
      grp('Foto', 'Ein eigenes Foto, ohne Personen und ohne persönliche Sachen. Darauf liegt das Suchprofil.', [
        media(I, 'bild', 'Foto', 'image'), txt(I, 'bildAlt', 'Bildbeschreibung', { hint: 'Was auf dem Foto zu sehen ist. Für Suchmaschinen und Screenreader.' }),
        txt(I, 'bildtext', 'Zeile im Foto', { ph: 'Würenlingen · Wohnen und Essen' })])];
  }
  function buildDurchblick(k) {
    var Db = obj(S.c[k], 'durchblick');
    return [aktiv(Db), grp('Text', 'Das Modell (Haus, Heizung, Lüftung und Sanitär) ist fest gezeichnet und lässt sich hier nicht ändern. Die sechs Stufen gehören zum Modell, ihre Reihenfolge bleibt.', [
      txt(Db, 'kicker', 'Kleine Zeile', { ph: 'Haus in 3D' }), area(Db, 'titel', 'Titel', { rows: 2 }), area(Db, 'text', 'Text'),
      txt(Db, 'knopf', 'Knopf bei der letzten Stufe', { ph: 'Offerte anfragen', hint: 'Führt zum Kontakt. Leer lassen, wenn kein Knopf erscheinen soll.' }),
      txt(Db, 'hinweis', 'Hinweis zum Modell', { ph: 'Modell: Beispiel, schematisch. Leitungsführung vereinfacht.' })]),
      listEd(Db, 'stufen', 'Stufen', {
        item: 'Stufe', fixed: true, num: true, hint: 'Beim Scrollen erscheint eine Stufe nach der anderen: 1 Haus, 2 durchleuchtet, 3 Heizung, 4 Lüftung, 5 Sanitär, 6 alles zusammen.',
        fields: function (it) { return [txt(it, 'titel', 'Titel'), area(it, 'text', 'Text', { rows: 3 })]; }
      })];
  }
  /* === R33 Haustechnik: Heizungsersatz, Störung melden und Wartung, Schnupperlehre (Admin) ===
     Fest im Programm (assets/js/ht-check.js) sind die Fragen, die Rechnung der Heizleistung (Methode EnergieSchweiz) und die
     Prinzipschemas. Änderbar sind die Texte, die drei Systeme, die Regeln für den Kanton Aargau mit Quelle und Stand und die
     PLZ mit Wärmeverbund. «fall» sagt, wann eine Regel erscheint (gleich wie in ht-check.js). */
  var HT_FALL = [['immer', 'Immer'], ['erneuerbar', 'Immer (Wärmepumpe, Holz, Wärmenetz)'], ['luft', 'Immer (Luft-Wasser-Wärmepumpe)'], ['sonde', 'Immer (Erdwärmesonde)'],
    ['kaeltemittel', 'Immer (Kältemittel)'], ['fossil', 'Nur wer heute mit Öl oder Gas heizt'], ['elektro', 'Nur wer heute elektrisch heizt'],
    ['warmwasser', 'Nur wer das Warmwasser mit einem Elektroboiler erwärmt'], ['verbund', 'Nur wenn an der PLZ ein Wärmeverbund liegt'],
    ['foerderung', 'Nur wer heute mit Öl, Gas oder elektrisch heizt (Förderung)']];
  function buildHtCheck(k) {
    var K = obj(S.c[k], 'check');
    return [aktiv(K), sw(K, 'aufStart', 'Auf der Startseite zeigen', { def: true, hint: 'Aus: Der Check steht nur auf der Unterseite, die ihn eingeschaltet hat (Unterseiten, Feld «Heizungsersatz-Check»), z.B. Heizung und Wärmepumpen.' }),
      grp('Text', 'Sechs Fragen auf einem Planblatt, danach das Ergebnis mit Prinzipschema. Die Fragen, die Rechnung der Heizleistung (Methode EnergieSchweiz) und die Schemas sind fest im Programm.', [
        txt(K, 'menu', 'Name im Menü', { ph: 'Heizungsersatz', hint: 'Leer: Der Check steht nicht im Menü.' }),
        txt(K, 'kicker', 'Kleine Zeile'), area(K, 'titel', 'Titel', { rows: 2 }), area(K, 'text', 'Text'),
        txt(K, 'planname', 'Name im Plankopf', { ph: 'Heizungsersatz, Ersteinschätzung' }),
        txt(K, 'hinweis', 'Hinweis', { req: true, ph: 'Ersteinschätzung. Sie ersetzt die Beratung vor Ort nicht.', hint: 'Steht im Plankopf und beim Ergebnis. Nicht leer lassen.' }),
        txt(K, 'knopf', 'Titel über der Anfrage beim Ergebnis', { ph: 'Anfrage mit diesen Angaben' })]),
      grp('Wärmeverbund', 'Der Wärmeverbund erscheint im Ergebnis nur bei diesen Postleitzahlen. Leer: Er erscheint nie, beim Ergebnis steht dann, dass die Gemeinde Auskunft gibt.', [
        area(K, 'verbundPlz', 'PLZ mit Wärmeverbund', { rows: 2, ph: 'PLZ, durch Komma getrennt', hint: 'Durch Komma, Leerzeichen oder Zeilen getrennt. Nur eintragen, wo ein Verbund liegt oder sicher geplant ist.' })]),
      listEd(K, 'systeme', 'Systeme', { item: 'System', fixed: true, num: true,
        hint: 'Gehören zu den Prinzipschemas: 1 Luft-Wasser-Wärmepumpe, 2 Sole-Wasser-Wärmepumpe mit Erdwärmesonde, 3 Wärmeverbund. Keine Preise und keine Förderbeträge.',
        title: function (it) { return val(it.titel).trim(); },
        fields: function (it) { return [txt(it, 'titel', 'Titel'), area(it, 'text', 'Text', { rows: 2 }), area(it, 'achten', 'Worauf achten', { rows: 2 })]; } }),
      listEd(K, 'regeln', 'Im Kanton Aargau gilt', { item: 'Regel', num: true,
        hint: 'Erscheint beim Ergebnis, wenn die PLZ im Kanton Aargau liegt. Nur Regeln mit Quelle. Nach jeder Änderung unten den Stand anpassen.',
        title: function (it) { return val(it.titel).trim(); },
        make: function () { return { fall: 'immer', titel: '', text: '' }; },
        fields: function (it) { return [pick(it, 'fall', 'Wann zeigen', HT_FALL), txt(it, 'titel', 'Titel'), area(it, 'text', 'Text', { rows: 3 }),
          txt(it, 'link', 'Link (optional)', { type: 'url', spell: false, ph: 'https://www.ag.ch/…', hint: 'Nur offizielle Seiten, zum Beispiel das Förderprogramm des Kantons. Öffnet in neuem Fenster.' }),
          txt(it, 'linkText', 'Text des Links', { ph: 'Förderprogramm Energie, Kanton Aargau', hint: 'Ohne Text erscheint kein Link.' })]; } }),
      grp('Quelle', 'Steht unter den Regeln.', [
        area(K, 'quelle', 'Quelle', { rows: 2 }),
        txt(K, 'quelleLink', 'Link zur Quelle', { type: 'url', spell: false, ph: 'https://www.ag.ch/…' }),
        txt(K, 'stand', 'Stand', { ph: 'z.B. Dezember 2026', hint: 'Steht auch im Plankopf.' })])];
  }
  /* Runde 38: Fotoseite (haustechnik.vollbild, site.js vbHtSeite). Eigene Fotos über die ganze Breite, wenig Text. Titel,
     Knöpfe, Leistungen, Projektfotos, Flug und Formular kommen aus ihren Bereichen; hier stehen nur die Fotos und die kurzen
     Zeilen der Fotoseite. Ausgeschaltet: die Firmenseite wie in Runde 37. */
  function buildHtVollbild(k) {
    var V = obj(S.c[k], 'vollbild'), St = obj(V, 'start'), B = obj(V, 'boden'), A = obj(V, 'angebot'), Ba = obj(V, 'band'), F = obj(V, 'flug');
    var T = obj(V, 'team'), J = obj(V, 'jobs'), K = obj(V, 'kontakt');
    /* Runde 40: die Flüge Technikraum und Heizung auch auf der Fotoseite (site.js vbHtFlug, VB_FLUEGE). «Auf der Fotoseite
       zeigen» gilt nur hier; fehlt es, gilt wie bisher «Auf der Startseite zeigen» des Flugs (darum dieser Standard). */
    var Ft = obj(V, 'flugTechnikraum'), Fh = obj(V, 'flugHeizung');
    var flugAn = function (f) { var R = S.c[k] && S.c[k][f]; return !(R && R.aufStart === false); };
    var flugGrp = function (X, f, name, wo) {
      return grp(name, 'Film und Schritte aus «' + FLUG_NAMEN.haustechnik[f] + '». Steht ' + wo + ', dunkel, ohne kleine Zeile.', [
        sw(X, 'zeigen', 'Auf der Fotoseite zeigen', { def: flugAn(f), hint: 'Gilt nur für die Fotoseite. Auf der Unterseite steht der Flug, solange er eingeschaltet ist. Nie zwei Bereiche, die beim Scrollen stehen bleiben, direkt hintereinander: Ist der Abschnitt davor oder danach aus, fällt der Flug weg.' }),
        area(X, 'text', 'Zeile unter dem Titel', { rows: 2, hint: 'Leer: keine Zeile.' }),
        sw(X, 'nurTitel', 'Bei den Schritten nur die Titel', { def: true })]);
    };
    var FOTO = 'Eigenes Foto aus assets/img (600, 900 und 1200 px breit). Keine Gesichter, keine Kennzeichen, keine fremden Marken.';
    var HW = { ph: 'Foto', hint: 'Eigenes Foto: «Foto». Mit KI bearbeitet: «Visualisierung auf Basis eigener Fotos».' };
    var AUS = function (ph) { return { ph: ph, spell: false, hint: 'Bildausschnitt waagrecht und senkrecht in Prozent, z.B. ' + ph + '. Leer: Mitte.' }; };
    return [aktiv(V, 'Eingeschaltet: Die Firmenseite zeigt eigene Fotos über die ganze Breite mit wenig Text. Ausgeschaltet: die Seite wie bisher (Runde 37).'),
      grp('Start', 'Foto über die ganze Breite unter der Kopfzeile, darauf der Titel aus «Startbereich», eine Zeile und die Knöpfe. Mit Startfilm steht zuerst sein erstes Bild, dann läuft der Film einmal.', [
        media(St, 'bild', 'Foto (PC)', 'image', { path: true, hint: FOTO }),
        media(St, 'bildGross', 'Dasselbe Foto in 1600 px (optional)', 'image', { path: true, hint: 'Für grosse Bildschirme. Nur, wenn es dasselbe Foto auch in 1600 px gibt.' }),
        media(St, 'bildHandy', 'Foto am Handy (hochkant, optional)', 'image', { path: true, hint: 'Leer: am Handy das Foto für den PC.' }),
        txt(St, 'alt', 'Bildbeschreibung', { hint: 'Für Screenreader und Google.' }),
        area(St, 'text', 'Zeile unter dem Titel', { rows: 2, ph: 'Planung, Installation und Service aus Spreitenbach.' }),
        txt(St, 'hinweis', 'Hinweis im Foto', HW), txt(St, 'fokus', 'Bildausschnitt PC', AUS('50% 62%')), txt(St, 'fokusHandy', 'Bildausschnitt Handy', AUS('50% 55%')),
        sw(St, 'dienst', 'Zeile «Störungsdienst» unter den Knöpfen (Start und Unterseiten)', { def: false, hint: 'Der Störungsdienst steht schon rechts im Kopf (am Handy «24 h»). Eingeschaltet steht er im ersten Bildschirm ein zweites Mal.' }),
        media(St, 'film', 'Startfilm (PC, optional)', 'video', { maxMb: 30, path: true, none: 'Kein Film, es steht das Foto mit der langsamen Fahrt', hint: 'MP4 (H.264), 16:9, ohne Ton, 5 bis 8 Sekunden. Läuft einmal, dann bleibt das letzte Bild stehen. Nur zusammen mit «Erstes Bild des Films». Bei «Bewegung reduzieren» und «Datensparen» steht das Foto.' }),
        media(St, 'filmBild', 'Erstes Bild des Films (PC)', 'image', { path: true, hint: 'Genau das erste Bild des Films, gleich gross und gleicher Ausschnitt. Es steht da, bis der Film läuft, so springt nichts.' }),
        media(St, 'filmHandy', 'Startfilm am Handy (hochkant, optional)', 'video', { maxMb: 30, path: true, none: 'Kein eigener Film fürs Handy, dort läuft der Film für den PC (mittig zugeschnitten)', hint: '9:16, ohne Ton. Nur zusammen mit «Erstes Bild des Films (Handy)».' }),
        media(St, 'filmBildHandy', 'Erstes Bild des Films (Handy)', 'image', { path: true }),
        txt(St, 'filmHinweis', 'Hinweis im Bild zum Film', { ph: 'Visualisierung auf Basis eigener Fotos', hint: 'Steht schon auf dem ersten Bild des Films. Leer: «Visualisierung auf Basis eigener Fotos». Was mit KI entstanden ist, trägt immer «Visualisierung».' })]),
      grp('Bodenaufbau', 'Steht nach den Zahlen auf dunklem Grund und öffnet sich beim Scrollen. Schichten und Hinweis kommen aus «Startbereich».', [
        sw(B, 'aktiv', 'Bodenaufbau zeigen', { def: true }), txt(B, 'titel', 'Titel', { ph: 'Was unter dem Belag liegt.' }), area(B, 'text', 'Text (optional)', { rows: 2 })]),
      grp('Angebot', 'Sechs Fotos, am PC drei nebeneinander, am Handy untereinander. Titel, Fotos, «Anfrage» und die Unterseiten kommen aus «Angebot».', [
        area(A, 'zeilen', 'Eine Zeile pro Leistung', { rows: 6, hint: 'In der Reihenfolge des Angebots, eine Zeile pro Leistung. Leer: der erste Satz aus «Angebot».' }),
        media(A, 'ersatzBild', 'Bild für eine Leistung ohne Foto (Planung)', 'image', { path: true, hint: 'Eigenes Foto aus assets/img oder ein gezeichneter Plan, z.B. assets/rundgang/plan-start.webp (Planblatt Lüftung).' }),
        txt(A, 'ersatzAlt', 'Bildbeschreibung dazu'),
        txt(A, 'ersatzHinweis', 'Hinweis im Bild dazu', { ph: 'Foto', hint: 'Eigenes Foto: «Foto». Gezeichneter Plan: «Beispielprojekt».' }),
        sw(A, 'ersatzPlan', 'Das Bild ist ein gezeichneter Plan: dunkel zeigen wie im CAD', { def: false, hint: 'Weisse Fläche wird dunkel, die Linien bleiben farbig. Nur für Zeichnungen, nie für Fotos.' })]),
      flugGrp(Ft, 'flug', 'Kameraflug Technikraum', 'nach dem Angebot'),
      grp('Störungsdienst', 'Die Nummer gross, daneben ein Foto (ohne Foto: Text und Nummer nebeneinander auf dunklem Grund). Texte und Knöpfe aus «Störungsdienst».', [
        media(Ba, 'bild', 'Foto', 'image', { path: true, hint: FOTO }), txt(Ba, 'alt', 'Bildbeschreibung'), txt(Ba, 'hinweis', 'Hinweis im Foto', HW), txt(Ba, 'fokus', 'Bildausschnitt', AUS('50% 50%'))]),
      flugGrp(F, 'flugBad', 'Kameraflug Bad', 'nach «Bäder und Küchen»'),
      grp('Unternehmen', 'Titel aus «Unternehmen», ein Satz, die Zeichen suissetec und Lehrbetrieb und ein eigenes Foto.', [
        pick(T, 'format', 'Anordnung', [['', 'Foto über die ganze Breite, Text darauf'], ['seite', 'Foto neben dem Text (auch hochkant)']], { redo: true }),
        media(T, 'bild', 'Foto', 'image', { path: true, hint: FOTO }),
        media(T, 'bildGross', 'Dasselbe Foto in 1600 px (optional)', 'image', { path: true, hint: 'Für grosse Bildschirme. Nur, wenn es dasselbe Foto auch in 1600 px gibt.' }),
        txt(T, 'alt', 'Bildbeschreibung'), area(T, 'text', 'Satz', { rows: 2, hint: 'Nur, was stimmt. Leer: der Text aus «Unternehmen».' }),
        txt(T, 'hinweis', 'Hinweis im Foto', HW), txt(T, 'fokus', 'Bildausschnitt', AUS('50% 50%'))]),
      grp('Stellen', 'Titel, Lehrberufe und Knöpfe aus «Lehre und Stellen».', [area(J, 'text', 'Satz', { rows: 2, ph: 'Komm zuerst bei uns schnuppern.' })]),
      flugGrp(Fh, 'flugHeizung', 'Kameraflug Heizung', 'nach «Stellen», vor dem Kontakt'),
      grp('Kontakt', 'Das Formular steht auf einer hellen Fläche über diesem Foto (am Handy darunter).', [
        media(K, 'bild', 'Foto', 'image', { path: true, hint: FOTO }), txt(K, 'alt', 'Bildbeschreibung'), txt(K, 'hinweis', 'Hinweis im Foto', HW), txt(K, 'fokus', 'Bildausschnitt', AUS('50% 55%'))])];
  }
  function buildHtMelden(k) {
    var B = obj(S.c[k], 'band'), F = obj(S.c[k], 'formulare'), St = obj(F, 'stoerung'), Wa = obj(F, 'wartung');
    return [h('div', { class: 'msg msg--info', text: 'Meldungen und Anmeldungen gehen fest an ' + MAIL[k] + ' (auf dem Server eingestellt). Fotos verkleinert der Browser vor dem Senden, Standort und Kameradaten werden dabei entfernt.' }),
      grp('Im Störungsdienst', 'Bei der Uhr und unter der Telefonnummer. Die Telefonnummer bleibt das Wichtigste. Gilt, wenn der Störungsdienst eingeschaltet ist und sein Button anruft.', [
        txt(B, 'jetzt', 'Anzeige bei der Uhr', { ph: 'Jetzt erreichbar', hint: 'Nur so lange es stimmt, dass der Störungsdienst rund um die Uhr erreichbar ist. Leer: keine Anzeige.' }),
        txt(B, 'sofort', 'Satz bei der Nummer', { ph: 'Bei Wasser im Haus oder ohne Heizung sofort anrufen.' }),
        txt(B, 'melden', 'Button «Störung melden»', { ph: 'Störung melden', hint: 'Leer: kein Button. Er steht auch im Menü am Handy und im Fuss.' }),
        txt(B, 'meldenText', 'Text beim Button', { ph: 'Kein Notfall? Melden Sie die Störung mit Fotos.' }),
        txt(B, 'wartung', 'Link «Wartung anmelden»', { ph: 'Wartung anmelden', hint: 'Leer: kein Link.' })]),
      grp('Formular «Störung melden»', 'Fragt, was betroffen ist, wie dringend es ist, nach der Adresse und nach bis zu drei Fotos.', [
        txt(St, 'titel', 'Titel', { ph: 'Störung melden' }), area(St, 'text', 'Text', { rows: 2 }),
        txt(St, 'sofort', 'Hinweis mit Telefonnummer', { ph: 'Bei Wasser im Haus oder ohne Heizung sofort anrufen.' })]),
      grp('Formular «Wartung anmelden»', 'Fragt nach der Anlage, dem Baujahr, der Adresse und dem Wunschzeitraum. Keine Preise.', [
        txt(Wa, 'titel', 'Titel', { ph: 'Wartung anmelden' }), area(Wa, 'text', 'Text', { rows: 2 }),
        linesF(Wa, 'anlagen', 'Anlagen zur Auswahl', 'Eine Anlage pro Zeile.', 3)])];
  }
  function buildHtLehre(k) {
    var J = obj(S.c[k], 'jobs'), Sl = obj(obj(S.c[k], 'formulare'), 'schnupperlehre');
    return [grp('Lehre und Schnupperlehre', 'Die Berufe stehen als Liste beim Text. Jeder Beruf öffnet die Anfrage für eine Schnupperlehre. Das Formular spricht die Jugendlichen mit «du» an. Am Handy ist der Abschnitt kürzer: Mit Berufen fallen dort der Text zur Lehrstelle und der Button weg.', [
      linesF(J, 'berufe', 'Berufe', 'Ein Beruf pro Zeile, nur Berufe, die wir ausbilden, z.B. Sanitärinstallateur/in EFZ. Leer: keine Liste.', 3),
      txt(J, 'schnupper', 'Button', { ph: 'Schnupperlehre anfragen' }),
      txt(Sl, 'titel', 'Titel des Formulars', { ph: 'Schnupperlehre anfragen' }), area(Sl, 'text', 'Text des Formulars', { rows: 2 })])];
  }
  function buildZeitlinse(k) {
    var Z = obj(S.c[k], 'zeitlinse');
    return [aktiv(Z), sw(Z, 'aufStart', 'Auf der Startseite zeigen', { def: true, hint: 'Klingnau steht auf der Startseite schon im Zeitraffer. Ausgeschaltet bleibt die Zeitlinse für die Unterseite Klingnau gespeichert.' }),
      grp('Text', 'Die Monatsbilder stammen aus dem Zeitraffer der Baustelle und liegen genau übereinander. Sie lassen sich hier nicht austauschen.', [
      txt(Z, 'kicker', 'Kleine Zeile'), area(Z, 'titel', 'Titel', { rows: 2 }), area(Z, 'text', 'Text'),
      txt(Z, 'monat', 'Monat des grossen Bildes', { ph: 'z.B. März 2026' }),
      txt(Z, 'alt', 'Bildbeschreibung', { hint: 'Was auf dem grossen Foto zu sehen ist. Für Suchmaschinen und Screenreader.' }),
      txt(Z, 'knopf', 'Knopf', { ph: 'Ganzes Bild' }), txt(Z, 'knopfZu', 'Knopf, wenn das ganze Bild offen ist', { ph: 'Zurück zur Linse' }),
      txt(Z, 'hinweis', 'Hinweis unter dem Bild', { ph: 'Echte Bilder aus dem Zeitraffer der Baustelle.' })]),
      listEd(Z, 'liste', 'Monate unter der Linse', {
        item: 'Monat', fixed: true, hint: 'Der Text erscheint unter dem Bild, sobald jemand den Monat auf der Zeitleiste wählt.',
        title: function (it) { return val(it.monat).trim(); },
        thumb: function (it) { var b = val(it.bild).trim(); return b ? (/\.(webp|jpe?g|png|avif)$/i.test(b) ? b : b + '-960.webp') : ''; },
        fields: function (it) { return [txt(it, 'monat', 'Monat', { ph: 'z.B. Juli 2025' }), area(it, 'text', 'Text', { rows: 2 })]; }
      })];
  }
  /* Runde 34: Vorher – nachher (beide Firmen). Zwei oder drei Stufen, die Bilder liegen genau übereinander (site.js vergleich()). */
  function buildVergleich(k) {
    var V = obj(S.c[k], 'vergleich'), ht = k === 'haustechnik';
    return [aktiv(V, 'Gilt für den Abschnitt auf der Firmenseite. Erscheint erst, wenn mindestens zwei Stufen ein Bild haben. Auf Unterseiten von Leistungen und Gebieten steht er, wenn dort «Vorher – nachher» eingeschaltet ist, auch wenn er hier aus ist. Ausgeschaltet bleibt alles gespeichert.'),
      ht ? null : sw(V, 'aufStart', 'Auf der Startseite zeigen', { def: true, hint: 'Ausgeschaltet steht der Vergleich nur auf Unterseiten, die ihn eingeschaltet haben (z.B. Umbau und Sanierung).' }),
      grp('Text', null, [
        txt(V, 'kicker', 'Kleine Zeile', { ph: ht ? 'z.B. Badumbau' : 'z.B. Vorher – nachher' }), area(V, 'titel', 'Titel', { rows: 2 }), area(V, 'text', 'Text'),
        txt(V, 'hinweis', 'Hinweis im Bild', { ph: 'Visualisierung', hint: 'Bei Bildern oder Filmen, die mit KI gemacht oder bearbeitet sind, immer «Visualisierung» eintragen. Leer nur bei echten Fotos ohne Bearbeitung.' }),
        txt(V, 'unterschrift', 'Zeile unter dem Bild', { ph: 'z.B. Beispiel einer Sanierung, keine Referenz.', hint: 'Ist es ein Beispiel und kein eigenes Projekt, hier sagen, dass es keine Referenz ist.' }),
        pick(V, 'format', 'Format am PC', [['16:9', 'Breit (16:9)'], ['3:2', 'Mittel (3:2)'], ['4:3', 'Hoch (4:3)']], { hint: 'Am Handy steht das Bild hoch (4:5), wenn alle Stufen ein Bild hoch haben, sonst 4:3.' }),
        sw(V, 'freigestellt', 'Bilder freigestellt auf Weiss', { def: false, hint: 'Für Modelle auf weissem Grund (z.B. ein aufgeschnittenes Bad): ohne Rahmen, am PC breiter als der Text, die Linien teilen das Modell, nicht das weisse Blatt. Für normale Fotos ausschalten.' }),
        txt(V, 'knopfVergleich', 'Knopf für den Vergleich', { ph: 'Vergleich' })]),
      listEd(V, 'stufen', 'Stufen', {
        item: 'Stufe', min: 2, max: 3, num: true,
        hint: 'Zwei oder drei Stufen, z.B. Vorher, Rohbau, Nachher. Alle Bilder zeigen genau denselben Ausschnitt in derselben Grösse, sonst passt der Vergleich nicht. Keine Personen, keine fremden Logos, keine Autokennzeichen.',
        title: function (it) { return val(it.name).trim(); },
        thumb: function (it) { return val(it.bild).trim(); },
        make: function () { return { name: '', text: '', bild: '', bildHoch: '', alt: '' }; },
        fields: function (it, i, re) {
          return [txt(it, 'name', 'Name', { ph: i ? 'z.B. Nachher' : 'z.B. Vorher' }), area(it, 'text', 'Text in der Leiste unter dem Bild', { rows: 2 }),
            media(it, 'bild', 'Bild quer (PC)', 'image', { on: re, path: true }),
            media(it, 'bildHoch', 'Bild hoch 4:5 (Handy, freiwillig)', 'image', { path: true, none: 'Kein Bild hoch' }),
            txt(it, 'alt', 'Bildbeschreibung', { hint: 'Was auf dem Bild zu sehen ist. Für Suchmaschinen und Screenreader.' })];
        }
      }),
      grp('Film (freiwillig)', 'Ein kurzer Film ohne Ton, der im selben Rahmen läuft, z.B. der Umbau im Zeitraffer. Der Hinweis oben gilt auch für den Film.', [
        media(V, 'film', 'Film quer (PC)', 'video', { path: true, none: 'Kein Film' }),
        media(V, 'filmHoch', 'Film hoch (Handy, freiwillig)', 'video', { path: true, none: 'Kein Film hoch' }),
        media(V, 'filmBild', 'Standbild, bis der Film läuft', 'image', { path: true, none: 'Kein Standbild' }),
        txt(V, 'filmKnopf', 'Knopf', { ph: ht ? 'Umbau als Film' : 'Sanierung als Film' }),
        txt(V, 'filmKnopfZu', 'Knopf, wenn der Film läuft', { ph: 'Zurück zum Vergleich' })])];
  }
  function buildZahlen(k) {
    var Z = obj(S.c[k], 'zahlen'), im = k === 'immobilien';
    return [aktiv(Z), grp('Text', null, [txt(Z, 'kicker', 'Kleine Zeile'), area(Z, 'titel', 'Titel', { rows: 2 })]),
      listEd(Z, 'liste', 'Zahlen', {
        item: 'Zahl', hint: im ? 'Drei oder vier, dann stehen sie am PC in einer Reihe. Steht im Feld «Zahl» eine Zahl, z.B. 31 oder 550+, zählt sie auf der Website beim Scrollen von 0 hoch.'
          : 'Zwei bis vier, dann stehen sie am PC in einer Reihe, am Handy untereinander. Die Zahlen stehen ruhig in der Grösse eines Untertitels, ohne Hochzählen, mit der Masslinie darüber.',
        title: function (it) { return [val(it.wert).trim(), val(it.titel).trim()].filter(Boolean).join(' '); },
        make: function () { return { wert: '', titel: '', text: '' }; },
        fields: function (it) {
          return [txt(it, 'wert', 'Zahl', { ph: im ? 'z.B. 31' : 'z.B. 178' }), txt(it, 'titel', 'Bezeichnung', { ph: im ? 'z.B. Verkaufte Einheiten' : 'z.B. Realisierte Einheiten' }),
            txt(it, 'text', 'Zusatz (freiwillig)', { ph: im ? 'z.B. Wohnungen und Einfamilienhäuser' : 'z.B. Haustechnik bis Ende 2026' })];
        }
      }),
      grp('Hinweis unter den Zahlen', im ? 'Hier steht, was die Zahlen umfassen. Nicht löschen, solange auch private Immobilien der Familie mitgezählt sind.' : 'Hier steht, was die Zahlen umfassen.',
        [area(Z, 'hinweis', 'Text', { rows: 4 })])];
  }
  function buildWerte(k) {
    var V = obj(S.c[k], 'werte');
    var htW = k === 'haustechnik';
    return [aktiv(V), grp(null, null, [txt(V, 'kicker', 'Kleine Zeile', { ph: 'z.B. Arbeitsweise' }), area(V, 'titel', 'Titel', { rows: 2 })].concat(htW ? [
        /* Runde 36: Protokoll (site.js values, seite-haustechnik.css) */
        pick(V, 'darstellung', 'Darstellung', [['protokoll', 'Protokoll: jeder Punkt eine Zeile mit Häkchen, ohne Fotos'], ['', 'Drei Punkte mit Foto']],
          { redo: true, hint: 'Protokoll: Die Häkchen setzen sich beim Scrollen. Die Phase steht rechts in der Zeile (z.B. Offerte, Übergabe, Betrieb).' })] : [])),
      listEd(V, 'liste', 'Werte', { item: 'Wert', thumb: function (it) { return it.bild; },
        hint: 'Am besten genau drei. Zu jedem Punkt ein eigenes Foto, ohne Personen, fremde Logos und Autokennzeichen. Ohne Foto steht nur der Text.',
        make: function () { return { titel: '', text: '', bild: '', alt: '' }; },
        fields: function (it, i, re) {
          return [txt(it, 'titel', 'Titel'), area(it, 'text', 'Text'),
            htW ? txt(it, 'phase', 'Phase (Protokoll)', { ph: 'z.B. Übergabe', hint: 'Ein Wort, steht im Protokoll rechts in der Zeile.' }) : null,
            media(it, 'bild', 'Foto', 'image', { on: re }),
            txt(it, 'bildtext', 'Zeile im Foto', { ph: 'z.B. Heizungsraum', hint: 'Kurz, steht klein unten im Foto. Leer lassen, wenn keine Zeile gewünscht ist.' }),
            txt(it, 'alt', 'Bildbeschreibung', { ph: 'z.B. Heizungsraum mit Speicher und Manometern', hint: 'Für Suchmaschinen und Screenreader. Was ist auf dem Foto zu sehen?' }),
            txt(it, 'fokus', 'Bildausschnitt', { ph: 'z.B. 50% 40%', spell: false, hint: 'Welcher Teil des Fotos sichtbar bleibt: zuerst waagrecht (0% links, 100% rechts), dann senkrecht (0% oben, 100% unten). Leer = Mitte.' })];
        } })];
  }
  function buildTeam(k) {
    var co = S.c[k], T = obj(co, 'team'), ht = k === 'haustechnik', P = ht ? obj(T, 'plankopf') : null;
    return [aktiv(T), grp('Text', null, [txt(T, 'kicker', 'Kleine Zeile'), area(T, 'titel', 'Titel', { rows: 2 }), area(T, 'text', 'Text', { rows: 5 }),
      ht ? sw(co, 'logos', 'Logos suissetec und Lehrbetrieb zeigen', { hint: 'Mit Plankopf stehen sie unten im Plankopf.' }) : null]),
      ht ? grp('Plankopf', 'Steht neben dem Text wie der Kopf auf unseren Plänen. Nur Fakten, keine Namen von Personen. Er erscheint nur, wenn unten keine Personen eingetragen sind. Ist ein Bild gewählt, steht es breit darüber.', [
        sw(P, 'aktiv', 'Plankopf zeigen'),
        txt(P, 'inhalt', 'Planinhalt', { ph: 'z.B. Firmenporträt' }),
        txt(P, 'plannr', 'Plan-Nr.', { ph: 'z.B. U-01', spell: false }),
        txt(P, 'massstab', 'Massstab', { ph: 'z.B. 1:1', spell: false }),
        txt(P, 'index', 'Index', { ph: 'z.B. A', spell: false })]) : null,
      ht ? listEd(P, 'zeilen', 'Zeilen im Plankopf', { item: 'Zeile', hint: 'Links der Titel, rechts der Wert. Zeilen ohne Titel oder ohne Wert werden nicht gezeigt.',
        title: function (it) { return [val(it.titel).trim(), val(it.wert).trim()].filter(Boolean).join(': '); }, make: function () { return { titel: '', wert: '' }; },
        fields: function (it) { return [txt(it, 'titel', 'Titel', { ph: 'z.B. Gegründet' }), txt(it, 'wert', 'Wert', { ph: 'z.B. Januar 2022' })]; } }) : null,
      grp('Bild', ht ? 'Freiwillig, nur eigene Fotos ohne Personen. Mit Plankopf steht es breit über Text und Plankopf (am PC 21:9, am Handy 3:2). Ohne Plankopf steht es am PC neben dem Text (3:2), am Handy darunter. Ohne Bild bleibt der Abschnitt wie bisher.'
        : 'Freiwillig. Am PC steht es neben dem Text, am Handy darunter. Querformat 3:2.', [
        media(T, 'bild', 'Bild', 'image', { none: 'Kein Bild' }),
        txt(T, 'bildAlt', 'Bildbeschreibung', { ph: 'z.B. Wärmepumpen im Technikraum' }),
        txt(T, 'bildHinweis', 'Hinweis im Bild', { ph: 'z.B. Foto', hint: 'Bei Bildern, die mit KI bearbeitet wurden, «Visualisierung» eintragen.' })]),
      listEd(T, 'personen', 'Personen', { item: 'Person', hint: 'Gezeigt wird nur der Name, ohne Foto. Leer lassen, wenn keine Personen gezeigt werden sollen.',
        title: function (it) { return it.name; }, make: function () { return { name: '', rolle: '' }; },
        fields: function (it) { return [txt(it, 'name', 'Name'), txt(it, 'rolle', 'Funktion')]; } })];
  }
  function buildJobs(k) {
    var J = obj(S.c[k], 'jobs');
    return [aktiv(J), grp('Text', null, [txt(J, 'kicker', 'Kleine Zeile'), area(J, 'titel', 'Titel', { rows: 2 }), area(J, 'text', 'Text')]),
      listEd(J, 'liste', 'Stellen', { item: 'Stelle', make: function () { return { art: 'Festanstellung', titel: '', text: '' }; },
        fields: function (it) { return [txt(it, 'art', 'Art', { list: ['Festanstellung', 'Teilzeit', 'Lehrstelle', 'Spontanbewerbung'] }), txt(it, 'titel', 'Titel'), area(it, 'text', 'Text')]; } })];
  }
  /* Kurzantworten (Runde 35, Haustechnik): Fragen vor dem Kontakt, gleich gebaut wie die Fragen der Unterseiten */
  function buildHtFragen(k) {
    var F = obj(S.c[k], 'fragen');
    return [aktiv(F),
      grp('Text', 'Steht vor dem Kontakt. Nur Antworten, die sicher stimmen: keine Preise, keine Reaktionszeit, kein Gebiet.', [
        txt(F, 'kicker', 'Kleine Zeile', { ph: 'Kurzantworten' }), area(F, 'titel', 'Titel', { rows: 2, ph: 'Häufige Fragen.' }), area(F, 'text', 'Text (optional)')]),
      listEd(F, 'liste', 'Fragen', { item: 'Frage', num: true,
        hint: 'Die erste Frage ist offen. Die Telefonnummer der Firma in einer Antwort wird zum Link. Fragen und Antworten gehen auch als «Häufige Fragen» an Google.',
        title: function (it) { return val(it.frage).trim(); },
        make: function () { return { frage: '', antwort: '' }; },
        fields: function (it) { return [txt(it, 'frage', 'Frage'), area(it, 'antwort', 'Antwort', { rows: 3 }),
          txt(it, 'link', 'Link (optional)', { spell: false, ph: 'stoerungsdienst, #heizungsersatz oder https://…',
            hint: 'Adresse einer eingeschalteten Unterseite, ein Abschnitt dieser Seite (#…) oder eine Seite mit https. Ohne Text erscheint kein Link.' }),
          txt(it, 'linkText', 'Text des Links')]; } })];
  }
  function buildKontakt(k) {
    var co = S.c[k], x = obj(co, 'kontakt');
    return [grp('Text', null, [txt(x, 'kicker', 'Kleine Zeile'), area(x, 'titel', 'Titel', { rows: 2 }), area(x, 'text', 'Text')]),
      grp('Formular', 'Anfragen gehen fest an ' + MAIL[k] + '. Das ist auf dem Server eingestellt (api/config.php), damit die zwei Firmen nie vermischt werden.', [
        linesF(x, 'themen', 'Themen zur Auswahl', 'Ein Thema pro Zeile. Die Karten unter «Angebot» können ein Thema vorauswählen.', 6)])];
  }

  /* === R33 Unterseiten: Admin === */
  /* Unterseiten pro Firma (content.<firma>.seiten), live unter www.<domain>/<adresse>/ mit fertigem Text für Google (seite.php).
     Leistung: gehört zur Karte im Angebot mit demselben Titel. Referenz: zum Projekt mit demselben Namen. Gebiet: eigene Seite.
     Darstellung: assets/js/unterseiten.js. Listen und Knopf entstehen erst, wenn etwas eingetragen wird
     (sonst gälte schon das Öffnen als Änderung). */
  var US_TYPEN = [['leistung', 'Leistung (gehört zu einer Karte im Angebot)'], ['referenz', 'Referenz (gehört zu einem Projekt)'], ['gebiet', 'Gebiet']];
  var US_ARTEN = [['anfrage', 'Anfrage'], ['stoerung', 'Störung'], ['wartung', 'Wartung'], ['schnupperlehre', 'Schnupperlehre'], ['check', 'Check'],
    ['grundstueck', 'Grundstück oder Liegenschaft anbieten'], ['interessent', 'Interessent für Kauf oder Miete']];
  /* Diese Adressen gibt es auf dem Server schon (Ordner, Weiterleitungen der alten Website, .htaccess Regeln 2 bis 6) */
  var US_BESETZT = ['admin', 'api', 'assets', 'content', 'domains', 'uploads', 'haustechnik', 'unternehmen', 'services', 'kontakt',
    'wp-admin', 'wp-content', 'wp-includes', 'wp-json', 'feed', 'comments', 'category', 'tag', 'author', 'quote-post'];
  var US_SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
  /* Ordner ohne eigene Fotos (Zeichnungen, Bilder genau übereinander) und die ausgeschalteten KI-Bilder */
  var US_KEINE_FOTOS = /^assets\/(icons|fonts|schichten|zeitlinse|planhaus|durchblick|vergleich|flug|filme|adera-bauablauf|adera-haustechnik|rohinstallation)\/|logo|\/og-/;
  US_ARTEN.push(['bewertung', 'Bewertung (nur Immobilien)']);   /* Runde 35 */
  function usSeiten(k) { return Array.isArray(S.c[k].seiten) ? S.c[k].seiten.filter(function (x) { return x && typeof x === 'object'; }) : []; }
  function usDomain(k) {
    var E = S.c.einstellungen || {};
    return val(E[k === 'haustechnik' ? 'domainHaustechnik' : 'domainImmobilien']).trim().toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/\/.*$/, '') ||
      (k === 'haustechnik' ? 'aderapartner.ch' : 'aderaimmobilien.ch');
  }
  /* wie slugVon() in site.js: «Heizung und Wärmepumpen» -> «heizung-und-waermepumpen» */
  function usSlugVon(t) {
    var x = String(t || '').toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss');
    if (x.normalize) x = x.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    return x.replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80).replace(/-+$/, '');
  }
  function usSlugFehler(k, it) {
    var v = val(it.slug).trim();
    if (!v) return 'Die Adresse fehlt.';
    if (!US_SLUG.test(v) || v.length > 80) return 'Nur Kleinbuchstaben a–z, Zahlen und Bindestriche, ohne Umlaute, z.B. «heizung-waermepumpen».';
    if (US_BESETZT.indexOf(v) >= 0) return '«' + v + '» gibt es auf dem Server schon. Bitte eine andere Adresse wählen.';
    if (usSeiten(k).filter(function (x) { return val(x.slug).trim() === v; }).length > 1) return 'Diese Adresse gibt es zweimal.';
    return '';
  }
  /* Liste erst anlegen, wenn der erste Eintrag dazukommt */
  function usListe(o2, key, label, o) {
    if (Array.isArray(o2[key])) return listEd(o2, key, label, o);
    var box = h('div', { class: 'lst' });
    box.appendChild(h('div', { class: 'lst__head' }, [h('h2', { class: 'lst__t' }, [label, h('span', { class: 'lst__n', text: '0' })]),
      btn(o.item + ' hinzufügen', function () {
        o2[key] = [o.make()]; changed();
        var neu = listEd(o2, key, label, o);
        box.parentNode.replaceChild(neu, box);
        var f = neu.querySelector('.itm input, .itm textarea'); if (f) f.focus();
      }, 'btn--sm', 'plus')]));
    if (o.hint) box.appendChild(h('p', { class: 'grp__h', text: o.hint }));
    box.appendChild(h('p', { class: 'lst__empty', text: o.empty || 'Noch keine Einträge.' }));
    return box;
  }
  /* Fotos, die auf der Website schon vorkommen (auch die Bauablauf-Fotos .webp), dazu die mitgelieferten */
  function usFotos() {
    var m = {};
    JSON.stringify(S.c).replace(/"((?:assets|uploads)\/[^"]+\.(?:jpe?g|webp|png))"/g, function (x, u) { m[u.replace(/^(assets\/img\/.+)-(600|1200)\.jpg$/, '$1-900.jpg')] = 1; return x; });
    FOTOS.forEach(function (n) { m['assets/img/' + n + '-900.jpg'] = 1; });
    return Object.keys(m).filter(function (u) { return !US_KEINE_FOTOS.test(u); }).sort().map(function (u) { return { url: u, typ: 'image' }; });
  }
  function usFotoWahl(cb) {
    var d = dialog({ title: 'Foto von der Website wählen', head: true, wide: true, body: [
      h('p', { class: 'muted', style: 'margin-bottom:12px', text: 'Fotos, die auf der Website schon vorkommen. Neue Fotos unter «Hochladen».' }),
      gallery(usFotos(), function (x) { d.close(); cb(x.url); })] });
  }
  function usBild(o2, key, label, re, hint) {
    var box = h('div');
    function bau() {
      box.textContent = '';
      box.appendChild(media(o2, key, label, 'image', { path: true, on: re, hint: hint }));
      box.appendChild(h('div', { class: 'row', style: 'margin:-6px 0 16px' }, [btn('Foto von der Website', function () {
        usFotoWahl(function (u) { o2[key] = u; changed(); if (re) re(); bau(); });
      }, 'btn--sm btn--ghost', 'image')]));
    }
    bau();
    return box;
  }
  /* Vorschau rechts: die Unterseite statt der Firmenseite */
  function usZeigen(k, it) {
    var f = usSlugFehler(k, it);
    if (f) { toast(f, { err: true }); return; }
    preview(k, 'top', val(it.slug).trim());
    pvAuf();
  }
  function usVerwandt(k, it) {
    var andere = usSeiten(k).filter(function (x) { return x !== it && US_SLUG.test(val(x.slug).trim()); });
    var gew = function () { return Array.isArray(it.verwandt) ? it.verwandt.map(function (x) { return val(x).trim(); }) : lines(it.verwandt); };
    if (!andere.length) return null;
    return grp('Mehr dazu', 'Unten auf der Seite: Karten zu diesen Seiten. Ausgeschaltete Seiten führen zur Karte auf der Firmenseite.', andere.map(function (x) {
      var slug = val(x.slug).trim();
      var cb = h('input', { type: 'checkbox', class: 'sw__in' });
      cb.checked = gew().indexOf(slug) >= 0;
      cb.addEventListener('change', function () {
        var neu = gew().filter(function (y) { return y !== slug; });
        if (cb.checked) neu.push(slug);
        /* Reihenfolge wie in der Liste der Unterseiten */
        var ord = usSeiten(k).map(function (y) { return val(y.slug).trim(); });
        it.verwandt = neu.sort(function (a, b) { return ord.indexOf(a) - ord.indexOf(b); });
        changed();
      });
      return h('label', { class: 'sw' }, [cb, h('span', { class: 'sw__ui', 'aria-hidden': 'true' }),
        h('span', { class: 'sw__t' }, [val(x.titel).trim() || slug, h('small', { text: '/' + slug + '/' + (x.aktiv ? '' : ' (ausgeschaltet)') })])]);
    }));
  }
  function buildSeiten(k) {
    var co = S.c[k], dom = usDomain(k);
    var themen = function () { return [['', '(kein Thema)']].concat(lines(co.kontakt && co.kontakt.themen).map(function (t) { return [t, t]; })); };
    /* Liste mit einem Eintrag pro Zeile, gespeichert als Liste (wie in content.js) */
    var zeilen = function (o2, key, label, hint) {
      var ta = h('textarea', { class: 'in in--area', rows: 4 });
      ta.value = (Array.isArray(o2[key]) ? o2[key] : lines(o2[key])).join('\n');
      ta.addEventListener('input', function () { o2[key] = lines(ta.value); grow(ta); changed(); });
      return fld(label, ta, { hint: hint });
    };
    return [
      grp(null, 'Jede Unterseite hat eine eigene Adresse, z.B. www.' + dom + '/heizung-waermepumpen/, und erscheint mit ihrem Text bei Google. ' +
        'Links darauf gibt es nur, wenn sie eingeschaltet ist: im Angebot («Mehr zu …»), bei den Projekten, im Fuss und im Menü am Handy. ' +
        'Nur eigene Fotos, keine Gesichter, keine Autokennzeichen, keine fremden Logos. Nichts erfinden: Was nicht sicher ist, weglassen.', []),
      listEd(co, 'seiten', 'Unterseiten', {
        item: 'Unterseite', open: false, num: true, thumb: function (it) { return it.bild; },
        title: function (it) { return (val(it.titel).trim() || val(it.slug).trim()) + (it.aktiv ? '' : ' (aus)'); },
        make: function () {
          return { slug: '', typ: 'leistung', aktiv: false, titel: '', untertitel: '', kurz: '', bild: '', alt: '', hinweis: '',
            abschnitte: [], ablauf: [], fakten: [], fragen: [], verwandt: [], knopf: { text: '', art: 'anfrage' } };
        },
        fields: function (it, i, re) {
          var r35 = usR35(k, it);   /* R35 Immobilien: Felder je nach Art der Seite (Projekt, Projektdossier, Verkauf) */
          var warn = h('p', { class: 'fld__h fld__h--warn', hidden: true });
          var adr = h('p', { class: 'fld__h' });
          function pruefe() {
            var f = usSlugFehler(k, it);
            warn.hidden = !f; warn.textContent = f;
            adr.textContent = f ? '' : 'Adresse: www.' + dom + '/' + val(it.slug).trim() + '/';
          }
          var slugF = txt(it, 'slug', 'Adresse', { ph: 'z.B. heizung-waermepumpen', spell: false, req: true, on: function () { pruefe(); re(); },
            hint: 'Kleinbuchstaben, Zahlen und Bindestriche. Nach dem Livegang nicht mehr ändern, sonst gehen Links von Google ins Leere.' });
          slugF.appendChild(adr); slugF.appendChild(warn);
          var vorschlag = btn('Adresse aus dem Titel', function () {
            var v = usSlugVon(it.titel);
            if (!v) { toast('Zuerst einen Titel eintragen.', { err: true }); return; }
            it.slug = v; slugF.querySelector('input').value = v; pruefe(); re(); changed();
          }, 'btn--sm btn--ghost');
          pruefe();
          var an = sw(it, 'aktiv', 'Auf der Website zeigen', { main: true, redo: false,
            hint: 'Ausgeschaltet gibt es die Adresse nicht (Fehler 404), und keine Seite verlinkt darauf. In der Vorschau ist sie trotzdem zu sehen.' });
          an.querySelector('input').addEventListener('change', re);
          var kn = it.knopf && typeof it.knopf === 'object' ? it.knopf : {};
          /* Knopf erst anlegen, wenn etwas eingetragen wird */
          var knAn = function () { if (it.knopf !== kn) { it.knopf = kn; changed(); } };
          return [
            an,
            h('div', { class: 'row', style: 'margin-bottom:16px;flex-wrap:wrap' }, [btn('In der Vorschau zeigen', function () { usZeigen(k, it); }, 'btn--sm btn--ghost', 'eye')]),
            grp('Adresse und Art', null, [slugF, h('div', { class: 'row', style: 'margin:-6px 0 16px' }, [vorschlag]),
              pick(it, 'typ', 'Art der Seite', k === 'immobilien' ? US_TYPEN.concat([US_TYP_PROJEKT]) : US_TYPEN, { on: function () { re(); r35.art(); },
                hint: 'Eine Leistung gehört zur Karte im Angebot mit demselben Titel oder mit allen Wörtern der Adresse im Titel. Eine Referenz gehört zum Projekt mit demselben Namen (Immobilien, «Referenzen»).' })]),
            grp('Oben auf der Seite', null, [
              txt(it, 'titel', 'Titel', { req: true, max: 60, hint: 'Steht gross oben und als Titel bei Google (dazu kommt der Firmenname).' }),
              txt(it, 'untertitel', 'Untertitel', { hint: 'Eine kurze Zeile unter dem Titel.' }),
              txt(it, 'kurztitel', 'Kurzer Titel für Menü und Fuss', { max: 30, hint: 'Leer: der Titel. Für lange Titel, z.B. «Störungsdienst» statt einer ganzen Frage.' }),
              area(it, 'kurz', 'Kurztext', { max: 155, rows: 3, hint: 'Ein bis zwei Sätze. Steht unter dem Titel und bei Google unter dem Link. Höchstens 155 Zeichen.' }),
              usBild(it, 'bild', 'Grosses Foto', re, 'Nur eigene Fotos. Am besten im Querformat 3:2. Ohne Foto steht das Symbol der Leistung.'),
              txt(it, 'alt', 'Bildbeschrieb', { hint: 'Was auf dem Foto zu sehen ist. Für Suchmaschinen und Screenreader.' }),
              txt(it, 'hinweis', 'Hinweis im Bild', { list: ['Foto', 'Visualisierung auf Basis eigener Fotos'], hint: 'Eigene Fotos: «Foto» oder leer. Mit KI bearbeitete Fotos: «Visualisierung auf Basis eigener Fotos».' }),
              /* Runde 38: Ausschnitt im Fotokopf (Vollbild-Auftritt, vbKopf() in unterseiten.js) */
              txt(it, 'fokus', 'Bildausschnitt', { ph: '50% 50%', hint: 'Nur mit dem Vollbild-Auftritt: welcher Teil des Fotos sichtbar bleibt, z.B. «30% 50%» (links und rechts, oben und unten). Leer: der Ausschnitt der Karte im Angebot oder die Mitte.' })]),
            grp('Knopf', 'Der Knopf oben führt zum Kontaktformular auf dieser Seite. Daneben steht immer die Telefonnummer.', [
              txt(kn, 'text', 'Text auf dem Knopf', { ph: 'Anfrage stellen', on: knAn }),
              pick(kn, 'art', 'Art der Anfrage im Formular', US_ARTEN, { on: knAn, hint: 'So kommt die Anfrage mit der richtigen Art an (z.B. Störung oder Interessent).' }),
              pick(kn, 'thema', 'Thema im Formular', themen(), { on: knAn, hint: 'Leer: das Thema der Karte im Angebot. Die Themen stehen unter «Kontakt».' })]),
            r35.ohneProjekt(grp('Vorher – nachher', 'Zeigt den Vergleich aus dem Bereich «Vorher – nachher» dieser Firma auch auf dieser Seite, z.B. bei Badumbau oder Umbau und Sanierung. Er erscheint nur, wenn er dort eingeschaltet ist und Bilder hat. Hat ein Schritt im Ablauf eine Stufe, steht der Vergleich neben dem Ablauf und wechselt am PC beim Scrollen mit. Sonst steht er oben statt des grossen Fotos.', [
              sw(it, 'vergleich', 'Vorher – nachher auf dieser Seite zeigen')])),
            /* Runde 36: Kameraflug der Firma auf dieser Unterseite (site.js rundgang(), unterseiten.js) */
            grp('Kameraflug', 'Zeigt einen Kameraflug dieser Firma als eigenen Abschnitt nach dem ersten Abschnitt. Er erscheint nur, wenn er in seinem Bereich eingeschaltet ist und einen Film hat, auch wenn er dort «Auf der Startseite» aus hat.', [
              pick(it, 'flug', 'Kameraflug', [['', '(keiner)']].concat(FLUEGE.filter(function (f) { var R = S.c[k] && S.c[k][f]; return R && typeof R === 'object'; }).map(function (f) {
                var R = S.c[k][f], n = (FLUG_NAMEN[k] && FLUG_NAMEN[k][f]) || val(R.kicker).trim() || f;
                return [f, n + (R.aktiv ? '' : ' (noch aus)')];
              })))]),
            k === 'haustechnik' ? sw(it, 'check', 'Heizungsersatz-Check auf dieser Seite', { def: false, hint: 'Zeigt den Check nach dem Ablauf. Am besten nur auf der Unterseite Heizung und Wärmepumpen.' }) : null,
            r35.oben,
            usListe(it, 'fakten', 'Eckdaten', {
              item: 'Angabe', open: true, hint: 'Kurze Angaben oben auf der Seite, z.B. «Gebiet: Limmattal und Kanton Aargau». Nur, was sicher stimmt.',
              title: function (x) { return val(x.name).trim() + (val(x.wert).trim() ? ': ' + val(x.wert).trim() : ''); },
              make: function () { return { name: '', wert: '' }; },
              fields: function (x) { return [txt(x, 'name', 'Bezeichnung', { ph: 'z.B. Gebiet' }), txt(x, 'wert', 'Angabe', { ph: 'z.B. Limmattal und Kanton Aargau' })]; }
            }),
            usListe(it, 'abschnitte', 'Abschnitte', {
              item: 'Abschnitt', open: false, num: true, hint: 'Der Haupttext unter «Überblick»: je ein Zwischentitel, Text und auf Wunsch eine Liste.',
              make: function () { return { titel: '', text: '', liste: [] }; },
              fields: function (x) { return [txt(x, 'titel', 'Zwischentitel'), area(x, 'text', 'Text', { rows: 5, hint: 'Eine leere Zeile ergibt einen neuen Absatz.' }), zeilen(x, 'liste', 'Liste (freiwillig)', 'Ein Punkt pro Zeile.')]; }
            }),
            r35.mitte,
            r35.ohneProjekt(usListe(it, 'ablauf', 'Ablauf', {
              item: 'Schritt', open: false, num: true, thumb: function (x) { return x.bild; },
              hint: 'Die Schritte in der richtigen Reihenfolge, die Nummern setzt die Website. Ein Foto pro Schritt ist freiwillig (dann alle mit Foto).',
              make: function () { return { titel: '', text: '' }; },
              fields: function (x, j, re2) {
                var V = co.vergleich || {}, st = (V.stufen || []).filter(function (v) { return v && val(v.bild).trim(); }).slice(0, 3);
                var stufen = [['', '(keine)']].concat(st.map(function (v, n) { return [String(n), (n + 1) + ' – ' + (val(v.name).trim() || 'Stufe ' + (n + 1))]; }));
                return [txt(x, 'titel', 'Titel'), area(x, 'text', 'Text', { rows: 2 }), usBild(x, 'bild', 'Foto (freiwillig)', re2), txt(x, 'alt', 'Bildbeschrieb'),
                  txt(x, 'hinweis', 'Hinweis im Bild', { list: ['Foto', 'Visualisierung', 'Visualisierung auf Basis eigener Fotos'], hint: 'Nur mit Foto. Bilder von der KI: «Visualisierung».' }),
                  pick(x, 'stufe', 'Stufe im Vorher – nachher', stufen, { hint: 'Nur wenn oben «Vorher – nachher auf dieser Seite zeigen» an ist: Beim Scrollen zu diesem Schritt zeigt der Vergleich am PC diese Stufe.' })];
              }
            })),
            usListe(it, 'galerie', 'Fotos', {
              item: 'Foto', open: false, thumb: function (x) { return x.bild; },
              hint: 'Fotostrecke, vor allem bei Referenzen. Das erste Foto steht gross. Nur eigene Fotos, ohne Personen, ohne Adressen.',
              title: function (x) { return val(x.titel).trim() || val(x.alt).trim() || fileName(x.bild); },
              make: function () { return { bild: '', alt: '', hinweis: '' }; },
              fields: function (x, j, re2) {
                return [usBild(x, 'bild', 'Foto', re2), txt(x, 'alt', 'Bildbeschrieb', { hint: 'Was auf dem Foto zu sehen ist.' }),
                  txt(x, 'titel', 'Zeile unter dem Foto (freiwillig)'),
                  pick(x, 'format', 'Format', [['', 'Quer'], ['hoch', 'Hoch']], { hint: 'Sind alle Fotos hoch, stehen sie nebeneinander im Hochformat.' }),
                  txt(x, 'hinweis', 'Hinweis im Bild', { list: ['Foto', 'Visualisierung auf Basis eigener Fotos'], hint: 'Mit KI bearbeitete Fotos: «Visualisierung auf Basis eigener Fotos».' })];
              }
            }),
            r35.unten,
            usListe(it, 'fragen', 'Häufige Fragen', {
              item: 'Frage', open: false, num: true, hint: 'Fragen, die Kunden wirklich stellen. Die Antwort kurz und sachlich.',
              title: function (x) { return val(x.frage).trim(); },
              make: function () { return { frage: '', antwort: '' }; },
              fields: function (x) { return [txt(x, 'frage', 'Frage'), area(x, 'antwort', 'Antwort', { rows: 4 })]; }
            }),
            usVerwandt(k, it)
          ];
        }
      })
    ];
  }
  /* Hinweise (oben rechts «Hinweise») */
  function usChecks(c, w) {
    FIRMEN.forEach(function (k) {
      var n = (c[k] && c[k].firma && c[k].firma.name) || NAME[k];
      (Array.isArray(c[k] && c[k].seiten) ? c[k].seiten : []).forEach(function (s, i) {
        if (!s || typeof s !== 'object') return;
        var name = val(s.titel).trim() || val(s.slug).trim() || 'Nr. ' + (i + 1);
        var f = usSlugFehler(k, s);
        if (f) w(k + '-seiten', n + ', Unterseite «' + name + '»: ' + f, !s.aktiv);
        if (!s.aktiv) return;
        if (!val(s.titel).trim()) w(k + '-seiten', n + ', Unterseite «' + name + '»: Der Titel fehlt.');
        if (val(s.bild).trim() && !val(s.alt).trim()) w(k + '-seiten', n + ', Unterseite «' + name + '»: Beim grossen Foto fehlt der Bildbeschrieb.');
        if (!val(s.kurz).trim()) w(k + '-seiten', n + ', Unterseite «' + name + '»: Der Kurztext für Google fehlt.', true);
        else if (val(s.kurz).length > 155) w(k + '-seiten', n + ', Unterseite «' + name + '»: Der Kurztext ist länger als 155 Zeichen. Google kürzt ihn.', true);
        usR35Checks(k, s, function (t, leicht) { w(k + '-seiten', n + ', Unterseite «' + name + '»: ' + t, leicht); });   /* R35 Immobilien */
      });
    });
  }
  /* === Ende R33 Unterseiten: Admin === */
  /* === R35 Immobilien: Admin (Projekt im Verkauf, Projektdossier, Verkauf, «Im Verkauf») ===
     Darstellung im Block «R35 Immobilien» in assets/js/unterseiten.js, Text für Google in seite.php (us_text_projekt).
     Felder je nach Art der Seite, nur bei Immobilien. Wechselt die Art, baut usR35() seine Kästen neu; die anderen
     Felder bleiben, Ablauf und Vorher – nachher sind beim Projekt ausgeblendet (die Seite zeigt sie dort nicht). */
  var US_TYP_PROJEKT = ['projekt', 'Projekt im Verkauf (eigene Seite mit Wohnungen, Stand und Unterlagen)'];
  /* Liste mit einem Eintrag pro Zeile, gespeichert als Liste (wie zeilen() in buildSeiten) */
  function usZeilenFeld(o2, key, label, hint) {
    var ta = h('textarea', { class: 'in in--area', rows: 5 });
    ta.value = (Array.isArray(o2[key]) ? o2[key] : lines(o2[key])).join('\n');
    ta.addEventListener('input', function () { o2[key] = lines(ta.value); grow(ta); changed(); });
    return fld(label, ta, { hint: hint });
  }
  function usR35(k, it) {
    var oben = h('div'), mitte = h('div'), unten = h('div'), weg = [];
    function typ() { return val(it.typ) || 'leistung'; }
    function bau() {
      [oben, mitte, unten].forEach(function (b) { b.textContent = ''; });
      weg.forEach(function (el) { el.style.display = typ() === 'projekt' ? 'none' : ''; });
      if (k !== 'immobilien') return;
      if (typ() === 'projekt') { add(oben, usProjektOben(it)); add(mitte, usProjektWohnungen(it)); add(unten, usProjektUnten(it)); }
      else if (typ() === 'referenz') add(mitte, usStationenFeld(it));
      else add(oben, usVerkaufFelder(it));
    }
    bau();
    return { oben: oben, mitte: mitte, unten: unten, art: bau, ohneProjekt: function (el) { if (el) { weg.push(el); el.style.display = typ() === 'projekt' ? 'none' : ''; } return el; } };
  }
  /* Projekt: Angaben, Stand und «Das macht das Projekt aus» */
  function usProjektOben(it) {
    return [
      grp('Projekt im Verkauf', 'Nur echte Angaben, nichts schätzen. Was noch nicht feststeht, leer lassen: Leere Teile erscheinen nicht. ' +
        'Der Knopf heisst «Vormerken» (wenn oben nichts anderes steht) und führt zur Interessentenliste («Kaufen oder mieten»), mit dem Projekt in den Bemerkungen. ' +
        'Am Schluss der Seite steht immer: «Visualisierungen zeigen das Projekt beispielhaft. Es gelten die Baupläne, der Baubeschrieb und der Kaufvertrag.»', [
        txt(it, 'gemeinde', 'Gemeinde', { ph: 'z.B. Würenlingen AG', hint: 'Nur die Gemeinde mit Kanton, nie Strasse oder Hausnummer.' }),
        txt(it, 'art', 'Art', { ph: 'z.B. Mehrfamilienhaus mit 8 Eigentumswohnungen' }),
        pick(it, 'einheit', 'Es geht um', [['', 'Wohnungen'], ['haus', 'Häuser (z.B. Reihenhäuser)']], { hint: 'Ändert nur die Wörter auf der Seite («Wohnung» oder «Haus»).' }),
        txt(it, 'bezug', 'Bezug', { ph: 'z.B. Frühling 2028', hint: 'Nur, wenn der Termin feststeht.' }),
        txt(it, 'standText', 'Stand in einem Satz', { ph: 'z.B. Die Baubewilligung liegt vor.' }),
        txt(it, 'aktualisiert', 'Stand der Angaben', { ph: 'z.B. Januar 2027', hint: 'Zeigt, wie aktuell Preise und Status sind. Bei jeder Änderung anpassen.' })]),
      usListe(it, 'stand', 'Stand', {
        item: 'Meilenstein', open: false, num: true, hint: 'z.B. Baubewilligung, Baubeginn, Rohbau, Bezug. Erledigte einschalten, der erste offene gilt als aktuell.',
        title: function (x) { return val(x.titel).trim() + (val(x.datum).trim() ? ' (' + val(x.datum).trim() + ')' : '') + (x.erledigt ? ', erledigt' : ''); },
        make: function () { return { titel: '', datum: '', erledigt: false }; },
        fields: function (x) {
          return [txt(x, 'titel', 'Meilenstein', { list: ['Baubewilligung', 'Verkaufsstart', 'Baubeginn', 'Rohbau', 'Innenausbau', 'Bezug'] }),
            txt(x, 'datum', 'Datum oder Zeitraum', { ph: 'z.B. März 2027' }), sw(x, 'erledigt', 'Erledigt')];
        }
      }),
      usListe(it, 'highlights', 'Das macht das Projekt aus', {
        item: 'Punkt', open: false, num: true, max: 4, hint: 'Zwei bis vier Punkte, sachlich und überprüfbar, ohne Werbesprache.',
        make: function () { return { titel: '', text: '' }; },
        fields: function (x) { return [txt(x, 'titel', 'Titel'), area(x, 'text', 'Text', { rows: 3 })]; }
      })];
  }
  /* Projekt: Wohnungsspiegel (Status «vergeben» wie im Modell objekt3d gilt als verkauft) */
  function usProjektWohnungen(it) {
    var ST = [['frei', 'Frei'], ['reserviert', 'Reserviert'], ['verkauft', 'Verkauft']];
    return [
      grp('Wohnungen', 'Am PC eine Tabelle mit Filter, daneben ein Schema des Hauses nach Geschoss (sobald die Wohnungen ein Geschoss haben), am Handy Karten. ' +
        'Bei reservierten und verkauften Wohnungen steht kein Preis.', [
        txt(it, 'wohnungenHinweis', 'Satz unter dem Zähler der Wohnungen (freiwillig)', { ph: 'z.B. Parkplätze in der Einstellhalle werden separat verkauft.' })]),
      /* Name genau «Wohnungsspiegel»: so steht die Liste bei der Suche «Was brauchst du?» zuoberst */
      usListe(it, 'wohnungen', 'Wohnungsspiegel', {
        item: 'Wohnung', open: false, num: true,
        title: function (x) {
          var st = ST.filter(function (y) { return y[0] === val(x.status); })[0];
          var z = val(x.zimmer).trim().replace(/^(\d+)[.,]5$/, '$1½');
          return [val(x.nr).trim(), z ? z + ' Zimmer' : '', st ? st[1] : val(x.status).trim()].filter(Boolean).join(' · ');
        },
        make: function () { return { nr: '', haus: '', geschoss: '', zimmer: '', flaeche: '', aussen: '', aussenArt: '', preis: '', status: 'frei', pdf: '' }; },
        fields: function (x) {
          return [txt(x, 'nr', 'Nummer', { ph: 'z.B. 1.02' }),
            txt(x, 'haus', 'Haus (freiwillig)', { ph: 'z.B. Haus A', hint: 'Nur bei mehreren Häusern. Jedes Haus ist eine Spalte im Schema.' }),
            txt(x, 'geschoss', 'Geschoss', { list: ['UG', 'EG', '1. OG', '2. OG', '3. OG', '4. OG', 'Attika'], hint: 'z.B. EG, 1. OG, Attika. Daraus entsteht das Schema.' }),
            txt(x, 'zimmer', 'Zimmer', { ph: 'z.B. 3½', mode: 'decimal' }),
            txt(x, 'flaeche', 'Wohnfläche in m²', { ph: 'z.B. 92.5', mode: 'decimal' }),
            txt(x, 'aussen', 'Aussenfläche in m² (freiwillig)', { ph: 'z.B. 14', mode: 'decimal' }),
            txt(x, 'aussenArt', 'Art der Aussenfläche', { list: ['Balkon', 'Loggia', 'Terrasse', 'Gartensitzplatz', 'Dachterrasse'] }),
            txt(x, 'preis', 'Preis in CHF', { ph: 'z.B. 890000 oder «auf Anfrage»', hint: 'Leer: «Preis folgt». Eine Zahl erscheint als «CHF 890’000».' }),
            pick(x, 'status', 'Status', ST),
            media(x, 'pdf', 'Grundriss (PDF, freiwillig)', 'pdf', { path: true })];
        }
      })];
  }
  /* Projekt: Kurzbaubeschrieb, Lage, Baufortschritt und Unterlagen */
  function usProjektUnten(it) {
    var la = it.lage && typeof it.lage === 'object' ? it.lage : {};
    /* «lage» erst anlegen, wenn etwas eingetragen wird (sonst gälte schon das Öffnen als Änderung) */
    var laAn = function () { if (it.lage !== la) { it.lage = la; changed(); } };
    return [
      usListe(it, 'baubeschrieb', 'Kurzbaubeschrieb', {
        item: 'Reiter', open: false, num: true, hint: 'Pro Reiter ein Titel und die Punkte, eine Zeile pro Punkt. Nur, was im Baubeschrieb steht.',
        make: function () { return { titel: '', punkte: [] }; },
        fields: function (x) {
          return [txt(x, 'titel', 'Titel', { list: ['Bauweise', 'Heizung und Energie', 'Küche', 'Bad', 'Böden und Wände', 'Fenster und Sonnenschutz', 'Umgebung'] }),
            usZeilenFeld(x, 'punkte', 'Punkte', 'Ein Punkt pro Zeile.')];
        }
      }),
      grp('Lage', 'Nur die Gemeinde, nie Strasse oder Hausnummer. Distanzen nur mit Quelle (z.B. Fahrplan, Karte), sonst weglassen.', [
        area(la, 'text', 'Text', { rows: 4, on: laAn }),
        txt(la, 'hinweis', 'Hinweis unter dem Text (freiwillig)', { ph: 'z.B. Fahrzeiten laut Fahrplan, Stand Januar 2027', on: laAn }),
        usListe(la, 'distanzen', 'Distanzen', {
          item: 'Ziel', open: false, num: true, title: function (x) { return [val(x.minuten).trim() ? val(x.minuten).trim() + ' Min.' : '', val(x.ziel).trim()].filter(Boolean).join(' '); },
          make: function () { laAn(); return { ziel: '', minuten: '', mittel: '' }; },
          fields: function (x) {
            return [txt(x, 'ziel', 'Ziel', { ph: 'z.B. Bahnhof' }), txt(x, 'minuten', 'Minuten', { ph: 'z.B. 5', mode: 'numeric' }),
              txt(x, 'mittel', 'Unterwegs', { list: ['zu Fuss', 'mit dem Velo', 'mit dem Bus', 'mit dem Zug', 'mit dem Auto'] })];
          }
        })]),
      usListe(it, 'fortschritt', 'Baufortschritt', {
        item: 'Foto', open: false, thumb: function (x) { return x.bild; },
        hint: 'Eigene Fotos von der Baustelle mit Datum. Keine Personen, keine Autokennzeichen, keine fremden Logos.',
        title: function (x) { return val(x.datum).trim() || val(x.alt).trim() || fileName(x.bild); },
        make: function () { return { bild: '', alt: '', datum: '', hinweis: 'Foto' }; },
        fields: function (x, j, re2) {
          return [usBild(x, 'bild', 'Foto', re2), txt(x, 'alt', 'Bildbeschrieb'), txt(x, 'datum', 'Datum', { ph: 'z.B. März 2027' }),
            txt(x, 'hinweis', 'Hinweis im Bild', { list: ['Foto'], hint: 'Eigene Fotos: «Foto».' })];
        }
      }),
      usListe(it, 'unterlagen', 'Unterlagen', {
        item: 'Unterlage', open: false, num: true,
        hint: 'z.B. Verkaufsdokumentation, Baubeschrieb, Preisliste. Als PDF hochladen oder «Auf Anfrage» einschalten: Dann führt die Zeile zum Kontakt, der Titel kommt in die Nachricht.',
        title: function (x) { return val(x.titel).trim() + (x.aufAnfrage && !val(x.datei).trim() ? ' (auf Anfrage)' : ''); },
        make: function () { return { titel: '', datei: '', aufAnfrage: false }; },
        fields: function (x) {
          return [txt(x, 'titel', 'Titel', { list: ['Verkaufsdokumentation', 'Baubeschrieb', 'Preisliste', 'Pläne'] }),
            media(x, 'datei', 'Datei (PDF)', 'pdf', { path: true }), sw(x, 'aufAnfrage', 'Auf Anfrage (ohne Datei)')];
        }
      })];
  }
  /* Referenz: Stationen machen sie zum Projektdossier */
  function usStationenFeld(it) {
    return usListe(it, 'stationen', 'Stationen (Projektdossier)', {
      item: 'Station', open: false, num: true, thumb: function (x) { return Array.isArray(x.bilder) && x.bilder[0] ? x.bilder[0].bild : ''; },
      hint: 'Mit Stationen wird die Referenz zum Projektdossier: Kasten «Projektdaten» aus den Eckdaten, dann die Stationen mit eigenen Fotos, dann die Fragen. ' +
        'Ablauf und Fotos der Seite erscheinen dann nicht mehr. Nur echte Fotos mit dem Hinweis «Foto», keine Visualisierungen.',
      make: function () { return { titel: '', zeit: '', text: '', bilder: [] }; },
      fields: function (x) {
        return [txt(x, 'titel', 'Titel', { ph: 'z.B. Rohbau' }), txt(x, 'zeit', 'Zeit (freiwillig)', { ph: 'z.B. Juli bis September 2025' }), area(x, 'text', 'Text', { rows: 2 }),
          usListe(x, 'bilder', 'Fotos', {
            item: 'Foto', open: false, max: 6, thumb: function (b) { return b.bild; }, hint: 'Höchstens 6 Fotos pro Station.',
            title: function (b) { return val(b.titel).trim() || val(b.alt).trim() || fileName(b.bild); },
            make: function () { return { bild: '', alt: '', titel: '', hinweis: 'Foto' }; },
            fields: function (b, n, re3) {
              return [usBild(b, 'bild', 'Foto', re3), txt(b, 'alt', 'Bildbeschrieb'), txt(b, 'titel', 'Zeile unter dem Foto (freiwillig)', { ph: 'z.B. Juli 2025' }),
                txt(b, 'hinweis', 'Hinweis im Bild', { list: ['Foto'], hint: 'Echte eigene Fotos: «Foto».' })];
            }
          })];
      }
    });
  }
  /* Leistung und Gebiet: Beispielwohnung, Kasten «Neue Projekte», Zeile unter dem Vergleich */
  function usVerkaufFelder(it) {
    return grp('Weitere Teile', null, [
      sw(it, 'grundriss', 'Beispielwohnung zeigen', { hint: 'Der Grundriss mit drei Blicken und dem Wechsel Plan / 3D aus «Angebot», mit dem Hinweis «Beispielwohnung. Visualisierung.». Passt zu Verkauf und Vermietung.' }),
      sw(it, 'vormerken', 'Kasten «Neue Projekte» zeigen', { hint: 'Mit dem Knopf «Vormerken» zur Interessentenliste. Erscheint nur, wenn die Interessentenliste eingeschaltet ist.' }),
      txt(it, 'vergleichText', 'Zeile unter dem Vorher – nachher (freiwillig)', { ph: 'z.B. Visualisierung. Beispiel, keine Referenz.', hint: 'Nur auf dieser Seite. Leer: die Zeile aus dem Bereich «Vorher – nachher».' })]);
  }
  /* Hinweise zu einer eingeschalteten Unterseite (oben rechts «Hinweise») */
  function usR35Checks(k, s, w) {
    if (k !== 'immobilien') return;
    var ADR = /\b\d{4}\b|strasse\b|str\.|weg\s+\d|gasse\b|platz\s+\d|\b\d+[a-z]?\s*$/i;
    if (s.typ === 'projekt') {
      if (!val(s.gemeinde).trim()) w('Die Gemeinde fehlt.');
      else if (ADR.test(val(s.gemeinde))) w('Bei der Gemeinde nur Ort und Kanton, ohne Postleitzahl, Strasse oder Hausnummer.');
      var L = s.lage && typeof s.lage === 'object' ? s.lage : {};
      if (/strasse\b|str\.|gasse\b|\b\w+weg\s+\d/i.test(val(L.text))) w('Im Text zur Lage steht vielleicht eine Strasse. Nur die Gemeinde nennen.');
      if (!(Array.isArray(s.wohnungen) && s.wohnungen.length)) w('Es sind keine Wohnungen eingetragen.', true);
      if ((Array.isArray(s.galerie) ? s.galerie : []).some(function (x) { return x && val(x.bild).trim() && !val(x.hinweis).trim(); }))
        w('Bei einem Bild fehlt der Hinweis («Visualisierung» oder «Foto»).');
    }
    if (s.typ === 'referenz' && Array.isArray(s.stationen)) s.stationen.forEach(function (x) {
      (x && Array.isArray(x.bilder) ? x.bilder : []).forEach(function (b) {
        if (b && /visualisierung/i.test(val(b.hinweis))) w('In den Stationen steht ein Bild mit «Visualisierung». Eine Referenz zeigt nur echte Fotos.');
        else if (b && val(b.bild).trim() && !val(b.alt).trim()) w('Bei einem Foto in den Stationen fehlt der Bildbeschrieb.');
      });
    });
  }
  /* Startseite: «Im Verkauf» nach den Referenzen, mit einer Karte pro eingeschaltetem Projekt */
  function buildVermarktung(k) {
    var V = obj(S.c[k], 'vermarktung');
    var pj = usSeiten(k).filter(function (x) { return x.typ === 'projekt'; });
    var info = pj.length ? 'Projekte: ' + pj.map(function (x) { return (val(x.titel).trim() || val(x.slug).trim()) + (x.aktiv ? '' : ' (aus)'); }).join(', ') + '.'
      : 'Noch keine Projekte. Unter «Unterseiten» eine Seite mit der Art «Projekt im Verkauf» anlegen.';
    return [aktiv(V, 'Erscheint nur, wenn mindestens ein Projekt eingeschaltet ist. Ausgeschaltet bleibt alles gespeichert.'),
      grp('Text', info, [txt(V, 'kicker', 'Kleine Zeile', { ph: 'Im Verkauf' }), area(V, 'titel', 'Titel', { rows: 2, ph: 'Aktuelle Projekte.' }), area(V, 'text', 'Text (freiwillig)')]),
      grp('Welche Projekte', 'Leer: alle eingeschalteten Projekte in der Reihenfolge der Unterseiten. Sonst eine Adresse pro Zeile, z.B. «beispielprojekt».', [
        usZeilenFeld(V, 'seiten', 'Adressen (freiwillig)', 'Eine Adresse pro Zeile.')])];
  }
  /* === Ende R35 Immobilien: Admin === */

  function buildImpressum(k) {
    var im = obj(S.c[k], 'impressum');
    var empty = ['sitz', 'uid'].some(function (f) { return !val(im[f]).trim(); });
    return [
      empty ? h('div', { class: 'msg msg--warn', text: 'Es fehlen Pflichtangaben. Die Angaben stehen im Handelsregister (zefix.ch).' }) : null,
      grp(NAME[k], 'Erscheint auf der Seite Impressum, auf der Domain dieser Firma nur diese Firma. Adresse, Telefon und E-Mail kommen aus «Firma & Farben». Personen stehen bewusst nicht im Impressum.', [
        txt(im, 'sitz', 'Sitz', { req: true, ph: 'Spreitenbach (AG)', hint: 'Wie im Handelsregister (zefix.ch).' }),
        txt(im, 'register', 'Handelsregister', { ph: 'Handelsregister des Kantons Aargau' }),
        txt(im, 'firmennummer', 'Firmennummer', { ph: 'CH-400.…', spell: false, hint: 'Freiwillig, neben der UID nicht nötig.' }),
        txt(im, 'uid', 'UID', { req: true, ph: 'CHE-123.456.789', spell: false }),
        txt(im, 'mwst', 'MWST-Nummer', { ph: 'CHE-123.456.789 MWST', spell: false, hint: 'Nur wenn die Firma im MWST-Register eingetragen ist (uid.admin.ch). Sonst leer lassen.' })
      ])];
  }

  /* ---------- Rechtliches ---------- */
  function mdHelp() { return 'Formatierung: «## Titel» am Zeilenanfang ergibt einen Zwischentitel, «- » eine Aufzählung, eine leere Zeile einen neuen Absatz. E-Mail-Adressen und Links werden automatisch verlinkt.'; }
  function buildRechtImpressum() {
    var r = obj(S.c, 'rechtliches');
    return [grp(null, null, [txt(r, 'stand', 'Stand', { ph: 'z.B. Dezember 2026', hint: 'Steht unten auf Impressum und Datenschutz.' }),
      area(r, 'impressumText', 'Text unter den Firmenangaben', { rows: 12, md: true, hint: mdHelp() + ' {logos} wird zum Satz über die Logos von suissetec und Lehrbetrieb, aber nur dort, wo die Logos auch stehen.' })])];
  }
  function buildDatenschutz() {
    var r = obj(S.c, 'rechtliches');
    return [
      h('div', { class: 'msg msg--info', text: 'Wird etwas an der Website geändert, das Daten betrifft (z.B. Google Maps einbetten, Analyse-Tools, Newsletter), muss die Datenschutzerklärung angepasst werden.' }),
      grp(null, null, [
        txt(r, 'hoster', 'Hosting-Anbieter', { req: true, ph: 'z.B. Firmenname AG, Ort, Schweiz', hint: 'Wird im Text bei {hoster} eingesetzt. Leer steht dort «unserem Hosting-Anbieter».' }),
        area(r, 'datenschutz', 'Datenschutzerklärung', { rows: 20, md: true, hint: mdHelp() + ' Platzhalter: {verantwortlich} (auf der Domain einer Firma nur diese Firma, sonst beide), {anfrage} (wohin das Formular geht), {hoster}.' +
          ' Am Ende einer Zeile oder eines Zwischentitels: {nur:haustechnik} oder {nur:immobilien} zeigt den Absatz oder Abschnitt nur bei dieser Firma (auf der Adresse ohne Firma bei beiden), {nur:statistik} oder {ohne:statistik} nur mit oder nur ohne eingeschaltete Statistik (Einstellungen).' })])];
  }

  /* ---------- Bilder & Dateien ---------- */
  function allMedia() {
    if (S.mode === 'server') {
      if (S.medien) return Promise.resolve(S.medien);
      return guard(function () { return api('medien.php'); })().then(function (d) { S.medien = d.dateien; return S.medien; });
    }
    var used = {};
    JSON.stringify(S.c).replace(/"((?:assets\/img|uploads)\/[^"]+\.(?:jpe?g|png|webp|mp4|pdf))"/g, function (m, u) { used[u] = 1; return m; });
    var out = S.lokalDateien.slice();
    Object.keys(used).forEach(function (u) { if (!/^assets\/img\/.+-900\.jpg$/.test(u)) out.push({ url: u, typ: /\.mp4$/.test(u) ? 'video' : /\.pdf$/.test(u) ? 'pdf' : 'image' }); });
    FOTOS.forEach(function (n) { out.push({ url: 'assets/img/' + n + '-900.jpg', typ: 'image', mitgeliefert: true }); });
    return Promise.resolve(out);
  }
  function gallery(items, onPick) {
    var json = JSON.stringify(S.c);
    if (!items.length) return h('p', { class: 'lst__empty', text: 'Noch keine Dateien.' });
    return h('div', { class: 'gal' }, items.map(function (m) {
      var inUse = json.indexOf('"' + m.url + '"') >= 0;
      return h('button', { type: 'button', class: 'gal__i', title: m.url, onclick: function () { onPick(m); } }, [
        m.typ === 'image' && !fehlt(m.url) ? h('img', { src: thumb(m.url), alt: '', loading: 'lazy' }) : h('div', { class: 'gal__f', html: ic(m.typ === 'video' ? 'film' : m.typ === 'image' ? 'image' : 'doc') }),
        h('span', { class: 'gal__n', text: fileName(m.url) }),
        m.groesse ? h('span', { text: kb(m.groesse) + (m.mitgeliefert ? ' · mitgeliefert' : '') }) : (m.mitgeliefert ? h('span', { text: 'mitgeliefert' }) : null),
        inUse ? h('span', { class: 'gal__use', text: 'verwendet' }) : null
      ]);
    }));
  }
  function pickMedia(kind, cb, maxMb) {
    var body = h('div', null, h('p', { class: 'muted', text: 'Lädt …' }));
    var d = dialog({ title: kind === 'image' ? 'Bild auswählen' : kind === 'video' ? 'Video auswählen' : 'PDF auswählen', head: true, wide: true, body: body });
    allMedia().then(function (list) {
      body.textContent = '';
      body.appendChild(h('div', { class: 'row', style: 'margin-bottom:14px' }, [btn('Neue Datei hochladen', function () { chooseFile(kind, function (u) { d.close(); cb(u); }, maxMb); }, 'btn--sm', 'upload')]));
      body.appendChild(gallery(list.filter(function (m) { return m.typ === kind; }), function (m) { d.close(); cb(m.url); }));
    }, function (e) { body.textContent = ''; body.appendChild(h('p', { class: 'err', text: e.message })); });
  }
  var ACCEPT = { image: 'image/jpeg,image/png,image/webp,image/heic,image/heif,.heic', video: 'video/mp4,.mp4,.m4v', pdf: 'application/pdf,.pdf' };
  function chooseFile(kind, cb, maxMb) { chooseRaw(ACCEPT[kind], false, function (files) { uploadFile(files[0], kind, maxMb).then(cb, errToast); }); }

  /* Bilder vor dem Hochladen verkleinern (schneller, und Handyfotos passen unter die Server-Grenze) */
  function shrink(file, maxPx, quality) {
    return loadImage(file).then(function (im) {
      var iw = im.width || im.naturalWidth, ih = im.height || im.naturalHeight, k = Math.min(1, maxPx / Math.max(iw, ih));
      var cv = D.createElement('canvas'); cv.width = Math.round(iw * k); cv.height = Math.round(ih * k);
      var ctx = cv.getContext('2d');
      ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, cv.width, cv.height);
      ctx.drawImage(im, 0, 0, cv.width, cv.height);
      if (im.close) im.close();
      return new Promise(function (r, j) {
        cv.toBlob(function (b) { if (b) r({ blob: b, canvas: cv }); else j(new Error('Das Bild ist zu gross für diesen Browser. Bitte zuerst verkleinern und nochmals hochladen.')); }, 'image/jpeg', quality);
      });
    });
  }
  function baseName(n) { return String(n || 'datei').replace(/\.[^.]+$/, ''); }
  /* maxMb: eigene Grenze, z.B. 30 MB für Filme, die auf der Website von selbst laufen (Startfilm, Karten) */
  function uploadFile(file, kind, maxMb) {
    if (!file) return Promise.reject(new Error('Keine Datei.'));
    var isHeic = /hei[cf]$/i.test(file.type) || /\.hei[cf]$/i.test(file.name);
    if (kind === 'video' && !(/^video\/mp4$/i.test(file.type) || /\.(mp4|m4v)$/i.test(file.name))) return Promise.reject(new Error('Videos bitte als MP4 hochladen. iPhone-Videos (.mov) zuerst als MP4 speichern oder unter «Bauablauf» die Bildfolge verwenden.'));
    if (maxMb && file.size > maxMb * 1048576) return Promise.reject(new Error('Der Film ist zu gross (' + kb(file.size) + '). Erlaubt sind ' + maxMb + ' MB. Bitte kürzer oder stärker komprimiert als MP4 speichern.'));
    if (kind === 'pdf' && !/pdf/i.test(file.type + file.name)) return Promise.reject(new Error('Hier bitte ein PDF hochladen.'));
    if (S.mode === 'lokal') {
      if (kind !== 'image') {
        var u = URL.createObjectURL(file);
        S.lokalDateien.unshift({ url: u, typ: kind });
        toast('Ohne Server bleibt die Datei nur, bis diese Seite neu geladen wird.');
        return Promise.resolve(u);
      }
      return shrink(file, 1600, 0.84).then(function (r) {
        var data = r.canvas.toDataURL('image/jpeg', 0.84);
        S.lokalDateien.unshift({ url: data, typ: 'image' });
        toast('Ohne Server wird das Bild nur in diesem Browser gespeichert.');
        return data;
      });
    }
    var lim = (S.status && S.status.limits) || {};
    var maxPhp = bytes(S.status && S.status.uploadMax) || 0;
    var prep = Promise.resolve({ blob: file, name: file.name });
    if (kind === 'image' && (isHeic || file.size > 4 * 1048576 || (maxPhp && file.size > maxPhp))) {
      prep = shrink(file, lim.imageMaxPx || 2400, 0.88).then(function (r) { return { blob: r.blob, name: baseName(file.name) + '.jpg' }; });
    }
    return prep.then(function (p) {
      var max = (kind === 'image' ? lim.imageMb || 15 : kind === 'video' ? lim.videoMb || 120 : lim.pdfMb || 20) * 1048576;
      if (maxPhp) max = Math.min(max, maxPhp);
      if (p.blob.size > max) throw new Error('Die Datei ist zu gross (' + kb(p.blob.size) + '). Erlaubt sind ' + kb(max) + (maxPhp && max === maxPhp ? '. Die Grenze kann der Hoster erhöhen (upload_max_filesize).' : '.'));
      var t = toast('«' + p.name + '» wird hochgeladen …', { sticky: true, progress: 0 });
      var f = new FormData();
      f.append('file', p.blob, p.name);
      return guard(function () { return send('upload.php', f, function (q) { t.set(null, q); }); })().then(function (d) {
        t.close(); S.medien = null;
        toast('Hochgeladen.');
        return d.url;
      }, function (e) { t.close(); throw e; });
    });
  }

  function buildMedien() {
    var box = h('div', null, h('p', { class: 'muted', text: 'Lädt …' }));
    function load() {
      allMedia().then(function (list) {
        box.textContent = '';
        box.appendChild(gallery(list, function (m) {
          dialog({ title: fileName(m.url), head: true, body: [
            m.typ === 'image' ? h('img', { src: src(m.url), alt: '', style: 'width:100%;border-radius:8px;margin-bottom:12px' }) : null,
            h('p', { class: 'muted', text: /^(data|blob):/.test(m.url) ? 'Nur in diesem Browser gespeichert.' : 'Pfad: ' + m.url }),
            h('p', { class: 'muted', text: 'Zum Verwenden beim gewünschten Feld auf «Auswählen» klicken.' })] });
        }));
      }, function (e) { box.textContent = ''; box.appendChild(h('p', { class: 'err', text: e.message })); });
    }
    load();
    return [
      h('p', { class: 'sec__intro', text: S.mode === 'server' ? 'Bilder werden beim Hochladen verkleinert, gedreht und ohne Standort- und Kameradaten gespeichert.' : 'Ohne Server sind hochgeladene Bilder nur in diesem Browser gespeichert.' }),
      h('div', { class: 'row', style: 'margin-bottom:16px;flex-wrap:wrap' }, [
        btn('Bild hochladen', function () { chooseFile('image', function () { load(); }); }, 'btn--sm', 'upload'),
        btn('Video hochladen', function () { chooseFile('video', function () { load(); }); }, 'btn--sm btn--ghost', 'film'),
        btn('PDF hochladen', function () { chooseFile('pdf', function () { load(); }); }, 'btn--sm btn--ghost', 'doc')
      ]),
      box
    ];
  }

  /* ---------- Sicherungen ---------- */
  function buildSicherungen() {
    var box = h('div', null, h('p', { class: 'muted', text: 'Lädt …' }));
    guard(function () { return api('backups.php'); })().then(function (d) {
      box.textContent = '';
      if (!d.backups.length) { box.appendChild(h('p', { class: 'lst__empty', text: 'Noch keine Sicherungen. Vor jedem Speichern wird automatisch eine angelegt.' })); return; }
      d.backups.forEach(function (b) {
        box.appendChild(h('div', { class: 'bk__row' }, [h('b', { text: b.date }), h('span', { class: 'muted', text: kb(b.size) }), btn('Wiederherstellen', function () { restore(b); }, 'btn--sm btn--ghost')]));
      });
    }, function (e) { box.textContent = ''; box.appendChild(h('p', { class: 'err', text: e.message })); });
    return [h('p', { class: 'sec__intro', text: 'Vor jedem Speichern wird der bisherige Stand gesichert. Die letzten 30 Stände bleiben erhalten.' }),
      BACKEND ? btn('Alles kopieren (content.js)', function () { copy(contentJs()); }, 'btn--sm btn--ghost', 'copy')
        : btn('Alles herunterladen (content.js)', download, 'btn--sm btn--ghost', 'download'), h('div', { style: 'height:14px' }), box];
  }
  function restore(b) {
    dialog({
      title: 'Stand vom ' + b.date + ' wiederherstellen?',
      text: 'Der aktuelle Stand wird vorher gesichert und kann so ebenfalls wiederhergestellt werden.' + (dirty() ? ' Achtung: Nicht gespeicherte Änderungen gehen verloren.' : ''),
      buttons: [['Abbrechen'], ['Wiederherstellen', function () {
        guard(function () { return api('backups.php', { method: 'POST', json: { action: 'restore', name: b.name } }); })()
          .then(function () { return api('content.php'); })
          .then(function (d) {
            S.c = upgrade(d.content); S.saved = JSON.stringify(S.c); S.savedAt = d.savedAt; drop(KEY_DRAFT);
            renderNav(); show(S.sec); sendContent(); status();
            toast('Stand vom ' + b.date + ' wiederhergestellt.');
          }, errToast);
      }, 'primary']]
    });
  }

  /* ---------- Ohne Server: veröffentlichen ---------- */
  function contentJs() { return 'window.ADERA_CONTENT = ' + JSON.stringify(cleanCopy(), null, 2) + ';\n'; }
  function download() {
    try {
      var u = URL.createObjectURL(new Blob([contentJs()], { type: 'text/javascript' }));
      var a = h('a', { href: u, download: 'content.js' });
      D.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(u); }, 60000);
      toast('content.js wird heruntergeladen.');
    } catch (e) { toast('Herunterladen geht hier nicht. Bitte «Kopieren» verwenden.', { err: true }); }
  }
  function copy(text) {
    function fallback() {
      var ta = h('textarea', { style: 'position:fixed;left:-9999px' }); ta.value = text; D.body.appendChild(ta); ta.select();
      var ok = false; try { ok = D.execCommand('copy'); } catch (e) { /* nichts */ }
      ta.remove();
      toast(ok ? 'Kopiert.' : 'Kopieren geht hier nicht.', { err: !ok });
    }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(function () { toast('Kopiert.'); }, fallback);
    else fallback();
  }
  function buildLokal() {
    return [
      h('div', { class: 'msg msg--warn', text: 'Der Admin läuft gerade ohne Server. ' + S.note }),
      grp('So kommen die Änderungen auf die Website', null, [
        h('ol', { style: 'margin:0 0 14px;padding-left:20px' }, [
          h('li', { text: 'Änderungen machen und speichern.' }),
          h('li', { text: '«content.js herunterladen» klicken.' }),
          h('li', { text: 'Die Datei beim Hoster in den Ordner «content» hochladen und die alte ersetzen.' })
        ]),
        h('div', { class: 'row', style: 'flex-wrap:wrap;margin-bottom:14px' }, [
          btn('content.js herunterladen', download, 'btn--sm', 'download'),
          btn('Inhalt kopieren', function () { copy(contentJs()); }, 'btn--sm btn--ghost', 'copy')]),
        h('p', { class: 'fld__h', text: 'Mit PHP beim Hoster speichert der Admin direkt auf der Website, mit Anmeldung und Sicherungen.' })
      ]),
      grp('Zurücksetzen', 'Alle Änderungen in diesem Browser verwerfen und wieder mit dem Stand der Datei content.js beginnen.', [
        btn('Auf content.js zurücksetzen', function () {
          dialog({ title: 'Alle Änderungen verwerfen?', text: 'Gespeicherte und nicht gespeicherte Änderungen in diesem Browser gehen verloren.', buttons: [['Abbrechen'], ['Zurücksetzen', function () {
            drop(KEY_LOCAL); drop(KEY_DRAFT);
            S.c = clone(W.ADERA_CONTENT); S.saved = JSON.stringify(S.c); S.savedAt = '';
            renderNav(); show(S.sec); sendContent(); status();
            toast('Zurückgesetzt.');
          }, 'danger']] });
        }, 'btn--sm btn--danger')
      ])
    ];
  }

  /* ---------- Einstellungen ---------- */
  function buildEinstellungen() {
    var e = obj(S.c, 'einstellungen'), st = S.status || {};
    return [
      grp('Domains', 'Zeigen beide Domains auf dieselbe Website, kann jede Domain direkt auf «ihre» Firma führen.', [
        sw(e, 'domainWeiche', 'Domain-Weiche einschalten', { redo: false }),
        txt(e, 'domainHaustechnik', 'Domain Haustechnik', { ph: 'aderapartner.ch', spell: false, hint: 'Wer diese Domain aufruft, landet direkt bei der Haustechnik.' }),
        txt(e, 'domainImmobilien', 'Domain Immobilien', { ph: 'aderaimmobilien.ch', spell: false, hint: 'Wer diese Domain aufruft, landet direkt bei den Immobilien.' })
      ]),
      r33Statistik(),
      BACKEND && BACKEND.einstellungen ? BACKEND.einstellungen({ h: h, btn: btn, grp: grp, toast: toast }) : null,
      S.mode === 'server' && !BACKEND ? grp('Server', null, [h('dl', { class: 'kv' }, [
        h('dt', { text: 'PHP' }), h('dd', { text: val(st.php) }),
        h('dt', { text: 'Bildbearbeitung (GD)' }), h('dd', { text: st.gd ? 'vorhanden' : 'fehlt, Bilder werden unverändert gespeichert' }),
        h('dt', { text: 'Grösste Datei' }), h('dd', { text: val(st.uploadMax) + ' (upload_max_filesize)' }),
        h('dt', { text: 'Grösste Anfrage' }), h('dd', { text: val(st.postMax) + ' (post_max_size)' }),
        h('dt', { text: 'Stand der Inhalte' }), h('dd', { text: fmtTime(S.savedAt) || '–' })
      ]), h('div', { style: 'height:14px' }), btn('Abmelden', logout, 'btn--sm btn--ghost', 'logout'), h('div', { style: 'height:12px' })]) : null
    ];
  }
  /* === R33 Technik: Einstellungen «Statistik» (Matomo ohne Cookies) === */
  function r33Statistik() {
    var s = obj(S.c, 'statistik'), id = obj(s, 'siteId');
    return grp('Statistik', 'Besucherstatistik mit Matomo auf dem eigenen Webspace beim Hoster, ohne Cookies. Sie läuft nur, wenn sie eingeschaltet ist und Adresse und Website-ID eingetragen sind, nur auf den zwei Domains und nie bei «Do Not Track» oder «Global Privacy Control». Was der Informatiker dafür einrichten muss, steht in UEBERGABE.md.', [
      sw(s, 'aktiv', 'Statistik einschalten', { redo: false, hint: 'Eingeschaltet zeigt die Datenschutzerklärung die Teile mit {nur:statistik}.' }),
      txt(s, 'matomoUrl', 'Adresse von Matomo', { ph: 'https://statistik.aderapartner.ch/', spell: false, hint: 'Mit https://, so wie Matomo im Browser aufgerufen wird.' }),
      txt(id, 'haustechnik', 'Website-ID Haustechnik', { ph: 'z.B. 1', spell: false, mode: 'numeric', hint: 'Steht in Matomo unter Verwaltung › Websites › Verwalten.' }),
      txt(id, 'immobilien', 'Website-ID Immobilien', { ph: 'z.B. 2', spell: false, mode: 'numeric' })
    ]);
  }
  function logout() {
    var go = function () { api('auth.php?action=logout', { method: 'POST' }).then(function () { S.csrf = ''; loginScreen(); }, errToast); };
    if (!dirty()) return go();
    dialog({ title: 'Abmelden?', text: 'Es gibt nicht gespeicherte Änderungen. Sie bleiben in diesem Browser und können nach der Anmeldung übernommen werden.', buttons: [['Abbrechen'], ['Abmelden', go, 'primary']] });
  }

  /* ======================================================================
     Prüfen
     ====================================================================== */
  function checks() {
    var c = S.c, out = [];
    function w(sec, text, info) { out.push({ sec: sec, text: text, info: !!info }); }
    FIRMEN.forEach(function (k) {
      var co = c[k] || {}, f = co.firma || {}, n = f.name || NAME[k], im = co.impressum || {}, s = co.story || {}, seo = co.seo || {}, d = co.design || {};
      if (!val(f.telefon).trim()) w(k + '-firma', n + ': Telefonnummer fehlt.');
      if (!val(f.email).trim()) w(k + '-firma', n + ': E-Mail fehlt.');
      else if (!/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(f.email)) w(k + '-firma', n + ': E-Mail-Adresse prüfen.');
      if ((k === 'immobilien' && /aderapartner/i.test(f.email)) || (k === 'haustechnik' && /aderaimmobilien/i.test(f.email))) w(k + '-firma', n + ': Die E-Mail gehört zur anderen Firma.');
      var miss = [['sitz', 'der Sitz'], ['uid', 'die UID']]
        .filter(function (x) { return !val(im[x[0]]).trim(); }).map(function (x) { return x[1]; });
      if (miss.length) w(k + '-impressum', n + ': Im Impressum fehlt ' + joinDe(miss) + '.');
      if (s.aktiv && s.medium === 'bilder' && !(s.bilderfolge && (s.bilderfolge.count || s.bilderfolge.urls))) w(k + '-ablauf', n + ': Bauablauf steht auf Bildfolge, aber es gibt noch keine. Bis dahin läuft die gezeichnete Animation.');
      if (s.aktiv && s.medium === 'video' && !s.video) w(k + '-ablauf', n + ': Bauablauf steht auf Video, aber es ist keins hochgeladen.');
      var kap = (Array.isArray(s.kapitel) ? s.kapitel : [{ phasen: s.phasen }]).filter(function (x) { return x && x.aktiv !== false; });
      var bilderIn = function (x) { return (x.phasen || []).filter(function (p) { return p && p.bild; }).length; };
      if (s.aktiv && s.medium === 'phasen' && !kap.some(bilderIn)) w(k + '-ablauf', n + ': Bauablauf steht auf Bauphasen, aber es gibt noch keine Bilder. Bis dahin läuft die gezeichnete Animation.');
      if (s.aktiv && s.medium === 'phasen') kap.forEach(function (x, i) {
        if (bilderIn(x) === 1) w(k + '-ablauf', n + ': Im Ablauf «' + (x.name || x.titel || i + 1) + '» gibt es erst ein Bild. Zum Aufdecken braucht es mindestens zwei.', true);
      });
      var hr = co.hero || {};
      var mitEb = hr.effekt === 'einblick' && hr.einblick && val(hr.einblick.bild).trim();
      if ((val(hr.startfilm).trim() || val(hr.startfilmHandy).trim()) && !mitEb && !val(hr.startbild).trim()) w(k + '-oben', n + ': Der Startfilm braucht ein eigenes Startbild. Ohne Startbild wird er nicht gezeigt.');
      if ((val(hr.startfilm).trim() || val(hr.startfilmHandy).trim()) && mitEb && !val(hr.einblick.filmbild).trim()) w(k + '-oben', n + ': Der Startfilm läuft in den grossen Wörtern erst mit dem ersten Bild des Films (bei «Grosse Wörter am Anfang»).', true);
      ((co.leistungen || {}).liste || []).forEach(function (x) {
        if (x && val(x.film).trim() && !val(x.bild).trim()) w(k + '-angebot', n + ': Die Leistung «' + (x.titel || 'ohne Titel') + '» hat einen Film, aber kein Bild. Ohne Bild wird der Film nicht gezeigt.');
      });
      if (val(seo.titel).length > 60) w(k + '-google', n + ': Der Titel für Google ist länger als 60 Zeichen.', true);
      if (val(seo.beschreibung).length > 160) w(k + '-google', n + ': Die Beschreibung für Google ist länger als 160 Zeichen.', true);
      if (contrast(d.farbeDunkel, '#ffffff') < 4.5) w(k + '-firma', n + ': Die dunkle Farbe ist auf Weiss schlecht lesbar.', true);
    });
    var BA = (c.immobilien || {}).bauablauf;
    if (BA && BA.aktiv && Array.isArray(BA.liste)) BA.liste.forEach(function (x) {
      if (x && val(x.bild).trim() && !val(x.alt).trim()) w('immobilien-bauschritte', 'Adera Immobilien AG: Beim Schritt «' + (val(x.titel).trim() || 'ohne Titel') + '» fehlt der Bildbeschrieb.');
    });
    if (!val((c.rechtliches || {}).hoster).trim()) w('recht-datenschutz', 'Datenschutz: Der Hosting-Anbieter fehlt.');
    /* R33 Technik: Statistik eingeschaltet, aber unvollständig oder ohne Abschnitt in der Datenschutzerklärung */
    var stat = c.statistik || {}, statId = stat.siteId || {};
    if (stat.aktiv === true) {
      if (!/^https:\/\/\S+$/i.test(val(stat.matomoUrl).trim())) w('einstellungen', 'Statistik: Die Adresse von Matomo fehlt oder beginnt nicht mit https://.');
      if (!/^\d+$/.test(val(statId.haustechnik).trim()) && !/^\d+$/.test(val(statId.immobilien).trim())) w('einstellungen', 'Statistik: Die Website-ID fehlt.');
      if (val((c.rechtliches || {}).datenschutz).indexOf('{nur:statistik}') < 0) w('recht-datenschutz', 'Datenschutz: Die Statistik ist eingeschaltet, aber kein Abschnitt trägt {nur:statistik}.');
    }
    if (!val(((c.immobilien || {}).design || {}).logo)) w('immobilien-firma', 'Adera Immobilien AG: Kein eigenes Logo, es wird das Adera-Zeichen gezeigt.', true);
    var Z = (c.immobilien || {}).zahlen;
    if (Z && Z.aktiv && Array.isArray(Z.liste) && Z.liste.some(function (x) { return x && val(x.wert).trim(); }) && !val(Z.hinweis).trim())
      w('immobilien-zahlen', 'Adera Immobilien AG: Unter den Zahlen fehlt der Hinweis, was sie umfassen (auch private Immobilien der Familie).');
    var st = c.start || {};
    if (val((st.seo || {}).titel).length > 60) w('start-google', 'Startseite: Der Titel für Google ist länger als 60 Zeichen.', true);
    usChecks(c, w);   /* R33 Unterseiten */
    return out;
  }
  function updChecks() {
    var list = checks(), n = list.filter(function (x) { return !x.info; }).length;
    if (ui.chkN) { ui.chkN.textContent = String(n); ui.chkN.classList.toggle('is-zero', !n); }
    var bySec = {};
    list.forEach(function (x) { if (!x.info) bySec[x.sec] = 1; });
    [].forEach.call(D.querySelectorAll('.nav__a'), function (a) { var wd = a.querySelector('.w'); if (wd) wd.hidden = !bySec[a.getAttribute('data-sec')]; });
  }
  function showChecks() {
    var list = checks();
    var body = list.length ? h('div', { class: 'chk' }, list.map(function (x) {
      return h('button', { type: 'button', class: 'chk__i' + (x.info ? ' chk__i--info' : ''), onclick: function () { d.close(); go(x.sec); } }, [h('span', { html: ic(x.info ? 'eye' : 'warn') }), h('span', { text: x.text })]);
    })) : h('p', { class: 'chk__ok', text: 'Alles in Ordnung.' });
    var d = dialog({ title: 'Hinweise', head: true, body: [h('p', { class: 'muted', style: 'margin-bottom:12px', text: 'Orange: sollte erledigt werden. Blau: zur Info. Speichern geht trotzdem.' }), body] });
  }

  /* ======================================================================
     Editor
     ====================================================================== */
  function dirty() { return JSON.stringify(S.c) !== S.saved; }
  /* Inhalte ohne Dateien, die nur in diesem Browser existieren (blob:) */
  function cleanCopy() {
    var c = clone(S.c);
    FIRMEN.forEach(function (k) { var s = c[k] && c[k].story; if (s && s.bilderfolge && s.bilderfolge.lokal) s.bilderfolge = null; });
    (function walk(o) {
      for (var key in o) {
        if (!Object.prototype.hasOwnProperty.call(o, key)) continue;
        var v = o[key];
        if (typeof v === 'string' && /^blob:/.test(v)) o[key] = '';
        else if (v && typeof v === 'object') walk(v);
      }
    })(c);
    return c;
  }

  var tDraft = 0, tPrev = 0, tChk = 0;
  function changed(how) {
    VZ = null;
    if (how === 'redo' && secById(S.sec)) show(S.sec, true);
    status();
    clearTimeout(tDraft); tDraft = setTimeout(saveDraft, 700);
    clearTimeout(tPrev); tPrev = setTimeout(sendContent, 260);
    clearTimeout(tChk); tChk = setTimeout(updChecks, 500);
  }
  function saveDraft() {
    if (!dirty()) { drop(KEY_DRAFT); return; }
    if (writeJSON(KEY_DRAFT, { mode: S.mode, base: S.savedAt, at: Date.now(), content: cleanCopy() })) { S.draftFull = false; return; }
    if (!S.draftFull) {
      S.draftFull = true;
      toast('Der Speicher im Browser ist voll. Nicht gespeicherte Änderungen gehen verloren, wenn das Fenster zugeht. Bitte jetzt speichern.', { err: true });
    }
  }
  function status() {
    if (!ui.status) return;
    var d = dirty();
    ui.status.className = 'top__status' + (S.saving ? ' is-saving' : d ? ' is-dirty' : '');
    ui.statusT.textContent = S.saving ? 'Speichert …' : d ? 'Nicht gespeichert' : (S.savedAt ? 'Gespeichert, ' + fmtTime(S.savedAt) : 'Gespeichert');
    ui.save.disabled = S.saving || !d;
  }
  function save() {
    if (S.saving || !dirty()) return;
    S.c.stand = today();
    if (S.mode === 'lokal') {
      /* zuerst den Entwurf wegräumen (eine zweite Kopie), sonst reicht der Platz oft nicht */
      var at = Date.now(), draft = null;
      try { draft = W.localStorage.getItem(KEY_DRAFT); } catch (e) { /* egal */ }
      drop(KEY_DRAFT);
      if (!writeJSON(KEY_LOCAL, { at: at, content: cleanCopy() })) {
        if (draft) try { W.localStorage.setItem(KEY_DRAFT, draft); } catch (e) { /* egal */ }
        toast('Speichern ging nicht: Dieser Browser lässt hier nichts speichern, oder der Speicher ist voll. Grosse Bilder entfernen oder content.js herunterladen.', { err: true });
        return;
      }
      /* dieselbe Zeit wie im Speicher, sonst meldet der Entwurf später fälschlich einen neueren Stand */
      S.saved = JSON.stringify(S.c); S.savedAt = new Date(at).toISOString(); S.draftFull = false; status();
      toast('Gespeichert, in diesem Browser. Zum Veröffentlichen content.js herunterladen.');
      return;
    }
    S.saving = true; status();
    var body = cleanCopy(), snap = JSON.stringify(S.c), base = S.savedAt, going = false;
    function go() {
      going = true;
      guard(function () { return api('content.php', { method: 'POST', json: { content: body } }); })().then(function (d) {
        S.saving = false; S.saved = snap; S.savedAt = d.savedAt; drop(KEY_DRAFT);
        if (dirty()) saveDraft();
        status();
        toast((BACKEND && BACKEND.gespeichert) || 'Gespeichert. Die Website ist aktualisiert.');
      }, function (e) { S.saving = false; status(); errToast(e); });
    }
    /* Wurde inzwischen anderswo gespeichert (anderes Fenster, anderes Gerät)? Dann nicht still überschreiben. */
    api('content.php').then(function (d) { return d.savedAt; }, function () { return base; }).then(function (now) {
      if (!base || !now || now === base) return go();
      dialog({
        title: 'Inzwischen anderswo gespeichert',
        text: 'Die Inhalte wurden am ' + fmtTime(now) + ' in einem anderen Fenster oder auf einem anderen Gerät gespeichert. Wer jetzt speichert, überschreibt diesen Stand. Er bleibt unter «Sicherungen» erhalten.',
        buttons: [['Abbrechen', null], ['Trotzdem speichern', go, 'primary']],
        onClose: function () { if (!going) { S.saving = false; status(); } }
      });
    });
  }

  /* ---------- Wo ein Bereich zu sehen ist ----------
     Für den Hinweis oben im Bereich, die Marke im Inhaltsverzeichnis und die Vorschau. art: 'start' (auf der Firmenseite),
     'aus' (ausgeschaltet), 'unterseite' (nur auf Unterseiten, die Vorschau zeigt die erste), 'fotoseite' (die Fotoseite der
     Haustechnik zeigt ihn nicht), 'nirgends' (eingeschaltet, aber auf keiner Seite). Regeln wie in site.js (seite(),
     vbHtSeite(), immoSeite()) und unterseiten.js: Flüge (rundgang) und Check brauchen auch auf Unterseiten «aktiv»,
     Vorher – nachher steht auf Leistungsseiten auch ausgeschaltet. Was site.js zusätzlich weglässt (zwei klebende Bühnen
     hintereinander, mehr als vier Flüge), meldet die Vorschau (adera:ziel). */
  var FS_NICHT = ['story', 'rohbau', 'durchblick', 'check', 'vergleich', 'wand', 'werte', 'fragen', 'flugPlan', 'flugLueftung'];
  var FS_FLUG = { flugBad: 'flug', flug: 'flugTechnikraum', flugHeizung: 'flugHeizung' };   /* wie VB_FLUEGE in site.js */
  function fotoseiteAn(k) { var V = S.c[k] && S.c[k].vollbild; return k === 'haustechnik' && !!(V && V.aktiv); }
  function vollbildAn(k) { var V = S.c[k] && S.c[k].vollbild; return k === 'immobilien' && !!(V && V.aktiv); }
  function namenListe(a) { return joinDe(a.map(function (s) { return '«' + (val(s.kurztitel).trim() || val(s.titel).trim() || val(s.slug).trim()) + '»'; })); }
  function stand(sec) {
    var k = firmOf(sec.id), f = sec.o.flag;
    if (!k || !f) return { art: 'start' };
    var co = S.c[k], x = co[f] && typeof co[f] === 'object' ? co[f] : {};
    var istFlug = FLUEGE.indexOf(f) >= 0, fs = fotoseiteAn(k), ziel = sec.ziel, test = null;
    if (f === 'vollbild') {
      return x.aktiv ? { art: 'start' } : { art: 'aus', titel: 'Ausgeschaltet.', text: 'Die Startseite zeigt die bisherige Darstellung' + (k === 'haustechnik' ? ' ohne Fotoseite.' : ' ohne grosse Fotos.') + ' Alles hier bleibt gespeichert.' };
    }
    if (istFlug) { test = function (s) { return val(s.flug).trim() === f; }; ziel = 'kameraflug'; }
    else if (f === 'check') { test = function (s) { return s.check === true; }; ziel = 'heizungsersatz'; }
    else if (f === 'vergleich') {
      test = function (s) { var t = s.typ || 'leistung'; return s.vergleich === true && t !== 'projekt' && (t !== 'referenz' || x.aktiv !== false); };
      ziel = 'top';
    }
    if (f === 'objekte' && x.aktiv !== false && !(Array.isArray(x.liste) && x.liste.length) && !x.leerZeigen) {
      return { art: 'nirgends', marke: 'leer', titel: 'Zurzeit nicht zu sehen.', text: 'Es sind keine Objekte eingetragen. Ohne Objekte verschwindet der Abschnitt samt Menüpunkt (ausser mit «Abschnitt trotzdem zeigen» unten).' };
    }
    var alle = test ? usSeiten(k).filter(function (s) { return US_SLUG.test(val(s.slug).trim()) && test(s); }) : [];
    var an = alle.filter(function (s) { return s.aktiv; });
    var seiten = an.length ? an : alle;
    var wo = seiten.length ? (seiten.length > 1 ? ' auf den Unterseiten ' : ' auf der Unterseite ') + namenListe(seiten) + (an.length ? '' : seiten.length > 1 ? ' (zurzeit ausgeschaltet)' : ' (zurzeit ausgeschaltet)') : '';
    /* ausgeschaltet: Flüge und Check auch auf den Unterseiten, Vorher – nachher nur auf der Startseite */
    if ((x.aktiv === false || (istFlug && !val(x.film).trim() && !val(x.filmHandy).trim())) && f !== 'vergleich') {
      return istFlug && x.aktiv !== false ? { art: 'aus', titel: 'Ohne Film.', text: 'Ohne Film erscheint der Kameraflug nicht (unten unter «Film und Bilder»).' }
        : { art: 'aus', titel: 'Ausgeschaltet.', text: 'Dieser Bereich ist auf der Website nicht zu sehen. Alles hier bleibt gespeichert.' };
    }
    var aufS = x.aufStart !== false, start, grund = '';
    if (fs && istFlug && FS_FLUG[f]) {
      var F = (co.vollbild && co.vollbild[FS_FLUG[f]]) || {};
      start = F.zeigen !== undefined ? F.zeigen === true : aufS;
      if (!start) grund = 'Auf der Fotoseite ist er ausgeschaltet (unter «Fotoseite», «Auf der Fotoseite zeigen»).';
    } else if (fs && FS_NICHT.indexOf(f) >= 0) {
      start = false;
      grund = 'Die Fotoseite zeigt diesen Bereich nicht' + (aufS ? '; ohne Fotoseite steht er auf der Startseite.' : '.');
    } else if (f === 'vergleich') {
      start = x.aktiv !== false && aufS;
      if (!start) grund = x.aktiv === false ? 'Auf der Startseite ist er ausgeschaltet.' : 'Auf der Startseite ist er aus («Auf der Startseite zeigen»).';
    } else {
      start = aufS;
      if (!start) grund = 'Auf der Startseite ist er aus («Auf der Startseite zeigen»).';
    }
    if (start) return { art: 'start', seiten: seiten, ziel: sec.ziel, flug: istFlug };
    if (seiten.length) return { art: 'unterseite', seiten: seiten, ziel: ziel, titel: 'Nur auf ' + (seiten.length > 1 ? 'Unterseiten.' : 'einer Unterseite.'), text: grund + ' Er steht' + wo + ', die Vorschau zeigt ' + (seiten.length > 1 ? 'die erste.' : 'diese Seite.') };
    if (f === 'vergleich' && x.aktiv === false) return { art: 'aus', titel: 'Ausgeschaltet.', text: 'Dieser Bereich ist auf der Website nicht zu sehen. Alles hier bleibt gespeichert.' };
    return { art: grund && fs && FS_NICHT.indexOf(f) >= 0 ? 'fotoseite' : 'nirgends', titel: 'Zurzeit nicht zu sehen.',
      text: grund + (test ? ' Keine Unterseite zeigt ihn' + (istFlug ? ' (dort unter «Kameraflug» wählen).' : f === 'check' ? ' (dort «Heizungsersatz-Check auf dieser Seite»).' : '.') : '') };
  }
  /* Teile eines Bereichs, die mit der Fotoseite (Haustechnik) oder den grossen Fotos (Immobilien) nicht gelten */
  function teilHinweis(sec) {
    var k = firmOf(sec.id), teil = sec.id.slice(k.length + 1);
    if (fotoseiteAn(k)) {
      return {
        oben: 'Mit der Fotoseite gelten hier nur Titel, Button, Link zum Heizungsersatz-Check und «Bodenaufbau in 3D» (steht nach den Zahlen). Foto, Startfilm und die Zeile unter dem Titel stehen unter «Fotoseite». Alle übrigen Gruppen gelten nur ohne Fotoseite.',
        angebot: 'Mit der Fotoseite gelten der Titel und pro Leistung Titel, Text (der erste Satz), Bild, Bildbeschrieb, Bildausschnitt, Hinweis und Thema. Kleine Zeile, Text, Darstellung, Symbol, Zeile im Foto und Film gelten nur ohne Fotoseite. Eigene Zeilen pro Kachel und das Bild für «Planung» stehen unter «Fotoseite».',
        band: 'Mit der Fotoseite gelten Kleine Zeile, Titel, Button und die Knöpfe «Störung melden» und «Wartung anmelden». Der Text gilt nur ohne Fotoseite.',
        projekte: 'Mit der Fotoseite gelten Titel, der erste Satz des Texts und alle Fotos mit Titel, Hinweis und Film. Die kleine Zeile gilt nur ohne Fotoseite.',
        unternehmen: 'Mit der Fotoseite gelten Titel, Text und die Logos. Kleine Zeile, Plankopf, Bild und Personen gelten nur ohne Fotoseite; das Foto und eine eigene Zeile stehen unter «Fotoseite».',
        jobs: 'Mit der Fotoseite gelten Titel, die Stellen (Art und Titel), die Lehrberufe und der Knopf zur Schnupperlehre. Kleine Zeile, Text und der Text der Stellen gelten nur ohne Fotoseite; eine eigene Zeile steht unter «Fotoseite».',
        kameraflug: 'Auf der Fotoseite ohne kleine Zeile, mit der Zeile und den Einstellungen unter «Fotoseite» (meist nur die Titel der Schritte).',
        'flug-bad': 'Auf der Fotoseite ohne kleine Zeile, mit der Zeile und den Einstellungen unter «Fotoseite» (meist nur die Titel der Schritte).',
        'flug-heizung': 'Auf der Fotoseite ohne kleine Zeile, mit der Zeile und den Einstellungen unter «Fotoseite» (meist nur die Titel der Schritte).'
      }[teil] || '';
    }
    if (vollbildAn(k)) {
      return {
        oben: 'Mit den grossen Fotos (Vollbild) läuft der Abendfilm über die ganze Fläche, das Laufband fehlt, und statt «Text» gilt die Zeile unter «Grosse Fotos (Vollbild)», wenn dort eine steht.',
        kameraflug: 'Mit den grossen Fotos (Vollbild) stehen nur Titel, kleine Zeile und die Titel der Schritte; Text und die Texte der Schritte gelten nur ohne Vollbild.',
        rundgang: 'Mit den grossen Fotos (Vollbild) stehen nur Titel, kleine Zeile und die Titel der Schritte; Text und die Texte der Schritte gelten nur ohne Vollbild.'
      }[teil] || '';
    }
    return '';
  }
  function standBox(sec, st) {
    var t = st.art === 'start' ? '' : st.text, teil = teilHinweis(sec);
    if (!t && !teil) return null;
    return h('div', { class: 'stand stand--' + st.art, role: 'note' }, [
      t ? h('p', null, [st.titel ? h('b', { text: st.titel + ' ' }) : null, t]) : null,
      teil ? h('p', { text: teil }) : null]);
  }
  function navItem(sec) {
    var st = stand(sec);
    var marke = st.marke || { aus: 'aus', fotoseite: 'aus', nirgends: 'aus', unterseite: 'Unterseite' }[st.art] || '';
    return h('button', { type: 'button', class: 'nav__a' + (sec.id === S.sec ? ' is-on' : ''), 'data-sec': sec.id, onclick: function () { go(sec.id); D.body.classList.remove('nav-open'); } }, [
      sec.label, marke ? h('span', { class: 'nav__off', text: marke, title: st.text ? (st.titel ? st.titel + ' ' : '') + st.text : null }) : null, h('span', { class: 'w', hidden: true, title: 'Hinweis' })]);
  }
  function renderNav() {
    defineSections();
    VZ = null;
    ui.nav.textContent = '';
    var g = '';
    SECS.forEach(function (sec) {
      if (sec.group !== g) {
        g = sec.group;
        var k = firmOf(sec.id);
        ui.nav.appendChild(h('p', { class: 'nav__g' }, [g, k ? h('small', { text: S.c[k].firma && S.c[k].firma.name || NAME[k] }) : null]));
      }
      ui.nav.appendChild(navItem(sec));
    });
    updChecks();
  }

  function go(id) {
    if (!secById(id)) id = 'start';
    if (location.hash.slice(1) !== id) { try { history.replaceState(null, '', '#' + id); } catch (e) { /* egal */ } }
    show(id);
  }
  function show(id, keep) {
    var sec = secById(id) || SECS[0];
    var y = ui.main.scrollTop;
    S.sec = sec.id;
    [].forEach.call(ui.side.querySelectorAll('.nav__a'), function (a) { a.classList.toggle('is-on', a.getAttribute('data-sec') === sec.id); });
    if (keep) {
      /* Navigation aktualisieren (z.B. «aus») ohne Neuaufbau */
      var cur = ui.side.querySelector('.nav__a.is-on');
      if (cur) { var fresh = navItem(sec); cur.parentNode.replaceChild(fresh, cur); }
    }
    ui.main.textContent = '';
    var k = firmOf(sec.id);
    var st = stand(sec);
    var wrap = h('div', { class: st.art === 'start' || st.art === 'unterseite' ? '' : 'is-off' });
    wrap.appendChild(h('div', { class: 'sec__h' }, h('h1', { text: sec.label })));
    if (k) wrap.appendChild(h('p', { class: 'sec__firm', text: S.c[k].firma && S.c[k].firma.name || NAME[k] }));
    else if (sec.group !== sec.label) wrap.appendChild(h('p', { class: 'sec__firm', text: sec.group }));
    add(wrap, standBox(sec, st));
    add(wrap, sec.build());
    ui.main.appendChild(wrap);
    if (keep) ui.main.scrollTop = y; else ui.main.scrollTop = 0;
    setTimeout(function () { growAll(ui.main); if (keep) ui.main.scrollTop = y; }, 0);
    /* Vorschau: beim Wechsel des Bereichs dorthin, sonst nur, wenn sich geändert hat, wo der Bereich steht (z.B. eingeschaltet) */
    var wo = st.art + '|' + (st.art === 'unterseite' ? val(st.seiten[0].slug) : '');
    if (sec.page && (!keep || wo !== S.wo)) zeigeBereich(sec, st, keep);
    S.wo = wo;
    updChecks();
  }
  /* Vorschau für einen Bereich: die Stelle auf der Firmenseite, bei «nur auf Unterseiten» die erste Unterseite, sonst ein
     Hinweis über der Vorschau (ausgeschaltet oder nicht auf dieser Seite) */
  function zeigeBereich(sec, st, nachAenderung) {
    var k = firmOf(sec.id);
    S.hinweis = st.art === 'start' ? '' : st.art === 'unterseite' ? 'Diese Unterseite zeigt den Bereich «' + sec.label + '».' : (st.titel ? st.titel + ' ' : '') + st.text;
    S.hinweisFehlt = st.flug ? 'Dieser Kameraflug ist auf der Startseite zurzeit nicht zu sehen: Dort stehen höchstens vier Kameraflüge und nie zwei Bereiche, die beim Scrollen stehen bleiben, direkt hintereinander. Ist der Abschnitt davor oder danach aus, fällt er weg.'
      : 'Dieser Bereich ist auf dieser Seite zurzeit nicht zu sehen, zum Beispiel weil er noch leer ist.';
    S.zielFehlt = false;
    if (nachAenderung && st.art === 'start' && S.page === sec.page && !S.seite) {
      /* eben eingeschaltet: hinspringen, sobald die Seite mit den neuen Inhalten neu gezeichnet ist (sendContent) */
      S.goto = sec.ziel || 'top'; S.zielFehlt = true; pvHinweis('');
      return;
    }
    if (st.art === 'unterseite') preview(k, st.ziel || 'top', val(st.seiten[0].slug).trim());
    else if (st.art === 'start') preview(sec.page, sec.ziel);
    else preview(sec.page, 'top');
    pvHinweis(S.hinweis);
  }
  var pvNoteT = 0;
  function pvHinweis(t, kurz) {
    if (!ui.pvNote) return;
    clearTimeout(pvNoteT);
    ui.pvNote.textContent = t || '';
    ui.pvNote.hidden = !t;
    /* ist der Bereich zu sehen, ist der Hinweis nur zur Erklärung und geht nach ein paar Sekunden weg (er deckt sonst die Vorschau) */
    if (t && kurz) pvNoteT = setTimeout(function () { ui.pvNote.hidden = true; }, 6000);
  }

  /* ---------- Vorschau ---------- */
  function post(msg) {
    var f = ui.frame && ui.frame.contentWindow;
    if (!f) return;
    try { f.postMessage(msg, location.origin && location.origin !== 'null' ? location.origin : '*'); } catch (e) { /* Vorschau nicht bereit */ }
  }
  function sendContent() {
    if (!S.ready) return;
    post({ type: 'adera:content', content: S.c });
    /* Stand der Bereich beim letzten Sprung nicht auf der Seite (z.B. eben erst eingeschaltet), nochmals hinspringen */
    if (S.zielFehlt && S.goto && S.goto !== 'top') { var z = S.goto; setTimeout(function () { post({ type: 'adera:goto', ziel: z }); }, 120); }
  }
  function preview(page, ziel, seite) {
    if (page !== S.page || (seite || '') !== (S.seite || '') || (ziel || 'top') !== S.goto) pvHinweis('');
    S.goto = ziel || 'top';
    seite = seite || '';   /* R33 Unterseiten: Unterseite der Firma (?seite=<adresse>) */
    if (page !== S.page || seite !== (S.seite || '')) {
      S.page = page; S.seite = seite; S.ready = false; S.loading = page;
      ui.pageSel.value = page;
      ui.load.hidden = false;
      ui.frame.src = pageFile(page) + '?vorschau=1' + (seite ? '&seite=' + encodeURIComponent(seite) : '');
      ui.open.href = pageFile(page) + (seite ? '?seite=' + encodeURIComponent(seite) : '');
    } else if (S.ready) post({ type: 'adera:goto', ziel: S.goto });
  }
  function onMessage(e) {
    if (!ui.frame || e.source !== ui.frame.contentWindow) return;
    var d = e.data;
    /* Antwort der Seite auf «hinspringen» (site.js): Steht der Bereich nicht auf dieser Seite, ein Hinweis über der Vorschau */
    if (d && d.type === 'adera:ziel' && d.ziel === S.goto) {
      if (!ui.pvBox || !ui.pvBox.clientWidth) return;   /* Vorschau zu (Handy): ohne Layout ist nichts zu sehen, pvAuf fragt nochmals */
      S.zielFehlt = !d.da;
      if (d.da) pvHinweis(S.hinweis, true);
      else pvHinweis(S.hinweis || S.hinweisFehlt || 'Dieser Bereich ist auf dieser Seite zurzeit nicht zu sehen.');
      return;
    }
    if (!d || d.type !== 'adera:ready') return;
    var p = d.page === 'start' ? 'index' : d.page;
    /* «bereit» der Seite, die gerade ersetzt wird (schnell umgeschaltet): nicht beachten, sonst geht das Ziel verloren */
    if (S.loading && p !== S.loading) return;
    S.loading = '';
    S.ready = true;
    ui.load.hidden = true;
    if (p && p !== S.page) { S.page = p; ui.pageSel.value = p; ui.open.href = pageFile(p); S.goto = ''; }
    /* R33 Unterseiten: auch wenn in der Vorschau ein Link zu einer Unterseite angeklickt wurde */
    if ((d.seite || '') !== (S.seite || '')) { S.seite = d.seite || ''; ui.open.href = pageFile(S.page) + (S.seite ? '?seite=' + encodeURIComponent(S.seite) : ''); }
    post({ type: 'adera:content', content: S.c });
    if (S.goto) { var z = S.goto; setTimeout(function () { post({ type: 'adera:goto', ziel: z }); }, 80); }
  }
  /* Vorschau am Handy öffnen. Solange sie zu ist, hat die Seite darin kein Layout: Sprung zum Bereich und die Antwort,
     ob er zu sehen ist (adera:ziel), kommen erst jetzt richtig, darum hier den Sprung nochmals schicken. */
  function pvAuf() {
    D.body.classList.add('pv-open');
    setTimeout(function () { fit(); if (S.ready && S.goto) post({ type: 'adera:goto', ziel: S.goto }); }, 30);
  }
  function fit() {
    var box = ui.pvBox, f = ui.frame;
    if (!box || !f) return;
    var bw = box.clientWidth, bh = box.clientHeight;
    if (!bw || !bh) return;
    var handy = S.device === 'handy', w = handy ? 390 : 1280, s, fh, left = 0, top = 0;
    if (handy) {
      s = Math.min(1, (bw - 24) / w, (bh - 24) / 600);
      fh = Math.min(844, (bh - 24) / s);
      left = (bw - w * s) / 2; top = 12;
    } else {
      s = Math.min(1, bw / w);
      fh = bh / s;
    }
    f.style.width = w + 'px'; f.style.height = fh + 'px';
    f.style.transform = 'translate(' + left + 'px,' + top + 'px) scale(' + s + ')';
    ui.pv.classList.toggle('pv--handy', handy);
  }
  function setDevice(dv) {
    S.device = dv;
    writeJSON(KEY_UI, { device: dv });
    [].forEach.call(ui.seg.querySelectorAll('button'), function (b) { b.classList.toggle('is-on', b.getAttribute('data-d') === dv); b.setAttribute('aria-pressed', String(b.getAttribute('data-d') === dv)); });
    fit();
  }

  /* ======================================================================
     Inhaltsverzeichnis durchsuchen, Aufträge («Was brauchst du?»)
     Das Verzeichnis baut jeden Bereich einmal unsichtbar auf, mit einer Kopie der Inhalte,
     und merkt sich, welches Feld (Name im Programm) zu welchem Pfad in den Inhalten gehört.
     Bilder laden dabei nicht (eigenes Dokument ohne Fenster). Im Programm hängt sich der
     Assistent an (BACKEND.assistent, werkzeuge/programm/assistent.js).
     ====================================================================== */
  var MIT = null;       /* beim unsichtbaren Aufbau: { doc, merk: { an, last }, felder } */
  var MIT_DOC = null;
  var VZ = null;        /* Verzeichnis: [{ sec, bereich, gruppe, firma, pfad, feld, art, nr }] */
  var FELD_SEL = '.fld, .sw, .lst, .itm';

  function textVon(x) {
    if (x == null || x === false) return '';
    if (typeof x === 'string' || typeof x === 'number') return String(x);
    if (Array.isArray(x)) return x.map(textVon).join('');
    return x.textContent || '';
  }
  /* fld(), sw() und listEd(): Feld mit dem zuletzt gelesenen Pfad ins Verzeichnis */
  function merken(el, label, art) {
    if (!MIT) return;
    var p = MIT.merk.last;
    MIT.merk.last = '';
    if (p) MIT.felder.push({ el: el, pfad: p, feld: textVon(label).trim(), art: art });
  }
  /* Kopie der Inhalte, die mitschreibt, welcher Pfad zuletzt gelesen wurde */
  function lesend(o, merk) {
    var cache = new WeakMap();
    function p(x, pf) {
      if (cache.has(x)) return cache.get(x);
      var px = new Proxy(x, { get: function (t, k, r) {
        if (merk.an && typeof k === 'string' && k !== 'length' &&
          (Object.prototype.hasOwnProperty.call(t, k) || (!Array.isArray(t) && !(k in Object.prototype)))) {
          var np = pf ? pf + '.' + k : k;
          merk.last = np;
          var v = t[k];
          return v && typeof v === 'object' ? p(v, np) : v;
        }
        return Reflect.get(t, k, r);
      } });
      cache.set(x, px);
      return px;
    }
    return p(o, '');
  }
  function bereichFelder(sec) {
    if (!W.Proxy || !W.WeakMap || !D.implementation) return [];
    var echt = S.c, merk = { an: true, last: '' }, felder = [], ok = true;
    if (!MIT_DOC) MIT_DOC = D.implementation.createHTMLDocument('');
    MIT = { doc: MIT_DOC, merk: merk, felder: felder };
    var box = MIT_DOC.createElement('div');
    try { S.c = lesend(clone(echt), merk); add(box, sec.build()); } catch (e) { ok = false; }
    S.c = echt; merk.an = false; MIT = null;
    if (!ok) return [];
    var nach = new Map();
    felder.forEach(function (f) { nach.set(f.el, f); });
    var out = [];
    [].forEach.call(box.querySelectorAll(FELD_SEL), function (el, n) {
      var f = nach.get(el);
      if (!f) return;
      /* Runde 42: Titel der Gruppe und Hinweis zum Feld zählen bei der Suche mit (Wörter des Inhabers wie «Drohnenfilm») */
      var g = el.closest('.grp'), gt = g && g.querySelector('.grp__t'), hw = el.querySelector('.fld__h, .sw__t small');
      out.push({ pfad: f.pfad, feld: f.feld, art: f.art, nr: n, titel: gt ? gt.textContent : '', hinweis: hw ? hw.textContent : '' });
    });
    return out;
  }
  function verzeichnis() {
    if (VZ) return VZ;
    var out = [];
    SECS.forEach(function (sec) {
      if (sec.group === 'Verwaltung') return;
      bereichFelder(sec).forEach(function (f) {
        f.sec = sec.id; f.bereich = sec.label; f.gruppe = sec.group; f.firma = firmOf(sec.id);
        out.push(f);
      });
    });
    VZ = out;
    return out;
  }
  function holen(o, pfad) {
    var t = String(pfad == null ? '' : pfad).split('.'), v = o;
    if (pfad === '') return o;
    for (var i = 0; i < t.length; i++) {
      if (v == null || typeof v !== 'object' || !Object.prototype.hasOwnProperty.call(v, t[i])) return undefined;
      v = v[t[i]];
    }
    return v;
  }
  function wertText(v) {
    if (typeof v === 'string') return v;
    if (typeof v === 'number') return String(v);
    if (typeof v === 'boolean') return v ? 'an' : 'aus';
    if (Array.isArray(v) && v.every(function (x) { return typeof x === 'string' || typeof x === 'number'; })) return v.join(' · ');
    return '';
  }
  /* Bereich und Feld zu einem Pfad, für Anzeige und Sprung: genauer Treffer, sonst der längste passende Anfang */
  function bereichVon(pfad) {
    var vz = verzeichnis(), best = null, eintrag = null;
    pfad = String(pfad || '');
    vz.forEach(function (f) {
      var passt = f.pfad === pfad || pfad.indexOf(f.pfad + '.') === 0;
      if (!passt) return;
      if (!best || f.pfad.length > best.pfad.length) best = f;
      if (f.art === 'eintrag' && (!eintrag || f.pfad.length > eintrag.pfad.length)) eintrag = f;
    });
    if (!best) {
      /* Pfad über den Feldern (z.B. haustechnik.leistungen): den Bereich des ersten Feldes darunter nehmen */
      var unter = null;
      if (pfad) vz.some(function (f) { if (f.pfad.indexOf(pfad + '.') === 0) { unter = f; return true; } return false; });
      if (!unter) return null;
      return { sec: unter.sec, bereich: unter.bereich, gruppe: unter.gruppe, firma: unter.firma, feld: '', art: 'bereich', nr: unter.nr,
        genau: true, eintrag: '', pfad: pfad };
    }
    return { sec: best.sec, bereich: best.bereich, gruppe: best.gruppe, firma: best.firma, feld: best.feld, art: best.art, nr: best.nr,
      genau: best.pfad === pfad, eintrag: eintrag && eintrag !== best ? eintrag.feld : '', pfad: best.pfad };
  }

  var STOPP = {};
  ('der die das den dem des ein eine einen einem einer eines und oder bei beim mit ohne von vom zu zum zur im in am an auf aus ' +
    'für fuer fur ist sind soll sollen sollte wird werden bitte ich du er wir ihr mir mich uns unser unsere euer mein meine dein ' +
    'neu neue neuen neues neuer alle alles allen noch nur auch wie was wo wer wann mach mache machen ändern ändere aendern änderung ' +
    'hinzufügen hinzu dazu weg entfernen löschen setzen setze schreib schreibe schreiben statt anstatt als dass da hier dort jetzt ' +
    'immer nicht kein keine kann können muss müssen haben hat habe gibt gib nimm nehmen bis über unter seite seiten website webseite').split(' ')
    .forEach(function (w) { STOPP[w] = 1; });
  function norm(s) { s = String(s || '').toLowerCase().replace(/ß/g, 'ss'); return s.normalize ? s.normalize('NFC') : s; }
  function woerter(q) {
    var seen = {};
    return norm(q).split(/[^a-z0-9äöüéèàâêôç@+]+/).filter(function (w) {
      if (w.length < 3 && !/^\d+$/.test(w)) return false;
      if (STOPP[w] || seen[w]) return false;
      seen[w] = 1;
      return true;
    });
  }
  function wortPasst(x, ws) {
    return ws.some(function (y) { return y === x || (y.length >= 4 && x.length >= 4 && (y.indexOf(x) === 0 || x.indexOf(y) === 0)); });
  }
  function suchen(q, max) {
    var ws = woerter(q), satz = norm(q).replace(/\s+/g, ' ').trim();
    if (!ws.length && satz.length < 2) return [];
    var hits = [], gesehen = {};
    verzeichnis().forEach(function (f, i) {
      var v = holen(S.c, f.pfad), wert = wertText(v), nv = norm(wert);
      var lw = woerter(f.feld), bw = woerter(f.bereich + ' ' + f.gruppe + ' ' + (f.titel || '') + (f.firma ? ' ' + KURZ[f.firma] + ' ' + NAME[f.firma] : ''));
      var hw = f.hinweis ? norm(f.hinweis) : '';
      var score = 0, treffer = 0;
      ws.forEach(function (x) {
        var kurz = x.length < 3;
        if (!kurz && wortPasst(x, lw)) { score += lw.indexOf(x) >= 0 ? 5 : 4; treffer++; }
        else if (!kurz && wortPasst(x, bw)) { score += 2; treffer++; }
        else if (!kurz && (nv.indexOf(x) >= 0 || hw.indexOf(x) >= 0)) { score += 1; treffer++; }
      });
      if (satz.length >= 3 && nv.indexOf(satz) >= 0) { score += 8; treffer++; }
      if (satz && norm(f.feld) === satz) score += 6;
      if (!treffer) return;
      /* Was zurzeit auf keiner Seite steht (Bereich aus, nicht auf der Fotoseite, Felder, die mit der Fotoseite nicht
         gelten), kommt nach dem, was zu sehen ist */
      score -= zuSehen(f.sec) && !(FS_TOT.test(f.pfad) && fotoseiteAn('haustechnik')) ? 0 : 3;
      var key = f.pfad + '|' + f.feld;
      if (gesehen[key]) return;
      gesehen[key] = 1;
      hits.push({ f: f, score: score + Math.min(treffer, 4), i: i, wert: wert });
    });
    hits.sort(function (a, b) { return b.score - a.score || a.i - b.i; });
    return hits.slice(0, max || 8).map(function (x) {
      var f = x.f, b = bereichVon(f.pfad);
      return { pfad: f.pfad, feld: f.feld, bereich: f.bereich, gruppe: f.gruppe, firma: f.firma, art: f.art, sec: f.sec, nr: f.nr,
        eintrag: b && b.eintrag || '', wert: x.wert };
    });
  }
  /* Runde 42: Steht der Bereich zurzeit auf einer Seite (Startseite oder Unterseite)? Für die Reihenfolge der Treffer;
     gilt für eine Suche (danach neu gerechnet). */
  var SEH = null;
  /* Felder der Haustechnik, die mit der Fotoseite nicht gelten (wie teilHinweis): Startbereich ausser Titel, Button,
     Link zum Check und Bodenaufbau, kleine Zeilen, Texte, die die Fotoseite nicht zeigt */
  var FS_TOT = /^haustechnik\.(hero\.(?!(titel|button|checkLink)$|schichten(\.|$))|leistungen\.(kicker|text|darstellung)$|leistungen\.liste\.\d+\.(icon|bildtext|film|filmHinweis)$|band\.text$|projekte\.kicker$|team\.(kicker|plankopf|bild|personen)(\.|$)|jobs\.(kicker|text)$|jobs\.liste\.\d+\.text$|(flug|flugBad|flugHeizung)\.kicker$)/;
  function zuSehen(id) {
    if (!SEH) { SEH = {}; setTimeout(function () { SEH = null; }, 0); }
    if (!Object.prototype.hasOwnProperty.call(SEH, id)) {
      var sec = secById(id), st = sec ? stand(sec) : null;
      SEH[id] = !st || st.art === 'start' || st.art === 'unterseite';
    }
    return SEH[id];
  }
  /* Bereiche, deren Name zur Suche passt (z.B. «Kameraflug», «Bäder und Küchen», «Impressum»): jedes Wort muss im Namen
     oder im Namen der Firma stehen, mindestens eines im Namen des Bereichs */
  function suchBereiche(q) {
    var ws = woerter(q).filter(function (x) { return x.length >= 3; }), satz = norm(q).replace(/\s+/g, ' ').trim(), out = [];
    if (!ws.length) return [];
    SECS.forEach(function (sec, i) {
      var k = firmOf(sec.id), lw = woerter(sec.label), fw = k ? woerter(KURZ[k] + ' ' + NAME[k]) : [], n = 0;
      var ok = ws.every(function (x) { if (wortPasst(x, lw)) { n++; return true; } return wortPasst(x, fw); });
      if (!ok || !n) return;
      out.push({ sec: sec, sc: n * 5 + (norm(sec.label) === satz ? 10 : 0) + (zuSehen(sec.id) ? 2 : 0), i: i });
    });
    out.sort(function (a, b) { return b.sc - a.sc || a.i - b.i; });
    return out.slice(0, 4).map(function (x) { return x.sec; });
  }
  /* Zum Feld springen: Bereich öffnen, zugeklappte Einträge aufklappen, Feld kurz markieren */
  function zuFeld(sec, nr) {
    if (!secById(sec)) return false;
    go(sec);
    var el = ui.main.querySelectorAll(FELD_SEL)[nr];
    if (!el) return false;
    for (var p = el; p && p !== ui.main; p = p.parentNode) {
      if (p.classList && p.classList.contains('itm') && !p.classList.contains('is-open')) {
        var t = p.querySelector('.itm__tog');
        if (t) t.click();
      }
    }
    D.body.classList.remove('nav-open');
    setTimeout(function () {
      el.scrollIntoView({ block: 'center' });
      el.classList.add('is-ziel');
      setTimeout(function () { el.classList.remove('is-ziel'); }, 2600);
      var inp = el.classList.contains('itm') ? null : el.querySelector('textarea, select, input:not([type=checkbox]):not([type=color])');
      if (inp) try { inp.focus({ preventScroll: true }); } catch (e) { /* egal */ }
    }, 40);
    return true;
  }
  function zuPfad(pfad) { var b = bereichVon(pfad); return b ? zuFeld(b.sec, b.nr) : false; }

  /* Ansicht für Aufträge in der Mitte (statt eines Bereichs) */
  function panel(titel, unter) {
    if (secById(S.sec)) S.vorher = S.sec;
    S.sec = 'auftrag';
    [].forEach.call(ui.side.querySelectorAll('.nav__a'), function (a) { a.classList.remove('is-on'); });
    ui.main.textContent = '';
    var box = h('div', { class: 'auf' });
    ui.main.appendChild(h('div', null, [
      h('div', { class: 'sec__h' }, [h('h1', { text: titel }), btn('Zurück', function () { go(S.vorher || 'start'); }, 'btn--sm btn--ghost')]),
      unter ? h('p', { class: 'sec__firm', text: unter }) : null, box]));
    ui.main.scrollTop = 0;
    D.body.classList.remove('nav-open');
    return box;
  }
  /* Neue Inhalte übernehmen (z.B. vom Assistenten). Gibt eine Funktion zum Rückgängigmachen zurück. */
  function uebernehmen(neu) {
    var alt = S.c;
    function setzen(c) {
      S.c = c;
      VZ = null;
      renderNav();
      if (secById(S.sec)) show(S.sec, true);
      changed();
    }
    setzen(neu);
    return function () { setzen(alt); };
  }
  function vorschauZu(pfad) {
    var b = bereichVon(pfad), sec = b && secById(b.sec);
    if (sec && sec.page) { preview(sec.page, sec.ziel); if (W.innerWidth < 1200) pvAuf(); }
  }

  var HELFER = {
    h: h, btn: btn, icn: icn, toast: toast, dialog: dialog, grp: grp,
    name: NAME, kurz: KURZ, mail: MAIL,
    inhalt: function () { return S.c; },
    kopie: function () { return clone(S.c); },
    verzeichnis: function () { return verzeichnis(); },
    bereiche: function () { return SECS.map(function (s) { return { id: s.id, label: s.label, gruppe: s.group, firma: firmOf(s.id) }; }); },
    aktuell: function () { var s = secById(S.sec === 'auftrag' ? S.vorher : S.sec); return s ? { id: s.id, label: s.label, gruppe: s.group, firma: firmOf(s.id) } : null; },
    bereichVon: bereichVon, zuPfad: zuPfad, vorschau: vorschauZu, suchen: suchen, holen: holen, wertText: wertText,
    panel: panel, uebernehmen: uebernehmen,
    speichern: function () { save(); }, ungespeichert: function () { return dirty(); },
    text: function () { return ui.suchIn ? ui.suchIn.value : ''; },
    leeren: function () { if (ui.suchIn) { ui.suchIn.value = ''; ui.suchIn.dispatchEvent(new Event('input')); } }
  };

  /* Feld oben im Inhaltsverzeichnis */
  function suchBox() {
    var ta = h('textarea', { class: 'in such__in', id: 'such-in', rows: 2, spellcheck: 'true', autocomplete: 'off',
      placeholder: 'z.B. Telefon, Störungsdienst oder «Neue Leistung Boilerentkalkung bei Haustechnik»', 'aria-describedby': 'such-h' });
    ui.suchIn = ta;
    var liste = h('div', { class: 'such__treffer', hidden: true, 'aria-live': 'polite' });
    var ext = BACKEND && typeof BACKEND.assistent === 'function' ? BACKEND.assistent(HELFER) : null;
    var hinweis = h('p', { class: 'such__h', id: 'such-h', text: ext && ext.hinweis ? ext.hinweis : 'Findet das passende Feld. Klicken springt hin.' });
    var tmr = 0, letzte = [], bereiche = [];
    function zeichnen() {
      var q = ta.value.trim();
      liste.textContent = '';
      letzte = q ? suchen(q, 6) : [];
      bereiche = q ? suchBereiche(q) : [];
      liste.hidden = !q;
      if (!q) return;
      if (!letzte.length && !bereiche.length) { liste.appendChild(h('p', { class: 'such__leer', text: 'Kein passendes Feld gefunden.' + (ext ? ' Claude findet es trotzdem.' : '') })); return; }
      if (bereiche.length) {
        liste.appendChild(h('p', { class: 'such__kopf', text: 'Bereiche' }));
        bereiche.forEach(function (sec) {
          var k = firmOf(sec.id), st = stand(sec);
          liste.appendChild(h('button', { type: 'button', class: 'such__t such__t--b', onclick: function () { D.body.classList.remove('nav-open'); go(sec.id); } }, [
            h('b', { text: sec.label }), h('span', { text: (k ? KURZ[k] + ' › ' : '') + 'ganzer Bereich' + (st.art === 'unterseite' ? ', nur auf Unterseiten' : st.art !== 'start' ? ', zurzeit nicht zu sehen' : '') })]));
        });
      }
      if (!letzte.length) return;
      liste.appendChild(h('p', { class: 'such__kopf', text: 'Felder' }));
      letzte.forEach(function (x) {
        var ort = (x.firma ? KURZ[x.firma] + ' › ' : '') + x.bereich + (x.eintrag && x.eintrag !== x.feld ? ' › ' + x.eintrag : '');
        var w = x.wert ? (x.wert.length > 70 ? x.wert.slice(0, 68) + ' …' : x.wert) : '';
        liste.appendChild(h('button', { type: 'button', class: 'such__t', onclick: function () { zuFeld(x.sec, x.nr); } }, [
          h('b', { text: x.feld || x.bereich }), h('span', { text: ort }), w ? h('small', { text: w }) : null]));
      });
    }
    ta.addEventListener('input', function () {
      clearTimeout(tmr);
      tmr = setTimeout(zeichnen, 160);
      ta.style.height = 'auto';
      ta.style.height = Math.min(ta.scrollHeight + 2, 220) + 'px';
    });
    ta.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { HELFER.leeren(); return; }
      if (e.key !== 'Enter' || e.shiftKey || e.isComposing) return;
      e.preventDefault();
      if (ext && ext.enter) { ext.enter(); return; }
      clearTimeout(tmr); zeichnen();
      var q = norm(ta.value).replace(/\s+/g, ' ').trim();
      if (bereiche[0] && norm(bereiche[0].label) === q) { D.body.classList.remove('nav-open'); go(bereiche[0].id); }
      else if (letzte[0]) zuFeld(letzte[0].sec, letzte[0].nr);
      else if (bereiche[0]) { D.body.classList.remove('nav-open'); go(bereiche[0].id); }
    });
    return h('div', { class: 'such' }, [
      h('label', { class: 'such__l', for: 'such-in', text: 'Was brauchst du?' }), ta,
      ext && ext.knoepfe && ext.knoepfe.length ? h('div', { class: 'such__btns' }, ext.knoepfe) : null,
      hinweis, liste]);
  }

  var wired = false;
  function wire() {
    if (wired) return;
    wired = true;
    W.addEventListener('message', onMessage);
    D.addEventListener('keydown', function (e) {
      if (!ui.save || !ui.save.isConnected) return;
      if ((e.ctrlKey || e.metaKey) && !e.altKey && (e.key === 's' || e.key === 'S')) { e.preventDefault(); save(); }
    });
    D.body.addEventListener('click', function (e) { if (e.target === D.body) D.body.classList.remove('nav-open'); });
    W.addEventListener('hashchange', function () { var id = location.hash.slice(1); if (id && id !== S.sec && secById(id) && ui.main && ui.main.isConnected) show(id); });
    W.addEventListener('beforeunload', function (e) { if (S.c && ui.save && ui.save.isConnected && dirty()) { saveDraft(); e.preventDefault(); e.returnValue = ''; } });
  }

  function startEditor() {
    var r = root();
    ui.statusT = h('span');
    ui.status = h('div', { class: 'top__status', 'aria-live': 'polite' }, [h('span', { class: 'dot', 'aria-hidden': 'true' }), ui.statusT]);
    ui.save = btn('Speichern', save, '', 'save');
    ui.chkN = h('span', { class: 'chk-n' });
    ui.nav = h('div', { class: 'side__nav' });
    ui.side = h('nav', { class: 'side', 'aria-label': 'Bereiche' }, [suchBox(), ui.nav]);
    ui.main = h('main', { class: 'main' });
    ui.frame = h('iframe', { class: 'pv__frame', title: 'Vorschau der Website' });
    ui.load = h('div', { class: 'pv__load', text: 'Vorschau lädt …' });
    ui.pvNote = h('p', { class: 'pv__note', role: 'status', hidden: true });   /* Hinweis, wenn der Bereich auf der Seite nicht zu sehen ist */
    ui.pvBox = h('div', { class: 'pv__box' }, [ui.frame, ui.load, ui.pvNote]);
    ui.pageSel = h('select', { class: 'in', 'aria-label': 'Seite in der Vorschau', onchange: function () { preview(ui.pageSel.value, 'top'); } },
      PAGES.map(function (p) { return h('option', { value: p[0], text: p[1] }); }));
    ui.seg = h('div', { class: 'seg', role: 'group', 'aria-label': 'Ansicht' }, [
      h('button', { type: 'button', 'data-d': 'computer', title: 'Computer', onclick: function () { setDevice('computer'); } }, [icn('desktop'), h('span', { class: 't-long', text: 'Computer' })]),
      h('button', { type: 'button', 'data-d': 'handy', title: 'Handy', onclick: function () { setDevice('handy'); } }, [icn('mobile'), h('span', { class: 't-long', text: 'Handy' })])]);
    var hier = !!(BACKEND && BACKEND.gleichesFenster);
    ui.open = h('a', { class: 'pv__open', href: pageFile('index'), target: hier ? null : '_blank', rel: hier ? null : 'noopener', title: hier ? 'Gespeicherte Seite gross ansehen' : 'Gespeicherte Seite in neuem Fenster öffnen' }, [icn('ext'), h('span', { text: 'Öffnen' })]);
    ui.pv = h('aside', { class: 'pv', 'aria-label': 'Vorschau' }, [
      h('div', { class: 'pv__bar' }, [h('button', { type: 'button', class: 'btn btn--sm btn--ghost pv__close', onclick: function () { D.body.classList.remove('pv-open'); } }, [icn('close'), h('span', { class: 't-long', text: 'Schliessen' })]), ui.pageSel, ui.seg, ui.open]),
      ui.pvBox]);
    var top = h('header', { class: 'top' }, [
      h('button', { type: 'button', class: 'ibtn top__menu', 'aria-label': 'Bereiche', html: ic('menu'), onclick: function () { D.body.classList.toggle('nav-open'); } }),
      logo(),
      S.mode === 'lokal' ? h('span', { class: 'badge', title: S.note, text: BACKEND ? 'Nur in diesem Browser' : 'Ohne Server' }) : null,
      ui.status,
      h('div', { class: 'top__act' }, [
        BACKEND && BACKEND.knopf ? BACKEND.knopf({ h: h, btn: btn, icn: icn, toast: toast }) : null,
        h('button', { type: 'button', class: 'btn btn--ghost', onclick: showChecks, title: 'Hinweise zu fehlenden Angaben' }, [h('span', { class: 't-long', text: 'Hinweise' }), ui.chkN]),
        h('button', { type: 'button', class: 'btn btn--ghost top__pv', title: 'Vorschau', onclick: pvAuf }, [icn('eye'), h('span', { class: 't-long', text: 'Vorschau' })]),
        ui.save])]);
    var app = h('div', { class: 'app' }, [top,
      S.mode === 'lokal' ? h('div', { class: 'lokal' }, BACKEND ? [h('b', { text: 'Achtung: ' }), S.note] : [h('b', { text: 'Ohne Server: ' }), 'Änderungen bleiben in diesem Browser. Zum Veröffentlichen unter «Verwaltung → Veröffentlichen» die Datei content.js herunterladen.']) : null,
      ui.side, ui.main, ui.pv]);
    if (S.mode === 'lokal') app.style.gridTemplateRows = 'auto auto minmax(0,1fr)';
    r.appendChild(app);
    wire();
    S.page = ''; S.ready = false; S.loading = '';
    if (W.ResizeObserver) new ResizeObserver(fit).observe(ui.pvBox); else W.addEventListener('resize', fit);
    renderNav();
    setDevice(S.device);
    var start = location.hash.slice(1);
    go(secById(start) ? start : 'start');
    status();
    if (dirty()) saveDraft();
  }

  boot();
})(window, document);
