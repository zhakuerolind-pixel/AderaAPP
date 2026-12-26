/* ==========================================================================
   ADERA – Haustechnik: Heizungsersatz-Check (R33)
   Lädt beim ersten Klick auf das Blatt «Heizungsersatz» (site.js, checkHaustechnik), nach ht-formulare.js.
   Sechs Fragen, dann das Ergebnis auf demselben Planblatt:
   - welche Systeme in Frage kommen, je mit Prinzipschema (vereinfacht, Beispiel), ohne Preise und ohne Rangliste,
   - grobe Heizleistung aus dem Verbrauch nach EnergieSchweiz/BFE «Ermittlung der Wärmeerzeugerleistung»
     (Φ = Verbrauch · Brennwert / Volllaststunden · Nutzungsgrad alt / neu · Wirkungsgrad neu) oder als Spanne aus der Fläche,
   - was im Kanton Aargau gilt (check.regeln in content.js, gefiltert nach den Antworten, mit Quelle und Stand),
   - und eine Anfrage mit allen Antworten (art=check).
   ========================================================================== */
(function (W, D) {
  'use strict';
  var H = W.AderaHT;
  if (!H) return;
  var esc = H.esc, pad = H.pad;
  var ZAHL = W.Intl ? new Intl.NumberFormat('de-CH', { maximumFractionDigits: 1 }) : null;
  function zahl(v) { return ZAHL ? ZAHL.format(v) : String(v); }
  function trim(v) { return String(v == null ? '' : v).trim(); }
  function lesen(v) {   /* «2'000», «2 000», «2000,5» */
    var s = String(v || '').replace(/[\s'’]/g, '').replace(',', '.');
    return /^\d+(\.\d+)?$/.test(s) ? parseFloat(s) : NaN;
  }

  /* ---------- Fragen ---------- */
  var IC = {
    oel: '<rect x="6" y="3.5" width="12" height="17" rx="2"/><path d="M6 8.5h12M6 15.5h12"/>',
    gas: '<path d="M12 3c.9 3.2 5 5.4 5 10a5 5 0 0 1-10 0c0-2.5 1.3-4.1 2.6-5.2.2 1.8 1 2.8 2.1 3.2.4-3.1-.5-5.6.3-8z"/>',
    'elektro-zentral': '<path d="M13.5 3L6.5 13.5h5L10.5 21l7.5-11h-5z"/>',
    elektro: '<rect x="3.5" y="7" width="17" height="10.5" rx="1.5"/><path d="M7 17.5v3M17 17.5v3M8 10.5v4M12 10.5v4M16 10.5v4"/>',
    holz: '<circle cx="8" cy="15.5" r="4.3"/><circle cx="16.5" cy="15.5" r="4.3"/><circle cx="12.25" cy="8" r="4.3"/>',
    wp: '<rect x="3" y="5" width="18" height="14" rx="1.5"/><circle cx="10" cy="12" r="4"/><path d="M10 8v8M6 12h8M16.5 8.5v7"/>'
  };
  var FRAGEN = [
    { id: 'gebaeude', frage: 'Was für ein Gebäude ist es?', optionen: [['efh', 'Einfamilienhaus'], ['mfh', 'Mehrfamilienhaus'], ['gewerbe', 'Gewerbe oder Büro']] },
    { id: 'baujahr', frage: 'Wann wurde es gebaut?', optionen: [['vor1950', 'vor 1950'], ['1950', '1950 bis 1979'], ['1980', '1980 bis 1999'], ['2000', '2000 bis 2009'], ['2010', 'ab 2010']] },
    { id: 'heizung', frage: 'Womit heizen Sie heute?', optionen: [['oel', 'Öl'], ['gas', 'Gas'], ['elektro-zentral', 'Elektro zentral', 'mit Heizkörpern oder Bodenheizung'],
      ['elektro', 'Elektro-Speicheröfen', 'in den Räumen, ohne Wasserleitungen'], ['holz', 'Holz oder Pellets'], ['wp', 'Wärmepumpe']] },
    { id: 'verbrauch', frage: 'Wie viel Energie braucht das Haus im Jahr?' },
    { id: 'warmwasser', frage: 'Wie wird das Warmwasser erwärmt?', optionen: [['heizung', 'Mit der Heizung'], ['elektro', 'Mit einem Elektroboiler'], ['wp', 'Mit einem Wärmepumpenboiler'], ['unbekannt', 'Weiss ich nicht']] },
    { id: 'plz', frage: 'Wo steht das Gebäude?' }
  ];
  /* Kontrollwerte spezifische Heizleistung in W/m² EBF (EnergieSchweiz/BFE, «nur ein grobes Kontrollinstrument») */
  var DAEMMUNG = [
    ['schlecht', 'schlecht gedämmtes Wohnhaus', 50, 70],
    ['gut', 'gut gedämmtes Wohnhaus', 40, 50],
    ['neu', 'Neubau nach heutigen Vorschriften', 25, 40],
    ['minergie', 'Minergie', 20, 30]
  ];
  var KURZ = ['Gebäude', 'Baujahr', 'Heizung heute', 'Verbrauch', 'Warmwasser', 'Standort'];
  function daemmungVon(baujahr) { return baujahr === '2010' ? 'neu' : baujahr === '1980' || baujahr === '2000' ? 'gut' : 'schlecht'; }
  function label(f, wert) { var o = (FRAGEN.filter(function (x) { return x.id === f; })[0].optionen || []).filter(function (x) { return x[0] === wert; })[0]; return o ? o[1] : ''; }

  /* ---------- Heizleistung (EnergieSchweiz/BFE) ---------- */
  function leistung(A) {
    var v = A.verbrauch || {}, t = A.warmwasser === 'heizung' ? 2700 : 2300;
    if (A.gebaeude === 'gewerbe') return { art: 'gewerbe' };
    if (v.art === 'verbrauch' && (A.heizung === 'oel' || A.heizung === 'gas')) {
      var oel = A.heizung === 'oel', gcv = oel ? 10.5 : v.einheit === 'm3' ? 10.4 : 1, alt = oel ? 0.78 : 0.82, neu = 0.9, gen = 0.5 * (1 + neu);
      var kw = v.menge * gcv / t * (alt / neu) * gen;
      var menge = zahl(v.menge) + (oel ? ' l' : v.einheit === 'm3' ? ' m³' : ' kWh');
      return { art: 'verbrauch', kw: kw, gueltig: kw >= 2 && kw <= 100, t: t,
        rechnung: menge + (gcv !== 1 ? ' × ' + zahl(gcv) + (oel ? ' kWh/l' : ' kWh/m³') : '') + ' ÷ ' + zahl(t) + ' h × (' + alt.toFixed(2) + ' ÷ ' + neu.toFixed(2) + ') × ' + gen.toFixed(2) + ' = ' + zahl(Math.round(kw * 10) / 10) + ' kW',
        legende: 'Brennwert ' + (oel ? 'Heizöl 10.5 kWh/l' : v.einheit === 'm3' ? 'Gas 10.4 kWh/m³' : 'Gas in kWh') + ', Volllaststunden ' + zahl(t) + ' h (' + (t === 2700 ? 'Heizung und Warmwasser' : 'nur Heizung') +
          ', bis 800 m ü. M.), Nutzungsgrad bisher ' + Math.round(alt * 100) + ' % (Kessel ohne Kondensation), neu ' + Math.round(neu * 100) + ' %, Wirkungsgrad neu ' + Math.round(gen * 100) + ' %' };
    }
    if (v.art === 'flaeche' && v.ebf) {
      var d = DAEMMUNG.filter(function (x) { return x[0] === v.daemmung; })[0] || DAEMMUNG[0];
      return { art: 'flaeche', von: v.ebf * d[2] / 1000, bis: v.ebf * d[3] / 1000, d: d, ebf: v.ebf, gueltig: v.ebf * d[3] / 1000 <= 100 };
    }
    return { art: 'keine' };
  }
  function halb(v) { return zahl(Math.round(v * 2) / 2); }

  /* ---------- Prinzipschemas (vereinfacht, Beispiel). Farben wie in den Plänen: Vorlauf rot, Rücklauf blau gestrichelt ---------- */
  function T(x, y, t, a, cls) { return '<text x="' + x + '" y="' + y + '"' + (a ? ' text-anchor="' + a + '"' : '') + (cls ? ' class="' + cls + '"' : '') + '>' + t + '</text>'; }
  function P(d, cls) { return '<path class="' + cls + '" d="' + d + '"/>'; }
  function pumpe(x, y) { return '<circle class="hs-sym" cx="' + x + '" cy="' + y + '" r="7"/>' + P('M' + (x - 4) + ' ' + (y - 5.5) + 'L' + (x + 6.5) + ' ' + y + 'L' + (x - 4) + ' ' + (y + 5.5), 'hs-sym-l'); }
  /* Wärmeseite: Pumpe, Umschaltventil, Bodenheizung oder Heizkörper, Wassererwärmer. ab: x, wo Vorlauf und Rücklauf beginnen. */
  function waermeseite(ab) {
    var s = '', px = ab < 150 ? 172 : ab + 16, jx = ab < 150 ? 165 : ab + 14;   /* Pumpe und Anschluss des Rücklaufs nach dem Gerät */
    /* zuerst die Gehäuse (weiss gefüllt), dann die Leitungen bis an Register und Heizfläche */
    s += '<rect class="hs-sym" x="300" y="35" width="105" height="80" rx="2"/><rect class="hs-sym" x="226" y="118" width="32" height="82" rx="10"/>';
    s += P('M' + ab + ' 55H230', 'hs-vl') + pumpe(px, 55) + P('M254 55H312', 'hs-vl') + P('M242 67V124', 'hs-vl');
    s += P('M312 100H' + ab, 'hs-rl') + P('M242 200V210H' + jx + 'V100', 'hs-rl');
    /* Umschaltventil */
    s += P('M230 49v12l12-6zM254 49v12l-12-6zM236 67h12l-6-12z', 'hs-sym') + T(242, 38, 'Umschaltventil', 'middle');
    /* Bodenheizung oder Heizkörper */
    s += P('M312 55H392V67H312V79H392V91H312V100', 'hs-fbh') + T(352, 26, 'Bodenheizung oder Heizkörper', 'middle');
    /* Wassererwärmer mit Register, Kalt- und Warmwasser */
    s += P('M242 124l-9 6 18 8-18 8 18 8-18 8 18 8-9 6V200', 'hs-vl hs-reg') +
      P('M258 128H292', 'hs-pwh') + P('M258 190H292', 'hs-pwc') + T(296, 131, 'Warmwasser') + T(296, 193, 'Kaltwasser') + T(266, 163, 'Wassererwärmer');
    return s;
  }
  function schema(id) {
    var s = '';
    if (id === 'luft') {
      s += P('M125 18V212', 'hs-grenze') + T(118, 26, 'aussen', 'end', 'hs-klein') + T(132, 26, 'innen', 'start', 'hs-klein');
      s += '<rect class="hs-geraet" x="20" y="40" width="80" height="72" rx="3"/><circle class="hs-sym" cx="46" cy="76" r="17"/>' +
        P('M46 76c-2-7 2-12 7-13M46 76c7 1 9 7 6 12M46 76c-5 5-11 4-14 0', 'hs-sym-l') + T(80, 80, 'WP', 'middle', 'hs-gross') +
        T(60, 126, 'Wärmepumpe', 'middle') + T(60, 139, 'aussen aufgestellt', 'middle', 'hs-klein');
      s += waermeseite(100);
    } else if (id === 'sonde') {
      s += P('M0 150H120', 'hs-terrain') + P('M6 150l-6 6M22 150l-6 6M38 150l-6 6M54 150l-6 6M70 150l-6 6M86 150l-6 6M102 150l-6 6M118 150l-6 6', 'hs-terrain-s') +
        T(118, 144, 'Terrain', 'end', 'hs-klein');
      s += P('M44 150V200a6 6 0 0 0 12 0V150', 'hs-sole') + P('M44 150V85H140', 'hs-sole') + P('M56 150V100H140', 'hs-sole-rl') +
        T(64, 196, 'Erdwärmesonde', 'start') + T(64, 209, 'in einer Bohrung', 'start', 'hs-klein');
      s += '<rect class="hs-geraet" x="140" y="40" width="58" height="72" rx="3"/>' + T(169, 80, 'WP', 'middle', 'hs-gross') + T(169, 30, 'Wärmepumpe', 'middle');
      s += waermeseite(198);
    } else {
      s += P('M0 70H140', 'hs-vl') + P('M0 92H140', 'hs-rl') + T(4, 60, 'Wärmeverbund', 'start') + T(4, 108, 'Leitungen im Boden', 'start', 'hs-klein');
      s += P('M125 18V212', 'hs-grenze') + T(132, 26, 'innen', 'start', 'hs-klein');
      s += '<rect class="hs-geraet" x="140" y="40" width="58" height="72" rx="3"/>' + P('M146 106L192 46', 'hs-sym-l') + T(169, 126, 'Übergabe-', 'middle') + T(169, 139, 'station', 'middle');
      s += waermeseite(198);
    }
    return '<svg class="hs" viewBox="0 0 420 220" role="img" aria-label="Prinzipschema: ' + esc(SYS_NAME[id] || '') + '" focusable="false">' + s + '</svg>';
  }
  var SYS_NAME = { luft: 'Luft-Wasser-Wärmepumpe', sonde: 'Sole-Wasser-Wärmepumpe mit Erdwärmesonde', verbund: 'Anschluss an einen Wärmeverbund' };

  /* ---------- Blatt ---------- */
  function an(root, ctx, info) {
    if (root.hasAttribute('data-hc-an')) return;
    root.setAttribute('data-hc-an', '');
    var K = ctx.of('check'), buehne = root.querySelector('[data-hc-buehne]'), leg = root.querySelector('.hc__legende');
    var A = {}, schritt = 0, zuletzt = 0;
    /* Antwort aus Frage 1, die site.js schon gezeigt hat */
    var vor = root.querySelector('input[name="hc-gebaeude"]:checked');
    if (vor) A.gebaeude = vor.value;

    function legendeSetzen() {
      FRAGEN.forEach(function (f, i) {
        var li = leg.querySelector('[data-hc-nr="' + (i + 1) + '"]'), w = anzeige(f.id);
        if (!li) return;
        li.classList.toggle('is-jetzt', i === schritt);
        li.classList.toggle('is-ok', !!w && i !== schritt);
        var inhalt = '<b>' + pad(i + 1) + '</b><span>' + esc(KURZ[i]) + '</span><em data-hc-wert>' + esc(w || '') + '</em>';
        li.innerHTML = w && i <= zuletzt ? '<button type="button" data-hc-zu="' + i + '"><span class="sr">Ändern: </span>' + inhalt + '</button>' : inhalt;
      });
      root.classList.toggle('is-ergebnis', schritt === FRAGEN.length);
    }
    function anzeige(id) {
      if (id === 'verbrauch') {
        var v = A.verbrauch;
        if (!v) return '';
        if (v.art === 'verbrauch') return zahl(v.menge) + (A.heizung === 'oel' ? ' l Heizöl' : v.einheit === 'm3' ? ' m³ Gas' : ' kWh Gas');
        if (v.art === 'flaeche') return zahl(v.ebf) + ' m² EBF';
        return 'nicht bekannt';
      }
      if (id === 'plz') return A.plz ? A.plz + ' ' + (A.ort || '') : '';
      return A[id] ? label(id, A[id]) : '';
    }

    /* Frage i als Kacheln oder Eingabe */
    function frageHtml(i) {
      var f = FRAGEN[i], kopf = '<legend><b>' + pad(i + 1) + '</b><span tabindex="-1" data-hc-fokus>' + esc(f.frage) + '</span></legend>';
      if (f.optionen) {
        return '<fieldset class="hc__frage" data-frage="' + f.id + '">' + kopf + '<div class="hc__optionen' + (f.optionen.length > 3 ? ' hc__optionen--viele' : '') + '">' + f.optionen.map(function (o) {
          var ic = f.id === 'heizung' ? '<span class="hc__opt-bild" aria-hidden="true"><svg viewBox="0 0 24 24" focusable="false">' + IC[o[0]] + '</svg></span>' :
            f.id === 'gebaeude' ? gebaeudeBild(o[0]) : '';
          return '<label class="hc__opt"><input type="radio" name="hc-' + f.id + '" value="' + o[0] + '"' + (A[f.id] === o[0] ? ' checked' : '') + '>' + ic +
            '<span class="hc__opt-t">' + esc(o[1]) + (o[2] ? '<small>' + esc(o[2]) + '</small>' : '') + '</span></label>';
        }).join('') + '</div></fieldset>';
      }
      if (f.id === 'verbrauch') {
        var v = A.verbrauch || {}, mitV = A.heizung === 'oel' || A.heizung === 'gas', art = v.art || (mitV ? 'verbrauch' : 'flaeche');
        if (art === 'verbrauch' && !mitV) art = 'flaeche';
        var wahl = (mitV ? [['verbrauch', A.heizung === 'oel' ? 'Heizöl pro Jahr' : 'Gas pro Jahr']] : []).concat([['flaeche', 'Beheizte Fläche'], ['nein', 'Weiss ich nicht']]);
        var dm = v.daemmung || daemmungVon(A.baujahr);
        return '<fieldset class="hc__frage" data-frage="verbrauch">' + kopf +
          '<div class="hc__wahl">' + wahl.map(function (w) {
            return '<label class="hc__chip"><input type="radio" name="hc-v-art" value="' + w[0] + '"' + (art === w[0] ? ' checked' : '') + '><span>' + esc(w[1]) + '</span></label>';
          }).join('') + '</div>' +
          (mitV ? '<div class="hc__v" data-v="verbrauch"' + (art === 'verbrauch' ? '' : ' hidden') + '>' +
            '<div class="field"><label for="hc-menge">' + (A.heizung === 'oel' ? 'Heizöl pro Jahr' : 'Gas pro Jahr') + ' <small>Mittel der letzten Jahre, siehe Rechnung</small></label>' +
            '<div class="hc__einheit"><input id="hc-menge" name="hc-menge" inputmode="decimal" autocomplete="off" value="' + (v.menge ? zahl(v.menge) : '') + '">' +
            (A.heizung === 'oel' ? '<span>Liter</span>' : '<span class="hc__einheiten"><label><input type="radio" name="hc-einheit" value="kwh"' + (v.einheit !== 'm3' ? ' checked' : '') + '><span>kWh</span></label>' +
              '<label><input type="radio" name="hc-einheit" value="m3"' + (v.einheit === 'm3' ? ' checked' : '') + '><span>m³</span></label></span>') + '</div></div></div>' : '') +
          '<div class="hc__v" data-v="flaeche"' + (art === 'flaeche' ? '' : ' hidden') + '>' +
            '<div class="field"><label for="hc-ebf">Energiebezugsfläche <small>alle beheizten Geschosse, grob genügt</small></label>' +
            '<div class="hc__einheit"><input id="hc-ebf" name="hc-ebf" inputmode="decimal" autocomplete="off" value="' + (v.ebf ? zahl(v.ebf) : '') + '"><span>m²</span></div></div>' +
            '<div class="field"><label for="hc-daemmung">Gebäudehülle <small>Annahme nach Baujahr, bitte prüfen</small></label><select id="hc-daemmung" name="hc-daemmung">' +
              DAEMMUNG.map(function (d) { return '<option value="' + d[0] + '"' + (dm === d[0] ? ' selected' : '') + '>' + esc(d[1]) + ' (' + d[2] + ' bis ' + d[3] + ' W/m²)</option>'; }).join('') +
            '</select></div></div>' +
          '<div class="hc__v" data-v="nein"' + (art === 'nein' ? '' : ' hidden') + '><p class="hc__leise">Kein Problem. Die Heizleistung bestimmen wir dann vor Ort.</p></div>' +
          '</fieldset>';
      }
      /* PLZ */
      return '<fieldset class="hc__frage" data-frage="plz">' + kopf + '<div class="hc__plz">' +
        '<div class="field field--klein"><label for="hc-plz">PLZ</label><input id="hc-plz" name="hc-plz" inputmode="numeric" maxlength="4" autocomplete="postal-code" value="' + esc(A.plz || '') + '"></div>' +
        '<div class="field"><label for="hc-ort">Ort</label><input id="hc-ort" name="hc-ort" autocomplete="address-level2" value="' + esc(A.ort || '') + '"></div></div>' +
        '<p class="hc__kanton" data-hc-kanton aria-live="polite"></p></fieldset>';
    }
    function gebaeudeBild(w) {
      var g = { efh: '<path d="M4 24V12.5L15 4l11 8.5V24z"/><path d="M12.5 24v-6.5h5V24"/>', mfh: '<path d="M5 24V3.5h20V24z"/><path d="M5 8.5h20M5 13.5h20M5 18.5h20M15 3.5V24"/>',
        gewerbe: '<path d="M2.5 24V11l6.5-5v5l6.5-5v5l6.5-5v18z"/><path d="M11 24v-6h6v6"/>' }[w];
      return '<span class="hc__opt-bild" aria-hidden="true"><svg viewBox="0 0 30 26" focusable="false">' + g + '</svg></span>';
    }
    function navHtml() {
      return '<div class="hc__nav">' + (schritt > 0 ? '<button class="btn btn--ghost btn--sm" type="button" data-hc-zurueck>' + ctx.icon('left') + 'Zurück</button>' : '') +
        '<span class="hc__zaehler" aria-live="polite">Frage ' + (schritt + 1) + ' von ' + FRAGEN.length + '</span>' +
        '<button class="btn" type="button" data-hc-weiter>' + (schritt === FRAGEN.length - 1 ? 'Ergebnis zeigen' : 'Weiter') + ctx.icon('arrow') + '</button></div>' +
        '<p class="hc__fehler" data-hc-fehler role="alert" hidden></p>';
    }
    function zeigen(i, fokus) {
      schritt = i;
      zuletzt = Math.max(zuletzt, i);
      if (i >= FRAGEN.length) { ergebnis(fokus); return; }
      buehne.innerHTML = frageHtml(i) + navHtml();
      buehne.classList.remove('is-rein'); void buehne.offsetWidth; buehne.classList.add('is-rein');
      legendeSetzen();
      if (FRAGEN[i].id === 'plz') plzPruefen();
      if (fokus) { var f = buehne.querySelector('[data-hc-fokus]'); if (f) f.focus({ preventScroll: true }); }
    }
    function fehlerZeigen(t) { var p = buehne.querySelector('[data-hc-fehler]'); if (p) { p.textContent = t; p.hidden = !t; } }
    /* Antwort der aktuellen Frage lesen; Text bei Fehler */
    function lesenSchritt() {
      var f = FRAGEN[schritt], el;
      if (f.optionen) {
        el = buehne.querySelector('input[name="hc-' + f.id + '"]:checked');
        if (!el) return 'Bitte wählen Sie eine Antwort.';
        A[f.id] = el.value;
        if (f.id === 'heizung' && A.verbrauch && A.verbrauch.art === 'verbrauch' && el.value !== 'oel' && el.value !== 'gas') A.verbrauch = null;
        return '';
      }
      if (f.id === 'verbrauch') {
        var art = (buehne.querySelector('input[name="hc-v-art"]:checked') || {}).value || 'nein';
        if (art === 'verbrauch') {
          var m = lesen(buehne.querySelector('#hc-menge').value), e = (buehne.querySelector('input[name="hc-einheit"]:checked') || {}).value || 'kwh';
          var grenze = A.heizung === 'oel' ? [100, 60000] : e === 'm3' ? [100, 60000] : [1000, 600000];
          if (!(m >= grenze[0] && m <= grenze[1])) return 'Bitte geben Sie den Verbrauch pro Jahr als Zahl ein, zum Beispiel ' + (A.heizung === 'oel' ? '2500 (Liter).' : e === 'm3' ? '2500 (m³).' : '25000 (kWh).');
          A.verbrauch = { art: 'verbrauch', menge: m, einheit: A.heizung === 'oel' ? 'l' : e };
        } else if (art === 'flaeche') {
          var q = lesen(buehne.querySelector('#hc-ebf').value);
          if (!(q >= 30 && q <= 20000)) return 'Bitte geben Sie die Fläche in m² ein, zum Beispiel 160.';
          A.verbrauch = { art: 'flaeche', ebf: q, daemmung: buehne.querySelector('#hc-daemmung').value };
        } else A.verbrauch = { art: 'nein' };
        return '';
      }
      var p = trim(buehne.querySelector('#hc-plz').value);
      if (!/^\d{4}$/.test(p)) return 'Bitte geben Sie eine vierstellige PLZ ein.';
      A.plz = p; A.ort = trim(buehne.querySelector('#hc-ort').value);
      var info = H.plz(p) || { kanton: '', orte: [] };
      A.kanton = info.kanton; A.teils = info.teils;
      return '';
    }
    function weiter(fokus) {
      var t = lesenSchritt();
      fehlerZeigen(t);
      if (t) { var e = buehne.querySelector('.hc__v:not([hidden]) input:not([type=radio]), #hc-plz'); if (e) e.focus(); return; }
      zeigen(schritt + 1, fokus);
      if (schritt === FRAGEN.length) root.scrollIntoView({ block: 'start', behavior: H.ruhig() ? 'auto' : 'smooth' });
    }
    function plzPruefen() {
      var pe = buehne.querySelector('#hc-plz'), oe = buehne.querySelector('#hc-ort'), k = buehne.querySelector('[data-hc-kanton]');
      if (!pe || !k) return;
      var i = H.plz(pe.value);
      if (!i) { k.textContent = ''; return; }
      k.textContent = i.kanton === 'AG' ? 'Kanton Aargau' + (i.teils ? ', teils Kanton ' + i.teils : '') : i.kanton === 'ZH' ? 'Kanton Zürich' + (i.teils ? ', teils Kanton ' + i.teils : '') : 'Ausserhalb der Kantone Aargau und Zürich';
      k.className = 'hc__kanton' + (i.kanton === 'AG' ? ' is-ag' : '');
    }

    /* ---------- Ergebnis ---------- */
    function ergebnis(fokus) {
      var S = ctx.list(K.systeme), sysOf = function (id) { return S.filter(function (x) { return x.id === id; })[0] || { id: id, titel: SYS_NAME[id], text: '', achten: '' }; };
      var verbund = ctx.lines(String(K.verbundPlz || '').replace(/[,;\s]+/g, '\n')).indexOf(A.plz) > -1;
      var ids = ['luft', 'sonde'].concat(verbund ? ['verbund'] : []), L = leistung(A), ag = A.kanton === 'AG';
      var hz = { oel: 'Ölheizung', gas: 'Gasheizung', 'elektro-zentral': 'zentraler Elektroheizung', elektro: 'Elektro-Speicheröfen', holz: 'Holz- oder Pelletheizung', wp: 'Wärmepumpe' }[A.heizung];
      var geb = { efh: 'Ihr Einfamilienhaus', mfh: 'Ihr Mehrfamilienhaus', gewerbe: 'Ihr Gebäude' }[A.gebaeude];
      var noten = [];
      if (A.heizung === 'elektro') noten.push('Ohne Wasserleitungen im Haus braucht es für eine Wärmepumpe neue Leitungen und Heizkörper oder eine Bodenheizung.');
      if (A.heizung === 'wp') noten.push('Bei einer bestehenden Erdwärmesonde prüfen wir, ob sie weiter genutzt werden kann.');
      noten.push('Je tiefer die Vorlauftemperatur, desto effizienter arbeitet eine Wärmepumpe. Bei Heizkörpern prüfen wir, ob sie dafür reichen.');
      if (!verbund) noten.push('Wärmeverbund: Ob es an Ihrer Adresse einen gibt oder einer geplant ist, weiss die Gemeinde.');
      /* Regeln nach Antworten */
      /* foerderung (Runde 35): nur wer heute mit Öl, Gas oder elektrisch heizt (Ersatz durch eine Wärmepumpe) */
      var fall = { immer: 1, erneuerbar: 1, luft: 1, sonde: 1, kaeltemittel: 1, fossil: A.heizung === 'oel' || A.heizung === 'gas',
        elektro: A.heizung === 'elektro' || A.heizung === 'elektro-zentral', warmwasser: A.warmwasser === 'elektro', verbund: verbund,
        foerderung: ['oel', 'gas', 'elektro', 'elektro-zentral'].indexOf(A.heizung) > -1 };
      var R = ctx.list(K.regeln).filter(function (r) { return trim(r.text) && fall[r.fall || 'immer']; });
      var kw = '';
      if (L.art === 'verbrauch' && L.gueltig) {
        kw = '<div class="hc__kw"><p class="hc__k">Heizleistung, grob</p><p class="hc__kw-wert"><span>ca.</span> ' + halb(L.kw) + ' <small>kW</small></p>' +
          '<p class="hc__leise">Aus dem Verbrauch, nach der Methode von EnergieSchweiz für den Ersatz in kleineren Wohnbauten. Für die Auslegung braucht es eine genauere Berechnung.</p>' +
          '<details class="hc__rechnung"><summary>Rechnung</summary><p><code>' + esc(L.rechnung) + '</code></p><p class="hc__leise">' + esc(L.legende) + '.</p></details></div>';
      } else if (L.art === 'flaeche' && L.gueltig) {
        kw = '<div class="hc__kw"><p class="hc__k">Heizleistung, grobe Spanne</p><p class="hc__kw-wert"><span>ca.</span> ' + halb(L.von) + '–' + halb(L.bis) + ' <small>kW</small></p>' +
          '<p class="hc__leise">' + esc(zahl(L.ebf) + ' m² × ' + L.d[2] + ' bis ' + L.d[3] + ' W/m² (' + L.d[1] + '), Kontrollwerte von EnergieSchweiz, ohne Warmwasser. Genauer geht es mit dem Verbrauch der letzten Jahre.') + '</p></div>';
      } else if (L.art === 'gewerbe') {
        kw = '<div class="hc__kw"><p class="hc__k">Heizleistung</p><p class="hc__leise">Bei Gewerbe- und Bürobauten braucht es dafür eine Messung oder eine Berechnung.</p></div>';
      } else if (L.art !== 'keine') {
        kw = '<div class="hc__kw"><p class="hc__k">Heizleistung</p><p class="hc__leise">' + (L.art === 'verbrauch' && L.kw < 2
          ? 'Für eine Schätzung ist der Verbrauch zu klein. Stimmt die Einheit?'
          : 'Mit diesen Angaben ist keine Schätzung möglich. Die Methode gilt für kleinere Wohnbauten bis etwa 100 kW, darüber braucht es eine Berechnung.') + '</p></div>';
      }
      var kanton = A.kanton === 'ZH' ? 'im Kanton Zürich' : 'ausserhalb des Kantons Aargau';
      /* Regel mit Link (Runde 35, z.B. Förderprogramm des Kantons): nur https, öffnet in neuem Fenster */
      var regelLink = function (r) {
        var u = trim(r.link), t = trim(r.linkText);
        return /^https:\/\/[^\s"'<>]+$/i.test(u) && t ? ' <a class="hc__regel-link" href="' + esc(u) + '" target="_blank" rel="noopener">' + esc(t) + '<span class="sr"> (öffnet in neuem Fenster)</span></a>' : '';
      };
      var regeln = ag ? '<div class="hc__regeln"><h4>Im Kanton Aargau gilt</h4><ol>' + R.map(function (r) {
          return '<li><b>' + esc(r.titel) + '</b><span>' + esc(r.text) + regelLink(r) + '</span></li>';
        }).join('') + '</ol><p class="hc__quelle">Quelle: ' + (trim(K.quelleLink) ? '<a href="' + esc(K.quelleLink) + '" target="_blank" rel="noopener">' + esc(K.quelle) + '<span class="sr"> (öffnet in neuem Fenster)</span></a>' : esc(K.quelle)) +
          (trim(K.stand) ? '. Stand ' + esc(K.stand) : '') + '.</p></div>'
        : '<div class="hc__regeln hc__regeln--aus"><h4>Vorschriften</h4><p>Ihre PLZ liegt ' + kanton + '. Die Übersicht der Vorschriften gibt es hier nur für den Kanton Aargau.</p></div>';
      var hw = trim(K.hinweis);
      buehne.innerHTML = '<div class="hc__ergebnis">' +
        '<div class="hc__e-kopf"><p class="hc__k">Ergebnis</p><h3 tabindex="-1" data-hc-fokus>Für ' + esc(geb) + (hz ? ' mit ' + esc(hz) : '') + ' kommen in Frage:</h3></div>' +
        '<div class="hc__systeme" role="group" aria-label="Systeme">' + ids.map(function (id, i) {
          return '<button type="button" class="hc__sys" data-hc-sys="' + id + '" aria-pressed="' + (i ? 'false' : 'true') + '"><b>' + pad(i + 1) + '</b>' + esc(sysOf(id).titel) + '</button>';
        }).join('') + '</div>' +
        '<div class="hc__sys-blatt" data-hc-sys-blatt></div>' +
        (noten.length ? '<ul class="hc__noten">' + noten.map(function (n) { return '<li>' + esc(n) + '</li>'; }).join('') + '</ul>' : '') +
        kw + regeln +
        (hw ? '<p class="hc__hinweis">' + esc(hw) + '</p>' : '') +
        anfrageHtml() +
        '<div class="hc__nav hc__nav--ende"><button class="btn btn--ghost btn--sm" type="button" data-hc-zurueck>' + ctx.icon('left') + 'Antworten ändern</button>' +
          '<button class="btn btn--ghost btn--sm" type="button" data-hc-neu>Neu beginnen</button></div>' +
        '</div>';
      legendeSetzen();
      systemZeigen(ids[0]);
      var form = buehne.querySelector('form');
      form.elements.plz.value = A.plz || '';
      form.elements.ort.value = A.ort || '';
      H.plzVerbinden(form.elements.plz, form.elements.ort);
      form.addEventListener('input', H.korrigiert);
      form.addEventListener('change', H.korrigiert);
      form.addEventListener('submit', function (e) { e.preventDefault(); senden(form, ids, L); });
      if (fokus) { var f = buehne.querySelector('[data-hc-fokus]'); if (f) f.focus({ preventScroll: true }); }
    }
    function systemZeigen(id) {
      var S = ctx.list(K.systeme), x = S.filter(function (s) { return s.id === id; })[0] || { titel: SYS_NAME[id], text: '', achten: '' };
      var blatt = buehne.querySelector('[data-hc-sys-blatt]');
      [].forEach.call(buehne.querySelectorAll('[data-hc-sys]'), function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-hc-sys') === id)); });
      blatt.innerHTML = '<figure class="hc__schema">' + schema(id) + '<figcaption><span class="hc__leg hc__leg--vl">Vorlauf</span><span class="hc__leg hc__leg--rl">Rücklauf</span>' +
        (id === 'sonde' ? '<span class="hc__leg hc__leg--sole">Sole</span>' : '') + '<span class="hc__leg-t">Prinzipschema, vereinfacht, Beispiel</span></figcaption></figure>' +
        '<div class="hc__sys-text"><h4>' + esc(x.titel) + '</h4>' + (trim(x.text) ? '<p>' + esc(x.text) + '</p>' : '') +
        (trim(x.achten) ? '<p class="hc__achten"><b>Worauf achten</b>' + esc(x.achten) + '</p>' : '') + '</div>';
      blatt.classList.remove('is-rein'); void blatt.offsetWidth; blatt.classList.add('is-rein');
    }
    function anfrageHtml() {
      var f = H.feld;
      return '<form class="hc__anfrage" novalidate><h4>' + esc(trim(K.knopf) || 'Anfrage mit diesen Angaben') + '</h4>' +
        '<p class="hc__leise">Ihre Antworten gehen mit. Wir melden uns so bald wie möglich.</p>' +
        '<div class="form__grid">' + f('vorname', 'Vorname', { pflicht: 1, auto: 'given-name' }) + f('nachname', 'Nachname', { pflicht: 1, auto: 'family-name' }) +
          f('email', 'E-Mail', { pflicht: 1, typ: 'email', auto: 'email' }) + f('telefon', 'Telefon', { typ: 'tel', auto: 'tel' }) +
          f('adresse', 'Strasse und Nr.', { auto: 'street-address' }) +
          '<div class="hc__plzort">' + f('plz', 'PLZ', { auto: 'postal-code', modus: 'numeric', max: 4, klein: 1 }) + f('ort', 'Ort', { auto: 'address-level2' }) + '</div>' +
          f('nachricht', 'Bemerkungen', { typ: 'textarea', voll: 1 }) + '</div>' +
        H.hp() + H.dsg() + H.fuss('Anfrage senden') + H.stempelHtml() + '</form>';
    }
    function senden(form, ids, L) {
      var erstes = H.pruefen(form);
      if (erstes) { H.holen(erstes); H.melden(form, 'err', 'Bitte prüfen Sie die markierten Felder.'); return; }
      var felder = {};
      ['vorname', 'nachname', 'email', 'telefon', 'plz', 'ort', 'nachricht'].forEach(function (n) { felder[n] = H.wert(form, n); });
      var kwText = L.art === 'verbrauch' && L.gueltig ? 'ca. ' + halb(L.kw) + ' kW (' + L.rechnung + ')' : L.art === 'flaeche' && L.gueltig ? 'ca. ' + halb(L.von) + '–' + halb(L.bis) + ' kW (aus der Fläche, ' + L.d[1] + ')' : '';
      var d = { art: 'check', thema: 'Heizungsersatz', felder: felder, betreff: 'Heizungsersatz' + (felder.plz ? ' – ' + felder.plz + ' ' + felder.ort : ''),
        extra: [['Gebäude', anzeige('gebaeude')], ['Baujahr', anzeige('baujahr')], ['Heizung heute', anzeige('heizung')], ['Verbrauch', anzeige('verbrauch')],
          ['Warmwasser', anzeige('warmwasser')], ['Standort laut Check', anzeige('plz') + (A.kanton ? ' (' + (A.kanton === 'AG' ? 'Kanton Aargau' : 'Kanton Zürich') + ')' : '')],
          ['In Frage kommen', ids.map(function (id) { return SYS_NAME[id]; }).join(', ')], ['Heizleistung, grob', kwText], ['Strasse und Nr.', H.wert(form, 'adresse')]] };
      H.abschicken(form, d, ctx).then(function (j) {
        if (!j.ok) { H.notweg(form, d, ctx, j.error); return; }
        form.classList.add('is-fertig');
        [].forEach.call(form.querySelectorAll('input, textarea, select, button[type=submit]'), function (el) { el.disabled = true; });
        H.stempel(form.querySelector('.ht-stempel'), true);
        H.melden(form, 'ok', j.vorschau ? 'Vorschau: Hier wird nichts gesendet. Auf der richtigen Website geht die Anfrage an ' + esc(ctx.co.firma.email) + '.'
          : 'Danke. Ihre Anfrage ist bei uns angekommen. Wir melden uns so bald wie möglich.', true);
      });
    }

    /* ---------- Ereignisse ---------- */
    var auto = null;
    function autoWeiter() {
      var s = schritt;
      clearTimeout(auto);
      auto = setTimeout(function () { if (schritt === s && buehne.querySelector('.hc__optionen input:checked')) weiter(false); }, H.ruhig() ? 0 : 260);
    }
    root.addEventListener('click', function (e) {
      var t = e.target;
      if (t.closest('[data-hc-weiter]')) { weiter(true); return; }
      if (t.closest('[data-hc-zurueck]')) { if (schritt < FRAGEN.length) lesenSchritt(); zeigen(Math.max(0, schritt - 1), true); return; }
      if (t.closest('[data-hc-neu]')) { A = {}; zuletzt = 0; zeigen(0, true); return; }
      var zu = t.closest('[data-hc-zu]');
      if (zu) { if (schritt < FRAGEN.length) lesenSchritt(); zeigen(+zu.getAttribute('data-hc-zu'), true); return; }   /* gültige Antwort der Frage behalten */
      var sys = t.closest('[data-hc-sys]');
      if (sys) { systemZeigen(sys.getAttribute('data-hc-sys')); return; }
      /* Klick mit Maus oder Finger auf eine Kachel: gleich weiter (Tastatur: mit «Weiter») */
      if (e.detail > 0 && t.closest('.hc__opt')) autoWeiter();
    });
    root.addEventListener('change', function (e) {
      var t = e.target;
      fehlerZeigen('');
      if (t.name === 'hc-v-art') [].forEach.call(buehne.querySelectorAll('[data-v]'), function (v) { v.hidden = v.getAttribute('data-v') !== t.value; });
    });
    root.addEventListener('input', function (e) {
      if (e.target.id === 'hc-plz') {
        var i = H.plz(e.target.value), o = buehne.querySelector('#hc-ort');
        if (i && i.orte.length && o && (!trim(o.value) || o.value === o.getAttribute('data-auto'))) { o.value = i.orte[0]; o.setAttribute('data-auto', i.orte[0]); }
        plzPruefen();
      }
    });
    root.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && e.target.matches && e.target.matches('.hc__frage input:not([type=radio])')) { e.preventDefault(); weiter(true); }
    });

    /* Start: Frage 1 steht schon da (site.js). Weiter, wenn man «Weiter» gedrückt oder eine Kachel angeklickt hat. */
    legendeSetzen();
    if (!buehne.querySelector('[data-hc-fehler]')) buehne.insertAdjacentHTML('beforeend', '<p class="hc__fehler" data-hc-fehler role="alert" hidden></p>');
    if (info && info.weiter) weiter(true);
    else if (info && info.zeiger) autoWeiter();
  }

  W.AderaHTCheck = { an: an, leistung: leistung, schema: schema };
})(window, document);
