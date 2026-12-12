/* Adera Immobilien – das Haus in 3D
   Quelle für website-neu/assets/js/haus3d.js. Bauen: npm install, dann npm run bauen.

   Das Haus entsteht aus den Angaben im Admin: Breite, Tiefe, Anzahl Geschosse,
   Attika und die Liste der Wohnungen. Wird ein Geschoss gewählt, heben die
   Geschosse darüber ab und die Wände werden auf Brüstungshöhe aufgeschnitten,
   wie bei einem Architekturmodell. Texte und Knöpfe macht site.js, hier
   entsteht nur das Bild.

   Materialien: Putz, Parkett, Rasen, Pflaster, Kies, Asphalt und der Himmel
   sind CC0-Dateien von Poly Haven (polyhaven.com), selbst gehostet in
   website-neu/assets/3d. Kacheln, Storen, Solarzellen, Hecken, Laub und die
   Fassaden der Nachbarhäuser zeichnet das Skript selber.

   Koordinaten: x nach rechts, y nach oben, +z ist die Gartenseite mit den
   Balkonen (Süden), -z die Strassenseite mit dem Eingang (Norden). */

import {
  WebGLRenderer, Scene, PerspectiveCamera, Fog, HemisphereLight, DirectionalLight, Group, Mesh,
  BoxGeometry, PlaneGeometry, CylinderGeometry, MeshStandardMaterial, MeshPhysicalMaterial,
  MeshBasicMaterial, CanvasTexture, Vector3, Vector2, Raycaster, PCFShadowMap, NeutralToneMapping,
  SRGBColorSpace, NoColorSpace, PMREMGenerator, Color, TextureLoader, RepeatWrapping,
  EquirectangularReflectionMapping, DoubleSide, Float32BufferAttribute, ExtrudeGeometry, Shape
} from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { SMAAPass } from 'three/addons/postprocessing/SMAAPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { N8AOPass } from 'n8ao';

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
  putz: '#f4f1ea', decke: '#f4f1ea', sockel: '#aaa59c', rahmen: '#42474c', glas: '#7d95a1', boden: '#d8c2a2',
  innen: '#fbfaf7', bad: '#cfdde3', fliese: '#f1efeb', kern: '#ece9e2', treppe: '#dcd8d0',
  lift: '#b9bec2', balkon: '#ebe8e2', beton: '#e4e1da', gelaender: '#d4e6ea', handlauf: '#b9bdc0', holz: '#c9ae8e',
  kies: '#d8d4cb', pv: '#ffffff', sofa: '#bfb8ad', bett: '#f7f5f0', bettgestell: '#d6d1c9', kissen: '#ffffff',
  akzent: '#b9c4ae', tisch: '#d9c09e', stuhl: '#5a5f64', kueche: '#f4f3ef', abdeck: '#a9a7a1', herd: '#24272a',
  metall: '#c5c9cc', blech: '#a4a8ab', storen: '#d6d3cc', topf: '#dcd5ca', teppich: '#e8e1d5', wanne: '#ffffff',
  liege: '#ece7dd', laub: '#ffffff', stamm: '#7c6a57',
  rasen: '#c9d8b6', weg: '#dcd8d1', platten: '#e6e2da', hecke: '#ffffff', asphalt: '#9b9fa2', markierung: '#fbfbf9',
  trottoir: '#e3e0da', rand: '#d1cdc5', nachbar: '#ffffff', nachbarDach: '#e2dfd8'
};
/* Wie gross eine Textur in Metern ist (Koordinaten in Metern) */
const KACHEL = {
  putz: 2.4, decke: 2.4, sockel: 2.4, kern: 2.4, innen: 2.4, treppe: 2.4, beton: 2.4, boden: 2.8, holz: 2.8, tisch: 1.6,
  kies: 1.3, rasen: 3.6, asphalt: 6, weg: 2.6, trottoir: 2.6, platten: 1.2, balkon: 1.2, fliese: 0.6, storen: 0.16,
  pv: 1.0, hecke: 1.1, nachbar: 3.0
};
/* Dateien in assets/3d: [Farbe, Normalen, Farbton nach dem Laden] */
const BILD = {
  putz: ['putz.webp', 'putz_n.webp'], decke: ['putz.webp', 'putz_n.webp'], sockel: ['putz.webp', 'putz_n.webp'],
  kern: ['putz.webp'], innen: ['putz.webp'], beton: ['putz.webp', 'putz_n.webp'], treppe: ['putz.webp'],
  boden: ['parkett.webp', null, '#ffffff'], holz: ['parkett.webp', null, '#d6c2a8'], tisch: ['parkett.webp', null, '#f3e7d8'],
  kies: ['kies.webp', 'kies_n.webp', '#ffffff'], rasen: ['rasen.webp', 'rasen_n.webp', '#ffffff'], asphalt: ['asphalt.webp'],
  weg: ['pflaster.webp', 'pflaster_n.webp', '#ffffff'], trottoir: ['pflaster.webp', 'pflaster_n.webp', '#f6f4f0']
};
const NORMAL = { putz: 2.2, decke: 2.2, sockel: 2, beton: 1.6, kies: 1, rasen: 0.8, weg: 1, trottoir: 1 };
const EIGENE_UV = new Set(['laub']);

function klemme(v, a, b) { return v < a ? a : v > b ? b : v; }
function weich(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
function zufall(s) { const x = Math.sin(s * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }
function winkel(a) { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; }

/* Texturkoordinaten aus der Lage im Raum (Meter / Kachelgrösse), pro Dreieck nach der Hauptrichtung */
function weltUV(g, s) {
  const p = g.attributes.position.array, n = p.length / 3;
  const uv = new Float32Array(n * 2);
  for (let i = 0; i + 2 < n; i += 3) {
    const a = i * 3;
    const bx = p[a + 3] - p[a], by = p[a + 4] - p[a + 1], bz = p[a + 5] - p[a + 2];
    const cx = p[a + 6] - p[a], cy = p[a + 7] - p[a + 1], cz = p[a + 8] - p[a + 2];
    const nx = Math.abs(by * cz - bz * cy), ny = Math.abs(bz * cx - bx * cz), nz = Math.abs(bx * cy - by * cx);
    for (let j = 0; j < 3; j++) {
      const q = (i + j) * 3, x = p[q], y = p[q + 1], z = p[q + 2];
      let u, v;
      if (ny >= nx && ny >= nz) { u = x; v = z; } else if (nx >= nz) { u = z; v = y; } else { u = x; v = y; }
      uv[(i + j) * 2] = u / s;
      uv[(i + j) * 2 + 1] = v / s;
    }
  }
  g.setAttribute('uv', new Float32BufferAttribute(uv, 2));
}

/* Sammelt Teile pro Material und fügt sie zu einem Mesh zusammen (wenig Draw Calls) */
class Teile {
  constructor() { this.m = new Map(); }
  box(k, x0, y0, z0, x1, y1, z1) {
    const w = Math.abs(x1 - x0), h = Math.abs(y1 - y0), t = Math.abs(z1 - z0);
    if (w < 0.005 || h < 0.005 || t < 0.005) return;
    const g = new BoxGeometry(w, h, t);
    g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    this.add(k, g);
  }
  /* weicher Quader (Polster, Kissen, Matratzen) */
  rbox(k, x0, y0, z0, x1, y1, z1, r = 0.05) {
    const w = Math.abs(x1 - x0), h = Math.abs(y1 - y0), t = Math.abs(z1 - z0);
    const rr = Math.min(r, w / 2 - 0.002, h / 2 - 0.002, t / 2 - 0.002);
    if (rr < 0.004) { this.box(k, x0, y0, z0, x1, y1, z1); return; }
    const g = new RoundedBoxGeometry(w, h, t, 1, rr);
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
    if (!g) return null;
    if (!EIGENE_UV.has(k)) weltUV(g, KACHEL[k] || 1);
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

/* ---------- Muster, selbst gezeichnet ---------- */
const musterCache = new Map();
function canvasBild(name, gr, malen, farbig = true) {
  if (musterCache.has(name)) return musterCache.get(name);
  const c = document.createElement('canvas');
  c.width = c.height = gr;
  malen(c.getContext('2d'), gr);
  const t = new CanvasTexture(c);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.colorSpace = farbig ? SRGBColorSpace : NoColorSpace;
  t.anisotropy = 4;
  musterCache.set(name, t);
  return t;
}
function kachelBild(name, nx, ny, hell, fuge) {
  return canvasBild(name, 256, (g, s) => {
    g.fillStyle = fuge;
    g.fillRect(0, 0, s, s);
    const w = s / nx, h = s / ny;
    for (let i = 0; i < nx; i++) {
      for (let j = 0; j < ny; j++) {
        const v = hell + Math.round((zufall(i * 7 + j * 13 + nx + hell) - 0.5) * 7);
        g.fillStyle = 'rgb(' + v + ',' + v + ',' + (v - 1) + ')';
        g.fillRect(i * w + 1.5, j * h + 1.5, w - 3, h - 3);
      }
    }
    for (let i = 0; i < 1400; i++) {
      g.fillStyle = 'rgba(0,0,0,' + (0.02 + zufall(i) * 0.03).toFixed(3) + ')';
      g.fillRect(zufall(i * 3.3) * s, zufall(i * 5.1) * s, 1.5, 1.5);
    }
  });
}
function lamellenBild() {
  return canvasBild('storen', 64, (g, s) => {
    for (let i = 0; i < 2; i++) {
      const y0 = (i * s) / 2, h = s / 2;
      const gr = g.createLinearGradient(0, y0, 0, y0 + h);
      gr.addColorStop(0, '#ffffff');
      gr.addColorStop(0.5, '#e6e6e6');
      gr.addColorStop(0.9, '#bdbdbd');
      gr.addColorStop(1, '#7a7a7a');
      g.fillStyle = gr;
      g.fillRect(0, y0, s, h);
    }
  });
}
function zellenBild() {
  return canvasBild('pv', 256, (g, s) => {
    g.fillStyle = '#c3c8cc';
    g.fillRect(0, 0, s, s);
    const nx = 6, ny = 6, w = s / nx, h = s / ny;
    for (let i = 0; i < nx; i++) {
      for (let j = 0; j < ny; j++) {
        g.fillStyle = (i + j) % 2 ? '#1c2838' : '#1f2c3e';
        g.fillRect(i * w + 1.2, j * h + 1.2, w - 2.4, h - 2.4);
      }
    }
  });
}
function blaetter(g, s, n, lmin, lmax, satz, ox = 0, oy = 0, feld = s, rund = false) {
  for (let i = 0; i < n; i++) {
    let x, y;
    if (rund) {
      const a = zufall(satz * 91 + i * 1.7) * Math.PI * 2, r = Math.sqrt(zufall(satz * 37 + i * 2.9)) * feld * 0.43;
      x = ox + feld / 2 + Math.cos(a) * r;
      y = oy + feld / 2 + Math.sin(a) * r * 0.92;
    } else {
      x = ox + zufall(satz * 11 + i * 1.3) * feld;
      y = oy + zufall(satz * 17 + i * 2.1) * feld;
    }
    const dunkel = i < n * 0.45;
    const hue = 86 + zufall(i * 3.1 + satz) * 28;
    const sat = 28 + zufall(i * 5.3 + satz) * 24;
    const lum = (dunkel ? 22 : 33) + zufall(i * 7.7 + satz) * (dunkel ? 12 : 24);
    const l = lmin + zufall(i * 2.2 + satz) * (lmax - lmin);
    g.fillStyle = 'hsl(' + hue.toFixed(0) + ',' + sat.toFixed(0) + '%,' + lum.toFixed(0) + '%)';
    const zeichne = (px, py) => {
      g.beginPath();
      g.ellipse(px, py, l, l * (0.42 + zufall(i + 9) * 0.16), zufall(i + 3) * Math.PI, 0, Math.PI * 2);
      g.fill();
    };
    zeichne(x, y);
    if (!rund) {
      if (x < lmax) zeichne(x + s, y);
      if (x > s - lmax) zeichne(x - s, y);
      if (y < lmax) zeichne(x, y + s);
      if (y > s - lmax) zeichne(x, y - s);
    }
  }
}
function laubBild() {
  return canvasBild('laub', 512, (g, s) => {
    const h = s / 2;
    for (let c = 0; c < 4; c++) {
      const ox = (c % 2) * h, oy = Math.floor(c / 2) * h;
      g.save();
      g.beginPath();
      g.rect(ox, oy, h, h);
      g.clip();
      g.strokeStyle = 'rgba(92,74,56,0.9)';
      g.lineWidth = 2.2;
      for (let z = 0; z < 5; z++) {
        const a = zufall(c * 13 + z) * Math.PI * 2;
        g.beginPath();
        g.moveTo(ox + h / 2, oy + h / 2);
        g.lineTo(ox + h / 2 + Math.cos(a) * h * 0.36, oy + h / 2 + Math.sin(a) * h * 0.36);
        g.stroke();
      }
      blaetter(g, s, 300, 6.5, 12.5, c + 1, ox, oy, h, true);
      g.restore();
    }
  });
}
function heckenBild() {
  return canvasBild('hecke', 256, (g, s) => {
    g.fillStyle = '#4f6e3f';
    g.fillRect(0, 0, s, s);
    blaetter(g, s, 1100, 4, 8.5, 7);
  });
}
function fassadenBild() {
  return canvasBild('nachbar', 256, (g, s) => {
    g.fillStyle = '#f6f4f0';
    g.fillRect(0, 0, s, s);
    const m = s / 3;
    const x0 = 0.85 * m, w = 1.3 * m, y1 = s - 0.9 * m, h = 1.45 * m;
    g.fillStyle = '#cfccc5';
    g.fillRect(x0 - 3, y1 - h - 3, w + 6, h + 9);
    g.fillStyle = '#7d8a92';
    g.fillRect(x0, y1 - h, w, h);
    g.fillStyle = 'rgba(255,255,255,0.22)';
    g.fillRect(x0, y1 - h, w * 0.42, h);
    g.fillStyle = '#b9b6ae';
    g.fillRect(x0, y1 - h, w, h * 0.22);
  });
}
function verlaufBild() {
  if (musterCache.has('verlauf')) return musterCache.get('verlauf');
  const c = document.createElement('canvas');
  c.width = 4;
  c.height = 256;
  const g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 0, 256);
  gr.addColorStop(0, '#d2e0eb');
  gr.addColorStop(0.55, '#e5ecef');
  gr.addColorStop(1, '#f1f2ef');
  g.fillStyle = gr;
  g.fillRect(0, 0, 4, 256);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  musterCache.set('verlauf', t);
  return t;
}
const MUSTER = {
  balkon: () => kachelBild('k60', 2, 2, 238, '#c9c6c0'),
  platten: () => kachelBild('k60b', 2, 2, 236, '#c4c0b8'),
  fliese: () => kachelBild('k30', 2, 2, 244, '#d2d0cb'),
  storen: lamellenBild, pv: zellenBild, hecke: heckenBild, nachbar: fassadenBild
};

function neuerStoff(k) {
  const o = { color: FARBEN[k] || '#ffffff', roughness: 0.9, metalness: 0 };
  if (k === 'glas') Object.assign(o, { roughness: 0.03, metalness: 0.05, transparent: true, opacity: 0.55, depthWrite: false, envMapIntensity: 2.6 });
  if (k === 'gelaender') Object.assign(o, { roughness: 0.04, metalness: 0.05, transparent: true, opacity: 0.26, depthWrite: false, envMapIntensity: 2.2 });
  if (k === 'rahmen' || k === 'lift') Object.assign(o, { roughness: 0.45, metalness: 0.3 });
  if (k === 'handlauf' || k === 'metall' || k === 'blech') Object.assign(o, { roughness: 0.38, metalness: 0.75 });
  if (k === 'storen') Object.assign(o, { roughness: 0.55, metalness: 0.3 });
  if (k === 'pv') Object.assign(o, { roughness: 0.18, metalness: 0.35, envMapIntensity: 1.6 });
  if (k === 'boden') Object.assign(o, { roughness: 0.62, envMapIntensity: 0.7 });
  if (k === 'tisch') o.roughness = 0.6;
  if (k === 'abdeck' || k === 'herd') o.roughness = 0.3;
  if (k === 'wanne' || k === 'fliese' || k === 'bad') o.roughness = 0.3;
  if (k === 'laub') Object.assign(o, { roughness: 0.85, alphaTest: 0.5, side: DoubleSide, vertexColors: true, map: laubBild() });
  if (MUSTER[k]) o.map = MUSTER[k]();
  const m = new MeshStandardMaterial(o);
  m.userData.basis = o.opacity == null ? 1 : o.opacity;
  m.userData.glas = !!o.transparent;
  return m;
}

/* Wand mit Fenstern. achse 'x': Wand entlang x bei z = c; achse 'z': entlang z bei x = c.
   fenster: [[mitte, breite, brüstung?, sturz?, ohneStoren?], ...], aussen: +1/-1 = Seite der Fassade */
function wand(t, achse, a, b, c, dicke, fenster, brust, sturz, aussen) {
  const d = dicke / 2;
  const seg = (u0, u1, y0, y1) => {
    if (u1 - u0 < 0.01) return;
    if (achse === 'x') t.box('putz', u0, y0, c - d, u1, y1, c + d);
    else t.box('putz', c - d, y0, u0, c + d, y1, u1);
  };
  let p = a;
  for (const [m, w, eb, es, ohne] of fenster) {
    const f0 = Math.max(a, m - w / 2), f1 = Math.min(b, m + w / 2);
    const u = eb == null ? brust : eb, o = es == null ? sturz : es;
    if (f1 - f0 < 0.3) continue;
    seg(p, f0, 0, LICHT);
    if (u > 0) seg(f0, f1, 0, u);
    if (o < LICHT) seg(f0, f1, o, LICHT);
    fensterGlas(t, achse, f0, f1, c, u, o, aussen, dicke, !!ohne);
    p = f1;
  }
  seg(p, b, 0, LICHT);
}
/* Fenster etwas nach innen gesetzt (tiefe Leibung), Alu-Fensterbank, Lamellenstoren */
function fensterGlas(t, achse, f0, f1, c, y0, y1, aussen, dicke, ohneStoren) {
  const r = 0.07, cf = c - aussen * 0.05, fassade = dicke / 2 + 0.05;
  const q = (k, u0, u1, v0, v1, w0, w1) => {
    const z0 = cf + aussen * w0, z1 = cf + aussen * w1;
    if (achse === 'x') t.box(k, u0, v0, Math.min(z0, z1), u1, v1, Math.max(z0, z1));
    else t.box(k, Math.min(z0, z1), v0, u0, Math.max(z0, z1), v1, u1);
  };
  q('glas', f0 + r, f1 - r, y0 + r, y1 - r, -0.012, 0.012);
  q('rahmen', f0, f1, y0, y0 + r, -0.035, 0.035);
  q('rahmen', f0, f1, y1 - r, y1, -0.035, 0.035);
  q('rahmen', f0, f0 + r, y0, y1, -0.035, 0.035);
  q('rahmen', f1 - r, f1, y0, y1, -0.035, 0.035);
  if (f1 - f0 > 1.9) { const m = (f0 + f1) / 2; q('rahmen', m - 0.04, m + 0.04, y0, y1, -0.03, 0.03); }
  if (y0 > 0.05) q('blech', f0 - 0.03, f1 + 0.03, y0 - 0.035, y0 + 0.004, 0.035, fassade + 0.045);
  if (ohneStoren) return;
  const s = zufall(f0 * 3.1 + c * 7.7 + y1 * 1.3 + aussen);
  const unten = s < 0.52 ? 0 : s < 0.74 ? 0.42 : s < 0.9 ? 0.72 : 1;
  const sy0 = y1 - Math.max(0.09, (y1 - y0) * unten);
  q('storen', f0 + 0.035, f1 - 0.035, sy0, y1, 0.06, 0.11);
  if (unten > 0) {
    q('blech', f0 + 0.035, f1 - 0.035, sy0 - 0.025, sy0, 0.055, 0.115);
    q('blech', f0 + 0.004, f0 + 0.032, y0, y1, 0.05, 0.12);
    q('blech', f1 - 0.032, f1 - 0.004, y0, y1, 0.05, 0.12);
  }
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

/* ---------- Pflanzen und Bäume aus Laubkarten ---------- */
const vT = new Vector3();
function laubKarte(t, cx, cy, cz, px, py, pz, gr, seed, zelle) {
  let g = new PlaneGeometry(gr, gr);
  const uv = g.attributes.uv;
  const ox = (zelle % 2) * 0.5, oy = Math.floor(zelle / 2) * 0.5;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, ox + uv.getX(i) * 0.5, oy + uv.getY(i) * 0.5);
  g.rotateZ(zufall(seed) * Math.PI * 2);
  g.rotateX((zufall(seed + 1) - 0.5) * 2.4);
  g.rotateY(zufall(seed + 2) * Math.PI * 2);
  g.translate(px, py, pz);
  const ni = g.toNonIndexed();
  g.dispose();
  g = ni;
  const pos = g.attributes.position, nor = g.attributes.normal;
  const col = new Float32Array(pos.count * 3);
  const hell = 0.78 + zufall(seed + 3) * 0.34, warm = zufall(seed + 4) * 0.08;
  for (let i = 0; i < pos.count; i++) {
    vT.set(pos.getX(i) - cx, (pos.getY(i) - cy) * 0.8 + 0.25, pos.getZ(i) - cz).normalize();
    nor.setXYZ(i, vT.x, vT.y, vT.z);
    const o = 0.82 + 0.18 * klemme((pos.getY(i) - cy) * 0.3 + 0.6, 0, 1);
    col[i * 3] = hell * (1 + warm) * o;
    col[i * 3 + 1] = hell * o;
    col[i * 3 + 2] = hell * (0.9 - warm) * o;
  }
  g.setAttribute('color', new Float32BufferAttribute(col, 3));
  t.add('laub', g);
}
function baum(t, x, z, s, seed) {
  const hS = 3.1 * s;
  t.add('stamm', new CylinderGeometry(0.11 * s, 0.19 * s, hS, 8).translate(x, hS / 2, z));
  for (let i = 0; i < 4; i++) {
    const l = 1.8 * s, g = new CylinderGeometry(0.045 * s, 0.085 * s, l, 6);
    g.translate(0, l / 2, 0);
    g.rotateZ(0.5 + zufall(seed + i) * 0.35);
    g.rotateY(zufall(seed + i * 2.3) * Math.PI * 2);
    g.translate(x, hS * (0.6 + i * 0.08), z);
    t.add('stamm', g);
  }
  const cy = hS + 1.45 * s, rx = 2.25 * s, ry = 2.0 * s;
  const nK = Math.round(66 * s * s + 22);
  for (let i = 0; i < nK; i++) {
    const sd = seed * 31.7 + i * 7.3;
    const th = zufall(sd) * Math.PI * 2, ph = Math.acos(2 * zufall(sd + 1) - 1), r = 0.42 + 0.58 * Math.cbrt(zufall(sd + 2));
    laubKarte(t, x, cy, z, x + rx * r * Math.sin(ph) * Math.cos(th), cy + ry * r * Math.cos(ph), z + rx * r * Math.sin(ph) * Math.sin(th),
      (1.15 + zufall(sd + 3) * 0.75) * s, sd, i % 4);
  }
}
function pflanze(t, x, z, s = 1) {
  t.add('topf', new CylinderGeometry(0.2 * s, 0.16 * s, 0.38 * s, 14).translate(x, 0.19 * s, z));
  const cy = 0.76 * s;
  for (let i = 0; i < 10; i++) {
    const sd = x * 13.1 + z * 7.7 + i * 3.3;
    const th = zufall(sd) * Math.PI * 2, r = 0.2 * s * Math.sqrt(zufall(sd + 1));
    laubKarte(t, x, cy, z, x + Math.cos(th) * r, cy + (zufall(sd + 2) - 0.3) * 0.4 * s, z + Math.sin(th) * r,
      (0.46 + zufall(sd + 3) * 0.26) * s, sd, i % 4);
  }
}

/* ---------- Auto: Karosserie, Kabine aus Glas, Dach, Räder ---------- */
function auto(farbe) {
  const g = new Group();
  const lack = new MeshPhysicalMaterial({ color: farbe, metalness: 0.5, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.07 });
  const scheibe = new MeshStandardMaterial({ color: '#27313a', metalness: 0.6, roughness: 0.08, envMapIntensity: 1.6 });
  const gummi = new MeshStandardMaterial({ color: '#222426', roughness: 0.9 });
  const felge = new MeshStandardMaterial({ color: '#c6c9cc', metalness: 0.85, roughness: 0.3 });
  const rot = new MeshStandardMaterial({ color: '#9b1c1c', emissive: '#3a0606', roughness: 0.4 });
  const weiss = new MeshStandardMaterial({ color: '#f4f4f2', emissive: '#262624', roughness: 0.3 });
  const ext = (pts, tiefe, fase) => {
    const sh = new Shape();
    sh.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) sh.lineTo(pts[i][0], pts[i][1]);
    const geo = new ExtrudeGeometry(sh, { depth: tiefe, bevelEnabled: fase > 0, bevelThickness: fase, bevelSize: fase, bevelSegments: 2, curveSegments: 4 });
    geo.translate(0, 0, -tiefe / 2);
    return geo;
  };
  const teil = (geo, mat) => { const me = new Mesh(geo, mat); me.castShadow = true; me.receiveShadow = true; g.add(me); return me; };
  teil(ext([[-2.2, 0.3], [2.16, 0.3], [2.24, 0.52], [2.18, 0.8], [1.9, 0.9], [1.05, 0.97], [-1.6, 0.99], [-2.12, 0.95], [-2.24, 0.74]], 1.62, 0.09), lack);
  teil(ext([[-1.6, 0.95], [1.05, 0.95], [0.6, 1.35], [-1.05, 1.39], [-1.48, 1.07]], 1.52, 0.05), scheibe);
  teil(ext([[-1.0, 1.36], [0.58, 1.33], [0.5, 1.42], [-0.95, 1.44]], 1.44, 0.03), lack);
  [[-1.38, -0.8], [-1.38, 0.8], [1.38, -0.8], [1.38, 0.8]].forEach(([a, b]) => {
    teil(new CylinderGeometry(0.33, 0.33, 0.24, 18).rotateX(Math.PI / 2).translate(a, 0.33, b), gummi);
    teil(new CylinderGeometry(0.2, 0.2, 0.25, 12).rotateX(Math.PI / 2).translate(a, 0.33, b), felge);
  });
  [-0.62, 0.62].forEach((b) => {
    teil(new BoxGeometry(0.06, 0.1, 0.36).translate(2.22, 0.72, b), weiss);
    teil(new BoxGeometry(0.06, 0.1, 0.4).translate(-2.25, 0.8, b), rot);
  });
  return g;
}

function start(box, d, opt = {}) {
  const reduziert = !!opt.reduziert;
  let renderer;
  try {
    renderer = new WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
  } catch (e) {
    return null;
  }
  const B = klemme(+d.B || 26, 12, 60), T = klemme(+d.T || 13, 9, 30);
  const n = klemme(d.namen ? d.namen.length : 1, 1, 12);
  const attika = !!d.attika && n > 1;
  const whg = (d.whg || []).map((w, i) => ({ i, nr: String(w.nr || ''), g: klemme(w.g | 0, 0, n - 1), fl: +w.fl > 0 ? +w.fl : 0 }));
  const farbe = new Color(opt.farbe || '#b08a4e');
  const klein = Math.min(window.innerWidth, window.innerHeight) < 700;
  const basis = typeof opt.basis === 'string' ? opt.basis : '';

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, klein ? 1.75 : 2));
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = NeutralToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  const cv = renderer.domElement;
  cv.className = 'h3d__cv';
  cv.setAttribute('aria-hidden', 'true');
  box.appendChild(cv);

  const scene = new Scene();
  scene.background = verlaufBild();
  scene.fog = new Fog('#edf0ef', 70, 260);
  const pmrem = new PMREMGenerator(renderer);
  const raum = new RoomEnvironment();
  let env = pmrem.fromScene(raum, 0.04);
  scene.environment = env.texture;
  scene.environmentIntensity = 0.32;
  pmrem.dispose();
  raum.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });

  scene.add(new HemisphereLight('#eef3f8', '#d2c9b9', 0.6));
  const sonne = new DirectionalLight('#fff1dc', 2.6);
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

  /* Weiche Schatten in Ecken und unter Möbeln (Ambient Occlusion) */
  let composer = null, aoPass = null;
  if (opt.ao !== false) {
    try {
      composer = new EffectComposer(renderer);
      aoPass = new N8AOPass(scene, cam, 1, 1);
      const c = aoPass.configuration;
      c.gammaCorrection = false;
      c.aoRadius = 0.9;
      c.distanceFalloff = 1.0;
      c.intensity = 2.2;
      c.transparencyAware = false;
      c.halfRes = klein;
      aoPass.setQualityMode(klein ? 'Low' : 'Medium');
      composer.addPass(aoPass);
      composer.addPass(new SMAAPass());
      composer.addPass(new OutputPass());
    } catch (e) {
      composer = null;
      aoPass = null;
    }
  }

  /* Texturen kommen nach, das Haus ist sofort da */
  const lader = new TextureLoader();
  const bilder = new Map();
  const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  let geladen = 0;
  function holeBild(datei, farbig, fn) {
    let e = bilder.get(datei);
    if (!e) {
      e = { t: null, warte: [] };
      bilder.set(datei, e);
      lader.load(basis + datei, (t) => {
        if (aus) { t.dispose(); return; }
        t.wrapS = t.wrapT = RepeatWrapping;
        t.colorSpace = farbig ? SRGBColorSpace : NoColorSpace;
        t.anisotropy = aniso;
        e.t = t;
        geladen++;
        const w = e.warte;
        e.warte = null;
        w.forEach((f) => f(t));
        kick(true);
      }, undefined, () => { e.warte = null; });
    }
    if (e.t) fn(e.t); else if (e.warte) e.warte.push(fn);
  }
  function stoff(k) {
    const m = neuerStoff(k);
    const b = BILD[k];
    if (b && basis) {
      holeBild(b[0], true, (t) => { m.map = t; if (b[2]) m.color.set(b[2]); m.needsUpdate = true; });
      if (b[1]) holeBild(b[1], false, (t) => { m.normalMap = t; const s = NORMAL[k] || 1; m.normalScale.set(s, s); m.needsUpdate = true; });
    }
    return m;
  }
  if (basis) {
    lader.load(basis + 'himmel.jpg', (t) => {
      if (aus) { t.dispose(); return; }
      t.mapping = EquirectangularReflectionMapping;
      t.colorSpace = SRGBColorSpace;
      const pm = new PMREMGenerator(renderer);
      const rt = pm.fromEquirectangular(t);
      pm.dispose();
      t.dispose();
      env.dispose();
      env = rt;
      scene.environment = rt.texture;
      scene.environmentIntensity = 0.85;
      geladen++;
      kick(true);
    });
  }

  /* Lage des Treppenhauses: Mitte der Nordfassade */
  const kx0 = -KERN_B / 2, kx1 = KERN_B / 2, kz0 = -T / 2, kz1 = -T / 2 + KERN_T;

  /* ---------- Umgebung (bleibt immer stehen) ---------- */
  const umgebung = new Group();
  scene.add(umgebung);
  (function bauUmgebung() {
    const t = new Teile();
    const boden = new Mesh(new PlaneGeometry(900, 900), new MeshStandardMaterial({ color: '#e9e6df', roughness: 0.96 }));
    boden.rotation.x = -Math.PI / 2;
    boden.receiveShadow = true;
    umgebung.add(boden);
    const zS = -T / 2 - STRASSE_Z;
    /* Parzelle mit Rasen, Weg zum Eingang, Kiesstreifen ums Haus, Sitzplätze */
    t.box('rasen', -B / 2 - 11, 0, zS + 6.2, B / 2 + 11, 0.03, T / 2 + 13);
    t.box('weg', -1.3, 0, zS + 4.6, 1.3, 0.045, -T / 2 - 0.6);
    t.box('kies', -B / 2 - 0.65, 0, -T / 2 - 0.65, B / 2 + 0.65, 0.04, T / 2 + 0.65);
    t.box('weg', -B / 2 - 11, 0, zS + 5.9, -B / 2 - 3, 0.045, zS + 12);  // Parkplätze
    for (let i = 0; i <= 4; i++) t.box('markierung', -B / 2 - 11 + i * 2, 0.045, zS + 6.2, -B / 2 - 10.9 + i * 2, 0.05, zS + 11.2);
    /* Hecken an der Grenze */
    t.box('hecke', -B / 2 - 11, 0, T / 2 + 12.1, B / 2 + 11, 1.05, T / 2 + 13);
    t.box('hecke', -B / 2 - 11.9, 0, zS + 6.2, -B / 2 - 11, 1.05, T / 2 + 13);
    t.box('hecke', B / 2 + 11, 0, zS + 6.2, B / 2 + 11.9, 1.05, T / 2 + 13);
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
    baeume.forEach(([x, z, s], i) => baum(t, x, z, s, i * 17.3 + 5));
    /* Gartensitzplätze vor dem Erdgeschoss */
    const eg = whg.filter((w) => w.g === 0);
    const grenzen = aufteilen(eg, -B / 2, B / 2);
    eg.forEach((w, k) => {
      const x0 = grenzen[k] + 0.5, x1 = grenzen[k + 1] - 0.5;
      t.box('platten', x0, 0, T / 2, x1, 0.06, T / 2 + 3.2);
      if (k > 0) t.box('hecke', grenzen[k] - 0.3, 0, T / 2, grenzen[k] + 0.3, 1.15, T / 2 + 3.6);
      pflanze(t, x1 - 0.5, T / 2 + 2.7, 1.1);
    });
    t.alle(umgebung, stoff, ['rasen', 'weg', 'platten', 'asphalt', 'markierung', 'trottoir', 'rand', 'kies']);
    /* weicher Schatten unter dem Haus */
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d');
    const grad = g.createRadialGradient(64, 64, 10, 64, 64, 64);
    grad.addColorStop(0, 'rgba(60,55,45,0.3)');
    grad.addColorStop(0.55, 'rgba(60,55,45,0.14)');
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
    const farben = ['#f1f1ef', '#b9bec2', '#2f415a', '#d8cdb8', '#7d2a2a'];
    const plaetze = [[-B / 2 - 10, zS + 8.7, 'p'], [-B / 2 - 6, zS + 8.7, 'p'], [-24, zS + 1.8, 'f', 1], [30, zS - 1.8, 'f', -1], [-70, zS + 1.8, 'f', 1]];
    plaetze.forEach(([x, z, art, dir], i) => {
      const g = auto(farben[i % farben.length]);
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
  const holeStoffe = (liste) => (k) => { const m = stoff(k); liste.push(m); return m; };

  for (let gi = 0; gi < n; gi++) {
    const istAttika = attika && gi === n - 1;
    const ex = istAttika ? Math.min(2.4, B * 0.1) : 0, ez = istAttika ? Math.min(3.4, T * 0.28) : 0;
    const fx0 = -B / 2 + ex, fx1 = B / 2 - ex, fz0 = -T / 2, fz1 = T / 2 - ez;
    const grp = new Group();
    grp.position.y = gi * H;
    const stoffe = [];
    const wt = new Teile(), it = new Teile(), at = new Teile();
    /* Decke, bündig mit der Fassade; beim Erdgeschoss der dunklere Sockel */
    if (gi === 0) at.box('sockel', -B / 2 - 0.02, 0, -T / 2 - 0.02, B / 2 + 0.02, DECKE, T / 2 + 0.02);
    else at.box('decke', -B / 2, 0, -T / 2, B / 2, DECKE, T / 2);
    /* Aussenwände */
    const t = WAND / 2;
    wand(wt, 'x', fx0, fx1, fz1 - t, WAND, raster(fx0 + 0.6, fx1 - 0.6, 3.25, 2.3), 0, 2.36, 1);
    const nord = raster(fx0 + 0.6, fx1 - 0.6, 3.25, 1.3).filter(([m]) => m < kx0 - 0.2 || m > kx1 + 0.2);
    nord.push(gi === 0 ? [0, 1.7, 0, 2.4, true] : [0, 1.0, 0.6, 2.4, true]);
    nord.sort((a, b) => a[0] - b[0]);
    wand(wt, 'x', fx0, fx1, fz0 + t, WAND, nord, 0.9, 2.28, -1);
    wand(wt, 'z', fz0 + WAND, fz1 - WAND, fx0 + t, WAND, raster(fz0 + 0.8, fz1 - 0.8, 3.4, 1.25), 0.9, 2.28, -1);
    wand(wt, 'z', fz0 + WAND, fz1 - WAND, fx1 - t, WAND, raster(fz0 + 0.8, fz1 - 0.8, 3.4, 1.25), 0.9, 2.28, 1);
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
      /* Vordach über dem Eingang, Briefkästen daneben */
      at.box('beton', -1.8, DECKE + 2.48, -T / 2 - 1.6, 1.8, DECKE + 2.66, -T / 2);
      at.box('blech', -1.82, DECKE + 2.64, -T / 2 - 1.62, 1.82, DECKE + 2.68, -T / 2);
      at.box('rahmen', 1.25, DECKE + 0.95, -T / 2 - 0.14, 2.25, DECKE + 1.65, -T / 2);
    }
    /* Fallrohre an den Ecken der Gartenseite */
    if (!istAttika) [-B / 2 + 0.22, B / 2 - 0.22].forEach((x) => at.add('rahmen', new CylinderGeometry(0.05, 0.05, H, 10).translate(x, H / 2, T / 2 + 0.07)));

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
      segs.forEach(([s0, s1]) => {
        if (s1 - s0 < 2.2) return;
        zone.push([s0, fz0 + WAND, s1, kz1]);
        const zimmer = s1 - s0 > 6.4 ? [[s0, (s0 + s1) / 2], [(s0 + s1) / 2, s1]] : [[s0, s1]];
        if (zimmer.length > 1) innenZ(wt, fz0 + WAND, kz1, (s0 + s1) / 2);
        zimmer.forEach(([r0, r1], ri) => {
          const rw = r1 - r0;
          /* Bad an der Seite zum Treppenhaus: Wanne, Waschtisch, WC */
          const nahKern = Math.abs(r1 - kx0) < 0.5 || Math.abs(r0 - kx1) < 0.5 || (segs.length === 1 && ri === zimmer.length - 1);
          if (!badGesetzt && nahKern && rw > 4.2) {
            badGesetzt = true;
            const bx0 = Math.abs(r0 - kx1) < 0.5 ? r0 : r1 - 2.2, bx1 = bx0 + 2.2, bz0 = kz1 - 2.3, bz1 = kz1;
            innenZ(wt, bz0, bz1, bx0 === r0 ? bx1 : bx0);
            innenX(wt, bx0, bx1, bz0, [[bx0 + 0.6, bx0 + 1.4]]);
            it.box('fliese', bx0 + 0.06, 0, bz0 + 0.06, bx1 - 0.06, 0.03, bz1 - 0.06);
            it.rbox('wanne', bx0 + 0.14, 0, bz1 - 0.86, bx1 - 0.32, 0.56, bz1 - 0.1, 0.06);
            it.box('bad', bx0 + 0.24, 0.42, bz1 - 0.76, bx1 - 0.42, 0.565, bz1 - 0.2);
            it.box('tisch', bx1 - 0.62, 0.5, bz0 + 0.12, bx1 - 0.1, 0.8, bz0 + 0.95);
            it.rbox('wanne', bx1 - 0.56, 0.8, bz0 + 0.24, bx1 - 0.16, 0.88, bz0 + 0.82, 0.035);
            it.rbox('wanne', bx0 + 0.18, 0.3, bz0 + 0.12, bx0 + 0.54, 0.42, bz0 + 0.64, 0.08);
          }
          /* Schlafzimmer: Bett mit Kopfteil, Kissen und Überwurf */
          const bb = rw > 3.3 ? 1.6 : 0.95, bm = (r0 + r1) / 2;
          const z0 = fz0 + WAND + 0.08;
          it.rbox('bettgestell', bm - bb / 2 - 0.05, 0, z0 + 0.06, bm + bb / 2 + 0.05, 0.3, z0 + 2.12, 0.03);
          it.rbox('bettgestell', bm - bb / 2 - 0.05, 0, z0, bm + bb / 2 + 0.05, 0.95, z0 + 0.09, 0.03);
          it.rbox('bett', bm - bb / 2, 0.28, z0 + 0.12, bm + bb / 2, 0.52, z0 + 2.06, 0.07);
          if (bb > 1.2) {
            it.rbox('kissen', bm - bb / 2 + 0.08, 0.5, z0 + 0.16, bm - 0.04, 0.63, z0 + 0.6, 0.06);
            it.rbox('kissen', bm + 0.04, 0.5, z0 + 0.16, bm + bb / 2 - 0.08, 0.63, z0 + 0.6, 0.06);
          } else it.rbox('kissen', bm - bb / 2 + 0.08, 0.5, z0 + 0.16, bm + bb / 2 - 0.08, 0.63, z0 + 0.6, 0.06);
          it.rbox('akzent', bm - bb / 2 - 0.01, 0.5, z0 + 1.45, bm + bb / 2 + 0.01, 0.545, z0 + 1.95, 0.02);
          if (rw > bb + 1.3) [-1, 1].forEach((sg) => { const nx = bm + sg * (bb / 2 + 0.33); it.box('tisch', nx - 0.22, 0, z0 + 0.08, nx + 0.22, 0.45, z0 + 0.46); });
          it.box('teppich', bm - bb / 2 - 0.4, 0, z0 + 1.2, bm + bb / 2 + 0.4, 0.012, z0 + 2.7);
          luecken.push([bm - 0.45 + (ri ? 0.6 : -0.6), bm + 0.45 + (ri ? 0.6 : -0.6)]);
        });
      });
      innenX(wt, ix0, ix1, kz1, luecken);
      /* Boden */
      zone.forEach(([a0, b0, a1, b1]) => it.box('boden', a0, 0, b0, a1, 0.02, b1));
      /* Küche: Unterschränke, Abdeckung, Kochfeld, Spüle */
      const fw = ix1 - ix0, fd = zf1 - zf0, eng = fw < 5.6;
      const kl = Math.min(3.8, fw - 1.4);
      if (kl > 1.2) {
        const k0 = ix0 + 0.5, k1 = k0 + kl;
        it.box('kueche', k0, 0.08, zf0 + 0.05, k1, 0.86, zf0 + 0.66);
        it.box('rahmen', k0 + 0.03, 0, zf0 + 0.08, k1 - 0.03, 0.08, zf0 + 0.6);
        it.box('abdeck', k0 - 0.02, 0.86, zf0 + 0.03, k1 + 0.02, 0.9, zf0 + 0.68);
        it.box('herd', k0 + kl * 0.6, 0.9, zf0 + 0.12, k0 + kl * 0.6 + 0.58, 0.906, zf0 + 0.6);
        it.box('metall', k0 + kl * 0.15, 0.9, zf0 + 0.15, k0 + kl * 0.15 + 0.5, 0.905, zf0 + 0.55);
      }
      /* Esstisch aus Eiche, vier Stühle */
      const tx = ix0 + fw * (eng ? 0.5 : 0.33), tz = zf0 + fd * 0.4;
      it.box('tisch', tx - 0.9, 0.72, tz - 0.47, tx + 0.9, 0.76, tz + 0.47);
      [[-0.82, -0.39], [0.82, -0.39], [-0.82, 0.39], [0.82, 0.39]].forEach(([a, b]) => it.box('rahmen', tx + a - 0.025, 0, tz + b - 0.025, tx + a + 0.025, 0.72, tz + b + 0.025));
      [[-0.5, -0.78], [0.5, -0.78], [-0.5, 0.78], [0.5, 0.78]].forEach(([a, b]) => {
        it.rbox('stuhl', tx + a - 0.22, 0.42, tz + b - 0.21, tx + a + 0.22, 0.48, tz + b + 0.21, 0.025);
        const r = b < 0 ? -0.24 : 0.18;
        it.rbox('stuhl', tx + a - 0.21, 0.48, tz + b + r, tx + a + 0.21, 0.88, tz + b + r + 0.06, 0.025);
        [[-0.18, -0.17], [0.18, -0.17], [-0.18, 0.17], [0.18, 0.17]].forEach(([c2, e2]) => it.box('rahmen', tx + a + c2 - 0.015, 0, tz + b + e2 - 0.015, tx + a + c2 + 0.015, 0.42, tz + b + e2 + 0.015));
      });
      /* Sofa mit Polstern und Kissen, Teppich, Salontisch */
      const sx = ix0 + fw * (eng ? 0.5 : 0.7), sz = zf1 - 2.4;
      it.box('teppich', sx - 1.55, 0, sz - 0.25, sx + 1.55, 0.015, sz + 1.95);
      it.rbox('sofa', sx - 1.2, 0.1, sz - 0.46, sx + 1.2, 0.4, sz + 0.46, 0.05);
      [-1, 0, 1].forEach((c3) => it.rbox('sofa', sx + c3 * 0.66 - 0.32, 0.38, sz - 0.24, sx + c3 * 0.66 + 0.32, 0.52, sz + 0.44, 0.06));
      it.rbox('sofa', sx - 1.2, 0.38, sz - 0.46, sx + 1.2, 0.84, sz - 0.22, 0.08);
      it.rbox('sofa', sx - 1.2, 0.1, sz - 0.46, sx - 0.98, 0.64, sz + 0.46, 0.06);
      it.rbox('sofa', sx + 0.98, 0.1, sz - 0.46, sx + 1.2, 0.64, sz + 0.46, 0.06);
      it.rbox('akzent', sx - 0.92, 0.5, sz - 0.21, sx - 0.5, 0.86, sz - 0.09, 0.06);
      it.rbox('kissen', sx + 0.5, 0.5, sz - 0.21, sx + 0.92, 0.86, sz - 0.09, 0.06);
      [[-1.12, -0.38], [1.12, -0.38], [-1.12, 0.38], [1.12, 0.38]].forEach(([a, b]) => it.box('rahmen', sx + a - 0.025, 0, sz + b - 0.025, sx + a + 0.025, 0.1, sz + b + 0.025));
      it.rbox('tisch', sx - 0.55, 0.34, sz + 0.85, sx + 0.55, 0.38, sz + 1.45, 0.015);
      it.box('rahmen', sx - 0.45, 0, sz + 0.95, sx + 0.45, 0.34, sz + 1.35);
      pflanze(it, ix1 - 0.55, zf1 - 0.55, 1.15);
      /* Balkon: Betonplatte mit Plattenbelag, Glasgeländer, kleiner Sitzplatz */
      if (gi > 0 && !istAttika && uw > 3.2) {
        const bw = Math.min(uw - 1.2, 6.2), bm = (ux0 + ux1) / 2, b0 = bm - bw / 2, b1 = bm + bw / 2, tief = 2.0;
        at.box('beton', b0, 0.04, fz1, b1, DECKE - 0.02, fz1 + tief);
        at.box('balkon', b0 + 0.03, DECKE - 0.02, fz1, b1 - 0.03, DECKE, fz1 + tief - 0.07);
        at.box('gelaender', b0, DECKE, fz1 + tief - 0.06, b1, DECKE + 1.0, fz1 + tief - 0.02);
        at.box('gelaender', b0, DECKE, fz1, b0 + 0.04, DECKE + 1.0, fz1 + tief - 0.06);
        at.box('gelaender', b1 - 0.04, DECKE, fz1, b1, DECKE + 1.0, fz1 + tief - 0.06);
        at.box('handlauf', b0, DECKE + 1.0, fz1 + tief - 0.07, b1, DECKE + 1.04, fz1 + tief - 0.01);
        at.box('handlauf', b0, DECKE + 1.0, fz1, b0 + 0.05, DECKE + 1.04, fz1 + tief - 0.07);
        at.box('handlauf', b1 - 0.05, DECKE + 1.0, fz1, b1, DECKE + 1.04, fz1 + tief - 0.07);
        if (bw > 3.4) {
          const mx = b0 + 1.05, mz = fz1 + 1.0, y = DECKE;
          at.box('tisch', mx - 0.35, y + 0.7, mz - 0.35, mx + 0.35, y + 0.74, mz + 0.35);
          at.box('rahmen', mx - 0.03, y, mz - 0.03, mx + 0.03, y + 0.7, mz + 0.03);
          [-0.62, 0.62].forEach((dx) => {
            const cx = mx + dx;
            at.rbox('stuhl', cx - 0.22, y + 0.42, mz - 0.22, cx + 0.22, y + 0.47, mz + 0.22, 0.02);
            at.rbox('stuhl', dx < 0 ? cx - 0.24 : cx + 0.18, y + 0.47, mz - 0.22, dx < 0 ? cx - 0.18 : cx + 0.24, y + 0.86, mz + 0.22, 0.02);
            [[-0.19, -0.19], [0.19, -0.19], [-0.19, 0.19], [0.19, 0.19]].forEach(([a, b]) => at.box('rahmen', cx + a - 0.014, y, mz + b - 0.014, cx + a + 0.014, y + 0.42, mz + b + 0.014));
          });
        }
        const pf = new Teile();
        pflanze(pf, b1 - 0.55, fz1 + tief - 0.5, 1.05);
        pf.m.forEach((a) => a.forEach((g) => g.translate(0, DECKE, 0)));
        pf.m.forEach((a, k2) => a.forEach((g) => at.add(k2, g)));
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

    /* Attika: Terrasse aus Holz, Glasgeländer am Rand, Blechabschluss an der Kante */
    if (istAttika) {
      at.box('holz', -B / 2 + 0.2, DECKE, fz1, B / 2 - 0.2, DECKE + 0.06, T / 2 - 0.2);
      at.box('holz', -B / 2 + 0.2, DECKE, fz0 + 0.2, fx0, DECKE + 0.06, fz1);
      at.box('holz', fx1, DECKE, fz0 + 0.2, B / 2 - 0.2, DECKE + 0.06, fz1);
      at.box('blech', -B / 2 - 0.03, DECKE - 0.04, T / 2, B / 2 + 0.03, DECKE + 0.06, T / 2 + 0.03);
      at.box('blech', -B / 2 - 0.03, DECKE - 0.04, -T / 2, -B / 2, DECKE + 0.06, T / 2);
      at.box('blech', B / 2, DECKE - 0.04, -T / 2, B / 2 + 0.03, DECKE + 0.06, T / 2);
      const gy0 = DECKE, gy1 = DECKE + 1.05;
      at.box('gelaender', -B / 2, gy0, T / 2 - 0.06, B / 2, gy1, T / 2 - 0.02);
      at.box('gelaender', -B / 2 + 0.02, gy0, -T / 2, -B / 2 + 0.06, gy1, T / 2 - 0.06);
      at.box('gelaender', B / 2 - 0.06, gy0, -T / 2, B / 2 - 0.02, gy1, T / 2 - 0.06);
      at.box('handlauf', -B / 2, gy1, T / 2 - 0.07, B / 2, gy1 + 0.04, T / 2 - 0.01);
      at.box('handlauf', -B / 2, gy1, -T / 2, -B / 2 + 0.07, gy1 + 0.04, T / 2);
      at.box('handlauf', B / 2 - 0.07, gy1, -T / 2, B / 2, gy1 + 0.04, T / 2);
      const tz = (fz1 + T / 2) / 2;
      ws.forEach((w, k) => {
        const m = (gr[k] + gr[k + 1]) / 2;
        at.rbox('liege', m - 1.6, DECKE + 0.18, tz - 0.34, m - 0.0, DECKE + 0.34, tz + 0.34, 0.05);
        at.rbox('liege', m - 1.6, DECKE + 0.32, tz - 0.34, m - 1.22, DECKE + 0.72, tz + 0.34, 0.05);
        at.box('rahmen', m - 1.55, DECKE + 0.06, tz - 0.3, m - 0.05, DECKE + 0.18, tz + 0.3);
        at.box('tisch', m + 0.6, DECKE + 0.72, tz - 0.45, m + 1.5, DECKE + 0.76, tz + 0.45);
        at.box('rahmen', m + 1.0, DECKE + 0.06, tz - 0.05, m + 1.1, DECKE + 0.72, tz + 0.05);
        if (k > 0) at.box('holz', gr[k] - 0.05, DECKE + 0.06, fz1, gr[k] + 0.05, DECKE + 1.8, T / 2 - 0.5);
      });
      const p = new Teile();
      pflanze(p, -B / 2 + 0.9, T / 2 - 0.9, 1.3);
      pflanze(p, B / 2 - 0.9, T / 2 - 0.9, 1.3);
      p.m.forEach((a) => a.forEach((g) => g.translate(0, DECKE + 0.06, 0)));
      p.m.forEach((a, k2) => a.forEach((g) => at.add(k2, g)));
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

  /* Dach mit Brüstung, Blechabdeckung, Kies, Photovoltaik und Liftüberfahrt */
  const dach = (function () {
    const top = geschosse[n - 1];
    const grp = new Group();
    grp.position.y = n * H;
    const t = new Teile();
    const { fx0, fx1, fz0, fz1 } = top;
    t.box('decke', fx0, 0, fz0, fx1, DECKE, fz1);
    t.box('kies', fx0 + 0.3, DECKE, fz0 + 0.3, fx1 - 0.3, DECKE + 0.04, fz1 - 0.3);
    t.box('putz', fx0, DECKE, fz0, fx1, DECKE + 0.45, fz0 + 0.25);
    t.box('putz', fx0, DECKE, fz1 - 0.25, fx1, DECKE + 0.45, fz1);
    t.box('putz', fx0, DECKE, fz0 + 0.25, fx0 + 0.25, DECKE + 0.45, fz1 - 0.25);
    t.box('putz', fx1 - 0.25, DECKE, fz0 + 0.25, fx1, DECKE + 0.45, fz1 - 0.25);
    const kante = (x0, z0, x1, z1) => t.box('blech', x0, DECKE + 0.45, z0, x1, DECKE + 0.49, z1);
    kante(fx0 - 0.04, fz0 - 0.04, fx1 + 0.04, fz0 + 0.29);
    kante(fx0 - 0.04, fz1 - 0.29, fx1 + 0.04, fz1 + 0.04);
    kante(fx0 - 0.04, fz0 + 0.29, fx0 + 0.29, fz1 - 0.29);
    kante(fx1 - 0.29, fz0 + 0.29, fx1 + 0.04, fz1 - 0.29);
    t.box('kern', kx0, DECKE, kz0 + 0.3, kx1, DECKE + 1.6, kz1);
    t.box('blech', kx0 - 0.03, DECKE + 1.6, kz0 + 0.27, kx1 + 0.03, DECKE + 1.64, kz1 + 0.03);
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
  const SCHWARZ = new Color(0, 0, 0);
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
    if (composer) composer.render(); else renderer.render(scene, cam);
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
    if (composer) composer.setSize(w, h);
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
    info: () => ({ sichtbar, raf, aus, bilder: bilderZahl, io: ioLog, tw: Array.from(TW.keys()), az: W.az, el: W.el, dist: W.dist, g: S.g, ao: !!composer, tex: geladen }),
    setze: (z) => setze(z),
    zustand: () => Object.assign({}, S),
    drehen(dd) { W.zaz += dd; traeg.az = 0; kick(true); },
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
      bilder.forEach((e) => { if (e.t) e.t.dispose(); });
      musterCache.forEach((t) => t.dispose());
      if (composer) {
        composer.passes.forEach((p) => { if (p.dispose) p.dispose(); });
        composer.dispose();
      }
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
