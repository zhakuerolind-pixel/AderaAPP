#!/usr/bin/env node
/* KI-Bilder und KI-Videos über fal.ai erzeugen und für die Website aufbereiten.

Was es macht:
  bild       Bild aus Text erzeugen oder ein Bild bearbeiten (z.B. «gleiches Bad, aber im Rohbau»).
  video      Video aus Startbild, Zwischenbildern und Endbild (z.B. Grundstück → Baugrube → Rohbau → fertig).
  bildfolge  Video in Einzelbilder zerlegen (WebP) für den Bauablauf auf der Website.
             Gibt die Angaben aus, die in content.js bei story.bilderfolge eingetragen werden.
  filmteile  Kurze Filme zwischen den Bildern eines Ablaufs (Teil 1 = Bild 1 → 2 usw.) in Einzelbilder
             zerlegen, für PC und Handy. Beim Ablauf "film": "assets/filme/<name>" eintragen.
  roh        Beliebiges Modell mit eigenen Feldern aufrufen und das Ergebnis speichern, z.B. eine Tiefenkarte
             für den Schriftzug hinter dem Haus (Kamerafahrt am Anfang, assets/flug/):
             roh --modell fal-ai/image-preprocessors/depth-anything/v2 --datei image_url=bild.png --aus tiefe.png
  schema     Eingabefelder eines Modells anzeigen (wenn fal.ai ein Modell ändert).
  pruefen    Testen, ob der Schlüssel funktioniert (kostet nichts).

Schlüssel:
  Der fal.ai-Schlüssel steht NIE im Code und nie im Repository.
  - Auf dem eigenen Computer: vorher setzen, z.B.  export FAL_KEY=...
  - In der Claude-Cloud-Umgebung: der Schlüssel ist dort hinterlegt und wird unterwegs eingesetzt.

Kosten (Stand Dezember 2026, siehe fal.ai):
  Kling 4.0 Video: ca. 0.24 Dollar pro Sekunde in 1080p. Bilder (Nano Banana 3): wenige Rappen pro Bild.

Beispiele:
  node werkzeuge/ki-medien.js bild --prompt "Leeres Grundstück ..." --format 16:9 --aus k1.png
  node werkzeuge/ki-medien.js bild --bild k5.png --prompt "Gleiche Kamera, aber Rohbau ..." --aus k3.png
  node werkzeuge/ki-medien.js video --start k1.png --zwischen k2.png --zwischen k3.png --ende k5.png \
       --prompt "Zeitraffer einer Baustelle, Kamera steht still" --dauer 15 --aus bau.mp4
  node werkzeuge/ki-medien.js bildfolge --video bau.mp4 --aus website-neu/assets/film/immobilien/quer --breite 1600
  node werkzeuge/ki-medien.js filmteile --video t1.mp4 --video t2.mp4 --aus website-neu/assets/filme/neubau
  Zeitraffer mit Personen (nur scharfe Bilder, harte Schnitte, eigene Standbilder an fester Stelle):
  node werkzeuge/ki-medien.js filmteile --video b1.mp4 --video b2.mp4 --scharf --extra 1=leute-anfang.jpg@3 \
       --extra 1=leute-ende.jpg@117 --aus website-neu/assets/filme/bad
*/
'use strict';
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

/* Im Container läuft alles über einen Proxy. Node liest HTTPS_PROXY nur mit NODE_USE_ENV_PROXY=1. */
if ((process.env.HTTPS_PROXY || process.env.https_proxy) && !process.env.NODE_USE_ENV_PROXY) {
  const r = spawnSync(process.execPath, process.argv.slice(1), { stdio: 'inherit', env: Object.assign({}, process.env, { NODE_USE_ENV_PROXY: '1', NODE_NO_WARNINGS: '1' }) });
  process.exit(r.status == null ? 1 : r.status);
}

const QUEUE = 'https://queue.fal.run/';
const KEY = process.env.FAL_KEY || 'proxy';   /* im Container ersetzt der Proxy den Wert */
const MODELLE = {
  bild: 'google/nano-banana-3',
  bearbeiten: 'google/nano-banana-3/edit',
  video: 'kling/v4/image-to-video'
};

/* ---------- Argumente ---------- */
function args(list) {
  const o = { _: [] };
  for (let i = 0; i < list.length; i++) {
    const a = list[i];
    if (!a.startsWith('--')) { o._.push(a); continue; }
    const k = a.slice(2), v = list[i + 1] && !list[i + 1].startsWith('--') ? list[++i] : true;
    if (o[k] === undefined) o[k] = v;
    else o[k] = [].concat(o[k], v);
  }
  return o;
}
function many(v) { return v === undefined ? [] : [].concat(v); }
function fail(msg) { console.error('Fehler: ' + msg); process.exit(1); }
function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

/* ---------- fal.ai ---------- */
async function http(url, opt) {
  const res = await fetch(url, opt);
  const text = await res.text();
  let json = null;
  try { json = JSON.parse(text); } catch (e) { /* kein JSON */ }
  if (!res.ok) {
    const detail = json ? JSON.stringify(json.detail || json.error || json).slice(0, 1500) : text.slice(0, 500);
    const err = new Error('HTTP ' + res.status + ' bei ' + url.split('?')[0] + ': ' + detail);
    err.status = res.status;
    throw err;
  }
  return json;
}
function headers() { return { Authorization: 'Key ' + KEY, 'Content-Type': 'application/json' }; }

async function run(model, input, label) {
  const t0 = Date.now();
  const sub = await http(QUEUE + model, { method: 'POST', headers: headers(), body: JSON.stringify(input) });
  if (!sub || !sub.request_id) throw new Error('Keine Auftragsnummer von fal.ai erhalten.');
  process.stdout.write((label || model) + ': Auftrag ' + sub.request_id + ' ');
  let last = '';
  for (;;) {
    await sleep(4000);
    let st;
    try { st = await http(sub.status_url + '?logs=0', { headers: headers() }); }
    catch (e) { if (e.status >= 500) continue; throw e; }
    if (st.status !== last) { process.stdout.write('[' + st.status + ']'); last = st.status; } else process.stdout.write('.');
    if (st.status === 'COMPLETED') break;
    if (Date.now() - t0 > 40 * 60 * 1000) throw new Error('Zeitüberschreitung (40 Minuten).');
  }
  const out = await http(sub.response_url, { headers: headers() });
  console.log(' fertig nach ' + Math.round((Date.now() - t0) / 1000) + ' s');
  return out;
}

/* Bilder: Datei → URL. Von fal.ai erzeugte Bilder haben eine .fal.json daneben mit der URL. */
const MIME = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp' };
function asUrl(file) {
  if (/^https?:\/\//.test(file)) return file;
  if (!fs.existsSync(file)) fail('Datei fehlt: ' + file);
  const side = file + '.fal.json';
  if (fs.existsSync(side)) {
    try {
      const s = JSON.parse(fs.readFileSync(side, 'utf8'));
      if (s.url && s.size === fs.statSync(file).size) return s.url;
    } catch (e) { /* neu hochladen */ }
  }
  const mime = MIME[path.extname(file).toLowerCase()];
  if (!mime) fail('Nur PNG, JPG oder WebP: ' + file);
  return 'data:' + mime + ';base64,' + fs.readFileSync(file).toString('base64');
}
async function save(url, file) {
  const res = await fetch(url);
  if (!res.ok) throw new Error('Download fehlgeschlagen (' + res.status + '): ' + url);
  const buf = Buffer.from(await res.arrayBuffer());
  fs.mkdirSync(path.dirname(path.resolve(file)), { recursive: true });
  fs.writeFileSync(file, buf);
  fs.writeFileSync(file + '.fal.json', JSON.stringify({ url: url, size: buf.length, at: new Date().toISOString() }, null, 1));
  console.log('  gespeichert: ' + file + ' (' + Math.round(buf.length / 1024) + ' KB)');
}
function promptOf(o) {
  if (o['prompt-datei']) return fs.readFileSync(o['prompt-datei'], 'utf8').trim();
  if (typeof o.prompt === 'string') return o.prompt;
  fail('Es fehlt --prompt "..." oder --prompt-datei datei.txt');
}

/* ---------- Befehle ---------- */
async function bild(o) {
  if (!o.aus) fail('Es fehlt --aus datei.png');
  const inputs = many(o.bild);
  const model = o.modell || (inputs.length ? MODELLE.bearbeiten : MODELLE.bild);
  const input = {
    prompt: promptOf(o),
    num_images: +(o.anzahl || 1),
    resolution: o.aufloesung || '2K',
    output_format: o.typ || 'png'
  };
  if (o.format) input.aspect_ratio = o.format;
  if (o.seed) input.seed = +o.seed;
  if (inputs.length) input.image_urls = inputs.map(asUrl);
  if (o.json) Object.assign(input, JSON.parse(o.json));
  const out = await run(model, input, 'Bild');
  const imgs = (out && out.images) || [];
  if (!imgs.length) throw new Error('Kein Bild erhalten: ' + JSON.stringify(out).slice(0, 500));
  const ext = path.extname(o.aus), base = o.aus.slice(0, o.aus.length - ext.length);
  for (let i = 0; i < imgs.length; i++) await save(imgs[i].url, imgs.length > 1 ? base + '-' + (i + 1) + ext : o.aus);
  if (out.description) console.log('  Beschreibung: ' + out.description);
}

/* Feldnamen je Modell: Startbild, Endbild, Zwischenbilder */
function videoInput(model, o) {
  const start = o.start && asUrl(o.start), end = o.ende && asUrl(o.ende), mid = many(o.zwischen).map(asUrl);
  const prompt = o.prompt || o['prompt-datei'] ? promptOf(o) : '';
  const dauer = +(o.dauer || 10);
  let input;
  if (/^kling\/v4/.test(model)) {
    input = { start_image_url: start, duration: dauer, resolution: o.aufloesung || '1080p' };
    if (end) input.end_image_url = end;
    if (mid.length) input.middle_image_urls = mid;
    if (prompt) input.prompt = prompt;
  } else if (/veo3\.1\/.*first-last-frame/.test(model)) {
    if (mid.length) fail('Veo kann keine Zwischenbilder. Kling 4.0 nehmen oder in Teilen rechnen.');
    input = { first_frame_url: start, last_frame_url: end, prompt: prompt, duration: (dauer >= 8 ? 8 : dauer >= 6 ? 6 : 4) + 's', resolution: o.aufloesung || '1080p', generate_audio: false };
  } else if (/seedance/.test(model)) {
    if (mid.length) fail('Seedance kann keine Zwischenbilder. Kling 4.0 nehmen oder in Teilen rechnen.');
    input = { image_url: start, prompt: prompt, duration: String(dauer), resolution: o.aufloesung || '1080p', generate_audio: false };
    if (end) input.end_image_url = end;
  } else if (/gemini-omni-flash|minimax\/h3|happy-wan/.test(model)) {
    /* Google Gemini Omni Flash (Rangliste Dez. 2026 vorne), MiniMax H3, Wan: Startbild, optional Endbild */
    if (mid.length) fail('Dieses Modell kann keine Zwischenbilder. Kling 4.0 nehmen oder in Teilen rechnen.');
    const minimax = /minimax/.test(model);
    input = { prompt: prompt, duration: dauer, resolution: o.aufloesung || (minimax ? '1080P' : '1080p') };
    input[/happy-wan/.test(model) ? 'start_image_url' : 'image_url'] = start;
    if (end) input.end_image_url = end;
    if (minimax) input.prompt_expansion_mode = 'disabled';
    else if (o.format) input.aspect_ratio = o.format;   /* Gemini: 16:9 oder 9:16 (Handy) */
  } else {
    input = {};
  }
  if (o.json) Object.assign(input, JSON.parse(o.json));
  return input;
}
async function video(o) {
  if (!o.aus) fail('Es fehlt --aus datei.mp4');
  if (!o.start && !o.json) fail('Es fehlt --start bild.png');
  const model = o.modell || MODELLE.video;
  const out = await run(model, videoInput(model, o), 'Video');
  const v = out && (out.video || (out.videos && out.videos[0]));
  if (!v || !v.url) throw new Error('Kein Video erhalten: ' + JSON.stringify(out).slice(0, 500));
  await save(v.url, o.aus);
}

function ff(argv) {
  const r = spawnSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y'].concat(argv), { stdio: 'inherit' });
  if (r.status !== 0) fail('ffmpeg ist fehlgeschlagen.');
}
function probe(file) {
  const r = spawnSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height:format=duration', '-of', 'json', file], { encoding: 'utf8' });
  if (r.status !== 0) fail('ffprobe kann ' + file + ' nicht lesen.');
  const j = JSON.parse(r.stdout);
  return { w: j.streams[0].width, h: j.streams[0].height, d: +j.format.duration };
}
function bildfolge(o) {
  const vids = many(o.video);
  if (!vids.length || !o.aus) fail('Aufruf: bildfolge --video a.mp4 [--video b.mp4] --aus ordner [--breite 1600] [--bilder 180]');
  const dir = path.resolve(o.aus);
  fs.mkdirSync(dir, { recursive: true });
  fs.readdirSync(dir).filter(function (f) { return /^\d{4}\.(webp|jpg)$/.test(f); }).forEach(function (f) { fs.unlinkSync(path.join(dir, f)); });
  const info = vids.map(probe), total = info.reduce(function (s, x) { return s + x.d; }, 0);
  const ext = o.typ === 'jpg' ? 'jpg' : 'webp';
  const want = +(o.bilder || Math.min(240, Math.round(total * 12)));
  const fps = (want / total).toFixed(4);
  const breite = +(o.breite || 1600);
  const hoch = info[0].h > info[0].w;
  /* Hochformat: Breite ist die kurze Seite */
  const scale = hoch ? 'scale=' + Math.round(breite * 9 / 16 / 2) * 2 + ':-2' : 'scale=' + breite + ':-2';
  const inArgs = [];
  vids.forEach(function (v) { inArgs.push('-i', v); });
  const concat = vids.length > 1
    ? vids.map(function (v, i) { return '[' + i + ':v]setsar=1,' + (i ? 'scale=' + info[0].w + ':' + info[0].h + ',' : '') + 'format=yuv420p[v' + i + ']'; }).join(';') + ';' +
      vids.map(function (v, i) { return '[v' + i + ']'; }).join('') + 'concat=n=' + vids.length + ':v=1:a=0[c];[c]'
    : '[0:v]';
  const q = ext === 'webp' ? ['-c:v', 'libwebp', '-quality', String(o.qualitaet || 72), '-compression_level', '6'] : ['-q:v', String(o.qualitaet || 4)];
  ff(inArgs.concat(['-filter_complex', concat + 'fps=' + fps + ',' + scale + ',setsar=1[o]', '-map', '[o]'], q, ['-start_number', '0', path.join(dir, '%04d.' + ext)]));
  const files = fs.readdirSync(dir).filter(function (f) { return new RegExp('^\\d{4}\\.' + ext + '$').test(f); }).sort();
  const first = probe(path.join(dir, files[0]));
  const size = files.reduce(function (s, f) { return s + fs.statSync(path.join(dir, f)).size; }, 0);
  const rel = path.relative(path.resolve(o.website || 'website-neu'), dir).split(path.sep).join('/') + '/';
  const manifest = { base: rel, count: files.length, width: first.w, height: first.h, ext: ext, pad: 4 };
  fs.writeFileSync(path.join(dir, 'manifest.json'), JSON.stringify(manifest) + '\n');
  console.log(files.length + ' Bilder, ' + first.w + ' x ' + first.h + ', zusammen ' + (size / 1048576).toFixed(1) + ' MB');
  console.log('Für content.js (story.bilderfolge' + (hoch ? 'Hoch' : '') + '):');
  console.log(JSON.stringify(manifest));
}

/* Filmteile für den Bauablauf: pro Übergang zwischen zwei Bildern ein kurzer Film (Teil 1 = Bild 1 → Bild 2 usw.).
   Aus jedem Teil gleichmässig verteilte Einzelbilder, quer für den PC (d/) und als Ausschnitt für das Handy (m/).
   Schreibt film.json. Beim Ablauf in content.js eintragen: "film": "assets/filme/<name>" (oder im Admin). */
function bildzahl(file) {
  let r = spawnSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=nb_frames', '-of', 'csv=p=0', file], { encoding: 'utf8' });
  let n = parseInt(r.stdout, 10);
  if (!(n > 0)) {
    r = spawnSync('ffprobe', ['-v', 'error', '-count_frames', '-select_streams', 'v:0', '-show_entries', 'stream=nb_read_frames', '-of', 'csv=p=0', file], { encoding: 'utf8' });
    n = parseInt(r.stdout, 10);
  }
  if (!(n > 1)) fail('Kann die Bilder von ' + file + ' nicht zählen.');
  return n;
}
/* Bewegung pro Bild: Unterschied zwischen dem Bild davor und danach (99.5 %-Wert, 12er-Blöcke, 441 px breit, grau).
   Viel Bewegung heisst im KI-Film fast immer: Person verschwommen oder halb durchsichtig. */
function graubilder(v, w) {
  const r = spawnSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-i', v, '-vf', 'scale=' + w + ':-2,format=gray', '-f', 'rawvideo', '-'], { maxBuffer: 1 << 30 });
  if (r.status !== 0) fail('ffmpeg kann ' + v + ' nicht lesen.');
  return r.stdout;
}
function graubild(bild, w, h) {
  const r = spawnSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-i', bild, '-vf', 'scale=' + w + ':' + h + ',format=gray', '-f', 'rawvideo', '-'], { maxBuffer: 1 << 28 });
  if (r.status !== 0) fail('ffmpeg kann ' + bild + ' nicht lesen.');
  return r.stdout;
}
function bewegung(buf, w, h) {
  const N = w * h, n = Math.floor(buf.length / N), m = [], R = 6;
  for (let i = 0; i < n; i++) {
    const a = Math.max(0, i - 1) * N, b = Math.min(n - 1, i + 1) * N;
    /* Summenbild der Unterschiede, dann Mittel in 12 x 12 Blöcken */
    const S = new Float64Array((w + 1) * (h + 1));
    for (let y = 0; y < h; y++) {
      let z = 0;
      for (let x = 0; x < w; x++) {
        z += Math.abs(buf[b + y * w + x] - buf[a + y * w + x]);
        S[(y + 1) * (w + 1) + x + 1] = S[y * (w + 1) + x + 1] + z;
      }
    }
    const v = [];
    for (let y = 0; y < h; y += 2) for (let x = 0; x < w; x += 2) {
      const x0 = Math.max(0, x - R), x1 = Math.min(w, x + R), y0 = Math.max(0, y - R), y1 = Math.min(h, y + R);
      v.push((S[y1 * (w + 1) + x1] - S[y0 * (w + 1) + x1] - S[y1 * (w + 1) + x0] + S[y0 * (w + 1) + x0]) / ((x1 - x0) * (y1 - y0)));
    }
    v.sort(function (p, q) { return p - q; });
    m.push(v[Math.floor(v.length * 0.995)]);
  }
  return m;
}
/* Unschärfe der Personen pro Bild (Verfahren nach Crete: wie viel Kante geht beim zusätzlichen Weichzeichnen noch verloren?).
   Gemessen nur dort, wo sich das Bild vom Zeit-Median (±12 Bilder) unterscheidet, also bei den Personen.
   Ergebnis 0 (scharf) bis 1 (ganz verschwommen), null = keine Person im Bild. Bilder 882 px breit, grau. */
function kasten(src, w, h, rx, ry, out) {
  /* Mittelwert über ein Rechteck (2rx+1) x (2ry+1), Rand wird abgeschnitten */
  const S = new Float64Array((w + 1) * (h + 1));
  for (let y = 0; y < h; y++) {
    let z = 0;
    for (let x = 0; x < w; x++) { z += src[y * w + x]; S[(y + 1) * (w + 1) + x + 1] = S[y * (w + 1) + x + 1] + z; }
  }
  for (let y = 0; y < h; y++) {
    const y0 = Math.max(0, y - ry), y1 = Math.min(h, y + ry + 1);
    for (let x = 0; x < w; x++) {
      const x0 = Math.max(0, x - rx), x1 = Math.min(w, x + rx + 1);
      out[y * w + x] = (S[y1 * (w + 1) + x1] - S[y0 * (w + 1) + x1] - S[y1 * (w + 1) + x0] + S[y0 * (w + 1) + x0]) / ((x1 - x0) * (y1 - y0));
    }
  }
  return out;
}
function unschaerfe(buf, w, h) {
  const N = w * h, n = Math.floor(buf.length / N), R = 12, out = [];
  const med = new Float32Array(N), tmp = new Float32Array(16), D = new Float32Array(N), T = new Float32Array(N), I = new Float32Array(N), B = new Float32Array(N);
  for (let i = 0; i < n; i++) {
    const st = [];
    for (let k = Math.max(0, i - R); k <= Math.min(n - 1, i + R); k += 2) st.push(k * N);
    const L = st.length, h1 = (L - 1) >> 1, h2 = L >> 1;
    for (let p = 0; p < N; p++) {
      for (let k = 0; k < L; k++) {
        const v = buf[st[k] + p];
        let j = k - 1;
        while (j >= 0 && tmp[j] > v) { tmp[j + 1] = tmp[j]; j--; }
        tmp[j + 1] = v;
      }
      med[p] = (tmp[h1] + tmp[h2]) / 2;
      I[p] = buf[i * N + p];
      D[p] = Math.abs(I[p] - med[p]);
    }
    /* weich (zweimal 5 x 5), Schwelle, öffnen (5 x 5), Anteil prüfen, etwas grösser machen */
    kasten(kasten(D, w, h, 2, 2, T), w, h, 2, 2, D);
    for (let p = 0; p < N; p++) T[p] = D[p] > 18 ? 1 : 0;
    kasten(T, w, h, 2, 2, D);
    for (let p = 0; p < N; p++) T[p] = D[p] > 0.999 ? 1 : 0;
    kasten(T, w, h, 2, 2, D);
    let flaeche = 0;
    for (let p = 0; p < N; p++) { T[p] = D[p] > 0.001 ? 1 : 0; flaeche += T[p]; }
    if (flaeche / N < 0.004) { out.push(null); continue; }
    kasten(T, w, h, 2, 2, D);
    /* Kanten waagrecht und senkrecht, im Original und weichgezeichnet (9 Bildpunkte) */
    let sIh = 0, sVh = 0, sIv = 0, sVv = 0;
    kasten(I, w, h, 4, 0, B);
    for (let y = 0; y < h; y++) for (let x = 1; x < w; x++) {
      const p = y * w + x;
      if (D[p] <= 0.001) continue;
      const dI = Math.abs(I[p] - I[p - 1]), dB = Math.abs(B[p] - B[p - 1]);
      sIh += dI; sVh += Math.max(0, dI - dB);
    }
    kasten(I, w, h, 0, 4, B);
    for (let y = 1; y < h; y++) for (let x = 0; x < w; x++) {
      const p = y * w + x;
      if (D[p] <= 0.001) continue;
      const dI = Math.abs(I[p] - I[p - w]), dB = Math.abs(B[p] - B[p - w]);
      sIv += dI; sVv += Math.max(0, dI - dB);
    }
    out.push(sIh < 1 || sIv < 1 ? 0 : Math.max((sIh - sVh) / sIh, (sIv - sVv) / sIv));
  }
  return out;
}
/* Scharfe Bilder wählen: Anfang und Ende immer, dazwischen pro Zeitfenster das ruhigste unter der Schwelle
   (und, wenn gemessen, nur Bilder mit scharfen Personen) */
function scharfWaehlen(m, schwelle, maxb, u, uschwelle) {
  const n = m.length, aus = [0], slots = maxb - 1, gap = 3;
  for (let s = 1; s < slots; s++) {
    const a = Math.round(s * (n - 1) / slots - (n - 1) / slots / 2), b = Math.round(s * (n - 1) / slots + (n - 1) / slots / 2);
    let best = -1;
    for (let i = Math.max(a, 0); i < b; i++) {
      if (m[i] > schwelle || i - aus[aus.length - 1] < gap || n - 1 - i < gap) continue;
      if (u && u[i] !== null && u[i] > uschwelle) continue;
      if (best < 0 || m[i] < m[best]) best = i;
    }
    if (best >= 0) aus.push(best);
  }
  aus.push(n - 1);
  return aus;
}
function filmteile(o) {
  const vids = many(o.video);
  if (!vids.length || !o.aus) fail('Aufruf: filmteile --video teil1.mp4 [--video teil2.mp4 ...] --aus website-neu/assets/filme/name [--bilder 25] [--breite 1120] [--handy 640] [--fokus 0.53] [--scharf [45]] [--unschaerfe 0.34|0] [--ohne 3=60-92] [--extra 5=bild.jpg[@zeit]] [--blende]');
  const dir = path.resolve(o.aus);
  const scharf = o.scharf !== undefined, schwelle = scharf && o.scharf !== true ? +o.scharf : 45;
  /* Personen-Unschärfe (0 = aus): Bilder mit verschwommenen Personen fallen weg */
  const uschwelle = o.unschaerfe === undefined || o.unschaerfe === true ? 0.34 : +o.unschaerfe;
  const B = Math.max(3, Math.min(60, +(o.bilder || (scharf ? 14 : 25))));
  const breite = +(o.breite || 1120), handy = +(o.handy || 640), fokus = +(o.fokus || 0.53), q = String(o.qualitaet || 60);
  /* Filmbilder, die nach Sichtkontrolle nicht in Frage kommen (verschwommene Personen): --ohne 3=60-92 --ohne 1=49,53 */
  const ohne = {};
  many(o.ohne).forEach(function (e) {
    const mm = /^(\d+)=([\d,\-]+)$/.exec(String(e));
    if (!mm) fail('--ohne braucht teil=bilder, z.B. --ohne 3=60-92 oder --ohne 1=49,53 (' + e + ')');
    const set = ohne[+mm[1]] = ohne[+mm[1]] || {};
    mm[2].split(',').forEach(function (t) {
      const r = t.split('-').map(Number);
      for (let k = r[0]; k <= (r.length > 1 ? r[1] : r[0]); k++) set[k] = true;
    });
  });
  /* Zusatzbilder (scharfe Standbilder, z.B. Zwischenbilder für Kling) pro Teil: --extra 5=z-t5a.jpg
     Mit @zeit an einer festen Stelle (Bildnummer im Video): --extra 5=leute.jpg@3 */
  const extra = {};
  many(o.extra).forEach(function (e) {
    const mm = /^(\d+)=(.+?)(?:@(\d+))?$/.exec(String(e));
    if (!mm || !fs.existsSync(mm[2])) fail('--extra braucht teil=bild oder teil=bild@zeit, z.B. --extra 5=z-t5a.jpg (' + e + ')');
    (extra[+mm[1]] = extra[+mm[1]] || []).push({ bild: mm[2], zeit: mm[3] === undefined ? -1 : +mm[3] });
  });
  /* Handy: halbe Bildbreite, das reicht im Hochformat bis zum Seitenverhältnis 3:4. Lage wie object-position im CSS (53 %). */
  const anteil = 0.5;
  ['d', 'm'].forEach(function (s) {
    fs.mkdirSync(path.join(dir, s), { recursive: true });
    fs.readdirSync(path.join(dir, s)).filter(function (f) { return /^\d+-\d+\.webp$/.test(f); }).forEach(function (f) { fs.unlinkSync(path.join(dir, s, f)); });
  });
  const tmp = fs.mkdtempSync(path.join(require('os').tmpdir(), 'filmteile-'));
  let mx = 0, mw = 0;
  const zahlen = [];
  vids.forEach(function (v, i) {
    const info = probe(v), n = bildzahl(v);
    const cw = Math.floor(info.w * anteil / 2) * 2, cx = Math.floor(info.w * fokus * (1 - anteil));
    if (!i) { mx = cx / info.w; mw = cw / info.w; }
    let idx = [];
    if (scharf) {
      const gw = 441, gh = Math.round(info.h * gw / info.w / 2) * 2;
      const buf = graubilder(v, gw), m = bewegung(buf, gw, gh);
      const uw = 882, uh = Math.round(info.h * uw / info.w / 2) * 2;
      const u = uschwelle > 0 ? unschaerfe(graubilder(v, uw), uw, uh) : null;
      if (ohne[i + 1]) Object.keys(ohne[i + 1]).forEach(function (k) { if (+k > 0 && +k < n - 1 && +k < m.length) m[+k] = Infinity; });
      idx = scharfWaehlen(m, schwelle, B, u, uschwelle);
      /* Zusatzbilder an die passende Stelle im Film setzen (dort, wo der Film dem Bild am nächsten ist) */
      (extra[i + 1] || []).forEach(function (x) {
        let best = x.zeit;
        if (best < 0) {
          const g = graubild(x.bild, gw, gh), N = gw * gh, nn = Math.floor(buf.length / N);
          let bestV = Infinity;
          for (let k = 0; k < nn; k++) {
            let z = 0;
            for (let p = 0; p < N; p += 3) z += Math.abs(buf[k * N + p] - g[p]);
            if (z < bestV) { bestV = z; best = k; }
          }
        }
        best = Math.max(0, Math.min(n - 1, best));
        /* ein gewähltes Filmbild, das zu nahe liegt, weicht dem Standbild */
        idx = idx.filter(function (k) { return typeof k !== 'number' || Math.abs(k - best) >= 3 || k === 0 || k === n - 1; });
        idx.push({ bild: x.bild, zeit: best });
      });
      idx.sort(function (a, b) { return (typeof a === 'number' ? a : a.zeit) - (typeof b === 'number' ? b : b.zeit); });
      console.log('  Teil ' + (i + 1) + ': scharf ' + idx.map(function (k) { return typeof k === 'number' ? k + '(' + Math.round(m[k]) + (u && u[k] !== null ? '/' + u[k].toFixed(2) : '') + ')' : path.basename(k.bild) + '@' + k.zeit; }).join(' '));
    } else {
      for (let j = 0; j < B; j++) idx.push(Math.round(j * (n - 1) / (B - 1)));
    }
    /* Filmbilder in einen Zwischenordner, Standbilder auf die Filmgrösse bringen, dann in der richtigen Reihenfolge nummerieren */
    const nums = idx.filter(function (k) { return typeof k === 'number'; });
    const sel = "select='" + nums.map(function (k) { return 'eq(n,' + k + ')'; }).join('+') + "'";
    const webp = ['-fps_mode', 'passthrough', '-c:v', 'libwebp', '-quality', q, '-compression_level', '6', '-start_number', '1'];
    ff(['-i', v, '-vf', sel + ',scale=' + breite + ':-2,setsar=1'].concat(webp, [path.join(tmp, 'd-%03d.webp')]));
    ff(['-i', v, '-vf', sel + ',crop=' + cw + ':ih:' + cx + ':0,scale=' + handy + ':-2,setsar=1'].concat(webp, [path.join(tmp, 'm-%03d.webp')]));
    const one = ['-frames:v', '1', '-c:v', 'libwebp', '-quality', q, '-compression_level', '6'];
    let fi = 0;
    idx.forEach(function (k, j) {
      const nr = (j < 9 ? '0' : '') + (j + 1), ziel = function (s) { return path.join(dir, s, (i + 1) + '-' + nr + '.webp'); };
      if (typeof k === 'number') {
        fi++;
        const von = (fi < 10 ? '00' : fi < 100 ? '0' : '') + fi;
        fs.renameSync(path.join(tmp, 'd-' + von + '.webp'), ziel('d'));
        fs.renameSync(path.join(tmp, 'm-' + von + '.webp'), ziel('m'));
      } else {
        ff(['-i', k.bild, '-vf', 'scale=' + info.w + ':' + info.h + ',scale=' + breite + ':-2,setsar=1'].concat(one, [ziel('d')]));
        ff(['-i', k.bild, '-vf', 'scale=' + info.w + ':' + info.h + ',crop=' + cw + ':ih:' + cx + ':0,scale=' + handy + ':-2,setsar=1'].concat(one, [ziel('m')]));
      }
    });
    const zahl = fs.readdirSync(path.join(dir, 'd')).filter(function (f) { return f.indexOf((i + 1) + '-') === 0; }).length;
    if (zahl !== idx.length) fail('Teil ' + (i + 1) + ': ' + zahl + ' statt ' + idx.length + ' Bilder.');
    zahlen.push(zahl);
    if (!scharf) console.log('  Teil ' + (i + 1) + ': ' + path.basename(v) + ', ' + n + ' Bilder im Video, ' + zahl + ' übernommen');
  });
  fs.rmSync(tmp, { recursive: true, force: true });
  const d1 = probe(path.join(dir, 'd', '1-01.webp')), m1 = probe(path.join(dir, 'm', '1-01.webp'));
  const gleich = zahlen.every(function (z) { return z === zahlen[0]; });
  const film = { teile: vids.length, bilder: gleich ? zahlen[0] : zahlen, typ: 'webp', d: [d1.w, d1.h], m: [m1.w, m1.h, +mx.toFixed(4), +mw.toFixed(4)] };
  if (o.blende) film.blende = true;
  fs.writeFileSync(path.join(dir, 'film.json'), JSON.stringify(film) + '\n');
  const mb = function (s) { return (fs.readdirSync(path.join(dir, s)).reduce(function (t, f) { return t + fs.statSync(path.join(dir, s, f)).size; }, 0) / 1048576).toFixed(1); };
  console.log(vids.length + ' Teile, Bilder pro Teil: ' + zahlen.join(', ') + '. PC ' + d1.w + ' x ' + d1.h + ' (' + mb('d') + ' MB), Handy ' + m1.w + ' x ' + m1.h + ' (' + mb('m') + ' MB)');
  console.log('Beim Ablauf eintragen: "film": "' + path.relative(path.resolve(o.website || 'website-neu'), dir).split(path.sep).join('/') + '"');
}

async function schema(o) {
  const ep = o._[0];
  if (!ep) fail('Aufruf: schema <modell>, z.B. schema kling/v4/image-to-video');
  const d = await http('https://fal.ai/api/openapi/queue/openapi.json?endpoint_id=' + encodeURIComponent(ep), {});
  const comps = (d.components || {}).schemas || {};
  let inp = null;
  Object.keys(d.paths || {}).some(function (p) {
    const post = d.paths[p].post;
    const ref = post && (((post.requestBody || {}).content || {})['application/json'] || {}).schema;
    if (ref && ref.$ref) { inp = comps[ref.$ref.split('/').pop()]; return true; }
    return false;
  });
  if (!inp) fail('Kein Eingabeschema gefunden.');
  const req = inp.required || [];
  Object.keys(inp.properties).forEach(function (k) {
    const v = inp.properties[k];
    console.log((req.indexOf(k) >= 0 ? '* ' : '  ') + k + ': ' + String(v.description || '').replace(/\s+/g, ' ').slice(0, 160));
  });
}

async function pruefen() {
  const res = await fetch(QUEUE + 'kling/v4/requests/00000000-0000-0000-0000-000000000000/status', { headers: headers() });
  if (res.status === 401 || res.status === 403) fail('Schlüssel fehlt oder ist ungültig (HTTP ' + res.status + ').');
  console.log('Schlüssel wird angenommen (Testabfrage: HTTP ' + res.status + ').');
}

/* Beliebiges Modell mit eigenem JSON aufrufen (z.B. Tiefenkarte); --datei feld=pfad setzt eine Datei als URL ein.
   Gespeichert wird das erste Bild oder Video der Antwort. */
async function roh(o) {
  if (!o.modell) fail('Es fehlt --modell');
  if (!o.aus) fail('Es fehlt --aus datei');
  const input = o.json ? JSON.parse(o.json) : {};
  many(o.datei).forEach(function (x) {
    const m = /^([^=]+)=(.+)$/.exec(String(x));
    if (!m) fail('--datei feld=pfad');
    input[m[1]] = asUrl(m[2]);
  });
  const out = await run(o.modell, input, 'Auftrag');
  const f = out && (out.image || (out.images && out.images[0]) || out.video || (out.videos && out.videos[0]));
  if (!f || !f.url) throw new Error('Keine Datei in der Antwort: ' + JSON.stringify(out).slice(0, 500));
  await save(f.url, o.aus);
}

const o = args(process.argv.slice(3));
const cmd = process.argv[2];
const CMDS = { bild: bild, video: video, bildfolge: bildfolge, filmteile: filmteile, schema: schema, pruefen: pruefen, roh: roh };
if (!CMDS[cmd]) {
  console.error('Aufruf: node werkzeuge/ki-medien.js <bild|video|bildfolge|filmteile|roh|schema|pruefen> ...  (Beschreibung oben in der Datei)');
  process.exit(1);
}
Promise.resolve(CMDS[cmd](o)).catch(function (e) { fail(e.message); });
