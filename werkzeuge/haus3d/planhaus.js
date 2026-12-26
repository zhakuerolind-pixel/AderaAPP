/* Adera Immobilien – «Vom Plan zum Haus»
   Quelle für website-neu/assets/js/planhaus3d.js. Bauen: npm install, dann npm run planhaus.

   Ein Architekturmodell als Beispiel, in sechs Schritten: Situationsplan,
   Grenzabstand und Baufeld, Baugespann, Baugrube und Geschosse, fertiges Haus,
   zuletzt die Kamera dort, wo das Foto des fertigen Hauses aufgenommen wurde.
   Gesteuert wird alles über eine Zahl t von 0 bis 6, die site.js beim Scrollen
   setzt. Jeder Zustand hängt nur von t ab: Rückwärts scrollen springt nie.

   Die Baukörper sind dem Haus auf dem Foto am Schluss nachempfunden (Treppenhaus
   mit hoher Verglasung, Flügel links und rechts, Attika), Grundstück, Masse und
   Umgebung sind ein Beispiel. Texte, Knöpfe und das Foto macht site.js, hier
   entsteht nur das Bild mit den Beschriftungen im Plan.

   Licht und Stoffe: bis zum Rohbau bleibt es ein Plan und ein weisses Modell. Ab
   Schritt 5 wird es fotografiert wie ein Architekturmodell (echt.js): Himmel als
   Umgebung für Spiegelungen und weiches Licht, Sonne am späten Nachmittag mit weichem
   Schatten, ACES, Putz mit feinem Korn, Glas mit Himmel, Ambient Occlusion (nur Stufe
   hoch). Der Boden bleibt ein helles Modellbrett (Belag mit feinen Fugen, Strasse
   etwas grauer, kein Rasen, kein Asphalt), Bäume und Nachbarhäuser bleiben weiss.
   Runde 36: kein grüner Rasen und keine grünen Bäume mehr, das wirkte wie ein Spiel.
   opt.grund (Hex) ist die Farbe der Fläche um das Modell (Ton des Abschnitts), damit
   die Bühne nahtlos in die Seite übergeht. Ohne opt.grund bleibt sie weiss.

   Koordinaten in Metern: x nach Osten, y nach oben, z nach Süden (Norden = -z). */

import {
  WebGLRenderer, Scene, PerspectiveCamera, Color, HemisphereLight, DirectionalLight, Group, Mesh,
  BoxGeometry, PlaneGeometry, MeshStandardMaterial,
  ShadowMaterial, Vector3, Vector2, PCFShadowMap, ACESFilmicToneMapping, SRGBColorSpace, NoColorSpace,
  CanvasTexture, LinearFilter, ExtrudeGeometry, Shape, Path, BufferGeometry,
  Float32BufferAttribute, Matrix4, InstancedBufferAttribute
} from 'three';
import { qualitaet, rauschTextur, putzTextur, himmel as himmelUmgebung, silhouetten, himmelSpiegel, Nachbild, GLSL_PUTZ } from './echt.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';

/* ---------- kleine Helfer ---------- */
const klemme = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, k) => a + (b - a) * k;
const glatt = (k) => k * k * (3 - 2 * k);
const sehrGlatt = (k) => k * k * k * (k * (k * 6 - 15) + 10);
const raus = (k) => 1 - Math.pow(1 - k, 3);
const zw = (t, a, b) => klemme((t - a) / (b - a), 0, 1);          // 0..1 im Zeitfenster
const GRAD = Math.PI / 180;
const V = (x, y, z) => new Vector3(x, y, z);

/* ---------- Farben (wie die Pläne auf der Seite) ---------- */
const F = {
  tinte: '#2f302e',
  leise: '#8d9193',
  grenz: '#5d6266',
  marke: '#00729b',
  papier: '#fbfaf7',
  rand: '#ffffff',
  raster: '#ebe7e0',
  strasse: '#efece7',
  rasen: '#eceae4',
  baufeld: '#e9f3f8',
  schatten: '#cdc8c0',
  rohbau: '#dddbd6',
  rohbauUg: '#d1cec8',
  fertig: '#e3e1db',            // Verputz, weiss gestrichen (im Licht des fertigen Hauses)
  turmRoh: '#d6d3ce',
  turm: '#727678',              // Treppenhaus grau verputzt, wie am Haus in Würenlingen
  umgebung: '#f3f2ef',
  grube: '#e8e2d8',
  glas: '#2a333a',              // Fensterglas, spiegelt den Himmel
  glasTurm: '#26303a',
  rahmen: '#393a38'             // Fensterrahmen anthrazit
};

/* ---------- Das Beispiel ---------- */
const H = 3.1;                 // Geschosshöhe
const WAND = 0.3;
/* Grundriss im Uhrzeigersinn (von oben, Norden oben): Nord, Ost, Süd Ostteil,
   Treppenhaus Ost, Treppenhaus Front, Treppenhaus West, Süd Westteil, West */
const GRUND = [[-10.3, -10.6], [10.6, -10.6], [10.6, 9.2], [1.4, 9.2], [1.4, 10.5], [-7.4, 10.5], [-7.4, 6.2], [-10.3, 6.2]];
const TURM = { x0: -7.4, x1: 1.4, z0: 4.9, z1: 10.5, h: 13.3, g0: -6.8, g1: -0.85, gh: 12.4, tief: 0.5 };
const ATTIKA = { x0: -9.3, x1: 9.0, z0: -10.6, z1: 4.9 };
const GRUBE = { x0: -11.9, x1: 12.2, z0: -12.2, z1: 12.1, tief: 3.4 };
const PARZELLE = [[-21, -15.5], [21.5, -17], [23, 15.5], [-22, 16.5]];   // A NW, B NO, C SO, D SW
const GRENZ = 4.0;
const KRAN = { x: -16.4, z: -7.6, hoehe: 19, ausleger: 25, gegen: 7.5 };
const BALKONE = [[-8.2, -4.6], [1.2, 4.8]];   // an der Ostfassade (z von, bis)

/* Zeitplan (t von 0 bis 6, ein Schritt = 1) */
const T = {
  parzelle: [0.10, 0.34], punkte: [0.30, 0.38], strasse: [0.14, 0.40], nachbarn: [0.24, 0.50],
  haeuser: [0.30, 0.56], baeume: [0.42, 0.62], masse: [0.40, 0.58],
  grenz: [1.12, 1.40], baufeld: [1.28, 1.50], fuss: [1.40, 1.66], umgebung: [1.14, 1.56],
  pfosten: [2.06, 2.46], latten: [2.36, 2.62],
  gespannWeg: [3.0, 3.1], grube: [3.02, 3.14], kranMast: [3.05, 3.22], kranArm: [3.18, 3.28],
  ug: [3.13, 3.23], verfuellt: [3.23, 3.31],
  geschoss: [[3.25, 3.37], [3.35, 3.47], [3.45, 3.57], [3.55, 3.67]],
  kranWeg: [4.0, 4.18], farbe: [4.02, 4.26], glas: [4.12, 4.32], rahmen: [4.14, 4.36],
  balkon: [4.24, 4.44], gelaender: [4.36, 4.5], rasen: [4.28, 4.5], neueBaeume: [4.34, 4.62],
  licht: [4.0, 4.72], leuchten: [4.42, 4.7]
};

/* ---------- Linien: breit, mit Zeichnen über t ---------- */
function linienStoff(gem, o) {
  const m = new LineMaterial({
    color: 0xffffff, linewidth: o.breite || 1, vertexColors: true, transparent: true, depthWrite: false,
    opacity: o.deckkraft == null ? 1 : o.deckkraft, dashed: !!o.strich, worldUnits: false
  });
  m.toneMapped = false;   // Planfarben genau wie auf der Seite
  if (o.strich) { m.dashSize = o.strich[0]; m.gapSize = o.strich[1]; m.dashScale = 1; }
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uZeit = gem.uZeit;
    sh.uniforms.uRadA = gem.uRadA;
    sh.uniforms.uRadB = gem.uRadB;
    sh.vertexShader = sh.vertexShader
      .replace('void main() {', 'attribute vec2 instanceZeit;\nuniform float uZeit;\nvarying float vSicht;\nvarying vec2 vWelt;\nvoid main() {')
      .replace('vec4 end = modelViewMatrix * vec4( instanceEnd, 1.0 );',
        'float zf = clamp( ( uZeit - instanceZeit.x ) / max( instanceZeit.y - instanceZeit.x, 1e-5 ), 0.0, 1.0 );\n' +
        'vSicht = step( 1e-4, zf );\n' +
        'vec3 iEnde = mix( instanceStart, instanceEnd, max( zf, 1e-3 ) );\n' +
        'vWelt = ( modelMatrix * vec4( position.y < 0.5 ? instanceStart : iEnde, 1.0 ) ).xz;\n' +
        'vec4 end = modelViewMatrix * vec4( iEnde, 1.0 );')
      .replace('float lineDistanceEnd = dashScale * instanceDistanceEnd;',
        'float lineDistanceEnd = mix( lineDistanceStart, dashScale * instanceDistanceEnd, max( zf, 1e-3 ) );');
    sh.fragmentShader = sh.fragmentShader
      .replace('void main() {', 'uniform float uRadA;\nuniform float uRadB;\nvarying float vSicht;\nvarying vec2 vWelt;\nvoid main() {')
      .replace('gl_FragColor = vec4( diffuseColor.rgb, alpha );',
        'if ( vSicht < 0.5 ) discard;\n' +
        'float rf = 1.0 - smoothstep( uRadA, uRadB, length( vWelt ) );\n' +
        'gl_FragColor = vec4( diffuseColor.rgb, alpha * rf );');
  };
  m.customProgramCacheKey = () => 'ph-linie';
  return m;
}

class Striche {
  constructor(farbe) { this.farbe = new Color(farbe); this.p = []; this.c = []; this.z = []; }
  seg(a, b, t0 = -9, t1 = -9, farbe) {
    const c = farbe ? new Color(farbe) : this.farbe;
    this.p.push(a[0], a[1], a[2], b[0], b[1], b[2]);
    this.c.push(c.r, c.g, c.b, c.r, c.g, c.b);
    this.z.push(t0, t1);
  }
  zug(pts, t0 = -9, t1 = -9, zu = false, farbe) {
    const n = pts.length, s = [];
    let L = 0;
    for (let i = 0; i < n - 1 + (zu ? 1 : 0); i++) {
      const a = pts[i], b = pts[(i + 1) % n];
      const l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
      s.push([a, b, l]); L += l;
    }
    let acc = 0;
    s.forEach(([a, b, l]) => {
      const s0 = t0 + (t1 - t0) * (acc / L);
      acc += l;
      this.seg(a, b, s0, t0 + (t1 - t0) * (acc / L), farbe);
    });
  }
  kreis(cx, y, cz, r, t0, t1, n = 40) {
    const pts = [];
    for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; pts.push([cx + Math.cos(a) * r, y, cz + Math.sin(a) * r]); }
    this.zug(pts, t0, t1, true);
  }
  get leer() { return this.p.length === 0; }
  bauen(gem, o, weg) {
    const g = new LineSegmentsGeometry();
    g.setPositions(this.p);
    g.setColors(this.c);
    g.setAttribute('instanceZeit', new InstancedBufferAttribute(new Float32Array(this.z), 2));
    const m = linienStoff(gem, o);
    const l = new LineSegments2(g, m);
    if (o.strich) l.computeLineDistances();
    l.frustumCulled = false;
    l.renderOrder = o.reihe || 0;
    weg.geo.push(g);
    weg.lin.push(m);
    return l;
  }
}

/* ---------- Polygone ---------- */
/* Polygon (im Uhrzeigersinn von oben) um d nach innen versetzen, negativ nach aussen */
function versatz(poly, d) {
  const n = poly.length, linien = [];
  for (let i = 0; i < n; i++) {
    const a = poly[i], b = poly[(i + 1) % n];
    const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz);
    linien.push([[a[0] - (dz / l) * d, a[1] + (dx / l) * d], [dx, dz]]);
  }
  const out = [];
  for (let i = 0; i < n; i++) {
    const [p, r] = linien[(i + n - 1) % n], [q, s] = linien[i];
    const kr = r[0] * s[1] - r[1] * s[0];
    const tt = ((q[0] - p[0]) * s[1] - (q[1] - p[1]) * s[0]) / kr;
    out.push([p[0] + r[0] * tt, p[1] + r[1] * tt]);
  }
  return out;
}
function flaeche(poly) {
  let s = 0;
  for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length]; s += a[0] * b[1] - b[0] * a[1]; }
  return Math.abs(s) / 2;
}
const tausender = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '’');
const rechteck = (r) => [[r.x0, r.z0], [r.x1, r.z0], [r.x1, r.z1], [r.x0, r.z1]];
function konvex(pts, i) {
  const n = pts.length, a = pts[(i + n - 1) % n], b = pts[i], c = pts[(i + 1) % n];
  return (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]) > 0;
}

/* ---------- Wände mit Öffnungen ---------- */
/* Ein Wandstück entlang einer Kante P0 -> P1 (aussen). u läuft von P1 nach P0
   (von aussen gesehen von links nach rechts), der Ursprung liegt innen, w zeigt
   nach aussen. Masse entlang der Kante werden ab P0 gemessen. */
function kantenSeite(P0, P1, d) {
  const dx = P1[0] - P0[0], dz = P1[1] - P0[1], L = Math.hypot(dx, dz), ex = dx / L, ez = dz / L;
  const nx = ez, nz = -ex;
  return { L, o: [P1[0] - nx * d, P1[1] - nz * d], u: [-ex, -ez], w: [nx, nz] };
}
function seitenMatrix(s) {
  return new Matrix4().makeBasis(V(s.u[0], 0, s.u[1]), V(0, 1, 0), V(s.w[0], 0, s.w[1])).setPosition(s.o[0], 0, s.o[1]);
}
function lokalPunkt(s, u, v, w) {
  return [s.o[0] + s.u[0] * u + s.w[0] * w, v, s.o[1] + s.u[1] * u + s.w[1] * w];
}

/* Ein Geschoss über einem Polygon. kanten[i]: { oeff: [{a, b, v0, v1, tuer, leucht}],
   turm, d, luecke: [a, b], sockel, sturz, weg }. z sammelt Geometrie und Linien. */
function polyGeschoss(pts, h, kanten, z, o = {}) {
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const K = kanten[i] || {};
    if (K.weg) continue;
    const P0 = pts[i], P1 = pts[(i + 1) % n];
    const d = K.d || WAND;
    const s = kantenSeite(P0, P1, d);
    const L = s.L;
    const vorher = kanten[(i + n - 1) % n] || {};
    const k0 = konvex(pts, i) && !vorher.weg ? (vorher.d || WAND) : 0;   // an konvexen Ecken kürzen, keine doppelten Flächen
    const m = seitenMatrix(s);
    const ziel = K.turm ? z.turm : z.wand;
    const stueck = (a0, a1, v0, v1, loecher) => {
      if (a1 - a0 < 0.01 || v1 - v0 < 0.01) return;
      const u0 = L - a1, u1 = L - a0;
      const form = new Shape();
      form.moveTo(u0, v0); form.lineTo(u1, v0); form.lineTo(u1, v1); form.lineTo(u0, v1); form.closePath();
      (loecher || []).forEach((f) => {
        const p = new Path();
        p.moveTo(f.u0, f.v0); p.lineTo(f.u1, f.v0); p.lineTo(f.u1, f.v1); p.lineTo(f.u0, f.v1); p.closePath();
        form.holes.push(p);
      });
      const g = new ExtrudeGeometry(form, { depth: d, bevelEnabled: false, curveSegments: 1 });
      g.applyMatrix4(m);
      ziel.push(g);
    };
    const teile = K.luecke ? [[k0, K.luecke[0]], [K.luecke[1], L]] : [[k0, L]];
    teile.forEach(([a0, a1]) => {
      const lo = (K.oeff || []).filter((f) => f.a > a0 + 0.05 && f.b < a1 - 0.05).map((f) => (
        { u0: L - f.b, u1: L - f.a, v0: f.v0, v1: f.v1, tuer: f.tuer, leucht: f.leucht }));
      stueck(a0, a1, 0, h, lo);
      lo.forEach((f) => {
        const q = (u, v, w) => lokalPunkt(s, u, v, w);
        z.kanten.zug([q(f.u0, f.v0, d), q(f.u1, f.v0, d), q(f.u1, f.v1, d), q(f.u0, f.v1, d)], -9, -9, true);
        const tiefe = d - 0.11;
        const gw = f.u1 - f.u0, gh = f.v1 - f.v0;
        const pg = new PlaneGeometry(gw, gh).translate((f.u0 + f.u1) / 2, (f.v0 + f.v1) / 2, tiefe);
        pg.applyMatrix4(m);
        (f.leucht ? z.glow : z.glas).push(pg);
        const r = (u, v) => q(u, v, tiefe + 0.01);
        const rz = T.rahmen;
        z.rahmen.zug([r(f.u0 + 0.04, f.v0 + 0.04), r(f.u1 - 0.04, f.v0 + 0.04), r(f.u1 - 0.04, f.v1 - 0.04), r(f.u0 + 0.04, f.v1 - 0.04)], rz[0], rz[1], true);
        if (gw > 1.45) { const um = (f.u0 + f.u1) / 2; z.rahmen.seg(r(um, f.v0 + 0.04), r(um, f.v1 - 0.04), rz[0], rz[1]); }
        if (!f.tuer && gh > 1.3) { const vm = f.v0 + gh * 0.72; z.rahmen.seg(r(f.u0 + 0.04, vm), r(f.u1 - 0.04, vm), rz[0], rz[1]); }
      });
    });
    if (K.luecke) {
      const [a, b] = K.luecke;
      const q = (aa, v) => lokalPunkt(s, L - aa, v, d);
      const unten = K.sockel || 0, oben = K.sturz || h;
      if (K.sockel) { stueck(a, b, 0, K.sockel); z.kanten.seg(q(a, K.sockel), q(b, K.sockel)); }
      if (K.sturz) { stueck(a, b, K.sturz, h); z.kanten.seg(q(a, K.sturz), q(b, K.sturz)); }
      z.kanten.seg(q(a, unten), q(a, oben));
      z.kanten.seg(q(b, unten), q(b, oben));
      /* Laibung innen sichtbar machen */
      z.kanten.seg(lokalPunkt(s, L - a, unten, 0), lokalPunkt(s, L - a, oben, 0));
      z.kanten.seg(lokalPunkt(s, L - b, unten, 0), lokalPunkt(s, L - b, oben, 0));
    }
    /* Ecke und Ringe (Ringe lassen die Lücke aus, ausser Sockel oder Sturz schliessen sie) */
    if (!o.ohneEcken) z.kanten.seg([P0[0], 0, P0[1]], [P0[0], h, P0[1]]);
    const ring = (y, satz, zu) => {
      const p = (aa) => [P0[0] + (P1[0] - P0[0]) * (aa / L), y, P0[1] + (P1[1] - P0[1]) * (aa / L)];
      if (K.luecke && !zu) { satz.seg(p(0), p(K.luecke[0])); satz.seg(p(K.luecke[1]), p(L)); } else satz.seg(p(0), p(L));
    };
    if (!o.ohneRing) {
      ring(h, o.obenKante ? z.kanten : z.fugen, !!K.sturz);
      if (!o.ohneUnten) ring(0, z.fugen, !!K.sockel);
    }
  }
  /* Decke, eingerückt (die Wände tragen bis oben) */
  if (o.decke !== false) {
    const innen = versatz(o.platte || pts, WAND);
    const form = new Shape();
    innen.forEach((p, i) => (i ? form.lineTo(p[0], -p[1]) : form.moveTo(p[0], -p[1])));
    form.closePath();
    const g = new ExtrudeGeometry(form, { depth: 0.3, bevelEnabled: false, curveSegments: 1 });
    g.rotateX(-Math.PI / 2).translate(0, h - 0.3, 0);
    z.wand.push(g);
  }
}

/* Brüstung auf dem Dach entlang eines Zuges (Teil des Grundrisses, im Uhrzeigersinn) */
function bruestung(zug, y, hoehe, dicke, z, zu) {
  const n = zug.length, m = zu ? n : n - 1;
  for (let i = 0; i < m; i++) {
    const a = zug[i], b = zug[(i + 1) % n];
    const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz), ex = dx / L, ez = dz / L;
    const ix = -ez, iz = ex;
    const g = new BoxGeometry(L, hoehe, dicke);
    g.rotateY(-Math.atan2(ez, ex));
    g.translate((a[0] + b[0]) / 2 + ix * dicke / 2, y + hoehe / 2, (a[1] + b[1]) / 2 + iz * dicke / 2);
    z.wand.push(g);
  }
  const yo = y + hoehe;
  z.kanten.zug(zug.map((p) => [p[0], yo, p[1]]), -9, -9, zu);
  /* innen: Ecken nach innen versetzt */
  const innen = zug.map((p, i) => {
    const a = zug[(i + n - 1) % n], b = zug[(i + 1) % n];
    let vx = 0, vz = 0;
    const hinzu = (p0, p1) => { const dx = p1[0] - p0[0], dz = p1[1] - p0[1], l = Math.hypot(dx, dz); vx += -dz / l; vz += dx / l; };
    if (zu || i > 0) hinzu(a, p);
    if (zu || i < n - 1) hinzu(p, b);
    const both = zu || (i > 0 && i < n - 1);
    return [p[0] + vx * dicke * (both ? 1 : 1), yo, p[1] + vz * dicke * (both ? 1 : 1)];
  });
  z.kanten.zug(innen, -9, -9, zu);
  zug.forEach((p) => z.kanten.seg([p[0], y, p[1]], [p[0], yo, p[1]]));
  if (!zu) [0, n - 1].forEach((i) => z.kanten.seg([zug[i][0], yo, zug[i][1]], innen[i]));
}

/* ---------- Grundstück ---------- */
/* Strasse entlang D-C (Süden) */
function strassenLinie(abstand, verl) {
  const D = PARZELLE[3], C = PARZELLE[2];
  const dx = C[0] - D[0], dz = C[1] - D[1], l = Math.hypot(dx, dz);
  const ux = dx / l, uz = dz / l, nx = -uz, nz = ux;   // n zeigt nach Süden
  const a = [D[0] + nx * abstand - ux * verl, D[1] + nz * abstand - uz * verl];
  const b = [C[0] + nx * abstand + ux * verl, C[1] + nz * abstand + uz * verl];
  return [a, b];
}

/* Nachbarn (Umriss im Plan, als Volumen ab Schritt 2) */
const NACHBARN = [
  { x: -9, z: -31, b: 14, t: 9.5, h: 5.6, dach: 'sattel', r: 0 },
  { x: 14.5, z: -31.5, b: 12, t: 10.5, h: 7.4, dach: 'flach', r: 0 },
  { x: -38, z: 0.5, b: 10.5, t: 14, h: 5.6, dach: 'sattel', r: 90 },
  { x: 39, z: -1.5, b: 11, t: 12.5, h: 7.6, dach: 'flach', r: 0 },
  { x: -15, z: 38, b: 12.5, t: 9, h: 5.4, dach: 'sattel', r: 0 },
  { x: 17, z: 39, b: 14, t: 9.5, h: 7.2, dach: 'flach', r: 0 }
];
const BAEUME_ALT = [[-28.5, -8, 2.3], [30.5, 10.5, 2.6], [-3, -41, 2.1], [27.5, 30.5, 2.4], [-31, 27.5, 2.0], [33, -21, 1.9]];
const BAEUME_NEU = [[-18.2, -9.0, 1.8], [17.6, 3.2, 2.0], [17.0, -9.5, 1.8], [-15.0, -12.8, 1.5], [5.5, -13.6, 1.5], [-1.2, -13.8, 1.3]];

/* Masken für den Boden: R Strasse, G Rasen, B Baufeld */
function bodenMasken(gross) {
  const N = gross ? 1536 : 1024, MIN = -64, GR = 128;
  const px = (x) => ((x - MIN) / GR) * N;
  const leinwand = () => { const c = document.createElement('canvas'); c.width = c.height = N; return c; };
  const poly = (ctx, pts) => { ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(px(p[0]), px(p[1])) : ctx.moveTo(px(p[0]), px(p[1])))); ctx.closePath(); };
  const kanal = (zeichnen) => { const c = leinwand(), ctx = c.getContext('2d'); ctx.fillStyle = '#fff'; zeichnen(ctx); return ctx.getImageData(0, 0, N, N).data; };
  const strasse = kanal((ctx) => {
    const s0 = strassenLinie(2.0, 70), s1 = strassenLinie(8.4, 70);
    poly(ctx, [s0[0], s0[1], s1[1], s1[0]]); ctx.fill();
    const t0 = strassenLinie(0, 70), t1 = strassenLinie(10.4, 70);
    ctx.globalAlpha = 0.45;
    poly(ctx, [t0[0], t0[1], s0[1], s0[0]]); ctx.fill();
    poly(ctx, [s1[0], s1[1], t1[1], t1[0]]); ctx.fill();
  });
  const rasen = kanal((ctx) => {
    poly(ctx, PARZELLE); ctx.fill();
    ctx.globalCompositeOperation = 'destination-out';
    poly(ctx, versatz(GRUND, -1.2)); ctx.fill();
    poly(ctx, rechteck({ x0: -4.9, x1: -2.7, z0: 10, z1: 18 })); ctx.fill();          // Weg zum Eingang
    poly(ctx, rechteck({ x0: 2.6, x1: 21, z0: 10.4, z1: 18 })); ctx.fill();           // Vorplatz und Parkplätze
  });
  const baufeld = kanal((ctx) => { poly(ctx, versatz(PARZELLE, GRENZ)); ctx.fill(); });
  const out = new Uint8Array(N * N * 4);
  for (let i = 0; i < N * N; i++) {
    out[i * 4] = strasse[i * 4 + 3];
    out[i * 4 + 1] = rasen[i * 4 + 3];
    out[i * 4 + 2] = baufeld[i * 4 + 3];
    out[i * 4 + 3] = 255;
  }
  const c = leinwand(), ctx = c.getContext('2d');
  const bild = ctx.createImageData(N, N);
  bild.data.set(out);
  ctx.putImageData(bild, 0, 0);
  const tex = new CanvasTexture(c);
  tex.flipY = false;
  tex.colorSpace = NoColorSpace;
  tex.magFilter = LinearFilter;
  tex.generateMipmaps = true;
  return { tex, box: [MIN, MIN, GR] };
}

/* ---------- Beschriftungen im Plan ---------- */
function marken(flaecheText) {
  const A = PARZELLE[0], B = PARZELLE[1], C = PARZELLE[2], D = PARZELLE[3];
  const g = versatz(PARZELLE, GRENZ);
  const mitte = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const ab = mitte(A, B), da = mitte(D, A);
  const sm = strassenLinie(5.2, 0);
  const W1 = GRUND[7];
  return [
    { text: 'Grundstück', unter: flaecheText, p: [0.5, 0, -1.0], z: [0.46, 0.6, 1.3, 1.5], k: 'titel', wichtig: 1 },
    { text: '42.53', p: [ab[0], 0, ab[1] - 3.6], dir: [B[0] - A[0], 0, B[1] - A[1]], z: [0.5, 0.62, 1.1, 1.3], k: 'mass' },
    { text: '32.02', p: [da[0] - 3.6, 0, da[1]], dir: [A[0] - D[0], 0, A[1] - D[1]], z: [0.52, 0.64, 1.1, 1.3], k: 'mass' },
    { text: 'Strasse', p: [(sm[0][0] + sm[1][0]) / 2 + 6, 0, (sm[0][1] + sm[1][1]) / 2], dir: [sm[1][0] - sm[0][0], 0, sm[1][1] - sm[0][1]], z: [0.36, 0.52, 2.6, 2.8], k: 'leise', wichtig: 1 },
    { text: 'Grenzabstand 4.00 m', p: [(D[0] + C[0] + g[3][0] + g[2][0]) / 4 + 7, 0, (D[1] + C[1] + g[3][1] + g[2][1]) / 4], dir: [C[0] - D[0], 0, C[1] - D[1]], z: [1.36, 1.46, 2.55, 2.75], k: 'grenz', wichtig: 1 },
    { text: 'Baufeld', p: [-14.2, 0, 9.4], z: [1.44, 1.54, 2.55, 2.75], k: 'feld' },
    { text: 'Baugespann', p: [TURM.x1, TURM.h, TURM.z1], z: [2.42, 2.52, 3.0, 3.08], k: 'marke', wichtig: 1, rechts: 1 },
    { text: '+13.30', p: [TURM.x0, TURM.h, TURM.z1], z: [2.48, 2.58, 3.0, 3.08], k: 'kote', links: 1 },
    { text: '+9.75', p: [W1[0], 9.75, W1[1]], z: [2.5, 2.6, 3.0, 3.08], k: 'kote', links: 1 },
    { text: 'Baugrube', p: [GRUBE.x0, 0, GRUBE.z1], z: [3.06, 3.12, 3.22, 3.28], k: 'leise', wichtig: 1, links: 1 },
    { text: 'EG ±0.00', p: [W1[0], 0, W1[1]], z: [3.34, 3.38, 3.98, 4.06], k: 'kote', links: 1, wichtig: 1 },
    { text: '1. OG +3.10', p: [W1[0], 3.1, W1[1]], z: [3.44, 3.48, 3.98, 4.06], k: 'kote', links: 1 },
    { text: '2. OG +6.20', p: [W1[0], 6.2, W1[1]], z: [3.54, 3.58, 3.98, 4.06], k: 'kote', links: 1 },
    { text: 'Attika +9.30', p: [W1[0], 9.3, W1[1]], z: [3.64, 3.68, 3.98, 4.06], k: 'kote', links: 1, wichtig: 1 }
  ];
}

/* ---------- Kamera ---------- */
/* Haltepunkte der Schritte 1 bis 5: Blickrichtung, Ziel, Punkte, die ins Bild müssen.
   Schritt 6 steht dort, wo das Foto aufgenommen wurde (siehe FOTO). */
const BF = versatz(PARZELLE, GRENZ);
const KAMERA = [
  { az: 0, azHoch: -90, el: 89.2, fov: 26, ziel: [0.5, 0, 4.0], punkte: [[-24.5, 0, -19.5], [25.5, 0, -19.5], [25.5, 0, 26.5], [-24.5, 0, 26.5]], rand: 1.02, drift: [0, 0, 0.97] },
  { az: -24, el: 47, fov: 26, ziel: [0.5, 0, 0], punkte: [[-22, 0, -16], [22.5, 0, -17], [23, 0, 15.5], [-22, 0, 16.5], [0, 3, 0]], rand: 1.03, drift: [3, -1, 0.98] },
  { az: -34, el: 26, fov: 26, ziel: [0, 4.8, 0], punkte: BF.map((p) => [p[0], 0, p[1]]).concat([[TURM.x0, TURM.h, TURM.z1], [TURM.x1, TURM.h, TURM.z1], [10.6, 9.75, -10.6], [-10.3, 9.75, -10.6]]), rand: 1.04, drift: [3, -0.5, 0.98] },
  { az: 30, el: 24, fov: 26, ziel: [-1.5, 5.0, 0], punkte: [[-10.3, -0.5, -10.6], [10.6, -0.5, -10.6], [10.6, -0.5, 10.5], [-10.3, -0.5, 10.5], [10.6, 13.3, -10.6], [-10.3, 13.3, 10.5], [KRAN.x, KRAN.hoehe + 3.6, KRAN.z]], rand: 1.05, drift: [4, -0.5, 0.98] },
  { az: -46, el: 12, fov: 24, ziel: [0, 5.0, 0.5], punkte: [[-10.3, 0, -10.6], [10.6, 0, -10.6], [10.6, 0, 10.5], [-10.3, 0, 10.5], [10.6, 13.3, -10.6], [-10.3, 13.3, 10.5], [-18.2, 4, -9.0], [17.6, 4, 3.2]], rand: 1.06, drift: [3.5, 0, 0.985],
    hoch: [[-10.3, 0, -10.6], [10.6, 0, -10.6], [10.6, 0, 10.5], [-10.3, 0, 10.5], [-10.3, 13.3, -10.6], [10.6, 13.3, -10.6], [10.6, 13.3, 10.5], [-10.3, 13.3, 10.5], [-12, 0, 14]] }
];
/* Standort des Fotos (Würenlingen, fertig 2024): aus den Fluchtpunkten des Fotos
   bestimmt, Kamera auf 1.5 m Höhe. */
const FOTO = { pos: [-17.26, 1.5, 20.94], ziel: [-8.71, 6.29, 10.5], fov: 44.5, bw: 1200, bh: 900 };

/* ---------- Start ---------- */
function start(box, opt = {}) {
  const klein = !!opt.klein;
  /* Fläche um das Modell: Ton des Abschnitts (opt.grund, #rrggbb), sonst weiss */
  const FLAECHE = /^#[0-9a-f]{6}$/i.test(opt.grund || '') ? opt.grund : F.rand;
  const grundSrgb = 'vec3( ' + [1, 3, 5].map((i) => (parseInt(FLAECHE.substr(i, 2), 16) / 255).toFixed(4)).join(', ') + ' )';
  const Q = qualitaet();
  let renderer;
  try {
    renderer = new WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: !!opt.aufnahme });
  } catch (e) {
    return null;
  }
  if (!renderer.getContext()) return null;
  const weg = { geo: [], stoff: [], lin: [], tex: [] };
  const dpr = Math.min(window.devicePixelRatio || 1, opt.dpr || (klein ? 1.5 : 2));
  renderer.setPixelRatio(dpr);
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  renderer.setClearColor(new Color(FLAECHE), 1);
  const cv = renderer.domElement;
  cv.className = 'ph3__cv';
  cv.setAttribute('aria-hidden', 'true');
  cv.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:100%;display:block;';
  box.appendChild(cv);

  const scene = new Scene();
  scene.background = new Color(FLAECHE);
  const cam = new PerspectiveCamera(26, 1, 0.8, 900);

  /* Himmel mit Wolken als Umgebung: Spiegelungen im Glas, ab Schritt 5 auch das weiche Licht.
     Die Sonne steht darin dort, wo sie am Schluss steht (später Nachmittag, Westsüdwest). */
  const sonneEnde = V(Math.sin(248 * GRAD) * Math.cos(23 * GRAD), Math.sin(23 * GRAD), -Math.cos(248 * GRAD) * Math.cos(23 * GRAD));
  const env = himmelUmgebung(renderer, { sonne: sonneEnde, groesse: klein ? 128 : 256 });
  scene.environment = env.texture;
  scene.environmentIntensity = 0;
  const rausch = rauschTextur(), putz = putzTextur();
  const echtU = { value: 0 };   // 0 Plan und Modell, 1 fertiges Haus wie ein Rendering

  /* Licht */
  const himmel = new HemisphereLight('#ffffff', '#e2ded7', 2.2);
  scene.add(himmel);
  const sonne = new DirectionalLight('#fffaf3', 2.4);
  sonne.castShadow = true;
  const sm = klein || Q.mobil ? 1024 : 2048;
  sonne.shadow.mapSize.set(sm, sm);
  Object.assign(sonne.shadow.camera, { left: -38, right: 38, top: 38, bottom: -38, near: 1, far: 200 });
  sonne.shadow.bias = -0.0004;
  sonne.shadow.normalBias = 0.03;
  sonne.shadow.radius = klein ? 2.5 : 4;
  sonne.shadow.intensity = 1;
  scene.add(sonne, sonne.target);

  /* gemeinsame Werte der Linien */
  const gem = { uZeit: { value: 0 }, uRadA: { value: 42 }, uRadB: { value: 68 } };
  const linien = [];
  function satz(s, o, eltern) {
    if (s.leer) return null;
    const l = s.bauen(gem, o, weg);
    (eltern || scene).add(l);
    linien.push(l);
    return l;
  }
  /* Umgebung verblasst nach aussen ins Weiss der Seite */
  const fern = { uFernA: { value: 17 }, uFernB: { value: 50 }, uFernMax: { value: 0.8 } };
  function verblassen(m) {
    const vor = Object.prototype.hasOwnProperty.call(m, 'onBeforeCompile') ? m.onBeforeCompile : null;
    const schluessel = Object.prototype.hasOwnProperty.call(m, 'customProgramCacheKey') ? m.customProgramCacheKey() : '';
    m.onBeforeCompile = (sh, r) => {
      if (vor) vor.call(m, sh, r);
      Object.assign(sh.uniforms, fern);
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec2 vFern;')
        .replace('#include <project_vertex>', '#include <project_vertex>\nvFern = ( modelMatrix * vec4( transformed, 1.0 ) ).xz;');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec2 vFern;\nuniform float uFernA; uniform float uFernB; uniform float uFernMax;')
        .replace('#include <colorspace_fragment>', '#include <colorspace_fragment>\nfloat fernK = uFernMax * smoothstep( uFernA, uFernB, length( vFern ) );\n#ifdef TONE_MAPPING\ngl_FragColor.rgb = mix( gl_FragColor.rgb, ' + grundSrgb + ', fernK );\n#else\ngl_FragColor.a *= 1.0 - fernK;\n#endif');
    };
    m.customProgramCacheKey = () => 'ph-fern' + FLAECHE + schluessel;
    return m;
  }
  /* Putz und Beton mit feinem Korn (Relief aus der Rauschtextur, ohne fremde Dateien) */
  function korn(m, skala, staerke) {
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uPutz = { value: putz };
      sh.uniforms.uKorn = echtU;
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vKP;\nvarying vec3 vKN;')
        .replace('#include <project_vertex>', '#include <project_vertex>\nvKP = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;\nvKN = normalize( mat3( modelMatrix ) * objectNormal );');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vKP;\nvarying vec3 vKN;\nuniform sampler2D uPutz;\nuniform float uKorn;\n' + GLSL_PUTZ)
        .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize( mat3( viewMatrix ) * putzNormale( normalize( vKN ), vKP, uPutz, ' + skala.toFixed(2) + ', ' + staerke.toFixed(2) + ' * ( 0.45 + 0.55 * uKorn ) ) );');
    };
    m.customProgramCacheKey = () => 'ph-korn-' + skala + '-' + staerke;
    return m;
  }
  const stoff = (farbe, o = {}) => {
    const m = new MeshStandardMaterial(Object.assign({ color: farbe, roughness: 0.92, metalness: 0, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }, o));
    weg.stoff.push(m);
    return m;
  };
  const netz = (geos, m, schatten = true) => {
    geos = geos.map((x) => { if (!x.index) return x; const n = x.toNonIndexed(); x.dispose(); return n; });
    geos.forEach((x) => { if (x.groups) x.clearGroups(); });
    const g = geos.length === 1 ? geos[0] : mergeGeometries(geos, false);
    if (geos.length > 1) geos.forEach((x) => x.dispose());
    weg.geo.push(g);
    const me = new Mesh(g, m);
    me.castShadow = schatten;
    me.receiveShadow = true;
    return me;
  };

  /* ---------- Boden: Papier mit Raster, Masken, Schatten, Baugrube ---------- */
  const masken = bodenMasken(!klein);
  weg.tex.push(masken.tex);
  const bu = {
    uPapier: { value: new Color(F.papier) }, uRand: { value: new Color(FLAECHE) }, uRasterFarbe: { value: new Color(F.raster) },
    uRaster: { value: 0 }, uMasken: { value: masken.tex }, uMaskBox: { value: new Vector3(masken.box[0], masken.box[1], masken.box[2]) },
    uStrasse: { value: 0 }, uStrassenFarbe: { value: new Color(F.strasse) }, uRasen: { value: 0 }, uRasenFarbe: { value: new Color(F.rasen) },
    uBaufeld: { value: 0 }, uBaufeldFarbe: { value: new Color(F.baufeld) }, uLoch: { value: 0 },
    uGrube: { value: new Vector3() }, uGrube2: { value: new Vector2() }, uAO: { value: 0 },
    uSchatten: { value: 0.5 }, uSchattenFarbe: { value: new Color(F.schatten) },
    uRadA: gem.uRadA, uRadB: gem.uRadB,
    uEcht: echtU, uRausch: { value: rausch }, uHimmelB: { value: 0 }, uSonneB: { value: 0 }, uSonneFarbe: { value: new Color(1, 1, 1) }
  };
  /* Grundstück als Feld (für den Belag): Abstand zu den Kanten, innen positiv */
  const feldGlsl = (() => {
    const c = PARZELLE.reduce((a, q) => [a[0] + q[0] / 4, a[1] + q[1] / 4], [0, 0]);
    const d = PARZELLE.map((a, i) => {
      const b = PARZELLE[(i + 1) % 4], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      let nx = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l;
      if (nx * (c[0] - a[0]) + nz * (c[1] - a[1]) < 0) { nx = -nx; nz = -nz; }
      return 'dot( vec2( ' + nx.toFixed(5) + ', ' + nz.toFixed(5) + ' ), p - vec2( ' + a[0].toFixed(2) + ', ' + a[1].toFixed(2) + ' ) )';
    });
    return 'float imFeld( vec2 p ) { return smoothstep( 0.35, 0.6, min( min( ' + d[0] + ', ' + d[1] + ' ), min( ' + d[2] + ', ' + d[3] + ' ) ) ); }';
  })();
  const ao = (r) => 'kastenAbstand( w, vec4( ' + [r[0], r[1], r[2], r[3]].map((v) => v.toFixed(2)).join(', ') + ' ) )';
  const bodenStoff = new ShadowMaterial();
  bodenStoff.transparent = false;
  bodenStoff.polygonOffset = true;
  bodenStoff.polygonOffsetFactor = 2;
  bodenStoff.polygonOffsetUnits = 2;
  bodenStoff.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, bu);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vWelt;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWelt = ( modelMatrix * vec4( transformed, 1.0 ) ).xz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', [
        '#include <common>',
        'varying vec2 vWelt;',
        'uniform vec3 uPapier; uniform vec3 uRand; uniform vec3 uRasterFarbe; uniform float uRaster;',
        'uniform sampler2D uMasken; uniform vec3 uMaskBox;',
        'uniform float uStrasse; uniform vec3 uStrassenFarbe; uniform float uRasen; uniform vec3 uRasenFarbe;',
        'uniform float uBaufeld; uniform vec3 uBaufeldFarbe; uniform float uLoch; uniform vec3 uGrube; uniform vec2 uGrube2;',
        'uniform float uAO; uniform float uSchatten; uniform vec3 uSchattenFarbe; uniform float uRadA; uniform float uRadB;',
        'float kastenAbstand( vec2 p, vec4 r ) { vec2 d = max( max( r.xy - p, p - r.zw ), 0.0 ); return length( d ); }',
        'uniform float uEcht; uniform sampler2D uRausch; uniform float uHimmelB; uniform float uSonneB; uniform vec3 uSonneFarbe;',
        'float fugeL( float v ) { float d = abs( fract( v - 0.5 ) - 0.5 ) / max( fwidth( v ), 1e-4 ); return 1.0 - smoothstep( 0.3, 1.3, d ); }',
        feldGlsl
      ].join('\n'))
      .replace('gl_FragColor = vec4( color, opacity * ( 1.0 - getShadowMask() ) );', [
        'vec2 w = vWelt;',
        'if ( uLoch > 0.5 && w.x > uGrube.x && w.x < uGrube.y && w.y > uGrube.z && w.y < uGrube2.x ) discard;',
        'float r = length( w );',
        'float fade = 1.0 - smoothstep( uRadA, uRadB, r );',
        'vec3 c = uPapier;',
        'vec2 q = w / 5.0;',
        'vec2 gq = abs( fract( q - 0.5 ) - 0.5 ) / fwidth( q );',
        'float linie = 1.0 - min( min( gq.x, gq.y ), 1.0 );',
        'c = mix( c, uRasterFarbe, linie * uRaster );',
        'vec4 m = texture2D( uMasken, ( w - uMaskBox.xy ) / uMaskBox.z );',
        'c = mix( c, uStrassenFarbe, m.r * uStrasse );',
        'c = mix( c, uRasenFarbe, m.g * uRasen );',
        'c = mix( c, uBaufeldFarbe, m.b * uBaufeld );',
        'float ab = min( min( ' + ao([-10.3, -10.6, 10.6, 6.2]) + ', ' + ao([1.4, 6.2, 10.6, 9.2]) + ' ), ' + ao([-7.4, 6.2, 1.4, 10.5]) + ' );',
        'c *= 1.0 - uAO * 0.16 * exp( -ab * 1.5 );',
        'float sh = 1.0 - getShadowMask();',
        'c = mix( c, c * uSchattenFarbe, sh * uSchatten );',
        /* fertiges Haus: Rasen, Belag und Kies auf dem Grundstück, Trottoir und Asphalt, Licht von Sonne und Himmel */
        'if ( uEcht > 0.001 ) {',
        /* Modellbrett: heller Karton mit feinem Korn, Belag mit feinen Fugen, Kiesstreifen am Haus,
           Trottoir und Strasse etwas grauer. Keine Farben ausser Grau: ein weisses Architekturmodell. */
        '  vec4 n2 = texture2D( uRausch, w * 0.21 + 0.37 );',
        '  vec4 n3 = texture2D( uRausch, w * 1.3 + 0.11 );',
        '  vec3 e = vec3( 0.72, 0.716, 0.7 ) * ( 0.985 + 0.03 * n3.b );',
        '  float inP = imFeld( w );',
        '  float fu = max( fugeL( w.x / 0.5 ), fugeL( w.y / 0.5 ) );',
        '  vec3 belag = vec3( 0.64, 0.636, 0.622 ) * ( 0.99 + 0.02 * n2.r ) * ( 1.0 - 0.07 * fu );',
        '  vec3 kies = vec3( 0.58, 0.575, 0.56 ) * ( 0.94 + 0.12 * n3.b );',
        '  belag = mix( kies, belag, smoothstep( 0.85, 1.05, ab ) );',
        '  e = mix( e, belag, inP * ( 1.0 - m.g ) );',
        '  float str = smoothstep( 0.72, 0.9, m.r ), tro = smoothstep( 0.25, 0.4, m.r ) * ( 1.0 - str );',
        '  e = mix( e, vec3( 0.67, 0.665, 0.65 ), tro );',
        '  e = mix( e, vec3( 0.55, 0.55, 0.545 ) * ( 0.98 + 0.04 * n2.r ), str );',
        '  vec3 L = vec3( 0.9, 0.95, 1.08 ) * uHimmelB + uSonneFarbe * uSonneB * ( 1.0 - sh * 0.94 );',
        '  vec3 eL = e * L * ( 1.0 - uAO * 0.42 * exp( -ab * 1.25 ) );',
        '  #ifdef TONE_MAPPING',
        '  eL = toneMapping( eL );',
        '  #endif',
        '  c = mix( c, eL, uEcht );',
        '}',
        '#ifdef TONE_MAPPING',
        'c = mix( uRand, c, fade );',
        'gl_FragColor = vec4( c, 1.0 );',
        '#else',
        'gl_FragColor = vec4( c, fade );',
        '#endif'
      ].join('\n'))
      .replace('#include <tonemapping_fragment>', '');
  };
  bodenStoff.customProgramCacheKey = () => 'ph-boden';
  weg.stoff.push(bodenStoff);
  const bodenGeo = new PlaneGeometry(260, 260).rotateX(-Math.PI / 2);
  weg.geo.push(bodenGeo);
  const boden = new Mesh(bodenGeo, bodenStoff);
  boden.receiveShadow = true;
  scene.add(boden);

  /* ---------- Situationsplan ---------- */
  const Y = 0.03;
  const plan = new Striche(F.tinte);
  plan.zug(PARZELLE.map((p) => [p[0], Y, p[1]]), T.parzelle[0], T.parzelle[1], true);
  const punkte = new Striche(F.tinte);
  PARZELLE.forEach((p, i) => {
    const t0 = T.punkte[0] + i * 0.015;
    punkte.kreis(p[0], Y, p[1], 0.42, t0, t0 + 0.03, 18);
  });
  /* Masse mit Querstrichen wie in den eigenen Plänen */
  const mass = new Striche(F.tinte);
  function masslinie(a, b, ab, t0, t1) {
    const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz), ux = dx / l, uz = dz / l;
    const nx = uz, nz = -ux;   // nach aussen
    const pa = [a[0] + nx * ab, a[1] + nz * ab], pb = [b[0] + nx * ab, b[1] + nz * ab];
    mass.seg([a[0] + nx * 0.8, Y, a[1] + nz * 0.8], [a[0] + nx * (ab + 0.9), Y, a[1] + nz * (ab + 0.9)], t0, t0 + 0.04);
    mass.seg([b[0] + nx * 0.8, Y, b[1] + nz * 0.8], [b[0] + nx * (ab + 0.9), Y, b[1] + nz * (ab + 0.9)], t0, t0 + 0.04);
    mass.seg([pa[0] - ux * 0.9, Y, pa[1] - uz * 0.9], [pb[0] + ux * 0.9, Y, pb[1] + uz * 0.9], t0 + 0.02, t1);
    [pa, pb].forEach((p) => {
      const s = 0.55;
      mass.seg([p[0] - (ux + nx) * s, Y, p[1] - (uz + nz) * s], [p[0] + (ux + nx) * s, Y, p[1] + (uz + nz) * s], t1 - 0.02, t1);
    });
  }
  masslinie(PARZELLE[0], PARZELLE[1], 2.4, T.masse[0], T.masse[1]);
  masslinie(PARZELLE[3], PARZELLE[0], 2.4, T.masse[0] + 0.03, T.masse[1] + 0.03);

  /* Strasse */
  const strasse = new Striche(F.leise);
  [[2.0, 60], [8.4, 60], [10.4, 60]].forEach((s, i) => {
    const l = strassenLinie(s[0], s[1]);
    strasse.seg([l[0][0], Y, l[0][1]], [l[1][0], Y, l[1][1]], T.strasse[0] + i * 0.03, T.strasse[1] + i * 0.03);
  });
  const mitte = new Striche(F.leise);
  { const l = strassenLinie(5.2, 60); mitte.seg([l[0][0], Y, l[0][1]], [l[1][0], Y, l[1][1]], T.strasse[0] + 0.05, T.strasse[1] + 0.05); }

  /* Nachbarparzellen und Häuser */
  const nach = new Striche(F.leise);
  const [A, B, C, D] = PARZELLE;
  [
    [A, [-22.2, -52]], [B, [22.6, -54]], [[0.2, -16.25], [0.6, -54]], [A, [-62, -14.4]], [D, [-62, 17.4]],
    [B, [62, -18.4]], [C, [62, 14.6]], [[-40, -14.9], [-41, -54]], [[40, -17.6], [41, -55]]
  ].forEach((l, i) => {
    const t0 = T.nachbarn[0] + (i % 5) * 0.03;
    nach.seg([l[0][0], Y, l[0][1]], [l[1][0], Y, l[1][1]], t0, t0 + 0.16);
  });
  { const s = strassenLinie(10.4, 0); [-34, 2, 33].forEach((x, i) => { const t0 = T.nachbarn[0] + 0.05 + i * 0.03; nach.seg([x, Y, lerp(s[0][1], s[1][1], (x - s[0][0]) / (s[1][0] - s[0][0]))], [x + 0.6, Y, 58], t0, t0 + 0.14); }); }
  const hausPlan = new Striche(F.leise);
  NACHBARN.forEach((n, i) => {
    const b = n.r ? n.t : n.b, t = n.r ? n.b : n.t;
    const p = [[n.x - b / 2, Y, n.z - t / 2], [n.x + b / 2, Y, n.z - t / 2], [n.x + b / 2, Y, n.z + t / 2], [n.x - b / 2, Y, n.z + t / 2]];
    const t0 = T.haeuser[0] + i * 0.03;
    hausPlan.zug(p, t0, t0 + 0.12, true);
    if (n.dach === 'sattel') {
      if (n.r) hausPlan.seg([n.x, Y, n.z - t / 2], [n.x, Y, n.z + t / 2], t0 + 0.1, t0 + 0.14);
      else hausPlan.seg([n.x - b / 2, Y, n.z], [n.x + b / 2, Y, n.z], t0 + 0.1, t0 + 0.14);
    }
  });
  BAEUME_ALT.forEach((b, i) => { const t0 = T.baeume[0] + i * 0.025; hausPlan.kreis(b[0], Y, b[1], b[2], t0, t0 + 0.08, 28); });

  /* Grenzabstand, Fussabdruck */
  const grenz = new Striche(F.grenz);
  grenz.zug(BF.map((p) => [p[0], Y, p[1]]), T.grenz[0], T.grenz[1], true);
  const fuss = new Striche(F.marke);
  fuss.zug(GRUND.map((p) => [p[0], Y, p[1]]), T.fuss[0], T.fuss[1], true);

  const lPlan = satz(plan, { breite: klein ? 1.5 : 1.7 });
  const lPunkte = satz(punkte, { breite: 1.2 });
  const lMass = satz(mass, { breite: 1 });
  const lStrasse = satz(strasse, { breite: 1, deckkraft: 0.75 });
  const lMitte = satz(mitte, { breite: 1, deckkraft: 0.6, strich: [2.0, 1.6] });
  const lNach = satz(nach, { breite: 1, deckkraft: 0.7 });
  const lHausPlan = satz(hausPlan, { breite: 1, deckkraft: 0.75 });
  const lGrenz = satz(grenz, { breite: klein ? 1.3 : 1.5, strich: [0.9, 0.6] });
  const lFuss = satz(fuss, { breite: klein ? 2.2 : 2.6 });

  /* ---------- Umgebung als Volumen ---------- */
  const umgStoff = verblassen(stoff(F.umgebung, { roughness: 1 }));
  const umgebung = [], umgKanten = [], hausKanten = [];
  NACHBARN.forEach((n, i) => {
    const g = new Group();
    g.position.set(n.x, 0, n.z);
    g.rotation.y = n.r * GRAD;
    const geos = [], k = new Striche(F.tinte);
    const b = n.b, t = n.t, h = n.h;
    if (n.dach === 'sattel') {
      const f = new Shape();
      const first = h + 3.2;
      f.moveTo(-t / 2, 0); f.lineTo(t / 2, 0); f.lineTo(t / 2, h); f.lineTo(0, first); f.lineTo(-t / 2, h); f.closePath();
      const eg = new ExtrudeGeometry(f, { depth: b, bevelEnabled: false });
      eg.rotateY(Math.PI / 2).translate(-b / 2, 0, 0);
      geos.push(eg);
      [-b / 2, b / 2].forEach((x) => k.zug([[x, 0, t / 2], [x, h, t / 2], [x, first, 0], [x, h, -t / 2], [x, 0, -t / 2]], -9, -9, false));
      [[h, t / 2], [first, 0], [h, -t / 2], [0, t / 2], [0, -t / 2]].forEach((p) => k.seg([-b / 2, p[0], p[1]], [b / 2, p[0], p[1]]));
    } else {
      geos.push(new BoxGeometry(b, h, t).translate(0, h / 2, 0));
      const e = [[-b / 2, -t / 2], [b / 2, -t / 2], [b / 2, t / 2], [-b / 2, t / 2]];
      e.forEach((p) => k.seg([p[0], 0, p[1]], [p[0], h, p[1]]));
      k.zug(e.map((p) => [p[0], h, p[1]]), -9, -9, true);
    }
    g.add(netz(geos, umgStoff));
    umgKanten.push(satz(k, { breite: 1, deckkraft: 0.24 }, g));
    g.userData.t0 = T.umgebung[0] + i * 0.05;
    scene.add(g);
    umgebung.push(g);
  });

  /* Bäume als flache Silhouetten: im Modell weiss, am fertigen Haus grün; sie wachsen über t */
  const baumListe = BAEUME_ALT.map((b, i) => {
    const r = b[2] * 0.82, t0 = T.umgebung[0] + 0.1 + i * 0.04;
    return { x: b[0], z: b[1], hoehe: r * 3.0, breite: r * 2.3, samen: 5 + i * 7, form: i % 3 === 1 ? 'schlank' : 'rund', t0, t1: t0 + 0.3 };
  }).concat(BAEUME_NEU.map((b, i) => {
    const t0 = T.neueBaeume[0] + i * 0.04;
    return { x: b[0], z: b[1], hoehe: b[2] * 3.0, breite: b[2] * 2.3, samen: 61 + i * 5, form: i % 2 ? 'schlank' : 'rund', t0, t1: t0 + 0.14 };
  }));
  const baeume = silhouetten(baumListe, rausch, {
    zeit: gem.uZeit, echt: { value: 0 }, modell: new Color(1.3, 1.33, 1.27),
    dunkel: new Color(0.07, 0.1, 0.05), hell: new Color(0.2, 0.26, 0.12), stamm: new Color(0.08, 0.07, 0.06)
  });
  baeume.u.uFern.value.set(gem.uRadA.value - 4, gem.uRadB.value, 1);
  baeume.stoff.fragmentShader = baeume.stoff.fragmentShader.replace('mix( gl_FragColor.rgb, vec3( 1.0 ), fernK )', 'mix( gl_FragColor.rgb, ' + grundSrgb + ', fernK )');
  weg.geo.push(baeume.geo);
  weg.stoff.push(baeume.stoff, baeume.tiefe);
  scene.add(baeume.mesh);

  /* ---------- Baugespann ---------- */
  const gespann = new Striche(F.marke);
  const [N1, N2, E, S1, T1, T2, T3, W1] = GRUND;
  const yb = 9.75, ya = 12.65;
  const stangen = [
    [N1, yb], [N2, yb], [E, yb], [S1, yb], [T3, yb], [W1, yb],
    [T1, TURM.h], [T2, TURM.h], [[TURM.x0, TURM.z0], TURM.h], [[TURM.x1, TURM.z0], TURM.h],
    [[ATTIKA.x0, ATTIKA.z0], ya], [[ATTIKA.x1, ATTIKA.z0], ya], [[ATTIKA.x1, ATTIKA.z1], ya], [[ATTIKA.x0, ATTIKA.z1], ya]
  ];
  stangen.forEach(([p, h], i) => {
    const t0 = T.pfosten[0] + (i / stangen.length) * 0.22;
    gespann.seg([p[0], 0, p[1]], [p[0], h, p[1]], t0, t0 + 0.16);
  });
  const lz3 = (pts, y) => pts.map((p) => [p[0], y, p[1]]);
  gespann.zug(lz3([T3, W1, N1, N2, E, S1], yb), T.latten[0], T.latten[1], false);
  gespann.zug(lz3(rechteck(TURM), TURM.h), T.latten[0] + 0.04, T.latten[1], true);
  gespann.zug(lz3(rechteck(ATTIKA), ya), T.latten[0] + 0.02, T.latten[1], true);
  /* kurze Profilstücke an den Ecken (Dachlinie nach aussen verlängert) */
  [[N1, -1, -1], [N2, 1, -1], [E, 1, 1], [W1, -1, 1]].forEach(([p, sx, sz]) => {
    gespann.seg([p[0], yb, p[1]], [p[0] + sx * 0.9, yb, p[1]], T.latten[1] - 0.04, T.latten[1]);
    gespann.seg([p[0], yb, p[1]], [p[0], yb, p[1] + sz * 0.9], T.latten[1] - 0.04, T.latten[1]);
  });
  const lGespann = satz(gespann, { breite: klein ? 1.4 : 1.6 });

  /* ---------- Baugrube ---------- */
  const grubeGruppe = new Group();
  scene.add(grubeGruppe);
  {
    const { x0, x1, z0, z1 } = GRUBE, e = 1.15;
    const pos = [];
    const quad = (a, b, c, d) => pos.push(...a, ...b, ...c, ...a, ...c, ...d);
    const o = (x, z) => [x, 0, z], u = (x, z) => [x, -1, z];
    quad(o(x0, z0), u(x0 + e, z0 + e), u(x1 - e, z0 + e), o(x1, z0));
    quad(o(x1, z0), u(x1 - e, z0 + e), u(x1 - e, z1 - e), o(x1, z1));
    quad(o(x1, z1), u(x1 - e, z1 - e), u(x0 + e, z1 - e), o(x0, z1));
    quad(o(x0, z1), u(x0 + e, z1 - e), u(x0 + e, z0 + e), o(x0, z0));
    quad(u(x0 + e, z0 + e), u(x0 + e, z1 - e), u(x1 - e, z1 - e), u(x1 - e, z0 + e));
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(pos, 3));
    g.computeVertexNormals();
    weg.geo.push(g);
    const me = new Mesh(g, stoff(F.grube, { roughness: 1, polygonOffset: false }));
    me.receiveShadow = true;
    grubeGruppe.add(me);
    const k = new Striche(F.tinte);
    k.zug([[x0, 0.02, z0], [x1, 0.02, z0], [x1, 0.02, z1], [x0, 0.02, z1]], -9, -9, true);
    k.zug([[x0 + e, -1, z0 + e], [x1 - e, -1, z0 + e], [x1 - e, -1, z1 - e], [x0 + e, -1, z1 - e]], -9, -9, true);
    [[x0, z0, 1, 1], [x1, z0, -1, 1], [x1, z1, -1, -1], [x0, z1, 1, -1]].forEach((p) => k.seg([p[0], 0.02, p[1]], [p[0] + p[2] * e, -1, p[1] + p[3] * e]));
    satz(k, { breite: 1, deckkraft: 0.45 }, grubeGruppe);
  }
  grubeGruppe.scale.y = 0.001;
  grubeGruppe.visible = false;

  /* ---------- Das Haus ---------- */
  const wandStoff = korn(stoff(F.rohbau), 2.1, 0.42);
  const ugStoff = korn(stoff(F.rohbauUg), 3.0, 0.3);
  const turmStoff = korn(stoff(F.turmRoh), 2.1, 0.42);
  const glasStoff = stoff(F.glas, { roughness: 0.05, metalness: 0.1, envMapIntensity: 0.75, transparent: true, opacity: 0, polygonOffset: false, depthWrite: true });
  const glowStoff = stoff('#3a3f3e', { roughness: 0.08, metalness: 0.08, envMapIntensity: 0.7, transparent: true, opacity: 0, polygonOffset: false, emissive: new Color('#ffd49e'), emissiveIntensity: 0 });
  const glasTurmStoff = stoff(F.glasTurm, { roughness: 0.03, metalness: 0.15, envMapIntensity: 1.5, transparent: true, opacity: 0, polygonOffset: false, depthWrite: true });
  [glasStoff, glowStoff, glasTurmStoff].forEach((m, i) => {
    m.onBeforeCompile = (sh) => { sh.fragmentShader = himmelSpiegel(sh.fragmentShader); };
    m.customProgramCacheKey = () => 'ph-glas-' + i;
  });

  let zaehler = 0;
  const lz = () => ((zaehler++ * 7919) % 13) < 4;   // gut jedes vierte Fenster leuchtet am Schluss leicht
  const fenster = (a, b, v0, v1, leucht) => ({ a, b, v0, v1, leucht: leucht == null ? lz() : leucht });
  const tuer = (a, b, leucht) => ({ a, b, v0: 0.04, v1: 2.36, tuer: 1, leucht: leucht == null ? lz() : leucht });
  const mitten = (cs, w, v0, v1) => cs.map((c) => fenster(c - w / 2, c + w / 2, v0, v1));
  /* Öffnungen je Kante, Masse ab dem Anfang der Kante */
  function kantenGeschoss(gi) {
    return [
      { oeff: mitten([2.2, 6.3, 10.45, 14.6, 18.7], 1.0, 1.1, 2.5) },                                     // Nord
      { oeff: [tuer(3.0, 5.4), fenster(8.2, 9.4, 0.6, 2.55), tuer(12.4, 14.8), fenster(16.6, 17.8, 0.6, 2.55)] },   // Ost
      { oeff: [fenster(1.5, 2.7, 0.55, 2.6), fenster(5.0, 6.2, 0.55, 2.6)] },                               // Süd Ostteil
      { turm: true },                                                                                     // Treppenhaus Ost
      { turm: true, d: TURM.tief, luecke: [TURM.x1 - TURM.g1, TURM.x1 - TURM.g0], sockel: gi === 0 ? 0.25 : 0 },  // Treppenhaus Front
      { turm: true, oeff: [fenster(2.75, 3.55, 0.8, 2.5, false)] },                                        // Treppenhaus West
      { oeff: [fenster(0.7, 2.1, 0.6, 2.6)] },                                                            // Süd Westteil
      { oeff: mitten([1.65, 6.3, 10.2, 14.2], 1.1, 0.55, 2.6) }                                            // West
    ];
  }
  const geschosse = [];
  function neuesGeschoss(y0, t, eigenesMaterial) {
    const g = new Group();
    g.position.y = y0;
    g.scale.y = 0.001;
    g.visible = false;
    g.userData.t = t;
    scene.add(g);
    const z = { wand: [], turm: [], glas: [], glow: [], kanten: new Striche(F.tinte), fugen: new Striche(F.tinte), rahmen: new Striche(F.rahmen) };
    geschosse.push({ g, z, stoff: eigenesMaterial || wandStoff });
    return z;
  }
  function fertigGeschoss(i) {
    const { g, z, stoff: st } = geschosse[i];
    if (z.wand.length) g.add(netz(z.wand, st));
    if (z.turm.length) g.add(netz(z.turm, turmStoff));
    if (z.glas.length) { const m = netz(z.glas, glasStoff, false); m.receiveShadow = false; g.add(m); }
    if (z.glow.length) { const m = netz(z.glow, glowStoff, false); m.receiveShadow = false; g.add(m); }
    hausKanten.push(satz(z.kanten, { breite: 1, deckkraft: 0.42 }, g));
    const f = satz(z.fugen, { breite: 1, deckkraft: 0.3 }, g);
    if (f) f.userData.fuge = true;
    satz(z.rahmen, { breite: klein ? 0.9 : 1.1, deckkraft: 0.85 }, g);
  }

  /* UG */
  {
    const z = neuesGeschoss(-H, T.ug, ugStoff);
    polyGeschoss(GRUND, H, GRUND.map(() => ({})), z, { ohneUnten: true });
    fertigGeschoss(0);
  }
  /* EG, 1. OG, 2. OG mit Treppenhaus */
  /* Decken hinter der hohen Verglasung zurücksetzen, damit sie nicht vor dem Glas stehen */
  const GRUND_PLATTE = GRUND.map((p, i) => (i === 4 || i === 5 ? [p[0], p[1] - TURM.tief + WAND - 0.08] : p));
  const dachZug1 = [T3, W1, N1, [ATTIKA.x0, N1[1]]];
  const dachZug2 = [[ATTIKA.x1, N2[1]], N2, E, S1];
  for (let gi = 0; gi < 3; gi++) {
    const z = neuesGeschoss(gi * H, T.geschoss[gi]);
    polyGeschoss(GRUND, H, kantenGeschoss(gi), z, { obenKante: gi === 2, platte: GRUND_PLATTE });
    if (gi === 2) {
      bruestung(dachZug1, H, 0.45, 0.25, z, false);
      bruestung(dachZug2, H, 0.45, 0.25, z, false);
    }
    fertigGeschoss(geschosse.length - 1);
  }
  /* Attika und oberstes Stück des Treppenhauses */
  {
    const z = neuesGeschoss(3 * H, T.geschoss[3]);
    const lu = [ATTIKA.x1 - TURM.x1, ATTIKA.x1 - TURM.x0];
    polyGeschoss(rechteck(ATTIKA), H, [
      { oeff: mitten([2.3, 6.8, 11.3, 15.8], 1.0, 1.1, 2.5) },
      { oeff: [fenster(3.5, 4.7, 0.6, 2.55), fenster(8.5, 9.7, 0.6, 2.55)] },
      { luecke: lu, oeff: [tuer(1.0, 3.6, true), tuer(4.2, 6.8, false), fenster(16.8, 17.9, 0.6, 2.55, false)] },
      { oeff: [fenster(5.0, 6.2, 0.6, 2.55, true), fenster(10.0, 11.2, 0.6, 2.55)] }
    ], z, { obenKante: true });
    /* Vordach über der Terrasse im Südosten */
    const vz0 = ATTIKA.z1, vz1 = ATTIKA.z1 + 1.3, yv = H, yu = H - 0.22;
    z.wand.push(new BoxGeometry(ATTIKA.x1 - TURM.x1, 0.22, 1.3).translate((ATTIKA.x1 + TURM.x1) / 2, H - 0.11, (vz0 + vz1) / 2));
    [yv, yu].forEach((y) => z.kanten.zug([[TURM.x1, y, vz1], [ATTIKA.x1, y, vz1], [ATTIKA.x1, y, vz0]], -9, -9, false));
    z.kanten.seg([ATTIKA.x1, yu, vz1], [ATTIKA.x1, yv, vz1]);
    bruestung(rechteck(ATTIKA), H, 0.28, 0.22, z, true);
    /* Treppenhaus oben: bis +13.30, rundum Wände */
    const ht = TURM.h - 3 * H;
    const zt = { wand: z.turm, turm: z.turm, glas: z.glas, glow: z.glow, kanten: z.kanten, fugen: z.fugen, rahmen: z.rahmen };
    const lf = [TURM.x1 - TURM.g1, TURM.x1 - TURM.g0];
    polyGeschoss(rechteck(TURM), ht, [
      {},
      { oeff: [fenster(2.05, 2.85, 1.0, 2.7, false)] },
      { d: TURM.tief, luecke: lf, sturz: TURM.gh - 3 * H },
      { oeff: [fenster(2.75, 3.55, 1.0, 2.7, false)] }
    ], zt, { obenKante: true, platte: rechteck({ x0: TURM.x0, x1: TURM.x1, z0: TURM.z0, z1: TURM.z1 - TURM.tief + WAND - 0.08 }) });
    fertigGeschoss(geschosse.length - 1);
  }

  /* hohe Verglasung des Treppenhauses (ein Stück über alle Geschosse) */
  const glasTurm = new Group();
  scene.add(glasTurm);
  {
    const y0 = 0.25, y1 = TURM.gh, x0 = TURM.g0, x1 = TURM.g1, zg = TURM.z1 - TURM.tief + 0.06;
    const pg = new PlaneGeometry(x1 - x0, y1 - y0).translate((x0 + x1) / 2, (y0 + y1) / 2, zg);
    weg.geo.push(pg);
    glasTurm.add(new Mesh(pg, glasTurmStoff));
    const r = new Striche(F.rahmen);
    const tr = T.rahmen;
    for (let i = 0; i <= 4; i++) { const x = lerp(x0 + 0.05, x1 - 0.05, i / 4); r.seg([x, y0, zg + 0.01], [x, y1, zg + 0.01], tr[0], tr[1]); }
    [y0 + 0.05, 2.6, 5.7, 8.8, 11.6, y1 - 0.05].forEach((y, i) => r.seg([x0, y, zg + 0.01], [x1, y, zg + 0.01], tr[0] + i * 0.01, tr[1]));
    /* Eingangstür im zweiten Feld */
    const tx0 = lerp(x0, x1, 0.25) + 0.25, tx1 = lerp(x0, x1, 0.5) - 0.25;
    r.zug([[tx0, y0, zg + 0.012], [tx0, 2.35, zg + 0.012], [tx1, 2.35, zg + 0.012], [tx1, y0, zg + 0.012]], tr[0], tr[1], false);
    satz(r, { breite: klein ? 1 : 1.3, deckkraft: 0.9 }, glasTurm);
  }

  /* Balkone an der Ostfassade (1. und 2. OG) */
  const balkone = [];
  [H, 2 * H].forEach((y, i) => {
    BALKONE.forEach((bz, j) => {
      const g = new Group();
      g.position.set(E[0], y, 0);
      g.scale.x = 0.001;
      g.visible = false;
      const tx = 1.8, z0 = bz[0], z1 = bz[1];
      g.add(netz([new BoxGeometry(tx, 0.22, z1 - z0).translate(tx / 2, -0.11, (z0 + z1) / 2)], wandStoff));
      const k = new Striche(F.tinte);
      k.zug([[0, 0, z0], [tx, 0, z0], [tx, 0, z1], [0, 0, z1]], -9, -9, false);
      k.zug([[0, -0.22, z0], [tx, -0.22, z0], [tx, -0.22, z1], [0, -0.22, z1]], -9, -9, false);
      [[tx, z0], [tx, z1]].forEach((p) => k.seg([p[0], -0.22, p[1]], [p[0], 0, p[1]]));
      hausKanten.push(satz(k, { breite: 1, deckkraft: 0.42 }, g));
      const gel = new Striche(F.rahmen);
      const t0 = T.gelaender[0] + (i * 2 + j) * 0.02, t1 = T.gelaender[1];
      const hg = 1.0;
      gel.zug([[0, hg, z0 + 0.05], [tx - 0.05, hg, z0 + 0.05], [tx - 0.05, hg, z1 - 0.05], [0, hg, z1 - 0.05]], t0, t1, false);
      for (let zz = z0 + 0.05; zz <= z1 - 0.04; zz += 0.2) gel.seg([tx - 0.05, 0, zz], [tx - 0.05, hg, zz], t0, t1);
      for (let xx = 0.2; xx < tx - 0.1; xx += 0.2) { gel.seg([xx, 0, z0 + 0.05], [xx, hg, z0 + 0.05], t0, t1); gel.seg([xx, 0, z1 - 0.05], [xx, hg, z1 - 0.05], t0, t1); }
      satz(gel, { breite: 1, deckkraft: 0.55 }, g);
      g.userData.t0 = T.balkon[0] + (i * 2 + j) * 0.04;
      scene.add(g);
      balkone.push(g);
    });
  });
  /* Geländer auf der Dachterrasse über dem 2. OG */
  const terrasse = new Striche(F.rahmen);
  {
    const y = 3 * H + 0.45, hg = 0.65, t0 = T.gelaender[0] + 0.06, t1 = T.gelaender[1] + 0.06, e = 0.12;
    const zug = [[S1[0], E[1] - e], [E[0] - e, E[1] - e], [E[0] - e, N2[1] + e], [ATTIKA.x1, N2[1] + e]];
    terrasse.zug(zug.map((p) => [p[0], y + hg, p[1]]), t0, t1, false);
    for (let i = 0; i < zug.length - 1; i++) {
      const a = zug[i], b = zug[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(L / 1.6));
      for (let k = 0; k <= n; k++) { const x = lerp(a[0], b[0], k / n), zz = lerp(a[1], b[1], k / n); terrasse.seg([x, y, zz], [x, y + hg, zz], t0, t1); }
    }
  }
  const lTerrasse = satz(terrasse, { breite: 1, deckkraft: 0.5 });

  /* ---------- Kran: nur Linien ---------- */
  const kran = new Group();
  kran.position.set(KRAN.x, 0, KRAN.z);
  scene.add(kran);
  const kranFest = new Striche(F.tinte);
  {
    const b = 0.8, hk = KRAN.hoehe, n = Math.round(hk / 2);
    const ecken = [[-b, -b], [b, -b], [b, b], [-b, b]];
    for (let i = 0; i < n; i++) {
      const y0 = (i / n) * hk, y1 = ((i + 1) / n) * hk;
      const t0 = lerp(T.kranMast[0], T.kranMast[1], i / n), t1 = lerp(T.kranMast[0], T.kranMast[1], (i + 1) / n);
      ecken.forEach((p) => kranFest.seg([p[0], y0, p[1]], [p[0], y1, p[1]], t0, t1));
      for (let k = 0; k < 4; k++) {
        const a = ecken[k], c = ecken[(k + 1) % 4];
        kranFest.seg([a[0], y0, a[1]], [c[0], y1, c[1]], t0, t1);
        kranFest.seg([a[0], y1, a[1]], [c[0], y1, c[1]], t1 - 0.004, t1);
      }
    }
    kranFest.zug([[-1.6, 0.02, -1.6], [1.6, 0.02, -1.6], [1.6, 0.02, 1.6], [-1.6, 0.02, 1.6]], T.kranMast[0], T.kranMast[0] + 0.03, true);
  }
  satz(kranFest, { breite: 1, deckkraft: 0.62 }, kran);
  const kranDreh = new Group();
  kranDreh.position.y = KRAN.hoehe;
  kran.add(kranDreh);
  const arm = new Striche(F.tinte);
  {
    const L = KRAN.ausleger, G = KRAN.gegen, hh = 1.4, w = 0.6, n = Math.round(L / 2);
    const t0 = T.kranArm[0], t1 = T.kranArm[1];
    for (let i = 0; i < n; i++) {
      const x0 = (i / n) * L, x1 = ((i + 1) / n) * L;
      const a0 = lerp(t0, t1, i / n), a1 = lerp(t0, t1, (i + 1) / n);
      arm.seg([x0, 0, -w], [x1, 0, -w], a0, a1);
      arm.seg([x0, 0, w], [x1, 0, w], a0, a1);
      arm.seg([x0, hh, 0], [x1, hh, 0], a0, a1);
      arm.seg([x0, 0, -w], [x1, hh, 0], a0, a1);
      arm.seg([x0, 0, w], [x1, hh, 0], a0, a1);
      arm.seg([x1, 0, -w], [x1, 0, w], a1 - 0.003, a1);
    }
    for (let i = 0; i < 4; i++) {
      const x0 = -(i / 4) * G, x1 = -((i + 1) / 4) * G;
      arm.seg([x0, 0, -w], [x1, 0, -w], t0, t0 + 0.04);
      arm.seg([x0, 0, w], [x1, 0, w], t0, t0 + 0.04);
      arm.seg([x0, 0, -w], [x1, 0, w], t0, t0 + 0.04);
    }
    const gx = -G + 0.4;
    arm.zug([[gx, -0.2, -0.9], [gx + 2.2, -0.2, -0.9], [gx + 2.2, -0.2, 0.9], [gx, -0.2, 0.9]], t0 + 0.04, t0 + 0.06, true);
    arm.zug([[gx, -2.0, -0.9], [gx + 2.2, -2.0, -0.9], [gx + 2.2, -2.0, 0.9], [gx, -2.0, 0.9]], t0 + 0.04, t0 + 0.06, true);
    [[gx, -0.9], [gx + 2.2, -0.9], [gx + 2.2, 0.9], [gx, 0.9]].forEach((p) => arm.seg([p[0], -0.2, p[1]], [p[0], -2.0, p[1]], t0 + 0.04, t0 + 0.06));
    const sp = 5.2;
    [[-0.8, -0.8], [0.8, -0.8], [0.8, 0.8], [-0.8, 0.8]].forEach((p) => arm.seg([p[0], 0, p[1]], [0, sp, 0], t1 - 0.04, t1));
    arm.seg([0, sp, 0], [L * 0.62, hh, 0], t1, t1 + 0.04);
    arm.seg([0, sp, 0], [-G + 0.4, 0, 0], t1, t1 + 0.04);
    const kx = L * 0.58, hy = -5.2;
    arm.seg([kx, 0, 0], [kx, hy, 0], t1 + 0.02, t1 + 0.06);
    arm.zug([[kx - 1.6, hy - 0.1, -0.5], [kx + 1.6, hy - 0.1, -0.5], [kx + 1.6, hy - 0.1, 0.5], [kx - 1.6, hy - 0.1, 0.5]], t1 + 0.05, t1 + 0.07, true);
    arm.seg([kx, hy, 0], [kx - 1.6, hy - 0.1, -0.5], t1 + 0.05, t1 + 0.07);
    arm.seg([kx, hy, 0], [kx + 1.6, hy - 0.1, 0.5], t1 + 0.05, t1 + 0.07);
  }
  satz(arm, { breite: 1, deckkraft: 0.62 }, kranDreh);
  const kranLinien = [];
  kran.traverse((o) => { if (o.isLineSegments2) kranLinien.push(o); });

  /* ---------- Beschriftungen und Nordpfeil (HTML) ---------- */
  const ebene = document.createElement('div');
  ebene.className = 'ph3__marken';
  ebene.setAttribute('aria-hidden', 'true');
  ebene.style.cssText = 'position:absolute;inset:0;pointer-events:none;overflow:hidden;';
  box.appendChild(ebene);
  const fl = flaeche(PARZELLE);
  const MK = marken(tausender(fl) + ' m²').filter((m) => opt.marken !== false && (!klein || m.wichtig)).map((m) => {
    const el = document.createElement('span');
    el.className = 'ph3-m ph3-m--' + m.k;
    el.style.cssText = 'position:absolute;left:0;top:0;opacity:0;white-space:nowrap;will-change:transform,opacity;';
    el.innerHTML = '<b>' + m.text + '</b>' + (m.unter ? '<i>' + m.unter + '</i>' : '');
    ebene.appendChild(el);
    return Object.assign({ el, v: new Vector3(m.p[0], m.p[1], m.p[2]), d: m.dir ? new Vector3(m.dir[0], m.dir[1], m.dir[2]) : null, alt: '' }, m);
  });
  const nord = document.createElement('div');
  nord.className = 'ph3__nord';
  nord.setAttribute('aria-hidden', 'true');
  nord.innerHTML = '<svg viewBox="-20 -24 40 46" width="40" height="46"><g class="ph3__pfeil"><circle r="13" fill="none" stroke="currentColor" stroke-width="1.2"/>' +
    '<path d="M0 -12 L5.2 7 L0 3.6 L-5.2 7 Z" fill="currentColor"/><text x="0" y="-16" text-anchor="middle">N</text></g></svg>' +
    '<div class="ph3__mst"><i></i><span class="m0">0</span><span class="m1">5</span><span class="m2">10</span><span class="m3">20 m</span></div>';
  box.appendChild(nord);
  const pfeil = nord.querySelector('.ph3__pfeil');
  const mst = nord.querySelector('.ph3__mst'), mstT = [].slice.call(mst.querySelectorAll('span'));
  let mstL = 20;

  /* ---------- Kamera: Haltepunkte an die Bühne anpassen ---------- */
  let gw = 0, gh = 0, sicht = { x: 0, y: 0, w: 1, h: 1 }, foto = null;
  const halt = [];
  function basis(az, el) {
    const ce = Math.cos(el), back = V(Math.sin(az) * ce, Math.sin(el), Math.cos(az) * ce);
    const right = V(back.z, 0, -back.x).normalize();
    const up = back.clone().cross(right);
    return { back, right, up };
  }
  function abstand(k, az, el, ziel, fov) {
    const f = (gh / 2) / Math.tan((fov * GRAD) / 2);
    const { back, right, up } = basis(az, el);
    const ws = Math.max(40, sicht.w / 2), hs = Math.max(40, sicht.h / 2);
    let d = 1;
    k.punkte.forEach((p) => {
      const v = V(p[0], p[1], p[2]).sub(ziel);
      const x = v.dot(right), y = v.dot(up), z = v.dot(back);
      d = Math.max(d, z + (f * Math.abs(x) * k.rand) / ws, z + (f * Math.abs(y) * k.rand) / hs);
    });
    return d;
  }
  /* Wie abstand(), aber das Bild der Punkte wird in der Sichtfläche zentriert
     (der Bildmittelpunkt wandert), damit kein Platz verloren geht. */
  function einpassen(k, az, el, ziel, fov) {
    const f = (gh / 2) / Math.tan((fov * GRAD) / 2);
    const { back, right, up } = basis(az, el);
    const ws = Math.max(40, sicht.w / 2), hs = Math.max(40, sicht.h / 2);
    const P = k.punkte.map((p) => { const v = V(p[0], p[1], p[2]).sub(ziel); return [v.dot(right), v.dot(up), v.dot(back)]; });
    let d = abstand(k, az, el, ziel, fov), cx = 0, cy = 0;
    for (let n = 0; n < 8; n++) {
      let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
      P.forEach(([x, y, z]) => {
        const tz = Math.max(0.5, d - z), sx = (f * x) / tz, sy = (f * y) / tz;
        x0 = Math.min(x0, sx); x1 = Math.max(x1, sx); y0 = Math.min(y0, sy); y1 = Math.max(y1, sy);
      });
      cx = (x0 + x1) / 2; cy = (y0 + y1) / 2;
      const s = Math.max(((x1 - x0) / 2) * k.rand / ws, ((y1 - y0) / 2) * k.rand / hs);
      if (Math.abs(s - 1) < 0.002) break;
      d *= s;
    }
    return { d, px: sicht.x + sicht.w / 2 - cx, py: sicht.y + sicht.h / 2 + cy };
  }
  function haltepunkte() {
    halt.length = 0;
    const px = sicht.x + sicht.w / 2, py = sicht.y + sicht.h / 2;
    /* Hochformat (Handy): Plan gedreht, damit das Grundstück die Fläche füllt; Haus ohne Bäume eingepasst */
    const hoch = sicht.w / Math.max(1, sicht.h) < 0.9;
    KAMERA.forEach((k) => {
      const az = (hoch && k.azHoch != null ? k.azHoch : k.az) * GRAD, el = k.el * GRAD, ziel = V(k.ziel[0], k.ziel[1], k.ziel[2]);
      const fov = hoch ? k.fov * 1.12 : k.fov;
      const e = einpassen(hoch && k.hoch ? Object.assign({}, k, { punkte: k.hoch }) : k, az, el, ziel, fov);
      halt.push({ az, el, ziel, d: e.d, fov, px: e.px, py: e.py, drift: k.drift });
    });
    /* Schritt 6: wie das Foto */
    const FP = opt.fotoPose || FOTO;
    const pos = V(FP.pos[0], FP.pos[1], FP.pos[2]), ziel = V(FP.ziel[0], FP.ziel[1], FP.ziel[2]);
    const r = pos.clone().sub(ziel), d = r.length();
    const el = Math.asin(r.y / d), az = Math.atan2(r.x, r.z);
    let fov = FP.fov, fx = px, fy = py;
    if (foto && foto.w > 0) {
      const s = Math.max(foto.w / FOTO.bw, foto.h / FOTO.bh);
      const bwd = FOTO.bw * s, bhd = FOTO.bh * s;
      const ox = (foto.w - bwd) * (foto.px == null ? 0.5 : foto.px), oy = (foto.h - bhd) * (foto.py == null ? 0.5 : foto.py);
      fx = foto.x + ox + bwd / 2;
      fy = foto.y + oy + bhd / 2;
      fov = 2 * Math.atan(Math.tan((FP.fov * GRAD) / 2) * gh / bhd) / GRAD;
    }
    halt.push({ az, el, ziel, d, fov, px: fx, py: fy, drift: [0, 0, 1] });
  }
  function mitDrift(h, k) {
    const e = glatt(k);
    return { az: h.az + h.drift[0] * GRAD * e, el: h.el + h.drift[1] * GRAD * e, ziel: h.ziel, d: h.d * lerp(1, h.drift[2], e), fov: h.fov, px: h.px, py: h.py };
  }
  const AKT = 0.72;
  function kameraZustand(t) {
    const i = Math.min(5, Math.floor(t)), s = t - i;
    if (i === 0) return mitDrift(halt[0], zw(s, 0.2, 1));
    const ende = i === 5 ? 0.5 : AKT;
    const von = mitDrift(halt[i - 1], 1);
    if (s >= ende) return i === 5 ? halt[5] : mitDrift(halt[i], (s - ende) / (1 - ende));
    const k = sehrGlatt(s / ende);
    const nach = i === 5 ? halt[5] : mitDrift(halt[i], 0);
    return {
      az: lerp(von.az, nach.az, k), el: lerp(von.el, nach.el, k), ziel: von.ziel.clone().lerp(nach.ziel, k),
      d: Math.exp(lerp(Math.log(von.d), Math.log(nach.d), k)), fov: lerp(von.fov, nach.fov, k), px: lerp(von.px, nach.px, k), py: lerp(von.py, nach.py, k)
    };
  }
  function kameraSetzen(t) {
    const z = kameraZustand(t);
    const { back } = basis(z.az, Math.min(z.el, 89.4 * GRAD));
    cam.fov = z.fov;
    cam.aspect = gw / gh;
    cam.position.copy(z.ziel).addScaledVector(back, z.d);
    cam.up.set(0, 1, 0);
    cam.lookAt(z.ziel);
    cam.setViewOffset(gw, gh, gw / 2 - z.px, gh / 2 - z.py, gw, gh);
    cam.near = Math.max(0.5, z.d * 0.02);
    cam.far = z.d * 6 + 200;
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
    return z;
  }

  /* ---------- Zustand aus t ---------- */
  const cRoh = new Color(F.rohbau), cFertig = new Color(F.fertig), cTurmRoh = new Color(F.turmRoh), cTurm = new Color(F.turm);
  /* Licht: Plan und Modell (P), fertiges Haus wie ein Rendering (E) */
  const P_SONNE = [3.1, 3.4], P_HIMMEL = [2.05, 1.85], E_SONNE = 5.2, E_HIMMEL = 0.2, E_UMGEBUNG = 0.55;
  const sonneHell = new Color('#fffaf3'), sonneWarm = new Color('#fff4e8');
  const himmelHell = new Color('#ffffff'), himmelWarm = new Color('#fffaf6');
  const deck = (l, a) => { if (l) { l.material.opacity = a; l.visible = a > 0.003; } };
  const voll0 = [GRUND[7][0] + 0.06, GRUND[1][0] - 0.06, GRUND[0][1] + 0.06, GRUND[7][1] - 0.06];
  function stellen(t) {
    gem.uZeit.value = t;
    const echt = glatt(zw(t, 4.0, 4.5));
    echtU.value = echt;
    /* Plan */
    deck(lMass, (1 - 0.55 * zw(t, 1.0, 1.4)) * (1 - zw(t, 2.7, 3.0)));
    deck(lPunkte, (1 - 0.5 * zw(t, 1.0, 1.4)) * (1 - echt));
    deck(lPlan, (1 - 0.35 * zw(t, 3.0, 3.3)) * (1 - echt));
    deck(lHausPlan, 0.75 * (1 - echt));
    deck(lStrasse, 0.75 * (1 - echt));
    deck(lMitte, 0.6 * (1 - echt));
    deck(lNach, 0.7 * (1 - echt));
    umgKanten.forEach((l) => deck(l, 0.24 * (1 - 0.45 * echt)));
    hausKanten.forEach((l) => deck(l, 0.42 * (1 - 0.8 * echt)));
    deck(lGrenz, 0.95 * (1 - zw(t, 3.0, 3.15)));
    deck(lFuss, 1 - zw(t, 3.05, 3.2));
    bu.uRaster.value = 0.55 * zw(t, 0, 0.3) * (1 - 0.6 * zw(t, 4.0, 4.5));
    bu.uStrasse.value = zw(t, T.strasse[0], T.strasse[1] + 0.1);
    bu.uBaufeld.value = zw(t, T.baufeld[0], T.baufeld[1]) * (1 - zw(t, 3.0, 3.15));
    bu.uRasen.value = zw(t, T.rasen[0], T.rasen[1]);
    /* Umgebung und Bäume */
    umgebung.forEach((g) => { const k = raus(zw(t, g.userData.t0, g.userData.t0 + 0.3)); g.scale.y = Math.max(0.001, k); g.visible = k > 0.002; });
    baeume.mesh.visible = t > T.umgebung[0] + 0.1;
    /* Baugespann */
    deck(lGespann, 1 - zw(t, T.gespannWeg[0], T.gespannWeg[1]));
    /* Baugrube */
    const offen = zw(t, T.grube[0], T.grube[1]), voll = glatt(zw(t, T.verfuellt[0], T.verfuellt[1]));
    grubeGruppe.visible = offen > 0 && voll < 1;
    grubeGruppe.scale.y = Math.max(0.001, raus(offen) * GRUBE.tief);
    bu.uLoch.value = offen > 0 ? 1 : 0;
    bu.uGrube.value.set(lerp(GRUBE.x0, voll0[0], voll), lerp(GRUBE.x1, voll0[1], voll), lerp(GRUBE.z0, voll0[2], voll));
    bu.uGrube2.value.set(lerp(GRUBE.z1, voll0[3], voll), 0);
    /* Geschosse */
    let aoWert = 0;
    geschosse.forEach((gg, i) => {
      const w = gg.g.userData.t, k = raus(zw(t, w[0], w[1]));
      gg.g.scale.y = Math.max(0.001, k);
      gg.g.visible = k > 0.002;
      if (i > 0) aoWert = Math.max(aoWert, k);
    });
    bu.uAO.value = aoWert;
    /* Glas und Rahmen */
    const glas = zw(t, T.glas[0], T.glas[1]);
    glasStoff.opacity = glas * 0.94;
    glasTurmStoff.opacity = glas * 0.96;
    glowStoff.opacity = glas * 0.94;
    glasTurm.visible = t > T.rahmen[0] || glas > 0;
    glowStoff.emissiveIntensity = 0.2 * zw(t, T.leuchten[0], T.leuchten[1]) * (1 - echt);
    /* Farben: Rohbau, dann Verputz */
    const fk = glatt(zw(t, T.farbe[0], T.farbe[1]));
    wandStoff.color.copy(cRoh).lerp(cFertig, fk);
    turmStoff.color.copy(cTurmRoh).lerp(cTurm, fk);
    linien.forEach((l) => { if (l.userData.fuge) deck(l, 0.3 * (1 - fk)); });
    /* Balkone */
    balkone.forEach((g) => { const k = raus(zw(t, g.userData.t0, g.userData.t0 + 0.12)); g.scale.x = Math.max(0.001, k); g.visible = k > 0.002; });
    deck(lTerrasse, t > T.gelaender[0] ? 0.5 : 0);
    /* Kran */
    const kw = 1 - zw(t, T.kranWeg[0], T.kranWeg[1]);
    kran.visible = t > T.kranMast[0] && kw > 0;
    kranLinien.forEach((l) => { l.material.opacity = 0.62 * kw; });
    kranDreh.rotation.y = (-30 + 85 * klemme(t - 3, 0, 2)) * GRAD;
    /* Licht: Mittag, dann später Nachmittag */
    const lk = glatt(zw(t, T.licht[0], T.licht[1]));
    const saz = lerp(lerp(150, 172, zw(t, 1.5, 3.5)), 248, lk) * GRAD;
    const sel = lerp(lerp(60, 50, zw(t, 1.5, 3.5)), 23, lk) * GRAD;
    const dir = V(Math.sin(saz) * Math.cos(sel), Math.sin(sel), -Math.cos(saz) * Math.cos(sel));
    sonne.target.position.set(0, 0, 0);
    sonne.position.copy(dir).multiplyScalar(90);
    sonne.color.copy(sonneHell).lerp(sonneWarm, lk);
    sonne.intensity = lerp(lerp(P_SONNE[0], P_SONNE[1], lk), E_SONNE, echt);
    himmel.color.copy(himmelHell).lerp(himmelWarm, lk);
    himmel.intensity = lerp(lerp(P_HIMMEL[0], P_HIMMEL[1], lk), E_HIMMEL, echt);
    scene.environmentIntensity = E_UMGEBUNG * echt;
    bu.uSonneB.value = sonne.intensity * Math.max(dir.y, 0) / Math.PI;
    bu.uHimmelB.value = himmel.intensity / Math.PI + scene.environmentIntensity * 0.8;
    bu.uSonneFarbe.value.copy(sonne.color);
    const weit = lerp(34, 46, lk);
    Object.assign(sonne.shadow.camera, { left: -weit, right: weit, top: weit, bottom: -weit });
    sonne.shadow.camera.updateProjectionMatrix();
    bu.uSchatten.value = lerp(0.55, 0.62, lk);
  }

  /* ---------- Beschriftungen setzen ---------- */
  const vP = new Vector3(), vQ = new Vector3();
  function markenSetzen(t, kz) {
    const nah = (kz.el / GRAD) > 60;
    MK.forEach((m) => {
      let a = zw(t, m.z[0], m.z[1]) * (1 - zw(t, m.z[2], m.z[3]));
      vP.copy(m.v).project(cam);
      if (vP.z > 1 || vP.z < -1) a = 0;
      const x = (vP.x * 0.5 + 0.5) * gw, y = (-vP.y * 0.5 + 0.5) * gh;
      if (x < -60 || x > gw + 60 || y < -40 || y > gh + 40) a = 0;
      let rot = 0;
      if (m.d && a > 0) {
        vQ.copy(m.v).add(m.d).project(cam);
        const dx = (vQ.x - vP.x) * gw, dy = -(vQ.y - vP.y) * gh;
        rot = Math.atan2(dy, dx) / GRAD;
        if (rot > 90) rot -= 180;
        if (rot < -90) rot += 180;
        if (!nah && m.k === 'mass') a = 0;
      }
      /* seitliche Marken bleiben in der Bühne: erst die Seite wechseln, sonst an den Rand schieben */
      let lx = x, verschieb = m.unten ? 'translate(-50%,6px)' : 'translate(-50%,-50%)';
      if ((m.links || m.rechts) && a > 0) {
        if (!m.bw) m.bw = m.el.offsetWidth || 80;
        let links = !!m.links;
        if (links && x - 10 - m.bw < 6 && x + 10 + m.bw < gw - 6) links = false;
        else if (!links && x + 10 + m.bw > gw - 6 && x - 10 - m.bw > 6) links = true;
        lx = links ? x - 10 - m.bw : x + 10;
        lx = Math.max(6, Math.min(gw - 6 - m.bw, lx));
        verschieb = 'translate(0,-50%)';
      }
      const tr = 'translate(' + lx.toFixed(1) + 'px,' + y.toFixed(1) + 'px) rotate(' + rot.toFixed(2) + 'deg) ' + verschieb;
      const op = a.toFixed(3);
      if (tr !== m.alt) { m.el.style.transform = tr; m.alt = tr; }
      if (op !== m.altOp) { m.el.style.opacity = op; m.altOp = op; }
    });
    /* Nordpfeil und Massstab */
    vP.set(0, 0, 0).project(cam);
    vQ.set(0, 0, -10).project(cam);
    const nx = (vQ.x - vP.x) * gw, ny = -(vQ.y - vP.y) * gh;
    pfeil.setAttribute('transform', 'rotate(' + (Math.atan2(nx, -ny) / GRAD).toFixed(2) + ')');
    vQ.set(10, 0, 0).project(cam);
    const ppm = Math.hypot((vQ.x - vP.x) * gw / 2, (vQ.y - vP.y) * gh / 2) / 10;
    /* Massstab 20 m, wenn das zu lang wird 10 m */
    const lm = 20 * ppm > Math.max(160, gw * 0.17) ? 10 : 20;
    if (lm !== mstL) { mstL = lm; mstT.forEach((el, i) => { el.textContent = [0, lm / 4, lm / 2, lm][i] + (i === 3 ? ' m' : ''); }); }
    mst.style.width = (lm * ppm).toFixed(1) + 'px';
    mst.style.opacity = (klemme((kz.el / GRAD - 72) / 12, 0, 1) * zw(t, 0.3, 0.5)).toFixed(3);
    nord.style.opacity = (zw(t, 0.25, 0.45) * (1 - zw(t, 4.6, 5.0))).toFixed(3);
  }

  /* ---------- Zeichnen ---------- */
  /* Ambient Occlusion (GTAO) auf starken Geräten, nur am fertigen Haus. Der Hintergrund bleibt dabei
     durchsichtig und geht im letzten Schritt in die Farbe der Fläche (opt.grund) über. */
  let nachbild = null;
  if (Q.hoch) {
    try { nachbild = new Nachbild(renderer, scene, cam, { samples: dpr >= 1.5 ? 2 : 4, radius: 1.4, dicke: 1.6, ao: 1.2, proben: 12 }); } catch (e) { nachbild = null; }
    /* Das Bild liegt auf der Farbe der Fläche, nicht auf Weiss */
    if (nachbild && nachbild.mat) nachbild.mat.fragmentShader = nachbild.mat.fragmentShader.replace('mix( vec3( 1.0 ), gl_FragColor.rgb, a )', 'mix( ' + grundSrgb + ', gl_FragColor.rgb, a )');
  }
  const hintergrund = scene.background;
  let t = 0, tGemalt = -1, raf = 0, sichtbar = true, aus = false, bilder = 0;
  function bild() {
    raf = 0;
    if (aus || !gw) return;
    stellen(t);
    const kz = kameraSetzen(t);
    const aoS = nachbild ? zw(t, 4.5, 4.75) : 0;
    if (aoS > 0) {
      scene.background = null;
      nachbild.render(aoS);
      scene.background = hintergrund;
    } else renderer.render(scene, cam);
    markenSetzen(t, kz);
    tGemalt = t;
    bilder++;
  }
  function kick() { if (!raf && sichtbar && !aus) raf = requestAnimationFrame(bild); }

  function groesse() {
    const w = Math.max(1, box.clientWidth), h = Math.max(1, box.clientHeight);
    sicht = (opt.sicht && opt.sicht()) || { x: 0, y: 0, w, h };
    foto = (opt.foto && opt.foto()) || null;
    if (w !== gw || h !== gh) {
      gw = w; gh = h;
      renderer.setSize(w, h, false);
      if (nachbild) nachbild.setSize(w * dpr, h * dpr);
      linien.forEach((l) => l.material.resolution.set(w, h));
    }
    haltepunkte();
    MK.forEach((m) => { m.bw = 0; });
    tGemalt = -1;
    kick();
  }
  const ro = new ResizeObserver(() => groesse());
  ro.observe(box);
  const io = new IntersectionObserver((e) => {
    sichtbar = e[e.length - 1].isIntersecting;
    if (sichtbar && tGemalt !== t) kick();
  }, { rootMargin: '120px 0px' });
  io.observe(box);
  const verloren = (e) => { e.preventDefault(); if (opt.onFehler) opt.onFehler(); };
  cv.addEventListener('webglcontextlost', verloren);
  groesse();

  return {
    setProgress(x) {
      const n = klemme(+x || 0, 0, 6);
      if (Math.abs(n - t) < 1e-5 && tGemalt === t) return;
      t = n;
      kick();
    },
    resize() { groesse(); },
    jetzt() { if (raf) { cancelAnimationFrame(raf); raf = 0; } sichtbar = true; bild(); },
    info() { return { t, bilder, gw, gh, sicht, foto, marken: MK.length }; },
    destroy() {
      aus = true;
      if (raf) cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      cv.removeEventListener('webglcontextlost', verloren);
      weg.geo.forEach((g) => g.dispose());
      weg.stoff.forEach((m) => m.dispose());
      weg.lin.forEach((m) => m.dispose());
      weg.tex.forEach((x) => x.dispose());
      env.dispose();
      if (nachbild) nachbild.dispose();
      sonne.shadow.dispose();
      renderer.dispose();
      try { renderer.forceContextLoss(); } catch (e) { /* egal */ }
      [cv, ebene, nord].forEach((el) => { if (el.parentNode) el.parentNode.removeChild(el); });
    }
  };
}

window.AderaPlanHaus = { start };
