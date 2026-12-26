/* Gemeinsame Bausteine für ein Bild wie ein Architektur-Rendering (Haus in 3D und Vom Plan zum Haus).
   Alles wird hier im Browser erzeugt: Rauschen, Verputz, Himmel und Bäume, ohne fremde Bilder oder Dateien.

   qualitaet()        Stufe «hoch» (PC: Schatten 2048, Ambient Occlusion) oder «mittel» (Handy: Schatten 1024, ohne AO).
                      Zum Prüfen: ?q3d=hoch oder ?q3d=mittel in der Adresse, oder window.ADERA_3D_Q.
   rauschTextur()     kachelbares Rauschen in vier Kanälen (R mittel, G fein, B sehr fein, A gross).
   putzTextur()       Normalen des Verputzes (feines Korn, Abrieb), kachelbar.
   himmel()           Umgebung für Licht und Spiegelungen: Himmel mit Wolken und Boden, über PMREM.
   Nachbild           Bild in einen Zwischenspeicher (MSAA), dazu GTAO, dann Tone-Mapping und sRGB.
                      Was durchsichtig ist (Rand, Hintergrund), geht dabei sauber ins Weiss der Seite über.
   baum()             Baum mit Stamm, Ästen und einer Krone aus mehreren Ballen (Farbe pro Ecke).
   laubStoff()        Material der Krone: Blätter als feines Muster, ausgefranster Rand. */
import {
  DataTexture, RepeatWrapping, LinearMipmapLinearFilter, LinearFilter, NoColorSpace, Scene, Mesh, SphereGeometry,
  ShaderMaterial, BackSide, PMREMGenerator, Vector3, Color, WebGLRenderTarget, HalfFloatType, DepthTexture,
  UnsignedIntType, BufferGeometry, Float32BufferAttribute, IcosahedronGeometry, CylinderGeometry, MeshStandardMaterial
} from 'three';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/* ---------- Qualität ---------- */
export function qualitaet() {
  let q = null;
  try { q = new URLSearchParams(location.search).get('q3d'); } catch (e) { /* egal */ }
  q = q || window.ADERA_3D_Q || null;
  const mobil = Math.min(screen.width, screen.height) < 700 || matchMedia('(pointer: coarse)').matches;
  const kerne = navigator.hardwareConcurrency || 4, mem = navigator.deviceMemory || 8;
  let stufe = mobil || kerne <= 2 || mem <= 2 ? 'mittel' : 'hoch';
  if (q === 'hoch' || q === 'mittel') stufe = q;
  return { stufe, hoch: stufe === 'hoch', mobil };
}

/* ---------- Rauschen ---------- */
function hash(i, s) {
  let h = Math.imul(i ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(s + 0x632be5ab, 0xc2b2ae35);
  h = Math.imul(h ^ (h >>> 15), 0x27d4eb2d);
  return ((h ^ (h >>> 13)) >>> 0) / 4294967295;
}
/* Wertrauschen mit f Zellen pro Kachel, an den Rändern fortgesetzt */
function wert(n, f, s) {
  const g = new Float32Array(f * f);
  for (let i = 0; i < f * f; i++) g[i] = hash(i, s);
  const out = new Float32Array(n * n);
  for (let y = 0; y < n; y++) {
    const v = (y / n) * f, y0 = Math.floor(v), ty = v - y0, sy = ty * ty * (3 - 2 * ty), ya = y0 % f, yb = (y0 + 1) % f;
    for (let x = 0; x < n; x++) {
      const u = (x / n) * f, x0 = Math.floor(u), tx = u - x0, sx = tx * tx * (3 - 2 * tx), xa = x0 % f, xb = (x0 + 1) % f;
      const a = g[ya * f + xa], b = g[ya * f + xb], c = g[yb * f + xa], d = g[yb * f + xb];
      out[y * n + x] = a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
    }
  }
  return out;
}
function fbm(n, f0, okt, s) {
  const o = new Float32Array(n * n);
  let amp = 0.5, sum = 0;
  for (let k = 0; k < okt; k++) {
    const w = wert(n, Math.min(n, f0 << k), s + k * 31);
    for (let i = 0; i < o.length; i++) o[i] += w[i] * amp;
    sum += amp; amp *= 0.5;
  }
  /* Kontrast strecken: fbm liegt sonst eng um 0.5 */
  let lo = Infinity, hi = -Infinity;
  for (let i = 0; i < o.length; i++) { o[i] /= sum; lo = Math.min(lo, o[i]); hi = Math.max(hi, o[i]); }
  for (let i = 0; i < o.length; i++) o[i] = (o[i] - lo) / (hi - lo || 1);
  return o;
}
function textur(daten, n) {
  const t = new DataTexture(daten, n, n);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.magFilter = LinearFilter;
  t.minFilter = LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.colorSpace = NoColorSpace;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}
export function rauschTextur(n = 256) {
  const r = fbm(n, 4, 5, 1), g = fbm(n, 16, 4, 2), a = fbm(n, 2, 4, 5);
  const b1 = wert(n, 128, 3), b2 = wert(n, 64, 4);
  const d = new Uint8Array(n * n * 4);
  for (let i = 0; i < n * n; i++) {
    d[i * 4] = r[i] * 255; d[i * 4 + 1] = g[i] * 255;
    d[i * 4 + 2] = (b1[i] * 0.6 + b2[i] * 0.4) * 255; d[i * 4 + 3] = a[i] * 255;
  }
  return textur(d, n);
}
/* Verputz: Höhenfeld aus feinem Korn und weichen Mulden, daraus die Neigung in R und G */
export function putzTextur(n = 256) {
  const k1 = wert(n, 128, 11), k2 = wert(n, 64, 12), m = fbm(n, 8, 3, 13), p = wert(n, 256, 14);
  const h = new Float32Array(n * n);
  for (let i = 0; i < n * n; i++) h[i] = 0.5 * k1[i] + 0.3 * k2[i] + 0.25 * m[i] + 0.35 * Math.max(0, p[i] - 0.72);
  const d = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const i = y * n + x;
    const dx = h[y * n + ((x + 1) % n)] - h[y * n + ((x + n - 1) % n)];
    const dy = h[((y + 1) % n) * n + x] - h[((y + n - 1) % n) * n + x];
    d[i * 4] = Math.max(0, Math.min(255, 128 + dx * 330));
    d[i * 4 + 1] = Math.max(0, Math.min(255, 128 + dy * 330));
    d[i * 4 + 2] = h[i] * 255;
    d[i * 4 + 3] = 255;
  }
  return textur(d, n);
}

/* GLSL: Rauschen aus der Textur lesen und die Normale auf einer achsparallelen Fläche verbeulen */
export const GLSL_PUTZ = `
vec3 putzNormale( vec3 wn, vec3 wp, sampler2D tex, float skala, float staerke ) {
  vec3 an = abs( wn );
  vec3 u, v; vec2 st;
  if ( an.y > an.x && an.y > an.z ) { u = vec3( 1.0, 0.0, 0.0 ); v = vec3( 0.0, 0.0, 1.0 ); st = wp.xz; }
  else if ( an.x > an.z ) { u = vec3( 0.0, 0.0, 1.0 ); v = vec3( 0.0, 1.0, 0.0 ); st = wp.zy; }
  else { u = vec3( 1.0, 0.0, 0.0 ); v = vec3( 0.0, 1.0, 0.0 ); st = wp.xy; }
  vec2 g = texture2D( tex, st * skala ).rg - 0.5;
  return normalize( wn + ( u * g.x + v * g.y ) * staerke );
}`;

/* ---------- Himmel ---------- */
const HIMMEL_V = 'varying vec3 vD; void main() { vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }';
const HIMMEL_F = `
varying vec3 vD;
uniform vec3 uSonne, uZenit, uHorizont, uBoden, uBodenFern, uWolkeHell, uWolkeDunkel;
uniform float uWolken;
float h21( vec2 p ) { p = fract( p * vec2( 123.34, 456.21 ) ); p += dot( p, p + 45.32 ); return fract( p.x * p.y ); }
float vn( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f );
  return mix( mix( h21( i ), h21( i + vec2( 1.0, 0.0 ) ), f.x ), mix( h21( i + vec2( 0.0, 1.0 ) ), h21( i + vec2( 1.0, 1.0 ) ), f.x ), f.y ); }
float fbm( vec2 p ) { float s = 0.0, a = 0.5; for ( int i = 0; i < 6; i ++ ) { s += a * vn( p ); p = p * 2.03 + 17.1; a *= 0.5; } return s; }
void main() {
  vec3 d = normalize( vD );
  float h = d.y, sd = max( dot( d, uSonne ), 0.0 );
  vec3 col;
  if ( h >= 0.0 ) {
    col = mix( uZenit, uHorizont, pow( 1.0 - h, 3.2 ) );
    col += vec3( 1.0, 0.94, 0.84 ) * ( pow( sd, 6.0 ) * 0.45 + pow( sd, 80.0 ) * 2.2 );
    vec2 uv = d.xz / ( h + 0.14 ) * 0.85;
    float w = fbm( uv * 1.15 + 3.0 );
    float c = smoothstep( 0.5, 0.78, w ) * smoothstep( 0.0, 0.2, h ) * uWolken;
    float l = clamp( 0.45 + 0.45 * sd + 0.9 * ( fbm( uv * 2.6 + 9.0 ) - 0.5 ) + 0.25 * h, 0.0, 1.0 );
    col = mix( col, mix( uWolkeDunkel, uWolkeHell, l ), c );
  } else {
    col = mix( uBoden, uBodenFern, exp( h * 9.0 ) );
  }
  gl_FragColor = vec4( col, 1.0 );
}`;
/* sonne: Richtung zur Sonne (Welt). Werte linear, Mittel über den Himmel um 1. */
export function himmel(renderer, o = {}) {
  const s = new Scene();
  const m = new ShaderMaterial({
    vertexShader: HIMMEL_V, fragmentShader: HIMMEL_F, side: BackSide, depthWrite: false,
    uniforms: {
      uSonne: { value: (o.sonne || new Vector3(-0.4, 0.7, 0.5)).clone().normalize() },
      uZenit: { value: new Color(0.34, 0.56, 1.05) }, uHorizont: { value: new Color(1.0, 1.04, 1.1) },
      uBoden: { value: new Color(o.boden || [0.16, 0.18, 0.14]) }, uBodenFern: { value: new Color(0.5, 0.53, 0.52) },
      uWolkeHell: { value: new Color(1.55, 1.53, 1.5) }, uWolkeDunkel: { value: new Color(0.72, 0.76, 0.84) },
      uWolken: { value: o.wolken ?? 0.85 }
    }
  });
  m.toneMapped = false;
  const g = new SphereGeometry(50, 48, 24);
  s.add(new Mesh(g, m));
  const pm = new PMREMGenerator(renderer);
  const rt = pm.fromScene(s, 0, 0.1, 100, { size: o.groesse || 256 });
  pm.dispose(); g.dispose(); m.dispose();
  return rt;
}

/* ---------- Nachbild: MSAA, GTAO, Tone-Mapping ---------- */
const NACH_F = `
uniform sampler2D tFarbe, tAO; uniform float uAO;
varying vec2 vUv;
void main() {
  vec4 c = texture2D( tFarbe, vUv );
  float a = clamp( c.a, 0.0, 1.0 );
  float ao = mix( 1.0, texture2D( tAO, vUv ).r, uAO );
  gl_FragColor = vec4( c.rgb / max( a, 1e-4 ) * ao, 1.0 );
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  gl_FragColor.rgb = mix( vec3( 1.0 ), gl_FragColor.rgb, a );
}`;
export class Nachbild {
  constructor(renderer, scene, cam, o = {}) {
    this.r = renderer; this.scene = scene; this.cam = cam;
    this.skala = o.skala || 1;
    const tiefe = new DepthTexture(1, 1);
    tiefe.type = UnsignedIntType;
    this.rt = new WebGLRenderTarget(1, 1, { type: HalfFloatType, samples: o.samples ?? 4, depthTexture: tiefe });
    this.gtao = new GTAOPass(scene, cam, 1, 1, { depthTexture: tiefe },
      { radius: o.radius ?? 0.9, distanceExponent: 1.6, thickness: o.dicke ?? 1.4, distanceFallOff: 1, scale: o.ao ?? 1.15, samples: o.proben ?? 12 },
      { lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 12 });
    this.gtao.output = GTAOPass.OUTPUT.Off;
    this.mat = new ShaderMaterial({
      uniforms: { tFarbe: { value: this.rt.texture }, tAO: { value: this.gtao.pdRenderTarget.texture }, uAO: { value: 1 } },
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4( position.xy, 0.0, 1.0 ); }',
      fragmentShader: NACH_F, depthTest: false, depthWrite: false
    });
    this.quad = new FullScreenQuad(this.mat);
    this.farbe = new Color();
    this.w = 0; this.h = 0;
  }
  setSize(w, h) {
    const a = Math.max(1, Math.round(w * this.skala)), b = Math.max(1, Math.round(h * this.skala));
    if (a === this.w && b === this.h) return;
    this.w = a; this.h = b;
    this.rt.setSize(a, b);
    this.gtao.setSize(a, b);
  }
  /* ao: Stärke 0 bis 1 */
  render(ao) {
    const r = this.r;
    r.getClearColor(this.farbe);
    const alpha = r.getClearAlpha();
    r.setRenderTarget(this.rt);
    r.setClearColor(0x000000, 0);
    r.clear();
    r.render(this.scene, this.cam);
    const mitAO = ao > 0.002;
    if (mitAO) this.gtao.render(r, null, this.rt);
    this.mat.uniforms.uAO.value = mitAO ? ao : 0;
    r.setRenderTarget(null);
    r.setClearColor(this.farbe, alpha);
    this.quad.render(r);
  }
  dispose() {
    this.rt.depthTexture.dispose();
    this.rt.dispose();
    this.gtao.dispose();
    this.mat.dispose();
    this.quad.dispose();
  }
}

/* ---------- Bäume ---------- */
function zufall(s) { let x = s >>> 0; return () => { x = (Math.imul(x, 1664525) + 1013904223) >>> 0; return x / 4294967296; }; }
function rauschen3(x, y, z) { return Math.sin(x * 1.7 + Math.sin(y * 2.3 + z * 0.7) * 1.3) * Math.cos(z * 1.9 - Math.sin(x * 1.1) * 1.2) * Math.sin(y * 1.3 + x * 0.4); }
/* o: x, z, hoehe (bis zum Wipfel), r (Kronenradius), samen, form ('rund' oder 'schlank'). Die Krone trägt Farben. */
export function baum(o) {
  const rnd = zufall(o.samen || 1);
  const H = o.hoehe || 8, R = o.r || 2.4, schlank = o.form === 'schlank';
  const rx = schlank ? R * 0.72 : R, ry = schlank ? R * 1.35 : R * 0.92;
  const cy = H - ry, stammH = cy - ry * 0.35;
  const teile = [];
  const st = new CylinderGeometry(R * 0.055, R * 0.085, stammH + ry * 0.5, 7, 1);
  st.translate(0, (stammH + ry * 0.5) / 2, 0);
  teile.push(st);
  for (let i = 0; i < 3; i++) {
    const w = rnd() * Math.PI * 2, l = ry * 0.9;
    const a = new CylinderGeometry(R * 0.022, R * 0.04, l, 5, 1);
    a.translate(0, l / 2, 0);
    a.rotateZ(0.7 + rnd() * 0.3);
    a.rotateY(w);
    a.translate(0, stammH * (0.75 + rnd() * 0.2), 0);
    teile.push(a);
  }
  const stamm = mergeGeometries(teile.map((g) => g.index ? g.toNonIndexed() : g), false);
  teile.forEach((g) => g.dispose());
  stamm.translate(o.x || 0, 0, o.z || 0);

  /* Krone: Ballen in einem Ellipsoid, jeder etwas verbeult. Normalen halb vom Ballen, halb vom Kronenmittelpunkt aus:
     die Krone wirkt weich wie ein Volumen, ohne Facetten. Farbe innen und unten dunkler, oben heller. */
  const n = o.ballen || (schlank ? 7 : 10), ballen = [], fein = o.fein ?? (R > 1.2 ? 3 : 2);
  const dunkel = new Color(o.dunkel || '#2f4a1c'), hell = new Color(o.hell || '#7d9a45'), mitte = new Color(o.mitte || '#4f6e2a');
  const c = new Color();
  for (let i = 0; i < n; i++) {
    const w = (i / n) * Math.PI * 2 + rnd() * 0.6, e = (rnd() - 0.4) * 1.2;
    const br = (i === 0 ? 0.6 : 0.36 + rnd() * 0.18) * Math.min(rx, ry) * 1.25;
    const ring = i === 0 ? 0 : 0.5 + rnd() * 0.15;
    const bx = Math.cos(w) * rx * ring, bz = Math.sin(w) * rx * ring, by = i === 0 ? 0.05 * ry : e * ry * 0.48;
    const ico = new IcosahedronGeometry(br, fein), g = ico.index ? ico.toNonIndexed() : ico;
    const p = g.attributes.position, nrm = new Float32Array(p.count * 3), col = new Float32Array(p.count * 3);
    for (let k = 0; k < p.count; k++) {
      const x = p.getX(k), y = p.getY(k), z = p.getZ(k), l = Math.hypot(x, y, z) || 1;
      const d = 1 + 0.14 * rauschen3(x * 2.1 + i * 3.1, y * 2.1, z * 2.1) + 0.07 * rauschen3(x * 5.3, y * 5.3 + i, z * 5.3);
      const px = bx + (x / l) * br * d, py = by + (y / l) * br * d, pz = bz + (z / l) * br * d;
      p.setXYZ(k, px, py, pz);
      const lc = Math.hypot(px / rx, py / ry, pz / rx) || 1;
      let nx = (x / l) * 0.5 + (px / rx / lc) * 0.5, ny = (y / l) * 0.5 + (py / ry / lc) * 0.5, nz = (z / l) * 0.5 + (pz / rx / lc) * 0.5;
      const nl = Math.hypot(nx, ny, nz) || 1;
      nrm[k * 3] = nx / nl; nrm[k * 3 + 1] = ny / nl; nrm[k * 3 + 2] = nz / nl;
      const t = Math.min(1, Math.max(0, 0.5 + 0.5 * (py / ry) + 0.15 * rauschen3(px * 1.3, py * 1.3, pz * 1.3)));
      const aussen = Math.min(1, Math.max(0, (lc - 0.4) / 0.6));
      c.copy(dunkel).lerp(mitte, aussen).lerp(hell, t * t * aussen);
      col[k * 3] = c.r; col[k * 3 + 1] = c.g; col[k * 3 + 2] = c.b;
    }
    g.setAttribute('normal', new Float32BufferAttribute(nrm, 3));
    g.setAttribute('color', new Float32BufferAttribute(col, 3));
    ballen.push(g);
  }
  const krone = mergeGeometries(ballen, false);
  ballen.forEach((g) => g.dispose());
  krone.translate(o.x || 0, cy, o.z || 0);
  return { stamm, krone };
}
/* Mehrere Bäume und Sträucher zu je einer Geometrie für Stämme und Kronen (zwei Aufrufe zum Zeichnen) */
export function baumGruppe(liste, dy = 0) {
  const st = [], kr = [];
  for (const b of liste) {
    const t = baum(b);
    t.stamm.translate(0, dy, 0); t.krone.translate(0, dy, 0);
    st.push(t.stamm); kr.push(t.krone);
  }
  const stamm = mergeGeometries(st, false), krone = mergeGeometries(kr, false);
  st.forEach((g) => g.dispose()); kr.forEach((g) => g.dispose());
  stamm.computeBoundingSphere(); krone.computeBoundingSphere();
  return { stamm, krone };
}
/* Krone: Farbe aus den Ecken, feines Blattmuster (Welt), Rand ausgefranst. echt: Uniform 0..1 (0 = weiss wie im Modellbau) */
export function laubStoff(rausch, echt, o = {}) {
  const m = new MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0, envMapIntensity: 0.8 });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uRausch = { value: rausch };
    sh.uniforms.uEcht = echt;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWP;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvWP = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWP;\nuniform sampler2D uRausch;\nuniform float uEcht;')
      .replace('#include <color_fragment>', `#include <color_fragment>
  float b1 = texture2D( uRausch, vWP.xz * 0.34 + vWP.y * 0.21 ).g;
  float b2 = texture2D( uRausch, vWP.xy * 0.31 + vWP.z * 0.17 + 0.5 ).g;
  float b3 = texture2D( uRausch, vWP.zy * 0.9 + vWP.x * 0.4 + 0.25 ).g;
  float bl = b1 * 0.4 + b2 * 0.35 + b3 * 0.25;
  float rnd = 1.0 - abs( dot( normalize( vNormal ), normalize( vViewPosition ) ) );
  if ( bl < 0.3 + 0.42 * rnd * rnd * rnd ) discard;
  diffuseColor.rgb *= 0.55 + 0.95 * smoothstep( 0.3, 0.75, bl );`)
      .replace('#include <tonemapping_fragment>', `#include <tonemapping_fragment>
  float lw = dot( gl_FragColor.rgb, vec3( 0.2126, 0.7152, 0.0722 ) );
  gl_FragColor.rgb = mix( vec3( min( ${(o.weiss || 0.72).toFixed(3)} + 0.55 * lw, 0.97 ) ), gl_FragColor.rgb, uEcht );`);
  };
  m.customProgramCacheKey = () => 'laub';
  return m;
}
export function stammStoff(echt, o = {}) {
  const m = new MeshStandardMaterial({ color: o.farbe || '#5d5045', roughness: 0.95, metalness: 0, envMapIntensity: 0.6 });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uEcht = echt;
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uEcht;')
      .replace('#include <tonemapping_fragment>', `#include <tonemapping_fragment>
  float lw = dot( gl_FragColor.rgb, vec3( 0.2126, 0.7152, 0.0722 ) );
  gl_FragColor.rgb = mix( vec3( min( ${(o.weiss || 0.68).toFixed(3)} + 0.6 * lw, 0.95 ) ), gl_FragColor.rgb, uEcht );`);
  };
  m.customProgramCacheKey = () => 'stamm';
  return m;
}

/* Glas: Spiegelungen bleiben voll sichtbar, auch wenn das Glas durchsichtig ist (vormultipliziert gerechnet) */
export const GLSL_GLAS = `
  {
    vec3 spG = reflectedLight.directSpecular + reflectedLight.indirectSpecular;
    vec3 dfG = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;
    float a0 = diffuseColor.a;
    float aG = clamp( a0 + max( spG.r, max( spG.g, spG.b ) ), 0.0, 1.0 );
    gl_FragColor = vec4( ( dfG * a0 + spG ) / max( aG, 1e-4 ), aG );
  }`;

export function geometrieAus(p, n, extra) {
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(p, 3));
  if (n) g.setAttribute('normal', new Float32BufferAttribute(n, 3));
  for (const k in (extra || {})) g.setAttribute(k, new Float32BufferAttribute(extra[k][0], extra[k][1]));
  g.computeBoundingSphere();
  return g;
}
