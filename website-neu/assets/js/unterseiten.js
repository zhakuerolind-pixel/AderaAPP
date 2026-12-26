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
   ========================================================================== */
(function (W, D) {
  'use strict';

  var ZAHL = ['', 'einem', 'zwei', 'drei', 'vier', 'fünf', 'sechs', 'sieben', 'acht', 'neun', 'zehn', 'elf', 'zwölf'];
  var TYP_KICKER = { leistung: 'Angebot', referenz: 'Referenz', gebiet: 'Gebiet' };
  var HINWEIS_VIS = 'Bilder mit dem Hinweis «Visualisierung» sind auf Basis eigener Fotos bearbeitet.';
  /* Formularart hinter dem Knopf (Feld «art» von api/kontakt.php) */
  var ARTEN = ['anfrage', 'stoerung', 'wartung', 'schnupperlehre', 'check', 'grundstueck', 'interessent'];
  /* Grössen der Bilder (gleich in seite.php für den Preload des grossen Fotos) */
  var GR_KOPF = '(max-width: 900px) 92vw, 46vw';
  var GR_REF = '(max-width: 900px) 100vw, 1200px';

  function t(v) { return v == null ? '' : String(v).trim(); }
  function objs(a) { return Array.isArray(a) ? a.filter(function (x) { return x && typeof x === 'object'; }) : []; }
  /* Listen aus dem Admin: Array oder eine Zeile pro Eintrag */
  function zeilen(a) { return (Array.isArray(a) ? a : String(a || '').split(/\r?\n/)).map(t).filter(Boolean); }
  function typVon(s) { return s && (s.typ === 'referenz' || s.typ === 'gebiet') ? s.typ : 'leistung'; }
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
  /* Bild: aus «name-900.jpg» macht site.js srcset und AVIF, Fotos aus dem Bauablauf bekommen ihre kleine Fassung */
  function bild(T, src, alt, sizes, eager, big) {
    src = t(src);
    if (!src) return '';
    var h;
    if (/^assets\/img\/.+-(600|900|1200)\.jpg$/.test(src)) h = T.pic(src, alt, sizes, eager, big);
    else {
      var k = kleinVon(T, src);
      h = '<img src="' + T.esc(src) + '"' + (k ? ' srcset="' + T.esc(k) + ' 600w, ' + T.esc(src) + ' 1200w" sizes="' + sizes + '"' : '') +
        ' alt="' + T.esc(alt || '') + '" loading="' + (eager ? 'eager' : 'lazy') + '" decoding="async">';
    }
    return eager ? h.replace('<img ', '<img fetchpriority="high" ') : h;
  }

  /* Text mit Absätzen (Leerzeile oder Zeilenumbruch = neuer Absatz). Die Telefonnummer der Firma wird zum Link. */
  function absaetze(T, text, cls) {
    var tel = t(T.co.firma && T.co.firma.telefon);
    return String(text || '').split(/\r?\n+/).map(t).filter(Boolean).map(function (p) {
      var h = T.esc(p);
      if (tel && h.indexOf(T.esc(tel)) > -1) h = h.split(T.esc(tel)).join('<a href="' + T.telHref(tel) + '">' + T.esc(tel).replace(/ /g, '&nbsp;') + '</a>');
      return '<p' + (cls ? ' class="' + cls + '"' : '') + '>' + h + '</p>';
    }).join('');
  }

  /* ======================================================================
     Bausteine
     ====================================================================== */
  function pfad(T, s, basis) {
    return '<nav class="us-pfad" aria-label="Brotkrumen"><ol><li><a href="' + T.esc(basis) + '">' + T.esc(T.co.firma.name) + '</a></li>' +
      '<li aria-current="page">' + T.esc(s.titel || s.slug) + '</li></ol></nav>';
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
      return '<div class="' + cls + '"><dt>' + T.esc(x.name) + '</dt><dd>' + T.esc(x.wert) + '</dd></div>';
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
    var hw = T.key === 'haustechnik' ? t(T.co.firma.hinweis) : '';
    return '<section class="us-kopf us-kopf--' + (T.key === 'haustechnik' ? 'plan' : 'bau') + (ctx.vgKopf ? ' us-kopf--vg' : '') + '" id="start" aria-labelledby="us-titel">' +
      '<div class="wrap us-kopf__in">' + pfad(T, s, ctx.basis) +
      '<div class="us-kopf__grid"><div class="us-kopf__text">' + kickerTyp(T, typVon(s)) + '<h1 id="us-titel">' + T.esc(s.titel) + '</h1>' +
      (t(s.untertitel) ? '<p class="us-kopf__unter">' + T.esc(s.untertitel) + '</p>' : '') +
      (t(s.kurz) ? '<p class="lead">' + T.esc(s.kurz) + '</p>' : '') + knopf(T, s, ctx.thema) +
      (hw ? '<p class="us-kopf__hinweis"><span class="pulse" aria-hidden="true"></span>' + T.esc(hw) + '</p>' : '') +
      '</div>' + kopfBild(T, s, ctx) + '</div>' + faktenZeile(T, fakten(s)) + '</div></section>';
  }


  /* ---------- Kopf Referenz: Titel und Text nebeneinander, darunter das grosse Foto und die Fakten als Leiste ---------- */
  function kopfReferenz(T, s, ctx) {
    var F = fakten(s), plan = T.key === 'haustechnik';
    return '<section class="us-kopf us-kopf--ref' + (plan ? ' us-kopf--ref-plan' : '') + '" id="start" aria-labelledby="us-titel"><div class="wrap us-kopf__in">' + pfad(T, s, ctx.basis) +
      '<div class="us-ref__kopf"><div>' + kickerTyp(T, 'referenz') + '<h1 id="us-titel">' + T.esc(s.titel) + '</h1>' +
      (t(s.untertitel) ? '<p class="us-kopf__unter">' + T.esc(s.untertitel) + '</p>' : '') + '</div>' +
      '<div class="us-ref__text">' + (t(s.kurz) ? '<p class="lead">' + T.esc(s.kurz) + '</p>' : '') + knopf(T, s, ctx.thema) + '</div></div>' +
      (mitBild(s) ? '<figure class="us-ref__foto"><div class="us-ref__bild" data-us-held>' + bild(T, s.bild, s.alt, GR_REF, true, true) +
        (t(s.hinweis) ? '<span class="hero__tag">' + T.esc(s.hinweis) + '</span>' : '') + '</div></figure>' : '') + faktenZeile(T, F) +
      '</div></section>';
  }

  /* ---------- Überblick: die Abschnitte untereinander, Zwischentitel links, Text rechts (keine Reihenfolge, keine Nummern) ---------- */
  function ueberblick(T, s) {
    var A = objs(s.abschnitte).filter(function (a) { return t(a.titel) || t(a.text) || zeilen(a.liste).length; });
    if (!A.length) return '';
    return '<section class="sec us-ueberblick" id="ueberblick" aria-labelledby="us-ueberblick-k"><div class="wrap">' +
      '<p class="kicker" id="us-ueberblick-k">Überblick</p><div class="us-pos">' + A.map(function (a) {
        var L = zeilen(a.liste);
        return '<div class="us-pos__z" data-us-rein>' + (t(a.titel) ? '<h2>' + T.esc(a.titel) + '</h2>' : '<span></span>') +
          '<div class="us-pos__text">' + absaetze(T, a.text) + (L.length ? '<ul class="us-pos__liste" role="list">' + L.map(function (x) { return '<li>' + T.esc(x) + '</li>'; }).join('') + '</ul>' : '') + '</div></div>';
      }).join('') + '</div></div></section>';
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
  /* Sind alle Fotos hoch (galerie[i].format «hoch»), stehen sie nebeneinander im Hochformat, höchstens vier pro Reihe */
  function galerie(T, s) {
    var G = galerieListe(s);
    if (!G.length) return '';
    var vis = G.some(function (x) { return /visualisierung/i.test(t(x.hinweis)); });
    var hoch = G.every(function (x) { return t(x.format) === 'hoch'; }), sp = Math.min(G.length, 4);
    var arten = hoch ? G.map(function (x, i) { return 'hoch' + (G.length % 2 && i === G.length - 1 ? ' us-fotos__f--ende' : ''); }) : galerieArten(G.length);
    return '<section class="sec us-fotos-sec" id="fotos" aria-labelledby="us-fotos-t"><div class="wrap">' +
      '<div class="sec-head"><div><p class="kicker">Fotos</p><h2 id="us-fotos-t">Eigene Fotos.</h2></div>' + (vis ? '<p class="lead">' + T.esc(HINWEIS_VIS) + '</p>' : '') + '</div>' +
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
    [s.bild].concat(galerieListe(s).map(function (x) { return x.bild; }), objs(s.ablauf).map(function (x) { return x.bild; }))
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
          '<h3 class="us-karte__titel"><a class="us-karte__link" href="' + T.esc(o.href) + '">' + T.esc(o.titel) + '</a></h3>' +
          (o.text ? '<p class="us-karte__text">' + T.esc(o.text) + '</p>' : '') +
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
    if (typ === 'leistung') {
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
        var bilder = [s.bild].concat(galerieListe(s).map(function (x) { return x.bild; })).map(function (b) { return absolut(web, T, b); }).filter(Boolean);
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
      })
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
    var weg = klick && { grundstueck: 'verkaufen', interessent: 'interessent', anfrage: 'anfrage' }[art];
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
    var typ = typVon(s);
    var K = typ === 'referenz' ? null : karteVon(T, s);
    var ctx = { basis: basis, karte: K, thema: t(K && K.x.thema), vgKopf: '' };
    /* Vorher – nachher der Firma, wenn bei der Unterseite eingeschaltet (und im Bereich selbst eingeschaltet):
       Referenz: als eigener Abschnitt nach den Fotos. Leistung und Gebiet: mit Stufen bei den Schritten neben dem
       Ablauf, gleich nach dem Kopf; sonst im Kopf statt des grossen Fotos (s.bild bleibt für Google und die Karten). */
    var vgAn = s.vergleich === true && !!T.vergleich, vgNeben = '', vgAbschnitt = '';
    if (vgAn && typ === 'referenz') vgAbschnitt = T.vergleich(co);
    else if (vgAn && schritteListe(s).some(function (x) { return stufeVon(x) >= 0; })) vgNeben = T.vergleich(co, { teil: true, sizes: '(max-width: 999px) 92vw, 54vw' });
    else if (vgAn) ctx.vgKopf = T.vergleich(co, { teil: true, kopf: true, sizes: '(max-width: 900px) 92vw, 50vw' });
    var kopf = typ === 'referenz' ? kopfReferenz(T, s, ctx) : kopfLeistung(T, s, ctx);
    var aus = !T.seiteAn(s) ? '<div class="us-aus" role="note"><div class="wrap">Vorschau: Diese Unterseite ist ausgeschaltet. Online erscheint sie erst, wenn sie im Admin eingeschaltet ist.</div></div>' : '';
    /* Referenz: zuerst das fertige Haus (Fotos), dann der Bauablauf. Leistung und Gebiet: zuerst der Ablauf. */
    var teile = (typ === 'referenz' ? [ueberblick(T, s), galerie(T, s), vgAbschnitt, ablauf(T, s)]
      : vgNeben ? [ablauf(T, s, vgNeben), ueberblick(T, s), galerie(T, s)] : [ueberblick(T, s), ablauf(T, s), galerie(T, s)])
      .concat([fragen(T, s), verwandt(T, s, basis)]).filter(Boolean);
    /* Weiss und Hellgrau abwechselnd, der Abschnitt vor dem Kontakt (hellgrau) ist weiss */
    teile = teile.map(function (h, i) { return (teile.length - 1 - i) % 2 ? h.replace('class="sec ', 'class="sec sec--soft ') : h; });
    var html = T.header(T.key, co, basis) +
      '<main id="inhalt" class="us us--' + typ + ' us--' + T.key + '">' + aus + kopf + teile.join('') + T.contact(T.key, co) + '</main>' +
      T.footer(T.key, co, basis);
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
        artWaehlen(artVon(s));
        T.on(D, 'click', function (e) { var a = e.target.closest && e.target.closest('#app a[data-art]'); if (a) artWaehlen(a.getAttribute('data-art'), true); });
        einblenden(T);
        stufenKoppeln(T);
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
