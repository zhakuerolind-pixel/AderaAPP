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
 * Felder (POST, normales Formular oder FormData):
 *   firma                      Pflicht: «haustechnik» oder «immobilien»
 *   thema                      freiwillig, max. 100 Zeichen
 *   nachricht                  Pflicht, max. 10 000 Zeichen, mehrzeilig
 *   vorname, nachname, email   Pflicht
 *   telefon, plz, ort          freiwillig
 *   datenschutz                Pflicht: «ja»
 *   hp_adera                   Honeypot: für Menschen unsichtbar, muss leer bleiben
 *
 * Antwort als JSON, wenn der Browser es verlangt (Header «Accept: application/json»):
 *   {"ok":true}                Anfrage wurde an den Mailserver übergeben
 *   {"ok":false,"error":"…"}   Fehler mit passendem HTTP-Status (400, 405, 422, 429, 500)
 * Ohne JavaScript (normales Absenden des Formulars) kommt dieselbe Meldung als einfache Seite.
 *
 * Voraussetzungen: PHP 7.4 oder neuer, PHP-Funktion mail() beim Hoster aktiviert.
 * Zustellung: Hinweis zu SPF/DMARC in config.php beachten.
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

// Felder einlesen, bereinigen und prüfen
$data = [];
$invalid = [];
foreach (KONTAKT_FELDER as $name => $field) {
    list($label, $required, $maxLength, $multiline) = $field;
    $value = read_field($name, $multiline);
    if ($value === null) {
        respond(400, 'Die Anfrage enthält ungültige Daten.', $firma['firma']);
    }
    if (($required && $value === '') || text_length($value) > $maxLength) {
        $invalid[] = $label;
    }
    $data[$name] = $value;
}
if ($data['email'] !== '' && filter_var($data['email'], FILTER_VALIDATE_EMAIL) === false && !in_array('E-Mail', $invalid, true)) {
    $invalid[] = 'E-Mail';
}
if (($_POST['datenschutz'] ?? '') !== 'ja') {
    $invalid[] = 'Häkchen bei «Datenschutzerklärung gelesen»';
}
if ($invalid) {
    respond(422, 'Bitte prüfen Sie folgende Angaben: ' . implode(', ', $invalid) . '.', $firma['firma']);
}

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
$thema = $data['thema'] !== '' ? $data['thema'] : 'Allgemeine Anfrage';
$name = trim($data['vorname'] . ' ' . $data['nachname']);
$plzOrt = trim($data['plz'] . ' ' . $data['ort']);

// Website, über die das Formular kam (nur zur Information, streng geprüft)
$host = $_SERVER['HTTP_HOST'] ?? '';
$website = is_string($host) && preg_match('/^[A-Za-z0-9.-]{1,253}(:\d{1,5})?$/D', $host) === 1 ? $host : '';

$lines = [
    'Neue Anfrage über das Kontaktformular der Website',
    'Für:        ' . $firma['firma'],
];
if ($website !== '') {
    $lines[] = 'Website:    ' . $website;
}
$lines = array_merge($lines, [
    '',
    'Thema:      ' . $thema,
    '',
    'Vorname:    ' . $data['vorname'],
    'Nachname:   ' . $data['nachname'],
    'E-Mail:     ' . $data['email'],
    'Telefon:    ' . or_dash($data['telefon']),
    'PLZ / Ort:  ' . or_dash($plzOrt),
    '',
    'Nachricht:',
    $data['nachricht'],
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

$subject = header_text('Kontaktanfrage Website: ' . $thema);

$headers = implode("\r\n", [
    'From: ' . header_text($firma['name']) . ' <' . $firma['from'] . '>',
    'Reply-To: ' . encoded_words($name) . ' <' . $data['email'] . '>',
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset=UTF-8',
    'Content-Transfer-Encoding: quoted-printable',
]);

if (MAIL_SET_ENVELOPE_FROM) {
    $sent = @mail($firma['to'], $subject, $body, $headers, '-f' . $firma['from']);
} else {
    $sent = @mail($firma['to'], $subject, $body, $headers);
}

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
    $value = $_POST[$name] ?? '';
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
 * Einfaches Rate-Limit pro IP-Adresse über kleine Dateien im temporären Verzeichnis.
 * Gespeichert wird nicht die IP-Adresse, sondern ein Prüfwert davon (mit geheimem
 * Schlüssel, geheim.php) und die Zeitpunkte der Anfragen. Einträge, die älter als RATE_LIMIT_WINDOW sind, werden gelöscht.
 * Fehlen Schreibrechte, läuft das Formular ohne Rate-Limit weiter.
 */
function rate_limit_reached(): bool
{
    $ip = $_SERVER['REMOTE_ADDR'] ?? '';
    if (!is_string($ip) || $ip === '') {
        return false;
    }

    $dir = rtrim(sys_get_temp_dir(), '/\\') . DIRECTORY_SEPARATOR . 'adera-kontakt';
    if (!@is_dir($dir)) {
        @mkdir($dir, 0700);
    }
    @chmod($dir, 0700);
    clearstatcache();
    // Nur ein eigenes, für andere Benutzer gesperrtes Verzeichnis verwenden
    $perms = @fileperms($dir);
    if (!@is_dir($dir) || @is_link($dir) || !@is_writable($dir) || $perms === false || ($perms & 0077) !== 0) {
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

    $file = $dir . DIRECTORY_SEPARATOR . adera_pruefwert('kontakt', $ip) . '.txt';
    $handle = @fopen($file, 'c+');
    if ($handle === false) {
        return false;
    }
    if (!@flock($handle, LOCK_EX)) {
        fclose($handle);
        return false;
    }

    $times = [];
    foreach (explode("\n", (string) stream_get_contents($handle)) as $line) {
        if (preg_match('/^\d+$/D', $line) === 1 && (int) $line > $now - RATE_LIMIT_WINDOW) {
            $times[] = (int) $line;
        }
    }
    $reached = count($times) >= RATE_LIMIT_MAX;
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
