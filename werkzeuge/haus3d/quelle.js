/* Adera Immobilien – das Haus in 3D
   Quelle für website-neu/assets/js/haus3d.js. Bauen: npm install, dann npm run bauen.

   Das Haus entsteht aus den Angaben im Admin: Breite, Tiefe, Anzahl Geschosse,
   Attika und die Liste der Wohnungen. Wird ein Geschoss gewählt, heben die
   Geschosse darüber ab und die Wände werden auf Brüstungshöhe aufgeschnitten,
   wie bei einem Architekturmodell. Texte und Knöpfe macht site.js, hier
   entsteht nur das Bild.

   Koordinaten: x nach rechts, y nach oben, +z ist die Gartenseite mit den
   Balkonen (Süden), -z die Strassenseite mit dem Eingang (Norden). */

import {
  WebGLRenderer, Scene, PerspectiveCamera, Fog, HemisphereLight, DirectionalLight, Group, Mesh,
  BoxGeometry, PlaneGeometry, CylinderGeometry, IcosahedronGeometry, MeshStandardMaterial,
  MeshBasicMaterial, CanvasTexture, Vector3, Vector2, Raycaster, PCFShadowMap, NeutralToneMapping,
  SRGBColorSpace, PMREMGenerator, Color
} from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const H = 3.0;              // Geschosshöhe
const DECKE = 0.3;          // Deckenstärke
const LICHT = H - DECKE;    // lichte Raumhöhe
const WAND = 0.3;           // Aussenwand
const INNEN = 0.12;         // Innenwand
const KERN_B = 5.0;         // Treppenhaus Breite (x)
const KERN_T = 5.4;         // Treppenhaus Tiefe (z), ab Nordfassade
const HEBEN = 11;           // so weit heben die oberen Geschosse ab
const SCHNITT = 0.4;        // Wandhöhe im Schnitt, Anteil der Raumhöhe
const STRASSE_Z = 12;       // Abstand Fassade Nord bis Strassenmitte

const FARBEN = {
  putz: '#f5f2eb', decke: '#e6e2da', rahmen: '#4f555b', glas: '#9fbccb', boden: '#e2d0b2',
  innen: '#fdfcf9', bad: '#d3e2e8', fliese: '#e8eef0', kern: '#e2ded5', treppe: '#cfc9be',
  lift: '#b9bec2', balkon: '#e9e6df', gelaender: '#cde2ea', handlauf: '#4f555b', holz: '#c7ab88',
  kies: '#d9d5cc', pv: '#33404e', sofa: '#c4ccd0', bett: '#f2eee6', kissen: '#ffffff',
  tisch: '#b88d5f', stuhl: '#5a5f64', kueche: '#f2f2ef', abdeck: '#9aa0a4', pflanze: '#8db27a',
  topf: '#cbb9a1', teppich: '#e6dfd2', wanne: '#ffffff', liege: '#e9e4da'
};

function klemme(v, a, b) { return v < a ? a : v > b ? b : v; }
function weich(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
function zufall(s) { const x = Math.sin(s * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }
function winkel(a) { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; }

/* Sammelt Quader pro Material und fügt sie zu einem Mesh zusammen (wenig Draw Calls) */
class Teile {
  constructor() { this.m = new Map(); }
  box(k, x0, y0, z0, x1, y1, z1) {
    const w = Math.abs(x1 - x0), h = Math.abs(y1 - y0), t = Math.abs(z1 - z0);
    if (w < 0.005 || h < 0.005 || t < 0.005) return;
    const g = new BoxGeometry(w, h, t);
    g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    this.add(k, g);
  }
  add(k, g) {
    if (g.index) { const n = g.toNonIndexed(); g.dispose(); g = n; }
    let a = this.m.get(k);
    if (!a) this.m.set(k, a = []);
    a.push(g);
  }
  mesh(k, mat, wirft = true) {
    const a = this.m.get(k);
    if (!a || !a.length) return null;
    this.m.delete(k);
    const g = a.length === 1 ? a[0] : mergeGeometries(a, false);
    if (a.length > 1) a.forEach((x) => x.dispose());
    const me = new Mesh(g, mat);
    me.castShadow = wirft;
    me.receiveShadow = true;
    return me;
  }
  alle(ziel, stoff, ohneSchatten) {
    for (const k of Array.from(this.m.keys())) {
      const me = this.mesh(k, stoff(k), !(ohneSchatten && ohneSchatten.indexOf(k) >= 0));
      if (me) ziel.add(me);
    }
  }
}

function neuerStoff(k) {
  const o = { color: FARBEN[k] || '#ffffff', roughness: 0.88, metalness: 0 };
  if (k === 'glas') Object.assign(o, { roughness: 0.05, metalness: 0.15, transparent: true, opacity: 0.4, depthWrite: false, envMapIntensity: 1.6 });
  if (k === 'gelaender') Object.assign(o, { roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.28, depthWrite: false, envMapIntensity: 1.4 });
  if (k === 'rahmen' || k === 'handlauf' || k === 'lift') Object.assign(o, { roughness: 0.42, metalness: 0.35 });
  if (k === 'pv') Object.assign(o, { roughness: 0.25, metalness: 0.4, envMapIntensity: 1.3 });
  if (k === 'pflanze') Object.assign(o, { flatShading: true, roughness: 0.92 });
  if (k === 'wanne' || k === 'fliese') o.roughness = 0.35;
  const m = new MeshStandardMaterial(o);
  m.userData.basis = o.opacity == null ? 1 : o.opacity;
  m.userData.glas = !!o.transparent;
  return m;
}

/* Wand mit Fenstern. achse 'x': Wand entlang x bei z = c; achse 'z': entlang z bei x = c.
   fenster: [[mitte, breite], ...], brust/sturz: Unter- und Oberkante der Fenster. */
function wand(t, achse, a, b, c, dicke, fenster, brust, sturz) {
  const d = dicke / 2;
  const seg = (u0, u1, y0, y1) => {
    if (u1 - u0 < 0.01) return;
    if (achse === 'x') t.box('putz', u0, y0, c - d, u1, y1, c + d);
    else t.box('putz', c - d, y0, u0, c + d, y1, u1);
  };
  let p = a;
  for (const [m, w, eb, es] of fenster) {
    const f0 = Math.max(a, m - w / 2), f1 = Math.min(b, m + w / 2);
    const u = eb == null ? brust : eb, o = es == null ? sturz : es;
    if (f1 - f0 < 0.3) continue;
    seg(p, f0, 0, LICHT);
    if (u > 0) seg(f0, f1, 0, u);
    if (o < LICHT) seg(f0, f1, o, LICHT);
    fensterGlas(t, achse, f0, f1, c, u, o);
    p = f1;
  }
  seg(p, b, 0, LICHT);
}
function fensterGlas(t, achse, f0, f1, c, y0, y1) {
  const r = 0.06;
  const q = (k, u0, u1, v0, v1, dd) => {
    if (achse === 'x') t.box(k, u0, v0, c - dd, u1, v1, c + dd);
    else t.box(k, c - dd, v0, u0, c + dd, v1, u1);
  };
  q('glas', f0 + r, f1 - r, y0 + r, y1 - r, 0.02);
  q('rahmen', f0, f1, y0, y0 + r, 0.07);
  q('rahmen', f0, f1, y1 - r, y1, 0.07);
  q('rahmen', f0, f0 + r, y0, y1, 0.07);
  q('rahmen', f1 - r, f1, y0, y1, 0.07);
  if (f1 - f0 > 1.9) { const m = (f0 + f1) / 2; q('rahmen', m - 0.035, m + 0.035, y0, y1, 0.06); }
}
function raster(a, b, bay, w) {
  const L = b - a, n = Math.max(1, Math.round(L / bay)), s = L / n, out = [];
  for (let i = 0; i < n; i++) out.push([a + s * (i + 0.5), Math.min(w, s - 0.8)]);
  return out;
}
/* Innenwand entlang x (bei z = c) mit Lücken [[x0, x1], ...] */
function innenX(t, a, b, c, luecken, k = 'innen') {
  let p = a;
  luecken.slice().sort((u, v) => u[0] - v[0]).forEach(([l0, l1]) => {
    if (l0 > p) t.box(k, p, 0, c - INNEN / 2, l0, LICHT, c + INNEN / 2);
    p = Math.max(p, l1);
  });
  if (p < b) t.box(k, p, 0, c - INNEN / 2, b, LICHT, c + INNEN / 2);
}
function innenZ(t, a, b, c, k = 'innen') { t.box(k, c - INNEN / 2, 0, a, c + INNEN / 2, LICHT, b); }

function pflanze(t, x, z, s = 1) {
  t.add('topf', new CylinderGeometry(0.2 * s, 0.16 * s, 0.38 * s, 10).translate(x, 0.19 * s, z));
  t.add('pflanze', new IcosahedronGeometry(0.42 * s, 0).translate(x, 0.38 * s + 0.36 * s, z));
}

function start(box, d, opt = {}) {
  const reduziert = !!opt.reduziert;
  let renderer;
  try {
    renderer = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  } catch (e) {
    return null;
  }
  const B = klemme(+d.B || 26, 12, 60), T = klemme(+d.T || 13, 9, 30);
  const n = klemme(d.namen ? d.namen.length : 1, 1, 12);
  const attika = !!d.attika && n > 1;
  const whg = (d.whg || []).map((w, i) => ({ i, nr: String(w.nr || ''), g: klemme(w.g | 0, 0, n - 1), fl: +w.fl > 0 ? +w.fl : 0 }));
  const farbe = new Color(opt.farbe || '#b08a4e');
  const klein = Math.min(window.innerWidth, window.innerHeight) < 700;

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, klein ? 1.75 : 2));
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = NeutralToneMapping;
  renderer.toneMappingExposure = 0.97;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  const cv = renderer.domElement;
  cv.className = 'h3d__cv';
  cv.setAttribute('aria-hidden', 'true');
  box.appendChild(cv);

  const scene = new Scene();
  scene.fog = new Fog('#eef1f0', 70, 260);
  const pmrem = new PMREMGenerator(renderer);
  const raum = new RoomEnvironment();
  const env = pmrem.fromScene(raum, 0.04);
  scene.environment = env.texture;
  scene.environmentIntensity = 0.32;
  pmrem.dispose();
  raum.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });

  scene.add(new HemisphereLight('#eef3f8', '#d2c9b9', 1.0));
  const sonne = new DirectionalLight('#fff2df', 2.35);
  sonne.position.set(30, 48, 34);
  sonne.castShadow = true;
  const sm = klein ? 1536 : 2048;
  sonne.shadow.mapSize.set(sm, sm);
  Object.assign(sonne.shadow.camera, { left: -42, right: 42, top: 42, bottom: -42, near: 5, far: 160 });
  sonne.shadow.bias = -0.0005;
  sonne.shadow.normalBias = 0.035;
  sonne.shadow.radius = 3;
  scene.add(sonne, sonne.target);

  const cam = new PerspectiveCamera(32, 1, 0.5, 700);

  /* Lage des Treppenhauses: Mitte der Nordfassade */
  const kx0 = -KERN_B / 2, kx1 = KERN_B / 2, kz0 = -T / 2, kz1 = -T / 2 + KERN_T;

  /* ---------- Umgebung (bleibt immer stehen) ---------- */
  const umgebung = new Group();
  scene.add(umgebung);
  (function bauUmgebung() {
    const t = new Teile();
    const boden = new Mesh(new PlaneGeometry(900, 900), new MeshStandardMaterial({ color: '#ebe8e1', roughness: 0.96 }));
    boden.rotation.x = -Math.PI / 2;
    boden.receiveShadow = true;
    umgebung.add(boden);
    const zS = -T / 2 - STRASSE_Z;
    /* Parzelle mit Rasen, Weg zum Eingang, Sitzplätze */
    t.box('rasen', -B / 2 - 11, 0, zS + 6.2, B / 2 + 11, 0.03, T / 2 + 13);
    t.box('weg', -1.3, 0, zS + 4.6, 1.3, 0.045, -T / 2);
    t.box('weg', -B / 2 - 1.2, 0, -T / 2 - 1.2, B / 2 + 1.2, 0.04, T / 2 + 1.2);
    t.box('weg', -B / 2 - 11, 0, zS + 5.9, -B / 2 - 3, 0.045, zS + 12);  // Parkplätze
    for (let i = 0; i <= 4; i++) t.box('markierung', -B / 2 - 11 + i * 2, 0.045, zS + 6.2, -B / 2 - 10.9 + i * 2, 0.05, zS + 11.2);
    /* Hecken an der Grenze */
    t.box('hecke', -B / 2 - 11, 0, T / 2 + 12.2, B / 2 + 11, 0.9, T / 2 + 13);
    t.box('hecke', -B / 2 - 11.8, 0, zS + 6.2, -B / 2 - 11, 0.9, T / 2 + 13);
    t.box('hecke', B / 2 + 11, 0, zS + 6.2, B / 2 + 11.8, 0.9, T / 2 + 13);
    /* Strasse, Trottoirs, Randsteine */
    t.box('asphalt', -450, 0, zS - 3.6, 450, 0.03, zS + 3.6);
    for (let x = -300; x < 300; x += 7) t.box('markierung', x, 0.03, zS - 0.08, x + 3.2, 0.036, zS + 0.08);
    t.box('trottoir', -450, 0, zS + 3.6, 450, 0.13, zS + 5.9);
    t.box('trottoir', -450, 0, zS - 5.9, 450, 0.13, zS - 3.6);
    t.box('rand', -450, 0, zS + 3.6, 450, 0.15, zS + 3.78);
    t.box('rand', -450, 0, zS - 3.78, 450, 0.15, zS - 3.6);
    /* Nachbarhäuser, schlicht */
    [[-66, 18, 18, 12, 9], [62, 16, 20, 13, 10], [-58, zS - 30, 22, 13, 10], [-22, zS - 34, 26, 12, 8], [70, zS - 28, 18, 12, 11], [-92, -4, 16, 12, 8]].forEach(([x, z, w, dd, h]) => {
      t.box('nachbar', x - w / 2, 0, z - dd / 2, x + w / 2, h, z + dd / 2);
      t.box('nachbarDach', x - w / 2 - 0.1, h, z - dd / 2 - 0.1, x + w / 2 + 0.1, h + 0.35, z + dd / 2 + 0.1);
    });
    /* Bäume */
    const baeume = [[-B / 2 - 7, T / 2 + 8, 1.1], [-B / 2 - 3.5, T / 2 + 9.8, 0.85], [B / 2 + 6.5, T / 2 + 7.5, 1.05], [B / 2 + 8.5, -1, 0.9],
      [-B / 2 - 8, -2.5, 1.0], [-4, T / 2 + 10.6, 0.8], [6, T / 2 + 10.3, 0.95], [B / 2 + 7.5, zS + 9, 0.85],
      [-B / 2 + 1, zS + 4.9, 0.75], [5, zS + 4.9, 0.8], [B / 2 + 3, zS + 4.9, 0.75], [-30, zS - 6.8, 0.9], [26, zS - 7, 0.95], [-14, zS - 6.9, 0.7]];
    baeume.forEach(([x, z, s], i) => {
      t.add('stamm', new CylinderGeometry(0.14 * s, 0.2 * s, 2.6 * s, 7).translate(x, 1.3 * s, z));
      const k = 'krone' + (i % 3);
      t.add(k, new IcosahedronGeometry(2.1 * s, 1).scale(1, 1.18, 1).translate(x, 3.9 * s, z));
      t.add(k, new IcosahedronGeometry(1.35 * s, 1).translate(x + 0.9 * s, 3.3 * s, z + 0.5 * s));
    });
    /* Gartensitzplätze vor dem Erdgeschoss */
    const eg = whg.filter((w) => w.g === 0);
    const grenzen = aufteilen(eg, -B / 2, B / 2);
    eg.forEach((w, k) => {
      const x0 = grenzen[k] + 0.5, x1 = grenzen[k + 1] - 0.5;
      t.box('platten', x0, 0, T / 2, x1, 0.06, T / 2 + 3.2);
      if (k > 0) t.box('hecke', grenzen[k] - 0.3, 0, T / 2, grenzen[k] + 0.3, 1.1, T / 2 + 3.6);
      pflanze(t, x1 - 0.5, T / 2 + 2.7, 1.1);
    });
    const stoffe = {
      rasen: '#d4dfc5', weg: '#e4dfd5', platten: '#ddd8ce', hecke: '#a9c093', asphalt: '#c6c9cb', markierung: '#fbfbf9',
      trottoir: '#e2dfd8', rand: '#d1cdc5', nachbar: '#f2f0ec', nachbarDach: '#e4e1da', stamm: '#8c7a64',
      krone0: '#a3c08d', krone1: '#b5cd9b', krone2: '#93b582', topf: FARBEN.topf, pflanze: FARBEN.pflanze
    };
    t.alle(umgebung, (k) => {
      const m = new MeshStandardMaterial({ color: stoffe[k] || '#dddddd', roughness: 0.92, flatShading: /^krone/.test(k) });
      return m;
    }, ['rasen', 'weg', 'platten', 'asphalt', 'markierung', 'trottoir', 'rand']);
    /* weicher Schatten unter dem Haus */
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d');
    const grad = g.createRadialGradient(64, 64, 10, 64, 64, 64);
    grad.addColorStop(0, 'rgba(60,55,45,0.34)');
    grad.addColorStop(0.55, 'rgba(60,55,45,0.16)');
    grad.addColorStop(1, 'rgba(60,55,45,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
    const tex = new CanvasTexture(c);
    tex.colorSpace = SRGBColorSpace;
    const blob = new Mesh(new PlaneGeometry(B + 9, T + 9), new MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }));
    blob.rotation.x = -Math.PI / 2;
    blob.position.y = 0.05;
    umgebung.add(blob);
  })();

  /* Autos auf der Strasse */
  const autos = [];
  (function bauAutos() {
    const zS = -T / 2 - STRASSE_Z;
    const farben = ['#f3f3f1', '#c5cace', '#3f526b', '#d9ccb2', '#8f2f2f'];
    const plaetze = [[-B / 2 - 10, zS + 8.7, 'p'], [-B / 2 - 6, zS + 8.7, 'p'], [-24, zS + 1.8, 'f', 1], [30, zS - 1.8, 'f', -1], [-70, zS + 1.8, 'f', 1]];
    plaetze.forEach(([x, z, art, dir], i) => {
      const t = new Teile();
      t.box('lack', -2.2, 0.32, -0.88, 2.2, 0.98, 0.88);
      t.box('lack', -1.15, 0.98, -0.8, 1.2, 1.5, 0.8);
      t.box('scheibe', -1.05, 1.0, -0.82, 1.1, 1.45, 0.82);
      t.box('scheibe', 1.18, 1.0, -0.74, 1.24, 1.44, 0.74);
      [[-1.35, -0.8], [-1.35, 0.8], [1.35, -0.8], [1.35, 0.8]].forEach(([a, b]) => {
        t.add('rad', new CylinderGeometry(0.34, 0.34, 0.24, 14).rotateX(Math.PI / 2).translate(a, 0.34, b));
      });
      const g = new Group();
      t.alle(g, (k) => new MeshStandardMaterial(k === 'lack' ? { color: farben[i % farben.length], roughness: 0.32, metalness: 0.45 }
        : k === 'scheibe' ? { color: '#55636e', roughness: 0.12, metalness: 0.4 } : { color: '#2f3236', roughness: 0.8 }));
      g.position.set(x, 0, z);
      if (art === 'p') g.rotation.y = Math.PI / 2;
      if (dir === -1) g.rotation.y = Math.PI;
      umgebung.add(g);
      if (art === 'f') autos.push({ g, x0: x, dir, v: 7 + i });
    });
  })();

  /* ---------- Aufteilung der Wohnungen in einem Geschoss ---------- */
  function aufteilen(ws, fx0, fx1) {
    const mittel = ws.reduce((a, w) => a + w.fl, 0) / Math.max(1, ws.filter((w) => w.fl > 0).length) || 1;
    const gew = ws.map((w) => (w.fl > 0 ? w.fl : mittel));
    const sum = gew.reduce((a, v) => a + v, 0) || 1;
    const g = [fx0];
    let x = fx0;
    gew.forEach((v) => { x += (fx1 - fx0) * v / sum; g.push(x); });
    g[g.length - 1] = fx1;
    for (let k = 1; k < g.length - 1; k++) {
      const b = g[k];
      if (b > kx0 - 0.6 && b < kx1 + 0.6) g[k] = b - kx0 < kx1 - b ? kx0 : kx1;
    }
    for (let k = 1; k < g.length - 1; k++) g[k] = Math.max(g[k], g[k - 1] + 2.4);
    for (let k = g.length - 2; k > 0; k--) g[k] = Math.min(g[k], g[k + 1] - 2.4);
    return g;
  }

  /* ---------- Geschosse ---------- */
  const geschosse = [];
  const anker = [];       // Pin-Position pro Wohnung (lokal im Geschoss)
  const ubox = [];        // Kasten pro Wohnung, für «Näher ansehen»
  const wTreffer = [];    // Trefferkörper pro Wohnung
  const overlays = [];    // Markierung pro Wohnung
  const gTreffer = [];    // Trefferkörper pro Geschoss
  const holeStoffe = (liste) => (k) => { const m = neuerStoff(k); liste.push(m); return m; };

  for (let gi = 0; gi < n; gi++) {
    const istAttika = attika && gi === n - 1;
    const ex = istAttika ? Math.min(2.4, B * 0.1) : 0, ez = istAttika ? Math.min(3.4, T * 0.28) : 0;
    const fx0 = -B / 2 + ex, fx1 = B / 2 - ex, fz0 = -T / 2, fz1 = T / 2 - ez;
    const grp = new Group();
    grp.position.y = gi * H;
    const stoffe = [];
    const wt = new Teile(), it = new Teile(), at = new Teile();
    /* Decke (bei der Attika über den ganzen Grundriss, das ist die Terrasse) */
    at.box('decke', -B / 2 - 0.05, 0, -T / 2 - 0.05, B / 2 + 0.05, DECKE, T / 2 + 0.05);
    /* Aussenwände */
    const t = WAND / 2;
    wand(wt, 'x', fx0, fx1, fz1 - t, WAND, raster(fx0 + 0.6, fx1 - 0.6, 3.25, 2.3), 0, 2.36);
    const nord = raster(fx0 + 0.6, fx1 - 0.6, 3.25, 1.3).filter(([m]) => m < kx0 - 0.2 || m > kx1 + 0.2);
    nord.push(gi === 0 ? [0, 1.7, 0, 2.4] : [0, 1.0, 0.6, 2.4]);
    nord.sort((a, b) => a[0] - b[0]);
    wand(wt, 'x', fx0, fx1, fz0 + t, WAND, nord, 0.9, 2.28);
    wand(wt, 'z', fz0 + WAND, fz1 - WAND, fx0 + t, WAND, raster(fz0 + 0.8, fz1 - 0.8, 3.4, 1.25), 0.9, 2.28);
    wand(wt, 'z', fz0 + WAND, fz1 - WAND, fx1 - t, WAND, raster(fz0 + 0.8, fz1 - 0.8, 3.4, 1.25), 0.9, 2.28);
    /* Treppenhaus mit Lift und Treppe */
    innenZ(wt, kz0 + WAND, kz1, kx0, 'kern');
    innenZ(wt, kz0 + WAND, kz1, kx1, 'kern');
    innenX(wt, kx0, kx1, kz1, [[-0.7, 0.7]], 'kern');
    wt.box('lift', kx0 + 0.25, 0, kz0 + WAND, kx0 + 2.1, LICHT, kz0 + WAND + 2.0);
    it.box('treppe', kx0 + 0.1, 0, kz0 + WAND, kx1 - 0.1, 0.02, kz1 - 0.1);
    const tx0 = kx1 - 2.5, tm = kx1 - 1.35, tx1 = kx1 - 0.2, stufen = 8, steig = (H / 2) / stufen;
    const zA = kz1 - 0.9, zB = kz0 + WAND + 1.3, lauf = (zA - zB) / stufen;
    for (let s = 0; s < stufen; s++) {
      wt.box('treppe', tx0, 0, zA - (s + 1) * lauf, tm - 0.05, (s + 1) * steig, zA - s * lauf);
      wt.box('treppe', tm + 0.05, 0, zB + s * lauf, tx1, H / 2 + (s + 1) * steig > LICHT ? LICHT : H / 2 + (s + 1) * steig, zB + (s + 1) * lauf);
    }
    wt.box('treppe', tx0, 0, kz0 + WAND, tx1, H / 2, zB);
    if (gi === 0) {
      /* Vordach über dem Eingang */
      at.box('decke', -1.8, DECKE + 2.48, -T / 2 - 1.6, 1.8, DECKE + 2.66, -T / 2);
    }

    /* Wohnungen */
    const ws = whg.filter((w) => w.g === gi);
    const gr = aufteilen(ws, fx0, fx1);
    const hitGrp = new Group();
    hitGrp.position.y = DECKE;
    ws.forEach((w, k) => {
      const ux0 = gr[k], ux1 = gr[k + 1], uw = ux1 - ux0;
      const links = k === 0, rechts = k === ws.length - 1;
      const ix0 = ux0 + (links ? WAND : INNEN / 2), ix1 = ux1 - (rechts ? WAND : INNEN / 2);
      const zf0 = kz1 + INNEN / 2, zf1 = fz1 - WAND;
      if (!rechts) innenZ(wt, Math.abs(ux1 - kx0) < 0.05 || Math.abs(ux1 - kx1) < 0.05 ? kz1 : fz0 + WAND, fz1 - WAND, ux1);
      /* hintere Zimmer neben dem Treppenhaus */
      const segs = [];
      if (ix0 < kx0 - 0.3) segs.push([ix0, Math.min(ix1, kx0 - 0.12)]);
      if (ix1 > kx1 + 0.3) segs.push([Math.max(ix0, kx1 + 0.12), ix1]);
      const luecken = [[Math.max(ix0, kx0 - 0.15), Math.min(ix1, kx1 + 0.15)]];
      const zone = [[ix0, zf0, ix1, zf1]];
      let badGesetzt = false;
      segs.forEach(([s0, s1], si) => {
        if (s1 - s0 < 2.2) return;
        zone.push([s0, fz0 + WAND, s1, kz1]);
        const zimmer = s1 - s0 > 6.4 ? [[s0, (s0 + s1) / 2], [(s0 + s1) / 2, s1]] : [[s0, s1]];
        if (zimmer.length > 1) innenZ(wt, fz0 + WAND, kz1, (s0 + s1) / 2);
        zimmer.forEach(([r0, r1], ri) => {
          const rw = r1 - r0;
          /* Bad an der Seite zum Treppenhaus */
          const nahKern = Math.abs(r1 - kx0) < 0.5 || Math.abs(r0 - kx1) < 0.5 || (segs.length === 1 && ri === zimmer.length - 1);
          if (!badGesetzt && nahKern && rw > 4.2) {
            badGesetzt = true;
            const bx0 = Math.abs(r0 - kx1) < 0.5 ? r0 : r1 - 2.2, bx1 = bx0 + 2.2, bz0 = kz1 - 2.3, bz1 = kz1;
            innenZ(wt, bz0, bz1, bx0 === r0 ? bx1 : bx0);
            innenX(wt, bx0, bx1, bz0, [[bx0 + 0.6, bx0 + 1.4]]);
            it.box('fliese', bx0 + 0.06, 0, bz0 + 0.06, bx1 - 0.06, 0.03, bz1 - 0.06);
            it.box('wanne', bx0 + 0.15, 0, bz1 - 0.85, bx1 - 0.35, 0.55, bz1 - 0.12);
            it.box('wanne', bx1 - 0.6, 0, bz0 + 0.25, bx1 - 0.15, 0.85, bz0 + 0.75);
          }
          /* Bett am hinteren Fenster */
          const bb = rw > 3.3 ? 1.6 : 0.95, bm = (r0 + r1) / 2;
          const z0 = fz0 + WAND + 0.08;
          it.box('bett', bm - bb / 2, 0, z0, bm + bb / 2, 0.42, z0 + 2.05);
          it.box('kissen', bm - bb / 2 + 0.1, 0.42, z0 + 0.1, bm + bb / 2 - 0.1, 0.52, z0 + 0.5);
          it.box('teppich', bm - bb / 2 - 0.4, 0, z0 + 1.2, bm + bb / 2 + 0.4, 0.012, z0 + 2.7);
          luecken.push([bm - 0.45 + (ri ? 0.6 : -0.6), bm + 0.45 + (ri ? 0.6 : -0.6)]);
        });
      });
      innenX(wt, ix0, ix1, kz1, luecken);
      /* Boden */
      zone.forEach(([a0, b0, a1, b1]) => it.box('boden', a0, 0, b0, a1, 0.02, b1));
      /* Wohnen, Essen, Kochen */
      const fw = ix1 - ix0, fd = zf1 - zf0, eng = fw < 5.6;
      const kl = Math.min(3.8, fw - 1.4);
      if (kl > 1.2) {
        it.box('kueche', ix0 + 0.5, 0, zf0 + 0.05, ix0 + 0.5 + kl, 0.88, zf0 + 0.68);
        it.box('abdeck', ix0 + 0.48, 0.88, zf0 + 0.03, ix0 + 0.52 + kl, 0.93, zf0 + 0.7);
      }
      const tx = ix0 + fw * (eng ? 0.5 : 0.33), tz = zf0 + fd * 0.4;
      it.box('tisch', tx - 0.9, 0.72, tz - 0.47, tx + 0.9, 0.77, tz + 0.47);
      it.box('tisch', tx - 0.12, 0, tz - 0.3, tx + 0.12, 0.72, tz + 0.3);
      [[-0.5, -0.78], [0.5, -0.78], [-0.5, 0.78], [0.5, 0.78]].forEach(([a, b]) => {
        it.box('stuhl', tx + a - 0.22, 0, tz + b - 0.22, tx + a + 0.22, 0.46, tz + b + 0.22);
        const r = b < 0 ? -0.22 : 0.16;
        it.box('stuhl', tx + a - 0.22, 0.46, tz + b + r, tx + a + 0.22, 0.86, tz + b + r + 0.06);
      });
      const sx = ix0 + fw * (eng ? 0.5 : 0.7), sz = zf1 - 2.4;
      it.box('teppich', sx - 1.5, 0, sz - 0.2, sx + 1.5, 0.012, sz + 1.9);
      it.box('sofa', sx - 1.2, 0, sz - 0.45, sx + 1.2, 0.42, sz + 0.45);
      it.box('sofa', sx - 1.2, 0.42, sz - 0.45, sx + 1.2, 0.8, sz - 0.22);
      it.box('sofa', sx - 1.2, 0.42, sz - 0.22, sx - 0.98, 0.62, sz + 0.45);
      it.box('sofa', sx + 0.98, 0.42, sz - 0.22, sx + 1.2, 0.62, sz + 0.45);
      it.box('tisch', sx - 0.55, 0, sz + 0.85, sx + 0.55, 0.38, sz + 1.45);
      pflanze(it, ix1 - 0.55, zf1 - 0.55, 1);
      /* Balkon oder Terrasse */
      if (gi > 0 && !istAttika && uw > 3.2) {
        const bw = Math.min(uw - 1.2, 6.2), bm = (ux0 + ux1) / 2, b0 = bm - bw / 2, b1 = bm + bw / 2, tief = 2.0;
        at.box('balkon', b0, 0.06, fz1, b1, DECKE - 0.03, fz1 + tief);
        at.box('gelaender', b0, DECKE - 0.03, fz1 + tief - 0.06, b1, DECKE + 1.0, fz1 + tief - 0.02);
        at.box('gelaender', b0, DECKE - 0.03, fz1, b0 + 0.04, DECKE + 1.0, fz1 + tief - 0.06);
        at.box('gelaender', b1 - 0.04, DECKE - 0.03, fz1, b1, DECKE + 1.0, fz1 + tief - 0.06);
        at.box('handlauf', b0, DECKE + 1.0, fz1 + tief - 0.07, b1, DECKE + 1.04, fz1 + tief - 0.01);
        const pf = new Teile();
        pflanze(pf, b1 - 0.55, fz1 + tief - 0.5, 1.05);
        pf.m.forEach((a) => a.forEach((g) => g.translate(0, DECKE - 0.03, 0)));
        pf.m.forEach((a, k) => a.forEach((g) => at.add(k, g)));
      }
      /* Markierung und Trefferkörper */
      const ov = new Teile();
      zone.forEach(([a0, b0, a1, b1]) => ov.box('m', a0 + 0.12, 0.03, b0 + 0.12, a1 - 0.12, 0.05, b1 - 0.12));
      const ovMat = new MeshBasicMaterial({ color: farbe, transparent: true, opacity: 0, depthWrite: false });
      const ovMesh = ov.mesh('m', ovMat, false);
      ovMesh.receiveShadow = false;
      ovMesh.visible = false;
      ovMesh.renderOrder = 2;
      ovMesh.position.y = DECKE;
      grp.add(ovMesh);
      overlays[w.i] = ovMesh;
      zone.forEach(([a0, b0, a1, b1]) => {
        const hm = new Mesh(new BoxGeometry(a1 - a0, LICHT, b1 - b0).translate((a0 + a1) / 2, LICHT / 2, (b0 + b1) / 2));
        hm.visible = false;
        hm.userData.w = w.i;
        hitGrp.add(hm);
        (wTreffer[gi] = wTreffer[gi] || []).push(hm);
      });
      anker[w.i] = new Vector3((ix0 + ix1) / 2, DECKE + 1.45, (zf0 + zf1) / 2);
      ubox[w.i] = [ux0 - 0.4, gi * H, fz0 - 0.2, ux1 + 0.4, gi * H + DECKE + 1.3, fz1 + (gi > 0 && !istAttika ? 2.1 : 0.4)];
    });
    if (!ws.length) it.box('boden', fx0 + WAND, 0, fz0 + WAND, fx1 - WAND, 0.02, fz1 - WAND);

    /* Attika: Terrasse aus Holz, Glasgeländer am Rand */
    if (istAttika) {
      at.box('holz', -B / 2 + 0.2, DECKE, fz1, B / 2 - 0.2, DECKE + 0.06, T / 2 - 0.2);
      at.box('holz', -B / 2 + 0.2, DECKE, fz0 + 0.2, fx0, DECKE + 0.06, fz1);
      at.box('holz', fx1, DECKE, fz0 + 0.2, B / 2 - 0.2, DECKE + 0.06, fz1);
      const gy0 = DECKE, gy1 = DECKE + 1.05;
      at.box('gelaender', -B / 2, gy0, T / 2 - 0.06, B / 2, gy1, T / 2 - 0.02);
      at.box('gelaender', -B / 2 + 0.02, gy0, -T / 2, -B / 2 + 0.06, gy1, T / 2 - 0.06);
      at.box('gelaender', B / 2 - 0.06, gy0, -T / 2, B / 2 - 0.02, gy1, T / 2 - 0.06);
      at.box('handlauf', -B / 2, gy1, T / 2 - 0.07, B / 2, gy1 + 0.04, T / 2 - 0.01);
      at.box('handlauf', -B / 2, gy1, -T / 2, -B / 2 + 0.07, gy1 + 0.04, T / 2);
      at.box('handlauf', B / 2 - 0.07, gy1, -T / 2, B / 2, gy1 + 0.04, T / 2);
      const tz = (fz1 + T / 2) / 2 + DECKE * 0;
      ws.forEach((w, k) => {
        const m = (gr[k] + gr[k + 1]) / 2;
        at.box('liege', m - 1.6, DECKE + 0.06, tz - 0.35, m - 0.0, DECKE + 0.36, tz + 0.35);
        at.box('liege', m - 1.6, DECKE + 0.36, tz - 0.35, m - 1.2, DECKE + 0.7, tz + 0.35);
        at.box('tisch', m + 0.6, DECKE + 0.06, tz - 0.45, m + 1.5, DECKE + 0.78, tz + 0.45);
        if (k > 0) at.box('holz', gr[k] - 0.05, DECKE + 0.06, fz1, gr[k] + 0.05, DECKE + 1.8, T / 2 - 0.5);
      });
      const p = new Teile();
      pflanze(p, -B / 2 + 0.9, T / 2 - 0.9, 1.3);
      pflanze(p, B / 2 - 0.9, T / 2 - 0.9, 1.3);
      p.alle(grp, holeStoffe(stoffe));
      grp.children[grp.children.length - 1].position.y = DECKE + 0.06;
      grp.children[grp.children.length - 2].position.y = DECKE + 0.06;
    }

    /* zusammensetzen */
    const waende = new Group();
    waende.position.y = DECKE;
    wt.alle(waende, holeStoffe(stoffe), ['glas']);
    const innen = new Group();
    innen.position.y = DECKE;
    it.alle(innen, holeStoffe(stoffe), ['teppich', 'boden', 'fliese']);
    at.alle(grp, holeStoffe(stoffe), ['gelaender']);
    grp.add(waende, innen, hitGrp);
    const gh = new Mesh(new BoxGeometry(B + 0.4, H, T + 0.4).translate(0, H / 2, 0));
    gh.visible = false;
    gh.userData.g = gi;
    grp.add(gh);
    gTreffer.push(gh);
    scene.add(grp);
    geschosse.push({ grp, waende, stoffe, fx0, fx1, fz0, fz1, sicht: 1 });
  }

  /* Dach mit Brüstung, Kies, Photovoltaik und Liftüberfahrt */
  const dach = (function () {
    const top = geschosse[n - 1];
    const grp = new Group();
    grp.position.y = n * H;
    const t = new Teile();
    const { fx0, fx1, fz0, fz1 } = top;
    t.box('decke', fx0 - 0.05, 0, fz0 - 0.05, fx1 + 0.05, DECKE, fz1 + 0.05);
    t.box('kies', fx0 + 0.3, DECKE, fz0 + 0.3, fx1 - 0.3, DECKE + 0.04, fz1 - 0.3);
    t.box('putz', fx0 - 0.05, DECKE, fz0 - 0.05, fx1 + 0.05, DECKE + 0.45, fz0 + 0.25);
    t.box('putz', fx0 - 0.05, DECKE, fz1 - 0.25, fx1 + 0.05, DECKE + 0.45, fz1 + 0.05);
    t.box('putz', fx0 - 0.05, DECKE, fz0 + 0.25, fx0 + 0.25, DECKE + 0.45, fz1 - 0.25);
    t.box('putz', fx1 - 0.25, DECKE, fz0 + 0.25, fx1 + 0.05, DECKE + 0.45, fz1 - 0.25);
    t.box('kern', kx0, DECKE, kz0 + 0.3, kx1, DECKE + 1.6, kz1);
    for (let x = fx0 + 1.2; x + 1.75 < fx1 - 1; x += 1.85) {
      if (x + 1.75 > kx0 - 0.6 && x < kx1 + 0.6) continue;
      for (let z = fz0 + 1.2; z + 1.05 < fz1 - 1; z += 1.5) {
        const g = new BoxGeometry(1.75, 0.05, 1.05);
        g.rotateX(-0.17);
        g.translate(x + 0.875, DECKE + 0.32, z + 0.52);
        t.add('pv', g);
        t.box('rahmen', x + 0.8, DECKE + 0.04, z + 0.2, x + 0.95, DECKE + 0.3, z + 0.85);
      }
    }
    const stoffe = [];
    t.alle(grp, holeStoffe(stoffe), []);
    scene.add(grp);
    return { grp, stoffe, sicht: 1 };
  })();
  const hoehe = n * H + DECKE;

  /* ---------- Zustand und Übergänge ---------- */
  const S = { ansicht: 'haus', g: -1, w: null, nah: false };
  const W = { az: 0.62, el: 0.36, dist: 80, tx: 0, ty: hoehe * 0.42, tz: 0, sx: 0, sy: 0, zaz: 0, zel: 0 };
  const TW = new Map();
  for (let gi = 0; gi < n; gi++) { W['heb' + gi] = 0; W['sicht' + gi] = 1; W['schnitt' + gi] = 0; }
  W.hebD = 0; W.sichtD = 1;
  whg.forEach((w) => { W['ov' + w.i] = 0; });
  let hoverG = -1, hoverW = null;

  function ziel(k, nach, dauer = 1000, verz = 0) {
    const v = W[k] == null ? nach : W[k];
    if (reduziert || dauer <= 0 || Math.abs(v - nach) < 1e-4) { W[k] = nach; TW.delete(k); return; }
    TW.set(k, { von: v, nach, t0: performance.now() + verz, dauer });
  }

  /* Was ins Bild muss (Kasten) und von wo aus geschaut wird */
  function blick() {
    const breit = box.clientWidth >= 820, karte = S.w != null, haus = S.ansicht === 'haus';
    const zS = -T / 2 - STRASSE_Z;
    let v;
    if (S.ansicht === 'umgebung') {
      v = { az: Math.PI - 0.55, el: 0.14, k: [-B / 2 - 3, 0, zS, B / 2 + 3, hoehe + 1.2, T / 2 + 1] };
    } else if (S.ansicht === 'dach') {
      v = { az: -0.55, el: 0.62, k: [-B / 2, (n - 1) * H, -T / 2, B / 2, n * H + 1.4, T / 2] };
    } else if (S.g >= 0 && S.nah && S.w != null && ubox[S.w]) {
      v = { az: 0.42, el: 1.0, k: ubox[S.w] };
    } else if (S.g >= 0) {
      v = { az: 0.5, el: 0.86, k: [-B / 2 - 0.3, S.g * H, -T / 2 - 0.3, B / 2 + 0.3, S.g * H + DECKE + LICHT * SCHNITT + 0.4, T / 2 + (S.g > 0 && !(attika && S.g === n - 1) ? 2.1 : 0.3)] };
    } else {
      v = { az: 0.62, el: 0.34, k: [-B / 2 - 0.3, 0, -T / 2 - 0.3, B / 2 + 0.3, hoehe + 1.7, T / 2 + 2.1] };
    }
    const r = breit ? { l: haus ? 0.16 : 0.05, r: karte ? 0.31 : 0.05, o: 0.12, u: 0.1 }
      : { l: 0.04, r: 0.04, o: 0.18, u: karte ? 0.55 : haus ? 0.17 : 0.08 };
    v.tx = (v.k[0] + v.k[3]) / 2; v.ty = (v.k[1] + v.k[4]) / 2; v.tz = (v.k[2] + v.k[5]) / 2;
    v.sx = (r.l - r.r) / 2; v.sy = (r.u - r.o) / 2;
    v.r = r;
    v.dist = passend(v);
    return v;
  }
  const pc = new PerspectiveCamera();
  const ecken = [];
  for (let i = 0; i < 8; i++) ecken.push(new Vector3());
  function passend(v) {
    pc.fov = cam.fov; pc.aspect = cam.aspect; pc.near = 0.5; pc.far = 900;
    pc.updateProjectionMatrix();
    const k = v.k, r = v.r;
    for (let i = 0; i < 8; i++) ecken[i].set(i & 1 ? k[3] : k[0], i & 2 ? k[4] : k[1], i & 4 ? k[5] : k[2]);
    const L = -1 + 2 * r.l, R = 1 - 2 * r.r, U = -1 + 2 * r.u, O = 1 - 2 * r.o;
    let lo = 3, hi = 600;
    for (let it = 0; it < 26; it++) {
      const mid = (lo + hi) / 2;
      pose(pc, v.az, v.el, mid, v.tx, v.ty, v.tz, v.sx, v.sy);
      pc.updateMatrixWorld();
      let ok = true;
      for (let i = 0; i < 8 && ok; i++) {
        vQ.copy(ecken[i]).applyMatrix4(pc.matrixWorldInverse);
        if (vQ.z > -0.6) { ok = false; break; }
        vQ.applyMatrix4(pc.projectionMatrix);
        if (vQ.x < L || vQ.x > R || vQ.y < U || vQ.y > O) ok = false;
      }
      if (ok) hi = mid; else lo = mid;
    }
    return hi;
  }

  function kamera(neu) {
    const v = blick(), dauer = 1300;
    ziel('az', W.az + winkel(v.az - W.az), dauer);
    ziel('el', v.el, dauer);
    ziel('dist', v.dist, dauer);
    ['tx', 'ty', 'tz', 'sx', 'sy'].forEach((k) => ziel(k, v[k], dauer));
    if (neu) { ziel('zaz', 0, dauer); ziel('zel', 0, dauer); }
  }

  function setze(z, still) {
    const alt = Object.assign({}, S);
    Object.assign(S, z);
    if (S.ansicht !== 'haus') { S.g = -1; S.w = null; S.nah = false; }
    if (S.w != null) {
      const u = whg[S.w];
      if (!u) S.w = null; else S.g = u.g;
    }
    if (S.w == null) S.nah = false;
    if (S.g >= n) S.g = n - 1;
    for (let gi = 0; gi < n; gi++) {
      const oben = S.g >= 0 && gi > S.g;
      const verz = oben ? (gi - S.g - 1) * 80 : (n - 1 - gi) * 60;
      ziel('heb' + gi, oben ? HEBEN + (gi - S.g - 1) * 2.2 : 0, 1150, verz);
      ziel('sicht' + gi, oben ? 0 : 1, oben ? 800 : 650, oben ? verz + 250 : verz);
      ziel('schnitt' + gi, gi === S.g ? 1 : 0, 750, gi === S.g ? 300 : 0);
    }
    const dOben = S.g >= 0;
    ziel('hebD', dOben ? HEBEN + (n - 1 - S.g) * 2.2 + 2.4 : 0, 1150, dOben ? (n - 1 - S.g) * 80 : 0);
    ziel('sichtD', dOben ? 0 : 1, dOben ? 800 : 650, dOben ? (n - 1 - S.g) * 80 + 250 : 0);
    markieren();
    const neu = alt.ansicht !== S.ansicht || alt.g !== S.g || alt.nah !== S.nah;
    kamera(neu);
    kick(true);
    if (!still && opt.onZustand) opt.onZustand(Object.assign({}, S));
  }
  function markieren() {
    whg.forEach((w) => {
      const on = w.i === S.w ? 0.5 : (w.i === hoverW && w.g === S.g ? 0.24 : 0);
      ziel('ov' + w.i, on, 260);
    });
  }

  /* ---------- Bild ---------- */
  const vR = new Vector3(), vU = new Vector3(), vF = new Vector3(), vP = new Vector3(), vQ = new Vector3();
  function pose(c, az, el, dist, tx, ty, tz, sx, sy) {
    const f = Math.tan((c.fov * Math.PI) / 360), visH = 2 * dist * f, visW = visH * c.aspect;
    vF.set(-Math.sin(az) * Math.cos(el), -Math.sin(el), -Math.cos(az) * Math.cos(el));
    vR.set(Math.cos(az), 0, -Math.sin(az));
    vU.crossVectors(vR, vF);
    vP.set(tx, ty, tz).addScaledVector(vR, -sx * visW).addScaledVector(vU, -sy * visH);
    c.position.copy(vP).addScaledVector(vF, -dist);
    c.lookAt(vP);
  }
  const hoverFarbe = farbe.clone().multiplyScalar(0.18);
  function stellen() {
    for (let gi = 0; gi < n; gi++) {
      const G = geschosse[gi];
      G.grp.position.y = gi * H + W['heb' + gi];
      const s = W['sicht' + gi];
      if (Math.abs(s - G.sicht) > 1e-3) { durchsicht(G.stoffe, s); G.sicht = s; }
      G.grp.visible = s > 0.01;
      G.waende.scale.y = 1 - (1 - SCHNITT) * W['schnitt' + gi];
      const hv = gi === hoverG && S.ansicht === 'haus' && S.g < 0;
      G.stoffe.forEach((m) => { if (m.emissive && !m.userData.glas) m.emissive.copy(hv ? hoverFarbe : SCHWARZ); });
    }
    dach.grp.position.y = n * H + W.hebD;
    if (Math.abs(W.sichtD - dach.sicht) > 1e-3) { durchsicht(dach.stoffe, W.sichtD); dach.sicht = W.sichtD; }
    dach.grp.visible = W.sichtD > 0.01;
    whg.forEach((w) => {
      const o = overlays[w.i];
      if (!o) return;
      const a = W['ov' + w.i];
      o.material.opacity = a;
      o.visible = a > 0.005;
    });
    /* Kamera */
    pose(cam, W.az + W.zaz, klemme(W.el + W.zel, 0.05, 1.32), W.dist, W.tx, W.ty, W.tz, W.sx, W.sy);
  }
  const SCHWARZ = new Color(0, 0, 0);
  function durchsicht(stoffe, s) {
    stoffe.forEach((m) => {
      const ziel2 = m.userData.basis * s;
      const tr = m.userData.glas || s < 0.999;
      if (m.transparent !== tr) { m.transparent = tr; m.needsUpdate = true; }
      m.opacity = ziel2;
    });
  }

  function pins() {
    const P = opt.pins || [];
    const w0 = box.clientWidth, h0 = box.clientHeight;
    whg.forEach((w) => {
      const el = P[w.i];
      if (!el) return;
      const zeigen = S.ansicht === 'haus' && S.g === w.g && W['schnitt' + w.g] > 0.8 && anker[w.i] && (!S.nah || w.i === S.w);
      if (!zeigen) { if (!el.classList.contains('is-weg')) el.classList.add('is-weg'); return; }
      vP.copy(anker[w.i]);
      vP.y += geschosse[w.g].grp.position.y;
      vP.project(cam);
      const x = (vP.x * 0.5 + 0.5) * w0, y = (-vP.y * 0.5 + 0.5) * h0;
      const drin = vP.z < 1 && x > -40 && x < w0 + 40 && y > -40 && y < h0 + 40;
      el.style.transform = 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px)';
      el.classList.toggle('is-weg', !drin);
      el.classList.toggle('is-an', w.i === S.w);
    });
  }

  let raf = 0, sichtbar = true, aus = false, zuletzt = 0;
  const traeg = { az: 0, el: 0 };
  let zwingen = false;
  function kick(jetzt) { if (jetzt) zwingen = true; if (!raf && (sichtbar || zwingen) && !aus) raf = requestAnimationFrame(bild); }
  let bilderZahl = 0;
  function bild(now) {
    raf = 0;
    bilderZahl++;
    let weiter = false;
    TW.forEach((t, k) => {
      const p = klemme((now - t.t0) / t.dauer, 0, 1);
      W[k] = t.von + (t.nach - t.von) * weich(p);
      if (p >= 1) TW.delete(k); else weiter = true;
    });
    if (!druck && (Math.abs(traeg.az) > 2e-4 || Math.abs(traeg.el) > 2e-4)) {
      W.zaz += traeg.az; W.zel = klemme(W.zel + traeg.el, 0.05 - W.el, 1.32 - W.el);
      traeg.az *= 0.92; traeg.el *= 0.92;
      weiter = true;
    }
    const dt = zuletzt ? Math.min(0.05, (now - zuletzt) / 1000) : 0;
    zuletzt = now;
    if (S.ansicht === 'umgebung' && !reduziert) {
      autos.forEach((a) => {
        a.g.position.x += a.dir * a.v * dt;
        if (a.dir > 0 && a.g.position.x > 140) a.g.position.x = -140;
        if (a.dir < 0 && a.g.position.x < -140) a.g.position.x = 140;
      });
      weiter = true;
    }
    if (!weiter) { zuletzt = 0; zwingen = false; }
    stellen();
    renderer.render(scene, cam);
    pins();
    if (weiter) kick();
  }

  /* ---------- Grösse ---------- */
  let gw = 0, gh = 0;
  function groesse() {
    const w = Math.max(1, box.clientWidth), h = Math.max(1, box.clientHeight);
    if (w === gw && h === gh) return;
    gw = w; gh = h;
    renderer.setSize(w, h, false);
    cam.aspect = w / h;
    cam.fov = cam.aspect < 0.9 ? 38 : 32;
    cam.updateProjectionMatrix();
    const v = blick();
    ['dist', 'sx', 'sy', 'tx', 'ty', 'tz'].forEach((k) => { const t = TW.get(k); if (t) t.nach = v[k]; else W[k] = v[k]; });
    kick();
  }
  const ro = new ResizeObserver(groesse);
  ro.observe(box);
  const ioLog = [];
  const io = new IntersectionObserver((e) => {
    const x = e[e.length - 1];
    ioLog.push([Math.round(x.boundingClientRect.top), Math.round(x.boundingClientRect.height), x.isIntersecting, x.rootBounds ? Math.round(x.rootBounds.height) : -1]);
    sichtbar = x.isIntersecting;
    if (sichtbar) kick();
  }, { rootMargin: '200px 0px' });
  io.observe(box);
  groesse();

  /* ---------- Maus und Finger ---------- */
  const ray = new Raycaster(), maus = new Vector2();
  let druck = null, hoverRaf = 0, letzteMaus = null;
  function treffer(e) {
    const r = cv.getBoundingClientRect();
    maus.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(maus, cam);
    scene.updateMatrixWorld();
    if (S.ansicht !== 'haus') return null;
    if (S.g >= 0) {
      const hs = ray.intersectObjects(wTreffer[S.g] || [], false);
      return hs.length ? { w: hs[0].object.userData.w } : { leer: true };
    }
    const hs = ray.intersectObjects(gTreffer, false);
    return hs.length ? { g: hs[0].object.userData.g } : null;
  }
  function hover(h) {
    const g = h && h.g != null ? h.g : -1, w = h && h.w != null ? h.w : null;
    if (g === hoverG && w === hoverW) return;
    hoverG = g; hoverW = w;
    cv.style.cursor = g >= 0 || w != null ? 'pointer' : '';
    markieren();
    if (opt.onHover) opt.onHover(g);
    kick();
  }
  const ab = [];
  function auf(el, ev, fn, o) { el.addEventListener(ev, fn, o); ab.push(() => el.removeEventListener(ev, fn, o)); }
  auf(cv, 'pointerdown', (e) => {
    if (e.button !== 0) return;
    druck = { x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, t: performance.now(), id: e.pointerId, typ: e.pointerType, bewegt: false };
    traeg.az = traeg.el = 0;
  });
  auf(cv, 'pointermove', (e) => {
    if (druck && e.pointerId === druck.id) {
      const dx = e.clientX - druck.lx, dy = e.clientY - druck.ly;
      druck.lx = e.clientX; druck.ly = e.clientY;
      if (!druck.bewegt && Math.hypot(e.clientX - druck.x, e.clientY - druck.y) > 6) {
        druck.bewegt = true;
        try { cv.setPointerCapture(e.pointerId); } catch (err) { /* egal */ }
        box.classList.add('is-drehen');
        TW.delete('zaz'); TW.delete('zel');
        if (opt.onDrehen) opt.onDrehen();
      }
      if (druck.bewegt) {
        const da = -dx * 0.006, de = druck.typ === 'mouse' ? dy * 0.0035 : 0;
        W.zaz += da;
        W.zel = klemme(W.zel + de, 0.05 - W.el, 1.32 - W.el);
        traeg.az = da; traeg.el = de;
        kick();
      }
      return;
    }
    if (e.pointerType !== 'mouse') return;
    letzteMaus = e;
    if (!hoverRaf) hoverRaf = requestAnimationFrame(() => { hoverRaf = 0; if (letzteMaus) hover(treffer(letzteMaus)); });
  });
  auf(cv, 'pointerup', (e) => {
    if (!druck || e.pointerId !== druck.id) return;
    const war = druck;
    druck = null;
    box.classList.remove('is-drehen');
    if (!war.bewegt && performance.now() - war.t < 650) {
      const h = treffer(e);
      if (h && h.g != null) setze({ ansicht: 'haus', g: h.g, w: null, nah: false });
      else if (h && h.w != null) setze({ w: h.w, nah: false });
      else if (h && h.leer && S.w != null) setze({ w: null });
    } else kick();
  });
  auf(cv, 'pointercancel', () => { druck = null; box.classList.remove('is-drehen'); });
  auf(cv, 'pointerleave', () => { letzteMaus = null; if (!druck) hover(null); });
  auf(cv, 'webglcontextlost', (e) => { e.preventDefault(); if (opt.onFehler) opt.onFehler(); });

  /* Startbild: Haus schwebt kurz ein */
  setze({}, true);
  if (!reduziert) {
    TW.clear();
    const v = blick();
    Object.assign(W, { az: v.az - 0.55, el: v.el + 0.16, dist: v.dist * 1.3, tx: v.tx, ty: v.ty, tz: v.tz, sx: v.sx, sy: v.sy });
    kamera(false);
  }

  const inst = {
    info: () => ({ sichtbar, raf, aus, bilder: bilderZahl, io: ioLog, tw: Array.from(TW.keys()), az: W.az, el: W.el, dist: W.dist, g: S.g }),
    setze: (z) => setze(z),
    zustand: () => Object.assign({}, S),
    drehen(d) { W.zaz += d; traeg.az = 0; kick(true); },
    stop() {
      aus = true;
      if (raf) cancelAnimationFrame(raf);
      if (hoverRaf) cancelAnimationFrame(hoverRaf);
      ro.disconnect();
      io.disconnect();
      ab.forEach((f) => f());
      scene.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
        if (o.material) [].concat(o.material).forEach((m) => { if (m.map) m.map.dispose(); m.dispose(); });
      });
      env.dispose();
      renderer.dispose();
      try { renderer.forceContextLoss(); } catch (e) { /* egal */ }
      if (cv.parentNode) cv.parentNode.removeChild(cv);
    }
  };
  window.AderaHaus3D.letzte = inst;
  return inst;
}

window.AderaHaus3D = { start };
