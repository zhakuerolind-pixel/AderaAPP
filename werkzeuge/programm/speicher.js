/* ==========================================================================
   ADERA – Programm «Adera Website bearbeiten» (Claude-Artefakt)
   Gemeinsame Hilfen für den Admin (backend.js) und die Seiten (seite.js):
   Zugang zum Speicher des Artefakts und die gespeicherten Inhalte.
   Nur im Programm, nie auf dem Server (werkzeuge/programm/bauen.py).
   ========================================================================== */
(function (W) {
  'use strict';

  var DOC = 'inhalte/aktuell';   /* {json: "<Inhalte als JSON>", savedAt: "<ISO-Zeit>"} */
  var WARTEN = 10000;

  function fehler(text, o) {
    var e = new Error(text);
    if (o) Object.keys(o).forEach(function (k) { e[k] = o[k]; });
    return e;
  }
  function frist(ms, p, text) {
    return new Promise(function (res, rej) {
      var t = setTimeout(function () { rej(fehler(text || 'Zeit abgelaufen.', { frist: true })); }, ms);
      p.then(function (v) { clearTimeout(t); res(v); }, function (e) { clearTimeout(t); rej(e); });
    });
  }
  /* claude.use(name): null, wenn es den Dienst hier nicht gibt oder niemand antwortet */
  var dienste = {};
  function dienst(name) {
    if (!dienste[name]) {
      dienste[name] = new Promise(function (resolve) {
        var t0 = Date.now();
        (function warte() {
          var c = W.claude;
          if (c && typeof c.use === 'function') {
            var p;
            try { p = Promise.resolve(c.use(name)); } catch (e) { resolve(null); return; }
            frist(WARTEN, p).then(function (x) { resolve(x || null); }, function () { resolve(null); });
            return;
          }
          if (Date.now() - t0 > 4000) { resolve(null); return; }
          setTimeout(warte, 40);
        })();
      });
    }
    return dienste[name];
  }
  function istObj(v) { return !!v && typeof v === 'object' && !Array.isArray(v); }
  function kopie(v) { return v === undefined ? v : JSON.parse(JSON.stringify(v)); }
  /* Gespeicherte Inhalte über die mitgelieferten legen, gleich wie api/lib.php (content_merge):
     Gespeichertes gilt immer. Fehlt ein Bereich (neu seit dem Speichern), kommt er aus content.js.
     Listen werden nie gemischt. */
  function mischen(basis, gesp) {
    var out = {};
    Object.keys(gesp).forEach(function (k) { out[k] = gesp[k]; });
    Object.keys(basis || {}).forEach(function (k) {
      if (!Object.prototype.hasOwnProperty.call(gesp, k)) out[k] = kopie(basis[k]);
      else if (istObj(basis[k]) && istObj(gesp[k])) out[k] = mischen(basis[k], gesp[k]);
    });
    return out;
  }
  /* Dokument {json, savedAt} → Inhalte oder null */
  function auspacken(data) {
    if (!data || typeof data.json !== 'string') return null;
    var c = JSON.parse(data.json);
    return istObj(c) && istObj(c.haustechnik) && istObj(c.immobilien) ? c : null;
  }

  W.AderaSpeicher = { DOC: DOC, WARTEN: WARTEN, fehler: fehler, frist: frist, dienst: dienst, istObj: istObj, kopie: kopie, mischen: mischen, auspacken: auspacken };
})(window);
