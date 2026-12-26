/* Das Haus durchleuchtet (Haustechnik, Adera Partner GmbH)
   Ein Mehrfamilienhaus wie in einem Architektur-Rendering: Beispiel, schematisch, Leitungsführung vereinfacht.
   Zuerst steht das Haus im Tageslicht (Verputz, Sichtbeton, Holz-Metall-Fenster, Glas, Kies und PV auf dem Dach,
   Rasen, Weg, Strasse, Bäume). Beim Scrollen wird es zu Glas, die Geschosse gehen auseinander, und Heizung, Lüftung
   und Sanitär erscheinen nacheinander in den Farben der eigenen Pläne (HVL rot, HRL blau gestrichelt, PWC grün,
   PWH rot strichpunktiert, PWH-C orange, WAS braun, Kanäle mit dunklem Rand). Rohre mit Bogen und matter Isolation,
   die Striche der Pläne sind die Stösse der Isolation. Keine Fotos, keine Marken: alles ist gezeichnet.

   Masse in Metern: x nach Osten, z nach Süden, y nach oben, ±0.00 = Fussboden EG.
   Bau: im Ordner werkzeuge/haus3d «npm run durchblick» (ergibt website-neu/assets/js/durchblick3d.js).

   window.AderaDurchblick.start(box, opt) gibt { setProgress, setStufe, resize, destroy } zurück oder null (kein WebGL).
   opt: ruhig (keine Bewegung, feste Kamera), stufe (Anfang), frei() (freie Fläche in der Box, für die Kamera),
        onFrame(anker, info) (Lage der Beschriftungen in px), onFehler(). Fortschritt s: 0 = Eintritt, 1 bis 6 = Stufen.
   Qualität: PC mit Ambient Occlusion und Schatten 2048, Handy ohne AO, Schatten 1024 (siehe echt.js). */
import {
  WebGLRenderer, Scene, PerspectiveCamera, Color, Vector3, DirectionalLight,
  BufferGeometry, Float32BufferAttribute, Mesh, LineSegments, MeshStandardMaterial, ShaderMaterial,
  PlaneGeometry, CylinderGeometry, DoubleSide, FrontSide, PCFShadowMap, LessEqualDepth, ACESFilmicToneMapping, SRGBColorSpace
} from 'three';
import { qualitaet, rauschTextur, putzTextur, himmel, Nachbild, baumGruppe, laubStoff, stammStoff, GLSL_PUTZ, GLSL_GLAS } from './echt.js';

/* ---------- Masse und Hilfen ---------- */
const YF = [-3, 0, 3, 6];                    // Fussboden UG, EG, 1. OG, 2. OG
const GRENZEN = [-0.3, 2.7, 5.7, 8.7];       // Unterkante der Decken: ab hier gehört alles zum nächsten Geschoss
const GREF = 1.75;                           // Geschossabstand für die Länge der Leitungen (gleichmässiges Zeichnen)
const AX = 11, AZ = 6, WD = 0.35;            // halbe Aussenmasse, Aussenwand
const PLAN = {
  HVL: '#e2001a', HRL: '#1d3fdc', PWC: '#00933a', PWH: '#e2001a', PWHC: '#f08a00', WAS: '#8f4420',
  AUL: '#2fbf3b', ZUL: '#e2001a', ABL: '#f0b400', FOL: '#1d3fdc'
};
const TINTE = '#283035';
const KL = { haus: 0, innen: 1, fenster: 2, technik: 3, aussen: 4, sz: 5, fuss: 6 };
const NK = 7;

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lin = (a, b, x) => clamp((x - a) / (b - a), 0, 1);
const glatt = (a, b, x) => { const t = lin(a, b, x); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;
const rund = v => Math.round(v * 1000) / 1000;
const uniq = a => [...new Set(a.map(rund))].sort((x, y) => x - y);
const lerp3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const len = v => Math.hypot(v[0], v[1], v[2]);
const norm = v => { const l = len(v) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
const kreuz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const punkt = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const spiegel = (pts, s) => s > 0 ? pts : pts.map(p => [-p[0], p[1], p[2]]);

/* Geschoss eines Punkts: innerhalb des Hauses nach der Höhe, draussen immer 0 (Terrain bleibt liegen) */
function ebene(x, y, z) {
  if (x < -AX - 0.05 || x > AX + 0.05 || z < -AZ - 0.05 || z > 8.0) return 0;
  let l = 0;
  for (const g of GRENZEN) if (y >= g - 1e-4) l++;
  return l;
}

/* ---------- Flächen (Schalen) ---------- */
/* Materialien (Attribut aM, siehe STOFF_GLSL): 0 Verputz aussen, 1 innen, 2 Sichtbeton, 3 Metall dunkel (Rahmen),
   4 Blech, 5 Parkett, 6 Kies, 7 PV, 8 Platten, 9 Sockel, 10 Email weiss, 11 Gerät grau, 12 Speicher, 13 dunkel,
   14 Edelstahl; Glas: 20 Fenster, 21 Geländer */
const M = { putz: 0, innen: 1, beton: 2, rahmen: 3, blech: 4, parkett: 5, kies: 6, pv: 7, platten: 8, sockel: 9,
  email: 10, geraet: 11, speicher: 12, dunkel: 13, stahl: 14, fenster: 20, gelaender: 21 };
class Schale {
  constructor(m = M.innen) { this.p = []; this.n = []; this.l = []; this.m = []; this.mm = m; }
  drei(a, b, c, n, l) {
    this.p.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
    for (let i = 0; i < 3; i++) { this.n.push(n[0], n[1], n[2]); this.l.push(l); this.m.push(this.mm); }
  }
  /* m: Material für die folgenden Flächen; mit(): nur für die Funktion f */
  mit(m, f) { const alt = this.mm; this.mm = m; f(); this.mm = alt; }
  vier(a, b, c, d, n, l) {
    const k = kreuz(sub(b, a), sub(c, a));
    if (punkt(k, n) < 0) { this.drei(a, c, b, n, l); this.drei(a, d, c, n, l); }
    else { this.drei(a, b, c, n, l); this.drei(a, c, d, n, l); }
  }
  kiste(x0, x1, y0, y1, z0, z1, l, ohne = '') {
    if (!ohne.includes('o')) this.vier([x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1], [0, 1, 0], l);
    if (!ohne.includes('u')) this.vier([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [0, -1, 0], l);
    if (!ohne.includes('s')) this.vier([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1], l);
    if (!ohne.includes('n')) this.vier([x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [0, 0, -1], l);
    if (!ohne.includes('e')) this.vier([x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0], [1, 0, 0], l);
    if (!ohne.includes('w')) this.vier([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0], l);
  }
  fremd(geo, l) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    const p = g.attributes.position.array, n = g.attributes.normal.array;
    for (let i = 0; i < p.length; i++) { this.p.push(p[i]); this.n.push(n[i]); }
    for (let i = 0; i < p.length / 3; i++) { this.l.push(l); this.m.push(this.mm); }
    if (g !== geo) g.dispose();
    geo.dispose();
  }
  /* Kiste quer zur Wand: s entlang, d quer (X: s = x, d = z) */
  wandKiste(X, s0, s1, d0, d1, y0, y1, l) {
    if (X) this.kiste(Math.min(s0, s1), Math.max(s0, s1), y0, y1, Math.min(d0, d1), Math.max(d0, d1), l);
    else this.kiste(Math.min(d0, d1), Math.max(d0, d1), y0, y1, Math.min(s0, s1), Math.max(s0, s1), l);
  }
  /* Körper aus 8 Ecken (0 bis 3 unten, 4 bis 7 oben, gleiche Reihenfolge) */
  quader(e, l) {
    const c = [0, 1, 2].map(k => e.reduce((t, p) => t + p[k] / 8, 0));
    for (const f of [[0, 1, 2, 3], [4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]]) {
      const [a, b, cc, d] = f.map(i => e[i]);
      let n = norm(kreuz(sub(b, a), sub(d, a)));
      if (punkt(n, sub(lerp3(a, cc, 0.5), c)) < 0) n = n.map(v => -v);
      this.vier(a, b, cc, d, n, l);
    }
  }
  zylinder(x, y0, y1, z, r, l, seg = 28) {
    const g = new CylinderGeometry(r, r, y1 - y0, seg, 1, false);
    g.translate(x, (y0 + y1) / 2, z);
    this.fremd(g, l);
  }
  geometrie() {
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new Float32BufferAttribute(this.n, 3));
    g.setAttribute('aLevel', new Float32BufferAttribute(this.l, 1));
    g.setAttribute('aM', new Float32BufferAttribute(this.m, 1));
    g.computeBoundingSphere();
    return g;
  }
}

/* ---------- Kanten (feine Linien wie auf dem Plan) ---------- */
class Kanten {
  constructor() { this.p = []; this.l = []; this.k = []; }
  s(a, b, l, k) { this.p.push(a[0], a[1], a[2], b[0], b[1], b[2]); this.l.push(l, l); this.k.push(k, k); }
  zug(pts, l, k, zu) {
    for (let i = 0; i < pts.length - 1; i++) this.s(pts[i], pts[i + 1], l, k);
    if (zu) this.s(pts[pts.length - 1], pts[0], l, k);
  }
  kiste(x0, x1, y0, y1, z0, z1, l, k) {
    for (const y of [y0, y1]) this.zug([[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]], l, k, true);
    for (const [x, z] of [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]) this.s([x, y0, z], [x, y1, z], l, k);
  }
  innen(x0, x1, y0, y1, z0, z1, l) {
    this.zug([[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], l, KL.fuss, true);
    this.zug([[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], l, KL.innen, true);
    for (const [x, z] of [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]) this.s([x, y0, z], [x, y1, z], l, KL.innen);
  }
  kreis(cx, y, cz, r, l, k, n = 36) {
    let a = [cx + r, y, cz];
    for (let i = 1; i <= n; i++) { const t = i / n * Math.PI * 2, b = [cx + Math.cos(t) * r, y, cz + Math.sin(t) * r]; this.s(a, b, l, k); a = b; }
  }
  kreisX(x, cy, cz, r, l, k, n = 32) {
    let a = [x, cy + r, cz];
    for (let i = 1; i <= n; i++) { const t = i / n * Math.PI * 2, b = [x, cy + Math.cos(t) * r, cz + Math.sin(t) * r]; this.s(a, b, l, k); a = b; }
  }
  geometrie() {
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(this.p, 3));
    g.setAttribute('aLevel', new Float32BufferAttribute(this.l, 1));
    g.setAttribute('aK', new Float32BufferAttribute(this.k, 1));
    g.computeBoundingSphere();
    return g;
  }
}

/* Wand mit Öffnungen. a: Richtung ('x' oder 'z'); s: Lage entlang der Wand; d: quer dazu (d0 < d1).
   aussen: Seite über die ganze Länge ('d0' oder 'd1'), innen: [von, bis] der anderen Seite. Öffnung: [s0, s1, y0, y1, glas]. */
function wand(S, K, G, o) {
  const X = o.a === 'x';
  const P = (s, d, y) => X ? [s, y, d] : [d, y, s];
  const nD = X ? [0, 0, 1] : [1, 0, 0], nS = X ? [1, 0, 0] : [0, 0, 1];
  const neg = v => [-v[0], -v[1], -v[2]];
  const oe = o.oe || [], l = o.l;
  const mA = o.mA ?? M.putz, mI = o.mI ?? M.innen;
  const sx = uniq([o.s0, o.s1, ...(o.innen || []), ...oe.flatMap(e => [e[0], e[1]])]);
  const yx = uniq([o.y0, o.y1, ...oe.flatMap(e => [e[2], e[3]])]);
  const offen = (s, y) => oe.some(e => s > e[0] && s < e[1] && y > e[2] && y < e[3]);
  const voll1 = o.aussen !== 'd0';
  for (let i = 0; i < sx.length - 1; i++) {
    const sa = sx[i], sb = sx[i + 1], sm = (sa + sb) / 2;
    if (sm < o.s0 || sm > o.s1) continue;
    const innenOk = !o.innen || (sm > o.innen[0] && sm < o.innen[1]);
    for (let j = 0; j < yx.length - 1; j++) {
      const ya = yx[j], yb = yx[j + 1];
      if (offen(sm, (ya + yb) / 2)) continue;
      if (voll1 || innenOk) S.mit(voll1 ? mA : mI, () => S.vier(P(sa, o.d1, ya), P(sb, o.d1, ya), P(sb, o.d1, yb), P(sa, o.d1, yb), nD, l));
      if (!voll1 || innenOk) S.mit(voll1 ? mI : mA, () => S.vier(P(sa, o.d0, ya), P(sb, o.d0, ya), P(sb, o.d0, yb), P(sa, o.d0, yb), neg(nD), l));
      if (j === yx.length - 2) S.mit(o.mO ?? mI, () => S.vier(P(sa, o.d0, yb), P(sb, o.d0, yb), P(sb, o.d1, yb), P(sa, o.d1, yb), [0, 1, 0], l));
    }
  }
  S.mit(mA, () => {
    if (o.enden) {
      S.vier(P(o.s0, o.d0, o.y0), P(o.s0, o.d1, o.y0), P(o.s0, o.d1, o.y1), P(o.s0, o.d0, o.y1), neg(nS), l);
      S.vier(P(o.s1, o.d0, o.y0), P(o.s1, o.d1, o.y0), P(o.s1, o.d1, o.y1), P(o.s1, o.d0, o.y1), nS, l);
    }
    for (const e of oe) {
      const [s0, s1, y0, y1] = e;
      S.vier(P(s0, o.d0, y0), P(s0, o.d1, y0), P(s0, o.d1, y1), P(s0, o.d0, y1), nS, l);
      S.vier(P(s1, o.d0, y0), P(s1, o.d1, y0), P(s1, o.d1, y1), P(s1, o.d0, y1), neg(nS), l);
      S.vier(P(s0, o.d0, y1), P(s1, o.d0, y1), P(s1, o.d1, y1), P(s0, o.d1, y1), [0, -1, 0], l);
      if (y0 > o.y0 + 1e-3) S.vier(P(s0, o.d0, y0), P(s1, o.d0, y0), P(s1, o.d1, y0), P(s0, o.d1, y0), [0, 1, 0], l);
    }
  });
  for (const e of oe) {
    const [s0, s1, y0, y1] = e;
    for (const d of [o.d0, o.d1]) K.zug([P(s0, d, y0), P(s1, d, y0), P(s1, d, y1), P(s0, d, y1)], l, KL.fenster, true);
    for (const [s, y] of [[s0, y0], [s1, y0], [s1, y1], [s0, y1]]) K.s(P(s, o.d0, y), P(s, o.d1, y), l, KL.fenster);
    if (e[4] && G) {
      /* Glas im äusseren Drittel der Wand, mit Rahmen (Holz-Metall, aussen dunkel) und Pfosten */
      const dg = voll1 ? o.d1 - 0.1 : o.d0 + 0.1;
      G.mit(M.fenster, () => G.vier(P(s0, dg, y0), P(s1, dg, y0), P(s1, dg, y1), P(s0, dg, y1), voll1 ? nD : neg(nD), l));
      const fl = s1 - s0, n = fl > 2.6 ? Math.round(fl / 1.5) : 1;
      for (let i = 1; i < n; i++) { const s = s0 + fl * i / n; K.s(P(s, dg, y0), P(s, dg, y1), l, KL.fenster); }
      const fw = 0.07, ft = 0.085, da = dg - ft / 2, db = dg + ft / 2;
      S.mit(M.rahmen, () => {
        S.wandKiste(X, s0, s1, da, db, y0, y0 + fw, l);
        S.wandKiste(X, s0, s1, da, db, y1 - fw, y1, l);
        S.wandKiste(X, s0, s0 + fw, da, db, y0 + fw, y1 - fw, l);
        S.wandKiste(X, s1 - fw, s1, da, db, y0 + fw, y1 - fw, l);
        for (let i = 1; i < n; i++) { const s = s0 + fl * i / n; S.wandKiste(X, s - fw * 0.55, s + fw * 0.55, da, db, y0 + fw, y1 - fw, l); }
        /* Flügel in Brüstungsfenstern: Kämpfer oben */
        if (y0 > o.y0 + 0.3 && y1 - y0 > 1.2) { const yk = y1 - 0.42; S.wandKiste(X, s0 + fw, s1 - fw, da, db, yk - 0.03, yk + 0.03, l); }
      });
      /* Fensterbank aus Blech, aussen über die Fassade */
      if (y0 > o.y0 + 0.3) {
        const aussenD = voll1 ? o.d1 : o.d0, sg = voll1 ? 1 : -1;
        S.mit(M.blech, () => S.wandKiste(X, s0 - 0.03, s1 + 0.03, dg + sg * ft / 2, aussenD + sg * 0.05, y0 - 0.035, y0 + 0.005, l));
      }
    }
  }
}

/* Aussenwände eines Geschosses: Süd- und Nordwand über die ganze Länge, Ost- und Westwand dazwischen */
function ring(S, K, G, l, y0, y1, t, oe, k = KL.haus, mat = {}) {
  const ix = AX - t, iz = AZ - t;
  wand(S, K, G, { a: 'x', s0: -AX, s1: AX, d0: iz, d1: AZ, aussen: 'd1', innen: [-ix, ix], y0, y1, oe: oe.s, enden: true, l, ...mat });
  wand(S, K, G, { a: 'x', s0: -AX, s1: AX, d0: -AZ, d1: -iz, aussen: 'd0', innen: [-ix, ix], y0, y1, oe: oe.n, enden: true, l, ...mat });
  wand(S, K, G, { a: 'z', s0: -iz, s1: iz, d0: ix, d1: AX, aussen: 'd1', y0, y1, oe: oe.o, l, ...mat });
  wand(S, K, G, { a: 'z', s0: -iz, s1: iz, d0: -AX, d1: -ix, aussen: 'd0', y0, y1, oe: oe.w, l, ...mat });
  for (const y of [y0, y1]) {
    K.zug([[-AX, y, -AZ], [AX, y, -AZ], [AX, y, AZ], [-AX, y, AZ]], l, k, true);
    K.zug([[-ix, y, -iz], [ix, y, -iz], [ix, y, iz], [-ix, y, iz]], l, k, true);
  }
  for (const [x, z] of [[AX, AZ], [AX, -AZ], [-AX, -AZ], [-AX, AZ]]) K.s([x, y0, z], [x, y1, z], l, k);
  for (const [x, z] of [[ix, iz], [ix, -iz], [-ix, -iz], [-ix, iz]]) K.s([x, y0, z], [x, y1, z], l, k);
}

/* Decke mit Löchern (Treppe, Lift, Steigzonen). mo: Material oben, mu: unten, mk: Stirn (Fassade) */
function platte(S, K, o) {
  const L = o.loecher || [], l = o.l;
  const xs = uniq([o.x0, o.x1, ...L.flatMap(h => [h[0], h[1]])]), zs = uniq([o.z0, o.z1, ...L.flatMap(h => [h[2], h[3]])]);
  const loch = (x, z) => L.some(h => x > h[0] && x < h[1] && z > h[2] && z < h[3]);
  for (let i = 0; i < xs.length - 1; i++) for (let j = 0; j < zs.length - 1; j++) {
    const xa = xs[i], xb = xs[i + 1], za = zs[j], zb = zs[j + 1];
    if (loch((xa + xb) / 2, (za + zb) / 2)) continue;
    S.mit(o.mo ?? M.parkett, () => S.vier([xa, o.y1, za], [xb, o.y1, za], [xb, o.y1, zb], [xa, o.y1, zb], [0, 1, 0], l));
    S.mit(o.mu ?? M.innen, () => S.vier([xa, o.y0, za], [xb, o.y0, za], [xb, o.y0, zb], [xa, o.y0, zb], [0, -1, 0], l));
  }
  S.mit(o.mk ?? M.putz, () => S.kiste(o.x0, o.x1, o.y0, o.y1, o.z0, o.z1, l, 'ou'));
  K.kiste(o.x0, o.x1, o.y0, o.y1, o.z0, o.z1, l, o.k ?? KL.haus);
  for (const h of L) {
    S.mit(M.innen, () => S.kiste(h[0], h[1], o.y0, o.y1, h[2], h[3], l, 'ou'));
    for (const y of [o.y0, o.y1]) K.zug([[h[0], y, h[2]], [h[1], y, h[2]], [h[1], y, h[3]], [h[0], y, h[3]]], l, KL.innen, true);
  }
}

/* Treppenlauf: Stufen als Platte, Linien nur im Profil und an den Kanten der Stufen */
function lauf(S, K, xa, xb, z0, z1, y0, steig, n, l) {
  const dz = (z1 - z0) / n, h = steig / n;
  for (let i = 0; i < n; i++) {
    const za = z0 + dz * i, zb = za + dz, yt = y0 + h * (i + 1);
    S.kiste(xa, xb, yt - 0.22, yt, Math.min(za, zb), Math.max(za, zb), l);
    K.s([xa, yt, za], [xb, yt, za], l, KL.innen);
    for (const x of [xa, xb]) { K.s([x, yt - h, za], [x, yt, za], l, KL.innen); K.s([x, yt, za], [x, yt, zb], l, KL.innen); }
  }
  for (const x of [xa, xb]) K.s([x, y0 - 0.22, z0], [x, y0 + steig - 0.22, z1], l, KL.innen);
}

/* ---------- Leitungen ---------- */
/* Ecken mit Bogen (wie gebogene oder geschweisste Bogen auf der Baustelle) */
function bogen(pts, rb) {
  if (pts.length < 3) return pts.slice();
  const out = [pts[0]];
  for (let i = 1; i < pts.length - 1; i++) {
    const a = pts[i - 1], p = pts[i], b = pts[i + 1];
    const u = sub(p, a), w = sub(b, p), lu = len(u), lw = len(w);
    if (lu < 1e-6 || lw < 1e-6) { out.push(p); continue; }
    const cos = punkt(u, w) / (lu * lw);
    if (cos > 0.996) { out.push(p); continue; }
    const t = Math.min(rb, lu * 0.45, lw * 0.45);
    const p0 = lerp3(p, a, t / lu), p2 = lerp3(p, b, t / lw);
    const n = 6;
    for (let k = 0; k <= n; k++) {
      const s = k / n, q = [0, 0, 0];
      for (let c = 0; c < 3; c++) q[c] = (1 - s) * (1 - s) * p0[c] + 2 * (1 - s) * s * p[c] + s * s * p2[c];
      out.push(q);
    }
  }
  out.push(pts[pts.length - 1]);
  return out;
}

/* Linie in kurze Stücke teilen; an den Geschossgrenzen der Punkt doppelt (unten und oben), damit die Leitung sich
   beim Auseinandergehen der Geschosse streckt statt zu reissen */
function teilen(pts, seg) {
  const out = [{ p: pts[0], l: ebene(...pts[0]) }];
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1];
    const cuts = [];
    for (const g of GRENZEN) if ((a[1] - g) * (b[1] - g) < 0) cuts.push((g - a[1]) / (b[1] - a[1]));
    cuts.sort((x, y) => x - y);
    const ts = [0, ...cuts, 1];
    for (let k = 0; k < ts.length - 1; k++) {
      const ta = ts[k], tb = ts[k + 1];
      const lm = ebene(...lerp3(a, b, (ta + tb) / 2));
      const n = Math.max(1, Math.ceil(len(sub(lerp3(a, b, tb), lerp3(a, b, ta))) / seg));
      for (let j = 1; j <= n; j++) out.push({ p: lerp3(a, b, ta + (tb - ta) * j / n), l: lm });
      if (k < ts.length - 2) out.push({ p: lerp3(a, b, tb), l: ebene(...lerp3(a, b, (tb + ts[k + 2]) / 2)) });
    }
  }
  return out;
}

class Netz {
  constructor(r, seg) { this.r = r; this.seg = seg; this.linien = []; this.pkt = []; this.max = 0; }
  dBei(p) {
    if (!this.pkt.length) return 0;
    const ye = p[1] + ebene(...p) * GREF;
    let best = Infinity, bd = 0;
    for (const e of this.pkt) {
      const d = Math.hypot(e[0] - p[0], e[1] + e[4] * GREF - ye, e[2] - p[2]);
      if (d < best) { best = d; bd = e[3] + d; }
    }
    return bd;
  }
  linie(pts, o = {}) {
    const r = o.r || this.r;
    const q = teilen(o.ohneBogen ? pts : bogen(pts, o.rb ?? Math.min(0.42, r * 2.6 + 0.12)), this.seg);
    let d0 = o.d0;
    if (d0 === undefined) d0 = (o.von || this).dBei(q[0].p);
    const d = [d0];
    for (let i = 1; i < q.length; i++) {
      const a = q[i - 1], b = q[i];
      d.push(d[i - 1] + Math.hypot(b.p[0] - a.p[0], b.p[1] + b.l * GREF - a.p[1] - a.l * GREF, b.p[2] - a.p[2]));
    }
    this.linien.push({ q, d, r, rueck: !!o.rueck });
    q.forEach((e, i) => this.pkt.push([e.p[0], e.p[1], e.p[2], d[i], e.l]));
    this.max = Math.max(this.max, d[d.length - 1]);
    return this;
  }
  /* Rohr mit Rahmen durch Paralleltransport, Deckel an den Enden */
  geometrie(seiten) {
    const P = [], N = [], D = [], F = [], R = [], L = [], I = [];
    for (const li of this.linien) {
      const q = li.q, n = q.length, r = li.r, v0 = P.length / 3;
      const tan = q.map((e, i) => {
        let a = q[Math.max(0, i - 1)].p, b = q[Math.min(n - 1, i + 1)].p;
        if (len(sub(b, a)) < 1e-6) { a = q[Math.max(0, i - 2)].p; b = q[Math.min(n - 1, i + 2)].p; }
        return norm(sub(b, a));
      });
      let nv = Math.abs(tan[0][1]) < 0.9 ? norm(kreuz(tan[0], [0, 1, 0])) : norm(kreuz(tan[0], [1, 0, 0]));
      for (let i = 0; i < n; i++) {
        const t = tan[i];
        nv = norm(sub(nv, t.map(c => c * punkt(nv, t))));
        const bv = kreuz(t, nv), c = q[i].p;
        for (let k = 0; k < seiten; k++) {
          const w = k / seiten * Math.PI * 2, cs = Math.cos(w), sn = Math.sin(w);
          const dx = [nv[0] * cs + bv[0] * sn, nv[1] * cs + bv[1] * sn, nv[2] * cs + bv[2] * sn];
          P.push(c[0] + dx[0] * r, c[1] + dx[1] * r, c[2] + dx[2] * r); N.push(dx[0], dx[1], dx[2]);
          D.push(li.d[i]); F.push(li.rueck ? -li.d[i] : li.d[i]); R.push(r); L.push(q[i].l);
        }
      }
      for (let i = 0; i < n - 1; i++) for (let k = 0; k < seiten; k++) {
        const a = v0 + i * seiten + k, b = v0 + (i + 1) * seiten + k;
        const c = v0 + (i + 1) * seiten + (k + 1) % seiten, d = v0 + i * seiten + (k + 1) % seiten;
        I.push(a, c, b, a, d, c);
      }
      for (const [i, sgn] of [[0, -1], [n - 1, 1]]) {
        const t = tan[i], c = q[i].p, m = P.length / 3;
        P.push(c[0], c[1], c[2]); N.push(t[0] * sgn, t[1] * sgn, t[2] * sgn);
        D.push(li.d[i]); F.push(li.rueck ? -li.d[i] : li.d[i]); R.push(0); L.push(q[i].l);
        for (let k = 0; k < seiten; k++) {
          const a = v0 + i * seiten + k, b = v0 + i * seiten + (k + 1) % seiten;
          if (sgn < 0) I.push(m, b, a); else I.push(m, a, b);
        }
      }
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(P, 3));
    g.setAttribute('normal', new Float32BufferAttribute(N, 3));
    g.setAttribute('aD', new Float32BufferAttribute(D, 1));
    g.setAttribute('aF', new Float32BufferAttribute(F, 1));
    g.setAttribute('aR', new Float32BufferAttribute(R, 1));
    g.setAttribute('aLevel', new Float32BufferAttribute(L, 1));
    g.setIndex(I);
    g.computeBoundingSphere();
    return g;
  }
}

/* Bodenheizung: Mäander als flache Bänder. Der Vorlauf (rot) beginnt in der Ecke beim Verteiler, die Farbe läuft über
   den Raum zum Rücklauf (blau). Gerade Zahl Bahnen: das Ende liegt wieder auf der Seite des Anfangs. */
function maeander(W, H, p0) {
  const n = Math.max(2, 2 * Math.round(H / (2 * p0))), p = H / (n - 1), pts = [];
  for (let i = 0; i < n; i++) {
    const v = i * p;
    if (i % 2 === 0) pts.push([0, v], [W, v]); else pts.push([W, v], [0, v]);
  }
  return pts;
}
class Schlangen {
  constructor(w) { this.w = w; this.p = []; this.d = []; this.t = []; this.l = []; this.q = []; this.max = 0; }
  /* pts: Punkte [x, y, z] in der Ebene, Farbe und Zeichnen von t0 bis t1 entlang der Länge */
  band(pts, l, d0, dLen, t0, t1) {
    let ges = 0;
    const s = [0];
    for (let i = 1; i < pts.length; i++) { ges += len(sub(pts[i], pts[i - 1])); s.push(ges); }
    const h = this.w / 2;
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1], v = sub(b, a), lv = Math.hypot(v[0], v[2]);
      if (lv < 1e-5) continue;
      const tx = v[0] / lv, tz = v[2] / lv, nx = -tz * h, nz = tx * h;
      const A = [a[0] - tx * h, a[1], a[2] - tz * h], Bp = [b[0] + tx * h, b[1], b[2] + tz * h];
      const q = [[A[0] + nx, A[1], A[2] + nz], [A[0] - nx, A[1], A[2] - nz], [Bp[0] - nx, Bp[1], Bp[2] - nz], [Bp[0] + nx, Bp[1], Bp[2] + nz]];
      const ta = mix(t0, t1, s[i] / ges), tb = mix(t0, t1, s[i + 1] / ges);
      const da = d0 + dLen * s[i] / ges, db = d0 + dLen * s[i + 1] / ges;
      for (const [k, tt, dd] of [[0, ta, da], [1, ta, da], [2, tb, db], [0, ta, da], [2, tb, db], [3, tb, db]]) {
        this.p.push(q[k][0], q[k][1], q[k][2]); this.t.push(tt); this.d.push(dd); this.l.push(l); this.q.push(k === 0 || k === 3 ? 1 : -1);
      }
    }
    this.max = Math.max(this.max, d0 + dLen);
  }
  geometrie() {
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(this.p, 3));
    g.setAttribute('aD', new Float32BufferAttribute(this.d, 1));
    g.setAttribute('aT', new Float32BufferAttribute(this.t, 1));
    g.setAttribute('aLevel', new Float32BufferAttribute(this.l, 1));
    g.setAttribute('aQ', new Float32BufferAttribute(this.q, 1));
    g.computeBoundingSphere();
    return g;
  }
}
const bez = (p0, p1, p2, p3, n = 14) => {
  const out = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, a = (1 - t) ** 3, b = 3 * (1 - t) ** 2 * t, c = 3 * (1 - t) * t * t, d = t ** 3;
    out.push([0, 1, 2].map(k => a * p0[k] + b * p1[k] + c * p2[k] + d * p3[k]));
  }
  return out;
};

/* ---------- Das Haus ---------- */
/* PV-Modul, nach Süden geneigt: Rahmen als Körper, darauf das Glas mit den Zellen */
function pvModul(S, xa, xb, zN, tiefe, y0, neig, l) {
  const c = Math.cos(neig), s = Math.sin(neig), d = 0.04;
  const zS = zN + tiefe * c, yN = y0 + tiefe * s;
  const oben = [[xa, yN, zN], [xb, yN, zN], [xb, y0, zS], [xa, y0, zS]];
  const unten = oben.map(p => [p[0], p[1] - d * c, p[2] - d * s]);
  S.mit(M.blech, () => S.quader([...unten, ...oben], l));
  const r = 0.03, e = 0.003;
  const glas = [[xa + r, yN - r * s + e * c, zN + r * c + e * s], [xb - r, yN - r * s + e * c, zN + r * c + e * s],
    [xb - r, y0 + r * s + e * c, zS - r * c + e * s], [xa + r, y0 + r * s + e * c, zS - r * c + e * s]];
  S.mit(M.pv, () => S.vier(glas[0], glas[1], glas[2], glas[3], [0, c, s], l));
  /* Stützen hinten (Unterkonstruktion) */
  S.mit(M.blech, () => { for (const x of [xa + 0.15, xb - 0.15]) S.kiste(x - 0.02, x + 0.02, 9.0, yN - d * c, zN + 0.02, zN + 0.06, l); });
}

function bauHaus() {
  const S = new Schale(), SU = new Schale(), G = new Schale(M.fenster), T = new Schale(M.geraet), TU = new Schale(M.geraet);
  const K = new Kanten(), KU = new Kanten();
  const welche = l => l === 0 ? [SU, KU] : [S, K];

  /* Fenster je Geschoss (EG bis 2. OG): Süd raumhoch zum Balkon, Nord Zimmer und Treppenhaus, Ost und West je drei */
  const fensterS = [[-10.2, -6.4, 0, 2.35, 1], [-5.4, -1.0, 0, 2.35, 1], [1.0, 5.4, 0, 2.35, 1], [6.4, 10.2, 0, 2.35, 1]];
  const fensterN = L => [[-9.6, -7.9, 0.9, 2.35, 1], [-5.3, -3.6, 0.9, 2.35, 1], [3.6, 5.3, 0.9, 2.35, 1], [7.9, 9.6, 0.9, 2.35, 1],
    L === 1 ? [-0.95, 0.95, 0, 2.35, 1] : [-1.8, -0.45, 1.1, 2.45, 1]];
  const fensterO = [[-4.9, -3.6, 0.9, 2.35, 1], [-1.9, -0.6, 0.9, 2.35, 1], [1.2, 4.6, 0, 2.35, 1]];
  const verschieben = (oe, y) => oe.map(e => [e[0], e[1], e[2] + y, e[3] + y, e[4]]);

  /* Untergeschoss in Beton */
  platte(SU, KU, { x0: -AX, x1: AX, z0: -AZ, z1: AZ, y0: -3.3, y1: -3.0, l: 0, mo: M.beton, mu: M.beton, mk: M.beton });
  ring(SU, KU, null, 0, -3.0, -0.3, WD, { s: [], n: [], o: [], w: [] }, KL.haus, { mA: M.beton, mI: M.beton, mO: M.beton });
  const ugWand = [[4.8, 4.92, -5.65, -1.35], [4.92, 10.65, -0.62, -0.5], [-4.5, -4.38, 1.6, 5.65], [-7.6, -7.48, 1.6, 5.65],
    [-10.65, -0.15, 1.48, 1.6], [-7.6, -7.48, -5.65, -1.6], [-10.65, -2.25, -1.72, -1.6]];
  for (const w of ugWand) { SU.kiste(w[0], w[1], -3.0, -0.3, w[2], w[3], 0); KU.innen(w[0], w[1], -3.0, -0.3, w[2], w[3], 0); }

  for (let L = 0; L <= 3; L++) {
    const y = YF[L], [s, k] = welche(L);
    if (L >= 1) {
      platte(s, k, { x0: -AX, x1: AX, z0: -AZ, z1: AZ, y0: y - 0.3, y1: y, l: L, mk: L === 1 ? M.sockel : M.putz,
        loecher: [[-1.95, 0.15, -5.55, -2.4], [0.35, 1.95, -5.5, -3.7], [2.3, 4.3, -2.7, -1.3], [-4.3, -2.3, -2.7, -1.3]] });
      ring(s, k, G, L, y, y + 2.7, WD, { s: verschieben(fensterS, y), n: verschieben(fensterN(L), y), o: verschieben(fensterO, y), w: verschieben(fensterO, y) });
    }
    /* Treppenhaus mit Lift */
    const kern = [[-2.25, -2.05, -5.65, -1.4], [2.05, 2.25, -5.65, -1.4]];
    const sued = L === 0 ? [[-2.25, -0.45], [0.45, 2.25]] : [[-2.25, -1.8], [-0.9, 0.9], [1.8, 2.25]];
    for (const w of kern) { s.kiste(w[0], w[1], y, y + 2.7, w[2], w[3], L); k.innen(w[0], w[1], y, y + 2.7, w[2], w[3], L); }
    for (const w of sued) { s.kiste(w[0], w[1], y, y + 2.7, -1.4, -1.2, L); k.innen(w[0], w[1], y, y + 2.7, -1.4, -1.2, L); }
    s.kiste(0.35, 1.95, y, y + 2.7, -5.5, -3.7, L); k.innen(0.35, 1.95, y, y + 2.7, -5.5, -3.7, L);
    if (L <= 2) s.mit(M.beton, () => {
      lauf(s, k, -1.95, -0.95, -2.4, -4.4, y, 1.5, 9, L);
      s.kiste(-1.95, 0.15, y + 1.28, y + 1.5, -5.55, -4.4, L); k.kiste(-1.95, 0.15, y + 1.28, y + 1.5, -5.55, -4.4, L, KL.innen);
      lauf(s, k, -0.85, 0.15, -4.4, -2.4, y + 1.5, 1.5, 9, L);
    });
    if (L === 0) continue;
    /* Wohnungen: Innenwände, Steigzone, Küche; Westwohnung gespiegelt */
    for (const sg of [1, -1]) {
      const iw = [[4.3, 4.42, -1.3, 0.05], [4.3, 5.6, 0.05, 0.17], [6.4, 6.72, 0.05, 0.17], [6.6, 6.72, -2.2, 0.05], [4.3, 6.72, -2.32, -2.2],
        [2.25, 5.4, -2.94, -2.82], [6.3, 6.85, -2.94, -2.82], [7.75, 10.65, -2.94, -2.82], [6.6, 6.72, -5.65, -2.94],
        [7.9, 8.02, -2.82, -1.05], [7.9, 8.02, -0.2, 0.05], [8.02, 10.65, 0.05, 0.17]];
      for (const w of iw) {
        const xa = sg > 0 ? w[0] : -w[1], xb = sg > 0 ? w[1] : -w[0];
        s.kiste(xa, xb, y, y + 2.7, w[2], w[3], L); k.innen(xa, xb, y, y + 2.7, w[2], w[3], L);
      }
      const sz = [[2.3, 4.3, -2.7, -2.62], [2.3, 4.3, -1.38, -1.3], [2.3, 2.38, -2.62, -1.38], [4.22, 4.3, -2.62, -1.38]];
      for (const w of sz) { const xa = sg > 0 ? w[0] : -w[1], xb = sg > 0 ? w[1] : -w[0]; s.kiste(xa, xb, y, y + 2.7, w[2], w[3], L); }
      const sx0 = sg > 0 ? 2.3 : -4.3, sx1 = sg > 0 ? 4.3 : -2.3;
      k.kiste(sx0, sx1, y, y + 2.7, -2.7, -1.3, L, KL.sz);
      const kx0 = sg > 0 ? 0.45 : -2.05, kx1 = sg > 0 ? 2.05 : -0.45;
      s.mit(M.geraet, () => s.kiste(kx0, kx1, y, y + 0.9, -1.2, -0.6, L)); k.kiste(kx0, kx1, y, y + 0.9, -1.2, -0.6, L, KL.innen);
      /* Bad: WC, Lavabo, Wanne (Email) */
      const bad = [[4.42, 4.95, 0.38, 0.78, -1.93, -1.57], [4.42, 4.92, 0.78, 0.9, -0.8, -0.3], [5.85, 6.55, 0, 0.55, -2.15, -0.3]];
      T.mit(M.email, () => { for (const b of bad) { const xa = sg > 0 ? b[0] : -b[1], xb = sg > 0 ? b[1] : -b[0]; T.kiste(xa, xb, y + b[2], y + b[3], b[4], b[5], L); k.kiste(xa, xb, y + b[2], y + b[3], b[4], b[5], L, KL.technik); } });
      /* Verteiler der Bodenheizung in der Halle, an der Steigzone */
      const vx0 = sg > 0 ? 3.0 : -3.95, vx1 = sg > 0 ? 3.95 : -3.0;
      T.mit(M.stahl, () => T.kiste(vx0, vx1, y + 0.15, y + 0.82, -1.28, -1.15, L)); k.kiste(vx0, vx1, y + 0.15, y + 0.82, -1.28, -1.15, L, KL.technik);
    }
    /* Wohnungstrennwand */
    s.kiste(-0.15, 0.15, y, y + 2.7, -1.2, 5.65, L); k.innen(-0.15, 0.15, y, y + 2.7, -1.2, 5.65, L);
    /* Balkone 1. und 2. OG aus Beton, Glasgeländer mit Handlauf */
    if (L >= 2) for (const [xa, xb] of [[2.4, 9.8], [-9.8, -2.4]]) {
      s.mit(M.beton, () => s.kiste(xa, xb, y - 0.27, y - 0.05, 6.0, 7.85, L)); k.kiste(xa, xb, y - 0.27, y - 0.05, 6.0, 7.85, L, KL.haus);
      G.mit(M.gelaender, () => {
        G.vier([xa, y - 0.05, 7.82], [xb, y - 0.05, 7.82], [xb, y + 0.98, 7.82], [xa, y + 0.98, 7.82], [0, 0, 1], L);
        G.vier([xa, y - 0.05, 6.0], [xa, y - 0.05, 7.82], [xa, y + 0.98, 7.82], [xa, y + 0.98, 6.0], [-1, 0, 0], L);
        G.vier([xb, y - 0.05, 6.0], [xb, y - 0.05, 7.82], [xb, y + 0.98, 7.82], [xb, y + 0.98, 6.0], [1, 0, 0], L);
      });
      s.mit(M.rahmen, () => {
        s.kiste(xa - 0.02, xb + 0.02, y + 0.98, y + 1.03, 7.79, 7.86, L);
        s.kiste(xa - 0.025, xa + 0.025, y + 0.98, y + 1.03, 6.0, 7.79, L);
        s.kiste(xb - 0.025, xb + 0.025, y + 0.98, y + 1.03, 6.0, 7.79, L);
        s.kiste(xa, xb, y - 0.05, y + 0.04, 7.8, 7.845, L);
      });
      K.zug([[xa, y + 0.98, 6.0], [xa, y + 0.98, 7.82], [xb, y + 0.98, 7.82], [xb, y + 0.98, 6.0]], L, KL.fenster);
      K.s([xa, y - 0.05, 7.82], [xa, y + 0.98, 7.82], L, KL.fenster); K.s([xb, y - 0.05, 7.82], [xb, y + 0.98, 7.82], L, KL.fenster);
    }
  }
  /* Vordach über dem Eingang (Nord) */
  S.mit(M.beton, () => S.kiste(-1.7, 1.7, 2.45, 2.65, -7.3, -6.0, 1)); K.kiste(-1.7, 1.7, 2.45, 2.65, -7.3, -6.0, 1, KL.haus);
  /* Sitzplatz EG auf dem Terrain (Platten) */
  for (const [xa, xb] of [[2.4, 9.8], [-9.8, -2.4]]) { S.mit(M.platten, () => S.kiste(xa, xb, -0.3, -0.18, 6.0, 8.0, 0)); K.kiste(xa, xb, -0.3, -0.18, 6.0, 8.0, 0, KL.aussen); }
  /* Dach: Decke mit Kies, Brüstung mit Blech, Liftüberfahrt, PV-Anlage */
  platte(S, K, { x0: -AX, x1: AX, z0: -AZ, z1: AZ, y0: 8.7, y1: 9.0, l: 4, mo: M.kies });
  ring(S, K, null, 4, 9.0, 9.6, 0.25, { s: [], n: [], o: [], w: [] }, KL.haus, { mA: M.putz, mI: M.putz, mO: M.blech });
  S.mit(M.blech, () => {
    const a = AX + 0.04, b = AZ + 0.04, t = 0.29;
    S.kiste(-a, a, 9.6, 9.65, AZ - t, b, 4); S.kiste(-a, a, 9.6, 9.65, -b, -AZ + t, 4);
    S.kiste(AX - t, a, 9.6, 9.65, -AZ + t, AZ - t, 4); S.kiste(-a, -AX + t, 9.6, 9.65, -AZ + t, AZ - t, 4);
    S.kiste(0.3, 2.0, 10.1, 10.14, -5.55, -3.65, 4);
  });
  S.mit(M.putz, () => S.kiste(0.35, 1.95, 9.0, 10.1, -5.5, -3.7, 4)); K.kiste(0.35, 1.95, 9.0, 10.1, -5.5, -3.7, 4, KL.haus);
  {
    const frei = [[-0.1, 2.4, -6, -3.3], [3.0, 4.2, -3.05, -1.85], [3.55, 4.65, -2.05, -0.9], [-4.65, -3.55, -2.05, -0.9]];
    const neig = 12 * Math.PI / 180, tiefe = 1.0, br = 1.13;
    for (let zN = -5.2; zN < 4.4; zN += 1.5) for (let xa = -10.3; xa + br <= 10.31; xa += br + 0.03) {
      const xb = xa + br, zS = zN + tiefe;
      if (frei.some(f => xb > f[0] && xa < f[1] && zS > f[2] && zN < f[3])) continue;
      pvModul(S, xa, xb, zN, tiefe, 9.12, neig, 4);
    }
  }

  /* Technikraum: Speicher Heizung, Warmwasser, Verteiler mit Heizgruppen, Lüftungsgerät, Wasserzähler, Verteilbatterie */
  TU.mit(M.speicher, () => {
    TU.zylinder(9.95, -3.0, -0.95, -4.85, 0.42, 0); TU.zylinder(9.95, -3.0, -1.3, -1.9, 0.4, 0);
  });
  KU.kreis(9.95, -3.0, -4.85, 0.42, 0, KL.technik); KU.kreis(9.95, -0.95, -4.85, 0.42, 0, KL.technik);
  KU.kreis(9.95, -1.95, -4.85, 0.42, 0, KL.technik, 28);
  KU.kreis(9.95, -3.0, -1.9, 0.4, 0, KL.technik); KU.kreis(9.95, -1.3, -1.9, 0.4, 0, KL.technik);
  for (const x of [6.65, 7.75]) { TU.kiste(x, x + 0.45, -2.4, -1.5, -5.55, -5.3, 0); KU.kiste(x, x + 0.45, -2.4, -1.5, -5.55, -5.3, 0, KL.technik); }
  TU.kiste(5.3, 7.3, -3.0, -0.95, -3.1, -2.1, 0); KU.kiste(5.3, 7.3, -3.0, -0.95, -3.1, -2.1, 0, KL.technik);
  KU.s([6.3, -3.0, -2.1], [6.3, -0.95, -2.1], 0, KL.technik);
  TU.mit(M.stahl, () => TU.kiste(4.88, 5.08, -2.5, -2.15, -4.6, -2.6, 0)); KU.kiste(4.88, 5.08, -2.5, -2.15, -4.6, -2.6, 0, KL.technik);
  TU.mit(M.dunkel, () => TU.kiste(5.3, 5.5, -1.65, -1.35, -5.45, -5.15, 0)); KU.kiste(5.3, 5.5, -1.65, -1.35, -5.45, -5.15, 0, KL.technik);
  /* Kontrollschacht vor dem Haus */
  TU.mit(M.beton, () => TU.zylinder(4.1, -4.1, -0.31, -8.6, 0.5, 0)); KU.kreis(4.1, -4.1, -8.6, 0.5, 0, KL.technik); KU.kreis(4.1, -0.3, -8.6, 0.5, 0, KL.technik);
  /* Wärmepumpe aussen (Luft/Wasser, ohne Marke) auf Sockel, Lüftergitter gegen Osten */
  T.mit(M.beton, () => T.kiste(12.35, 13.65, -0.3, -0.12, -5.25, -3.35, 0)); K.kiste(12.35, 13.65, -0.3, -0.12, -5.25, -3.35, 0, KL.aussen);
  T.kiste(12.5, 13.5, -0.12, 1.2, -5.1, -3.5, 0); K.kiste(12.5, 13.5, -0.12, 1.2, -5.1, -3.5, 0, KL.technik);
  {
    const gitter = new CylinderGeometry(0.47, 0.47, 0.03, 40, 1); gitter.rotateZ(Math.PI / 2); gitter.translate(13.5, 0.55, -4.3);
    T.mit(M.dunkel, () => T.fremd(gitter, 0));
    const nabe = new CylinderGeometry(0.09, 0.09, 0.05, 20, 1); nabe.rotateZ(Math.PI / 2); nabe.translate(13.52, 0.55, -4.3);
    T.mit(M.stahl, () => T.fremd(nabe, 0));
    T.mit(M.dunkel, () => T.kiste(12.55, 13.45, 1.2, 1.22, -5.05, -3.55, 0));
  }
  K.kreisX(13.505, 0.55, -4.3, 0.5, 0, KL.technik); K.kreisX(13.505, 0.55, -4.3, 0.3, 0, KL.technik, 24);
  for (let i = 0; i < 4; i++) { const w = i / 4 * Math.PI; K.s([13.505, 0.55 + Math.cos(w) * 0.5, -4.3 + Math.sin(w) * 0.5], [13.505, 0.55 - Math.cos(w) * 0.5, -4.3 - Math.sin(w) * 0.5], 0, KL.technik); }
  for (let i = 1; i < 6; i++) K.s([12.5 + i / 6, 1.205, -5.1], [12.5 + i / 6, 1.205, -3.5], 0, KL.technik);
  /* Ansaugung Aussenluft im Garten */
  T.mit(M.stahl, () => { T.zylinder(13.5, -0.3, 0.9, 1.5, 0.26, 0, 24); T.zylinder(13.5, 0.97, 1.05, 1.5, 0.38, 0, 24); });
  T.mit(M.dunkel, () => T.zylinder(13.5, 0.9, 0.97, 1.5, 0.25, 0, 24));
  K.kreis(13.5, 0.9, 1.5, 0.26, 0, KL.technik, 24);
  K.kreis(13.5, 1.05, 1.5, 0.38, 0, KL.technik, 24); K.kreis(13.5, 0.97, 1.5, 0.38, 0, KL.technik, 24);
  /* Fortluft über Dach */
  T.mit(M.stahl, () => T.zylinder(3.6, 9.97, 10.05, -2.45, 0.32, 4, 24)); K.kreis(3.6, 10.05, -2.45, 0.32, 4, KL.technik, 24); K.kreis(3.6, 9.97, -2.45, 0.32, 4, KL.technik, 24);
  /* Luftauslässe an der Decke (Teller) */
  const teller = [[3.0, 3.0], [8.0, 3.0], [9.3, -1.2], [4.4, -4.2], [8.7, -4.4], [5.5, -1.1], [1.25, -0.85]];
  T.mit(M.email, () => { for (let L = 1; L <= 3; L++) for (const sg of [1, -1]) for (const [x, z] of teller) T.zylinder(x * sg, YF[L] + 2.67, YF[L] + 2.7, z, 0.15, L + 1, 16); });
  return { S, SU, G, T, TU, K, KU };
}

/* Bäume und Sträucher (Lage, Höhe, Kronenradius, Form) */
const BAEUME = [
  { x: -15.9, z: 2.6, hoehe: 9.2, r: 2.7, samen: 3 }, { x: -18.6, z: 9.4, hoehe: 7.4, r: 2.2, samen: 7 },
  { x: -15.4, z: -8.8, hoehe: 8.6, r: 1.9, form: 'schlank', samen: 11 },
  { x: -12.7, z: 7.7, hoehe: 1.5, r: 0.85, ballen: 5, samen: 21, busch: true }, { x: -13.3, z: 5.4, hoehe: 1.2, r: 0.7, ballen: 4, samen: 23, busch: true },
  { x: 12.6, z: 7.4, hoehe: 1.4, r: 0.8, ballen: 5, samen: 25, busch: true }, { x: -2.3, z: -7.1, hoehe: 1.0, r: 0.55, ballen: 4, samen: 27, busch: true },
  { x: 2.3, z: -7.1, hoehe: 1.0, r: 0.55, ballen: 4, samen: 29, busch: true }
];

/* ---------- Leitungen der drei Gewerke ---------- */
function bauLeitungen(mobil) {
  const seg = mobil ? 0.4 : 0.25;
  const N = {
    HVL: new Netz(0.075, seg), HRL: new Netz(0.075, seg), PWC: new Netz(0.065, seg), PWH: new Netz(0.065, seg),
    PWHC: new Netz(0.055, seg), WAS: new Netz(0.1, seg), AUL: new Netz(0.18, seg), ZUL: new Netz(0.17, seg),
    ABL: new Netz(0.17, seg), FOL: new Netz(0.18, seg), ZULF: new Netz(0.062, seg), ABLF: new Netz(0.062, seg)
  };
  const FBH = new Schlangen(mobil ? 0.085 : 0.06);
  const { HVL, HRL, PWC, PWH, PWHC, WAS, AUL, ZUL, ABL, FOL, ZULF, ABLF } = N;

  /* Heizung: Wärmepumpe aussen, Speicher und Verteiler im Technikraum, Hauptleitung unter der Decke UG */
  HVL.linie([[12.5, 0.25, -4.0], [12.2, 0.25, -4.0], [12.2, -1.1, -4.0], [10.75, -1.1, -4.0], [10.75, -1.1, -4.85], [10.75, -1.35, -4.85], [10.37, -1.35, -4.85]], { d0: 0 });
  HRL.linie([[12.5, 0.25, -4.6], [12.35, 0.25, -4.6], [12.35, -1.28, -4.6], [10.5, -1.28, -4.6], [10.5, -2.55, -4.6], [10.29, -2.55, -4.6]], { d0: 0, rueck: true });
  HVL.linie([[9.95, -0.95, -4.85], [9.95, -0.62, -4.85], [9.95, -0.62, -5.38], [8.7, -0.62, -5.38], [8.7, -1.35, -5.38], [6.0, -1.35, -5.38],
    [6.0, -0.5, -5.38], [6.0, -0.5, -1.0], [-3.48, -0.5, -1.0], [-3.48, -0.5, -1.45], [-3.48, 6.62, -1.45], [-3.48, 6.62, -1.22]]);
  HRL.linie([[9.7, -0.95, -4.62], [9.7, -0.8, -4.62], [9.7, -0.8, -5.2], [8.5, -0.8, -5.2], [8.5, -1.75, -5.2], [6.18, -1.75, -5.2],
    [6.18, -0.68, -5.2], [6.18, -0.68, -0.82], [-3.3, -0.68, -0.82], [-3.3, -0.68, -1.45], [-3.3, 6.44, -1.45], [-3.3, 6.44, -1.22]], { rueck: true });
  HVL.linie([[3.48, -0.5, -1.0], [3.48, -0.5, -1.45], [3.48, 6.62, -1.45], [3.48, 6.62, -1.22]]);
  HRL.linie([[3.3, -0.68, -0.82], [3.3, -0.68, -1.45], [3.3, 6.44, -1.45], [3.3, 6.44, -1.22]], { rueck: true });
  for (const y of [0, 3]) for (const sg of [1, -1]) {
    HVL.linie(spiegel([[3.48, y + 0.62, -1.45], [3.48, y + 0.62, -1.22]], sg), { ohneBogen: true });
    HRL.linie(spiegel([[3.3, y + 0.44, -1.45], [3.3, y + 0.44, -1.22]], sg), { ohneBogen: true, rueck: true });
  }
  /* Bodenheizung: sechs Heizkreise je Wohnung vom Verteiler in der Halle. Die Anbindeleitungen laufen rechtwinklig und
     gebündelt durch die Türen, Vorlauf und Rücklauf nebeneinander. Je Raum: Ecke C, erste Richtung A, Route vom Verteiler.
     Die Schnecke beginnt in C in Richtung A; B (quer dazu) zeigt in den Raum. */
  const sp = mobil ? 0.42 : 0.3, ov = 0.075, rg = 0.12;
  const RAUM = [
    { c: [0.45, 1.35], a: [0, 1], w: 4.05, h: 4.5, weg: [[3.08, -1.1], [3.08, 0.52], [0.45, 0.52]] },
    { c: [5.25, 1.35], a: [0, 1], w: 4.05, h: 5.15, weg: [[3.24, -1.1], [3.24, 1.12], [5.25, 1.12]] },
    { c: [8.3, -0.35], a: [1, 0], w: 2.1, h: 2.2, weg: [[3.4, -1.1], [3.4, 0.92], [7.7, 0.92], [7.7, -0.35]] },
    { c: [7.25, -3.2], a: [1, 0], w: 3.15, h: 2.2, weg: [[3.56, -1.1], [3.56, 0.72], [7.06, 0.72], [7.06, -3.2]] },
    { c: [6.2, -3.2], a: [0, -1], w: 2.2, h: 3.65, weg: [[3.72, -1.1], [3.72, 0.52], [6.86, 0.52], [6.86, -2.55], [6.2, -2.55]] },
    { c: [5.75, -0.3], a: [0, -1], w: 1.7, h: 0.75, weg: [[3.88, -1.1], [3.88, 0.32], [5.75, 0.32]] }
  ];
  /* Parallele zu einem rechtwinkligen Zug, um o zur Seite (dz, -dx) der Laufrichtung */
  const versetzt = (pts, o) => {
    const n = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const dx = pts[i + 1][0] - pts[i][0], dz = pts[i + 1][1] - pts[i][1], l = Math.hypot(dx, dz) || 1;
      n.push([dz / l, -dx / l]);
    }
    return pts.map((p, i) => {
      const a = n[Math.max(0, i - 1)], b = n[Math.min(n.length - 1, i)];
      let ox = b[0], oz = b[1];
      if (i === pts.length - 1) { ox = a[0]; oz = a[1]; }
      else if (i > 0 && Math.abs(a[0] * b[0] + a[1] * b[1]) < 0.5) { ox = a[0] + b[0]; oz = a[1] + b[1]; }
      return [p[0] + ox * o, p[1] + oz * o];
    });
  };
  const laenge = pts => pts.reduce((t, p, i) => i ? t + Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) : 0, 0);
  for (let L = 1; L <= 3; L++) for (const sg of [1, -1]) {
    const y = YF[L], dv = HVL.dBei(spiegel([[3.48, y + 0.62, -1.22]], sg)[0]);
    RAUM.forEach((R, i) => {
      const [cx, cz] = R.c, [ax, az] = R.a, bx = az, bz = -ax;
      const weg = [...R.weg, R.c];
      const welt2 = ([u, v]) => [cx + ax * u + bx * v, cz + az * u + bz * v];
      const loc = maeander(R.w, R.h, sp).map(welt2);
      /* Rücklauf: aussen an der Kante zurück, dann neben dem Vorlauf zum Verteiler */
      const parallel = versetzt(weg, ov).reverse();
      const rueck = [welt2([0, R.h]), welt2([-rg, R.h]), welt2([-rg, ov]), ...parallel.slice(1)];
      const yo = y + 0.07 + i * 0.003;
      const welt = (pts, yy) => pts.map(([x, z]) => [x * sg, yy, z]);
      const lw = laenge(weg), lr = laenge(rueck), ls = laenge(loc), k = 0.55;
      const d0 = dv + 0.3;
      FBH.band(welt(weg, yo), L, d0, lw * k, 0, 0);
      FBH.band(welt(loc, y + 0.045), L, d0 + lw * k, ls * 0.1, 0, 1);
      FBH.band(welt(rueck, yo), L, d0 + lw * k + ls * 0.1, lr * k, 1, 1);
    });
  }

  /* Lüftung: Aussenluft im Garten, Gerät im Technikraum, Kanäle in die Steigzonen und in den Decken zu den Räumen */
  AUL.linie([[13.5, 0.85, 1.5], [13.5, -1.9, 1.5], [13.5, -1.9, -2.9], [7.3, -1.9, -2.9]], { d0: 0 });
  const dK = AUL.max + 0.6;
  FOL.linie([[5.3, -1.0, -2.45], [3.6, -1.0, -2.45], [3.6, 9.97, -2.45]], { d0: dK });
  ZUL.linie([[5.3, -1.7, -2.45], [2.6, -1.7, -2.45], [2.6, 8.9, -2.45]], { d0: dK });
  ABL.linie([[5.3, -1.35, -2.45], [3.1, -1.35, -2.45], [3.1, 8.77, -2.45]], { d0: dK, rueck: true });
  ZUL.linie([[4.45, -1.7, -2.45], [4.45, -1.7, -0.45], [-4.45, -1.7, -0.45], [-4.45, -1.7, -2.45], [-2.6, -1.7, -2.45], [-2.6, 8.9, -2.45]]);
  ABL.linie([[4.7, -1.35, -2.45], [4.7, -1.35, -0.85], [-4.6, -1.35, -0.85], [-4.6, -1.35, -2.45], [-3.1, -1.35, -2.45], [-3.1, 8.77, -2.45]], { rueck: true });
  for (let L = 1; L <= 3; L++) for (const sg of [1, -1]) {
    const yz = YF[L] + 2.9, ya = YF[L] + 2.77, yb = YF[L] + 2.7;
    const fz = (pts) => ZULF.linie(spiegel(pts, sg), { von: ZUL });
    const fa = (pts) => ABLF.linie(spiegel(pts, sg), { von: ABL, rueck: true });
    const an = (pts, y) => pts.map(([x, z]) => [x, y, z]);
    const sued = [[2.6, -2.45], [2.85, -2.45], [2.85, -1.1]];
    fz(an([...sued, ...bez([2.85, 0, -1.1], [2.85, 0, 0.4], [3.0, 0, 1.4], [3.0, 0, 3.0]).slice(1).map(p => [p[0], p[2]])], yz).concat([[3.0, yb, 3.0]]));
    fz(an([...sued, ...bez([2.85, 0, -1.1], [2.85, 0, 0.8], [6.0, 0, 3.0], [8.0, 0, 3.0]).slice(1).map(p => [p[0], p[2]])], yz).concat([[8.0, yb, 3.0]]));
    fz(an([...sued, ...bez([2.85, 0, -1.1], [3.6, 0, -0.6], [8.0, 0, -0.6], [9.3, 0, -1.2]).slice(1).map(p => [p[0], p[2]])], yz).concat([[9.3, yb, -1.2]]));
    fz(an([[2.6, -2.45], [2.6, -2.95], ...bez([2.6, 0, -2.95], [2.6, 0, -3.8], [3.4, 0, -4.2], [4.4, 0, -4.2]).slice(1).map(p => [p[0], p[2]])], yz).concat([[4.4, yb, -4.2]]));
    fz(an([[2.6, -2.45], [2.6, -2.95], ...bez([2.6, 0, -2.95], [3.2, 0, -3.4], [6.5, 0, -4.4], [8.7, 0, -4.4]).slice(1).map(p => [p[0], p[2]])], yz).concat([[8.7, yb, -4.4]]));
    fa(an([[3.1, -2.45], [3.1, -1.9], [4.6, -1.9], ...bez([4.6, 0, -1.9], [5.2, 0, -1.9], [5.5, 0, -1.5], [5.5, 0, -1.1]).slice(1).map(p => [p[0], p[2]])], ya).concat([[5.5, yb, -1.1]]));
    fa(an([[3.1, -2.45], [3.1, -1.15], ...bez([3.1, 0, -1.15], [2.4, 0, -0.9], [1.8, 0, -0.85], [1.25, 0, -0.85]).slice(1).map(p => [p[0], p[2]])], ya).concat([[1.25, yb, -0.85]]));
  }

  /* Sanitär: Hausanschluss mit Wasserzähler, Verteilbatterie, Warmwasser mit Zirkulation; Abwasser über Fallleitungen,
     Grundleitung und Kontrollschacht in die Kanalisation */
  PWC.linie([[5.4, -1.5, -12.6], [-5, -1.5, -12.6]], { d0: 0, r: 0.12 });
  PWC.linie([[5.4, -1.5, -12.6], [13, -1.5, -12.6]], { d0: 0, r: 0.12 });
  PWC.linie([[5.4, -1.5, -12.6], [5.4, -1.5, -5.0], [5.4, -2.34, -4.7], [4.98, -2.34, -4.7], [4.98, -2.34, -2.05], [2.5, -2.34, -2.05], [2.5, 6.62, -2.05], [6.2, 6.62, -2.05]], { d0: 0 });
  PWC.linie([[4.6, -2.34, -2.05], [4.6, -2.34, -0.3], [-4.6, -2.34, -0.3], [-4.6, -2.34, -2.05], [-2.5, -2.34, -2.05], [-2.5, 6.62, -2.05], [-6.2, 6.62, -2.05]]);
  PWC.linie([[4.98, -2.34, -4.3], [9.95, -2.34, -4.3], [9.95, -2.6, -4.3], [9.95, -2.6, -2.3]]);
  const dWW = PWC.dBei([9.95, -2.6, -2.3]);
  PWH.linie([[9.6, -2.17, -1.88], [2.5, -2.17, -1.88], [2.5, 7.0, -1.88]], { d0: dWW });
  PWH.linie([[4.75, -2.17, -1.88], [4.75, -2.17, -0.15], [-4.75, -2.17, -0.15], [-4.75, -2.17, -1.88], [-2.5, -2.17, -1.88], [-2.5, 7.0, -1.88]]);
  PWHC.linie([[9.6, -2.0, -1.71], [2.5, -2.0, -1.71], [2.5, 7.0, -1.71], [2.5, 7.0, -1.88]], { d0: dWW, rueck: true });
  PWHC.linie([[4.9, -2.0, -1.71], [4.9, -2.0, 0.0], [-4.9, -2.0, 0.0], [-4.9, -2.0, -1.71], [-2.5, -2.0, -1.71], [-2.5, 7.0, -1.71], [-2.5, 7.0, -1.88]], { rueck: true });
  for (let L = 1; L <= 3; L++) for (const sg of [1, -1]) {
    const y = YF[L];
    /* im obersten Geschoss ist der Abzweig Teil der Steigleitung */
    if (L < 3) PWC.linie(spiegel([[2.5, y + 0.62, -2.05], [6.2, y + 0.62, -2.05]], sg), { ohneBogen: true });
    PWC.linie(spiegel([[4.5, y + 0.62, -2.05], [4.5, y + 0.62, -0.55]], sg), { ohneBogen: true });
    PWH.linie(spiegel([[2.5, y + 0.8, -1.88], [6.1, y + 0.8, -1.88]], sg), { ohneBogen: true });
    PWH.linie(spiegel([[4.62, y + 0.8, -1.88], [4.62, y + 0.8, -0.6]], sg), { ohneBogen: true });
  }
  /* Abwasser: von der Lüftung über Dach nach unten */
  WAS.linie([[4.1, 9.8, -1.47], [4.1, -3.72, -1.47]], { d0: 0 });
  WAS.linie([[-4.1, 9.8, -1.47], [-4.1, -3.6, -1.47]], { d0: 0 });
  WAS.linie([[-4.1, -3.6, -1.47], [4.1, -3.72, -1.47]], { r: 0.12 });
  WAS.linie([[4.1, -3.72, -1.47], [4.1, -3.84, -6.0], [4.1, -3.9, -8.6]], { r: 0.12 });
  WAS.linie([[4.1, -3.9, -8.6], [4.1, -4.15, -14.0]], { r: 0.12 });
  const dS = WAS.dBei([4.1, -4.15, -14.0]);
  WAS.linie([[4.1, -4.2, -14.0], [13, -4.2, -14.0]], { d0: dS, r: 0.22 });
  WAS.linie([[4.1, -4.2, -14.0], [-5, -4.2, -14.0]], { d0: dS, r: 0.22, rueck: true });
  for (let L = 1; L <= 3; L++) for (const sg of [1, -1]) {
    const y = YF[L] + 0.15;
    WAS.linie(spiegel([[4.1, y, -1.47], [6.2, y, -1.47], [6.2, y, -1.0]], sg), { rueck: true, r: 0.085 });
    WAS.linie(spiegel([[4.68, y, -1.47], [4.68, y, -1.75]], sg), { rueck: true, r: 0.085, ohneBogen: true });
    WAS.linie(spiegel([[4.68, y, -1.47], [4.68, y, -0.55]], sg), { rueck: true, r: 0.085, ohneBogen: true });
  }
  return { N, FBH };
}

/* ---------- Kamera: Stufen und Ausschnitt ---------- */
/* az: Blickrichtung von oben (0 = von Süden, 90 = von Osten), el: Höhe in Grad, box: was ins Bild muss */
const KAM = {
  quer: [
    { az: -26, el: 8, box: 'haus' }, { az: 32, el: 17, box: 'haus' }, { az: 38, el: 23, box: 'offen' },
    { az: 46, el: 25, box: 'offen' }, { az: 58, el: 27, box: 'offen' }, { az: 124, el: 23, box: 'strasse' },
    { az: 32, el: 24, box: 'alles', zoom: 0.94 }
  ],
  hoch: [
    { az: 16, el: 9, box: 'haus' }, { az: 48, el: 18, box: 'haus' }, { az: 52, el: 24, box: 'offen' },
    { az: 60, el: 26, box: 'offen' }, { az: 72, el: 27, box: 'offen' }, { az: 128, el: 23, box: 'strasse' },
    { az: 46, el: 24, box: 'alles', zoom: 0.96 }
  ]
};
const EXPLODE_BEI = [0, 0, 1, 1, 1, 1, 0.78];
function kasten(art, ex, gap) {
  const top = 10.1 + 4 * gap * ex;
  if (art === 'haus') return [[-11.2, -0.3, -6.8], [13.7, 10.1, 7.9]];
  if (art === 'offen') return [[-11.2, -3.3, -6.6], [13.8, top, 7.9]];
  if (art === 'strasse') return [[-7.5, -4.2, -14.4], [11.5, top, 3.5]];
  return [[-11.2, -3.3, -9.1], [13.8, top, 7.9]];
}

/* ---------- Anker für die Beschriftungen ---------- */
const ANKER = {
  wp: [13.0, 1.2, -4.3], speicher: [9.95, -0.95, -4.85], verteiler: [7.4, -1.5, -5.42], fbh: [7.8, 6.05, 3.4],
  steig: [3.3, 7.4, -2.0], technik: [8.4, -0.35, -2.4], treppe: [-0.9, 9.0, -3.8],
  aul: [13.5, 1.05, 1.5], klg: [6.3, -0.95, -2.6], zul: [8.0, 8.7, 3.0], abl: [5.5, 8.7, -1.1], fol: [3.6, 10.05, -2.45],
  wz: [5.4, -1.35, -5.3], ww: [9.95, -1.3, -1.9], was: [4.1, 4.4, -1.47], ks: [4.1, -0.26, -8.6], kanal: [12.5, -4.2, -14.0],
  k9: [11, 9.0, -6], k6: [11, 6.0, -6], k3: [11, 3.0, -6], k0: [11, 0.0, -6], km3: [11, -3.0, -6]
};

/* ---------- Shader ---------- */
/* Rohre: uR Radius (Kern dünner, Isolation aussen), uHuelle 1 = Isolation mit den Strichen des Plans als Stösse */
const ROHR_V = `
attribute float aD; attribute float aF; attribute float aR; attribute float aLevel;
uniform float uExplode, uDick, uZeit, uPuls, uFront, uKopf, uR;
varying float vD; varying vec3 vN; varying vec3 vV; varying float vKopf; varying float vPuls;
void main() {
  vec3 c = position - normal * aR;
  float ph = fract((aF - uZeit * 1.15) / 4.2);
  float p = smoothstep(0.0, 0.04, ph) * (1.0 - smoothstep(0.04, 0.22, ph)) * uPuls;
  float k = (1.0 - smoothstep(0.0, 1.1, uFront - aD)) * step(aD, uFront) * uKopf;
  vec3 pos = c + normal * aR * uR * uDick * (1.0 + 0.28 * p + 0.45 * k);
  pos.y += uExplode * aLevel;
  vec4 w = modelMatrix * vec4(pos, 1.0);
  vN = normalize(mat3(modelMatrix) * normal); vV = cameraPosition - w.xyz; vD = aD; vKopf = k; vPuls = p;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
const ROHR_F = `
uniform vec3 uFarbe, uGrau, uLicht; uniform float uDim, uFront, uMuster, uKanal, uHuelle, uGlanz, uR;
varying float vD; varying vec3 vN; varying vec3 vV; varying float vKopf; varying float vPuls;
void main() {
  if (vD > uFront) discard;
  if (uHuelle > 0.5) {
    if (uMuster > 0.5 && uMuster < 1.5) { if (mod(vD, 0.9) > 0.62) discard; }
    if (uMuster > 1.5) { float m = mod(vD, 1.9); if ((m > 1.3 && m < 1.48) || m > 1.7) discard; }
  }
  vec3 n = normalize(vN), v = normalize(vV);
  float nv = clamp(dot(n, v), 0.0, 1.0), fr = pow(1.0 - nv, 4.0);
  vec3 farbe = mix(uFarbe, uGrau, uDim);
  float nl = dot(n, uLicht);
  float L = 0.52 + 0.42 * max(nl * 0.8 + 0.2, 0.0) + 0.1 * n.y;
  float an = 1.0 - uDim;
  vec3 col;
  if (uKanal > 0.5) {
    /* Kanal: satt matt, heller Kern, kräftiger Rand in der Farbe (wie die Doppellinie im Plan) */
    float rand = smoothstep(0.3, 0.85, 1.0 - nv);
    col = mix(farbe, vec3(1.0), uKanal > 1.5 ? 0.56 : 0.38) * (0.74 + 0.34 * L);
    col = mix(col, farbe * 0.9, rand * 0.88);
    col += vec3(0.05) * pow(max(dot(n, normalize(uLicht + v)), 0.0), 18.0) * an;
  } else if (uHuelle > 0.5) {
    /* Isolation: matt, etwas heller; bei durchgezogenen Leitungen feine Stösse alle 1.2 m */
    col = farbe * (L * 0.55 + 0.5) + vec3(0.05) * fr;
    if (uMuster < 0.5) {
      float f = fract(vD / 1.2), w = max(fwidth(vD) / 1.2, 0.002);
      col *= 1.0 - 0.22 * (1.0 - smoothstep(0.0, w * 1.5, min(f, 1.0 - f) - 0.004));
    }
  } else {
    /* Rohr: glänzend, der Himmel spiegelt sich */
    vec3 h = normalize(uLicht + v), r = reflect(-v, n);
    float sp = pow(max(dot(n, h), 0.0), 70.0) * 0.6 * uGlanz;
    vec3 himmel = mix(vec3(0.2, 0.22, 0.22), vec3(0.86, 0.93, 1.0), smoothstep(-0.25, 0.5, r.y));
    col = farbe * (L * (uR < 0.99 ? 0.62 : 0.92) + 0.06) + (himmel * (0.04 + 0.5 * fr) * uGlanz + sp) * an;
  }
  /* leichtes Leuchten in der Farbe der Leitung */
  col += farbe * 0.1 * an;
  col = mix(col, vec3(1.0), clamp(vPuls * 0.3 * an + vKopf * 0.6, 0.0, 0.85));
  gl_FragColor = vec4(col, mix(1.0, 0.16, uDim));
  #include <colorspace_fragment>
}`;
const BAND_V = `
attribute float aD; attribute float aT; attribute float aLevel; attribute float aQ;
uniform float uExplode, uZeit, uPuls, uFront;
varying float vD; varying float vT; varying float vPuls; varying float vKopf; varying float vQ;
void main() {
  vec3 pos = position; pos.y += uExplode * aLevel;
  vD = aD; vT = aT; vQ = aQ;
  float ph = fract(aT * 4.0 - uZeit * 0.16);
  vPuls = smoothstep(0.0, 0.04, ph) * (1.0 - smoothstep(0.04, 0.22, ph)) * uPuls;
  vKopf = (1.0 - smoothstep(0.0, 0.6, uFront - aD)) * step(aD, uFront);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
}`;
const BAND_F = `
uniform vec3 uVL, uRL, uGrau; uniform float uDim, uFront, uWasch;
varying float vD; varying float vT; varying float vPuls; varying float vKopf; varying float vQ;
void main() {
  if (vD > uFront) discard;
  /* flaches Band, schattiert wie ein rundes Rohr von oben */
  float q = clamp(vQ, -1.0, 1.0), rund = sqrt(max(1.0 - q * q, 0.0));
  vec3 farbe = mix(uVL, uRL, smoothstep(0.06, 0.94, vT));
  vec3 col = farbe * (0.74 + 0.34 * rund) + farbe * 0.08;
  col += vec3(pow(max(1.0 - abs(q + 0.3) * 2.6, 0.0), 3.0) * 0.26 * (1.0 - uDim));
  col = mix(col, vec3(1.0), uWasch * 0.38);
  col = mix(col, vec3(1.0), clamp(vPuls * 0.35 * (1.0 - uDim) + vKopf * 0.55, 0.0, 0.8));
  gl_FragColor = vec4(col, mix(1.0, 0.1, uDim));
  #include <colorspace_fragment>
}`;
const LINIE_V = `
attribute float aLevel; attribute float aK;
uniform float uExplode; uniform float uA[${NK}]; uniform float uG[${NK}];
varying float vAs; varying float vAg; varying float vY; varying float vFade;
void main() {
  int k = int(aK + 0.5);
  vAs = uA[k]; vAg = uG[k]; vY = position.y;
  vFade = 1.0 - smoothstep(24.0, 38.0, length(position.xz));
  vec3 p = position; p.y += uExplode * aLevel;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}`;
const LINIE_F = `
uniform vec3 uFarbe, uScanFarbe; uniform float uScan, uScanAn;
varying float vAs; varying float vAg; varying float vY; varying float vFade;
void main() {
  float g = smoothstep(uScan - 0.03, uScan + 0.03, vY);
  float glow = (1.0 - smoothstep(0.0, 0.5, abs(vY - uScan))) * uScanAn;
  float a = max(mix(vAs, vAg, g), glow * 0.9) * vFade;
  if (a < 0.004) discard;
  gl_FragColor = vec4(mix(uFarbe, uScanFarbe, glow), a);
  #include <colorspace_fragment>
}`;
/* Durchleuchtet: Glas mit Fresnel (Kanten dichter als Flächen), kühles Weiss, oben etwas Himmel */
const GEIST_V = `
attribute float aLevel;
uniform float uExplode;
varying float vY; varying vec3 vN; varying vec3 vV;
void main() {
  vec3 p = position; vY = p.y; p.y += uExplode * aLevel;
  vec4 w = modelMatrix * vec4(p, 1.0);
  vN = normalize(mat3(modelMatrix) * normal); vV = cameraPosition - w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
const GEIST_F = `
uniform float uScan, uScanAn, uGeistA; uniform vec3 uScanFarbe;
varying float vY; varying vec3 vN; varying vec3 vV;
void main() {
  if (vY <= uScan) discard;
  vec3 n = normalize(vN), v = normalize(vV);
  float fr = pow(1.0 - abs(dot(n, v)), 3.0);
  vec3 col = mix(vec3(0.95, 0.97, 1.0), vec3(0.62, 0.75, 0.9), fr * 0.75) * (0.95 + 0.05 * n.y);
  float a = uGeistA * (0.55 + 2.4 * fr);
  float sgl = (1.0 - smoothstep(0.0, 0.8, vY - uScan)) * uScanAn;
  col = mix(col, uScanFarbe, 0.55 * sgl);
  gl_FragColor = vec4(col, mix(a, 0.5, sgl));
  #include <colorspace_fragment>
}`;

/* Materialien der Schalen: Farbe (sRGB), Rauheit, Metall, Relief, Licht innen (indirekt) */
const STOFFE = [
  ['#eeebe5', 0.9, 0, 0.42, 1, 1], ['#dedad3', 0.92, 0, 0, 0.3, 0.5], ['#b5b1aa', 0.86, 0, 0.3, 1, 1], ['#33373a', 0.42, 0.55, 0, 1, 1],
  ['#b9bcbe', 0.36, 0.7, 0, 1, 1], ['#9b8670', 0.6, 0, 0, 0.3, 0.5], ['#a8a59e', 1, 0, 0.9, 1, 1], ['#141a24', 0.14, 0, 0, 1, 1],
  ['#c4bfb5', 0.84, 0, 0.2, 1, 1], ['#8e8c87', 0.9, 0, 0.35, 1, 1], ['#f3f3f1', 0.16, 0, 0, 1, 1], ['#d9dbda', 0.45, 0.1, 0, 1, 1],
  ['#e8eaea', 0.5, 0.05, 0, 1, 1], ['#3a3d40', 0.55, 0.2, 0, 1, 1], ['#c7c9cb', 0.3, 0.85, 0, 1, 1], ['#eeebe5', 0.9, 0, 0.42, 1, 1]
];
const STOFF_GLSL = `
uniform float uScan, uScanAn; uniform vec3 uScanFarbe;
uniform sampler2D uRausch, uPutz;
uniform vec3 uF[16]; uniform float uRa[16], uMe[16], uBu[16], uIn[16], uDi[16];
varying float vY; varying float vM; varying vec3 vWP; varying vec3 vWN;
vec2 flaecheST(vec3 p, vec3 n) { vec3 a = abs(n); return (a.y > a.x && a.y > a.z) ? p.xz : (a.x > a.z ? p.zy : p.xy); }
float strichAA(float v, float w) { float d = abs(fract(v - 0.5) - 0.5) / max(fwidth(v), 1e-4); return 1.0 - smoothstep(w - 0.5, w + 0.5, d); }
${GLSL_PUTZ}`;
const STOFF_FARBE = `
  int sId = int(vM + 0.5);
  vec3 sWN = normalize(vWN);
  vec2 sST = flaecheST(vWP, sWN);
  vec4 nG = texture2D(uRausch, sST * 0.031 + 0.17);
  vec4 nF = texture2D(uRausch, sST * 0.43 + 0.61);
  vec3 sC = uF[sId];
  float sRa = uRa[sId], sMe = uMe[sId], sBu = uBu[sId], sIn = uIn[sId], sDi = uDi[sId];
  if (sId == 0 || sId == 15) {
    sC *= 0.975 + 0.05 * nG.a + 0.025 * (nF.g - 0.5);
    if (abs(sWN.y) < 0.5) sC *= 1.0 - 0.08 * (1.0 - smoothstep(-0.3, 0.42, vWP.y));
  } else if (sId == 2) {
    sC *= 0.86 + 0.24 * nG.r + 0.1 * (nF.b - 0.5);
  } else if (sId == 6) {
    sC *= 0.76 + 0.38 * nF.b + 0.14 * nG.g;
  } else if (sId == 9) {
    sC *= 0.9 + 0.14 * nG.r;
  } else if (sId == 5) {
    sC *= 0.84 + 0.26 * nF.g;
  } else if (sId == 8) {
    float fu = max(strichAA(vWP.x / 0.6, 0.7), strichAA(vWP.z / 0.4, 0.7));
    sC *= (0.9 + 0.16 * nF.r) * (1.0 - 0.3 * fu);
  } else if (sId == 7) {
    /* PV: Zellen mit feinen Stegen, Abstand der Module wie gebaut */
    float u = fract((vWP.x + 10.3) / 1.16) * 1.16 / 1.13 * 6.0;
    float v = fract((vWP.z + 5.2) / 1.5) * 1.5 / 0.978 * 10.0;
    float wu = fwidth(u), wv = fwidth(v);
    float steg = max(strichAA(u, 0.8) * (1.0 - smoothstep(0.15, 0.4, wu)), strichAA(v, 0.8) * (1.0 - smoothstep(0.15, 0.4, wv)));
    sC = mix(sC, vec3(0.16, 0.18, 0.2), steg * 0.55);
  }
  diffuseColor.rgb = sC;`;
const STOFF_NORMAL = `
  if (sBu > 0.0) {
    float sk = sId == 6 ? 2.6 : (sId == 2 ? 1.5 : 1.05);
    normal = normalize(mat3(viewMatrix) * putzNormale(sWN, vWP, uPutz, sk, sBu));
  }`;

/* Boden: Rasen, Kies am Haus, Platten zum Eingang, Trottoir, Randstein, Strasse; durchleuchtet wird er zum Plan */
const BODEN_GLSL = `
uniform sampler2D uRausch;
uniform float uEcht, uLoch, uAlphaP;
uniform vec3 uTinte, uPapier, uStrasseP;
varying vec3 vWB;
float linieB(float v, float w) { float d = abs(fract(v - 0.5) - 0.5) / max(fwidth(v), 1e-4); return 1.0 - smoothstep(w - 0.5, w + 0.5, d); }
float kanteB(float v, float w) { float d = abs(v) / max(fwidth(v), 1e-4); return 1.0 - smoothstep(w - 0.5, w + 0.5, d); }
float feldB(vec2 p, vec2 a, vec2 b) { vec2 q = step(a, p) * step(p, b); return q.x * q.y; }
float weichB(vec2 p, vec2 a, vec2 b, float w) { vec2 q = smoothstep(a - w, a + w, p) * (1.0 - smoothstep(b - w, b + w, p)); return q.x * q.y; }`;
const BODEN_FARBE = `
  vec2 bp = vWB.xz;
  vec4 r1 = texture2D(uRausch, bp * 0.021);
  vec4 r2 = texture2D(uRausch, bp * 0.12 + 0.37);
  vec4 r3 = texture2D(uRausch, bp * 0.9 + 0.11);
  vec3 bF = mix(vec3(0.07, 0.12, 0.032), vec3(0.15, 0.235, 0.065), clamp(r1.r * 0.7 + r2.g * 0.45 - 0.1, 0.0, 1.0));
  bF = mix(bF, vec3(0.2, 0.22, 0.085), smoothstep(0.6, 0.9, r1.a) * 0.4);
  bF *= 0.9 + 0.2 * r3.b;
  float bRau = 1.0;
  /* Kies um das Haus und um die Wärmepumpe */
  float kies = weichB(bp, vec2(-11.55, -6.55), vec2(11.55, 6.55), 0.03) * (1.0 - feldB(bp, vec2(-11.0, -6.0), vec2(11.0, 6.0)));
  kies = max(kies, weichB(bp, vec2(11.9, -5.75), vec2(14.1, -2.9), 0.03));
  bF = mix(bF, vec3(0.34, 0.33, 0.31) * (0.78 + 0.42 * r3.b), kies);
  /* Weg zum Eingang: Betonplatten 60 x 40 */
  float weg = weichB(bp, vec2(-0.95, -9.3), vec2(0.95, -6.0), 0.02);
  float fuge = max(linieB(bp.x / 0.6 + 0.5, 0.8), linieB(bp.y / 0.4, 0.8));
  bF = mix(bF, vec3(0.44, 0.43, 0.405) * (0.92 + 0.14 * r2.r) * (1.0 - 0.3 * fuge), weg);
  /* Trottoir, Randstein, Strasse */
  float trott = weichB(bp, vec2(-500.0, -10.8), vec2(500.0, -9.3), 0.02);
  bF = mix(bF, vec3(0.2, 0.2, 0.195) * (0.88 + 0.2 * r3.b + 0.1 * r1.r), trott);
  float rand = weichB(bp, vec2(-500.0, -10.96), vec2(500.0, -10.8), 0.01);
  bF = mix(bF, vec3(0.5, 0.49, 0.47), rand);
  float str = weichB(bp, vec2(-500.0, -17.0), vec2(500.0, -10.96), 0.02);
  vec3 asph = vec3(0.075, 0.077, 0.079) * (0.84 + 0.26 * r3.b + 0.2 * (r1.r - 0.5));
  asph = mix(asph, asph * 1.25, smoothstep(0.55, 0.75, r2.a) * 0.6);
  bF = mix(bF, asph, str);
  bRau = mix(bRau, 0.82, max(str, trott));
  /* Schacht: Betonring und Deckel aus Guss */
  float dS = length(bp - vec2(4.1, -8.6));
  bF = mix(bF, vec3(0.42, 0.41, 0.39), 1.0 - smoothstep(0.49, 0.51, dS));
  bF = mix(bF, vec3(0.05, 0.05, 0.048) * (0.8 + 0.4 * r3.b), 1.0 - smoothstep(0.35, 0.37, dS));
  /* Grundstück als Insel: Ellipse um Haus, Bäume und Strasse, Rand weich und unregelmässig */
  float bA = 1.0 - smoothstep(0.8, 1.1, length((bp - vec2(-1.5, -2.0)) / vec2(24.0, 15.5)) + (r1.a - 0.5) * 0.3 + (r2.b - 0.5) * 0.06);
  diffuseColor.rgb = bF;
  diffuseColor.a = bA;`;
const BODEN_PLAN = `
  {
    vec2 p = vWB.xz;
    float rP = length(p * vec2(0.8, 1.0));
    float nah = 1.0 - smoothstep(16.0, 44.0, rP);
    vec3 plan = mix(vec3(1.0), uPapier, nah);
    float raster = max(linieB(p.x, 0.5) * 0.05, linieB(p.y, 0.5) * 0.05);
    raster = max(raster, max(linieB(p.x / 5.0, 0.6), linieB(p.y / 5.0, 0.6)) * 0.09);
    raster *= 1.0 - smoothstep(10.0, 30.0, rP);
    float strP = feldB(p, vec2(-200.0, -17.0), vec2(200.0, -10.8));
    plan = mix(plan, uStrasseP, strP * 0.9 * (1.0 - smoothstep(30.0, 60.0, abs(p.x))));
    float trP = feldB(p, vec2(-200.0, -10.8), vec2(200.0, -9.3)) + feldB(p, vec2(-0.95, -9.3), vec2(0.95, -6.0));
    plan = mix(plan, mix(uPapier, uStrasseP, 0.45), min(trP, 1.0) * nah);
    float randP = max(max(kanteB(p.y + 10.8, 0.6), kanteB(p.y + 17.0, 0.6)), kanteB(p.y + 9.3, 0.5) * 0.6);
    randP *= 1.0 - smoothstep(26.0, 48.0, abs(p.x));
    plan = mix(plan, uTinte, max(raster, randP * 0.32) * (1.0 - strP * 0.4));
    float aP = uAlphaP * (0.35 + 0.65 * nah);
    vec3 col = mix(plan, gl_FragColor.rgb, uEcht);
    float a = mix(aP, gl_FragColor.a, uEcht);
    /* Baugrube: offen, sobald das Untergeschoss durchleuchtet ist; Rand gestrichelt */
    vec2 qL = abs(p) - vec2(11.45, 6.45);
    float innen = 1.0 - smoothstep(-0.25, 0.05, max(qL.x, qL.y));
    a *= 1.0 - uLoch * innen * 0.96;
    float rahmenL = kanteB(max(qL.x, qL.y), 0.6) * step(0.5, fract((p.x + p.y) * 1.4)) * uLoch;
    col = mix(col, uTinte, rahmenL * 0.55);
    a = max(a, rahmenL * 0.55 * uAlphaP);
    if (a < 0.003) discard;
    gl_FragColor = vec4(col, a);
  }`;

/* ---------- Start ---------- */
const SCAN_OBEN = 10.6, SCAN_UNTEN = -3.7;
function start(box, opt = {}) {
  const ruhig = !!opt.ruhig;
  let renderer;
  try {
    renderer = new WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
  } catch (e) { return null; }
  if (!renderer.getContext()) { renderer.dispose(); return null; }
  const Q = qualitaet(), mobil = Q.mobil;
  const dpr = Math.min(window.devicePixelRatio || 1, mobil ? 1.5 : 2);
  renderer.setPixelRatio(dpr);
  renderer.setClearColor(0xffffff, 1);
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  const cv = renderer.domElement;
  cv.className = 'db__canvas';
  cv.setAttribute('aria-hidden', 'true');
  box.appendChild(cv);

  const scene = new Scene();
  const cam = new PerspectiveCamera(26, 1.6, 1, 700);
  const geos = [], mats = [], texs = [];
  const blau = new Color('#009ee3');
  const U = { explode: { value: 0 }, zeit: { value: 0 }, dick: { value: mobil ? 1.3 : 1 }, scan: { value: SCAN_OBEN }, scanAn: { value: 0 }, scanFarbe: { value: blau }, boden: { value: -0.32 } };
  const echt = { value: 1 };

  /* Licht: Himmel mit Wolken für das weiche Licht und die Spiegelungen, Sonne von Südwesten mit weichem Schatten.
     Der Schatten wird einmal gerechnet (das Haus bewegt sich im Tageslicht nicht) und blendet beim Durchleuchten aus. */
  const sonneV = new Vector3(-0.557, 0.616, 0.557).normalize();
  const env = himmel(renderer, { sonne: sonneV });
  scene.environment = env.texture;
  scene.environmentIntensity = 0.6;
  const rausch = rauschTextur(256), putz = putzTextur(256);
  texs.push(rausch, putz, env);
  const sonne = new DirectionalLight(0xfff3e4, 8.6);
  sonne.position.copy(sonneV).multiplyScalar(52).add(new Vector3(1, 0, 0));
  sonne.target.position.set(1, 0, 0);
  sonne.castShadow = true;
  const sm = Q.hoch ? 2048 : 1024;
  sonne.shadow.mapSize.set(sm, sm);
  Object.assign(sonne.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, near: 14, far: 100 });
  sonne.shadow.camera.updateProjectionMatrix();
  sonne.shadow.radius = Q.hoch ? 4 : 3;
  sonne.shadow.bias = -0.0004;
  sonne.shadow.normalBias = 0.035;
  scene.add(sonne, sonne.target);

  /* Materialien der Schalen (Attribut aM): fest (unter der Schnittebene), voll (Technik, immer sichtbar) */
  const sF = STOFFE.map(s => new Color(s[0])), sRa = STOFFE.map(s => s[1]), sMe = STOFFE.map(s => s[2]), sBu = STOFFE.map(s => s[3]), sIn = STOFFE.map(s => s[4]), sDi = STOFFE.map(s => s[5]);
  function hausStoff(teil) {
    const m = new MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, metalness: 0, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, { uExplode: U.explode, uScan: U.scan, uScanAn: U.scanAn, uScanFarbe: U.scanFarbe, uBoden: U.boden, uRausch: { value: rausch }, uPutz: { value: putz },
        uF: { value: sF }, uRa: { value: sRa }, uMe: { value: sMe }, uBu: { value: sBu }, uIn: { value: sIn }, uDi: { value: sDi } });
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nattribute float aLevel;\nattribute float aM;\nuniform float uExplode;\nvarying float vY;\nvarying float vM;\nvarying vec3 vWP;\nvarying vec3 vWN;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvY = transformed.y; vM = aM; vWP = transformed; vWN = objectNormal;\ntransformed.y += uExplode * aLevel;');
      let f = sh.fragmentShader
        .replace('#include <common>', '#include <common>\n' + STOFF_GLSL)
        .replace('#include <color_fragment>', '#include <color_fragment>\n' + STOFF_FARBE)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = sRa;')
        .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = sMe;')
        .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n' + STOFF_NORMAL)
        .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.indirectDiffuse *= sIn;\nreflectedLight.indirectSpecular *= sIn;\nreflectedLight.directDiffuse *= sDi;\nreflectedLight.directSpecular *= sDi;');
      if (teil === 'fest') {
        /* Im Haus-Bild ist alles unter dem Terrain weg; beim Durchleuchten sinkt die Schnittebene und das Untergeschoss erscheint */
        f = f.replace('void main() {', 'uniform float uBoden;\nvoid main() {\n  if (vY > uScan || vY < uBoden) discard;')
          .replace('#include <opaque_fragment>', 'outgoingLight = mix(outgoingLight, uScanFarbe, 0.72 * (1.0 - smoothstep(0.0, 0.3, uScan - vY)) * uScanAn);\n#include <opaque_fragment>');
      }
      sh.fragmentShader = f;
    };
    m.customProgramCacheKey = () => 'db-' + teil;
    mats.push(m);
    return m;
  }
  function geistStoff(a) {
    const m = new ShaderMaterial({
      vertexShader: GEIST_V, fragmentShader: GEIST_F, transparent: true, depthWrite: false,
      uniforms: { uExplode: U.explode, uScan: U.scan, uScanAn: U.scanAn, uScanFarbe: U.scanFarbe, uGeistA: { value: a } }
    });
    mats.push(m);
    return m;
  }
  /* Glas: Fenster dunkel getönt mit Spiegelung, Geländer hell; über der Schnittebene fast unsichtbar */
  function glasStoff() {
    const m = new MeshStandardMaterial({ color: 0xffffff, roughness: 0.05, metalness: 0, transparent: true, side: DoubleSide, depthWrite: false });
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, { uExplode: U.explode, uScan: U.scan, uGeistA: { value: 0.035 } });
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nattribute float aLevel;\nattribute float aM;\nuniform float uExplode;\nvarying float vY;\nvarying float vM;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvY = transformed.y; vM = aM;\ntransformed.y += uExplode * aLevel;');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform float uScan, uGeistA;\nvarying float vY;\nvarying float vM;')
        .replace('#include <color_fragment>', `#include <color_fragment>
  bool gel = vM > 20.5;
  diffuseColor = gel ? vec4(0.5, 0.6, 0.6, 0.13) : vec4(0.01, 0.014, 0.02, 0.72);`)
        .replace('#include <opaque_fragment>', GLSL_GLAS.replace('vec3 spG = ', 'vec3 spG = (gel ? 1.0 : 2.2) * ') + `
  if (vY > uScan) gl_FragColor = vec4(0.9, 0.94, 1.0, uGeistA);`);
    };
    m.customProgramCacheKey = () => 'db-glas';
    mats.push(m);
    return m;
  }
  function netzMesh(geo, mat, ro, schatten, empfang) {
    if (!geos.includes(geo)) geos.push(geo);
    const m = new Mesh(geo, mat);
    m.renderOrder = ro;
    m.frustumCulled = false;
    m.castShadow = !!schatten;
    m.receiveShadow = !!empfang;
    scene.add(m);
    return m;
  }

  /* Haus */
  const H = bauHaus();
  const gS = H.S.geometrie(), gSU = H.SU.geometrie();
  const mFest = hausStoff('fest'), mVoll = hausStoff('voll');
  netzMesh(gSU, mFest, 0, false, true);
  netzMesh(gSU, geistStoff(0.1), 0, false);
  netzMesh(gS, mFest, 0, true, true);
  netzMesh(gS, geistStoff(0.07), 4, false);
  netzMesh(H.G.geometrie(), glasStoff(), 5, false);
  netzMesh(H.T.geometrie(), mVoll, 0, true, true);
  netzMesh(H.TU.geometrie(), mVoll, 0, false, true);

  /* Bäume und Sträucher: im Tageslicht grün; durchleuchtet sind die Bäume weiss wie im Modellbau, die Sträucher weg */
  const sStamm = stammStoff(echt), sLaub = laubStoff(rausch, echt);
  mats.push(sStamm, sLaub);
  const wald = baumGruppe(BAEUME.filter(b => !b.busch), -0.3);
  const busch = baumGruppe(BAEUME.filter(b => b.busch).map(b => ({ ...b, dunkel: '#2a4318', mitte: '#45652a', hell: '#6f8f3e' })), -0.3);
  netzMesh(wald.stamm, sStamm, 0, true, true);
  netzMesh(wald.krone, sLaub, 0, true, true);
  const buesche = [netzMesh(busch.stamm, sStamm, 0, true, true), netzMesh(busch.krone, sLaub, 0, true, true)];

  /* Linien: unter der Schnittebene keine (das Haus ist gebaut), darüber durchleuchtet; an der Schnittebene blau */
  const tinte = new Color(TINTE);
  const linA = { fest: new Array(NK).fill(0), geist: new Array(NK).fill(0) };
  const mLinie = new ShaderMaterial({
    vertexShader: LINIE_V, fragmentShader: LINIE_F, transparent: true, depthWrite: false, depthFunc: LessEqualDepth,
    uniforms: { uExplode: U.explode, uScan: U.scan, uScanAn: U.scanAn, uScanFarbe: U.scanFarbe, uFarbe: { value: tinte }, uA: { value: linA.fest }, uG: { value: linA.geist } }
  });
  mats.push(mLinie);
  for (const [g, ro] of [[H.KU.geometrie(), 1], [H.K.geometrie(), 7]]) {
    geos.push(g);
    const l = new LineSegments(g, mLinie); l.renderOrder = ro; l.frustumCulled = false; scene.add(l);
  }
  /* Schnittebene: blauer Rahmen um das Haus, wandert von oben nach unten */
  const rahmen = new Schale();
  {
    const a = AX + 0.42, b = AZ + 0.42, c = AX + 0.1, d = AZ + 0.1;
    for (const [p, q] of [[[-a, -b], [a, -d]], [[-a, d], [a, b]], [[-a, -d], [-c, d]], [[c, -d], [a, d]]]) rahmen.vier([p[0], 0, p[1]], [q[0], 0, p[1]], [q[0], 0, q[1]], [p[0], 0, q[1]], [0, 1, 0], 0);
  }
  const gR = rahmen.geometrie(); geos.push(gR);
  const mRahmen = new ShaderMaterial({
    vertexShader: 'void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform vec3 uFarbe; uniform float uA; void main() { gl_FragColor = vec4(uFarbe, uA);\n#include <colorspace_fragment>\n}',
    uniforms: { uFarbe: { value: blau }, uA: { value: 0 } }, transparent: true, depthWrite: false, side: DoubleSide
  });
  mats.push(mRahmen);
  const scanRahmen = new Mesh(gR, mRahmen); scanRahmen.renderOrder = 6; scanRahmen.frustumCulled = false; scene.add(scanRahmen);

  /* Stufe 2: Steigzonen und Technikraum hellblau hervorheben */
  const hl = new Schale(), hlK = new Kanten();
  for (const sg of [1, -1]) {
    const x0 = sg > 0 ? 2.3 : -4.3, x1 = sg > 0 ? 4.3 : -2.3;
    for (const [y0, y1, l] of [[-3.0, -0.3, 0], [-0.3, 2.7, 1], [2.7, 5.7, 2], [5.7, 8.7, 3]]) {
      hl.kiste(x0, x1, y0, y1, -2.7, -1.3, l); hlK.kiste(x0, x1, y0 + 0.01, y1 - 0.01, -2.7, -1.3, l, 0);
    }
  }
  hl.kiste(4.92, 10.65, -3.0, -2.97, -5.65, -0.62, 0);
  hlK.zug([[4.92, -2.97, -5.65], [10.65, -2.97, -5.65], [10.65, -2.97, -0.62], [4.92, -2.97, -0.62]], 0, 0, true);
  const uHl = { value: 0 };
  const mHl = new ShaderMaterial({
    vertexShader: `attribute float aLevel; uniform float uExplode; varying vec3 vN; varying vec3 vV;
void main() { vec3 p = position; p.y += uExplode * aLevel; vec4 mv = modelViewMatrix * vec4(p, 1.0); vN = normalize(normalMatrix * normal); vV = -mv.xyz; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform vec3 uFarbe; uniform float uA; varying vec3 vN; varying vec3 vV;
void main() { float f = 1.0 - abs(dot(normalize(vN), normalize(vV))); gl_FragColor = vec4(uFarbe, uA * (0.3 + 0.7 * f));
#include <colorspace_fragment>
}`,
    uniforms: { uExplode: U.explode, uFarbe: { value: blau }, uA: uHl }, transparent: true, depthWrite: false
  });
  const mHlK = new ShaderMaterial({
    vertexShader: 'attribute float aLevel; uniform float uExplode; void main() { vec3 p = position; p.y += uExplode * aLevel; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }',
    fragmentShader: 'uniform vec3 uFarbe; uniform float uA; void main() { gl_FragColor = vec4(uFarbe, uA * 4.0);\n#include <colorspace_fragment>\n}',
    uniforms: { uExplode: U.explode, uFarbe: { value: blau }, uA: uHl }, transparent: true, depthWrite: false
  });
  mats.push(mHl, mHlK);
  const gHl = hl.geometrie(), gHlK = hlK.geometrie(); geos.push(gHl, gHlK);
  const hlMesh = new Mesh(gHl, mHl); hlMesh.renderOrder = 4.5; hlMesh.frustumCulled = false; scene.add(hlMesh);
  const hlLin = new LineSegments(gHlK, mHlK); hlLin.renderOrder = 7.5; hlLin.frustumCulled = false; scene.add(hlLin);

  /* Boden */
  const bodenU = { uEcht: echt, uLoch: { value: 0 }, uAlphaP: { value: 1 } };
  const boden = new MeshStandardMaterial({ color: 0xffffff, roughness: 1, metalness: 0, transparent: true, depthWrite: true });
  boden.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, bodenU, { uRausch: { value: rausch }, uTinte: { value: tinte }, uPapier: { value: new Color('#f3f4f1') }, uStrasseP: { value: new Color('#e7e8e4') } });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWB;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWB = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\n' + BODEN_GLSL)
      .replace('#include <color_fragment>', '#include <color_fragment>\n' + BODEN_FARBE)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = bRau;')
      .replace('#include <tonemapping_fragment>', '#include <tonemapping_fragment>\n' + BODEN_PLAN);
  };
  boden.customProgramCacheKey = () => 'db-boden';
  mats.push(boden);
  const gB = new PlaneGeometry(100, 100); gB.rotateX(-Math.PI / 2); gB.translate(0, -0.3, 0); geos.push(gB);
  const bodenMesh = new Mesh(gB, boden); bodenMesh.renderOrder = 2; bodenMesh.receiveShadow = true; scene.add(bodenMesh);

  /* Leitungen: Rohr in der Farbe des Plans, Isolation darüber (Heizung und Wasser), Kanäle der Lüftung */
  const { N, FBH } = bauLeitungen(mobil);
  const grau = new Color('#d3d9dd');
  const SYS = { H: ['HVL', 'HRL'], L: ['AUL', 'ZUL', 'ABL', 'FOL', 'ZULF', 'ABLF'], S: ['PWC', 'PWH', 'PWHC', 'WAS'] };
  const FARBE = { ...PLAN, ZULF: PLAN.ZUL, ABLF: PLAN.ABL };
  const MUSTER = { HRL: 1, PWH: 2, PWHC: 2 };
  const KANAL = { AUL: 1, ZUL: 1, ABL: 1, FOL: 1, ZULF: 2, ABLF: 2 };   /* 2: Flexrohr */
  const ISOLIERT = { HVL: 1, HRL: 1, PWC: 1, PWH: 1, PWHC: 1 };
  const rohr = {};
  for (const k of Object.keys(N)) {
    const kanal = KANAL[k] === 1, iso = !!ISOLIERT[k];
    const gemein = {
      uExplode: U.explode, uZeit: U.zeit, uDick: U.dick, uLicht: { value: sonneV },
      uFarbe: { value: new Color(FARBE[k]) }, uGrau: { value: grau }, uDim: { value: 0 }, uFront: { value: -1 },
      uMuster: { value: MUSTER[k] || 0 }, uKanal: { value: KANAL[k] || 0 }, uPuls: { value: 0 }, uKopf: { value: 1 }, uGlanz: { value: k === 'WAS' ? 0.45 : 1 }
    };
    const m = new ShaderMaterial({ vertexShader: ROHR_V, fragmentShader: ROHR_F, uniforms: { ...gemein, uR: { value: iso ? 0.55 : 1 }, uHuelle: { value: 0 } } });
    mats.push(m);
    const geo = N[k].geometrie(kanal ? (mobil ? 12 : 16) : (mobil ? 8 : 10));
    const mesh = netzMesh(geo, m, 0, false);
    const r = { m, mesh, max: N[k].max, u: gemein, alle: [m] };
    if (iso) {
      const mi = new ShaderMaterial({ vertexShader: ROHR_V, fragmentShader: ROHR_F, uniforms: { ...gemein, uR: { value: 1 }, uHuelle: { value: 1 } } });
      mats.push(mi);
      r.iso = netzMesh(geo, mi, 0, false);
      r.alle.push(mi);
    }
    rohr[k] = r;
  }
  const band = new ShaderMaterial({
    vertexShader: BAND_V, fragmentShader: BAND_F, side: DoubleSide, transparent: true, depthWrite: false,
    uniforms: { uExplode: U.explode, uZeit: U.zeit, uVL: { value: new Color(PLAN.HVL) }, uRL: { value: new Color(PLAN.HRL) }, uGrau: { value: grau },
      uDim: { value: 0 }, uFront: { value: -1 }, uPuls: { value: 0 }, uWasch: { value: 0 } }
  });
  mats.push(band);
  netzMesh(FBH.geometrie(), band, 3.5, false);
  const maxH = Math.max(rohr.HVL.max, rohr.HRL.max, FBH.max) + 1.5;
  const maxL = Math.max(...SYS.L.map(k => rohr[k].max)) + 1.5;
  const maxS = Math.max(...SYS.S.map(k => rohr[k].max)) + 1.5;

  /* Nachbild mit Ambient Occlusion (nur Stufe hoch, nur solange das Haus gebaut dasteht) */
  const erzwungen = (() => { try { return !!new URLSearchParams(location.search).get('q3d'); } catch (e) { return false; } })();
  let nach = null, aoAus = false, aoZeit = 0, aoBilder = 0;
  if (Q.hoch) {
    try { nach = new Nachbild(renderer, scene, cam, { samples: dpr >= 1.5 ? 2 : 4, radius: 1.0, dicke: 1.6, ao: 1.2, proben: 12 }); } catch (e) { nach = null; }
  }

  /* ---------- Zustand aus dem Fortschritt s (0 Eintritt, 1 bis 6 Stufen) ---------- */
  let gap = 1.5;
  /* Ohne Bewegung (ruhig) springt s auf ganze Stufen; die Werte gelten dort genau wie beim Scrollen */
  function zustand(s) {
    const z = {};
    const ts = glatt(1.12, 1.82, s);
    z.scan = mix(SCAN_OBEN, SCAN_UNTEN, ts);
    z.scanAn = ruhig ? 0 : glatt(1.1, 1.2, s) * (1 - glatt(1.74, 1.84, s));
    z.ghost = ts;
    z.echt = 1 - glatt(1.08, 1.6, s);
    z.loch = 1 - glatt(-1.5, -0.2, z.scan);
    z.boden = 1 - 0.55 * z.loch;
    z.schatten = 1 - glatt(1.1, 1.4, s);
    z.ao = 1 - glatt(0.98, 1.1, s);
    z.explode = glatt(1.55, 2.0, s) * (1 - 0.22 * glatt(5.2, 5.9, s));
    z.fH = lin(2.15, 2.95, s); z.fL = lin(3.15, 3.95, s); z.fS = lin(4.15, 4.95, s);
    const alle = glatt(5.2, 5.7, s);
    z.dH = glatt(3.12, 3.42, s) * (1 - alle);
    z.dL = glatt(4.12, 4.42, s) * (1 - alle);
    z.wasch = alle;
    z.hl = glatt(1.72, 1.98, s) * (1 - glatt(2.2, 2.45, s));
    return z;
  }
  const GEIST = [0.5, 0.16, 0.16, 0.7, 0.45, 0.55, 0.45];
  const GEIST_SYS = [0.34, 0.09, 0.09, 0.6, 0.4, 0.3, 0.26];
  const af = dpr >= 1.5 ? 1 : 0.75;
  function anwenden(z) {
    U.explode.value = z.explode * gap;
    U.scan.value = z.scan;
    U.boden.value = -0.32 - (1 - z.echt) * 25;
    U.scanAn.value = z.scanAn;
    echt.value = z.echt;
    mRahmen.uniforms.uA.value = 0.55 * z.scanAn;
    scanRahmen.position.y = z.scan + ebene(0, z.scan, 0) * z.explode * gap;
    const sys = clamp(Math.max(z.fH, z.fL, z.fS) * 3, 0, 1);
    for (let i = 0; i < NK; i++) linA.geist[i] = mix(GEIST[i], GEIST_SYS[i], sys) * af;
    uHl.value = 0.16 * z.hl;
    hlMesh.visible = hlLin.visible = z.hl > 0.005;
    sonne.shadow.intensity = z.schatten;
    boden.depthWrite = z.echt > 0.985;
    for (const b of buesche) b.visible = z.echt > 0.02;
    bodenU.uAlphaP.value = z.boden;
    bodenU.uLoch.value = z.loch;
    const puls = (f, d) => ruhig ? 0 : glatt(0.86, 1, f) * (1 - d);
    for (const [sk, f, d, max] of [['H', z.fH, z.dH, maxH], ['L', z.fL, z.dL, maxL], ['S', z.fS, 0, maxS]]) {
      for (const k of SYS[sk]) {
        const r = rohr[k], u = r.u;
        u.uFront.value = f <= 0 ? -1 : f * max - 0.2;
        u.uDim.value = d;
        u.uPuls.value = puls(f, d);
        u.uKopf.value = ruhig ? 0 : 1;
        for (const m of r.alle) { m.transparent = d > 0.01; m.depthWrite = d < 0.5; }
        r.mesh.visible = f > 0;
        if (r.iso) r.iso.visible = f > 0;
      }
    }
    band.uniforms.uFront.value = z.fH <= 0 ? -1 : z.fH * maxH - 0.2;
    band.uniforms.uDim.value = z.dH;
    band.uniforms.uWasch.value = z.wasch;
    band.uniforms.uPuls.value = puls(z.fH, z.dH);
    return (z.fH >= 1 && z.dH < 0.5) || (z.fL >= 1 && z.dL < 0.5) || z.fS >= 1;
  }

  /* ---------- Kamera ---------- */
  let W = 1, Hh = 1, frei = null, keys = [], modus = 'quer';
  const tmp = new Vector3(), ziel = new Vector3(), blick = new Vector3();
  const par = { x: 0, y: 0, zx: 0, zy: 0 };
  function richtung(az, el) {
    const a = az * Math.PI / 180, e = el * Math.PI / 180;
    return new Vector3(Math.cos(e) * Math.sin(a), Math.sin(e), Math.cos(e) * Math.cos(a));
  }
  function ecken(b) {
    const out = [];
    for (const x of [b[0][0], b[1][0]]) for (const y of [b[0][1], b[1][1]]) for (const z of [b[0][2], b[1][2]]) out.push(new Vector3(x, y, z));
    return out;
  }
  function projBox(pts) {
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const p of pts) {
      tmp.copy(p).project(cam);
      const x = (tmp.x + 1) / 2 * W, y = (1 - tmp.y) / 2 * Hh;
      x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
    }
    return [x0, y0, x1, y1];
  }
  /* Tief über dem Boden blickt die Kamera waagrecht und verschiebt das Bild (wie ein Shift-Objektiv): senkrechte Kanten bleiben senkrecht */
  function stellen(az, el, t, d, ox, oy) {
    cam.position.copy(t).addScaledVector(richtung(az, el), d);
    cam.up.set(0, 1, 0);
    const kv = clamp((17 - el) / 8, 0, 1);
    blick.set(t.x, mix(t.y, cam.position.y, kv), t.z);
    cam.lookAt(blick);
    if (ox || oy) cam.setViewOffset(W, Hh, -ox, -oy, W, Hh); else cam.clearViewOffset();
    cam.updateMatrixWorld(); cam.updateProjectionMatrix();
  }
  function passe(kf) {
    const b = kasten(kf.box, kf.ex || 0, gap);
    const t = new Vector3((b[0][0] + b[1][0]) / 2, (b[0][1] + b[1][1]) / 2, (b[0][2] + b[1][2]) / 2);
    const pts = ecken(b);
    const f = frei || { l: W * 0.05, t: Hh * 0.05, r: W * 0.95, b: Hh * 0.95 };
    const fw = Math.max(60, f.r - f.l) * (kf.zoom || 1), fh = Math.max(60, f.b - f.t) * (kf.zoom || 1);
    let lo = 8, hi = 600;
    for (let i = 0; i < 26; i++) {
      const d = (lo + hi) / 2;
      stellen(kf.az, kf.el, t, d, 0, 0);
      const p = projBox(pts);
      if (p[2] - p[0] <= fw && p[3] - p[1] <= fh) hi = d; else lo = d;
    }
    stellen(kf.az, kf.el, t, hi, 0, 0);
    const p = projBox(pts);
    return { az: kf.az, el: kf.el, t, d: hi, ox: (f.l + f.r) / 2 - (p[0] + p[2]) / 2, oy: (f.t + f.b) / 2 - (p[1] + p[3]) / 2 };
  }
  function schluessel() {
    keys = KAM[modus].map((k, i) => passe({ ...k, ex: EXPLODE_BEI[i] }));
  }
  function kamera(s) {
    const i = clamp(Math.floor(s), 0, keys.length - 2);
    const a = keys[i], b = keys[i + 1];
    const f = clamp(s - i, 0, 1);
    const t = f * f * f * (f * (f * 6 - 15) + 10);
    ziel.lerpVectors(a.t, b.t, t);
    const d = Math.exp(mix(Math.log(a.d), Math.log(b.d), t));
    stellen(mix(a.az, b.az, t) + par.x * 2.2, mix(a.el, b.el, t) + par.y * 1.4, ziel, d, mix(a.ox, b.ox, t), mix(a.oy, b.oy, t));
  }

  /* ---------- Ablauf: nur zeichnen, wenn sich etwas ändert oder Pulse laufen und das Bild sichtbar ist ---------- */
  let sZiel = clamp(opt.stufe ?? (ruhig ? 6 : 0), 0, 6), sJetzt = sZiel, sV = 0, raf = 0, tot = false, sicht = true, zuletzt = 0, uhr = 0, kadenz = 0;
  const OM = 9;   /* Feder (kritisch gedämpft): weich anfahren und ohne Ruck anhalten */
  const ankerV = Object.keys(ANKER).map(id => ({ id, p: ANKER[id], l: ebene(...ANKER[id]) }));
  function zeichnen(z) {
    const ao = nach && !aoAus ? z.ao : 0;
    if (ao > 0.002) {
      const t0 = performance.now();
      nach.render(ao);
      if (!erzwungen && aoBilder < 40) {
        aoZeit += performance.now() - t0; aoBilder++;
        if (aoBilder === 40 && aoZeit / 40 > 28) aoAus = true;
      }
    } else renderer.render(scene, cam);
  }
  function frame(now) {
    raf = 0;
    if (tot) return;
    const dt = zuletzt ? Math.min(0.1, (now - zuletzt) / 1000) : 0.016;
    zuletzt = now;
    const c1 = sJetzt - sZiel, c2 = sV + OM * c1, e = Math.exp(-OM * dt);
    sJetzt = sZiel + (c1 + c2 * dt) * e;
    sV = (c2 - OM * (c1 + c2 * dt)) * e;
    if (Math.abs(sZiel - sJetzt) < 0.0008 && Math.abs(sV) < 0.004) { sJetzt = sZiel; sV = 0; }
    const k = 1 - Math.exp(-dt / 0.14);
    par.x += (par.zx - par.x) * k; par.y += (par.zy - par.y) * k;
    const bewegt = sJetzt !== sZiel || Math.abs(par.zx - par.x) > 0.002 || Math.abs(par.zy - par.y) > 0.002;
    const sc = clamp(sJetzt, 0, 6);
    const z = zustand(sc);
    const laeuft = anwenden(z) && !ruhig;
    if (laeuft) uhr += dt;
    U.zeit.value = uhr;
    /* am Handy reichen 30 Bilder pro Sekunde, wenn nur die Pulse laufen */
    kadenz++;
    if (bewegt || !mobil || kadenz % 2 === 0) {
      kamera(sc);
      zeichnen(z);
      if (opt.onFrame) {
        const out = [];
        for (const a of ankerV) {
          tmp.set(a.p[0], a.p[1] + a.l * z.explode * gap, a.p[2]).project(cam);
          out.push({ id: a.id, x: (tmp.x + 1) / 2 * W, y: (1 - tmp.y) / 2 * Hh, ok: tmp.z < 1 && tmp.z > -1 });
        }
        opt.onFrame(out, { s: sc, explode: z.explode, ghost: z.ghost });
      }
    }
    if (bewegt || laeuft) kick(); else zuletzt = 0;
  }
  function kick() { if (!raf && !tot && sicht && !document.hidden) raf = requestAnimationFrame(frame); }
  function resize() {
    if (tot) return;
    const r = box.getBoundingClientRect();
    W = Math.max(1, Math.round(r.width)); Hh = Math.max(1, Math.round(r.height));
    modus = W / Hh < 0.95 ? 'hoch' : 'quer';
    gap = modus === 'hoch' ? 1.9 : 1.5;
    cam.fov = modus === 'hoch' ? 30 : 26;
    cam.aspect = W / Hh;
    cam.updateProjectionMatrix();
    renderer.setSize(W, Hh, false);
    if (nach) nach.setSize(W * dpr, Hh * dpr);
    frei = opt.frei ? opt.frei(W, Hh) : null;
    schluessel();
    zuletzt = 0;
    kick();
  }
  /* Shader für beide Wege (mit und ohne Nachbild) vorab übersetzen, damit der Wechsel nicht ruckelt */
  try {
    const sichtbar0 = [];
    scene.traverse(o => { if (o.isMesh || o.isLine) { sichtbar0.push([o, o.visible]); o.visible = true; } });
    if (nach) { renderer.setRenderTarget(nach.rt); renderer.compile(scene, cam); renderer.setRenderTarget(null); }
    renderer.compile(scene, cam);
    sichtbar0.forEach(([o, v]) => { o.visible = v; });
  } catch (e) { /* nicht nötig */ }
  const ro = new ResizeObserver(() => resize());
  ro.observe(box);
  const io = new IntersectionObserver((e) => { sicht = e[0].isIntersecting; if (sicht) { zuletzt = 0; kick(); } }, { rootMargin: '120px 0px' });
  io.observe(box);
  const sichtbar = () => { if (!document.hidden) { zuletzt = 0; kick(); } };
  document.addEventListener('visibilitychange', sichtbar);
  /* leichte Neigung mit der Maus (nur PC, nur mit Bewegung) */
  const maus = (e) => {
    const r = box.getBoundingClientRect();
    if (e.clientY < r.top || e.clientY > r.bottom) return;
    par.zx = clamp((e.clientX - r.left) / r.width * 2 - 1, -1, 1);
    par.zy = -clamp((e.clientY - r.top) / r.height * 2 - 1, -1, 1);
    kick();
  };
  const mitMaus = !ruhig && !mobil && matchMedia('(hover: hover) and (pointer: fine)').matches;
  if (mitMaus) window.addEventListener('pointermove', maus, { passive: true });
  cv.addEventListener('webglcontextlost', (e) => { e.preventDefault(); if (!tot && opt.onFehler) opt.onFehler(); }, false);
  resize();

  function destroy() {
    if (tot) return;
    tot = true;
    if (raf) cancelAnimationFrame(raf);
    ro.disconnect(); io.disconnect();
    document.removeEventListener('visibilitychange', sichtbar);
    if (mitMaus) window.removeEventListener('pointermove', maus);
    geos.forEach(g => g.dispose());
    mats.forEach(m => m.dispose());
    texs.forEach(t => t.dispose());
    if (nach) nach.dispose();
    if (sonne.shadow.map) sonne.shadow.map.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
    if (cv.parentNode) cv.parentNode.removeChild(cv);
  }
  return {
    setProgress(s) { s = clamp(+s || 0, 0, 6); if (s !== sZiel) { sZiel = s; kick(); } },
    setStufe(s, sofort) { sZiel = clamp(+s || 0, 0, 6); if (sofort) { sJetzt = sZiel; sV = 0; } zuletzt = 0; kick(); },
    resize, destroy,
    get stufe() { return sJetzt; }
  };
}

window.AderaDurchblick = { start };
