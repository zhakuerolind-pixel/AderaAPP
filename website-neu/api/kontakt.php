<?php
/*
 * Kontaktformular – Versand per E-Mail (öffentlich)
 * Website Adera Partner GmbH (Haustechnik) und Adera Immobilien AG
 *
 * Nimmt die Daten des Kontaktformulars per POST entgegen, prüft sie und schickt sie als
 * E-Mail an die gewählte Firma. Das Feld «firma» (haustechnik oder immobilien) wählt nur
 * den Eintrag in FIRMEN (api/config.php); Empfänger und Absender stehen dort fest und
 * werden nie aus dem Formular übernommen. Die Daten werden auf dem Server nicht gespeichert.
 *
 * Felder (POST, normales Formular oder FormData, auch multipart/form-data):
 *   firma                      Pflicht: «haustechnik» oder «immobilien»
 *   art                        freiwillig: anfrage (Standard), stoerung, wartung, schnupperlehre,
 *                              check, grundstueck, interessent, bewertung (nur firma=immobilien;
 *                              dort sind PLZ mit 4 Ziffern, Ort und Telefon Pflicht)
 *   thema                      freiwillig, max. 100 Zeichen
 *   nachricht                  Pflicht nur bei art=anfrage, max. 10 000 Zeichen, mehrzeilig
 *   vorname, nachname, email   Pflicht
 *   telefon, plz, ort          freiwillig
 *   extra[<Bezeichnung>]       freiwillig: Zusatzfelder, höchstens 30, Bezeichnung max. 60 Zeichen,
 *                              Wert max. 1000 Zeichen. Die Bezeichnung steht so in der E-Mail.
 *   fotos[]                    nur bei art=stoerung und art=grundstueck: höchstens 3 Dateien, je max.
 *                              8 MB, JPG, PNG, WebP oder HEIC (geprüft am Inhalt). Sie kommen als
 *                              Anhang in die E-Mail und werden auf dem Server nicht gespeichert.
 *   datenschutz                Pflicht: «ja»
 *   hp_adera                   Honeypot: für Menschen unsichtbar, muss leer bleiben
 *
 * Betreff der E-Mail: «[Website] <Art> – <PLZ> <Ort>», z.B. «[Website] Störung – 8957 Spreitenbach».
 *
 * Antwort als JSON, wenn der Browser es verlangt (Header «Accept: application/json»):
 *   {"ok":true}                Anfrage wurde an den Mailserver übergeben
 *   {"ok":false,"error":"…"}   Fehler mit passendem HTTP-Status (400, 405, 413, 422, 429, 500)
 * Ohne JavaScript (normales Absenden des Formulars) kommt dieselbe Meldung als einfache Seite.
 *
 * Voraussetzungen: PHP 7.4 oder neuer, PHP-Funktion mail() beim Hoster aktiviert.
 * Für Fotos beim Hoster: upload_max_filesize mindestens 8M, post_max_size mindestens 25M,
 * max_file_uploads mindestens 3, und der Mailserver muss E-Mails bis etwa 33 MB annehmen.
 * Zustellung: Hinweis zu SPF/DMARC in config.php beachten.
 * Test auf dem eigenen Rechner ohne Versand: siehe mail_senden() unten.
 */

declare(strict_types=1);

require_once __DIR__ . '/config.php';
require_once __DIR__ . '/geheim.php';

// Formularfelder: Name => [Bezeichnung in der E-Mail, Pflichtfeld, max. Zeichen, mehrzeilig]
const KONTAKT_FELDER = [
    'thema'     => ['Thema', false, 100, false],
    'nachricht' => ['Nachricht', true, 10000, true],
    'vorname'   => ['Vorname', true, 100, false],
    'nachname'  => ['Nachname', true, 100, false],
    'email'     => ['E-Mail', true, 254, false],
    'telefon'   => ['Telefon', false, 50, false],
    'plz'       => ['PLZ', false, 20, false],
    'ort'       => ['Ort', false, 100, false],
];

const TELEFON = '056 402 10 00';

/* === R33 Technik: Arten, Zusatzfelder und Fotos === */
// Art der Anfrage => Bezeichnung in Betreff und E-Mail
const KONTAKT_ARTEN = [
    'anfrage'        => 'Anfrage',
    'stoerung'       => 'Störung',
    'wartung'        => 'Wartung',
    'schnupperlehre' => 'Schnupperlehre',
    'check'          => 'Heizungsersatz-Check',
    'grundstueck'    => 'Grundstück',
    'interessent'    => 'Interessentenliste',
    'bewertung'      => 'Bewertung',
];
// Zusatzfelder extra[<Bezeichnung>]
const EXTRA_MAX_FELDER = 30;
const EXTRA_MAX_BEZEICHNUNG = 60;
const EXTRA_MAX_WERT = 1000;
// Fotos: nur bei diesen Arten, höchstens 3, je höchstens 8 MB
const FOTO_ARTEN = ['stoerung', 'grundstueck'];
const FOTO_MAX_ANZAHL = 3;
const FOTO_MAX_BYTES = 8 * 1024 * 1024;
// Erlaubte Typen (am Inhalt erkannt, nicht am Namen) => Endung des Anhangs
const FOTO_TYPEN = [
    'image/jpeg' => 'jpg',
    'image/png'  => 'png',
    'image/webp' => 'webp',
    'image/heic' => 'heic',
    'image/heif' => 'heif',
];

// ===========================================================================
// Ablauf
// ===========================================================================

// PHP-Warnungen nie in die Antwort schreiben (sie würden das JSON zerstören).
@ini_set('display_errors', '0');
date_default_timezone_set('Europe/Zurich');

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    header('Allow: POST');
    respond(405, 'Nur POST-Anfragen sind erlaubt.');
}

/* === R33 Technik: Grenze von PHP für die ganze Anfrage === */
// Ist die Anfrage grösser als post_max_size, verwirft PHP alle Felder und Fotos. Dann eine klare
// Meldung statt «ungültige Daten».
$postMax = ini_groesse((string) ini_get('post_max_size'));
if ($postMax > 0 && (int) ($_SERVER['CONTENT_LENGTH'] ?? 0) > $postMax) {
    respond(413, 'Die Fotos sind zusammen zu gross. Bitte senden Sie kleinere oder weniger Fotos oder rufen Sie uns an: '
        . TELEFON . '.');
}

// Honeypot: Ist das unsichtbare Feld ausgefüllt, war es sehr wahrscheinlich ein Spam-Programm.
// Wir melden Erfolg, senden aber nichts.
$honeypot = $_POST['hp_adera'] ?? '';
if (!is_string($honeypot) || trim($honeypot) !== '') {
    respond(200);
}

// Firma wählen: nur einer der beiden festen Schlüssel, nie eine Adresse aus dem Formular
$firmaKey = $_POST['firma'] ?? '';
if (!is_string($firmaKey) || !array_key_exists($firmaKey, FIRMEN)) {
    respond(400, 'Die Anfrage enthält ungültige Daten. Bitte rufen Sie uns an: ' . TELEFON . '.');
}
$firma = FIRMEN[$firmaKey];

/* === R33 Technik: Art der Anfrage === */
// Ohne Angabe: die allgemeine Anfrage wie bisher
$art = $_POST['art'] ?? 'anfrage';
if ($art === '') {
    $art = 'anfrage';
}
if (!is_string($art) || !array_key_exists($art, KONTAKT_ARTEN)) {
    respond(400, 'Die Anfrage enthält ungültige Daten.', $firma['firma']);
}
// Runde 35: Die Bewertung gibt es nur bei der Adera Immobilien AG
if ($art === 'bewertung' && $firmaKey !== 'immobilien') {
    respond(400, 'Die Anfrage enthält ungültige Daten.', $firma['firma']);
}

// Felder einlesen, bereinigen und prüfen
$data = [];
$invalid = [];
foreach (KONTAKT_FELDER as $name => $field) {
    list($label, $required, $maxLength, $multiline) = $field;
    if ($name === 'nachricht') {
        $required = $art === 'anfrage';   // R33 Technik: bei den anderen Arten darf die Nachricht leer sein
    }
    if ($art === 'bewertung' && in_array($name, ['telefon', 'plz', 'ort'], true)) {
        $required = true;   // Runde 35: Bewertung braucht die Lage und eine Telefonnummer
    }
    $value = read_field($name, $multiline);
    if ($value === null) {
        respond(400, 'Die Anfrage enthält ungültige Daten.', $firma['firma']);
    }
    if (($required && $value === '') || text_length($value) > $maxLength) {
        $invalid[] = $label;
    }
    $data[$name] = $value;
}
/* === R33 Technik: Zusatzfelder === */
$extra = read_extra($invalid);
if ($extra === null) {
    respond(400, 'Die Anfrage enthält ungültige Daten.', $firma['firma']);
}
if ($art === 'bewertung' && $data['plz'] !== '' && preg_match('/^\d{4}$/D', $data['plz']) !== 1 && !in_array('PLZ', $invalid, true)) {
    $invalid[] = 'PLZ';
}
// FILTER_VALIDATE_EMAIL nimmt auch "x>,y@z,<w"@example.com an (zitierter Teil): im Reply-To irreführend
if ($data['email'] !== '' && (filter_var($data['email'], FILTER_VALIDATE_EMAIL) === false
        || preg_match('/["<>,;\\\\\s()]/', $data['email']) === 1) && !in_array('E-Mail', $invalid, true)) {
    $invalid[] = 'E-Mail';
}
if (($_POST['datenschutz'] ?? '') !== 'ja') {
    $invalid[] = 'Häkchen bei «Datenschutzerklärung gelesen»';
}
if ($invalid) {
    respond(422, 'Bitte prüfen Sie folgende Angaben: ' . implode(', ', $invalid) . '.', $firma['firma']);
}

/* === R33 Technik: Fotos (nur Störung und Grundstück) === */
// Prüft Anzahl, Grösse und Typ; bei einem Fehler antwortet read_fotos() selber.
$fotos = read_fotos($art, $firma['firma']);

if (rate_limit_reached()) {
    header('Retry-After: ' . RATE_LIMIT_WINDOW);
    respond(429, 'Zu viele Anfragen. Bitte versuchen Sie es später noch einmal oder rufen Sie uns an: '
        . TELEFON . '.', $firma['firma']);
}

$fehlerVersand = 'Die Anfrage konnte nicht gesendet werden. Bitte rufen Sie uns an: ' . TELEFON . '.';
if (!function_exists('mail') || filter_var($firma['to'], FILTER_VALIDATE_EMAIL) === false
    || filter_var($firma['from'], FILTER_VALIDATE_EMAIL) === false) {
    error_log('Kontaktformular: mail() ist nicht verfügbar oder die Adressen in FIRMEN sind ungültig.');
    respond(500, $fehlerVersand, $firma['firma']);
}

// E-Mail zusammenstellen
// R33 Technik: ohne Thema bei der Anfrage wie bisher «Allgemeine Anfrage», bei den anderen Arten keine Zeile
$thema = $data['thema'] !== '' ? $data['thema'] : ($art === 'anfrage' ? 'Allgemeine Anfrage' : '');
$name = trim($data['vorname'] . ' ' . $data['nachname']);
$plzOrt = trim($data['plz'] . ' ' . $data['ort']);

// Website, über die das Formular kam (nur zur Information, streng geprüft)
$host = $_SERVER['HTTP_HOST'] ?? '';
$website = is_string($host) && preg_match('/^[A-Za-z0-9.-]{1,253}(:\d{1,5})?$/D', $host) === 1 ? $host : '';

$lines = [
    $art === 'anfrage' ? 'Neue Anfrage über das Kontaktformular der Website' : 'Neue Meldung über ein Formular der Website',
    'Für:        ' . $firma['firma'],
];
if ($website !== '') {
    $lines[] = 'Website:    ' . $website;
}
$lines[] = 'Art:        ' . KONTAKT_ARTEN[$art];
$lines[] = '';
if ($thema !== '') {
    $lines[] = 'Thema:      ' . $thema;
    $lines[] = '';
}
$lines = array_merge($lines, [
    'Vorname:    ' . $data['vorname'],
    'Nachname:   ' . $data['nachname'],
    'E-Mail:     ' . $data['email'],
    'Telefon:    ' . or_dash($data['telefon']),
    'PLZ / Ort:  ' . or_dash($plzOrt),
]);
/* === R33 Technik: Zusatzfelder, Nachricht und Fotos in der E-Mail === */
if ($extra) {
    $lines[] = '';
    $lines[] = 'Weitere Angaben:';
    foreach ($extra as $label => $value) {
        // Mehrzeilige Werte unter der Bezeichnung, einzeilige daneben
        $lines[] = strpos($value, "\n") === false ? $label . ': ' . $value : $label . ":\n" . $value;
    }
}
if ($data['nachricht'] !== '') {
    $lines[] = '';
    $lines[] = 'Nachricht:';
    $lines[] = $data['nachricht'];
}
if ($fotos) {
    $lines[] = '';
    $lines[] = count($fotos) === 1 ? 'Foto im Anhang:' : 'Fotos im Anhang:';
    foreach ($fotos as $foto) {
        $lines[] = '- ' . $foto['name'] . ' (' . groesse_text($foto['groesse']) . ')';
    }
}
$lines = array_merge($lines, [
    '',
    '--',
    'Gesendet am ' . date('d.m.Y \u\m H:i') . ' Uhr über das Formular für ' . $firma['firma'] . '.',
    'Datenschutzerklärung bestätigt: ja.',
    'Mit «Antworten» schreiben Sie direkt an ' . $data['email'] . '.',
]);
$body = str_replace("\n", "\r\n", implode("\n", $lines));
$body = quoted_printable_encode($body);
// Zeilen, die mit einem Punkt beginnen, kodieren (manche Mailserver deuten «.» als Ende der Nachricht)
$body = (string) preg_replace('/^\./m', '=2E', $body);

// R33 Technik: Betreff «[Website] <Art> – <PLZ> <Ort>»
$subject = header_text('[Website] ' . KONTAKT_ARTEN[$art] . ($plzOrt !== '' ? ' – ' . $plzOrt : ''));

$headerLines = [
    'From: ' . header_text($firma['name']) . ' <' . $firma['from'] . '>',
    'Reply-To: ' . encoded_words($name) . ' <' . $data['email'] . '>',
    'MIME-Version: 1.0',
];
if ($fotos) {
    // R33 Technik: Text und Fotos als multipart/mixed, die Fotos in Base64
    $boundary = '=_adera_' . bin2hex(random_bytes(12));
    $headerLines[] = 'Content-Type: multipart/mixed; boundary="' . $boundary . '"';
    $body = mime_mit_fotos($body, $fotos, $boundary);
    if ($body === null) {
        error_log('Kontaktformular: Ein Foto konnte nicht gelesen werden.');
        respond(500, $fehlerVersand, $firma['firma']);
    }
} else {
    $headerLines[] = 'Content-Type: text/plain; charset=UTF-8';
    $headerLines[] = 'Content-Transfer-Encoding: quoted-printable';
}
$headers = implode("\r\n", $headerLines);

$sent = mail_senden($firma['to'], $subject, $body, $headers, MAIL_SET_ENVELOPE_FROM ? '-f' . $firma['from'] : '');

if (!$sent) {
    error_log('Kontaktformular: mail() hat die Nachricht nicht angenommen.');
    respond(500, $fehlerVersand, $firma['firma']);
}

respond(200, null, $firma['firma']);

// ===========================================================================
// Hilfsfunktionen
// ===========================================================================

/**
 * Antwort senden und beenden. Ohne $error: Erfolg.
 * Mit JavaScript (Accept: application/json) als JSON, sonst als einfache Seite.
 */
function respond(int $status, ?string $error = null, string $firmaName = 'Adera'): void
{
    http_response_code($status);
    header('Cache-Control: no-store');
    header('X-Content-Type-Options: nosniff');
    header('X-Robots-Tag: noindex, nofollow');
    if (wants_json()) {
        header('Content-Type: application/json; charset=utf-8');
        $answer = $error === null ? ['ok' => true] : ['ok' => false, 'error' => $error];
        echo json_encode($answer, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        exit;
    }
    header('Content-Type: text/html; charset=utf-8');
    if ($error === null) {
        $title = 'Vielen Dank';
        $text = 'Ihre Anfrage ist bei uns angekommen. Wir melden uns so bald wie möglich.';
        $more = '<a href="../index.html">Zur Startseite</a>';
    } else {
        $title = 'Die Anfrage wurde nicht gesendet';
        $text = $error;
        $more = 'Gehen Sie im Browser einen Schritt zurück, um Ihre Angaben zu ergänzen, oder rufen Sie uns an: '
              . '<a href="tel:+41564021000">' . TELEFON . '</a>.<br><a href="../index.html">Zur Startseite</a>';
    }
    echo '<!doctype html><html lang="de-CH"><head><meta charset="utf-8">'
        . '<meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex">'
        . '<title>' . h($title) . ' | ' . h($firmaName) . '</title>'
        . '<style>body{margin:0;padding:2rem 1rem;font:1.0625rem/1.6 system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif;'
        . 'color:#1d1d1b;background:#f4f3ef}main{max-width:34rem;margin:12vh auto 0;padding:2rem;background:#fff;'
        . 'border-radius:8px}h1{font-size:1.5rem;line-height:1.25;margin:0 0 1rem}a{color:inherit}</style></head>'
        . '<body><main><h1>' . h($title) . '</h1><p>' . h($text) . '</p><p>' . $more . '</p></main></body></html>';
    exit;
}

/** Verlangt der Browser JSON? */
function wants_json(): bool
{
    $accept = $_SERVER['HTTP_ACCEPT'] ?? '';
    return is_string($accept) && stripos($accept, 'application/json') !== false;
}

/** Text für HTML maskieren. */
function h(string $text): string
{
    return htmlspecialchars($text, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
}

/**
 * Feld aus $_POST lesen und bereinigen.
 * Einzeilige Felder: Zeilenumbrüche und Steuerzeichen werden zu Leerzeichen
 * (verhindert das Einschleusen von E-Mail-Kopfzeilen).
 * Mehrzeilige Felder: Zeilenumbrüche bleiben, andere Steuerzeichen werden entfernt.
 * Gibt null zurück, wenn der Wert kein Text oder kein gültiges UTF-8 ist.
 */
function read_field(string $name, bool $multiline): ?string
{
    return clean_text($_POST[$name] ?? '', $multiline);
}

/** Bereinigt einen Wert wie read_field() (auch für die Zusatzfelder). Null, wenn er kein Text ist. */
function clean_text($value, bool $multiline): ?string
{
    if (!is_string($value) || preg_match('//u', $value) !== 1) {
        return null;
    }
    // Unsichtbare Steuerzeichen für die Schreibrichtung entfernen
    $value = (string) preg_replace('/[\x{202A}-\x{202E}\x{2066}-\x{2069}]/u', '', $value);
    if ($multiline) {
        $value = str_replace(["\r\n", "\r", "\u{2028}", "\u{2029}"], "\n", $value);
        $value = (string) preg_replace('/(?![\n\t])\p{Cc}/u', '', $value);
    } else {
        $value = (string) preg_replace('/[\p{Cc}\x{2028}\x{2029}]+/u', ' ', $value);
        $value = (string) preg_replace('/ {2,}/', ' ', $value);
    }
    return trim($value);
}

/** Anzahl Zeichen (nicht Byte) eines UTF-8-Texts. */
function text_length(string $text): int
{
    if (function_exists('mb_strlen')) {
        return mb_strlen($text, 'UTF-8');
    }
    return (int) preg_match_all('/./su', $text);
}

/** Leere Angaben in der E-Mail als «–» anzeigen. */
function or_dash(string $value): string
{
    return $value !== '' ? $value : '–';
}

/** Text für eine Kopfzeile: reines ASCII bleibt, alles andere wird kodiert. */
function header_text(string $text): string
{
    return preg_match('/^[\x20-\x7E]*$/D', $text) === 1 ? $text : encoded_words($text);
}

/**
 * Text als MIME-Encoded-Words (=?UTF-8?B?…?=) für E-Mail-Kopfzeilen kodieren.
 * Teilt in Stücke von höchstens 45 Byte, ohne Zeichen zu zerschneiden, damit
 * jedes Wort unter 76 Zeichen bleibt.
 */
function encoded_words(string $text): string
{
    $words = [];
    $chunk = '';
    foreach ((array) preg_split('//u', $text, -1, PREG_SPLIT_NO_EMPTY) as $char) {
        if ($chunk !== '' && strlen($chunk . $char) > 45) {
            $words[] = '=?UTF-8?B?' . base64_encode($chunk) . '?=';
            $chunk = '';
        }
        $chunk .= $char;
    }
    if ($chunk !== '') {
        $words[] = '=?UTF-8?B?' . base64_encode($chunk) . '?=';
    }
    return implode(' ', $words);
}

/**
 * Rate-Limit: höchstens RATE_LIMIT_MAX Anfragen pro IP-Adresse (IPv6 pro /64) und RATE_LIMIT_ALLE
 * von allen zusammen innerhalb von RATE_LIMIT_WINDOW Sekunden. Die Zähler liegen in
 * api/daten/kontakt-limit (von aussen gesperrt). Gespeichert wird nicht die IP-Adresse, sondern ein
 * Prüfwert davon (mit geheimem Schlüssel, geheim.php) und die Zeitpunkte der Anfragen.
 * Fehlen Schreibrechte, läuft das Formular ohne Rate-Limit weiter, mit Hinweis im Fehler-Log.
 */
function rate_limit_reached(): bool
{
    $ip = $_SERVER['REMOTE_ADDR'] ?? '';
    if (!is_string($ip) || $ip === '') {
        return false;
    }

    $dir = __DIR__ . DIRECTORY_SEPARATOR . 'daten' . DIRECTORY_SEPARATOR . 'kontakt-limit';
    if (!@is_dir($dir) && !@mkdir($dir, 0700, true) && !@is_dir($dir)) {
        error_log('Kontaktformular: Ordner api/daten/kontakt-limit fehlt und lässt sich nicht anlegen, Rate-Limit aus.');
        return false;
    }
    if (@is_link($dir) || !@is_writable($dir)) {
        error_log('Kontaktformular: api/daten/kontakt-limit ist nicht beschreibbar, Rate-Limit aus.');
        return false;
    }

    $now = time();
    $files = @glob($dir . DIRECTORY_SEPARATOR . '*.txt');
    if (is_array($files)) {
        foreach ($files as $old) {
            $mtime = @filemtime($old);
            if ($mtime !== false && $mtime < $now - RATE_LIMIT_WINDOW) {
                @unlink($old);
            }
        }
    }

    $eigene = $dir . DIRECTORY_SEPARATOR . adera_pruefwert('kontakt', adera_ip_schluessel($ip)) . '.txt';
    if (rate_zaehlen($eigene, RATE_LIMIT_MAX, $now)) {
        return true;
    }
    return rate_zaehlen($dir . DIRECTORY_SEPARATOR . 'alle.txt', RATE_LIMIT_ALLE, $now);
}

/** Zeitpunkte in $file zählen; ist $max nicht erreicht, den neuen Zeitpunkt dazuschreiben. true = erreicht. */
function rate_zaehlen(string $file, int $max, int $now): bool
{
    $handle = @fopen($file, 'c+');
    if ($handle === false) {
        error_log('Kontaktformular: Zähler in api/daten/kontakt-limit lässt sich nicht öffnen, Rate-Limit aus.');
        return false;
    }
    if (!@flock($handle, LOCK_EX)) {
        fclose($handle);
        error_log('Kontaktformular: Zähler in api/daten/kontakt-limit lässt sich nicht sperren, Rate-Limit aus.');
        return false;
    }

    $times = [];
    foreach (explode("\n", (string) stream_get_contents($handle)) as $line) {
        if (preg_match('/^\d+$/D', $line) === 1 && (int) $line > $now - RATE_LIMIT_WINDOW) {
            $times[] = (int) $line;
        }
    }
    $reached = count($times) >= $max;
    if (!$reached) {
        $times[] = $now;
        ftruncate($handle, 0);
        rewind($handle);
        fwrite($handle, implode("\n", $times));
        fflush($handle);
    }
    flock($handle, LOCK_UN);
    fclose($handle);
    return $reached;
}

/* === R33 Technik: Hilfsfunktionen für Zusatzfelder, Fotos und Versand === */

/**
 * Zusatzfelder extra[<Bezeichnung>] lesen. Leere Werte fallen weg, die Reihenfolge bleibt.
 * Ein zu langer Wert kommt mit seiner Bezeichnung in $invalid (Meldung 422).
 * Gibt null zurück bei ungültigen Daten: kein Feld-Array, mehr als 30 Felder,
 * leere, zu lange oder nur aus Ziffern bestehende Bezeichnung, verschachtelte Werte, kein gültiges UTF-8.
 */
function read_extra(array &$invalid): ?array
{
    $raw = $_POST['extra'] ?? [];
    if (!is_array($raw) || count($raw) > EXTRA_MAX_FELDER) {
        return null;
    }
    $extra = [];
    foreach ($raw as $label => $value) {
        // extra[] ohne Bezeichnung (PHP zählt dann 0, 1, …) oder eine reine Zahl ist keine Bezeichnung
        if (is_int($label)) {
            return null;
        }
        $label = clean_text($label, false);
        $value = clean_text($value, true);
        if ($label === null || $value === null || $label === '' || text_length($label) > EXTRA_MAX_BEZEICHNUNG) {
            return null;
        }
        if (text_length($value) > EXTRA_MAX_WERT) {
            $invalid[] = $label;
        }
        if ($value !== '') {
            $extra[$label] = $value;
        }
    }
    return $extra;
}

/**
 * Fotos aus $_FILES lesen und prüfen: nur das Feld fotos[], nur bei FOTO_ARTEN, höchstens
 * FOTO_MAX_ANZAHL Dateien, je höchstens FOTO_MAX_BYTES (oder weniger, wenn PHP beim Hoster
 * weniger erlaubt), Typ am Inhalt erkannt. Bei einem Fehler antwortet die Funktion selber.
 * Leere Dateifelder (nichts gewählt) zählen nicht. Die Dateien bleiben in den temporären
 * Dateien von PHP, die PHP am Ende der Anfrage selber löscht.
 * Gibt eine Liste zurück: name (bereinigt), typ, pfad, groesse.
 */
function read_fotos(string $art, string $firmaName): array
{
    $ungueltig = 'Die Anfrage enthält ungültige Daten.';
    $dateien = [];
    foreach ($_FILES as $feld => $eintrag) {
        if (!is_array($eintrag) || !array_key_exists('error', $eintrag)) {
            respond(400, $ungueltig, $firmaName);
        }
        if (is_array($eintrag['error'])) {
            foreach ($eintrag['error'] as $i => $fehler) {
                if (is_array($fehler)) {
                    respond(400, $ungueltig, $firmaName);
                }
                $dateien[] = [(string) $feld, (int) $fehler, $eintrag['name'][$i] ?? '', $eintrag['tmp_name'][$i] ?? ''];
            }
        } else {
            $dateien[] = [(string) $feld, (int) $eintrag['error'], $eintrag['name'] ?? '', $eintrag['tmp_name'] ?? ''];
        }
    }
    $dateien = array_values(array_filter($dateien, function (array $datei): bool {
        return $datei[1] !== UPLOAD_ERR_NO_FILE;
    }));
    if (!$dateien) {
        return [];
    }
    foreach ($dateien as $datei) {
        if ($datei[0] !== 'fotos' || !is_string($datei[2]) || !is_string($datei[3])) {
            respond(400, $ungueltig, $firmaName);
        }
    }
    if (!in_array($art, FOTO_ARTEN, true)) {
        respond(400, 'Bei dieser Anfrage können keine Fotos mitgeschickt werden.', $firmaName);
    }
    if (count($dateien) > FOTO_MAX_ANZAHL) {
        respond(422, 'Bitte senden Sie höchstens ' . FOTO_MAX_ANZAHL . ' Fotos.', $firmaName);
    }

    $uploadMax = ini_groesse((string) ini_get('upload_max_filesize'));
    $grenze = $uploadMax > 0 ? min(FOTO_MAX_BYTES, $uploadMax) : FOTO_MAX_BYTES;
    $zuGross = ' ist zu gross. Erlaubt sind höchstens ' . groesse_text($grenze) . ' pro Foto.';
    $fotos = [];
    $vergeben = [];
    foreach ($dateien as $i => $datei) {
        list(, $fehler, $original, $pfad) = $datei;
        $nr = 'Foto ' . ($i + 1);
        if ($fehler === UPLOAD_ERR_INI_SIZE || $fehler === UPLOAD_ERR_FORM_SIZE) {
            respond(413, $nr . $zuGross, $firmaName);
        }
        if ($fehler === UPLOAD_ERR_PARTIAL) {
            respond(400, $nr . ' ist nicht vollständig angekommen. Bitte senden Sie die Anfrage noch einmal.', $firmaName);
        }
        if ($fehler !== UPLOAD_ERR_OK) {
            // Kein temporärer Ordner, keine Schreibrechte oder eine PHP-Erweiterung hat abgebrochen
            error_log('Kontaktformular: Foto nicht angenommen, PHP-Upload-Fehler ' . $fehler . '.');
            respond(500, 'Die Fotos konnten nicht angenommen werden. Bitte rufen Sie uns an: ' . TELEFON . '.', $firmaName);
        }
        if ($pfad === '' || !is_uploaded_file($pfad)) {
            respond(400, $ungueltig, $firmaName);
        }
        $groesse = @filesize($pfad);
        if ($groesse === false || $groesse > $grenze) {
            respond(413, $nr . $zuGross, $firmaName);
        }
        if ($groesse === 0) {
            respond(422, $nr . ' ist leer.', $firmaName);
        }
        $typ = foto_typ($pfad);
        if ($typ === '') {
            respond(422, $nr . ' ist kein Bild im Format JPG, PNG, WebP oder HEIC.', $firmaName);
        }
        // EXIF, GPS und Kommentare entfernen (die Formulare der Website schicken JPG ohne Metadaten,
        // das gilt für Fotos, die direkt an den Server gehen). HEIC kann GD nicht lesen, es bleibt, wie es ist.
        if (foto_hat_metadaten($pfad, $typ)) {
            $sauber = foto_ohne_metadaten($pfad, $typ);
            if ($sauber !== null) {
                $pfad = $sauber;
                $groesse = (int) filesize($sauber);
            } else {
                error_log('Kontaktformular: Foto mit Metadaten konnte nicht neu gespeichert werden (GD fehlt oder Bild zu gross).');
            }
        }
        $name = foto_name($original, $i + 1, FOTO_TYPEN[$typ], $vergeben);
        $vergeben[] = strtolower($name);
        $fotos[] = ['name' => $name, 'typ' => $typ, 'pfad' => $pfad, 'groesse' => $groesse];
    }
    return $fotos;
}

/**
 * Hat das Foto Metadaten (EXIF, XMP, IPTC, Kommentare, Text in PNG)? Geht die Segmente bzw. Chunks durch.
 * Fotos aus dem Formular der Website (Canvas) haben keine.
 */
function foto_hat_metadaten(string $pfad, string $typ): bool
{
    $d = (string) @file_get_contents($pfad, false, null, 0, 4 * 1048576);
    $n = strlen($d);
    if ($typ === 'image/jpeg') {
        $p = 2;
        while ($p + 4 <= $n && $d[$p] === "\xFF") {
            $m = ord($d[$p + 1]);
            if ($m === 0xDA || $m === 0xD9) {
                return false;                      // Bilddaten beginnen: danach keine Metadaten mehr
            }
            if ($m === 0xFF || ($m >= 0xD0 && $m <= 0xD7) || $m === 0x01) {
                $p++;
                continue;
            }
            if (($m >= 0xE1 && $m <= 0xED) || $m === 0xEF || $m === 0xFE) {
                return true;                       // APP1 (EXIF, XMP) bis APP13 (IPTC), APP15, Kommentar
            }
            $p += 2 + (ord($d[$p + 2]) << 8 | ord($d[$p + 3]));
        }
        return false;
    }
    if ($typ === 'image/png') {
        $p = 8;
        while ($p + 8 <= $n) {
            $len = (int) unpack('N', substr($d, $p, 4))[1];
            $art = substr($d, $p + 4, 4);
            if (in_array($art, ['eXIf', 'tEXt', 'zTXt', 'iTXt'], true)) {
                return true;
            }
            if ($art === 'IEND') {
                return false;
            }
            $p += 12 + $len;
        }
        return false;
    }
    if ($typ === 'image/webp') {
        $p = 12;
        while ($p + 8 <= $n) {
            $art = substr($d, $p, 4);
            if ($art === 'EXIF' || $art === 'XMP ') {
                return true;
            }
            $len = (int) unpack('V', substr($d, $p + 4, 4))[1];
            $p += 8 + $len + ($len & 1);
        }
        return false;
    }
    return false;
}

/**
 * Foto mit GD neu speichern (ohne Metadaten), JPG nach der EXIF-Ausrichtung gedreht. Format und
 * Grösse bleiben. null ohne GD, wenn der Arbeitsspeicher nicht reicht oder das Bild nicht lesbar ist.
 * Die neue Datei wird am Ende der Anfrage gelöscht.
 */
function foto_ohne_metadaten(string $pfad, string $typ): ?string
{
    $lesen = ['image/jpeg' => 'imagecreatefromjpeg', 'image/png' => 'imagecreatefrompng', 'image/webp' => 'imagecreatefromwebp'];
    $schreiben = ['image/jpeg' => 'imagejpeg', 'image/png' => 'imagepng', 'image/webp' => 'imagewebp'];
    if (!isset($lesen[$typ]) || !function_exists($lesen[$typ]) || !function_exists($schreiben[$typ])) {
        return null;
    }
    $info = @getimagesize($pfad);
    if (!is_array($info) || $info[0] < 1 || $info[1] < 1) {
        return null;
    }
    // Arbeitsspeicher: gut 4 Byte pro Pixel, beim Drehen eine Kopie
    $grenze = ini_groesse((string) ini_get('memory_limit'));
    if ($grenze > 0 && memory_get_usage() + $info[0] * $info[1] * 10 + 8 * 1048576 > $grenze) {
        return null;
    }
    $bild = @$lesen[$typ]($pfad);
    if (!$bild) {
        return null;
    }
    if ($typ === 'image/jpeg' && function_exists('exif_read_data') && function_exists('imagerotate')) {
        try {
            $exif = @exif_read_data($pfad);
        } catch (Throwable $e) {
            $exif = false;
        }
        $winkel = [3 => 180, 6 => 270, 8 => 90][is_array($exif) ? (int) ($exif['Orientation'] ?? 1) : 1] ?? 0;
        if ($winkel) {
            $gedreht = @imagerotate($bild, $winkel, 0);
            if ($gedreht) {
                imagedestroy($bild);
                $bild = $gedreht;
            }
        }
    }
    $ziel = @tempnam(sys_get_temp_dir(), 'adera-foto');
    if (!is_string($ziel) || $ziel === '') {
        imagedestroy($bild);
        return null;
    }
    if ($typ === 'image/png') {
        imagesavealpha($bild, true);
        $ok = @imagepng($bild, $ziel, 6);
    } elseif ($typ === 'image/webp') {
        $ok = @imagewebp($bild, $ziel, 85);
    } else {
        $ok = @imagejpeg($bild, $ziel, 88);
    }
    imagedestroy($bild);
    clearstatcache();
    if (!$ok || (int) @filesize($ziel) === 0) {
        @unlink($ziel);
        return null;
    }
    register_shutdown_function(function () use ($ziel): void {
        @unlink($ziel);
    });
    return $ziel;
}

/**
 * Typ eines Fotos am Inhalt erkennen. Die ersten Bytes müssen zu JPG, PNG, WebP oder HEIC/HEIF
 * passen, und wenn PHP die Erweiterung fileinfo hat, muss deren Ergebnis dazu passen
 * (ältere Versionen kennen HEIC nicht und melden application/octet-stream).
 * Gibt den MIME-Typ zurück oder '' für einen nicht erlaubten Typ.
 */
function foto_typ(string $pfad): string
{
    $kopf = (string) @file_get_contents($pfad, false, null, 0, 16);
    $typ = '';
    if (strncmp($kopf, "\xFF\xD8\xFF", 3) === 0) {
        $typ = 'image/jpeg';
    } elseif (strncmp($kopf, "\x89PNG\r\n\x1A\n", 8) === 0) {
        $typ = 'image/png';
    } elseif (strncmp($kopf, 'RIFF', 4) === 0 && substr($kopf, 8, 4) === 'WEBP') {
        $typ = 'image/webp';
    } elseif (substr($kopf, 4, 4) === 'ftyp') {
        $marke = substr($kopf, 8, 4);
        if (in_array($marke, ['heic', 'heix', 'heim', 'heis', 'hevc', 'hevx', 'hevm', 'hevs'], true)) {
            $typ = 'image/heic';
        } elseif (in_array($marke, ['mif1', 'msf1'], true)) {
            $typ = 'image/heif';
        }
    }
    if ($typ === '' || !class_exists('finfo')) {
        return $typ;
    }
    $mime = (string) (new finfo(FILEINFO_MIME_TYPE))->file($pfad);
    if ($mime === '' || $mime === $typ) {
        return $typ;
    }
    $heif = ['image/heic', 'image/heif', 'application/octet-stream'];
    return in_array($typ, ['image/heic', 'image/heif'], true) && in_array($mime, $heif, true) ? $typ : '';
}

/**
 * Sauberer Dateiname für den Anhang: nur Buchstaben a–z, Ziffern, «-» und «_», höchstens
 * 50 Zeichen, Endung nach dem erkannten Typ. Ohne brauchbaren Namen «foto-<Nummer>».
 * Doppelte Namen bekommen «-2», «-3» usw.
 */
function foto_name($original, int $nummer, string $endung, array $vergeben): string
{
    $teile = explode('/', str_replace('\\', '/', is_string($original) ? $original : ''));
    $basis = (string) preg_replace('/\.[A-Za-z0-9]{1,5}$/D', '', (string) end($teile));
    $basis = strtr($basis, ['ä' => 'ae', 'ö' => 'oe', 'ü' => 'ue', 'Ä' => 'Ae', 'Ö' => 'Oe', 'Ü' => 'Ue',
        'é' => 'e', 'è' => 'e', 'ê' => 'e', 'à' => 'a', 'â' => 'a', 'ç' => 'c', 'ô' => 'o', 'î' => 'i']);
    $basis = (string) preg_replace('/[^A-Za-z0-9_-]+/', '-', $basis);
    $basis = trim(substr($basis, 0, 50), '-_');
    if ($basis === '') {
        $basis = 'foto-' . $nummer;
    }
    $name = $basis . '.' . $endung;
    for ($zusatz = 2; in_array(strtolower($name), $vergeben, true); $zusatz++) {
        $name = $basis . '-' . $zusatz . '.' . $endung;
    }
    return $name;
}

/**
 * Text (schon quoted-printable) und Fotos als Inhalt einer multipart/mixed-E-Mail.
 * Gibt null zurück, wenn ein Foto nicht gelesen werden kann.
 */
function mime_mit_fotos(string $text, array $fotos, string $boundary): ?string
{
    $mail = '--' . $boundary . "\r\n"
        . "Content-Type: text/plain; charset=UTF-8\r\n"
        . "Content-Transfer-Encoding: quoted-printable\r\n"
        . "\r\n"
        . $text . "\r\n";
    foreach ($fotos as $foto) {
        $daten = @file_get_contents($foto['pfad']);
        if ($daten === false) {
            return null;
        }
        $mail .= '--' . $boundary . "\r\n"
            . 'Content-Type: ' . $foto['typ'] . '; name="' . $foto['name'] . "\"\r\n"
            . "Content-Transfer-Encoding: base64\r\n"
            . 'Content-Disposition: attachment; filename="' . $foto['name'] . "\"\r\n"
            . "\r\n"
            . chunk_split(base64_encode($daten), 76, "\r\n");
        unset($daten);
    }
    return $mail . '--' . $boundary . "--\r\n";
}

/** Grösse lesbar: «850 KB», «1.2 MB», «8 MB». */
function groesse_text(int $bytes): string
{
    if ($bytes < 1024 * 1024) {
        return max(1, (int) round($bytes / 1024)) . ' KB';
    }
    $mb = round($bytes / (1024 * 1024), 1);
    return ($mb == floor($mb) ? (string) (int) $mb : number_format($mb, 1, '.', '')) . ' MB';
}

/** Wert wie «8M» oder «512K» aus der PHP-Einstellung in Byte. 0 = keine Angabe, -1 = keine Grenze. */
function ini_groesse(string $wert): int
{
    $wert = trim($wert);
    if ($wert === '' || $wert === '-1') {
        return $wert === '' ? 0 : -1;
    }
    $zahl = (float) $wert;
    switch (strtolower(substr($wert, -1))) {
        case 'g':
            $zahl *= 1024;
            // weiter mit m
        case 'm':
            $zahl *= 1024;
            // weiter mit k
        case 'k':
            $zahl *= 1024;
    }
    return (int) $zahl;
}

/**
 * E-Mail an mail() übergeben.
 *
 * Nur für Tests auf dem eigenen Rechner: Läuft PHP als eingebauter Testserver («php -S») UND
 * liegt die Datei api/daten/mail-test.php vor, geht die E-Mail nicht an mail(), sondern als
 * .eml-Datei in den Ordner, den diese Datei zurückgibt, z.B. <?php return '/tmp/mails';
 * Die Datei ist nie im Repository (api/daten/.gitignore) und damit nie im Zweig «live».
 * Auf dem Server läuft PHP nie als «php -S», dort geht jede E-Mail an mail().
 */
function mail_senden(string $to, string $subject, string $body, string $headers, string $parameter): bool
{
    $testDatei = __DIR__ . '/daten/mail-test.php';
    if (PHP_SAPI === 'cli-server' && is_file($testDatei)) {
        $ordner = include $testDatei;
        if (!is_string($ordner) || !is_dir($ordner)) {
            return false;
        }
        $datei = rtrim($ordner, '/\\') . DIRECTORY_SEPARATOR . 'mail-' . date('Ymd-His') . '-' . bin2hex(random_bytes(3)) . '.eml';
        $inhalt = 'To: ' . $to . "\r\n" . 'Subject: ' . $subject . "\r\n" . $headers . "\r\n"
            . 'X-Testversand-Parameter: ' . $parameter . "\r\n\r\n" . $body;
        return @file_put_contents($datei, $inhalt) !== false;
    }
    if ($parameter !== '') {
        return @mail($to, $subject, $body, $headers, $parameter);
    }
    return @mail($to, $subject, $body, $headers);
}
