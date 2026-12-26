<?php
/*
 * Dateien hochladen (Admin-Editor) – nur angemeldet, mit Header X-CSRF-Token
 *
 * 1) Einzelne Datei (multipart/form-data, Feld «file»)
 *      POST upload.php
 *      Erlaubt: Bilder JPEG, PNG, WebP (MAX_IMAGE_MB), PDF (MAX_PDF_MB), Video MP4 (MAX_VIDEO_MB).
 *      Der Typ wird am Inhalt der Datei erkannt, nie an der Endung oder der Angabe des Browsers.
 *      SVG, HTML und alles andere wird abgelehnt.
 *      Bilder werden mit GD neu gespeichert: nach EXIF gedreht, auf IMAGE_MAX_PX verkleinert,
 *      ohne Metadaten (GPS, Kameradaten). Ohne GD wird das geprüfte Original gespeichert.
 *      Ablage: uploads/JJJJ/MM/<name>-<8 Zeichen zufällig>.<endung>
 *      → {"ok":true,"url":"uploads/2026/12/bad-1a2b3c4d.jpg","type":"image","width":1600,"height":1200}
 *        type: image | pdf | video; width/height nur bei Bildern
 *
 * 2) Bildfolge für Scroll-Videos (der Admin zerlegt das Video im Browser in Einzelbilder)
 *      POST upload.php?action=frame&set=ID&i=N     Feld «file»: JPEG oder WebP, höchstens 3 MB
 *           → uploads/frames/ID/0000.jpg (bzw. .webp)        Antwort {"ok":true}
 *      POST upload.php?action=frames_done&set=ID   JSON {"count":N,"width":W,"height":H,"ext":"jpg"}
 *           prüft, ob alle N Bilder da sind, löscht überzählige aus früheren Versuchen und
 *           schreibt uploads/frames/ID/manifest.json
 *           → {"ok":true,"base":"uploads/frames/ID/","count":N,"width":W,"height":H,"ext":"jpg",
 *              "pad":4,"createdAt":"…"}
 *      ID: 3–40 Zeichen a–z, 0–9 und -        N: 0 bis 1999
 */

declare(strict_types=1);

require __DIR__ . '/lib.php';

// Erlaubte Dateitypen (echter Typ laut Inhalt) => [Art, Endung]
const UPLOAD_TYPES = [
    'image/jpeg'      => ['image', 'jpg'],
    'image/png'       => ['image', 'png'],
    'image/webp'      => ['image', 'webp'],
    'application/pdf' => ['pdf', 'pdf'],
    'video/mp4'       => ['video', 'mp4'],
];
const FRAME_TYPES = ['image/jpeg' => 'jpg', 'image/webp' => 'webp'];
const FRAME_MAX_BYTES = 3 * 1024 * 1024;
const FRAME_MAX_COUNT = 2000;        // Einzelbilder 0 bis 1999
const IMAGE_MAX_PIXELS = 100000000;  // grössere Bilder (über 100 Megapixel) nie verarbeiten
const JPEG_QUALITY = 82;

require_method('POST');
require_admin(true);

$action = query_param('action');
if ($action === '') {
    upload_file();
} elseif ($action === 'frame') {
    upload_frame();
} elseif ($action === 'frames_done') {
    frames_done();
}
fail(400, 'Unbekannte Aktion.');

// ===========================================================================
// Endpunkte
// ===========================================================================

/** Bild, PDF oder Video hochladen. */
function upload_file(): void
{
    $file = uploaded_file();
    $mime = detect_type($file['tmp'], array_keys(UPLOAD_TYPES));
    if ($mime === '') {
        fail(415, 'Dieser Dateityp ist nicht erlaubt. Erlaubt sind Bilder (JPEG, PNG, WebP), PDF und Videos (MP4).');
    }
    $kind = UPLOAD_TYPES[$mime][0];
    $limitMb = ['image' => MAX_IMAGE_MB, 'pdf' => MAX_PDF_MB, 'video' => MAX_VIDEO_MB][$kind];
    if ($file['size'] > $limitMb * 1048576) {
        $label = ['image' => 'Das Bild', 'pdf' => 'Das PDF', 'video' => 'Das Video'][$kind];
        fail(413, $label . ' ist zu gross (' . format_mb($file['size']) . '). Erlaubt sind höchstens ' . $limitMb . ' MB.');
    }

    $sub = date('Y/m');
    $dir = UPLOAD_DIR . '/' . $sub;
    if (!ensure_dir($dir)) {
        fail(500, 'Der Ordner «uploads/» ist nicht beschreibbar. Bitte die Schreibrechte prüfen.');
    }
    $slug = slugify($file['name'], ['image' => 'bild', 'pdf' => 'dokument', 'video' => 'video'][$kind]);

    if ($kind === 'image') {
        list($name, $width, $height) = store_image($file['tmp'], $mime, $dir, $slug);
        ok(['url' => 'uploads/' . $sub . '/' . $name, 'type' => 'image', 'width' => $width, 'height' => $height]);
    }
    $name = unique_name($dir, $slug, UPLOAD_TYPES[$mime][1]);
    if (!store_uploaded($file['tmp'], $dir . '/' . $name)) {
        fail(500, 'Die Datei konnte nicht gespeichert werden. Bitte die Schreibrechte des Ordners «uploads/» prüfen.');
    }
    ok(['url' => 'uploads/' . $sub . '/' . $name, 'type' => $kind]);
}

/**
 * Ein Einzelbild einer Bildfolge hochladen. Bilder ohne Metadaten (so macht sie der Admin im Browser)
 * werden unverändert gespeichert, damit sie nicht ein zweites Mal komprimiert werden. Hat ein Bild
 * EXIF, XMP oder Kommentare (z. B. direkt von der Kamera), wird es mit GD neu gespeichert.
 */
function upload_frame(): void
{
    $set = frame_set();
    $index = query_param('i');
    if (preg_match('/^\d{1,4}$/D', $index) !== 1 || (int) $index >= FRAME_MAX_COUNT) {
        fail(400, 'Ungültige Bildnummer (erlaubt: 0 bis ' . (FRAME_MAX_COUNT - 1) . ').');
    }
    $file = uploaded_file();
    if ($file['size'] > FRAME_MAX_BYTES) {
        fail(413, 'Das Einzelbild ist zu gross (höchstens ' . format_mb(FRAME_MAX_BYTES) . ').');
    }
    $mime = detect_type($file['tmp'], array_keys(FRAME_TYPES));
    $info = $mime !== '' ? @getimagesize($file['tmp']) : false;
    if (!is_array($info) || image_type_to_mime_type((int) $info[2]) !== $mime) {
        fail(415, 'Einzelbilder müssen JPEG oder WebP sein.');
    }
    $dir = UPLOAD_DIR . '/frames/' . $set;
    if (!ensure_dir($dir)) {
        fail(500, 'Der Ordner «uploads/frames/» ist nicht beschreibbar. Bitte die Schreibrechte prüfen.');
    }
    $ext = FRAME_TYPES[$mime];
    $ziel = $dir . '/' . sprintf('%04d', (int) $index) . '.' . $ext;
    if (bild_hat_metadaten($file['tmp'], $mime)) {
        if (gd_can_process($mime) && ($ext === 'jpg' || function_exists('imagewebp'))) {
            $orientation = $mime === 'image/jpeg' ? exif_orientation($file['tmp']) : 1;
            if (reencode_image($file['tmp'], $mime, (int) $info[0], (int) $info[1], $orientation, $ziel, $ext) !== null) {
                ok();
            }
        }
        error_log('Admin-Upload: Einzelbild mit Metadaten konnte nicht neu gespeichert werden (GD fehlt), Original wird gespeichert.');
    }
    if (!store_uploaded($file['tmp'], $ziel)) {
        fail(500, 'Das Einzelbild konnte nicht gespeichert werden. Bitte die Schreibrechte des Ordners «uploads/» prüfen.');
    }
    ok();
}

/** Bildfolge abschliessen: Vollständigkeit prüfen, manifest.json schreiben. */
function frames_done(): void
{
    $set = frame_set();
    $body = read_json_body(SMALL_BODY_BYTES);
    $count = int_value($body['count'] ?? null, 1, FRAME_MAX_COUNT);
    $width = int_value($body['width'] ?? null, 1, 10000);
    $height = int_value($body['height'] ?? null, 1, 10000);
    $ext = $body['ext'] ?? 'jpg';
    $ext = $ext === 'jpeg' ? 'jpg' : $ext;
    if ($count === null || $width === null || $height === null || !in_array($ext, FRAME_TYPES, true)) {
        fail(400, 'Ungültige Angaben: count (1–' . FRAME_MAX_COUNT . '), width, height (1–10000) und ext (jpg oder webp) nötig.');
    }
    $dir = UPLOAD_DIR . '/frames/' . $set;
    if (!is_dir($dir)) {
        fail(404, 'Diese Bildfolge gibt es nicht. Bitte zuerst die Einzelbilder hochladen.');
    }

    $missing = [];
    for ($i = 0; $i < $count; $i++) {
        if (!is_file($dir . '/' . sprintf('%04d', $i) . '.' . $ext)) {
            $missing[] = $i;
        }
    }
    if ($missing) {
        fail(422, 'Es fehlen ' . count($missing) . ' von ' . $count . ' Einzelbildern (z. B. Nr. '
            . implode(', ', array_slice($missing, 0, 5)) . '). Bitte nochmals hochladen.',
            ['missing' => array_slice($missing, 0, 200)]);
    }

    // Überzählige Bilder aus einem früheren Versuch (höhere Nummer oder anderes Format) löschen
    foreach ((array) scandir($dir) as $entry) {
        if (is_string($entry) && preg_match('/^(\d{4})\.(jpg|webp)$/D', $entry, $m) === 1
            && ((int) $m[1] >= $count || $m[2] !== $ext)) {
            @unlink($dir . '/' . $entry);
        }
    }

    $manifest = [
        'base'      => 'uploads/frames/' . $set . '/',
        'count'     => $count,
        'width'     => $width,
        'height'    => $height,
        'ext'       => $ext,
        'pad'       => 4,
        'createdAt' => date('c'),
    ];
    if (!atomic_write($dir . '/manifest.json', json_encode($manifest, JSON_PRETTY_PRINT | JSON_FLAGS) . "\n")) {
        fail(500, 'manifest.json konnte nicht geschrieben werden. Bitte die Schreibrechte des Ordners «uploads/» prüfen.');
    }
    ok($manifest);
}

// ===========================================================================
// Prüfen
// ===========================================================================

/**
 * Hochgeladene Datei aus dem Feld «file» prüfen.
 * Gibt ['tmp' => Pfad, 'name' => Originalname, 'size' => Byte] zurück, sonst Abbruch mit Meldung.
 */
function uploaded_file(): array
{
    $postMax = ini_bytes((string) ini_get('post_max_size'));
    if (empty($_FILES) && $postMax > 0 && (int) ($_SERVER['CONTENT_LENGTH'] ?? 0) > $postMax) {
        fail(413, 'Die Datei ist grösser als die Grenze des Servers (post_max_size = ' . ini_get('post_max_size')
            . '). Bitte eine kleinere Datei wählen oder die Grenze beim Hoster erhöhen lassen.');
    }
    $file = $_FILES['file'] ?? null;
    if (!is_array($file) || !isset($file['error']) || is_array($file['error'])) {
        fail(400, 'Keine Datei erhalten (Feld «file»).');
    }
    $error = (int) $file['error'];
    if ($error === UPLOAD_ERR_INI_SIZE) {
        fail(413, 'Die Datei ist grösser als die Upload-Grenze des Servers (upload_max_filesize = '
            . ini_get('upload_max_filesize') . '). Bitte eine kleinere Datei wählen oder die Grenze beim Hoster erhöhen lassen.');
    }
    if ($error === UPLOAD_ERR_FORM_SIZE) {
        fail(413, 'Die Datei ist zu gross.');
    }
    if ($error === UPLOAD_ERR_PARTIAL) {
        fail(400, 'Die Datei ist nur teilweise angekommen. Bitte nochmals versuchen.');
    }
    if ($error === UPLOAD_ERR_NO_FILE) {
        fail(400, 'Keine Datei erhalten.');
    }
    if ($error !== UPLOAD_ERR_OK) {
        error_log('Admin-Upload: PHP-Upload-Fehler ' . $error . ' (temporärer Ordner/Schreibrechte/Erweiterung).');
        fail(500, 'Der Server konnte die Datei nicht zwischenspeichern. Bitte beim Hoster melden (Upload-Fehler ' . $error . ').');
    }
    $tmp = is_string($file['tmp_name'] ?? null) ? $file['tmp_name'] : '';
    if ($tmp === '' || !is_uploaded_file($tmp)) {
        fail(400, 'Keine gültige Datei erhalten.');
    }
    $size = (int) filesize($tmp);
    if ($size === 0) {
        fail(400, 'Die Datei ist leer.');
    }
    return ['tmp' => $tmp, 'name' => is_string($file['name'] ?? null) ? $file['name'] : '', 'size' => $size];
}

/**
 * Echten Dateityp am Inhalt erkennen. Die Dateisignatur (erste Bytes) und – falls vorhanden –
 * finfo müssen übereinstimmen. Gibt den MIME-Typ zurück, wenn er in $allowed steht, sonst ''.
 */
function detect_type(string $path, array $allowed): string
{
    $type = signature_type($path);
    if ($type === '' || !in_array($type, $allowed, true)) {
        return '';
    }
    $mime = '';
    try {
        if (class_exists('finfo')) {
            $finfo = new finfo(FILEINFO_MIME_TYPE);
            $mime = (string) @$finfo->file($path);
        }
    } catch (Throwable $e) {
        $mime = '';
    }
    if ($mime === '') {
        error_log('Admin-Upload: finfo nicht verfügbar, Prüfung nur über die Dateisignatur.');
        return $type;
    }
    // Andere Namen für dieselben Typen
    $alias = ['image/pjpeg' => 'image/jpeg', 'image/x-webp' => 'image/webp',
              'application/x-pdf' => 'application/pdf', 'video/x-m4v' => 'video/mp4'];
    $mime = $alias[$mime] ?? $mime;
    return $mime === $type ? $type : '';
}

/** Dateityp anhand der ersten Bytes (nur die erlaubten Typen), sonst ''. */
function signature_type(string $path): string
{
    $handle = @fopen($path, 'rb');
    if ($handle === false) {
        return '';
    }
    $head = (string) fread($handle, 16);
    fclose($handle);
    if (strncmp($head, "\xFF\xD8\xFF", 3) === 0) {
        return 'image/jpeg';
    }
    if (strncmp($head, "\x89PNG\r\n\x1A\n", 8) === 0) {
        return 'image/png';
    }
    if (strncmp($head, 'RIFF', 4) === 0 && substr($head, 8, 4) === 'WEBP') {
        return 'image/webp';
    }
    if (strncmp($head, '%PDF-', 5) === 0) {
        return 'application/pdf';
    }
    // MP4: «ftyp» ab Byte 4; QuickTime (.mov) und Bildformate wie HEIC/AVIF ausschliessen
    if (substr($head, 4, 4) === 'ftyp'
        && preg_match('/^(qt  |hei[cxms]|hev[cx]|mif1|msf1|avi[fs]|crx )$/D', substr($head, 8, 4)) !== 1) {
        return 'video/mp4';
    }
    return '';
}

/** Name der Bildfolge aus ?set=… (3–40 Zeichen a–z, 0–9, -). */
function frame_set(): string
{
    $set = query_param('set');
    if (preg_match('/^[a-z0-9-]{3,40}$/D', $set) !== 1) {
        fail(400, 'Ungültiger Name der Bildfolge (3–40 Zeichen: a–z, 0–9 und -).');
    }
    return $set;
}

/** Ganze Zahl aus JSON (auch 12.0 oder "12") zwischen $min und $max, sonst null. */
function int_value($value, int $min, int $max): ?int
{
    if (is_float($value) && is_finite($value) && floor($value) === $value && abs($value) < 1e9) {
        $value = (int) $value;
    } elseif (is_string($value) && preg_match('/^\d{1,9}$/D', $value) === 1) {
        $value = (int) $value;
    }
    return is_int($value) && $value >= $min && $value <= $max ? $value : null;
}

// ===========================================================================
// Speichern
// ===========================================================================

/**
 * Dateiname aus dem Originalnamen: Kleinbuchstaben, a–z, 0–9 und Bindestriche,
 * ä → ae, ö → oe, ü → ue, höchstens 40 Zeichen. Leer → $fallback.
 */
function slugify(string $filename, string $fallback): string
{
    $name = str_replace('\\', '/', $filename);
    $slash = strrpos($name, '/');
    if ($slash !== false) {
        $name = substr($name, $slash + 1);
    }
    $dot = strrpos($name, '.');
    if ($dot !== false && $dot > 0) {
        $name = substr($name, 0, $dot);
    }
    if (preg_match('//u', $name) !== 1) {
        $name = ''; // kein gültiges UTF-8
    }
    if ($name !== '' && class_exists('Normalizer')) {
        $normalized = Normalizer::normalize($name, Normalizer::FORM_C); // macOS: ä als a + ¨
        if (is_string($normalized)) {
            $name = $normalized;
        }
    }
    $name = strtr($name, ['Ä' => 'Ae', 'Ö' => 'Oe', 'Ü' => 'Ue', 'ä' => 'ae', 'ö' => 'oe', 'ü' => 'ue']);
    $name = (string) preg_replace('/([aouAOU])\x{0308}/u', '$1e', $name); // zerlegte Umlaute ohne intl
    $name = function_exists('mb_strtolower') ? mb_strtolower($name, 'UTF-8') : strtolower($name);
    $name = strtr($name, [
        'ß' => 'ss', 'à' => 'a', 'á' => 'a', 'â' => 'a', 'ã' => 'a', 'å' => 'a', 'ā' => 'a', 'æ' => 'ae',
        'ç' => 'c', 'č' => 'c', 'ć' => 'c', 'è' => 'e', 'é' => 'e', 'ê' => 'e', 'ë' => 'e', 'ē' => 'e',
        'ė' => 'e', 'ę' => 'e', 'ì' => 'i', 'í' => 'i', 'î' => 'i', 'ï' => 'i', 'ł' => 'l', 'ñ' => 'n',
        'ń' => 'n', 'ò' => 'o', 'ó' => 'o', 'ô' => 'o', 'õ' => 'o', 'ø' => 'o', 'ō' => 'o', 'œ' => 'oe',
        'ù' => 'u', 'ú' => 'u', 'û' => 'u', 'ū' => 'u', 'ý' => 'y', 'ÿ' => 'y', 'š' => 's', 'ś' => 's',
        'ž' => 'z', 'ź' => 'z', 'ż' => 'z', 'đ' => 'd', 'ð' => 'd', 'þ' => 'th',
    ]);
    $name = (string) preg_replace('/\p{Mn}+/u', '', $name); // übrige Akzentzeichen
    $name = trim((string) preg_replace('/[^a-z0-9]+/', '-', $name), '-');
    if (strlen($name) > 40) {
        $name = rtrim(substr($name, 0, 40), '-');
    }
    return $name !== '' ? $name : $fallback;
}

/** Freier Dateiname <slug>-<8 Hex-Zeichen>.<endung> im Ordner. */
function unique_name(string $dir, string $slug, string $ext): string
{
    do {
        $name = $slug . '-' . bin2hex(random_bytes(4)) . '.' . $ext;
    } while (file_exists($dir . '/' . $name));
    return $name;
}

/** Hochgeladene Datei unverändert ablegen (zuerst unter temporärem Namen, dann umbenennen). */
function store_uploaded(string $tmp, string $target): bool
{
    $part = dirname($target) . '/.' . basename($target) . '.' . bin2hex(random_bytes(4)) . '.tmp';
    if (!@move_uploaded_file($tmp, $part)) {
        return false;
    }
    @chmod($part, 0644);
    if (!@rename($part, $target)) {
        @unlink($part);
        return false;
    }
    return true;
}

// ===========================================================================
// Bilder
// ===========================================================================

/**
 * Bild speichern. Mit GD neu kodiert (gedreht, verkleinert, ohne Metadaten); ohne GD oder
 * wenn GD ein WebP nicht lesen kann (z. B. animiert): geprüftes Original.
 * Gibt [Dateiname, Breite, Höhe] zurück.
 */
function store_image(string $tmp, string $mime, string $dir, string $slug): array
{
    $info = @getimagesize($tmp);
    if (!is_array($info) || image_type_to_mime_type((int) $info[2]) !== $mime || $info[0] < 1 || $info[1] < 1) {
        fail(415, 'Die Bilddatei ist beschädigt oder kein gültiges Bild.');
    }
    $width = (int) $info[0];
    $height = (int) $info[1];
    $orientation = $mime === 'image/jpeg' ? exif_orientation($tmp) : 1;

    if (gd_can_process($mime)) {
        $ext = $mime === 'image/png' ? 'png' : ($mime === 'image/webp' && function_exists('imagewebp') ? 'webp' : 'jpg');
        $name = unique_name($dir, $slug, $ext);
        $size = reencode_image($tmp, $mime, $width, $height, $orientation, $dir . '/' . $name, $ext);
        if ($size !== null) {
            return [$name, $size[0], $size[1]];
        }
        if ($mime !== 'image/webp') {
            fail(422, 'Das Bild konnte nicht gelesen werden (Datei beschädigt?).');
        }
        error_log('Admin-Upload: GD kann dieses WebP nicht lesen, Original wird gespeichert.');
    }

    $name = unique_name($dir, $slug, UPLOAD_TYPES[$mime][1]);
    if (!store_uploaded($tmp, $dir . '/' . $name)) {
        fail(500, 'Das Bild konnte nicht gespeichert werden. Bitte die Schreibrechte des Ordners «uploads/» prüfen.');
    }
    // EXIF-Drehung um 90°: im Browser sind Breite und Höhe vertauscht
    return $orientation >= 5 ? [$name, $height, $width] : [$name, $width, $height];
}

/** Kann GD dieses Format lesen und speichern? */
function gd_can_process(string $mime): bool
{
    if (!function_exists('imagecreatetruecolor') || !function_exists('imagecopyresampled')) {
        return false;
    }
    if ($mime === 'image/jpeg') {
        return function_exists('imagecreatefromjpeg') && function_exists('imagejpeg');
    }
    if ($mime === 'image/png') {
        return function_exists('imagecreatefrompng') && function_exists('imagepng');
    }
    return $mime === 'image/webp' && function_exists('imagecreatefromwebp')
        && (function_exists('imagewebp') || function_exists('imagejpeg'));
}

/** Hat ein JPEG oder WebP Metadaten (EXIF, XMP, IPTC, Kommentar)? Bilder aus dem Canvas haben keine. */
function bild_hat_metadaten(string $path, string $mime): bool
{
    $d = (string) @file_get_contents($path, false, null, 0, 4 * 1048576);
    $n = strlen($d);
    if ($mime === 'image/jpeg') {
        $p = 2;
        while ($p + 4 <= $n && $d[$p] === "\xFF") {
            $m = ord($d[$p + 1]);
            if ($m === 0xDA || $m === 0xD9) {
                return false;
            }
            if ($m === 0xFF || ($m >= 0xD0 && $m <= 0xD7) || $m === 0x01) {
                $p++;
                continue;
            }
            if (($m >= 0xE1 && $m <= 0xED) || $m === 0xEF || $m === 0xFE) {
                return true;
            }
            $p += 2 + (ord($d[$p + 2]) << 8 | ord($d[$p + 3]));
        }
        return false;
    }
    if ($mime === 'image/webp') {
        $p = 12;
        while ($p + 8 <= $n) {
            $art = substr($d, $p, 4);
            if ($art === 'EXIF' || $art === 'XMP ') {
                return true;
            }
            $len = (int) unpack('V', substr($d, $p + 4, 4))[1];
            $p += 8 + $len + ($len & 1);
        }
    }
    return false;
}

/** EXIF-Ausrichtung eines JPEG (1–8, 1 = normal). Ohne exif-Erweiterung immer 1. */
function exif_orientation(string $path): int
{
    if (!function_exists('exif_read_data')) {
        return 1;
    }
    try {
        $exif = @exif_read_data($path);
    } catch (Throwable $e) {
        return 1;
    }
    $value = is_array($exif) ? ($exif['Orientation'] ?? 1) : 1;
    return is_int($value) && $value >= 1 && $value <= 8 ? $value : 1;
}

/**
 * Bild mit GD neu speichern: verkleinern (längere Seite höchstens IMAGE_MAX_PX), nach EXIF drehen,
 * JPEG mit Qualität 82, PNG mit Transparenz, WebP bleibt WebP (sonst JPEG auf weissem Grund).
 * GD übernimmt keine Metadaten, damit sind EXIF und GPS entfernt.
 *
 * @return int[]|null [Breite, Höhe]; null, wenn GD die Datei nicht lesen kann
 */
function reencode_image(string $src, string $mime, int $width, int $height, int $orientation, string $target, string $ext): ?array
{
    if ($width * $height > IMAGE_MAX_PIXELS) {
        fail(422, 'Das Bild hat zu viele Pixel (' . $width . ' × ' . $height . '). Bitte vorher verkleinern.');
    }

    // Zielgrösse, gerechnet in der Ausrichtung, in der das Bild angezeigt wird
    $turned = $orientation >= 5;
    $showW = $turned ? $height : $width;
    $showH = $turned ? $width : $height;
    $scale = min(1.0, IMAGE_MAX_PX / max($showW, $showH));
    $newShowW = max(1, (int) round($showW * $scale));
    $newShowH = max(1, (int) round($showH * $scale));
    $newW = $turned ? $newShowH : $newShowW; // Grösse vor dem Drehen
    $newH = $turned ? $newShowW : $newShowH;

    // Arbeitsspeicher: Original (gut 4 Byte pro Pixel) und bis zu zwei Kopien in Zielgrösse
    if (!memory_reserve($width * $height * 5 + $newW * $newH * 8 + 8 * 1048576)) {
        fail(422, 'Das Bild hat zu viele Pixel für diesen Server (' . $width . ' × ' . $height
            . '). Bitte vorher verkleinern, z. B. auf 4000 Pixel Breite.');
    }

    if ($mime === 'image/jpeg') {
        $img = @imagecreatefromjpeg($src);
    } elseif ($mime === 'image/png') {
        $img = @imagecreatefrompng($src);
    } else {
        $img = @imagecreatefromwebp($src);
    }
    if (!$img) {
        return null;
    }

    $alpha = $mime !== 'image/jpeg';
    if ($newW !== $width || $newH !== $height) {
        $resized = imagecreatetruecolor($newW, $newH);
        if ($alpha) {
            imagealphablending($resized, false);
            imagesavealpha($resized, true);
            imagefill($resized, 0, 0, (int) imagecolorallocatealpha($resized, 0, 0, 0, 127));
        }
        imagecopyresampled($resized, $img, 0, 0, 0, 0, $newW, $newH, $width, $height);
        free_image($img);
        $img = $resized;
    }
    $img = apply_orientation($img, $orientation);

    if ($ext === 'jpg' && $alpha) {
        // WebP, aber GD kann kein WebP schreiben: als JPEG auf weissem Hintergrund
        $flat = imagecreatetruecolor(imagesx($img), imagesy($img));
        imagefill($flat, 0, 0, (int) imagecolorallocate($flat, 255, 255, 255));
        imagecopy($flat, $img, 0, 0, 0, 0, imagesx($img), imagesy($img));
        free_image($img);
        $img = $flat;
    }

    $tmp = dirname($target) . '/.' . basename($target) . '.' . bin2hex(random_bytes(4)) . '.tmp';
    if ($ext === 'jpg') {
        // Progressives JPEG (lädt schöner, meist kleiner). Parameter-Typ unterscheidet sich ab PHP 8.
        if (PHP_VERSION_ID >= 80000) {
            imageinterlace($img, true);
        } else {
            imageinterlace($img, 1);
        }
        $saved = @imagejpeg($img, $tmp, JPEG_QUALITY);
    } elseif ($ext === 'png') {
        imagesavealpha($img, true);
        $saved = @imagepng($img, $tmp, 9);
    } else {
        imagesavealpha($img, true);
        $saved = @imagewebp($img, $tmp, JPEG_QUALITY);
    }
    $result = [imagesx($img), imagesy($img)];
    free_image($img);

    if (!$saved || !is_file($tmp) || (int) filesize($tmp) === 0 || !@rename($tmp, $target)) {
        @unlink($tmp);
        fail(500, 'Das Bild konnte nicht gespeichert werden. Bitte die Schreibrechte des Ordners «uploads/» prüfen.');
    }
    @chmod($target, 0644);
    return $result;
}

/**
 * EXIF-Ausrichtung anwenden. imagerotate dreht im Gegenuhrzeigersinn (270 = 90° im Uhrzeigersinn).
 * 2 spiegeln, 3 180°, 4 senkrecht spiegeln, 5 90° rechts + spiegeln, 6 90° rechts,
 * 7 90° links + spiegeln, 8 90° links.
 *
 * @param resource|GdImage $img
 * @return resource|GdImage
 */
function apply_orientation($img, int $orientation)
{
    if ($orientation < 2 || !function_exists('imagerotate') || !function_exists('imageflip')) {
        return $img;
    }
    $angle = [3 => 180, 5 => 270, 6 => 270, 7 => 90, 8 => 90][$orientation] ?? 0;
    if ($angle !== 0) {
        $rotated = imagerotate($img, $angle, 0);
        if ($rotated !== false) {
            free_image($img);
            $img = $rotated;
        }
    }
    if ($orientation === 2 || $orientation === 5 || $orientation === 7) {
        imageflip($img, IMG_FLIP_HORIZONTAL);
    } elseif ($orientation === 4) {
        imageflip($img, IMG_FLIP_VERTICAL);
    }
    return $img;
}

/** GD-Bild freigeben (ab PHP 8 geschieht das automatisch, imagedestroy ist dort überflüssig). */
function free_image($img): void
{
    if (PHP_VERSION_ID < 80000 && is_resource($img)) {
        imagedestroy($img);
    }
}

/** Genug Arbeitsspeicher für $bytes? Erhöht memory_limit wenn möglich (höchstens auf 1 GB). */
function memory_reserve(int $bytes): bool
{
    $limit = ini_bytes((string) ini_get('memory_limit'));
    if ($limit <= 0) {
        return true; // unbegrenzt
    }
    $wanted = memory_get_usage() + $bytes;
    if ($wanted <= $limit) {
        return true;
    }
    if ($wanted > 1024 * 1048576) {
        return false;
    }
    @ini_set('memory_limit', (int) ceil($wanted / 1048576) . 'M');
    $limit = ini_bytes((string) ini_get('memory_limit'));
    return $limit <= 0 || $limit >= $wanted;
}
