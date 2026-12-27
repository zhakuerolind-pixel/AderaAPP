/* ==========================================================================
   ADERA – Programm: Assistent («Was brauchst du?» oben im Inhaltsverzeichnis)

   «Erledigen»: Claude liest die Inhalte (Fähigkeit «sample», mit den Werkzeugen
   «lesen» und «suchen») und schlägt Änderungen vor. Der Inhaber sieht vorher und
   nachher, wählt aus und übernimmt. Gespeichert wird erst mit «Speichern»,
   online kommt nichts.

   «An Claude»: Grössere Aufträge (Fotos, Gestaltung, neue Funktionen, online
   stellen) gehen als Kommentar an Claude im Chat (Fähigkeit «comments») und
   stehen im Speicher unter auftraege/<id>:
     { text, status: offen | in Arbeit | erledigt, erstellt, antwort, anClaude, thread }
   Claude trägt dort Status und Antwort ein, das Programm zeigt sie an.

   Nur im Programm, nie auf dem Server (werkzeuge/programm/bauen.py).
   ========================================================================== */
(function (W, D) {
  'use strict';
  var B = W.ADERA_BACKEND, A = W.AderaSpeicher;
  if (!B || !A) return;

  var AUF = 'auftraege';
  var MAX_ERG = 12000;        /* Zeichen pro Werkzeug-Antwort (erlaubt sind 32 KB) */
  var GEFAHR = /^\s*(javascript|data|vbscript|file):/i;
  var DATEI = /^\s*(assets\/|\/_blob\/)/;
  var SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
  var MAIL = { haustechnik: 'info@aderapartner.ch', immobilien: 'info@aderaimmobilien.ch' };

  function z(n, l) { n = String(n); while (n.length < (l || 2)) n = '0' + n; return n; }
  function stempel(d) {
    return d.getUTCFullYear() + z(d.getUTCMonth() + 1) + z(d.getUTCDate()) + '-' + z(d.getUTCHours()) + z(d.getUTCMinutes()) + z(d.getUTCSeconds());
  }
  function anzeige(iso) {
    var d = new Date(iso);
    return isNaN(d) ? '' : z(d.getDate()) + '.' + z(d.getMonth() + 1) + '.' + d.getFullYear() + ' ' + z(d.getHours()) + ':' + z(d.getMinutes());
  }
  function typ(v) { return v === null || v === undefined ? 'leer' : Array.isArray(v) ? 'liste' : typeof v; }
  function kurz(s, n) { s = String(s == null ? '' : s); return s.length > n ? s.slice(0, n - 1) + '…' : s; }
  function teile(p) { return String(p == null ? '' : p).split('.').filter(function (x) { return x !== ''; }); }

  /* Wert an einem Pfad auflösen: { eltern, k, wert } oder { fehlt: true } am letzten Schlüssel, sonst null */
  function aufloesen(root, t) {
    var eltern = null, k = null, v = root;
    if (!t.length) return { eltern: null, k: null, wert: root };
    for (var i = 0; i < t.length; i++) {
      if (v == null || typeof v !== 'object') return null;
      eltern = v; k = t[i];
      if (Array.isArray(v)) {
        if (!/^\d+$/.test(k)) return null;
        k = +k;
        if (k >= v.length) return i === t.length - 1 ? { eltern: v, k: k, fehlt: true } : null;
      } else if (!Object.prototype.hasOwnProperty.call(v, k)) {
        return i === t.length - 1 ? { eltern: v, k: k, fehlt: true } : null;
      }
      v = v[k];
    }
    return { eltern: eltern, k: k, wert: v };
  }

  /* Wortweiser Vergleich (vorher → nachher) */
  function tok(s) { return String(s).match(/\s+|[^\s]+/g) || []; }
  function wortDiff(a, b) {
    var x = tok(a), y = tok(b), n = x.length, m = y.length, i, j;
    if (!n || !m || n * m > 300000) return null;
    var dp = [];
    for (i = 0; i <= n; i++) dp.push(new Uint16Array(m + 1));
    for (i = n - 1; i >= 0; i--) for (j = m - 1; j >= 0; j--) dp[i][j] = x[i] === y[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    var alt = [], neu = [];
    i = 0; j = 0;
    while (i < n && j < m) {
      if (x[i] === y[j]) { alt.push([0, x[i]]); neu.push([0, y[j]]); i++; j++; }
      else if (dp[i + 1][j] >= dp[i][j + 1]) alt.push([1, x[i++]]);
      else neu.push([1, y[j++]]);
    }
    while (i < n) alt.push([1, x[i++]]);
    while (j < m) neu.push([1, y[j++]]);
    return { alt: alt, neu: neu };
  }

  B.assistent = function (api) {
    var h = api.h;
    var sample = null, comments = null, db = null;
    var kann = { werkzeuge: false, max: 262144 };
    var laeuft = null, fertig = null;
    var auftraege = [], auftragsListen = [];

    var bErledigen = api.btn('Erledigen', function () { erledigen(); }, 'btn--sm', 'spark');
    bErledigen.hidden = true;
    bErledigen.title = 'Claude ändert die Inhalte hier im Programm. Du schaust es an und übernimmst es.';
    var bClaude = api.btn('An Claude', function () { anClaudeAnsicht(api.text()); }, 'btn--sm btn--ghost', 'send');
    bClaude.title = 'Grösserer Auftrag an Claude im Chat: neue Fotos, Gestaltung, neue Funktionen, online stellen.';
    var nOffen = h('span', { class: 'chk-n', hidden: true });
    bClaude.appendChild(nOffen);

    A.dienst('sample').then(function (s) {
      sample = s || null;
      bErledigen.hidden = !sample;
      if (sample && sample.limits) {
        sample.limits().then(function (l) {
          kann.werkzeuge = !!(l && l.tools);
          if (l && l.maxPromptBytes) kann.max = l.maxPromptBytes;
        }, function () {});
      }
    });
    A.dienst('comments').then(function (c) { comments = c || null; });
    A.dienst('db').then(function (d) {
      db = d || null;
      if (!db) return;
      db.collection(AUF).onSnapshot(function (q) {
        auftraege = q.docs.filter(function (s) { return s.exists; }).map(function (s) {
          var x = s.data() || {};
          return { id: s.id, text: String(x.text || ''), status: String(x.status || 'offen'), erstellt: String(x.erstellt || ''),
            antwort: String(x.antwort || ''), anClaude: !!x.anClaude, erledigt: String(x.erledigt || '') };
        }).sort(function (a, b) { return a.erstellt < b.erstellt ? 1 : -1; });
        var offen = auftraege.filter(function (a) { return a.status !== 'erledigt'; }).length;
        nOffen.hidden = !offen;
        nOffen.textContent = String(offen);
        nOffen.title = offen + ' Aufträge bei Claude noch offen';
        auftragsListen = auftragsListen.filter(function (f) { return f.isConnected; });
        auftragsListen.forEach(function (f) { listeZeichnen(f); });
      }, function () { /* ohne Liste */ });
    });

    /* ---------------- Was Claude über die Inhalte weiss ---------------- */
    function ort(p) {
      var b = p ? api.bereichVon(p) : null;
      if (!b) return p || 'ganzer Inhalt';
      var t = [];
      if (b.firma) t.push(api.kurz[b.firma]);
      else if (b.gruppe && b.gruppe !== b.bereich) t.push(b.gruppe);
      t.push(b.bereich);
      if (b.eintrag) t.push(b.eintrag);
      if (b.genau) { if (b.feld && b.feld !== b.eintrag && b.feld !== b.bereich) t.push(b.feld); }
      else { var rest = p.slice(b.pfad.length + 1); if (rest) t.push(rest); }
      return t.join(' › ');
    }
    function inhaltsverzeichnis() {
      var pro = {}, reihe = [];
      api.verzeichnis().forEach(function (f) {
        if (!pro[f.sec]) {
          pro[f.sec] = { titel: (f.firma ? api.kurz[f.firma] + ' › ' : (f.gruppe !== f.bereich ? f.gruppe + ' › ' : '')) + f.bereich, w: [] };
          reihe.push(f.sec);
        }
        var w = teile(f.pfad).slice(0, 2).join('.');
        if (pro[f.sec].w.indexOf(w) < 0) pro[f.sec].w.push(w);
      });
      return reihe.map(function (id) {
        var w = pro[id].w;
        return '- ' + pro[id].titel + ': ' + w.slice(0, 8).join(', ') + (w.length > 8 ? ', …' : '');
      }).join('\n');
    }
    function uebersicht(v) {
      if (Array.isArray(v)) {
        return { liste: v.length + ' Einträge', eintraege: v.slice(0, 60).map(function (x, i) {
          if (x && typeof x === 'object') return i + ': ' + kurz(x.titel || x.name || x.slug || x.label || x.text || Object.keys(x).join(', '), 80);
          return i + ': ' + kurz(x, 80);
        }) };
      }
      var o = {};
      Object.keys(v).forEach(function (k) {
        var x = v[k];
        o[k] = typeof x === 'string' ? kurz(x, 100) : Array.isArray(x) ? 'Liste mit ' + x.length + ' Einträgen' : x && typeof x === 'object' ? 'Objekt mit ' + Object.keys(x).length + ' Feldern: ' + kurz(Object.keys(x).join(', '), 120) : x;
      });
      return o;
    }
    function lesen(p) {
      var c = api.inhalt(), r = aufloesen(c, teile(p));
      if (!r || r.fehlt) throw new Error('Diesen Pfad gibt es nicht: ' + p + '. Erst den Pfad darüber lesen.');
      var v = r.wert, felder = {}, n = 0;
      if (p) {
        api.verzeichnis().forEach(function (f) {
          if (n >= 150 || (f.pfad !== p && f.pfad.indexOf(p + '.') !== 0)) return;
          var rest = f.pfad === p ? '.' : f.pfad.slice(p.length + 1);
          if (!felder[rest]) { felder[rest] = f.feld; n++; }
        });
      }
      var out = { pfad: p, bereich: ort(p), felder: felder };
      if (v && typeof v === 'object' && JSON.stringify(v).length > MAX_ERG) { out.gekuerzt = 'Zu gross, hier nur die Übersicht. Genauer lesen, z.B. ' + (p ? p + '.' : '') + Object.keys(v)[0]; out.uebersicht = uebersicht(v); }
      else out.wert = v;
      return out;
    }
    function suchenAlles(t) {
      var hits = [], seen = {}, q = String(t || '').toLowerCase().replace(/ß/g, 'ss').trim();
      if (!q) return [];
      api.suchen(t, 15).forEach(function (x) {
        if (seen[x.pfad]) return;
        seen[x.pfad] = 1;
        hits.push({ pfad: x.pfad, bereich: ort(x.pfad), feld: x.feld, wert: kurz(x.wert, 160) });
      });
      (function walk(v, pf) {
        if (hits.length >= 25) return;
        if (typeof v === 'string') {
          var i = v.toLowerCase().replace(/ß/g, 'ss').indexOf(q);
          if (i >= 0 && !seen[pf]) { seen[pf] = 1; hits.push({ pfad: pf, bereich: ort(pf), wert: kurz(v.slice(Math.max(0, i - 50)), 160) }); }
        } else if (v && typeof v === 'object') {
          Object.keys(v).forEach(function (k) { walk(v[k], pf ? pf + '.' + k : k); });
        }
      })(api.inhalt(), '');
      return hits;
    }

    function prompt(text) {
      var akt = api.aktuell();
      var treffer = api.suchen(text, 12).map(function (x) { return '- ' + x.pfad + ' (' + ort(x.pfad) + ')' + (x.wert ? ': «' + kurz(x.wert, 120) + '»' : ''); });
      var teil = [
        'Du arbeitest im Programm «Adera Website bearbeiten». Damit ändert der Inhaber die Inhalte von zwei Websites. Die Inhalte sind ein JSON-Objekt. Du änderst nur dieses JSON, nie Gestaltung oder Code.',
        '',
        'Firmen, nie vermischen:',
        '- haustechnik = Adera Partner GmbH: Heizung, Lüftung, Sanitär, Planung, Service. E-Mail info@aderapartner.ch',
        '- immobilien = Adera Immobilien AG: Immobilien. E-Mail info@aderaimmobilien.ch',
        '- Beide: Industriestrasse 107, 8957 Spreitenbach, Telefon 056 402 10 00.',
        '- start = Startseite mit beiden Firmen. rechtliches = Impressum und Datenschutz.',
        '',
        'Regeln für Texte:',
        '- Deutsch, wie es in der Schweiz geschrieben wird: ss statt ß, Anführungszeichen «», kein Schweizerdeutsch.',
        '- Sachlich, kurz und klar. Keine Floskeln, keine Werbesprache, keine Ausrufezeichen. Die Website spricht die Leser mit «Sie» an.',
        '- Nur ändern, was verlangt ist. Andere Texte nicht umschreiben. Die Wortwahl des Inhabers übernehmen.',
        '- Nichts erfinden: keine Zahlen, Preise, Termine, Kundenstimmen, Namen, Zertifikate oder Versprechen. Fehlt eine Angabe, nichts dazu ändern und in «antwort» kurz nachfragen.',
        '- Keine Personen nennen, keine Ansprechpersonen und keine Funktionen wie Präsident oder Verwaltungsrat.',
        '- Keine fremden Firmen, Hersteller oder Marken nennen.',
        '- Bei den Zahlen von Immobilien bleibt der Satz zur Familie stehen.',
        '- Bilder und Dateien: nur Pfade, die schon im Inhalt vorkommen. Neue Fotos lädt der Inhaber selbst hoch. Bilder von KI tragen den Hinweis «Visualisierung».',
        '- Einen Bereich ausblenden: "aktiv": false setzen, nicht löschen.',
        '- Unterseiten (seiten): «kurz» höchstens 155 Zeichen, «slug» nur Kleinbuchstaben, Zahlen und Bindestriche.',
        '',
        'Was hier nicht geht und du nicht versuchen sollst: Fotos oder Filme bearbeiten, Gestaltung, Farben oder Schriften neu machen, neue Arten von Abschnitten, Code, Formulare technisch ändern, online stellen. Dann keine Änderungen, sondern in «auftrag» in zwei bis vier Sätzen beschreiben, was Claude im Chat machen soll.',
        '',
        'Pfade: Schlüssel mit Punkten getrennt, Zahlen für Listen (ab 0), z.B. haustechnik.leistungen.liste.2.text. Alle Pfade beziehen sich auf den Stand vor deinen Änderungen.',
        kann.werkzeuge
          ? 'Werkzeuge: «lesen» (Inhalt an einem Pfad, mit den Namen der Felder im Programm) und «suchen» (Text in allen Inhalten). Lies jede Stelle, bevor du sie änderst. Für einen neuen Listeneintrag einen bestehenden Eintrag lesen und die gleichen Felder verwenden. Lies nur, was du brauchst.'
          : 'Der ganze Inhalt steht unten. Für einen neuen Listeneintrag die Felder eines bestehenden Eintrags verwenden.',
        '',
        'Antworte am Schluss nur mit einem JSON-Objekt:',
        '{"antwort": "kurz, Du-Form, was du änderst oder was fehlt",',
        ' "aenderungen": [',
        '   {"art": "setzen", "pfad": "…", "wert": <neuer Wert>, "grund": "kurz"},',
        '   {"art": "einfuegen", "pfad": "<Pfad der Liste>", "index": <Position, weglassen = ans Ende>, "wert": <neuer Eintrag>, "grund": "…"},',
        '   {"art": "entfernen", "pfad": "<Pfad der Liste>.<Nummer>", "grund": "…"},',
        '   {"art": "verschieben", "pfad": "<Pfad der Liste>.<Nummer>", "nach": <neue Position>, "grund": "…"}',
        ' ],',
        ' "auftrag": ""}',
        '«wert» hat den gleichen Typ wie der alte Wert (Text bleibt Text, Liste bleibt Liste, Schalter true/false). «auftrag» bleibt leer, ausser etwas geht hier nicht.',
        '',
        'Bereiche im Programm und ihre Pfade:',
        inhaltsverzeichnis(),
        ''
      ];
      if (akt) teil.push('Der Inhaber hat gerade den Bereich «' + (akt.firma ? api.kurz[akt.firma] + ' › ' : '') + akt.label + '» offen.');
      if (treffer.length) teil.push('Stellen, die zu Wörtern aus dem Auftrag passen:\n' + treffer.join('\n'));
      var kopf = teil.join('\n'), auftrag = '\nAuftrag des Inhabers:\n«' + text + '»';
      if (kann.werkzeuge) return kopf + auftrag;
      /* ohne Werkzeuge: den Inhalt mitschicken (nur die Teile, die passen, wenn alles zu gross ist) */
      var c = api.inhalt(), json = JSON.stringify(c), platz = kann.max - 24000 - kopf.length * 2;
      if (json.length > platz) {
        var teilC = {}, wurzeln = {};
        api.suchen(text, 20).forEach(function (x) { var t = teile(x.pfad); wurzeln[t.slice(0, 2).join('.')] = 1; });
        if (akt && akt.firma) wurzeln[akt.firma + '.firma'] = 1;
        Object.keys(wurzeln).forEach(function (w) { var t = teile(w), r = aufloesen(c, t); if (r && !r.fehlt) { (teilC[t[0]] = teilC[t[0]] || {})[t[1]] = r.wert; } });
        json = JSON.stringify(teilC).slice(0, platz);
        return kopf + '\nInhalt (Auszug, nur passende Bereiche):\n' + json + auftrag;
      }
      return kopf + '\nInhalt (JSON):\n' + json + auftrag;
    }
    function werkzeuge(log) {
      return [{
        name: 'lesen',
        description: 'Liest den aktuellen Inhalt an einem Pfad. Gibt zurück: pfad, bereich (Name im Programm), felder (Unterpfad → Name des Feldes im Programm) und wert. Ist der Wert zu gross, kommt eine Übersicht: dann einen genaueren Pfad lesen.',
        inputSchema: { type: 'object', properties: { pfad: { type: 'string', description: 'z.B. haustechnik.firma, haustechnik.leistungen.liste.2 oder immobilien.seiten' } }, required: ['pfad'] },
        execute: function (inp) { var p = String(inp && inp.pfad != null ? inp.pfad : '').trim(); log('Liest ' + ort(p)); return lesen(p); }
      }, {
        name: 'suchen',
        description: 'Sucht Wörter oder Zahlen in allen Inhalten und in den Namen der Felder im Programm. Gibt höchstens 25 Treffer mit pfad, bereich, feld und Ausschnitt zurück.',
        inputSchema: { type: 'object', properties: { text: { type: 'string' } }, required: ['text'] },
        execute: function (inp) { var t = String(inp && inp.text || '').trim(); log('Sucht «' + kurz(t, 40) + '»'); return suchenAlles(t); }
      }];
    }

    /* ---------------- Vorschläge prüfen und anwenden ---------------- */
    function dateienImInhalt(c) {
      var s = {};
      (function walk(v) {
        if (typeof v === 'string') { if (DATEI.test(v)) s[v.trim()] = 1; }
        else if (v && typeof v === 'object') Object.keys(v).forEach(function (k) { walk(v[k]); });
      })(c);
      return s;
    }
    /* neue Werte prüfen: Dateien nur, wenn es sie schon gibt; keine gefährlichen Links; Firmen nicht vermischen */
    function wertePruefen(v, firma, bekannt, warn, schluessel) {
      if (typeof v === 'string') {
        if (GEFAHR.test(v)) throw new Error('Dieser Link ist nicht erlaubt.');
        if (DATEI.test(v) && !bekannt[v.trim()]) throw new Error('Datei «' + kurz(v, 60) + '» gibt es nicht. Neue Bilder bitte im Bereich selber hochladen.');
        if (firma && MAIL[firma === 'haustechnik' ? 'immobilien' : 'haustechnik'] && v.indexOf(MAIL[firma === 'haustechnik' ? 'immobilien' : 'haustechnik']) >= 0) throw new Error('E-Mail der anderen Firma. Die zwei Firmen bitte nicht vermischen.');
        if (schluessel === 'slug' && v && !SLUG.test(v)) throw new Error('Adresse nur mit Kleinbuchstaben, Zahlen und Bindestrichen.');
        if (schluessel === 'kurz' && v.length > 155) warn.push('Kurztext hat ' + v.length + ' Zeichen, für Google sind höchstens 155 gut.');
        if (/ß/.test(v)) warn.push('«ß» wird zu «ss».');
        return v.replace(/ß/g, 'ss');
      }
      if (Array.isArray(v)) return v.map(function (x) { return wertePruefen(x, firma, bekannt, warn, schluessel); });
      if (v && typeof v === 'object') {
        var o = {};
        Object.keys(v).forEach(function (k) {
          if (!/^[A-Za-z_][\w-]{0,40}$/.test(k)) throw new Error('Ungültiger Feldname «' + kurz(k, 30) + '».');
          o[k] = wertePruefen(v[k], firma, bekannt, warn, k);
        });
        return o;
      }
      if (typeof v === 'number' && !isFinite(v)) throw new Error('Ungültige Zahl.');
      return v;
    }
    function pruefen(ops, c) {
      var bekannt = dateienImInhalt(c);
      return (Array.isArray(ops) ? ops : []).slice(0, 60).map(function (op, nr) {
        var it = { nr: nr, art: String(op && op.art || ''), pfad: String(op && op.pfad || '').trim(), grund: String(op && op.grund || ''), ok: false, fehler: '', warn: [] };
        it.wo = ort(it.pfad);
        try {
          var t = teile(it.pfad), r = aufloesen(c, t), firma = t[0] === 'haustechnik' || t[0] === 'immobilien' ? t[0] : '';
          if (!t.length || !r) throw new Error('Diese Stelle gibt es nicht.');
          if (['stand'].indexOf(t[0]) >= 0) throw new Error('Dieses Feld setzt das Programm selbst.');
          if (it.art === 'setzen') {
            if (r.fehlt && Array.isArray(r.eltern)) throw new Error('Diesen Listeneintrag gibt es nicht.');
            if (!('wert' in Object(op))) throw new Error('Neuer Wert fehlt.');
            var alt = r.fehlt ? undefined : r.wert, neu = op.wert;
            if (alt !== undefined && alt !== null && neu !== null && typ(alt) !== typ(neu)) throw new Error('Falscher Typ: vorher ' + typ(alt) + ', neu ' + typ(neu) + '.');
            if (r.fehlt && (neu === null || typeof neu === 'object')) throw new Error('Neue Felder nur mit Text, Zahl oder Schalter.');
            it.alt = alt;
            it.neu = wertePruefen(neu, firma, bekannt, it.warn, typeof r.k === 'string' ? r.k : '');
            if (JSON.stringify(it.alt) === JSON.stringify(it.neu)) throw new Error('Keine Änderung.');
          } else if (it.art === 'einfuegen') {
            if (r.fehlt || !Array.isArray(r.wert)) throw new Error('Hier ist keine Liste.');
            var a = r.wert, idx = op.index == null || op.index === '' ? a.length : Math.round(+op.index);
            if (!(idx >= 0 && idx <= a.length)) throw new Error('Position ' + op.index + ' gibt es nicht.');
            if (a.length && typ(a[0]) !== typ(op.wert)) throw new Error('Der neue Eintrag passt nicht zur Liste.');
            if (op.wert == null) throw new Error('Neuer Eintrag fehlt.');
            it.index = idx;
            it.neu = wertePruefen(op.wert, firma, bekannt, it.warn, '');
            if (a.length && a[0] && typeof a[0] === 'object' && it.neu && typeof it.neu === 'object') {
              var fremd = Object.keys(it.neu).filter(function (k) { return !a.some(function (x) { return x && Object.prototype.hasOwnProperty.call(x, k); }); });
              if (fremd.length) it.warn.push('Felder, die es in der Liste sonst nicht gibt: ' + fremd.join(', ') + '.');
            }
          } else if (it.art === 'entfernen') {
            if (r.fehlt || !Array.isArray(r.eltern)) throw new Error('Das ist kein Listeneintrag.');
            it.alt = r.wert;
          } else if (it.art === 'verschieben') {
            if (r.fehlt || !Array.isArray(r.eltern)) throw new Error('Das ist kein Listeneintrag.');
            var nach = Math.round(+op.nach);
            if (!(nach >= 0 && nach < r.eltern.length)) throw new Error('Position ' + op.nach + ' gibt es nicht.');
            if (nach === r.k) throw new Error('Steht schon dort.');
            it.alt = r.wert; it.von = r.k; it.nach = nach;
          } else {
            throw new Error('Unbekannte Art «' + kurz(it.art, 20) + '».');
          }
          it.ok = true;
        } catch (e) {
          it.fehler = e && e.message ? e.message : 'Geht nicht.';
        }
        return it;
      });
    }
    /* Alle Pfade gelten für den Stand vorher: zuerst auflösen, dann setzen, entfernen, einfügen, verschieben */
    function anwenden(items, c) {
      var ziele = items.map(function (it) {
        var r = aufloesen(c, teile(it.pfad));
        if (!r) return null;
        if (it.art === 'einfuegen') return { liste: r.wert, anker: it.index < r.wert.length ? r.wert[it.index] : null };
        return { eltern: r.eltern, k: r.k, elem: Array.isArray(r.eltern) ? r.eltern[r.k] : undefined };
      });
      var fehler = 0;
      function je(art, fn) { items.forEach(function (it, i) { if (it.art === art && ziele[i]) { if (fn(it, ziele[i]) === false) fehler++; } else if (it.art === art) fehler++; }); }
      je('setzen', function (it, z0) {
        if (Array.isArray(z0.eltern)) { var i = z0.eltern.indexOf(z0.elem); if (i < 0) return false; z0.eltern[i] = JSON.parse(JSON.stringify(it.neu)); }
        else z0.eltern[z0.k] = JSON.parse(JSON.stringify(it.neu));
      });
      je('entfernen', function (it, z0) { var i = z0.eltern.indexOf(z0.elem); if (i < 0) return false; z0.eltern.splice(i, 1); });
      je('einfuegen', function (it, z0) {
        var i = z0.anker == null ? z0.liste.length : z0.liste.indexOf(z0.anker);
        z0.liste.splice(i < 0 ? z0.liste.length : i, 0, JSON.parse(JSON.stringify(it.neu)));
      });
      je('verschieben', function (it, z0) {
        var i = z0.eltern.indexOf(z0.elem); if (i < 0) return false;
        z0.eltern.splice(i, 1);
        z0.eltern.splice(Math.min(it.nach, z0.eltern.length), 0, z0.elem);
      });
      return { inhalt: c, fehler: fehler };
    }

    /* ---------------- Anzeige ---------------- */
    function wertAnzeige(v) {
      if (typeof v === 'string') return v;
      if (typeof v === 'boolean') return v ? 'an (wird gezeigt)' : 'aus (wird nicht gezeigt)';
      if (typeof v === 'number') return String(v);
      if (v == null) return '(leer)';
      if (Array.isArray(v)) return v.every(function (x) { return typeof x !== 'object'; }) ? v.join('\n') : v.length + ' Einträge';
      return Object.keys(v).filter(function (k) { return typeof v[k] === 'string' && v[k]; }).slice(0, 10).map(function (k) { return k + ': ' + kurz(v[k], 160); }).join('\n') || '(Eintrag)';
    }
    function diffBox(alt, neu) {
      var a = wertAnzeige(alt), n = wertAnzeige(neu), d = typeof alt === 'string' && typeof neu === 'string' ? wortDiff(a, n) : null;
      var ea = h('div', { class: 'aend__alt' }), en = h('div', { class: 'aend__neu' });
      if (d) {
        d.alt.forEach(function (x) { ea.appendChild(x[0] ? h('del', { text: x[1] }) : D.createTextNode(x[1])); });
        d.neu.forEach(function (x) { en.appendChild(x[0] ? h('ins', { text: x[1] }) : D.createTextNode(x[1])); });
      } else { ea.textContent = a || '(leer)'; en.textContent = n || '(leer)'; }
      return [ea, en];
    }
    function titelVon(it) {
      if (it.art === 'setzen') return it.wo;
      if (it.art === 'einfuegen') { var n = it.neu && typeof it.neu === 'object' ? (it.neu.titel || it.neu.name || it.neu.slug || '') : it.neu; return 'Neu in ' + it.wo + (n ? ': «' + kurz(n, 60) + '»' : ''); }
      if (it.art === 'entfernen') return 'Entfernen: ' + it.wo;
      if (it.art === 'verschieben') return 'Verschieben: ' + it.wo + ' an Stelle ' + (it.nach + 1);
      return it.wo;
    }
    function aenderungKarte(it, gewaehlt) {
      var cb = h('input', { type: 'checkbox', 'aria-label': 'Diese Änderung übernehmen' });
      cb.checked = it.ok;
      cb.disabled = !it.ok;
      cb.addEventListener('change', function () { gewaehlt[it.nr] = cb.checked; });
      gewaehlt[it.nr] = it.ok;
      var ansehen = it.ok && it.art !== 'einfuegen' ? api.btn('Ansehen', function () { api.zuPfad(it.pfad); }, 'btn--sm btn--ghost') : null;
      var kopf = h('label', { class: 'aend__k' }, [cb, h('span', { class: 'aend__wo' }, [titelVon(it), h('small', { text: it.ok ? it.grund : 'Geht nicht: ' + it.fehler })]), ansehen]);
      var karte = h('div', { class: 'aend' + (it.ok ? '' : ' aend--fehler') }, [kopf]);
      if (it.ok) {
        if (it.art === 'setzen') karte.appendChild(h('div', { class: 'aend__diff' }, diffBox(it.alt, it.neu)));
        else if (it.art === 'einfuegen') karte.appendChild(h('div', { class: 'aend__diff' }, h('div', { class: 'aend__neu', text: wertAnzeige(it.neu) })));
        else if (it.art === 'entfernen') karte.appendChild(h('div', { class: 'aend__diff' }, h('div', { class: 'aend__alt', text: wertAnzeige(it.alt) })));
        if (it.warn.length) karte.appendChild(h('p', { class: 'aend__warn', text: it.warn.join(' ') }));
      }
      return karte;
    }
    function status(text, dreht) {
      return h('div', { class: 'auf__status' }, [dreht ? h('span', { class: 'auf__spin', 'aria-hidden': 'true' }) : null, h('span', { text: text })]);
    }
    var FEHLER = {
      not_granted: 'Claude ist für dieses Programm nicht freigegeben. Du kannst den Auftrag an Claude im Chat schicken.',
      sampling_disabled: 'Claude ist für dein Konto hier nicht verfügbar. Du kannst den Auftrag an Claude im Chat schicken.',
      not_declared: 'Claude ist im Programm gerade nicht eingeschaltet. Bitte Claude im Chat Bescheid geben.',
      capability_disabled: 'Claude geht in dieser Ansicht nicht. Bitte das Programm in Claude öffnen.',
      capability_removed: 'Claude geht in dieser Ansicht nicht. Bitte die Claude-App aktualisieren.',
      rate_limited: 'Gerade zu viele Anfragen, oder dein Claude-Kontingent ist aufgebraucht. Bitte später nochmals versuchen.',
      session_expired: 'Du bist bei Claude abgemeldet. Bitte neu anmelden und nochmals versuchen.',
      prompt_too_large: 'Der Auftrag ist zu gross. Bitte kürzer oder in mehreren Teilen.',
      refused: 'Claude hat diesen Auftrag abgelehnt. Bitte anders formulieren.',
      empty_completion: 'Claude hat nichts geliefert. Bitte den Auftrag einfacher formulieren.',
      invalid_json: 'Claude hat keine brauchbare Antwort geliefert. Bitte nochmals versuchen.',
      tools_unavailable: 'Claude kann hier nicht selber in den Inhalten nachschauen. «Nochmals» schickt die Inhalte direkt mit.',
      cancelled: 'Abgebrochen.'
    };
    /* Bei diesen Fehlern bleibt «Erledigen» in dieser Ansicht aus (nie automatisch nochmals fragen) */
    var AUS = { not_granted: 1, sampling_disabled: 1, not_declared: 1, capability_disabled: 1, capability_removed: 1 };

    /* ---------------- «Erledigen» ---------------- */
    function erledigen(textArg) {
      var text = String(textArg != null ? textArg : api.text()).trim();
      if (!text) { api.toast('Schreib zuerst oben, was du brauchst.'); return; }
      if (!sample) { anClaudeAnsicht(text); return; }
      if (laeuft) { api.toast('Claude arbeitet noch am letzten Auftrag.'); return; }
      var box = api.panel('Auftrag an Claude', 'Claude ändert hier nur die Inhalte. Du schaust es an und übernimmst es. Online kommt nichts.');
      var log = h('ul', { class: 'auf__log' });
      var zeile = h('div', { class: 'auf__zeile' }, [status('Claude liest die Inhalte …', true)]);
      var ctl = laeuft = new AbortController();
      zeile.appendChild(api.btn('Stopp', function () { ctl.abort(); }, 'btn--sm btn--ghost'));
      /* Runde 42: dauert es lange, sagt ein Satz, was man tun kann (kein Abbruch von selbst, Claude kann noch fertig werden) */
      setTimeout(function () {
        if (laeuft !== ctl || !box.isConnected) return;
        box.insertBefore(h('p', { class: 'auf__klein', text: 'Das dauert länger als üblich. Warten oder mit «Stopp» abbrechen; der Auftrag bleibt oben im Feld stehen.' }), log);
      }, 90000);
      box.appendChild(h('div', { class: 'auf__frage', text: text }));
      box.appendChild(zeile);
      box.appendChild(log);
      var schritte = 0;
      function logZeile(t) {
        schritte++;
        log.appendChild(h('li', { text: t }));
        zeile.firstChild.lastChild.textContent = 'Claude arbeitet … (' + schritte + ' Schritte)';
      }
      var opt = { signal: ctl.signal, modelTier: 'default' };
      if (kann.werkzeuge) opt.tools = werkzeuge(logZeile);
      else opt.cache = false;
      var p;
      try { p = sample.json(prompt(text), opt); } catch (e) { p = Promise.reject(e); }
      p.then(function (r) {
        laeuft = null;
        fertig = { text: text, r: r };
        if (box.isConnected) ergebnis(box, text, r);
        else api.toast('Claude ist fertig mit deinem Auftrag.', { action: 'Ansehen', onAction: function () { ergebnis(api.panel('Auftrag an Claude'), text, r); }, ms: 20000 });
      }, function (e) {
        laeuft = null;
        var code = e && e.code;
        if (code === 'tools_unavailable') kann.werkzeuge = false;
        if (AUS[code]) { sample = null; bErledigen.hidden = true; }
        if (!box.isConnected) { if (code !== 'cancelled') api.toast(FEHLER[code] || 'Claude ist gerade nicht erreichbar. Bitte nochmals versuchen.', { err: true }); return; }
        zeile.textContent = '';
        box.appendChild(h('div', { class: 'msg ' + (code === 'cancelled' ? 'msg--info' : 'msg--err'), text: FEHLER[code] || 'Claude ist gerade nicht erreichbar. Bitte nochmals versuchen.', title: code ? 'Code: ' + code : null }));
        box.appendChild(h('div', { class: 'auf__btns' }, [
          code === 'cancelled' || code === 'invalid_json' || code === 'upstream_error' || code === 'tools_unavailable' || !FEHLER[code] ? api.btn('Nochmals', function () { erledigen(text); }, 'btn--sm', 'spark') : null,
          api.btn('An Claude im Chat schicken', function () { anClaudeAnsicht(text); }, 'btn--sm btn--ghost', 'send')]));
      });
    }

    function ergebnis(box, text, r) {
      box.textContent = '';
      box.appendChild(h('div', { class: 'auf__frage', text: text }));
      r = r && typeof r === 'object' ? r : {};
      var antwort = String(r.antwort || '').trim(), auftrag = String(r.auftrag || '').trim();
      var c = api.kopie(), items = pruefen(r.aenderungen, c), gewaehlt = {};
      var gut = items.filter(function (x) { return x.ok; }).length;
      if (antwort) box.appendChild(h('p', { class: 'auf__antwort', text: antwort }));
      if (items.length) {
        box.appendChild(h('h2', { class: 'grp__t', text: gut === 1 ? '1 Änderung' : gut + ' Änderungen' + (items.length > gut ? ' (' + (items.length - gut) + ' gehen nicht)' : '') }));
        var karten = h('div');
        items.forEach(function (it) { karten.appendChild(aenderungKarte(it, gewaehlt)); });
        box.appendChild(karten);
        var knoepfe = h('div', { class: 'auf__btns' });
        if (gut) {
          knoepfe.appendChild(api.btn('Übernehmen', function () {
            var wahl = items.filter(function (it) { return it.ok && gewaehlt[it.nr]; });
            if (!wahl.length) { api.toast('Keine Änderung ausgewählt.'); return; }
            var frisch = api.kopie(), neu = pruefen(wahl.map(function (it) {
              return { art: it.art, pfad: it.pfad, wert: it.art === 'setzen' || it.art === 'einfuegen' ? it.neu : undefined, index: it.index, nach: it.nach, grund: it.grund };
            }), frisch).filter(function (it) { return it.ok; });
            var res = anwenden(neu, frisch);
            var zurueck = api.uebernehmen(res.inhalt);
            var n = neu.length - res.fehler;
            api.leeren();
            uebernommen(box, n, zurueck, wahl[0] && wahl[0].pfad);
          }, '', 'check'));
          knoepfe.appendChild(api.btn('Verwerfen', function () { api.panel('Auftrag an Claude').appendChild(h('p', { class: 'auf__klein', text: 'Verworfen. Es wurde nichts geändert.' })); }, 'btn--ghost'));
        }
        box.appendChild(knoepfe);
      } else if (!auftrag) {
        box.appendChild(h('p', { class: 'auf__klein', text: 'Claude schlägt keine Änderung vor.' }));
      }
      if (auftrag || !gut) {
        var weiter = h('div', { class: 'auf__weiter' }, [
          h('h2', { text: auftrag ? 'Das geht nur mit Claude im Chat' : 'Grösserer Auftrag?' }),
          auftrag ? h('p', { text: auftrag }) : h('p', { class: 'auf__klein', text: 'Neue Fotos, Gestaltung, neue Funktionen oder online stellen macht Claude im Chat.' }),
          h('div', { class: 'auf__btns' }, api.btn('An Claude im Chat schicken', function () { anClaudeAnsicht(text, auftrag); }, 'btn--sm' + (auftrag ? '' : ' btn--ghost'), 'send'))]);
        box.appendChild(weiter);
      }
    }
    function uebernommen(box, n, zurueck, pfad) {
      box.textContent = '';
      box.appendChild(h('div', { class: 'msg msg--info', text: (n === 1 ? '1 Änderung übernommen.' : n + ' Änderungen übernommen.') + ' Rechts in der Vorschau anschauen. Gespeichert ist es erst mit «Speichern».' }));
      var bSpeichern = api.btn('Speichern', function () { api.speichern(); bSpeichern.disabled = true; }, '', 'save');
      box.appendChild(h('div', { class: 'auf__btns' }, [
        bSpeichern,
        api.btn('Rückgängig', function () { zurueck(); box.textContent = ''; box.appendChild(h('p', { class: 'auf__klein', text: 'Rückgängig gemacht. Die Inhalte sind wie vorher.' })); }, 'btn--ghost'),
        pfad ? api.btn('Zum Feld', function () { api.zuPfad(pfad); }, 'btn--ghost') : null]));
      if (pfad) api.vorschau(pfad);
    }

    /* ---------------- «An Claude» (Chat) ---------------- */
    function listeZeichnen(el) {
      el.textContent = '';
      if (!db) { el.appendChild(h('p', { class: 'auf__klein', text: 'Der Speicher ist hier nicht erreichbar.' })); return; }
      if (!auftraege.length) { el.appendChild(h('p', { class: 'auf__klein', text: 'Noch keine Aufträge.' })); return; }
      auftraege.slice(0, 15).forEach(function (a) {
        var st = a.status === 'erledigt' ? 'erledigt' : a.status === 'in Arbeit' ? 'arbeit' : '';
        el.appendChild(h('div', { class: 'auf__eintrag' }, [
          h('p', null, [h('span', { class: 'auf__st' + (st ? ' auf__st--' + st : ''), text: a.status === 'erledigt' ? 'Erledigt' : a.status === 'in Arbeit' ? 'In Arbeit' : 'Offen' }), kurz(a.text, 400)]),
          h('p', { class: 'auf__klein', text: anzeige(a.erstellt) + (a.anClaude ? ' · an Claude geschickt' : ' · im Programm gespeichert') + (a.erledigt ? ' · erledigt ' + anzeige(a.erledigt) : '') }),
          a.antwort ? h('p', { class: 'auf__antw', text: a.antwort }) : null]));
      });
    }
    function anClaudeAnsicht(text, vorschlag) {
      var box = api.panel('Auftrag an Claude im Chat', 'Für Grösseres: neue Fotos, Gestaltung, neue Funktionen, online stellen. Claude erledigt es im Chat und schreibt hier die Antwort hin.');
      var ta = h('textarea', { class: 'in in--area', rows: 6, 'aria-label': 'Dein Auftrag an Claude', placeholder: 'z.B. Die neuen Fotos vom Badumbau in Baden aus dem Ordner «Website Fotos» einbauen.' });
      ta.value = String(text || '').trim() + (vorschlag ? '\n\n' + vorschlag : '');
      var info = h('p', { class: 'fld__h', text: 'Wird geprüft …' });
      var weg = 'speicher';
      var senden = api.btn('An Claude schicken', function () { schicken(ta, senden, info, weg); }, '', 'send');
      box.appendChild(api.grp('Dein Auftrag', null, [ta, info, h('div', { class: 'auf__btns' }, [senden])]));
      var liste = h('div', { class: 'auf__liste' });
      auftragsListen.push(liste);
      listeZeichnen(liste);
      box.appendChild(api.grp('Deine Aufträge an Claude', 'Claude trägt hier ein, was erledigt ist. Die Antwort steht auch als Kommentar im Programm (oben rechts).', [liste]));
      setTimeout(function () { ta.focus(); }, 30);
      var cm = comments;
      (cm && cm.canSendToClaude ? cm.canSendToClaude().catch(function () { return 'off'; }) : Promise.resolve('off')).then(function (st) {
        if (st === 'available') { weg = 'claude'; info.textContent = 'Geht direkt an Claude im Chat. Claude antwortet als Kommentar und hier unten.'; }
        else if (!db) info.textContent = 'Der Speicher des Programms ist hier nicht erreichbar: Der Auftrag kann nicht gespeichert werden. Den Text kopieren und Claude im Chat schicken.';
        else if (st === 'no_session') info.textContent = 'Claude im Chat ist gerade nicht verbunden. Der Auftrag wird hier gespeichert. Sag Claude im Chat: «Aufträge im Programm erledigen».';
        else info.textContent = 'Der Auftrag wird hier gespeichert. Sag Claude im Chat: «Aufträge im Programm erledigen».';
      });
    }
    function schicken(ta, knopf, info, weg) {
      var text = ta.value.trim();
      if (!text) { api.toast('Schreib zuerst den Auftrag.'); ta.focus(); return; }
      if (text.length > 3500) { api.toast('Der Auftrag ist zu lang (höchstens 3500 Zeichen). Bitte kürzen oder aufteilen.', { err: true }); return; }
      knopf.disabled = true;
      var id = 'a-' + stempel(new Date());
      var eintrag = { text: text, status: 'offen', erstellt: new Date().toISOString(), antwort: '', anClaude: false, thread: '' };
      var anker = D.querySelector('.such') || knopf;
      var cm = comments;
      /* zuerst an Claude (braucht den Klick), dann im Speicher festhalten */
      var p = weg === 'claude' && cm
        ? cm.anchorFor(anker).then(function (a) {
          return cm.sendToClaude({ anchor: a, text: 'Auftrag aus dem Programm «Adera Website bearbeiten» (' + AUF + '/' + id + '):\n\n' + text });
        })
        : Promise.resolve(null);
      p.then(function (r) {
        eintrag.anClaude = !!r;
        eintrag.thread = r && r.threadId ? String(r.threadId) : '';
      }, function (e) {
        eintrag.fehler = String(e && e.code || 'fehler');
      }).then(function () {
        return db ? db.collection(AUF).doc(id).set(eintrag) : Promise.reject(new Error('kein Speicher'));
      }).then(function () {
        ta.value = '';
        api.leeren();
        info.textContent = eintrag.anClaude
          ? 'Geschickt. Claude antwortet als Kommentar und trägt es unten ein.'
          : 'Gespeichert. Sag Claude im Chat: «Aufträge im Programm erledigen».';
        api.toast(eintrag.anClaude ? 'Auftrag an Claude geschickt.' : 'Auftrag gespeichert.');
      }, function () {
        if (eintrag.anClaude) { info.textContent = 'Geschickt. Claude antwortet als Kommentar (oben rechts).'; ta.value = ''; return; }
        /* ohne Speicher hilft «nochmals versuchen» nicht: der Text bleibt im Feld zum Kopieren */
        if (!db) { info.textContent = 'Der Speicher des Programms ist hier nicht erreichbar, der Auftrag ist nicht gespeichert. Den Text kopieren und Claude im Chat schicken.'; api.toast('Nicht gespeichert: Der Speicher ist hier nicht erreichbar.', { err: true }); return; }
        api.toast('Der Auftrag konnte nicht gespeichert werden. Bitte nochmals versuchen.', { err: true });
      }).then(function () { knopf.disabled = false; });
    }

    return {
      knoepfe: [bErledigen, bClaude],
      enter: function () { if (sample) erledigen(); else anClaudeAnsicht(api.text()); },
      hinweis: 'Erledigen: Claude ändert es hier, du prüfst und übernimmst. An Claude: für Grösseres wie Fotos oder Gestaltung. Online kommt nichts.'
    };
  };
})(window, document);
