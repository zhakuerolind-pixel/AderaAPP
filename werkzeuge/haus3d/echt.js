/* Gemeinsame Bausteine für ein Bild wie ein Architektur-Rendering (Haus in 3D und Vom Plan zum Haus).
   Alles wird hier im Browser erzeugt: Rauschen, Verputz, Himmel und Bäume, ohne fremde Bilder oder Dateien.

   qualitaet()        Stufe «hoch» (PC: Schatten 2048, Ambient Occlusion) oder «mittel» (Handy: Schatten 1024, ohne AO).
                      Zum Prüfen: ?q3d=hoch oder ?q3d=mittel in der Adresse, oder window.ADERA_3D_Q.
   rauschTextur()     kachelbares Rauschen in vier Kanälen (R mittel, G fein, B sehr fein, A gross).
   putzTextur()       Normalen des Verputzes (feines Korn, Abrieb), kachelbar.
   himmel()           Umgebung für Licht und Spiegelungen: Himmel mit Wolken und Boden, über PMREM.
   Nachbild           Bild in einen Zwischenspeicher (MSAA), dazu GTAO, dann Tone-Mapping und sRGB.
                      Was durchsichtig ist (Rand, Hintergrund), geht dabei sauber ins Weiss der Seite über.
   silhouetten()      Bäume als flache Silhouetten wie im Architekturbild (keine Kugeln): ein Rechteck pro Baum,
                      das sich zur Kamera dreht, im Schattenbild zur Sonne. Form aus der Rauschtextur.
   himmelSpiegel()    Glas spiegelt den Himmel (Richtung nach oben geklappt), auch wenn man von oben schaut.
   Texturen: zwei Stück zu 128 × 128 (je 64 KB, mit Mipmaps rund 85 KB), im Code erzeugt, keine Dateien. */
import {
  DataTexture, RepeatWrapping, LinearMipmapLinearFilter, LinearFilter, NoColorSpace, Scene, Mesh, SphereGeometry,
  ShaderMaterial, BackSide, DoubleSide, PMREMGenerator, Vector3, Color, WebGLRenderTarget, HalfFloatType, DepthTexture,
  UnsignedIntType, BufferGeometry, Float32BufferAttribute, MeshDepthMaterial, RGBADepthPacking, ShaderChunk
} from 'three';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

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
export function rauschTextur(n = 128) {
  const r = fbm(n, 4, 5, 1), g = fbm(n, 16, 4, 2), a = fbm(n, 2, 4, 5);
  const b1 = wert(n, n >> 1, 3), b2 = wert(n, n >> 2, 4);
  const d = new Uint8Array(n * n * 4);
  for (let i = 0; i < n * n; i++) {
    d[i * 4] = r[i] * 255; d[i * 4 + 1] = g[i] * 255;
    d[i * 4 + 2] = (b1[i] * 0.6 + b2[i] * 0.4) * 255; d[i * 4 + 3] = a[i] * 255;
  }
  return textur(d, n);
}
/* Verputz: Höhenfeld aus feinem Korn und weichen Mulden, daraus die Neigung in R und G */
/* Bei 128 Punkten pro Kachel: Skala im Shader doppelt so gross wie bei 256 (gleiches Korn pro Meter). */
export function putzTextur(n = 128) {
  const k1 = wert(n, n >> 1, 11), k2 = wert(n, n >> 2, 12), m = fbm(n, Math.max(4, n >> 5), 3, 13), p = wert(n, n, 14);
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

/* ---------- Bäume als flache Silhouetten ----------
   Ein Rechteck pro Baum (Fuss in der Mitte unten). Der Vertex-Shader dreht es um die senkrechte Achse
   zur Kamera; im Schattenbild ist die «Kamera» die Sonne, so fällt der Schatten der ganzen Krone.
   liste: { x, z, y0, hoehe, breite, samen, form: 'rund' | 'schlank', t0, t1 (Wachsen, optional) } */
const SIL_V = `
attribute vec3 aBasis; attribute vec2 aMass; attribute vec4 aInfo;
uniform float uZeit;
varying vec2 vB; varying vec2 vSf; varying vec3 vWP;
vec3 silhouettePunkt() {
  vec3 re = vec3( viewMatrix[ 0 ][ 0 ], viewMatrix[ 1 ][ 0 ], viewMatrix[ 2 ][ 0 ] );
  re = vec3( re.x, 0.0, re.z );
  re = length( re ) > 1e-4 ? normalize( re ) : vec3( 1.0, 0.0, 0.0 );
  float k = aInfo.y < -0.5 ? 1.0 : clamp( ( uZeit - aInfo.y ) / max( aInfo.z - aInfo.y, 1e-4 ), 0.0, 1.0 );
  k = 1.0 - ( 1.0 - k ) * ( 1.0 - k ) * ( 1.0 - k );
  vB = uv; vSf = aInfo.xw;
  return aBasis + re * ( uv.x - 0.5 ) * aMass.x * k + vec3( 0.0, uv.y * aMass.y * k, 0.0 );
}`;
const SIL_FORM = `
uniform sampler2D uRausch;
varying vec2 vB; varying vec2 vSf; varying vec3 vWP;
/* 1 im Baum, 0 daneben; Krone mit ausgefranstem Rand und Lücken am Rand, Stamm mit zwei Ästen */
float baumForm( vec2 b, out float krone ) {
  float schlank = vSf.y, sa = vSf.x;
  vec2 p = vec2( ( b.x - 0.5 ) * 2.0, b.y );
  float kh = mix( 0.6, 0.62, schlank );
  vec2 r = mix( vec2( 0.92, 0.38 ), vec2( 0.6, 0.44 ), schlank );
  vec2 q = ( p - vec2( 0.0, kh ) ) / r;
  float w = atan( q.y, q.x ) * 0.159155;
  vec4 r1 = texture2D( uRausch, vec2( w + sa * 0.137, sa * 0.291 ) );
  float r2 = texture2D( uRausch, vec2( w * 4.0 + sa * 0.21, 0.5 + sa * 0.17 ) ).g;
  float d = length( q ) - ( 0.8 + 0.22 * r1.a + 0.07 * r1.r + 0.05 * r2 );
  float luecke = texture2D( uRausch, b * vec2( 1.3, 2.1 ) + sa * 0.31 ).g;
  krone = ( 1.0 - smoothstep( -0.012, 0.012, d ) ) * step( 0.2, luecke + smoothstep( -0.02, -0.16, d ) );
  float sw = mix( 0.05, 0.026, clamp( b.y / kh, 0.0, 1.0 ) );
  float stamm = ( 1.0 - smoothstep( sw - 0.006, sw + 0.006, abs( p.x ) ) ) * step( b.y, kh + 0.05 );
  float ast = 0.0;
  for ( int i = 0; i < 2; i ++ ) {
    float s = i == 0 ? 1.0 : -1.0, y0 = kh * ( 0.62 + 0.12 * float( i ) );
    vec2 a = vec2( 0.0, y0 ), e = vec2( s * r.x * 0.55, kh + 0.05 );
    vec2 pa = p - a, ba = e - a;
    float h = clamp( dot( pa, ba ) / dot( ba, ba ), 0.0, 1.0 );
    ast = max( ast, 1.0 - smoothstep( 0.012, 0.024, length( pa - ba * h ) - 0.01 * ( 1.0 - h ) ) );
  }
  return max( krone, max( stamm, ast ) );
}`;
const SIL_F = `
uniform vec3 uDunkel, uHell, uStamm, uModell; uniform float uEcht, uAlpha; uniform vec3 uFern;
${SIL_FORM}
void main() {
  float krone;
  if ( baumForm( vB, krone ) < 0.5 ) discard;
  float t = texture2D( uRausch, vB * vec2( 1.1, 1.7 ) + vSf.x * 0.23 ).r;
  vec3 c = mix( uDunkel, uHell, clamp( 0.2 + 0.6 * vB.y + 0.35 * ( t - 0.5 ), 0.0, 1.0 ) );
  c = mix( uStamm, c, krone );
  c = mix( uModell * ( 0.94 + 0.06 * vB.y ), c, uEcht );
  gl_FragColor = vec4( c, uAlpha );
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  float fernK = uFern.z * smoothstep( uFern.x, uFern.y, length( vWP.xz ) );
  #ifdef TONE_MAPPING
  gl_FragColor.rgb = mix( gl_FragColor.rgb, vec3( 1.0 ), fernK );
  #else
  gl_FragColor.a *= 1.0 - fernK;
  #endif
}`;
export function silhouetten(liste, rausch, o = {}) {
  const n = liste.length, pos = [], uv = [], basis = [], mass = [], info = [], idx = [];
  liste.forEach((b, i) => {
    const y0 = b.y0 || 0;
    for (let k = 0; k < 4; k++) {
      const u = k & 1, v = k >> 1;
      pos.push(b.x, y0 + v * b.hoehe, b.z);
      uv.push(u, v);
      basis.push(b.x, y0, b.z);
      mass.push(b.breite, b.hoehe);
      info.push(b.samen != null ? b.samen : i + 1, b.t0 != null ? b.t0 : -1, b.t1 != null ? b.t1 : 0, b.form === 'schlank' ? 1 : 0);
    }
    const q = i * 4;
    idx.push(q, q + 1, q + 3, q, q + 3, q + 2);
  });
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  g.setAttribute('aBasis', new Float32BufferAttribute(basis, 3));
  g.setAttribute('aMass', new Float32BufferAttribute(mass, 2));
  g.setAttribute('aInfo', new Float32BufferAttribute(info, 4));
  g.setIndex(idx);
  g.computeBoundingSphere();
  g.boundingSphere.radius += 12;
  const zeit = o.zeit || { value: 0 };
  const u = {
    uRausch: { value: rausch }, uZeit: zeit, uEcht: o.echt || { value: 1 }, uAlpha: { value: 1 },
    uDunkel: { value: new Color(o.dunkel || 0x1d2a14) }, uHell: { value: new Color(o.hell || 0x4f6a33) },
    uStamm: { value: new Color(o.stamm || 0x2a241e) }, uModell: { value: new Color(o.modell || 0xe3e1dc) },
    uFern: { value: new Vector3(1000, 2000, 0) }
  };
  const stoff = new ShaderMaterial({
    uniforms: u, side: DoubleSide,
    vertexShader: SIL_V + '\nvoid main() { vec3 p = silhouettePunkt(); vWP = p; gl_Position = projectionMatrix * viewMatrix * vec4( p, 1.0 ); }',
    fragmentShader: SIL_F
  });
  const tiefe = new MeshDepthMaterial({ depthPacking: RGBADepthPacking });
  tiefe.onBeforeCompile = (sh) => {
    sh.uniforms.uRausch = u.uRausch;
    sh.uniforms.uZeit = zeit;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\n' + SIL_V)
      .replace('#include <begin_vertex>', 'vec3 transformed = silhouettePunkt(); vWP = transformed;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\n' + SIL_FORM)
      .replace('void main() {', 'void main() {\n  float krone;\n  if ( baumForm( vB, krone ) < 0.5 ) discard;');
  };
  tiefe.customProgramCacheKey = () => 'silhouette-tiefe';
  const mesh = new Mesh(g, stoff);
  mesh.customDepthMaterial = tiefe;
  mesh.castShadow = true;
  mesh.frustumCulled = false;
  return { mesh, stoff, tiefe, geo: g, u };
}

/* Glas spiegelt den Himmel: die Richtung der Spiegelung wird nach oben geklappt (Architekturbild) */
export function himmelSpiegel(fragmentShader) {
  const zeile = 'reflectVec = transformDirectionByInverseViewMatrix( reflectVec, viewMatrix );';
  const chunk = ShaderChunk.envmap_physical_pars_fragment;
  if (chunk.indexOf(zeile) < 0) return fragmentShader;
  return fragmentShader.replace('#include <envmap_physical_pars_fragment>',
    chunk.replace(zeile, zeile + '\n\t\t\treflectVec = normalize( vec3( reflectVec.x, abs( reflectVec.y ) * 0.9 + 0.08, reflectVec.z ) );'));
}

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
