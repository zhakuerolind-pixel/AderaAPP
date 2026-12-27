/* ==========================================================================
   ADERA – Programm: Die Seiten zeigen den gespeicherten Stand
   Holt die Inhalte aus dem Speicher des Programms, legt sie über content/content.js
   und startet danach site.js. In der Vorschau des Admins (?vorschau=1) schickt der
   Admin die Inhalte selbst, dort startet site.js sofort.
   Nur im Programm, nie auf dem Server (werkzeuge/programm/bauen.py).
   ========================================================================== */
(function (W, D) {
  'use strict';
  var A = W.AderaSpeicher;
  var VORSCHAU = /[?&]vorschau=1/.test(location.search);
  var BASIS = W.ADERA_CONTENT;
  var lief = false;
  /* Skript, das erst nach site.js laufen darf (bauen.py: feinschliff.js für Töne, Fuss und Bewegung; es prüft beim
     Laden, ob site.js schon lief, und tut sonst nichts) */
  var DANACH = (D.currentScript && D.currentScript.getAttribute('data-danach')) || '';
  W.ADERA_PROGRAMM = true;   /* site.js: keine Inhalte aus dem Browser-Speicher (localStorage) */

  function starten() {
    if (lief) return;
    lief = true;
    var s = D.createElement('script');
    s.src = 'assets/js/site.js';
    if (DANACH) s.onload = function () {
      var f = D.createElement('script');
      f.src = DANACH;
      D.body.appendChild(f);
    };
    D.body.appendChild(s);
  }
  if (VORSCHAU || !A) { starten(); return; }

  /* Leiste oben: Ansicht im Programm, zurück zum Bearbeiten */
  var leiste = D.createElement('div');
  leiste.setAttribute('style', 'background:#fff3b0;color:#5c4400;font:14px/1.4 Arial,sans-serif;padding:9px 16px;text-align:center');
  var b = D.createElement('b');
  b.textContent = 'Ansicht im Programm, noch nicht online.';
  var a = D.createElement('a');
  a.href = 'index.html';
  a.textContent = 'Zurück zum Bearbeiten';
  a.setAttribute('style', 'color:#5c4400;margin-left:8px');
  leiste.appendChild(b);
  leiste.appendChild(D.createTextNode(' '));
  leiste.appendChild(a);
  D.body.insertBefore(leiste, D.body.firstChild);

  /* Gespeicherte Inhalte holen. Geht das nicht innert 8 Sekunden, gilt content.js. */
  var notfall = setTimeout(starten, 8000);
  A.dienst('db').then(function (db) {
    return db ? A.frist(7000, db.doc(A.DOC).get()) : null;
  }).then(function (snap) {
    var c = snap && snap.exists ? A.auspacken(snap.data()) : null;
    if (c && !lief) W.ADERA_CONTENT = BASIS ? A.mischen(BASIS, c) : c;
  }).catch(function () { /* content.js gilt */ }).then(function () {
    clearTimeout(notfall);
    starten();
  });
})(window, document);
