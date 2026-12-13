#!/usr/bin/env node
/* KI-Bilder und KI-Videos über fal.ai erzeugen und für die Website aufbereiten.

Was es macht:
  bild       Bild aus Text erzeugen oder ein Bild bearbeiten (z.B. «gleiches Bad, aber im Rohbau»).
  video      Video aus Startbild, Zwischenbildern und Endbild (z.B. Grundstück → Baugrube → Rohbau → fertig).
  bildfolge  Video in Einzelbilder zerlegen (WebP) für den Bauablauf auf der Website.
             Gibt die Angaben aus, die in content.js bei story.bilderfolge eingetragen werden.
  filmteile  Kurze Filme zwischen den Bildern eines Ablaufs (Teil 1 = Bild 1 → 2 usw.) in Einzelbilder
             zerlegen, für PC und Handy. Beim Ablauf "film": "assets/filme/<name>" eintragen.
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
function filmteile(o) {
  const vids = many(o.video);
  if (!vids.length || !o.aus) fail('Aufruf: filmteile --video teil1.mp4 [--video teil2.mp4 ...] --aus website-neu/assets/filme/name [--bilder 25] [--breite 1120] [--handy 640] [--fokus 0.53]');
  const dir = path.resolve(o.aus);
  const B = Math.max(3, Math.min(60, +(o.bilder || 25)));
  const breite = +(o.breite || 1120), handy = +(o.handy || 640), fokus = +(o.fokus || 0.53), q = String(o.qualitaet || 60);
  /* Handy: halbe Bildbreite, das reicht im Hochformat bis zum Seitenverhältnis 3:4. Lage wie object-position im CSS (53 %). */
  const anteil = 0.5;
  ['d', 'm'].forEach(function (s) {
    fs.mkdirSync(path.join(dir, s), { recursive: true });
    fs.readdirSync(path.join(dir, s)).filter(function (f) { return /^\d+-\d+\.webp$/.test(f); }).forEach(function (f) { fs.unlinkSync(path.join(dir, s, f)); });
  });
  let mx = 0, mw = 0;
  vids.forEach(function (v, i) {
    const info = probe(v), n = bildzahl(v), idx = [];
    for (let j = 0; j < B; j++) idx.push(Math.round(j * (n - 1) / (B - 1)));
    const sel = "select='" + idx.map(function (k) { return 'eq(n,' + k + ')'; }).join('+') + "'";
    const cw = Math.floor(info.w * anteil / 2) * 2, cx = Math.floor(info.w * fokus * (1 - anteil));
    if (!i) { mx = cx / info.w; mw = cw / info.w; }
    const webp = ['-fps_mode', 'passthrough', '-c:v', 'libwebp', '-quality', q, '-compression_level', '6', '-start_number', '1'];
    ff(['-i', v, '-vf', sel + ',scale=' + breite + ':-2,setsar=1'].concat(webp, [path.join(dir, 'd', (i + 1) + '-%02d.webp')]));
    ff(['-i', v, '-vf', sel + ',crop=' + cw + ':ih:' + cx + ':0,scale=' + handy + ':-2,setsar=1'].concat(webp, [path.join(dir, 'm', (i + 1) + '-%02d.webp')]));
    const zahl = fs.readdirSync(path.join(dir, 'd')).filter(function (f) { return f.indexOf((i + 1) + '-') === 0; }).length;
    if (zahl !== B) fail('Teil ' + (i + 1) + ': ' + zahl + ' statt ' + B + ' Bilder.');
    console.log('  Teil ' + (i + 1) + ': ' + path.basename(v) + ', ' + n + ' Bilder im Video, ' + B + ' übernommen');
  });
  const d1 = probe(path.join(dir, 'd', '1-01.webp')), m1 = probe(path.join(dir, 'm', '1-01.webp'));
  const film = { teile: vids.length, bilder: B, typ: 'webp', d: [d1.w, d1.h], m: [m1.w, m1.h, +mx.toFixed(4), +mw.toFixed(4)] };
  fs.writeFileSync(path.join(dir, 'film.json'), JSON.stringify(film) + '\n');
  const mb = function (s) { return (fs.readdirSync(path.join(dir, s)).reduce(function (t, f) { return t + fs.statSync(path.join(dir, s, f)).size; }, 0) / 1048576).toFixed(1); };
  console.log(vids.length + ' Teile à ' + B + ' Bilder. PC ' + d1.w + ' x ' + d1.h + ' (' + mb('d') + ' MB), Handy ' + m1.w + ' x ' + m1.h + ' (' + mb('m') + ' MB)');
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

const o = args(process.argv.slice(3));
const cmd = process.argv[2];
const CMDS = { bild: bild, video: video, bildfolge: bildfolge, filmteile: filmteile, schema: schema, pruefen: pruefen };
if (!CMDS[cmd]) {
  console.error('Aufruf: node werkzeuge/ki-medien.js <bild|video|bildfolge|filmteile|schema|pruefen> ...  (Beschreibung oben in der Datei)');
  process.exit(1);
}
Promise.resolve(CMDS[cmd](o)).catch(function (e) { fail(e.message); });
