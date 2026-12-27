/* ==========================================================================
   ADERA – Programm: Speicher für den Admin
   Ersetzt die PHP-Schnittstelle (api/) durch den Speicher des Claude-Artefakts:
   Inhalte und Sicherungen in «db», Bilder, Filme und PDFs in «assets».
   Gibt die gleichen Antworten wie api/*.php, damit der Admin gleich bleibt.
   Nur im Programm, nie auf dem Server (werkzeuge/programm/bauen.py).

   Speicher (db):
     inhalte/aktuell         {json, savedAt}             gespeicherte Inhalte
     sicherungen/stand-…     {json, savedAt, at, groesse} vorheriger Stand, die letzten 30
     dateien/a-<id>          {id, name, typ, groesse, zeit} hochgeladene Dateien (/_blob/<id>)
     bildfolgen/<satz>       {ids, at, breite, hoehe}    Einzelbilder einer Bildfolge
   ========================================================================== */
(function (W, D) {
  'use strict';
  var A = W.AderaSpeicher;
  var BASIS = W.ADERA_CONTENT;                /* mitgelieferte Inhalte (content/content.js) */
  var FOTOS = W.ADERA_PROGRAMM_FOTOS || [];   /* mitgelieferte Fotos, vom Bauskript (programm/fotos.js) */
  var DABEI = null;                           /* alle Dateien unter assets/ im Programm (programm/fotos.js) */
  if (Array.isArray(W.ADERA_PROGRAMM_DATEIEN)) {
    DABEI = {};
    W.ADERA_PROGRAMM_DATEIEN.forEach(function (p) { DABEI[p] = 1; });
  }
  var SICH = 'sicherungen', DATEIEN = 'dateien', FOLGEN = 'bildfolgen';
  var MAX_SICH = 30;
  var MAX_DOC = 250 * 1024;                   /* ein Dokument darf höchstens 256 KiB haben */
  var MAX_PX = 2400;                          /* längste Seite eines Bildes */
  var fehler = A.fehler;

  var db = null, bereit = null;
  var aktuell = null;    /* letzter bestätigter Stand von inhalte/aktuell: {exists, data} */
  var namen = {};        /* '/_blob/<id>' → Dateiname */
  var folgen = {};       /* Bildfolge beim Hochladen: Satz → [Asset-IDs] */

  function bytes(s) { try { return new Blob([s]).size; } catch (e) { return String(s).length * 2; } }
  function kb(n) { return n > 1048576 ? (n / 1048576).toFixed(1).replace('.', ',') + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB'; }
  function z(n, l) { n = String(n); while (n.length < (l || 2)) n = '0' + n; return n; }
  function anzeige(iso) {
    var d = new Date(iso);
    return isNaN(d) ? '' : z(d.getDate()) + '.' + z(d.getMonth() + 1) + '.' + d.getFullYear() + ' ' + z(d.getHours()) + ':' + z(d.getMinutes());
  }
  function stempel(d) {
    return d.getUTCFullYear() + z(d.getUTCMonth() + 1) + z(d.getUTCDate()) + '-' + z(d.getUTCHours()) + z(d.getUTCMinutes()) + z(d.getUTCSeconds()) + '-' + z(d.getUTCMilliseconds(), 3);
  }
  function abfrage(s) {
    var o = {};
    String(s || '').split('&').forEach(function (p) {
      if (!p) return;
      var i = p.indexOf('=');
      o[decodeURIComponent(i < 0 ? p : p.slice(0, i))] = i < 0 ? '' : decodeURIComponent(p.slice(i + 1));
    });
    return o;
  }
  function docId(assetId) { return 'a-' + String(assetId).replace(/[^A-Za-z0-9_.~:@+-]/g, '_'); }

  /* Fehler des Speichers in Meldungen für den Admin übersetzen */
  function dbFehler(e) {
    var c = e && e.code;
    if (e && !c && e.message) throw e;   /* eigene Meldung */
    if (c === 'quota_exceeded') throw fehler('Der Speicher des Programms ist voll. Bitte Claude Bescheid geben.');
    if (c === 'invalid_argument') throw fehler('Speichern ging nicht. Speichern dürfen nur Besitzer und Bearbeiter des Programms.');
    if (c === 'revoked') throw fehler('Die Verbindung zum Speicher ist weg. Bitte das Programm neu laden.');
    throw fehler('Der Speicher ist gerade nicht erreichbar. Bitte in einem Moment nochmals versuchen.', { status: 503 });
  }
  function assetFehler(e) {
    var c = e && e.code;
    if (e && !c && e.message) throw e;
    if (c === 'too_large') throw fehler('Die Datei ist zu gross. Erlaubt sind 32 MB. Bitte verkleinern oder kürzen.');
    if (c === 'unsupported_type') throw fehler(String((e && e.message) || 'Diese Art Datei geht hier nicht.'));
    if (c === 'quota_or_state') throw fehler('Der Speicher für Dateien ist voll. Bitte Claude Bescheid geben.');
    if (c === 'rate_limited' || c === 'store_unavailable') throw fehler('Gerade zu viele Dateien auf einmal. Bitte kurz warten und nochmals versuchen.', { status: 503 });
    if (c === 'not_granted' || c === 'capability_disabled' || c === 'capability_removed') throw fehler('Hochladen geht hier nicht. Dateien hochladen dürfen nur Besitzer und Bearbeiter des Programms.');
    throw fehler('Hochladen ging nicht. Bitte nochmals versuchen.', { status: 503 });
  }

  /* ---------- Verbindung: einmal anmelden, Stand laufend mitlesen ---------- */
  function verbinden() {
    if (bereit) return bereit;
    bereit = A.dienst('db').then(function (d) {
      if (!d) throw fehler('Der Speicher des Programms ist hier nicht erreichbar.', { noServer: true });
      db = d;
      return new Promise(function (resolve, reject) {
        var los = false;
        var t = setTimeout(function () {
          if (los) return;
          los = true;
          reject(fehler('Die gespeicherten Inhalte sind gerade nicht erreichbar. Bitte das Programm in einer Minute neu laden.'));
        }, A.WARTEN);
        /* Nur bestätigte Stände zählen: Ein Stand aus dem Zwischenspeicher kann älter sein als der gespeicherte.
           Mit ihm zu starten und dann zu speichern, könnte Neueres überschreiben. */
        db.doc(A.DOC).onSnapshot(function (snap) {
          if (snap.metadata && snap.metadata.fromCache) return;
          aktuell = { exists: !!snap.exists, data: snap.exists ? snap.data() : null };
          if (!los) { los = true; clearTimeout(t); resolve(); }
        }, function (e) {
          if (los) return;   /* Verbindung später verloren: Speichern meldet es dann selbst */
          los = true;
          clearTimeout(t);
          reject(fehler('Die gespeicherten Inhalte konnten nicht geladen werden (' + ((e && e.code) || 'Fehler') + '). Bitte das Programm neu laden.'));
        });
        db.collection(DATEIEN).onSnapshot(function (q) {
          q.docs.forEach(function (s) { var x = s.data(); if (x && x.id && x.name) namen['/_blob/' + x.id] = String(x.name); });
        }, function () { /* nur für die Dateinamen */ });
      });
    });
    return bereit;
  }

  /* ---------- auth.php ---------- */
  function status() {
    return A.dienst('db').then(function (d) {
      if (!d) {
        throw fehler('Kein Speicher', { noServer: true,
          why: 'Der Speicher des Programms ist hier nicht erreichbar. Änderungen bleiben vorerst nur in diesem Browser. Das Programm bitte in Claude öffnen.' });
      }
      return { ok: true, loggedIn: true, setupNeeded: false, csrf: 'programm', programm: true, uploadMax: '',
        limits: { imageMb: 40, videoMb: 32, pdfMb: 32, imageMaxPx: MAX_PX } };
    });
  }

  /* ---------- content.php ---------- */
  function gespeichert() {
    if (!aktuell || !aktuell.exists) return null;
    try { return A.auspacken(aktuell.data); } catch (e) { throw fehler('Die gespeicherten Inhalte sind beschädigt. Bitte Claude Bescheid geben.'); }
  }
  function inhalt() {
    return verbinden().then(function () {
      var c = gespeichert();
      return { ok: true, content: c ? A.mischen(BASIS, c) : A.kopie(BASIS), savedAt: c ? String(aktuell.data.savedAt || '') : '' };
    });
  }
  var kette = Promise.resolve();   /* Schreiben immer nacheinander */
  function nacheinander(fn) { var p = kette.then(fn); kette = p.catch(function () {}); return p; }
  function speichern(content) {
    return nacheinander(function () {
      if (!A.istObj(content) || !A.istObj(content.haustechnik) || !A.istObj(content.immobilien)) throw fehler('Die Inhalte sind unvollständig und wurden nicht gespeichert.');
      var jetzt = new Date().toISOString();
      var neu = { json: JSON.stringify(content), savedAt: jetzt };
      var groesse = bytes(JSON.stringify(neu));
      if (groesse > MAX_DOC) throw fehler('Die Inhalte sind zu gross zum Speichern (' + kb(groesse) + ', erlaubt sind ' + kb(MAX_DOC) + '). Bitte Claude Bescheid geben.');
      return verbinden().then(function () {
        var vorher = aktuell && aktuell.exists && aktuell.data && typeof aktuell.data.json === 'string' ? aktuell.data : null;
        /* zuerst den bisherigen Stand sichern; geht das nicht, trotzdem speichern */
        return (vorher ? sichern(vorher).catch(function () {}) : Promise.resolve()).then(function () {
          return db.doc(A.DOC).set(neu);
        }).then(function () {
          aktuell = { exists: true, data: neu };
          aufraeumen();
          return { ok: true, savedAt: jetzt };
        });
      }).catch(dbFehler);
    });
  }

  /* ---------- backups.php ---------- */
  function sichern(alt) {
    var d = new Date();
    return db.collection(SICH).doc('stand-' + stempel(d)).set({ json: alt.json, savedAt: String(alt.savedAt || ''), at: d.toISOString(), groesse: bytes(alt.json) });
  }
  function aufraeumen() {
    db.collection(SICH).get().then(function (q) {
      var alle = q.docs.filter(function (s) { return s.exists; });   /* nach Name, also älteste zuerst */
      return alle.slice(0, Math.max(0, alle.length - MAX_SICH)).reduce(function (p, s) {
        return p.then(function () { return db.collection(SICH).doc(s.id).delete(); });
      }, Promise.resolve());
    }).catch(function () { /* beim nächsten Speichern wieder */ });
  }
  function sicherungen() {
    return verbinden().then(function () { return db.collection(SICH).get(); }).then(function (q) {
      var liste = q.docs.filter(function (s) { return s.exists; }).map(function (s) {
        var x = s.data() || {};
        return { name: s.id, date: anzeige(x.at), size: x.groesse || bytes(x.json || '') };
      }).reverse();
      return { ok: true, backups: liste };
    }).catch(dbFehler);
  }
  function wiederherstellen(name) {
    if (!/^stand-\d{8}-\d{6}-\d{3}$/.test(String(name || ''))) return Promise.reject(fehler('Diese Sicherung gibt es nicht.'));
    return verbinden().then(function () { return db.collection(SICH).doc(name).get(); }, dbFehler).then(function (s) {
      var c = null;
      try { c = s && s.exists ? A.auspacken(s.data()) : null; } catch (e) { c = null; }
      if (!c) throw fehler('Diese Sicherung gibt es nicht mehr oder sie ist beschädigt.');
      return speichern(c);   /* sichert vorher den aktuellen Stand */
    }, dbFehler);
  }

  /* ---------- medien.php ---------- */
  function medien() {
    return verbinden().then(function () { return db.collection(DATEIEN).get(); }).then(function (q) {
      var eigene = q.docs.filter(function (s) { return s.exists && s.data() && s.data().id; }).map(function (s) {
        var x = s.data(), url = '/_blob/' + x.id;
        if (x.name) namen[url] = String(x.name);
        return { url: url, typ: x.typ || 'image', groesse: x.groesse || 0, zeit: x.zeit || 0 };
      }).sort(function (a, b) { return b.zeit - a.zeit; });
      var mit = FOTOS.map(function (f) { return { url: f.url, typ: 'image', groesse: f.groesse || 0, mitgeliefert: true }; });
      return { ok: true, dateien: eigene.concat(mit) };
    }).catch(dbFehler);
  }

  /* ---------- upload.php ---------- */
  function artVon(f) {
    var t = String(f.type || '').toLowerCase(), n = String(f.name || '').toLowerCase();
    if (/^video\//.test(t) || /\.(mp4|m4v)$/.test(n)) return 'video';
    if (/pdf/.test(t) || /\.pdf$/.test(n)) return 'pdf';
    return 'image';
  }
  function grundname(n) {
    return String(n || '').replace(/\.[^.]+$/, '').replace(/[^\wäöüÄÖÜéèàç .-]+/g, '-').replace(/^[ .-]+|[ .-]+$/g, '').slice(0, 80) || 'datei';
  }
  function bildLaden(file) {
    function perImg() {
      return new Promise(function (res, rej) {
        var u = URL.createObjectURL(file), im = new Image();
        im.onload = function () { res(im); setTimeout(function () { URL.revokeObjectURL(u); }, 1000); };
        im.onerror = function () { URL.revokeObjectURL(u); rej(fehler('«' + (file.name || 'Bild') + '» kann der Browser nicht öffnen. iPhone-Fotos (HEIC) bitte als JPEG speichern.')); };
        im.src = u;
      });
    }
    if (!W.createImageBitmap) return perImg();
    return createImageBitmap(file, { imageOrientation: 'from-image' }).catch(function () { return createImageBitmap(file); }).catch(perImg);
  }
  /* Neu zeichnen: Standort- und Kameradaten (EXIF, GPS) fallen dabei weg, das Bild steht richtig herum. */
  function bildBereinigen(file) {
    return bildLaden(file).then(function (im) {
      var w = im.width || im.naturalWidth, h = im.height || im.naturalHeight, k = Math.min(1, MAX_PX / Math.max(w, h));
      var cv = D.createElement('canvas');
      cv.width = Math.max(1, Math.round(w * k));
      cv.height = Math.max(1, Math.round(h * k));
      var ctx = cv.getContext('2d');
      var png = /png/i.test(file.type) || /\.png$/i.test(file.name || '');
      if (!png) { ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, cv.width, cv.height); }
      ctx.drawImage(im, 0, 0, cv.width, cv.height);
      if (im.close) im.close();
      var typ = png ? 'image/png' : 'image/jpeg';
      return new Promise(function (res, rej) {
        cv.toBlob(function (b) {
          if (b) res({ blob: b, type: typ, name: grundname(file.name) + (png ? '.png' : '.jpg') });
          else rej(fehler('Das Bild ist zu gross für diesen Browser. Bitte zuerst verkleinern.'));
        }, typ, 0.88);
      });
    });
  }
  function vorbereiten(file, art) {
    if (art === 'image') return bildBereinigen(file);
    if (art === 'video') return Promise.resolve({ blob: file, type: 'video/mp4', name: grundname(file.name) + '.mp4' });
    return Promise.resolve({ blob: file, type: 'application/pdf', name: grundname(file.name) + '.pdf' });
  }
  function senden(path, form, onP) {
    var m = /^upload\.php(?:\?(.*))?$/.exec(String(path || ''));
    if (!m) return Promise.reject(fehler('Das geht im Programm nicht.'));
    var q = abfrage(m[1]);
    var file = form && form.get ? form.get('file') : null;
    if (!file || !file.size) return Promise.reject(fehler('Keine Datei.'));
    return A.dienst('assets').then(function (assets) {
      if (!assets) throw fehler('Hochladen geht hier nicht. Dateien hochladen dürfen nur Besitzer und Bearbeiter des Programms.');
      if (q.action === 'frame') return folgenBild(assets, q.set, parseInt(q.i, 10), file);
      var art = artVon(file), p = null;
      return vorbereiten(file, art).then(function (r) {
        p = r;
        if (onP) onP(0.2);
        return assets.upload(p.blob, { type: p.type });
      }).then(function (r) {
        if (onP) onP(1);
        var url = '/_blob/' + r.id;
        namen[url] = p.name;
        var eintrag = { id: r.id, name: p.name, typ: art, groesse: r.sizeBytes || p.blob.size, zeit: Date.now() };
        return verbinden().then(function () { return db.collection(DATEIEN).doc(docId(r.id)).set(eintrag); })
          .catch(function () { /* fehlt nur in der Liste, die Datei ist da */ })
          .then(function () { return { ok: true, url: url }; });
      });
    }).catch(assetFehler);
  }
  /* Bildfolge: jedes Einzelbild ist eine eigene Datei, die Website bekommt die Liste der Adressen */
  function folgenBild(assets, satz, i, file) {
    if (!/^[a-z0-9-]{3,60}$/.test(String(satz || '')) || !(i >= 0)) return Promise.reject(fehler('Ungültige Bildfolge.'));
    return assets.upload(file, { type: 'image/jpeg' }).then(function (r) {
      (folgen[satz] = folgen[satz] || [])[i] = r.id;
      return { ok: true };
    });
  }
  function folgeFertig(satz, body) {
    var ids = folgen[satz] || [], n = (body && body.count) | 0;
    if (!n) return Promise.reject(fehler('Die Bildfolge ist leer.'));
    for (var i = 0; i < n; i++) if (!ids[i]) return Promise.reject(fehler('Es fehlen Bilder der Bildfolge. Bitte nochmals erstellen.'));
    ids = ids.slice(0, n);
    delete folgen[satz];
    var breite = (body.width | 0), hoehe = (body.height | 0);
    return verbinden().then(function () { return db.collection(FOLGEN).doc(satz).set({ ids: ids, at: new Date().toISOString(), breite: breite, hoehe: hoehe }); })
      .catch(function () { /* nur zum Aufräumen */ })
      .then(function () { return { ok: true, urls: ids.map(function (id) { return '/_blob/' + id; }), count: n, width: breite, height: hoehe, ext: 'jpg' }; });
  }

  /* ---------- alle Anfragen des Admins ---------- */
  function api(path, o) {
    o = o || {};
    var m = /^([a-z]+)\.php(?:\?(.*))?$/.exec(String(path || ''));
    var name = m ? m[1] : '', q = abfrage(m && m[2]), methode = o.method || 'GET', body = o.json || {};
    try {
      if (name === 'auth') {
        if (q.action === 'status') return status();
        if (q.action === 'logout') return Promise.resolve({ ok: true });
      } else if (name === 'content') {
        if (methode === 'GET') return inhalt();
        if (methode === 'POST') return speichern(body.content);
      } else if (name === 'medien') {
        return medien();
      } else if (name === 'backups') {
        if (methode === 'GET') return sicherungen();
        if (body.action === 'restore') return wiederherstellen(body.name);
      } else if (name === 'upload' && q.action === 'frames_done') {
        return folgeFertig(q.set, body);
      }
    } catch (e) { return Promise.reject(e); }
    return Promise.reject(fehler('Das geht im Programm nicht.'));
  }

  /* ---------- auf dem Computer installieren (Claude-App) ---------- */
  function desktop() { return A.dienst('desktop'); }
  function imFenster(d) { return !!(d && d.app && d.app.dock); }
  /* Symbol fürs installierte Programm: Adera-Zeichen (aus dem Logo) auf Weiss */
  function zeichen() {
    var cv = D.createElement('canvas');
    cv.width = cv.height = 256;
    var x = cv.getContext('2d');
    x.fillStyle = '#ffffff';
    x.fillRect(0, 0, 256, 256);
    var P = [0, 67.73, 0, 0, 67.66, 0, 67.66, 52.4, 39.57, 24.32, 43.37, 20.53, 62.3, 39.46, 62.3, 5.36, 5.36, 5.36, 5.36, 58.71,
      33.93, 30.14, 66.7, 62.91, 67.66, 62.91, 67.66, 67.73, 63.94, 67.73, 33.9, 37.69, 3.5, 67.73];
    var k = 168 / 67.73, o = (256 - 168) / 2;
    x.beginPath();
    for (var i = 0; i < P.length; i += 2) { if (i) x.lineTo(o + P[i] * k, o + P[i + 1] * k); else x.moveTo(o + P[i] * k, o + P[i + 1] * k); }
    x.closePath();
    x.fillStyle = '#2f302e';
    x.fill();
    return cv.toDataURL('image/png');
  }
  desktop().then(function (d) { if (imFenster(d)) d.app.dock.setIcon(zeichen()).catch(function () {}); });

  function installieren(o, b, zustand, zeigen) {
    var d = null;
    desktop().then(function (x) { d = x; });
    return function () {
      if (!d || !d.install) return;
      var s = zustand();
      var p = s === 'installed' && d.install.open ? d.install.open() : d.install.request();
      p.then(function (r) {
        if (r === 'installed') { o.toast('Das Programm wird installiert. Danach ist es bei deinen Programmen.'); zeigen('installed'); }
        else if (r === 'unavailable' || r === 'failed') o.toast('Installieren geht hier nicht. Das geht in der Claude-App auf dem Computer.', { err: true });
      }, function () { o.toast('Installieren geht hier nicht. Das geht in der Claude-App auf dem Computer.', { err: true }); });
    };
  }
  /* Knopf oben: nur da, wo die Claude-App das Installieren anbietet */
  function installKnopf(o, gross) {
    var t = o.h('span', { class: gross ? '' : 't-long', text: 'Installieren' });
    var b = o.h('button', { type: 'button', class: gross ? 'btn btn--sm' : 'btn btn--ghost', hidden: true }, [o.icn ? o.icn('download') : null, t]);
    var zu = '';
    function zeigen(s) {
      zu = s;
      desktop().then(function (d) {
        var offen = s === 'installed' && d && d.install && d.install.open;
        b.hidden = !(s === 'available' || offen);
        t.textContent = offen ? 'Programm öffnen' : (gross ? 'Auf diesem Computer installieren' : 'Installieren');
        b.title = offen ? 'Das installierte Programm öffnen' : 'Als Programm auf diesem Computer installieren';
      });
    }
    b.addEventListener('click', installieren(o, b, function () { return zu; }, zeigen));
    desktop().then(function (d) {
      if (!d || imFenster(d) || !d.install) return;
      d.install.state().then(zeigen, function () {});
    });
    return b;
  }
  /* Einstellungen: Bereich «Programm» */
  function einstellungen(o) {
    var platz = o.h('p', { class: 'fld__h', text: '' });
    A.dienst('assets').then(function (assets) {
      if (!assets) return;
      return assets.list().then(function (r) {
        var u = r && r.usage;
        if (u) platz.textContent = 'Hochgeladene Dateien: ' + u.files + ', zusammen ' + kb(u.bytes) + (u.maxBytes ? ' von ' + kb(u.maxBytes) : '') + '.';
      });
    }).catch(function () {});
    return o.grp('Programm', 'Dieses Programm speichert alle Änderungen für sich, mit Sicherungen. Online kommt nichts davon, bis du es freigibst: Sag Claude «übernehmen», dann kommen die Änderungen in die Website.', [
      installKnopf({ h: o.h, toast: o.toast }, true),
      platz
    ]);
  }

  W.ADERA_BACKEND = {
    root: '',                       /* der Admin liegt im Programm ganz oben (index.html) */
    seiten: { index: 'startseite' },/* die Startseite heisst im Programm startseite.html */
    gleichesFenster: true,          /* «Öffnen» im selben Fenster, mit Leiste zurück zum Bearbeiten */
    gespeichert: 'Gespeichert. Noch nicht online.',
    api: api,
    send: senden,
    dateiname: function (u) { return namen[u] || ''; },
    /* Liegt die Datei im Programm? Nur für Pfade unter assets/ (Liste vom Bauskript, programm/fotos.js); hochgeladene
       Dateien (/_blob/…) und alles andere gelten als vorhanden. Der Admin lädt Vorschaubilder nur, wenn true. */
    hatDatei: function (u) {
      u = String(u || '');
      if (!DABEI || !/^assets\//.test(u)) return true;
      return DABEI.hasOwnProperty(u);
    },
    /* oben rechts: Installieren, Kommentare (Antworten von Claude auf Aufträge) und Teilen.
       Kommentare und Teilen zeichnet Claude selbst, nur wo es angeboten wird. */
    knopf: function (o) {
      var stil = '--claude-height:40px;--claude-radius:8px;--claude-font-family:inherit';
      var kommentare = D.createElement('claude-comment');
      kommentare.setAttribute('style', stil);
      var teilen = D.createElement('claude-share');
      teilen.setAttribute('style', stil);
      return o.h('span', { style: 'display:contents' }, [installKnopf(o, false), kommentare, teilen]);
    },
    einstellungen: einstellungen
  };
})(window, document);
