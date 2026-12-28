/* ==========================================================================
   ADERA – Unterseiten (R33 Unterseiten)
   Leistung, Referenz und Gebiet aus content.<firma>.seiten. Lädt nur, wenn eine Unterseite gebraucht wird
   (site.js «R33 Unterseiten»: ohne PHP <firma>.html?seite=<slug>, live /<slug>/ über seite.php). Kopf, Fuss,
   Kontakt, Bilder und Grossansicht kommen aus site.js (Werkzeugkasten T), damit alles zur Hauptseite passt.
   Gestaltung: assets/css/unterseiten.css. Ruhig wie die Firmenseiten (Runde 34): Titel und Foto oben, die Eckdaten
   als Zeile darunter, keine Zonen, kein Plankopf, keine Passermarken. Nummern nur, wo es eine Reihenfolge gibt
   (Ablauf). Vorher – nachher (seiten[i].vergleich): mit Stufen bei den Schritten (ablauf[i].stufe) steht der Vergleich
   am PC klebend neben dem Ablauf und zeigt die Stufe des Schritts in der Mitte des Fensters, sonst steht er im Kopf
   statt des grossen Fotos.
   Die festen Titel («Überblick», «Häufige Fragen.» …) und das Format von Titel und Beschreibung stehen gleich in
   seite.php (Text für Suchmaschinen ohne JavaScript). Wer sie hier ändert, ändert sie dort auch.
   R35 Immobilien (Block weiter unten): Projekt im Verkauf (typ «projekt»), Referenz als Projektdossier (mit «stationen»),
   Verkauf mit Beispielwohnung (seiten[i].grundriss) und dem Kasten «Neue Projekte» (seiten[i].vormerken).
   ========================================================================== */
(function (W, D) {
  'use strict';

  var ZAHL = ['', 'einem', 'zwei', 'drei', 'vier', 'fünf', 'sechs', 'sieben', 'acht', 'neun', 'zehn', 'elf', 'zwölf'];
  var TYP_KICKER = { leistung: 'Angebot', referenz: 'Referenz', gebiet: 'Gebiet', projekt: 'Projekt' };
  var HINWEIS_VIS = 'Bilder mit dem Hinweis «Visualisierung» sind auf Basis eigener Fotos bearbeitet.';
  /* Formularart hinter dem Knopf (Feld «art» von api/kontakt.php) */
  var ARTEN = ['anfrage', 'stoerung', 'wartung', 'schnupperlehre', 'check', 'grundstueck', 'interessent', 'bewertung'];
  /* Grössen der Bilder (gleich in seite.php für den Preload des grossen Fotos) */
  var GR_KOPF = '(max-width: 900px) 92vw, 46vw';
  var GR_REF = '(max-width: 900px) 100vw, 1200px';

  function t(v) { return v == null ? '' : String(v).trim(); }
  function objs(a) { return Array.isArray(a) ? a.filter(function (x) { return x && typeof x === 'object'; }) : []; }
  /* Listen aus dem Admin: Array oder eine Zeile pro Eintrag */
  function zeilen(a) { return (Array.isArray(a) ? a : String(a || '').split(/\r?\n/)).map(t).filter(Boolean); }
  function typVon(s) { return s && (s.typ === 'referenz' || s.typ === 'gebiet' || s.typ === 'projekt') ? s.typ : 'leistung'; }
  function schritteTitel(n) { return n === 1 ? 'In einem Schritt.' : 'In ' + (ZAHL[n] || n) + ' Schritten.'; }
  function mitBild(x) { return !!t(x && x.bild); }
  function artVon(s) { var a = t(s && s.knopf && typeof s.knopf === 'object' ? s.knopf.art : ''); return ARTEN.indexOf(a) > -1 ? a : ''; }

  /* Adresse der Website dieser Firma (für canonical, Open Graph und strukturierte Daten) */
  function webVon(T) {
    var E = T.C.einstellungen || {};
    var dom = t(T.key === 'haustechnik' ? E.domainHaustechnik : E.domainImmobilien) || t(T.LIVE && T.LIVE.domain && T.LIVE.domain[T.key]);
    dom = dom.replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/\/.*$/, '');
    return dom ? 'https://www.' + dom + '/' : '';
  }

  /* Karte im Angebot und Projektgruppe zur Unterseite (Bild, Text, Thema, Nummer) */
  function karteVon(T, s) {
    var L = T.list(T.co.leistungen && T.co.leistungen.liste);
    for (var i = 0; i < L.length; i++) if (T.seiteZuKarte(T.co, L[i]) === s) return { x: L[i], i: i, n: L.length };
    return null;
  }
  function gruppeVon(T, s) {
    var P = T.co.projekte || {}, G = T.list(P.gruppen).filter(function (g) { return t(g.name); });
    for (var i = 0; i < G.length; i++) if (T.seiteZuProjekt(T.co, G[i].name) === s) return { g: G[i], i: i, n: G.length };
    return null;
  }
  function gruppenFotos(T, g) {
    var n = t(g && g.name);
    return n ? objs(T.co.projekte && T.co.projekte.liste).filter(function (x) { var k = t(x.titel); return x.bild && (k === n || k.indexOf(n + ' ') === 0); }) : [];
  }
  function projekteZeigen(T) { var P = T.co.projekte || {}; return !!P.aktiv && T.list(P.liste).length > 0; }

  /* Kleine Fassung eines Fotos aus dem Bauablauf («…-600.webp» in bauablauf.liste[i].klein) */
  function kleinVon(T, src) {
    var hit = objs(T.co.bauablauf && T.co.bauablauf.liste).filter(function (x) { return x.bild === src && t(x.klein); })[0];
    var k = hit ? t(hit.klein) : '';
    return k && k.indexOf(src.replace(/\.[a-z0-9]+$/i, '') + '-') === 0 ? k : '';
  }
  /* R35: kleine Fassung aus dem Feld «klein» (Stationen, Baufortschritt). Sie gilt nur mit demselben Namen und einer
     Breite im Namen («…-600.webp», «…-960.webp»); ohne Breite im Namen gilt das grosse Bild als 1200 breit. */
  var BREITEN = [400, 600, 800, 900, 960, 1000, 1200, 1600, 2000, 2400];
  function breiteVon(src, std) { var m = /-(\d{3,4})\.[a-z0-9]+$/i.exec(src); return m && BREITEN.indexOf(+m[1]) > -1 ? +m[1] : std; }
  function stammVon(src) { var s = src.replace(/\.[a-z0-9]+$/i, ''), m = /^(.*)-(\d{3,4})$/.exec(s); return m && BREITEN.indexOf(+m[2]) > -1 ? m[1] : s; }
  function kleinPasst(src, k) { k = t(k); return k && k !== src && k.indexOf(stammVon(src) + '-') === 0 ? k : ''; }
  /* Bild: aus «name-900.jpg» macht site.js srcset und AVIF, Fotos aus dem Bauablauf bekommen ihre kleine Fassung */
  function bild(T, src, alt, sizes, eager, big, klein) {
    src = t(src);
    if (!src) return '';
    var h;
    if (/^assets\/img\/.+-(600|900|1200)\.jpg$/.test(src)) h = T.pic(src, alt, sizes, eager, big);
    else {
      var k = kleinPasst(src, klein), wk = 600, wg = 1200;
      if (k) { wk = breiteVon(k, 600); wg = breiteVon(src, 1200); } else k = kleinVon(T, src);
      /* Runde 43: T.webpSet hängt die grossen Fassungen aus groessen.js an (fehlt sie, wie bisher) */
      var set = k ? (T.webpSet ? T.webpSet(k, src, wk, wg) : T.esc(k) + ' ' + wk + 'w, ' + T.esc(src) + ' ' + wg + 'w') : '';
      h = '<img src="' + T.esc(src) + '"' + (set ? ' srcset="' + set + '" sizes="' + sizes + '"' : '') +
        ' alt="' + T.esc(alt || '') + '" loading="' + (eager ? 'eager' : 'lazy') + '" decoding="async">';
    }
    return eager ? h.replace('<img ', '<img fetchpriority="high" ') : h;
  }

  /* Runde 40: Zahlen, Normen und Telefonnummern brechen nicht mitten durch («SN 592 000», «SIA 382/5», «20 %»,
     «12 Monate», «056 402 10 00»), Formularnamen wie «EN-103-AG» bleiben ganz (.us-nb). h ist schon maskiert (T.esc). */
  var NB_EINHEIT = /(\d[\d.,’'½]*) (?=%|°C|m²|m³|kWh?\b|l\/s\b|[DL]U\b|mm\b|cm\b|m\b|Min\.|Minuten\b|Stunden\b|Tagen?\b|Wochen\b|Monaten?\b|Jahren?\b|Zimmer\b|Wohnungen\b|Häuser\b)/g;
  function nb(h) {
    return String(h || '')
      .replace(/\b0\d{2} \d{3} \d{2} \d{2}\b/g, function (m) { return m.replace(/ /g, '\u00a0'); })
      .replace(/\b(SN|SIA|SVGW|EN|VKF|SWKI) (?=\d|EN \d|W\d)/g, '$1\u00a0')
      .replace(/(\d) (?=\d{3}\b)/g, '$1\u00a0')
      .replace(NB_EINHEIT, '$1\u00a0')
      .replace(/\b([A-Z]{2,4}-\d{2,4}-[A-Z]{2})\b/g, '<span class="us-nb">$1</span>');
  }
  /* Titel: wie nb(), dazu bleibt ein Gedankenstrich beim Wort davor («… Wasserschaden – was tun?», keine Zeile beginnt mit –) */
  function titelH(T, x) { return nb(T.esc(x)).replace(/ ([–—]) /g, '\u00a0$1 '); }

  /* Text mit Absätzen (Leerzeile oder Zeilenumbruch = neuer Absatz). Die Telefonnummer der Firma wird zum Link. */
  function absaetze(T, text, cls) {
    var tel = t(T.co.firma && T.co.firma.telefon);
    return String(text || '').split(/\r?\n+/).map(t).filter(Boolean).map(function (p) {
      var h = T.esc(p);
      if (tel && h.indexOf(T.esc(tel)) > -1) h = h.split(T.esc(tel)).map(nb).join('<a href="' + T.telHref(tel) + '">' + T.esc(tel).replace(/ /g, '&nbsp;') + '</a>');
      else h = nb(h);
      return '<p' + (cls ? ' class="' + cls + '"' : '') + '>' + h + '</p>';
    }).join('');
  }

  /* ======================================================================
     Bausteine
     ====================================================================== */
  function pfad(T, s, basis) {
    return '<nav class="us-pfad" aria-label="Brotkrumen"><ol><li><a href="' + T.esc(basis) + '">' + T.esc(T.co.firma.name) + '</a></li>' +
      '<li aria-current="page">' + T.esc(t(s.kurztitel) || s.titel || s.slug) + '</li></ol></nav>';   /* R40: Kurztitel wie in Menü und Fuss */
  }
  function knopf(T, s, thema) {
    var k = s.knopf && typeof s.knopf === 'object' ? s.knopf : {}, z = t(k.ziel), f = T.co.firma;
    var href = /^#[\w-]+$/.test(z) || /^(https?:|mailto:|tel:)/.test(z) ? z : '#kontakt';
    var th = t(k.thema) || thema, art = artVon(s);
    /* Haustechnik: Störung, Wartung und Schnupperlehre öffnen das Formular als Blatt (data-ht-formular, wenn es das gibt) */
    var blatt = T.key === 'haustechnik' && /^(stoerung|wartung|schnupperlehre)$/.test(art) ? ' data-ht-formular="' + art + '"' : '';
    /* Haustechnik, Störung: daneben «Wartung anmelden» wie im Störungsdienst-Band der Firmenseite (band.wartung) */
    var wt = T.key === 'haustechnik' && art === 'stoerung' && T.co.band ? t(T.co.band.wartung) : '';
    return '<div class="btns"><a class="btn" href="' + T.esc(href) + '"' + (th ? ' data-thema="' + T.esc(th) + '"' : '') + (art ? ' data-art="' + art + '"' : '') + blatt + '>' +
      T.esc(t(k.text) || 'Anfrage stellen') + T.icon('arrow') + '</a>' +
      (wt ? '<button class="btn btn--ghost" type="button" data-ht-formular="wartung">' + T.icon('service') + T.esc(wt) + '</button>' : '') +
      '<a class="btn btn--ghost" href="' + T.telHref(f.telefon) + '">' + T.icon('phone') + T.esc(f.telefon) + '</a></div>';
  }
  function fakten(s) { return objs(s.fakten).filter(function (x) { return t(x.name) && t(x.wert); }); }
  function zellen(T, F, cls) {
    return F.map(function (x) {
      return '<div class="' + cls + '"><dt>' + T.esc(x.name) + '</dt><dd>' + nb(T.esc(x.wert)) + '</dd></div>';
    }).join('');
  }
  function kickerTyp(T, typ) { return '<p class="kicker us-kopf__k">' + T.esc(TYP_KICKER[typ]) + '</p>'; }
  /* Eckdaten als ruhige Zeile unter dem Kopf (alle Arten) */
  function faktenZeile(T, F) {
    return F.length ? '<dl class="us-fakten" style="--n:' + F.length + '">' + zellen(T, F, 'us-fakten__z') + '</dl>' : '';
  }
  /* Stufe im Vergleich, zu der ein Schritt gehört (ablauf[i].stufe, Zahl oder Text aus dem Admin), sonst -1 */
  function stufeVon(x) { var n = parseInt(x && x.stufe, 10); return isFinite(n) && n >= 0 ? n : -1; }

  /* ---------- Kopfbild (Leistung und Gebiet): der Vergleich (ctx.vgKopf), das Foto mit Bildtext darunter oder das Zeichen ---------- */
  function kopfBild(T, s, ctx) {
    if (ctx.vgKopf) return '<div class="us-kopf__foto us-kopf__foto--vg">' + ctx.vgKopf + '</div>';
    var K = ctx.karte, unter = K && K.x.bild === s.bild ? t(K.x.bildtext) : '';
    return mitBild(s)
      ? '<figure class="us-kopf__foto"><div class="us-kopf__bild" data-us-held>' + bild(T, s.bild, s.alt, GR_KOPF, true, true) +
        (t(s.hinweis) ? '<span class="hero__tag">' + T.esc(s.hinweis) + '</span>' : '') + '</div>' +
        (unter ? '<figcaption class="us-kopf__bildtext">' + T.esc(unter) + '</figcaption>' : '') + '</figure>'
      : '<div class="us-kopf__foto us-kopf__foto--leer" aria-hidden="true"><span class="us-kopf__symbol">' + T.icon((K && K.x.icon) || (T.key === 'haustechnik' ? 'planung' : 'pin')) + '</span></div>';
  }
  /* ---------- Kopf Leistung und Gebiet: Titel, Text und Knopf links, das Bild rechts, darunter die Eckdaten ---------- */
  function kopfLeistung(T, s, ctx) {
    if (vbAn(T) && !ctx.vgKopf && mitBild(s)) return vbKopf(T, s, ctx, false);
    var hw = T.key === 'haustechnik' ? t(T.co.firma.hinweis) : '';
    return '<section class="us-kopf us-kopf--' + (T.key === 'haustechnik' ? 'plan' : 'bau') + (ctx.vgKopf ? ' us-kopf--vg' : '') + '" id="start" aria-labelledby="us-titel">' +
      '<div class="wrap us-kopf__in">' + pfad(T, s, ctx.basis) +
      '<div class="us-kopf__grid"><div class="us-kopf__text">' + kickerTyp(T, typVon(s)) + '<h1 id="us-titel">' + titelH(T, s.titel) + '</h1>' +
      (t(s.untertitel) ? '<p class="us-kopf__unter">' + nb(T.esc(s.untertitel)) + '</p>' : '') +
      /* R40: mit Vollbild (Kopf mit Vorher – nachher) wie im Fotokopf: der Kurztext nur ohne Untertitel */
      (t(s.kurz) && !(vbAn(T) && t(s.untertitel)) ? '<p class="lead">' + nb(T.esc(s.kurz)) + '</p>' : '') + knopf(T, s, ctx.thema) +
      (hw ? '<p class="us-kopf__hinweis"><span class="pulse" aria-hidden="true"></span>' + T.esc(hw) + '</p>' : '') +
      '</div>' + kopfBild(T, s, ctx) + '</div>' + faktenZeile(T, fakten(s)) + '</div></section>';
  }


  /* ---------- Kopf Referenz: Titel und Text nebeneinander, darunter das grosse Foto und die Fakten als Leiste ----------
     R35: ctx.ohneFakten (Projektdossier: die Fakten stehen im Kasten «Projektdaten»), ctx.typ, ctx.knoepfe und
     ctx.faktenHtml (Projekt im Verkauf) */
  function kopfReferenz(T, s, ctx) {
    if (vbAn(T) && mitBild(s)) return vbKopf(T, s, ctx, true);
    var F = fakten(s), plan = T.key === 'haustechnik';
    var leiste = ctx.ohneFakten ? '' : ctx.faktenHtml != null ? ctx.faktenHtml : faktenZeile(T, F);
    return '<section class="us-kopf us-kopf--ref' + (plan ? ' us-kopf--ref-plan' : '') + (ctx.typ === 'projekt' ? ' us-kopf--pj' : '') + '" id="start" aria-labelledby="us-titel"><div class="wrap us-kopf__in">' + pfad(T, s, ctx.basis) +
      '<div class="us-ref__kopf"><div>' + kickerTyp(T, ctx.typ || 'referenz') + '<h1 id="us-titel">' + titelH(T, s.titel) + '</h1>' +
      (t(s.untertitel) ? '<p class="us-kopf__unter">' + nb(T.esc(s.untertitel)) + '</p>' : '') + '</div>' +
      '<div class="us-ref__text">' + (t(s.kurz) ? '<p class="lead">' + nb(T.esc(s.kurz)) + '</p>' : '') + (ctx.knoepfe || knopf(T, s, ctx.thema)) + '</div></div>' +
      (mitBild(s) ? '<figure class="us-ref__foto"><div class="us-ref__bild" data-us-held>' + bild(T, s.bild, s.alt, GR_REF, true, true) +
        (t(s.hinweis) ? '<span class="hero__tag">' + T.esc(s.hinweis) + '</span>' : '') + '</div></figure>' : '') + leiste +
      '</div></section>';
  }

  /* ---------- Runde 38 Vollbild: Fotokopf bis an den Rand ----------
     Hat die Firma den Vollbild-Auftritt (co.vollbild.aktiv), steht das grosse Foto der Unterseite über die ganze Höhe des
     Kopfs: am PC rechts bis an den Rand, am Handy oben über die ganze Breite. Titel, Text und Knöpfe stehen links bzw.
     darunter, ohne Kicker; die Eckdaten unter dem Kopf. Mit Vorher – nachher im Kopf (ctx.vgKopf) oder ohne Foto bleibt der
     Kopf wie vorher. Die Titelgrösse folgt dem längsten Wort (--w, unterseiten.css), damit kein Wort mitten im Wort bricht.
     Die Grössen des Fotos (GR_VB) stehen gleich in seite.php (US_GR_VB, für den Preload). */
  /* R40: Ein Foto 3:2 füllt am PC den Rahmen 5:4 (58 % der Breite) und am Handy das Quadrat: es ist rund 64 bzw. 150 %
     der Fensterbreite breit, sonst nimmt der Browser eine zu kleine Fassung (unscharf) */
  var GR_VB = '(max-width: 900px) 150vw, 64vw';
  function vbAn(T) { var v = T.co && T.co.vollbild; return !!(v && typeof v === 'object' && v.aktiv === true); }
  /* R40: wie titelH() hängt « – » am Wort davor («Wasserschaden –» zählt als ein Wort); getrennt wird an Leerzeichen
     und nach Bindestrichen (der Strich bleibt in der Zeile) */
  function langesWort(x) {
    return String(x || '').replace(/ ([–—]) /g, '\u00a0$1 ').split(/[ \t\r\n]+/).reduce(function (m, w) {
      return w.split('-').reduce(function (n, v, i, a) { return Math.max(n, v.length + (i < a.length - 1 ? 1 : 0)); }, m);
    }, 5);
  }
  /* Bildausschnitt «x% y%»: seiten[i].fokus, sonst der Ausschnitt der Karte im Angebot mit demselben Foto */
  var FOKUS = /^-?\d{1,3}(\.\d+)?% -?\d{1,3}(\.\d+)?%$/;
  function vbFokus(s, K) {
    var f = t(s.fokus);
    if (!FOKUS.test(f) && K && K.x && K.x.bild === s.bild) f = t(K.x.fokus);
    return FOKUS.test(f) ? f : '';
  }
  function vbKopf(T, s, ctx, ref) {
    var plan = T.key === 'haustechnik', hw = !ref && plan ? t(T.co.firma.hinweis) : '', fk = vbFokus(s, ctx.karte);
    var leiste = ref && ctx.ohneFakten ? '' : ref && ctx.faktenHtml != null ? ctx.faktenHtml : faktenZeile(T, fakten(s));
    return '<section class="us-kopf us-kopf--vb us-kopf--' + (plan ? 'plan' : 'bau') + (ctx.typ === 'projekt' ? ' us-kopf--pj' : '') +
      '" id="start" aria-labelledby="us-titel"><div class="us-vb">' +
      '<div class="us-vb__text"><div class="us-kopf__text">' + pfad(T, s, ctx.basis) +
      '<h1 id="us-titel" style="--w:' + langesWort(s.titel) + '">' + titelH(T, s.titel) + '</h1>' +
      (t(s.untertitel) ? '<p class="us-kopf__unter">' + nb(T.esc(s.untertitel)) + '</p>' : '') +
      /* wenig Text: der Kurztext (Beschreibung für Google) steht nur, wenn es keinen Untertitel gibt */
      (t(s.kurz) && !t(s.untertitel) ? '<p class="lead">' + nb(T.esc(s.kurz)) + '</p>' : '') + ((ref && ctx.knoepfe) || knopf(T, s, ctx.thema)) +
      (hw ? '<p class="us-kopf__hinweis"><span class="pulse" aria-hidden="true"></span>' + T.esc(hw) + '</p>' : '') + '</div></div>' +
      '<figure class="us-vb__foto"><div class="us-vb__bild" data-us-held' + (fk ? ' style="--fokus:' + fk + '"' : '') + '>' + bild(T, s.bild, s.alt, GR_VB, true, true) +
      (t(s.hinweis) ? '<span class="hero__tag">' + T.esc(s.hinweis) + '</span>' : '') + '</div></figure>' +
      '</div>' + (leiste ? '<div class="wrap us-vb__fakten">' + leiste + '</div>' : '') + '</section>';
  }

  /* ---------- Überblick: die Abschnitte untereinander, Zwischentitel links, Text rechts (keine Reihenfolge, keine Nummern) ---------- */
  function abschnitteListe(s) { return objs(s.abschnitte).filter(function (a) { return t(a.titel) || t(a.text) || zeilen(a.liste).length; }); }
  function posZeilen(T, A) {
    return '<div class="us-pos">' + A.map(function (a) {
      var L = zeilen(a.liste);
      return '<div class="us-pos__z" data-us-rein>' + (t(a.titel) ? '<h2>' + T.esc(a.titel) + '</h2>' : '<span></span>') +
        '<div class="us-pos__text">' + absaetze(T, a.text) + (L.length ? '<ul class="us-pos__liste" role="list">' + L.map(function (x) { return '<li>' + nb(T.esc(x)) + '</li>'; }).join('') + '</ul>' : '') + '</div></div>';
    }).join('') + '</div>';
  }
  function ueberblick(T, s) {
    var A = abschnitteListe(s);
    if (!A.length) return '';
    return '<section class="sec us-ueberblick" id="ueberblick" aria-labelledby="us-ueberblick-k"><div class="wrap">' +
      '<p class="kicker" id="us-ueberblick-k">Überblick</p>' + posZeilen(T, A) + '</div></section>';
  }

  /* ---------- Ablauf: Masskette (Haustechnik), Folge (Immobilien), Fotos (mit Bildern, z.B. Bauablauf) oder neben dem
     Vergleich (vgTeil: am PC klebt der Vergleich rechts, der Schritt in der Mitte des Fensters wählt seine Stufe) ---------- */
  function schritteListe(s) { return objs(s.ablauf).filter(function (x) { return t(x.titel) || t(x.text); }); }
  function schrittBild(T, x, i, cls, sizes) {
    return mitBild(x) ? '<button type="button" class="' + cls + '" data-us-foto="schritte" data-i="' + i + '">' + bild(T, x.bild, x.alt, sizes, false, false) +
      (t(x.hinweis) ? '<span class="hero__tag">' + T.esc(x.hinweis) + '</span>' : '') + '<span class="sr"> Foto vergrössern</span></button>' : '';
  }
  function ablauf(T, s, vgTeil) {
    var S = schritteListe(s);
    if (!S.length) return '';
    var fotos = S.some(mitBild), typ = typVon(s), plan = T.key === 'haustechnik';
    var kick = typ === 'referenz' ? 'Bauablauf' : 'Ablauf';
    var head = '<div class="sec-head"><div><p class="kicker">' + kick + '</p><h2 id="us-schritte-t">' + schritteTitel(S.length) + '</h2></div></div>';
    var body;
    if (vgTeil) {
      body = '<div class="us-sv"><div class="us-sv__vg">' + vgTeil + '</div><ol class="us-sv__liste" role="list">' + S.map(function (x, i) {
        var st = stufeVon(x);
        return '<li class="us-sv__s"' + (st >= 0 ? ' data-us-stufe="' + st + '"' : '') + ' data-us-rein><span class="us-sv__nr" aria-hidden="true">' + T.pad(i + 1) + '</span>' +
          '<div class="us-sv__t"><h3><span class="sr">Schritt ' + (i + 1) + ': </span>' + T.esc(x.titel) + '</h3>' + absaetze(T, x.text) +
          schrittBild(T, x, i, 'us-sv__bild', '(max-width: 999px) 92vw, 34vw') + '</div></li>';
      }).join('') + '</ol></div>';
      return '<section class="sec us-schritte us-schritte--vergleich" id="schritte" aria-labelledby="us-schritte-t"><div class="wrap">' + head + body + '</div></section>';
    }
    if (fotos) {
      body = '<ol class="us-bau' + (S.length % 3 === 0 || S.length > 4 ? ' us-bau--drei' : '') + '" role="list">' + S.map(function (x, i) {
        var b = schrittBild(T, x, i, 'us-bau__bild', '(max-width: 699px) 80vw, (max-width: 1099px) 46vw, 400px') || '<span class="us-bau__bild us-bau__bild--leer" aria-hidden="true"></span>';
        return '<li class="us-bau__s" data-us-rein><span class="us-bau__nr" aria-hidden="true">' + T.pad(i + 1) + '</span><h3><span class="sr">Schritt ' + (i + 1) + ': </span>' + T.esc(x.titel) + '</h3>' +
          absaetze(T, x.text) + b + '</li>';
      }).join('') + '</ol>';
    } else if (plan) {
      body = '<ol class="us-kette" role="list" style="--n:' + S.length + '">' + S.map(function (x, i) {
        return '<li class="us-kette__s" style="--i:' + i + '"><span class="us-kette__nr" aria-hidden="true">' + T.pad(i + 1) + '</span>' +
          '<h3><span class="sr">Schritt ' + (i + 1) + ': </span>' + T.esc(x.titel) + '</h3>' + absaetze(T, x.text) + '</li>';
      }).join('') + '</ol>';
    } else {
      body = '<ol class="us-folge" role="list" style="--n:' + S.length + '">' + S.map(function (x, i) {
        return '<li class="us-folge__s" style="--i:' + i + '"><span class="us-folge__b" aria-hidden="true">' + (i + 1) + '</span>' +
          '<h3><span class="sr">Schritt ' + (i + 1) + ': </span>' + T.esc(x.titel) + '</h3>' + absaetze(T, x.text) + '</li>';
      }).join('') + '</ol>';
    }
    return '<section class="sec us-schritte' + (fotos ? ' us-schritte--fotos' : '') + '" id="schritte" aria-labelledby="us-schritte-t"><div class="wrap">' + head + body + '</div></section>';
  }

  /* ---------- Fotos: Raster je nach Anzahl, Klick öffnet die Grossansicht ----------
     Reihen am PC (6 Spalten): A ein grosses und zwei kleine Fotos, B drei gleiche, C zwei gleiche, D eines über die
     ganze Breite. Die Reihen gehen immer auf, es bleibt nie ein Foto allein (z.B. 10 Fotos: A, B, C, C).
     Am Handy 2 Spalten, das grosse über die ganze Breite und bei ungerader Zahl auch das letzte. */
  function galerieListe(s) { return objs(s.galerie).filter(mitBild); }
  function galerieReihen(n) {
    if (n < 1) return [];
    if (n < 3 || n === 4) return n === 1 ? ['D'] : n === 2 ? ['C'] : ['C', 'C'];
    var m = n - 3, c = 0, r = ['A'];
    while ((m - 2 * c) % 3) c++;
    for (var b = (m - 2 * c) / 3; b || c;) { if (b) { r.push('B'); b--; } if (c) { r.push('C'); c--; } }
    return r;
  }
  function galerieArten(n) {
    var a = [];
    galerieReihen(n).forEach(function (r) {
      a.push.apply(a, r === 'A' ? ['gross', 'klein', 'klein'] : r === 'B' ? ['drittel', 'drittel', 'drittel'] : r === 'C' ? ['halb', 'halb'] : ['ganz']);
    });
    var voll = function (x) { return x === 'gross' || x === 'ganz'; }, offen = a.filter(function (x) { return !voll(x); }).length;
    if (offen % 2) for (var i = a.length - 1; i >= 0; i--) if (!voll(a[i])) { a[i] += ' us-fotos__f--ende'; break; }
    return a;
  }
  /* Sind alle Fotos hoch (galerie[i].format «hoch»), stehen sie nebeneinander im Hochformat, höchstens vier pro Reihe.
     R35: o (Projekt im Verkauf) setzt kicker, titel und lead des Kopfes; ohne o bleibt alles wie bisher. */
  function galerie(T, s, o) {
    var G = galerieListe(s);
    if (!G.length) return '';
    var vis = G.some(function (x) { return /visualisierung/i.test(t(x.hinweis)); });
    var hoch = G.every(function (x) { return t(x.format) === 'hoch'; }), sp = Math.min(G.length, 4);
    var arten = hoch ? G.map(function (x, i) { return 'hoch' + (G.length % 2 && i === G.length - 1 ? ' us-fotos__f--ende' : ''); }) : galerieArten(G.length);
    var gk = o ? o(G, vis) : { kicker: 'Fotos', titel: 'Eigene Fotos.', lead: vis ? HINWEIS_VIS : '' };
    return '<section class="sec us-fotos-sec" id="fotos" aria-labelledby="us-fotos-t"><div class="wrap">' +
      '<div class="sec-head"><div><p class="kicker">' + T.esc(gk.kicker) + '</p><h2 id="us-fotos-t">' + T.esc(gk.titel) + '</h2></div>' + (gk.lead ? '<p class="lead">' + T.esc(gk.lead) + '</p>' : '') + '</div>' +
      '<ul class="us-fotos' + (hoch ? ' us-fotos--hoch" style="--sp:' + sp : '') + '" role="list">' + G.map(function (x, i) {
        var a = arten[i], gross = /^(gross|ganz)/.test(a), handyVoll = gross || / us-fotos__f--ende/.test(a);
        var sizes = (handyVoll ? '(max-width: 699px) 100vw, ' : '(max-width: 699px) 50vw, ') +
          (hoch ? Math.round(100 / sp) + 'vw' : a.indexOf('gross') === 0 ? '66vw' : a.indexOf('ganz') === 0 ? '1200px' : a.indexOf('halb') === 0 ? '50vw' : '33vw');
        return '<li class="us-fotos__f us-fotos__f--' + a + '" data-us-rein><button type="button" class="us-foto" data-us-foto="fotos" data-i="' + i + '">' +
          bild(T, x.bild, x.alt, sizes, false, gross) +
          (t(x.hinweis) ? '<span class="hero__tag">' + T.esc(x.hinweis) + '</span>' : '') + '<span class="sr"> Foto vergrössern</span></button>' +
          (t(x.titel) ? '<p class="us-fotos__t">' + T.esc(x.titel) + '</p>' : '') + '</li>';
      }).join('') + '</ul></div></section>';
  }

  /* ---------- Fragen und Antworten (aufklappbar) ---------- */
  function fragen(T, s) {
    var Q = objs(s.fragen).filter(function (x) { return t(x.frage) && t(x.antwort); });
    if (!Q.length) return '';
    return '<section class="sec us-fragen-sec" id="fragen" aria-labelledby="us-fragen-t"><div class="wrap us-fragen-grid">' +
      '<div class="sec-head"><div><p class="kicker">Fragen</p><h2 id="us-fragen-t">Häufige Fragen.</h2></div></div><div class="us-fragen">' + Q.map(function (x, i) {
        return '<details class="us-frage" data-us-rein' + (i === 0 ? ' open' : '') + '><summary>' +
          '<span class="us-frage__t">' + T.esc(x.frage) + '</span><span class="us-frage__zu" aria-hidden="true"></span></summary>' +
          '<div class="us-frage__a">' + absaetze(T, x.antwort) + '</div></details>';
      }).join('') + '</div></div></section>';
  }

  /* ---------- Weitere Seiten: verwandte Leistungen und Referenzen ----------
     Eingeschaltete Seiten führen zur Unterseite, ausgeschaltete zur Karte auf der Firmenseite (Angebot, Referenzen).
     Text von der Unterseite oder sonst von der Karte auf der Firmenseite. Foto: bei Leistungen nur das grosse Foto
     einer eingeschalteten Unterseite (es wird beim Übergang zum grossen Foto), sonst das Zeichen der Leistung wie in
     der Planlegende. Bei Referenzen ein Foto des Projekts. Nie ein Foto, das auf dieser Seite schon steht. */
  function fotosDerSeite(s) {
    var m = {};
    [s.bild].concat(galerieListe(s).map(function (x) { return x.bild; }), objs(s.ablauf).map(function (x) { return x.bild; }),
      stationenBilder(s).map(function (x) { return x.bild; }), objs(s.fortschritt).map(function (x) { return x.bild; }))   /* R35 */
      .forEach(function (b) { if (t(b)) m[t(b)] = true; });
    return m;
  }
  function verwandtListe(T, s, basis) {
    var gesehen = {}, schon = fotosDerSeite(s);
    var frei = function (b) { b = t(b); return b && !schon[b] ? b : ''; };
    return zeilen(s.verwandt).map(function (slug) {
      slug = slug.toLowerCase();
      if (gesehen[slug] || slug === s.slug) return null;
      gesehen[slug] = true;
      var v = T.seiteFinden(T.co, slug);
      if (!v) return null;
      var an = T.seiteAn(v), typ = typVon(v), k = null, g = null;
      var o = { slug: slug, an: an, typ: typ, titel: t(v.titel) || slug, bild: '', alt: '', text: t(v.kurz) || t(v.untertitel), icon: '' };
      if (an && frei(v.bild)) { o.bild = frei(v.bild); o.alt = t(v.alt); o.hinweis = t(v.hinweis); }
      if (typ === 'referenz') {
        g = gruppeVon(T, v);
        if (g) {
          var fo = gruppenFotos(T, g.g).filter(function (x) { return frei(x.bild); })[0];
          if (!o.bild && fo) { o.bild = t(fo.bild); o.alt = t(fo.alt); o.hinweis = t(fo.hinweis); }
          if (!o.text) o.text = String(g.g.fakten || '').split(/\s+·\s+/).map(t).filter(Boolean).join(', ');
        }
      } else {
        k = karteVon(T, v);
        if (k) {
          if (!o.text) o.text = t(k.x.text);
          o.icon = t(k.x.icon);
        }
      }
      if (an) { o.href = T.seiteHref(T.key, slug); o.mehr = 'Mehr erfahren'; }
      else if (typ === 'referenz' && g && projekteZeigen(T)) { o.href = basis + '#projekte'; o.mehr = 'Bei den Referenzen ansehen'; }
      else if (typ !== 'referenz' && k) { o.href = basis + '#angebot'; o.mehr = 'Im Angebot ansehen'; }
      else return null;
      return o;
    }).filter(Boolean);
  }
  function verwandt(T, s, basis) {
    var V = verwandtListe(T, s, basis);
    if (!V.length) return '';
    /* Fotos nur, wenn jede Karte eines hat, sonst alle mit Zeichen (nicht gemischt) */
    if (!V.every(function (o) { return o.bild; })) V.forEach(function (o) { o.bild = ''; o.hinweis = ''; });
    var arten = V.map(function (o) { return o.typ === 'referenz' ? 'r' : 'l'; }).filter(function (x, i, a) { return a.indexOf(x) === i; });
    var titel = arten.length > 1 ? 'Weitere Seiten.' : arten[0] === 'r' ? 'Weitere Referenzen.' : 'Weitere Leistungen.';
    return '<section class="sec us-mehr-sec" id="mehr" aria-labelledby="us-mehr-t"><div class="wrap">' +
      '<div class="sec-head"><div><p class="kicker">Mehr dazu</p><h2 id="us-mehr-t">' + titel + '</h2></div></div>' +
      '<ul class="us-karten us-karten--' + Math.min(V.length, 3) + (V.some(function (o) { return o.bild; }) ? '' : ' us-karten--zeichen') + '" role="list">' + V.map(function (o) {
        /* KI-Bilder tragen auch auf der Karte den Hinweis (UWG), «Foto» steht nur auf der Seite selbst */
        var vis = /visualisierung/i.test(o.hinweis || '') ? '<span class="hero__tag">' + T.esc(o.hinweis) + '</span>' : '';
        var b = o.bild ? '<span class="us-karte__bild">' + bild(T, o.bild, o.alt, '(max-width: 699px) 92vw, 30vw', false, false) + vis + '</span>'
          : '<span class="us-karte__bild us-karte__bild--symbol" aria-hidden="true">' + T.icon(o.icon || (o.typ === 'referenz' ? 'pin' : 'doc')) + '</span>';
        return '<li class="us-karte' + (o.an ? '' : ' us-karte--aus') + '" data-us-rein>' + b +
          '<h3 class="us-karte__titel"><a class="us-karte__link" href="' + T.esc(o.href) + '">' + titelH(T, o.titel) + '</a></h3>' +
          (o.text ? '<p class="us-karte__text">' + nb(T.esc(o.text)) + '</p>' : '') +
          '<span class="us-karte__mehr" aria-hidden="true">' + T.esc(o.mehr) + T.icon('arrow') + '</span></li>';
      }).join('') + '</ul></div></section>';
  }

  /* ---------- Seite nicht gefunden (unbekannte oder ausgeschaltete Adresse) ---------- */
  function fehlt(T, basis) {
    var an = T.seitenVon(T.co).filter(T.seiteAn);
    var plan = T.key === 'haustechnik';
    return '<section class="us-kopf us-kopf--404' + (plan ? ' us-kopf--plan' : ' us-kopf--bau') + '" id="start" aria-labelledby="us-titel">' +
      '<div class="wrap us-kopf__in"><div class="us-404">' +
      '<p class="kicker">Fehler 404</p><h1 id="us-titel">Diese Seite gibt es nicht.</h1><p class="lead">Die Adresse hat sich vielleicht geändert. Auf der Startseite finden Sie alles.</p>' +
      '<div class="btns"><a class="btn" href="' + T.esc(basis) + '">Zur Startseite' + T.icon('arrow') + '</a></div>' +
      (an.length ? '<div class="us-404__liste"><p class="kicker">Mehr dazu</p><ul role="list">' + an.map(function (x) {
        return '<li><a href="' + T.esc(T.seiteHref(T.key, x.slug)) + '">' + T.esc(x.titel || x.slug) + T.icon('arrow') + '</a></li>';
      }).join('') + '</ul></div>' : '') + '</div></div></section>';
  }

  /* ======================================================================
     Titel, Beschreibung, Adresse und strukturierte Daten
     ====================================================================== */
  function metaSetzen(attr, name, wert) {
    var m = D.querySelector('meta[' + attr + '="' + name + '"]');
    if (wert == null) { if (m) m.parentNode.removeChild(m); return; }
    if (!m) { m = D.createElement('meta'); m.setAttribute(attr, name); D.head.appendChild(m); }
    m.setAttribute('content', wert);
  }
  function kanonisch(url) {
    var l = D.querySelector('link[rel="canonical"]');
    if (!url) return;
    if (!l) { l = D.createElement('link'); l.rel = 'canonical'; D.head.appendChild(l); }
    l.setAttribute('href', url);
  }
  function absolut(web, T, src) {
    src = t(src);
    if (!src || !web) return '';
    if (/^https?:\/\//.test(src)) return src;
    return /^assets\//.test(src) ? web + T.bigSrc(src) : '';
  }
  /* Gleich aufgebaut wie in seite.php (ld_seite) */
  function strukturDaten(T, s, web, url) {
    var f = T.co.firma, typ = typVon(s), F = fakten(s);
    var wert = function (n) { var x = F.filter(function (y) { return y.name.toLowerCase() === n; })[0]; return x ? x.wert : ''; };
    var g = [];
    var firma = web ? { '@id': web + '#firma', name: f.name } : { name: f.name };
    var img = absolut(web, T, s.bild);
    if (typ === 'projekt') g.push(projektDaten(T, s, firma, url, img));   /* R35 */
    else if (typ === 'leistung') {
      var L = { '@type': 'Service', name: s.titel, serviceType: s.titel, provider: firma, areaServed: wert('gebiet') || (T.key === 'haustechnik' ? 'Limmattal' : 'Kanton Aargau') };
      if (t(s.kurz)) L.description = t(s.kurz);
      if (url) L.url = url;
      if (img) L.image = img;
      g.push(L);
    } else {
      var P = { '@type': 'WebPage', name: s.titel, publisher: firma };
      if (t(s.kurz)) P.description = t(s.kurz);
      if (url) P.url = url;
      if (img) P.primaryImageOfPage = { '@type': 'ImageObject', url: img };
      if (typ === 'referenz') {
        var ort = wert('ort'), art = wert('art');
        var about = { '@type': /mehrfamilienhaus/i.test(art) ? 'ApartmentComplex' : 'Residence', name: s.titel };
        /* «Würenlingen AG»: Ort und Kanton getrennt */
        var kt = /^(.*\S)\s+([A-Z]{2})$/.exec(ort);
        if (ort) about.address = { '@type': 'PostalAddress', addressLocality: kt ? kt[1] : ort, addressCountry: 'CH' };
        if (kt) about.address.addressRegion = kt[2];
        var bilder = [s.bild].concat(galerieListe(s).map(function (x) { return x.bild; }), stationenBilder(s).map(function (x) { return x.bild; })).map(function (b) { return absolut(web, T, b); }).filter(Boolean);
        if (bilder.length) about.image = bilder.filter(function (x, i, a) { return a.indexOf(x) === i; });
        P.about = about;
      } else if (t(s.titel)) P.about = { '@type': 'Place', name: s.titel };
      g.push(P);
    }
    if (web && url) g.push({ '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name: f.name, item: web },
      { '@type': 'ListItem', position: 2, name: s.titel, item: url }
    ] });
    var Q = objs(s.fragen).filter(function (x) { return t(x.frage) && t(x.antwort); });
    if (Q.length) g.push({ '@type': 'FAQPage', mainEntity: Q.map(function (x) { return { '@type': 'Question', name: t(x.frage), acceptedAnswer: { '@type': 'Answer', text: t(x.antwort) } }; }) });
    return { '@context': 'https://schema.org', '@graph': g };
  }
  function ldSetzen(data) {
    var alt = D.getElementById('ld-seite');
    if (alt) alt.parentNode.removeChild(alt);
    if (!data) return;
    var el = D.createElement('script');
    el.type = 'application/ld+json';
    el.id = 'ld-seite';
    el.textContent = JSON.stringify(data);
    D.head.appendChild(el);
  }

  /* ======================================================================
     Verhalten nach dem Aufbau
     ====================================================================== */
  var erstesMal = true;
  /* Links auf Abschnitte (#…): live setzt seite.php <base href="/">, dann würde «#kontakt» zur Startseite führen.
     Fehlt der Abschnitt hier (z.B. #projekte), führt der Link zur Firmenseite. */
  function anker(T, basis) {
    var mitBase = !!D.querySelector('base[href]');
    [].forEach.call(D.querySelectorAll('#app a[href^="#"]'), function (a) {
      var id = a.getAttribute('href').slice(1);
      if (!id) return;
      if (!D.getElementById(id)) a.setAttribute('href', basis + '#' + id);
      else if (mitBase) a.setAttribute('href', location.pathname + location.search + '#' + id);
    });
    if (!mitBase) return;
    /* Mit der Maus weich hinscrollen (mit der Tastatur springt der Browser, der Fokus geht mit) */
    T.on(D, 'click', function (e) {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || !e.detail) return;
      var a = e.target.closest && e.target.closest('a[href]');
      if (!a || (a.target && a.target !== '_self') || !a.hash || a.pathname !== location.pathname || a.search !== location.search) return;
      var el = D.getElementById(decodeURIComponent(a.hash.slice(1)));
      if (!el) return;
      e.preventDefault();
      el.scrollIntoView({ behavior: T.REDUCED ? 'auto' : 'smooth', block: 'start' });
      try { history.pushState(null, '', a.href); } catch (err) { /* file:// */ }
    });
  }
  /* Einblenden beim Scrollen wie auf der Hauptseite (Klassen rein und rein--da aus site.css) */
  function einblenden(T) {
    var els = [].slice.call(D.querySelectorAll('#app [data-us-rein]'));
    var kette = [].slice.call(D.querySelectorAll('#app .us-kette, #app .us-folge, #app .us-achsen-bg'));
    var ruhig = T.REDUCED || T.PREVIEW || !('IntersectionObserver' in W);
    if (ruhig) { kette.forEach(function (k) { k.classList.add('is-an'); }); return; }
    var vh = W.innerHeight || 800;
    var io = new IntersectionObserver(function (en) {
      en.filter(function (e) { return e.isIntersecting; })
        .sort(function (a, b) { return (Math.round(a.boundingClientRect.top / 8) - Math.round(b.boundingClientRect.top / 8)) || (a.boundingClientRect.left - b.boundingClientRect.left); })
        .forEach(function (e, i) {
          var el = e.target;
          io.unobserve(el);
          if (!el.hasAttribute('data-us-rein')) { el.classList.add('is-an'); return; }
          var d = Math.min(i, 5) * 70;
          el.style.setProperty('--rein-d', d + 'ms');
          el.classList.add('rein--da');
          setTimeout(function () { el.classList.remove('rein', 'rein--da'); el.style.removeProperty('--rein-d'); }, d + 1250);
        });
    }, { rootMargin: '0px 0px -6% 0px' });
    var unten = els.filter(function (el) { return el.getBoundingClientRect().top >= vh; });
    unten.forEach(function (el) { el.classList.add('rein'); io.observe(el); });
    kette.forEach(function (k) { io.observe(k); });
    T.offs.push(function () { io.disconnect(); unten.forEach(function (el) { el.classList.remove('rein', 'rein--da'); }); });
  }
  /* Grossansicht für Fotos (Galerie und Bauablauf) mit der Grossansicht von site.js */
  function grossansicht(T, s) {
    var listen = {
      fotos: galerieListe(s).map(function (x) { return { bild: x.bild, alt: x.alt, titel: x.titel, hinweis: x.hinweis }; }),
      schritte: schritteListe(s).map(function (x, i) {
        return { bild: x.bild, alt: x.alt, titel: (i + 1) + '. ' + t(x.titel), hinweis: x.hinweis };
      }),
      /* R35: Stationen im Projektdossier und Baufortschritt im Projekt */
      stationen: stationenBilder(s),
      fortschritt: objs(s.fortschritt).filter(mitBild).map(function (x) { return { bild: x.bild, alt: x.alt, titel: t(x.datum), hinweis: x.hinweis }; })
    };
    T.on(D, 'click', function (e) {
      var b = e.target.closest && e.target.closest('[data-us-foto]');
      if (!b) return;
      var art = b.getAttribute('data-us-foto'), i = +b.getAttribute('data-i') || 0;
      var L = (listen[art] || []).map(function (x, k) { return { x: x, k: k }; }).filter(function (o) { return t(o.x.bild); });
      var j = 0;
      L.forEach(function (o, n) { if (o.k === i) j = n; });
      if (L.length) T.lightbox(L.map(function (o) { return o.x; }), j, b);
    });
  }
  /* Schritte neben dem Vergleich (nur am PC, wo der Vergleich klebt): der Schritt in der Mitte des Fensters wird
     hervorgehoben und zeigt seine Stufe (Ereignis vg:stufe an initVergleich in site.js). Ziehen geht trotzdem.
     Am Handy steht der Vergleich über den Schritten, dort springt nichts, während man liest. */
  function stufenKoppeln(T) {
    var sec = D.querySelector('#app .us-schritte--vergleich');
    var rahmen = sec && sec.querySelector('[data-vg]');
    var S = sec ? [].slice.call(sec.querySelectorAll('.us-sv__s[data-us-stufe]')) : [];
    if (!rahmen || !S.length || !('IntersectionObserver' in W) || !W.matchMedia) return;
    var mq = W.matchMedia('(min-width: 1000px)'), sichtbar = [], akt = null;
    function setzen(el) {
      if (el === akt) return;
      if (akt) akt.classList.remove('is-aktiv');
      akt = el;
      if (!el) return;
      el.classList.add('is-aktiv');
      rahmen.dispatchEvent(new CustomEvent('vg:stufe', { detail: +el.getAttribute('data-us-stufe') }));
    }
    function waehlen() {
      if (!mq.matches) { setzen(null); return; }
      var mitte = (W.innerHeight || 800) * .45, best = null, bd = Infinity;
      sichtbar.forEach(function (el) {
        var r = el.getBoundingClientRect(), d = Math.abs((r.top + r.bottom) / 2 - mitte);
        if (d < bd) { bd = d; best = el; }
      });
      if (best) setzen(best);
    }
    var io = new IntersectionObserver(function (en) {
      en.forEach(function (e) {
        var k = sichtbar.indexOf(e.target);
        if (e.isIntersecting && k < 0) sichtbar.push(e.target);
        else if (!e.isIntersecting && k > -1) sichtbar.splice(k, 1);
      });
      waehlen();
    }, { rootMargin: '-40% 0px -50% 0px' });
    S.forEach(function (el) { io.observe(el); });
    var mqWechsel = function () { waehlen(); };
    if (mq.addEventListener) mq.addEventListener('change', mqWechsel);
    T.offs.push(function () { io.disconnect(); if (mq.removeEventListener) mq.removeEventListener('change', mqWechsel); setzen(null); });
  }

  /* Formularart: setzt das Feld «art» im Formular (Auswahl, Optionsfelder oder verstecktes Feld), falls es eines gibt,
     und data-art am Formular. Beim Laden die Art der Seite, beim Klick auf einen Knopf mit data-art dessen Art. */
  function artWaehlen(art, klick) {
    /* Immobilien: Kontakt mit Reitern (data-ik-weg), wenn es ihn gibt: beim Klick den passenden Reiter wählen
       (nicht schon beim Laden, sonst lädt das Formular, bevor man es braucht) */
    var weg = klick && { grundstueck: 'verkaufen', bewertung: 'bewertung', interessent: 'interessent', anfrage: 'anfrage' }[art];
    var reiter = weg && D.querySelector('#kontakt [data-ik-weg="' + weg + '"]');
    if (reiter && reiter.getAttribute('aria-selected') !== 'true') reiter.click();
    var form = D.getElementById('formular');
    if (!form || !art) return;
    form.setAttribute('data-art', art);
    [].forEach.call(form.querySelectorAll('[name="art"]'), function (f) {
      var neu = false;
      if (f.type === 'radio' || f.type === 'checkbox') { if (f.value === art && !f.checked) { f.checked = true; neu = true; } }
      else if (f.tagName === 'SELECT') { if (f.value !== art && [].some.call(f.options, function (o) { return o.value === art; })) { f.value = art; neu = true; } }
      else if (f.value !== art) { f.value = art; neu = true; }
      if (neu) ['input', 'change'].forEach(function (ev) { f.dispatchEvent(new Event(ev, { bubbles: true })); });
    });
  }
  /* Thema im Formular wie bei «Anfrage stellen» auf der Firmenseite */
  function themaWaehlen(thema) {
    if (!thema) return;
    var sel = D.getElementById('f-thema');
    if (sel && [].some.call(sel.options, function (o) { return o.value === thema; })) sel.value = thema;
    /* Haustechnik: Gewerke als Kästchen im Formular (kf-thema) */
    [].forEach.call(D.querySelectorAll('#app input[name="kf-thema"]'), function (b) {
      if (b.value === thema && !b.checked) { b.checked = true; b.dispatchEvent(new Event('change', { bubbles: true })); }
    });
  }

  /* Übergang (View Transitions): das Foto der Karte wird zum grossen Foto der Unterseite (pageswap in site.js) und
     zurück auf eine andere Unterseite (Karten unter «Mehr dazu»). Nur wo der Browser es kann, ohne «Bewegung reduzieren». */
  var ruhigMq = W.matchMedia ? W.matchMedia('(prefers-reduced-motion: reduce)') : null;
  function nameSetzen(el, vt) {
    if (!el || !vt) return;
    el.style.viewTransitionName = 'us-bild';
    var weg = function () { el.style.viewTransitionName = ''; };
    vt.finished.then(weg, weg);
  }
  W.addEventListener('pagereveal', function (e) {
    if (!e.viewTransition) return;
    if (ruhigMq && ruhigMq.matches) {
      var vt = e.viewTransition, still = function () { /* ausgelassen, kein Fehler */ };
      ['ready', 'finished', 'updateCallbackDone'].forEach(function (p) { if (vt[p] && vt[p].catch) vt[p].catch(still); });
      vt.skipTransition();
      return;
    }
    var held = D.querySelector('#app [data-us-held] img');
    if (held) { var r = held.getBoundingClientRect(); if (r.bottom > 0 && r.top < W.innerHeight) nameSetzen(held, e.viewTransition); }
  });
  var karteKlick = null;
  D.addEventListener('click', function (e) { karteKlick = (e.target.closest && e.target.closest('.us-karte')) || null; }, true);
  W.addEventListener('pageswap', function (e) {
    if (!e.viewTransition || !karteKlick || (ruhigMq && ruhigMq.matches)) return;
    var img = karteKlick.querySelector('.us-karte__bild img');
    var r = img && img.getBoundingClientRect();
    if (r && r.width > 0 && r.bottom > 0 && r.top < W.innerHeight) nameSetzen(img, e.viewTransition);
  });

  /* ======================================================================
     R35 Immobilien: Projekt im Verkauf, Projektdossier, Verkauf
     Projekt (typ «projekt»): Kopf mit Bild und Eckdaten, Stand, «Das macht das Projekt aus», Überblick, Wohnungsspiegel
     mit Hausschema, Bilder, Kurzbaubeschrieb, Lage (nur die Gemeinde), Baufortschritt, Unterlagen, Fragen und am
     Schluss der Vorbehalt. Leere Teile fehlen. Der Text für Suchmaschinen steht gleich in seite.php (us_text_projekt).
     Projektdossier (Referenz mit «stationen»): Kasten «Projektdaten» neben dem Überblick, dann die Stationen mit Fotos.
     Verkauf: Beispielwohnung (seiten[i].grundriss: true) und Kasten «Neue Projekte» (seiten[i].vormerken: true).
     Feste Wörter: die Liste heisst «Interessentenliste», der Knopf «Vormerken».
     ====================================================================== */
  var PJ_VORBEHALT = 'Visualisierungen zeigen das Projekt beispielhaft. Es gelten die Baupläne, der Baubeschrieb und der Kaufvertrag.';
  var PJ_STATUS = { frei: 'Frei', reserviert: 'Reserviert', verkauft: 'Verkauft' };
  var PJ_THEMA = 'Wohnung oder Haus kaufen';
  /* «#formular» mit diesem Thema öffnet im Kontakt den Weg «Kaufen oder mieten» mit «Kaufen» (initImmoKontakt), ohne
     eingeschaltete Interessentenliste die allgemeine Anfrage */
  var PJ_KNOPF = { text: 'Vormerken', ziel: '#formular', art: 'interessent', thema: PJ_THEMA };
  function mische(a, b) {
    var o = {}, k;
    for (k in a) if (Object.prototype.hasOwnProperty.call(a, k)) o[k] = a[k];
    for (k in b) if (Object.prototype.hasOwnProperty.call(b, k)) o[k] = b[k];
    return o;
  }
  function gesetzt(o) {
    var r = {};
    if (o && typeof o === 'object') for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k) && t(o[k])) r[k] = o[k];
    return r;
  }
  function pjEinheit(s) {
    return s.einheit === 'haus' ? { eins: 'Haus', viele: 'Häuser', der: 'Das', kein: 'Kein', kicker: 'Übersicht' }
      : { eins: 'Wohnung', viele: 'Wohnungen', der: 'Die', kein: 'Keine', kicker: 'Wohnungsspiegel' };
  }
  /* «verkauft», «vergeben» (wie im Modell objekt3d) und «vermietet» gelten als verkauft */
  function pjStatus(x) {
    var v = t(x && x.status).toLowerCase();
    return /^(verkauft|vergeben|vermietet)/.test(v) ? 'verkauft' : /^reserviert/.test(v) ? 'reserviert' : 'frei';
  }
  function pjZahl(v) {
    var s = String(v == null ? '' : v).replace(/\s*½/, '.5').replace(/[’'\s]/g, '').replace(',', '.').replace(/m²$|m2$/i, '');
    return /^-?\d+(\.\d+)?$/.test(s) ? parseFloat(s) : NaN;
  }
  function pjZimmer(v) {
    var n = pjZahl(v);
    if (!isFinite(n)) return t(v);
    var g = Math.floor(n);
    return Math.abs(n - g - 0.5) < 0.01 ? (g ? g : '') + '½' : String(Math.round(n * 10) / 10);
  }
  /* Flächen mit Punkt wie im Grundriss («41.2 m²») */
  function pjFlaeche(v) { var n = pjZahl(v); return isFinite(n) ? String(Math.round(n * 10) / 10) + ' m²' : t(v); }
  function pjTausend(n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '’'); }
  function pjPreisZahl(v) {
    var s = t(v).replace(/^(chf|fr\.?)\s*/i, '').replace(/\s*[.,][-–]+$/, '').replace(/[’'\s]/g, '');
    return /^\d{4,}$/.test(s) ? +s : NaN;
  }
  /* Preis: Betrag («CHF 890’000»), «Auf Anfrage» oder leer «Preis folgt»; anderer Text bleibt, wie er ist */
  function pjPreis(v) {
    var s = t(v), n = pjPreisZahl(s);
    if (!s) return 'Preis folgt';
    if (/anfrage/i.test(s)) return 'Auf Anfrage';
    return isFinite(n) ? 'CHF ' + pjTausend(n) : s;
  }
  /* Geschoss: Rang für das Hausschema (UG -1, EG 0, n. OG n, Attika 99, unbekannt 50) und der Name, wie er eingetragen ist */
  function pjGeschoss(v) {
    var s = t(v), k = s.toLowerCase().replace(/\s+/g, ''), m;
    if (!s) return { rang: 50, name: '' };
    if (/^-?\d+$/.test(k)) { var n = +k; return { rang: n, name: n === 0 ? 'EG' : n === -1 ? 'UG' : n < 0 ? -n + '. UG' : n + '. OG' }; }
    if ((m = /^(\d+)\.?ug$/.exec(k))) return { rang: -(+m[1]), name: s };
    if (/^(ug|untergeschoss)$/.test(k)) return { rang: -1, name: s };
    if (/^(eg|erdgeschoss|parterre|hochparterre|gartengeschoss)$/.test(k)) return { rang: 0, name: s };
    if ((m = /^(\d+)\.?(og|obergeschoss)$/.exec(k))) return { rang: +m[1], name: s };
    if (/^(og|obergeschoss)$/.test(k)) return { rang: 1, name: s };
    if (/^(attika|attikageschoss|dg|dachgeschoss)$/.test(k)) return { rang: 99, name: s };
    return { rang: 50, name: s };
  }
  function pjWohnungen(s) {
    return objs(s.wohnungen).filter(function (x) { return t(x.nr) || t(x.zimmer) || t(x.flaeche); }).map(function (x, i) {
      var g = pjGeschoss(x.geschoss), z = pjZahl(x.zimmer);
      return { x: x, i: i, nr: t(x.nr) || String(i + 1), haus: t(x.haus), gName: g.name, rang: g.rang, z: isFinite(z) ? Math.round(z * 10) / 10 : null, st: pjStatus(x) };
    });
  }
  function pjSpanne(a, f) {
    if (!a.length) return '';
    var lo = Math.min.apply(null, a), hi = Math.max.apply(null, a);
    return lo === hi ? f(lo) : f(lo).replace(/ m²$/, '') + ' bis ' + f(hi);
  }
  /* Eckdaten: zuerst die aus den Feldern des Projekts, dann die eigenen (s.fakten) mit anderem Namen */
  function pjFakten(s, W, E) {
    var F = [], push = function (n, w) { w = t(w); if (w) F.push({ name: n, wert: w }); };
    push('Gemeinde', s.gemeinde);
    push('Art', s.art);
    if (W.length) {
      var frei = W.filter(function (w) { return w.st === 'frei'; });
      push(W.length === 1 ? E.eins : E.viele, W.length === 1 ? (frei.length ? 'frei' : 'reserviert oder verkauft') :
        W.length + ', ' + (frei.length === W.length ? 'alle frei' : frei.length ? 'davon ' + frei.length + ' frei' : 'keine frei'));
      push('Zimmer', pjSpanne(W.map(function (w) { return w.z; }).filter(function (z) { return z != null; }), pjZimmer));
      push('Wohnfläche', pjSpanne(W.map(function (w) { return pjZahl(w.x.flaeche); }).filter(isFinite), pjFlaeche));
      var P = frei.map(function (w) { return pjPreisZahl(w.x.preis); }).filter(isFinite);
      if (P.length) push('Preis', 'ab CHF ' + pjTausend(Math.min.apply(null, P)));
    }
    push('Bezug', s.bezug);
    var namen = F.map(function (x) { return x.name.toLowerCase(); });
    fakten(s).forEach(function (x) { if (namen.indexOf(t(x.name).toLowerCase()) < 0) F.push({ name: t(x.name), wert: t(x.wert) }); });
    return F;
  }
  /* Mehr als sechs Eckdaten: zwei Zeilen */
  function pjFaktenZeile(T, F) {
    if (!F.length) return '';
    var n = F.length > 6 ? Math.ceil(F.length / 2) : F.length;
    return '<dl class="us-fakten us-fakten--pj" style="--n:' + n + '">' + F.map(function (x, i) {
      return '<div class="us-fakten__z' + (i && i % n === 0 ? ' us-fakten__z--anfang' : '') + '"><dt>' + T.esc(x.name) + '</dt><dd>' + nb(T.esc(x.wert)) + '</dd></div>';
    }).join('') + '</dl>';
  }
  function pjZaehler(W, E) {
    var n = W.length, weg = W.filter(function (w) { return w.st !== 'frei'; }).length;
    if (n === 1) return E.der + ' ' + E.eins + ' ist ' + (weg ? 'reserviert oder verkauft.' : 'frei.');
    if (!weg) return 'Alle ' + n + ' ' + E.viele + ' sind frei.';
    if (weg === n) return 'Alle ' + n + ' ' + E.viele + ' sind reserviert oder verkauft.';
    return weg + ' von ' + n + ' ' + E.viele + ' reserviert oder verkauft.';
  }
  function pjKnoepfe(T, s, W, E) {
    /* Der Weg im Kontakt ist beim Projekt immer «interessent» (Interessentenliste mit dem Projekt), Text, Ziel und Thema aus dem Admin */
    var h = knopf(T, mische(s, { knopf: mische(mische(PJ_KNOPF, gesetzt(s.knopf)), { art: 'interessent' }) }), PJ_THEMA);
    return W.length ? h.replace('</a>', '</a><a class="btn btn--ghost" href="#wohnungen">' + T.esc(E.viele + ' ansehen') + '</a>') : h;
  }

  /* ---------- Stand: Meilensteine, erledigt (Punkt voll), der erste offene ist der aktuelle ---------- */
  function pjStand(T, s) {
    var S = objs(s.stand).filter(function (x) { return t(x.titel); });
    if (t(s.bezug) && !S.some(function (x) { return /bezug/i.test(t(x.titel)); })) S = S.concat([{ titel: 'Bezug', datum: t(s.bezug) }]);
    var akt = -1;
    S.forEach(function (x, i) { if (akt < 0 && x.erledigt !== true) akt = i; });
    var lead = [t(s.standText), t(s.aktualisiert) ? 'Stand der Angaben: ' + t(s.aktualisiert) + '.' : ''].filter(Boolean).join(' ');
    if (!S.length && !t(s.standText)) return '';
    return '<section class="sec pj-stand-sec" id="stand" aria-labelledby="pj-stand-t"><div class="wrap">' +
      '<div class="sec-head"><div><p class="kicker">Stand</p><h2 id="pj-stand-t">So weit ist das Projekt.</h2></div>' + (lead ? '<p class="lead">' + T.esc(lead) + '</p>' : '') + '</div>' +
      (S.length ? '<ol class="pj-stand" role="list" style="--n:' + S.length + '">' + S.map(function (x, i) {
        var art = x.erledigt === true ? 'fertig' : i === akt ? 'jetzt' : 'offen';
        return '<li class="pj-stand__s pj-stand__s--' + art + '"' + (art === 'jetzt' ? ' aria-current="step"' : '') + ' data-us-rein>' +
          '<span class="pj-stand__p" aria-hidden="true"></span><span class="pj-stand__t">' + T.esc(x.titel) +
          (art === 'fertig' ? '<span class="sr">, erledigt</span>' : art === 'jetzt' ? '<span class="sr">, aktuell</span>' : '') + '</span>' +
          (t(x.datum) ? '<span class="pj-stand__d">' + T.esc(x.datum) + '</span>' : '') + '</li>';
      }).join('') + '</ol>' : '') + '</div></section>';
  }
  /* ---------- Das macht das Projekt aus ---------- */
  function pjHighlights(T, s) {
    var H = objs(s.highlights).filter(function (x) { return t(x.titel) || t(x.text); });
    if (!H.length) return '';
    return '<section class="sec pj-hl-sec" id="projekt" aria-labelledby="pj-hl-t"><div class="wrap">' +
      '<div class="sec-head"><div><p class="kicker">Projekt</p><h2 id="pj-hl-t">Das macht das Projekt aus.</h2></div></div>' +
      '<ul class="pj-hl pj-hl--' + Math.min(H.length, 4) + '" role="list">' + H.map(function (x) {
        return '<li class="pj-hl__p" data-us-rein>' + (t(x.titel) ? '<h3>' + T.esc(x.titel) + '</h3>' : '') + absaetze(T, x.text) + '</li>';
      }).join('') + '</ul></div></section>';
  }
  /* PDF: online ein Link (neues Fenster), in der Vorschau ohne Server (DEMO) kein Link, weil die PDF dort fehlen */
  function pjPdfOk(u) { u = t(u); return u && !/^(javascript|data|vbscript):/i.test(u.replace(/[\s\u0000-\u001f]/g, '')) ? u : ''; }
  function pjPdf(T, u, titel, zeile) {
    u = pjPdfOk(u);
    if (!u) return '';
    var innen = zeile ? '<span class="pj-ul__t">' + T.esc(titel) + '</span><span class="pj-ul__m">' + (T.DEMO ? 'PDF, in der Vorschau nicht dabei' : 'PDF') + '</span>'
      : '<span>PDF</span><span class="sr"> ' + T.esc(titel) + (T.DEMO ? ', in der Vorschau nicht dabei' : '') + '</span>';
    if (T.DEMO) return '<span class="pj-pdf pj-pdf--aus' + (zeile ? ' pj-ul__a' : '') + '" title="In der Vorschau nicht dabei">' + T.icon('doc') + innen + '</span>';
    return '<a class="pj-pdf' + (zeile ? ' pj-ul__a' : '') + '" href="' + T.esc(u) + '" target="_blank" rel="noopener">' + T.icon('doc') + innen +
      '<span class="sr"> (öffnet in neuem Fenster)</span>' + (zeile ? T.icon('arrow') : '') + '</a>';
  }
  /* ---------- Hausschema: Geschosse übereinander, pro Haus eine Spalte, die Wohnungen als Felder mit Status ---------- */
  function pjSchema(T, W, E) {
    if (!W.some(function (w) { return w.gName; })) return '';
    var H = [], R = [];
    W.forEach(function (w) { if (H.indexOf(w.haus) < 0) H.push(w.haus); if (R.indexOf(w.rang) < 0) R.push(w.rang); });
    var ab = function (a, b) { return b - a; };
    var oben = R.filter(function (r) { return r >= 0; }).sort(ab), unten = R.filter(function (r) { return r < 0; }).sort(ab);
    var reihe = {}, z = 1;
    oben.forEach(function (r) { reihe[r] = z++; });
    var boden = z++;
    unten.forEach(function (r) { reihe[r] = z++; });
    var zeilenH = oben.map(function () { return 'minmax(40px, auto)'; }).concat(['12px'], unten.map(function () { return 'minmax(40px, auto)'; }), H.some(Boolean) ? ['auto'] : []);
    var name = function (r) { var w = W.filter(function (x) { return x.rang === r && x.gName; })[0]; return w ? w.gName : ''; };
    var html = oben.concat(unten).map(function (r) { return '<span class="pj-schema__gl" style="grid-row:' + reihe[r] + '">' + T.esc(name(r)) + '</span>'; }).join('');
    H.forEach(function (h, c) {
      var meine = W.filter(function (w) { return w.haus === h; });
      var top = Math.max.apply(null, meine.map(function (w) { return w.rang; }));
      oben.concat(unten).forEach(function (r) {
        var hier = meine.filter(function (w) { return w.rang === r; });
        if (!hier.length) return;
        html += '<div class="pj-schema__g' + (r === top && r >= 0 ? ' is-oben' : '') + (r === 99 ? ' is-attika' : '') + (r < 0 ? ' is-ug' : '') +
          '" style="grid-row:' + reihe[r] + ';grid-column:' + (c + 2) + '">' + hier.map(function (w) {
            var lbl = E.eins + ' ' + w.nr + (w.z != null ? ', ' + pjZimmer(w.z) + ' Zimmer' : '') + ', ' + PJ_STATUS[w.st];
            return '<button type="button" class="pj-w pj-w--' + w.st + '" data-w="' + w.i + '" aria-label="' + T.esc(lbl) + '"><span aria-hidden="true">' + T.esc(w.nr) + '</span></button>';
          }).join('') + '</div>';
      });
      if (h) html += '<span class="pj-schema__haus" style="grid-row:' + (z) + ';grid-column:' + (c + 2) + '">' + T.esc(h) + '</span>';
    });
    html += '<span class="pj-schema__boden" style="grid-row:' + boden + '" aria-hidden="true"></span>';
    return '<figure class="pj-schema"><div class="pj-schema__bau" role="group" aria-label="' + T.esc('Schema der ' + E.viele + ' nach Geschoss') + '" style="--h:' + H.length + ';grid-template-rows:' + zeilenH.join(' ') + '">' + html + '</div>' +
      '<figcaption class="pj-schema__leg"><span class="pj-leg"><i class="pj-leg__z pj-leg__z--frei" aria-hidden="true"></i>Frei</span>' +
      '<span class="pj-leg"><i class="pj-leg__z pj-leg__z--reserviert" aria-hidden="true"></i>Reserviert</span>' +
      '<span class="pj-leg"><i class="pj-leg__z pj-leg__z--verkauft" aria-hidden="true"></i>Verkauft</span>' +
      '<span class="pj-schema__hinweis">Schema, nicht massstäblich</span></figcaption></figure>';
  }
  function pjStatusText(T, st) { return '<span class="pj-st pj-st--' + st + '"><i class="pj-st__z pj-st__z--' + st + '" aria-hidden="true"></i>' + PJ_STATUS[st] + '</span>'; }
  /* ---------- Wohnungsspiegel: Filter, am PC die Tabelle (daneben das Hausschema), am Handy Karten ---------- */
  function pjSpiegel(T, s, W, E) {
    if (!W.length) return '';
    var mit = {
      haus: W.some(function (w) { return w.haus; }), g: W.some(function (w) { return w.gName; }), z: W.some(function (w) { return t(w.x.zimmer); }),
      f: W.some(function (w) { return t(w.x.flaeche); }), a: W.some(function (w) { return t(w.x.aussen) || t(w.x.aussenArt); }), pdf: W.some(function (w) { return pjPdfOk(w.x.pdf); })
    };
    var Z = [];
    W.forEach(function (w) { if (w.z != null && Z.indexOf(w.z) < 0) Z.push(w.z); });
    Z.sort(function (a, b) { return a - b; });
    var frei = W.filter(function (w) { return w.st === 'frei'; }).length;
    var filter = Z.length > 1 || (frei && frei < W.length) ? '<div class="pj-filter">' +
      (Z.length > 1 ? '<div class="pj-filter__z" role="group" aria-label="Zimmer"><span class="pj-filter__l" aria-hidden="true">Zimmer</span>' + ['alle'].concat(Z).map(function (z) {
        return '<button type="button" class="pj-chip" data-pj-z="' + z + '" aria-pressed="' + (z === 'alle' ? 'true' : 'false') + '">' + (z === 'alle' ? 'Alle' : T.esc(pjZimmer(z))) + '<span class="sr"> Zimmer</span></button>';
      }).join('') + '</div>' : '') +
      (frei && frei < W.length ? '<label class="pj-filter__frei"><input type="checkbox" data-pj-frei> Nur freie</label>' : '') +
      '<p class="pj-filter__n" aria-live="polite" data-pj-n>' + W.length + ' ' + (W.length === 1 ? E.eins : E.viele) + '</p></div>' : '';
    var aussen = function (x) {
      return t(x.aussen) ? T.esc(pjFlaeche(x.aussen)) + (t(x.aussenArt) ? ' <small>' + T.esc(x.aussenArt) + '</small>' : '') : t(x.aussenArt) ? T.esc(x.aussenArt) : '–';
    };
    var preis = function (w) { return w.st === 'frei' ? T.esc(pjPreis(w.x.preis)) : '<span aria-hidden="true">–</span><span class="sr">nicht mehr frei</span>'; };
    var daten = function (w) {
      return [mit.haus && ['Haus', T.esc(w.haus || '–')], mit.g && ['Geschoss', T.esc(w.gName || '–')], mit.z && ['Zimmer', T.esc(pjZimmer(w.x.zimmer) || '–')],
        mit.f && ['Wohnfläche', t(w.x.flaeche) ? T.esc(pjFlaeche(w.x.flaeche)) : '–'], mit.a && ['Aussen', aussen(w.x)]].filter(Boolean);
    };
    var kopf = '<tr><th scope="col">Nr.</th>' + daten(W[0]).map(function (d) { return '<th scope="col">' + d[0] + '</th>'; }).join('') +
      '<th scope="col">Preis</th><th scope="col">Status</th>' + (mit.pdf ? '<th scope="col">Grundriss</th>' : '') + '</tr>';
    var zeilenH = W.map(function (w) {
      return '<tr class="pj-z pj-z--' + w.st + '" data-w="' + w.i + '" data-z="' + (w.z != null ? w.z : '') + '" data-st="' + w.st + '">' +
        '<th scope="row" class="pj-z__nr">' + T.esc(w.nr) + '</th>' + daten(w).map(function (d) { return '<td>' + d[1] + '</td>'; }).join('') +
        '<td class="pj-z__preis">' + preis(w) + '</td><td class="pj-z__st">' + pjStatusText(T, w.st) + '</td>' +
        (mit.pdf ? '<td class="pj-z__pdf">' + pjPdf(T, w.x.pdf, 'Grundriss ' + E.eins + ' ' + w.nr) + '</td>' : '') + '</tr>';
    }).join('');
    var karten = W.map(function (w) {
      var pdf = mit.pdf ? pjPdf(T, w.x.pdf, 'Grundriss ' + E.eins + ' ' + w.nr) : '';
      return '<li class="pj-karte pj-karte--' + w.st + '" data-w="' + w.i + '" data-z="' + (w.z != null ? w.z : '') + '" data-st="' + w.st + '">' +
        '<div class="pj-karte__kopf"><h3 class="pj-karte__nr"><span class="sr">' + E.eins + ' </span>' + T.esc(w.nr) + '</h3>' + pjStatusText(T, w.st) + '</div>' +
        '<dl class="pj-karte__daten">' + daten(w).map(function (d) { return '<div' + (d[0] === 'Aussen' ? ' class="pj-karte__aussen"' : '') + '><dt>' + (d[0] === 'Wohnfläche' ? 'Fläche' : d[0]) + '</dt><dd>' + d[1] + '</dd></div>'; }).join('') + '</dl>' +
        (w.st === 'frei' || pdf ? '<div class="pj-karte__fuss">' + (w.st === 'frei' ? '<span class="pj-karte__preis">' + preis(w) + '</span>' : '<span></span>') + pdf + '</div>' : '') + '</li>';
    }).join('');
    var schema = pjSchema(T, W, E);
    return '<section class="sec pj-sp-sec" id="wohnungen" aria-labelledby="pj-sp-t"><div class="wrap">' +
      '<div class="sec-head"><div><p class="kicker">' + E.kicker + '</p><h2 id="pj-sp-t">' + T.esc('Alle ' + E.viele + '.') + '</h2></div>' +
      '<p class="lead">' + T.esc(pjZaehler(W, E)) + (t(s.wohnungenHinweis) ? ' ' + T.esc(s.wohnungenHinweis) : '') + '</p></div>' +
      '<div class="pj-sp' + (schema ? ' pj-sp--schema' : '') + '" data-pj-spiegel data-eins="' + E.eins + '" data-viele="' + E.viele + '">' +
        (schema ? '<div class="pj-sp__schema">' + schema + '</div>' : '') +
        '<div class="pj-sp__liste">' + filter +
          '<div class="pj-tab__rahmen"><table class="pj-tab"><caption class="sr">' + T.esc('Alle ' + E.viele + ' mit Preis und Status') + '</caption><thead>' + kopf + '</thead><tbody>' + zeilenH + '</tbody></table></div>' +
          '<ul class="pj-karten" role="list">' + karten + '</ul>' +
          '<p class="pj-leer" data-pj-leer hidden>' + T.esc(E.kein + ' ' + E.eins + ' passt zu dieser Auswahl.') + '</p>' +
        '</div></div></div></section>';
  }
  /* ---------- Kurzbaubeschrieb: Reiter (ohne JavaScript und im Druck alle untereinander) ---------- */
  function pjBaubeschrieb(T, s) {
    var B = objs(s.baubeschrieb).map(function (x) { return { titel: t(x.titel), punkte: zeilen(x.punkte) }; }).filter(function (x) { return x.titel && x.punkte.length; });
    if (!B.length) return '';
    var liste = function (x) { return '<ul class="pj-bb__liste" role="list">' + x.punkte.map(function (p) { return '<li>' + T.esc(p) + '</li>'; }).join('') + '</ul>'; };
    var body = B.length === 1 ? '<div class="pj-bb pj-bb--eins"><h3>' + T.esc(B[0].titel) + '</h3>' + liste(B[0]) + '</div>'
      : '<div class="pj-bb" data-pj-tabs><div class="pj-bb__reiter" role="tablist" aria-label="Kurzbaubeschrieb">' + B.map(function (x, i) {
          return '<button type="button" role="tab" class="pj-bb__r" id="pj-bb-r' + i + '" aria-controls="pj-bb-p' + i + '" aria-selected="' + (i ? 'false' : 'true') + '"' + (i ? ' tabindex="-1"' : '') + '>' + T.esc(x.titel) + '</button>';
        }).join('') + '</div>' + B.map(function (x, i) {
          return '<div class="pj-bb__p" role="tabpanel" id="pj-bb-p' + i + '" aria-labelledby="pj-bb-r' + i + '" tabindex="0"' + (i ? ' hidden' : '') + '>' +
            '<h3 class="pj-bb__druck">' + T.esc(x.titel) + '</h3>' + liste(x) + '</div>';
        }).join('') + '</div>';
    return '<section class="sec pj-bb-sec" id="baubeschrieb" aria-labelledby="pj-bb-t"><div class="wrap">' +
      '<div class="sec-head"><div><p class="kicker">Kurzbaubeschrieb</p><h2 id="pj-bb-t">Bauweise und Ausbau.</h2></div></div>' + body + '</div></section>';
  }
  /* ---------- Lage: nur die Gemeinde, nie Strasse oder Hausnummer ---------- */
  function pjLage(T, s) {
    var L = s.lage && typeof s.lage === 'object' ? s.lage : {};
    var Dz = objs(L.distanzen).filter(function (x) { return t(x.ziel); });
    if (!t(L.text) && !Dz.length) return '';
    var gem = t(s.gemeinde).replace(/\s+[A-Z]{2}$/, '');
    return '<section class="sec pj-lage-sec" id="lage" aria-labelledby="pj-lage-t"><div class="wrap pj-lage">' +
      '<div class="pj-lage__text"><p class="kicker">Lage</p><h2 id="pj-lage-t">' + T.esc(gem ? gem + '.' : 'Lage.') + '</h2>' + absaetze(T, L.text) +
      (t(L.hinweis) ? '<p class="pj-lage__hinweis">' + T.esc(L.hinweis) + '</p>' : '') + '</div>' +
      (Dz.length ? '<ul class="pj-dist" role="list">' + Dz.map(function (x) {
        var m = t(x.minuten).replace(/\s*min\.?$/i, '');
        return '<li class="pj-dist__z" data-us-rein><b class="pj-dist__min">' + (m ? T.esc(m) + ' Min.' : '–') + '</b><span class="pj-dist__ziel">' + T.esc(x.ziel) + '</span>' +
          (t(x.mittel) ? '<small class="pj-dist__mittel">' + T.esc(x.mittel) + '</small>' : '') + '</li>';
      }).join('') + '</ul>' : '') + '</div></section>';
  }
  /* ---------- Baufortschritt: Fotos von der Baustelle mit Datum ---------- */
  function pjFortschritt(T, s) {
    var B = objs(s.fortschritt).filter(mitBild);
    if (!B.length) return '';
    return '<section class="sec pj-fs-sec" id="baufortschritt" aria-labelledby="pj-fs-t"><div class="wrap">' +
      '<div class="sec-head"><div><p class="kicker">Baufortschritt</p><h2 id="pj-fs-t">Fotos von der Baustelle.</h2></div></div>' +
      '<ul class="pj-fs" role="list">' + B.map(function (x, i) {
        return '<li class="pj-fs__f" data-us-rein><button type="button" class="pj-fs__b" data-us-foto="fortschritt" data-i="' + i + '">' +
          bild(T, x.bild, x.alt, '(max-width: 699px) 80vw, (max-width: 1099px) 46vw, 400px', false, false, x.klein) +
          (t(x.hinweis) ? '<span class="hero__tag">' + T.esc(x.hinweis) + '</span>' : '') + '<span class="sr"> Foto vergrössern</span></button>' +
          (t(x.datum) ? '<p class="pj-fs__d">' + T.esc(x.datum) + '</p>' : '') + '</li>';
      }).join('') + '</ul></div></section>';
  }
  /* ---------- Unterlagen: PDF oder «Auf Anfrage» (führt zum Kontakt, der Titel kommt in die Nachricht) ---------- */
  function pjUnterlagen(T, s) {
    var U = objs(s.unterlagen).filter(function (x) { return t(x.titel) && (pjPdfOk(x.datei) || x.aufAnfrage === true); });
    if (!U.length) return '';
    return '<section class="sec pj-ul-sec" id="unterlagen" aria-labelledby="pj-ul-t"><div class="wrap">' +
      '<div class="sec-head"><div><p class="kicker">Unterlagen</p><h2 id="pj-ul-t">Dokumente zum Projekt.</h2></div></div>' +
      '<ul class="pj-ul" role="list">' + U.map(function (x) {
        if (pjPdfOk(x.datei)) return '<li class="pj-ul__z">' + pjPdf(T, x.datei, t(x.titel), true) + '</li>';
        return '<li class="pj-ul__z"><a class="pj-ul__a" href="#formular" data-art="interessent" data-thema="' + PJ_THEMA + '" data-pj-unterlage="' + T.esc(t(x.titel)) + '">' +
          T.icon('doc') + '<span class="pj-ul__t">' + T.esc(x.titel) + '</span><span class="pj-ul__m">Auf Anfrage</span>' + T.icon('arrow') + '</a></li>';
      }).join('') + '</ul></div></section>';
  }
  function pjVorbehalt(T) { return '<aside class="us-vorbehalt" aria-label="Vorbehalt"><div class="wrap"><p>' + T.esc(PJ_VORBEHALT) + '</p></div></aside>'; }
  /* Bilder: Kopf wie bei Fotos, aber Titel und Text für ein Projekt (meist Visualisierungen) */
  function pjGalerieKopf(G, vis) {
    var alleVis = G.every(function (x) { return /visualisierung/i.test(t(x.hinweis)); });
    return { kicker: 'Bilder', titel: alleVis ? 'Visualisierungen.' : 'Bilder zum Projekt.', lead: vis ? 'Bilder mit dem Hinweis «Visualisierung» zeigen das Projekt beispielhaft.' : '' };
  }
  function projektTeile(T, s, ctx) {
    var W = pjWohnungen(s), E = pjEinheit(s);
    var kopf = kopfReferenz(T, s, mische(ctx, { typ: 'projekt', knoepfe: pjKnoepfe(T, s, W, E), faktenHtml: pjFaktenZeile(T, pjFakten(s, W, E)) }));
    var teile = [pjStand(T, s), pjHighlights(T, s), ueberblick(T, s), pjSpiegel(T, s, W, E), galerie(T, s, pjGalerieKopf), pjBaubeschrieb(T, s),
      pjLage(T, s), pjFortschritt(T, s), pjUnterlagen(T, s), fragen(T, s), verwandt(T, s, ctx.basis)];
    return { kopf: kopf, teile: teile, nach: pjVorbehalt(T) };
  }
  function projektDaten(T, s, firma, url, img) {
    var P = { '@type': 'WebPage', name: s.titel, publisher: firma };
    if (t(s.kurz)) P.description = t(s.kurz);
    if (url) P.url = url;
    if (img) P.primaryImageOfPage = { '@type': 'ImageObject', url: img };
    var gem = t(s.gemeinde), kt = /^(.*\S)\s+([A-Z]{2})$/.exec(gem);
    var ab = { '@type': s.einheit === 'haus' ? 'Residence' : 'ApartmentComplex', name: s.titel };
    if (gem) { ab.address = { '@type': 'PostalAddress', addressLocality: kt ? kt[1] : gem, addressCountry: 'CH' }; if (kt) ab.address.addressRegion = kt[2]; }
    P.about = ab;
    return P;
  }

  /* ---------- Projektdossier (Referenz mit Stationen): Überblick mit Kasten «Projektdaten», dann die Stationen ---------- */
  function stationenListe(s) {
    return objs(s.stationen).filter(function (x) { return t(x.titel) || t(x.text) || objs(x.bilder).some(mitBild); });
  }
  function stationenBilder(s) {
    var L = [];
    stationenListe(s).forEach(function (x) {
      objs(x.bilder).filter(mitBild).slice(0, 6).forEach(function (b) {
        L.push({ bild: b.bild, alt: b.alt, titel: [t(x.titel), t(b.titel)].filter(Boolean).join(' · '), hinweis: b.hinweis });
      });
    });
    return L;
  }
  function dossier(T, s) {
    var A = abschnitteListe(s), F = fakten(s);
    if (!A.length && !F.length) return '';
    return '<section class="sec us-ueberblick us-dossier" id="ueberblick" aria-labelledby="us-ueberblick-k"><div class="wrap us-dossier__grid">' +
      '<div class="us-dossier__text"><p class="kicker" id="us-ueberblick-k">Überblick</p>' + (A.length ? posZeilen(T, A) : '') + '</div>' +
      (F.length ? '<aside class="us-dossier__daten" aria-labelledby="us-daten-t"><p class="us-dossier__k" id="us-daten-t">Projektdaten</p><dl>' +
        zellen(T, F, 'us-dossier__z') + '</dl></aside>' : '') + '</div></section>';
  }
  var ST_GROESSE = { 1: '(max-width: 999px) 92vw, 760px', 2: '(max-width: 999px) 46vw, 380px', 3: '(max-width: 999px) 46vw, 250px' };
  function stationen(T, s) {
    var S = stationenListe(s), n = 0;
    if (!S.length) return '';
    return '<section class="sec us-stationen-sec" id="stationen" aria-labelledby="us-stationen-t"><div class="wrap">' +
      '<div class="sec-head"><div><p class="kicker">Bauablauf</p><h2 id="us-stationen-t">' + schritteTitel(S.length) + '</h2></div></div>' +
      '<ol class="us-stationen" role="list">' + S.map(function (x, i) {
        var B = objs(x.bilder).filter(mitBild).slice(0, 6), k = B.length;
        return '<li class="us-station" data-us-rein><div class="us-station__kopf"><span class="us-station__nr" aria-hidden="true">' + T.pad(i + 1) + '</span>' +
          '<div class="us-station__text"><h3><span class="sr">Schritt ' + (i + 1) + ': </span>' + T.esc(x.titel) + '</h3>' +
          (t(x.zeit) ? '<p class="us-station__zeit">' + T.esc(x.zeit) + '</p>' : '') + absaetze(T, x.text) + '</div></div>' +
          (k ? '<ul class="us-station__bilder us-station__bilder--' + k + '" role="list">' + B.map(function (b, j) {
            var gr = k === 1 ? 1 : k === 2 || k === 4 || (k === 5 && j < 2) ? 2 : 3;
            return '<li class="us-station__f"><button type="button" class="us-station__b" data-us-foto="stationen" data-i="' + (n++) + '">' +
              bild(T, b.bild, b.alt, ST_GROESSE[gr], false, gr === 1, b.klein) +
              (t(b.hinweis) ? '<span class="hero__tag">' + T.esc(b.hinweis) + '</span>' : '') + '<span class="sr"> Foto vergrössern</span></button>' +
              (t(b.titel) ? '<p class="us-station__t">' + T.esc(b.titel) + '</p>' : '') + '</li>';
          }).join('') + '</ul>' : '') + '</li>';
      }).join('') + '</ol></div></section>';
  }

  /* ---------- Verkauf: Beispielwohnung (Grundriss, drei Blicke, Plan und 3D) und Kasten «Neue Projekte» ---------- */
  function beispielwohnung(T, s) {
    if (s.grundriss !== true || !T.grundriss) return '';
    var L = T.co.leistungen || {};
    var kopf = '<div class="sec-head"><div><p class="kicker">Beispielwohnung</p><h2>So kann eine Wohnung aussehen.</h2></div>' +
      '<p class="lead">Ein Beispiel: der Plan, Blicke in drei Räume und dieselbe Wohnung als Modell.</p></div>';
    return T.grundriss(T.co, L, [], { raeume: true, id: 'beispielwohnung', kopf: kopf, bildText: 'Beispielwohnung. Visualisierung.' });
  }
  function vormerken(T, s) {
    var I = T.co.interessenten || {};
    if (s.vormerken !== true || !I.aktiv) return '';
    return '<section class="sec us-vormerken-sec" id="neue-projekte" aria-labelledby="us-vormerken-t"><div class="wrap"><div class="us-vormerken" data-us-rein>' +
      '<div><p class="kicker">Interessentenliste</p><h2 id="us-vormerken-t">Neue Projekte</h2>' + (t(I.text) ? '<p class="lead">' + T.esc(I.text) + '</p>' : '') + '</div>' +
      '<div class="btns"><a class="btn" href="#formular" data-art="interessent" data-thema="' + T.esc(t(s.knopf && s.knopf.thema) || PJ_THEMA) + '">Vormerken' + T.icon('arrow') + '</a></div>' +
      '</div></div></section>';
  }

  /* ---------- Vorwahl im Kontakt (Projekt): das Formular der Interessentenliste bekommt die Gemeinde als Region und den
     Namen des Projekts in die Bemerkungen (nur wenn die Felder leer sind oder noch den eigenen Text haben). Mit dem
     Zusatz in immo-kontakt.js (Zeile «Projekt» im Suchprofil, extra[Projekt]) bleiben die Bemerkungen frei. ---------- */
  function projektVorwahl(T, s) {
    var titel = t(s.titel), gem = t(s.gemeinde).replace(/\s+[A-Z]{2}$/, ''), unterlage = '';
    var sec = D.getElementById('kontakt');
    if (!titel || !sec) return;
    function fuellen(form, nurNachricht) {
      if (!form || !form.elements) return;
      var reg = nurNachricht ? null : form.elements.region, msg = form.elements.nachricht, neu = [];
      if (reg && reg.tagName === 'INPUT' && !t(reg.value) && gem) { reg.value = gem; neu.push(reg); }
      if (msg && 'value' in msg) {
        /* Zeile «Projekt» im Suchprofil (steht neben dem Formular, in .iki), dann bleibt das Projekt aus den Bemerkungen */
        var mitProjekt = !nurNachricht && !!(form.closest('.iki') || form).querySelector('[data-k="projekt"]');
        var soll = [mitProjekt ? '' : 'Projekt: ' + titel, unterlage ? 'Unterlagen: ' + unterlage : ''].filter(Boolean).join('\n');
        if (soll && (!t(msg.value) || msg.value === msg._pjAuto)) { msg.value = soll; msg._pjAuto = soll; neu.push(msg); }
      }
      neu.forEach(function (el) { el.dispatchEvent(new Event('input', { bubbles: true })); });
    }
    function interessent() {
      var f = sec.querySelector('form.ikf--i');
      if (f && !f._pj) {
        f._pj = true;
        fuellen(f);
        T.on(f, 'reset', function () { setTimeout(function () { fuellen(f); }, 0); });
      }
      return f;
    }
    if (!interessent() && 'MutationObserver' in W) {
      var mo = new MutationObserver(function () { if (interessent()) mo.disconnect(); });
      mo.observe(sec, { childList: true, subtree: true });
      T.offs.push(function () { mo.disconnect(); });
    }
    /* Klick auf «Vormerken» oder «Auf Anfrage»: ohne Interessentenliste die allgemeine Anfrage füllen */
    T.on(D, 'click', function (e) {
      var a = e.target.closest && e.target.closest('#app a[data-art="interessent"]');
      if (!a) return;
      if (a.hasAttribute('data-pj-unterlage')) unterlage = a.getAttribute('data-pj-unterlage');
      setTimeout(function () {
        var f = interessent();
        if (f) fuellen(f);
        else fuellen(D.getElementById('formular'), true);
      }, 0);
    });
  }
  /* ---------- Wohnungsspiegel: Filter, Hausschema und Zeile gegenseitig hervorheben, Reiter im Baubeschrieb ---------- */
  function spiegelInit(T, sp) {
    var ziele = [].slice.call(sp.querySelectorAll('tr[data-w], .pj-karte[data-w]'));
    var zellen = [].slice.call(sp.querySelectorAll('.pj-w[data-w]'));
    var chips = [].slice.call(sp.querySelectorAll('[data-pj-z]')), frei = sp.querySelector('[data-pj-frei]');
    var nEl = sp.querySelector('[data-pj-n]'), leer = sp.querySelector('[data-pj-leer]');
    var alle = sp.querySelectorAll('tr[data-w]').length, E1 = sp.getAttribute('data-eins'), E2 = sp.getAttribute('data-viele'), z = 'alle', akt = null;
    function passt(el) { return (z === 'alle' || el.getAttribute('data-z') === z) && (!(frei && frei.checked) || el.getAttribute('data-st') === 'frei'); }
    function anwenden() {
      var n = 0;
      ziele.forEach(function (el) { var ok = passt(el); el.hidden = !ok; if (ok && el.tagName === 'TR') n++; });
      zellen.forEach(function (c) { var r = sp.querySelector('tr[data-w="' + c.getAttribute('data-w') + '"]'); c.classList.toggle('is-aus', !!r && r.hidden); });
      if (leer) leer.hidden = n > 0;
      if (nEl) nEl.textContent = n === alle ? alle + ' ' + (alle === 1 ? E1 : E2) : n + ' von ' + alle + ' ' + E2;
    }
    function zimmer(wert) {
      z = wert;
      chips.forEach(function (d) { d.setAttribute('aria-pressed', d.getAttribute('data-pj-z') === wert ? 'true' : 'false'); });
    }
    chips.forEach(function (c) { T.on(c, 'click', function () { zimmer(c.getAttribute('data-pj-z')); anwenden(); }); });
    if (frei) T.on(frei, 'change', anwenden);
    function mark(i, an) { [].forEach.call(sp.querySelectorAll('[data-w="' + i + '"]'), function (el) { el.classList.toggle('is-mark', an); }); }
    function ueber(e) {
      var el = e.target.closest && e.target.closest('[data-w]'), i = el ? el.getAttribute('data-w') : null;
      if (i === akt) return;
      if (akt !== null) mark(akt, false);
      akt = i;
      if (i !== null) mark(i, true);
    }
    function weg() { if (akt !== null) mark(akt, false); akt = null; }
    T.on(sp, 'pointerover', ueber);
    T.on(sp, 'pointerleave', weg);
    T.on(sp, 'focusin', ueber);
    T.on(sp, 'focusout', function (e) { if (!e.relatedTarget || !sp.contains(e.relatedTarget)) weg(); });
    function sichtbar(i) { return ziele.filter(function (el) { return el.getAttribute('data-w') === i && el.offsetParent !== null; })[0]; }
    T.on(sp, 'click', function (e) {
      var b = e.target.closest && e.target.closest('.pj-w[data-w]');
      if (!b) return;
      var i = b.getAttribute('data-w'), ziel = sichtbar(i);
      if (!ziel) { zimmer('alle'); if (frei) frei.checked = false; anwenden(); ziel = sichtbar(i); }
      if (!ziel) return;
      ziel.scrollIntoView({ block: 'nearest', behavior: T.REDUCED ? 'auto' : 'smooth' });
      ziel.classList.remove('is-ziel');
      void ziel.offsetWidth;
      ziel.classList.add('is-ziel');
      setTimeout(function () { ziel.classList.remove('is-ziel'); }, 1700);
    });
  }
  function reiterInit(T) {
    [].forEach.call(D.querySelectorAll('#app [data-pj-tabs]'), function (box) {
      var R = [].slice.call(box.querySelectorAll('[role="tab"]'));
      function zeige(r, fokus) {
        R.forEach(function (x) {
          var an = x === r, p = D.getElementById(x.getAttribute('aria-controls'));
          x.setAttribute('aria-selected', an ? 'true' : 'false');
          if (an) x.removeAttribute('tabindex'); else x.setAttribute('tabindex', '-1');
          if (p) p.hidden = !an;
        });
        if (fokus) r.focus();
      }
      R.forEach(function (r, i) {
        T.on(r, 'click', function () { zeige(r); });
        T.on(r, 'keydown', function (e) {
          var n = R.length, j = e.key === 'ArrowRight' ? (i + 1) % n : e.key === 'ArrowLeft' ? (i - 1 + n) % n : e.key === 'Home' ? 0 : e.key === 'End' ? n - 1 : -1;
          if (j < 0) return;
          e.preventDefault();
          zeige(R[j], true);
        });
      });
    });
  }
  function initProjekt(T, s) {
    var sp = D.querySelector('#app [data-pj-spiegel]');
    if (sp) spiegelInit(T, sp);
    reiterInit(T);
    projektVorwahl(T, s);
  }

  /* ======================================================================
     Seite bauen
     ====================================================================== */
  function seite(T) {
    var co = T.co, f = co.firma, basis = T.pageOf(T.key);
    var s = T.seiteFinden(co, T.slug);
    var zeigen = !!s && (T.seiteAn(s) || T.PREVIEW);
    var web = webVon(T);
    if (!zeigen) {
      var html404 = T.header(T.key, co, basis) + '<main id="inhalt" class="us us--404 us--' + T.key + '">' + fehlt(T, basis) + '</main>' + T.footer(T.key, co, basis);
      return {
        html: html404,
        danach: function () {
          D.title = 'Seite nicht gefunden – ' + f.name;
          metaSetzen('name', 'robots', 'noindex');
          ldSetzen(null);
          anker(T, basis);
          einblenden(T);
          erstesMal = false;
        }
      };
    }
    var typ = typVon(s), nach = '';
    /* R35: Referenz mit Stationen = Projektdossier (Fakten im Kasten «Projektdaten», die Stationen statt Fotos und Ablauf) */
    var dossierAn = typ === 'referenz' && stationenListe(s).length > 0;
    var K = typ === 'referenz' || typ === 'projekt' ? null : karteVon(T, s);
    var ctx = { basis: basis, karte: K, thema: typ === 'projekt' ? PJ_THEMA : t(K && K.x.thema), vgKopf: '' };
    /* R35: eigene Zeile unter dem Vergleich auf dieser Seite (seiten[i].vergleichText), der Vergleich selbst bleibt */
    var coVg = t(s.vergleichText) && co.vergleich ? mische(co, { vergleich: mische(co.vergleich, { unterschrift: t(s.vergleichText) }) }) : co;
    /* Vorher – nachher der Firma, wenn bei der Unterseite eingeschaltet (und im Bereich selbst eingeschaltet):
       Referenz: als eigener Abschnitt nach den Fotos. Leistung und Gebiet: mit Stufen bei den Schritten neben dem
       Ablauf, gleich nach dem Kopf; sonst im Kopf statt des grossen Fotos (s.bild bleibt für Google und die Karten). */
    var vgAn = s.vergleich === true && !!T.vergleich && typ !== 'projekt', vgNeben = '', vgAbschnitt = '';
    if (vgAn && typ === 'referenz') vgAbschnitt = T.vergleich(coVg);
    else if (vgAn && schritteListe(s).some(function (x) { return stufeVon(x) >= 0; })) vgNeben = T.vergleich(coVg, { teil: true, sizes: '(max-width: 999px) 92vw, 54vw' });
    else if (vgAn) ctx.vgKopf = T.vergleich(coVg, { teil: true, kopf: true, sizes: '(max-width: 900px) 92vw, 50vw' });
    var kopf, teile, P = typ === 'projekt' ? projektTeile(T, s, ctx) : null;
    if (P) { kopf = P.kopf; nach = P.nach; }
    else kopf = typ === 'referenz' ? kopfReferenz(T, s, dossierAn ? mische(ctx, { ohneFakten: true }) : ctx) : kopfLeistung(T, s, ctx);
    var aus = !T.seiteAn(s) ? '<div class="us-aus" role="note"><div class="wrap">Vorschau: Diese Unterseite ist ausgeschaltet. Online erscheint sie erst, wenn sie im Admin eingeschaltet ist.</div></div>' : '';
    /* Referenz: zuerst das fertige Haus (Fotos), dann der Bauablauf. Leistung und Gebiet: zuerst der Ablauf.
       R35: Projektdossier mit den Stationen; Verkauf mit Beispielwohnung und Kasten «Neue Projekte» (leer, wenn aus). */
    teile = (P ? P.teile : (typ === 'referenz' ? (dossierAn ? [dossier(T, s), stationen(T, s), galerie(T, s), vgAbschnitt] : [ueberblick(T, s), galerie(T, s), vgAbschnitt, ablauf(T, s)])
      : vgNeben ? [ablauf(T, s, vgNeben), ueberblick(T, s), beispielwohnung(T, s), vormerken(T, s), galerie(T, s)]
      : [ueberblick(T, s), beispielwohnung(T, s), ablauf(T, s), vormerken(T, s), galerie(T, s)])
      .concat([fragen(T, s), verwandt(T, s, basis)])).filter(Boolean);
    /* Runde 36: Kameraflug der Firma (seiten[i].flug = Schlüssel eines Flug-Blocks derselben Firma, z.B. «flugHeizung»), als
       eigener Abschnitt nach dem ersten. Er erscheint auch, wenn er auf der Firmenseite aus ist (aufStart: false), aber nur,
       wenn er eingeschaltet ist und einen Film hat (rundgang() in site.js). */
    var flugKey = t(s.flug), flugHtml = '';
    if (flugKey && T.rundgang && (T.FLUEGE || []).indexOf(flugKey) > -1 && co[flugKey] && typeof co[flugKey] === 'object') flugHtml = T.rundgang(co, co[flugKey], 'kameraflug', { unterseite: true });
    if (flugHtml) teile.splice(Math.min(1, teile.length), 0, flugHtml);
    /* Runde 37: Heizungsersatz-Check (Haustechnik, seiten[i].check), nach dem Ablauf */
    var checkHtml = s.check === true && T.check ? T.check(co) : '';
    if (checkHtml) teile.splice(Math.min(flugHtml ? 3 : 2, teile.length), 0, checkHtml);
    /* Weiss und Hellgrau abwechselnd, der Abschnitt vor dem Kontakt (hellgrau) ist weiss */
    teile = teile.map(function (h, i) { return (teile.length - 1 - i) % 2 ? h.replace('class="sec ', 'class="sec sec--soft ') : h; });
    /* R35: Projekt im Verkauf mit Namen und Gemeinde am <main> (für die Vorwahl im Kontakt), danach der Vorbehalt */
    var mainPj = P ? ' data-projekt="' + T.esc(t(s.titel)) + '"' + (t(s.gemeinde) ? ' data-projekt-ort="' + T.esc(t(s.gemeinde)) + '"' : '') : '';
    var html = T.header(T.key, co, basis) +
      '<main id="inhalt" class="us us--' + typ + ' us--' + T.key + (dossierAn ? ' us--dossier' : '') + (vbAn(T) && T.key === 'immobilien' ? ' us--vb-im' : '') + '"' + mainPj + '>' + aus + kopf + teile.join('') + nach + T.contact(T.key, co) + '</main>' +
      T.footer(T.key, co, basis);
    if (T.toene) html = T.toene(html);   /* Runde 36 */
    return {
      html: html,
      danach: function () {
        var url = web ? web + s.slug + '/' : '';
        var titel = t(s.titel) + ' – ' + f.name;
        var beschreibung = t(s.kurz) || t(s.untertitel) || t(co.seo && co.seo.beschreibung);
        D.title = titel;
        metaSetzen('name', 'description', beschreibung);
        metaSetzen('name', 'robots', T.seiteAn(s) ? null : 'noindex');
        kanonisch(url);
        metaSetzen('property', 'og:title', titel);
        metaSetzen('property', 'og:description', beschreibung);
        if (url) metaSetzen('property', 'og:url', url);
        var og = absolut(web, T, s.bild);
        if (og) {
          metaSetzen('property', 'og:image', og);
          metaSetzen('property', 'og:image:alt', t(s.alt) || null);
          metaSetzen('property', 'og:image:width', null);
          metaSetzen('property', 'og:image:height', null);
        }
        ldSetzen(strukturDaten(T, s, web, url));
        anker(T, basis);
        grossansicht(T, s);
        themaWaehlen(t(s.knopf && s.knopf.thema) || ctx.thema);
        artWaehlen(P ? 'interessent' : artVon(s));   /* R35: beim Projekt immer die Interessentenliste */
        T.on(D, 'click', function (e) { var a = e.target.closest && e.target.closest('#app a[data-art]'); if (a) artWaehlen(a.getAttribute('data-art'), true); });
        einblenden(T);
        stufenKoppeln(T);
        if (P) initProjekt(T, s);   /* R35 */
        if (erstesMal && location.hash.length > 1) {
          var ziel = D.getElementById(decodeURIComponent(location.hash.slice(1)));
          if (ziel) setTimeout(function () { ziel.scrollIntoView(); }, 0);
        }
        erstesMal = false;
      }
    };
  }

  W.AderaUnterseiten = { seite: seite };
  /* Lief site.js schon (unterseiten.js kam danach), jetzt die Unterseite zeigen */
  if (W.AderaSite && W.AderaSite.render) W.AderaSite.render();
})(window, document);
