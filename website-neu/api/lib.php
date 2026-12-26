<?php
/*
 * Gemeinsame Hilfsfunktionen der Admin-Schnittstelle
 * (auth.php, content.php, backups.php, upload.php). Wird nur eingebunden.
 *
 *   - Pfade und Grundeinstellungen
 *   - JSON-Antworten, Prüfung der HTTP-Methode, JSON aus der Anfrage lesen
 *   - Anmeldung: Sitzung (Cookie), CSRF-Token, Sperre nach Fehlversuchen
 *   - Dateien: sicher schreiben (temporäre Datei + umbenennen), Sperren, Ordner
 *   - Inhalte und Sicherungen (content.json, content.js, content/backups/)
 *
 * Läuft mit PHP 7.4 bis 8.4, ohne Datenbank und ohne Bibliotheken.
 */

declare(strict_types=1);

require_once __DIR__ . '/config.php';

// PHP-Warnungen nie ausgeben (sie würden das JSON zerstören), nur ins Fehler-Log.
@ini_set('display_errors', '0');
@ini_set('log_errors', '1');
error_reporting(E_ALL);
date_default_timezone_set('Europe/Zurich');

// lib.php direkt im Browser aufgerufen: nichts tun.
if (realpath((string) ($_SERVER['SCRIPT_FILENAME'] ?? '')) === __FILE__) {
    http_response_code(404);
    exit;
}

require_once __DIR__ . '/geheim.php';

// ===========================================================================
// Pfade und feste Werte
// ===========================================================================

define('SITE_ROOT', dirname(__DIR__));                 // Hauptordner der Website
define('CONTENT_DIR', SITE_ROOT . '/content');
define('CONTENT_JSON', CONTENT_DIR . '/content.json');  // Hauptkopie der Inhalte (für den Admin)
define('CONTENT_JS', CONTENT_DIR . '/content.js');      // dieselben Inhalte für die Seiten
define('CONTENT_STANDARD', CONTENT_DIR . '/standard.js'); // mitgelieferte Inhalte (Livebetrieb, solange nie gespeichert)
define('BACKUP_DIR', CONTENT_DIR . '/backups');
define('UPLOAD_DIR', SITE_ROOT . '/uploads');
define('DATA_DIR', __DIR__ . '/daten');                 // Anmelde-Sperren, Sitzungen, Sperrdateien

const SESSION_NAME = 'ADERAADMIN';
const SESSION_IDLE = 8 * 3600;      // Abmeldung nach 8 Stunden ohne Aktivität
const SESSION_MAX = 24 * 3600;      // spätestens nach 24 Stunden neu anmelden
const LOGIN_MAX_FAILS = 8;          // höchstens 8 Fehlversuche ...
const LOGIN_WINDOW = 15 * 60;       // ... pro IP-Adresse in 15 Minuten
const CONTENT_MAX_BYTES = 6 * 1024 * 1024;
const SMALL_BODY_BYTES = 16 * 1024;
const JSON_FLAGS = JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES;
const BACKUP_NAME_RE = '/^content-\d{8}-\d{6}\.json$/D';

// Wird in geschützte Ordner geschrieben, falls deren .htaccess fehlt.
const DENY_HTACCESS = "# Kein Zugriff über das Web, hier liest und schreibt nur PHP.\n"
    . "<IfModule mod_authz_core.c>\n  Require all denied\n</IfModule>\n"
    . "<IfModule !mod_authz_core.c>\n  Order allow,deny\n  Deny from all\n</IfModule>\n";

// Alles, was versehentlich ausgegeben wird (z. B. Warnungen), abfangen; json_out() verwirft es.
define('OB_BASE_LEVEL', ob_get_level());
ob_start();
register_shutdown_function('fatal_error_response');

// ===========================================================================
// Antworten
// ===========================================================================

/** JSON-Antwort senden und beenden. */
function json_out(int $status, array $data, array $headers = []): void
{
    while (ob_get_level() > OB_BASE_LEVEL && @ob_end_clean()) {
        // Pufferinhalt (Warnungen o. ä.) verwerfen
    }
    $json = json_encode($data, JSON_FLAGS);
    if ($json === false) {
        $status = 500;
        $json = '{"ok":false,"error":"Die Antwort konnte nicht erstellt werden."}';
    }
    if (!headers_sent()) {
        http_response_code($status);
        header('Content-Type: application/json; charset=utf-8');
        header('Cache-Control: no-store');
        header('X-Content-Type-Options: nosniff');
        header('X-Robots-Tag: noindex, nofollow');
        foreach ($headers as $line) {
            header($line);
        }
    }
    echo $json;
    exit;
}

/** Erfolg: {"ok":true, …} */
function ok(array $data = []): void
{
    json_out(200, ['ok' => true] + $data);
}

/** Fehler: {"ok":false,"error":"…", …} mit HTTP-Status. */
function fail(int $status, string $message, array $extra = [], array $headers = []): void
{
    json_out($status, ['ok' => false, 'error' => $message] + $extra, $headers);
}

/** Bei einem schweren PHP-Fehler (z. B. zu wenig Arbeitsspeicher) trotzdem sauberes JSON senden. */
function fatal_error_response(): void
{
    $error = error_get_last();
    $fatal = [E_ERROR, E_PARSE, E_CORE_ERROR, E_COMPILE_ERROR, E_USER_ERROR, E_RECOVERABLE_ERROR];
    if ($error === null || !in_array($error['type'], $fatal, true) || headers_sent()) {
        return;
    }
    while (ob_get_level() > OB_BASE_LEVEL && @ob_end_clean()) {
        // Teilausgabe verwerfen
    }
    $message = stripos((string) $error['message'], 'memory') !== false
        ? 'Zu wenig Arbeitsspeicher auf dem Server. Bitte eine kleinere Datei verwenden.'
        : 'Interner Fehler auf dem Server. Bitte später nochmals versuchen.';
    http_response_code(500);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    echo json_encode(['ok' => false, 'error' => $message], JSON_FLAGS);
}

/** HTTP-Methode (HEAD zählt als GET). */
function request_method(): string
{
    $method = strtoupper((string) ($_SERVER['REQUEST_METHOD'] ?? 'GET'));
    return $method === 'HEAD' ? 'GET' : $method;
}

/** Nur die genannten Methoden erlauben, sonst 405 mit Allow-Header. Gibt die Methode zurück. */
function require_method(string ...$allowed): string
{
    $method = request_method();
    if (!in_array($method, $allowed, true)) {
        fail(405, 'Diese Methode ist hier nicht erlaubt.', [], ['Allow: ' . implode(', ', $allowed)]);
    }
    return $method;
}

/** Wert aus der Adresse (?name=…) als Text, '' wenn er fehlt oder kein Text ist. */
function query_param(string $name): string
{
    $value = $_GET[$name] ?? '';
    return is_string($value) ? $value : '';
}

/**
 * JSON aus dem Anfrage-Körper lesen (höchstens $maxBytes).
 * $assoc = true: als PHP-Array. $assoc = false: Objekte bleiben Objekte (stdClass),
 * damit beim erneuten Speichern {} nicht zu [] wird (wichtig für die Inhalte).
 * Bricht mit 400/413 ab, wenn die Daten fehlen, zu gross oder kein JSON-Objekt sind.
 */
function read_json_body(int $maxBytes, bool $assoc = true)
{
    $length = (int) ($_SERVER['CONTENT_LENGTH'] ?? 0);
    $postMax = ini_bytes((string) ini_get('post_max_size'));
    if ($postMax > 0 && $length > $postMax) {
        fail(413, 'Die Daten sind grösser als die Grenze des Servers (post_max_size = '
            . ini_get('post_max_size') . '). Bitte beim Hoster erhöhen lassen.');
    }
    if ($length > $maxBytes) {
        fail(413, 'Die Daten sind zu gross (höchstens ' . format_mb($maxBytes) . ').');
    }
    $raw = file_get_contents('php://input', false, null, 0, $maxBytes + 1);
    if (!is_string($raw) || trim($raw) === '') {
        fail(400, 'Keine Daten erhalten.');
    }
    if (strlen($raw) > $maxBytes) {
        fail(413, 'Die Daten sind zu gross (höchstens ' . format_mb($maxBytes) . ').');
    }
    if (strncmp($raw, "\xEF\xBB\xBF", 3) === 0) {
        $raw = substr($raw, 3);
    }
    $data = json_decode($raw, $assoc, 512);
    $isObject = $assoc ? (is_array($data) && ltrim($raw)[0] === '{') : ($data instanceof stdClass);
    if (!$isObject) {
        fail(400, 'Ungültige Daten (kein gültiges JSON-Objekt).');
    }
    return $data;
}

/** PHP-Grössenangabe wie «8M» oder «1G» in Byte. 0 = keine Grenze, -1 = unbegrenzt. */
function ini_bytes(string $value): int
{
    $value = trim($value);
    if ($value === '' || $value === '-1') {
        return $value === '' ? 0 : -1;
    }
    $number = (float) $value;
    switch (strtolower(substr($value, -1))) {
        case 'g':
            $number *= 1024;
            // weiter mit m
        case 'm':
            $number *= 1024;
            // weiter mit k
        case 'k':
            $number *= 1024;
    }
    return (int) $number;
}

/** Byte als «15 MB» bzw. «2.5 MB». */
function format_mb(int $bytes): string
{
    $mb = $bytes / 1048576;
    return ($mb >= 10 || $mb == floor($mb) ? (string) round($mb) : number_format($mb, 1, '.', '')) . ' MB';
}

/** Anzahl Zeichen (nicht Byte) eines UTF-8-Texts. */
function text_length(string $text): int
{
    if (function_exists('mb_strlen')) {
        return mb_strlen($text, 'UTF-8');
    }
    return (int) preg_match_all('/./su', $text);
}

// ===========================================================================
// Anmeldung, Sitzung, CSRF
// ===========================================================================

/** true, solange in api/daten/passwort.php kein gültiger Passwort-Hash steht. */
function setup_needed(): bool
{
    if (!is_string(ADMIN_PASSWORD_HASH) || ADMIN_PASSWORD_HASH === '') {
        return true;
    }
    $info = password_get_info(ADMIN_PASSWORD_HASH);
    return ($info['algoName'] ?? 'unknown') === 'unknown';
}

/** Kennung des aktuellen Passwort-Hashes: Ändert sich der Hash, sind alte Sitzungen ungültig. */
function password_fingerprint(): string
{
    return hash('sha256', 'adera-admin|' . (string) ADMIN_PASSWORD_HASH);
}

/** Läuft die Seite über HTTPS? (auch hinter einem Proxy, der X-Forwarded-Proto setzt) */
function is_https(): bool
{
    $https = $_SERVER['HTTPS'] ?? '';
    if (is_string($https) && $https !== '' && strtolower($https) !== 'off') {
        return true;
    }
    if ((string) ($_SERVER['SERVER_PORT'] ?? '') === '443') {
        return true;
    }
    $proto = $_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '';
    return is_string($proto) && strtolower(trim(explode(',', $proto)[0])) === 'https';
}

/** Sitzung einstellen: Cookie nur für HTTP (kein JavaScript), SameSite=Strict, Secure bei HTTPS. */
function session_configure(): void
{
    static $done = false;
    if ($done) {
        return;
    }
    $done = true;
    @ini_set('session.use_strict_mode', '1');
    @ini_set('session.use_only_cookies', '1');
    @ini_set('session.use_trans_sid', '0');
    @ini_set('session.cookie_httponly', '1');
    @ini_set('session.gc_maxlifetime', (string) SESSION_MAX);

    // Sitzungsdateien im eigenen, geschützten Ordner (nicht im gemeinsamen /tmp des Hosters).
    // Geht das nicht (keine Schreibrechte), gilt die Einstellung des Hosters.
    if (ini_get('session.save_handler') === 'files' && ensure_dir(DATA_DIR, true)
        && ensure_dir(DATA_DIR . '/sitzungen', false, 0700)) {
        session_save_path(DATA_DIR . '/sitzungen');
        @ini_set('session.gc_probability', '1');
        @ini_set('session.gc_divisor', '100');
    }

    session_name(SESSION_NAME);
    session_set_cookie_params([
        'lifetime' => 0,
        'path'     => '/',
        'domain'   => '',
        'secure'   => is_https(),
        'httponly' => true,
        'samesite' => 'Strict',
    ]);
}

/** Bestehende Sitzung fortsetzen – nur wenn der Browser ein Sitzungs-Cookie mitschickt. */
function session_resume(): bool
{
    session_configure();
    if (session_status() === PHP_SESSION_ACTIVE) {
        return true;
    }
    $id = $_COOKIE[SESSION_NAME] ?? '';
    if (!is_string($id) || preg_match('/^[A-Za-z0-9,-]{22,256}$/D', $id) !== 1) {
        return false;
    }
    return @session_start();
}

/** Sitzung starten (bei der Anmeldung). */
function session_begin(): void
{
    session_configure();
    if (session_status() !== PHP_SESSION_ACTIVE && !@session_start()) {
        error_log('Admin: session_start() fehlgeschlagen.');
        fail(500, 'Die Anmeldung konnte nicht gespeichert werden (Sitzung). Bitte die Schreibrechte von «api/daten/» prüfen.');
    }
}

/** Ist der Admin angemeldet? Verlängert die Sitzung bei Aktivität. */
function is_logged_in(): bool
{
    if (setup_needed() || !session_resume()) {
        return false;
    }
    $now = time();
    $last = $_SESSION['last'] ?? null;
    $since = $_SESSION['since'] ?? null;
    $valid = ($_SESSION['admin'] ?? false) === true
        && ($_SESSION['pw'] ?? '') === password_fingerprint()
        && is_int($last) && $now - $last <= SESSION_IDLE
        && is_int($since) && $now - $since <= SESSION_MAX;
    if (!$valid) {
        $_SESSION = [];
        return false;
    }
    $_SESSION['last'] = $now;
    return true;
}

/** CSRF-Token der Sitzung (wird bei Bedarf erzeugt). */
function csrf_token(): string
{
    $token = $_SESSION['csrf'] ?? '';
    if (!is_string($token) || strlen($token) !== 64) {
        $token = bin2hex(random_bytes(32));
        $_SESSION['csrf'] = $token;
    }
    return $token;
}

/** Nur für angemeldete Admins, sonst Abbruch mit 401 und "loginRequired":true. */
function require_login(): void
{
    if (!is_logged_in()) {
        fail(401, 'Nicht angemeldet. Bitte neu anmelden.', ['loginRequired' => true]);
    }
}

/** CSRF-Token im Header «X-CSRF-Token» prüfen (nach require_login), sonst Abbruch mit 403. */
function require_csrf(): void
{
    $sent = $_SERVER['HTTP_X_CSRF_TOKEN'] ?? '';
    $token = $_SESSION['csrf'] ?? '';
    if (!is_string($sent) || !is_string($token) || $token === '' || !hash_equals($token, $sent)) {
        fail(403, 'Sicherheitsprüfung fehlgeschlagen (CSRF-Token). Bitte die Seite neu laden.');
    }
}

/**
 * Für alle Admin-Endpunkte: require_login(), bei Änderungen zusätzlich require_csrf().
 * Danach wird die Sitzung geschlossen, damit parallele Anfragen (z. B. viele Einzelbilder)
 * nicht aufeinander warten.
 */
function require_admin(bool $checkCsrf): void
{
    require_login();
    if ($checkCsrf) {
        require_csrf();
    }
    session_write_close();
}

/**
 * Sperre nach Fehlversuchen: Datei mit den Zeitpunkten der Fehlversuche dieser IP-Adresse
 * öffnen und sperren. Gespeichert wird nur ein Hash der IP-Adresse (api/daten/login-….txt).
 * null, wenn api/daten/ nicht beschreibbar ist (dann ohne Sperre, Hinweis im Fehler-Log).
 *
 * @return resource|null
 */
function login_guard_open()
{
    $ip = $_SERVER['REMOTE_ADDR'] ?? '';
    if (!is_string($ip) || $ip === '') {
        return null;
    }
    if (!ensure_dir(DATA_DIR, true)) {
        error_log('Admin: api/daten/ ist nicht beschreibbar, Anmeldung ohne Sperre nach Fehlversuchen.');
        return null;
    }
    // Alte Dateien aufräumen
    $now = time();
    $files = glob(DATA_DIR . '/login-*.txt');
    if (is_array($files)) {
        foreach ($files as $old) {
            $mtime = @filemtime($old);
            if ($mtime !== false && $mtime < $now - LOGIN_WINDOW) {
                @unlink($old);
            }
        }
    }
    $handle = @fopen(DATA_DIR . '/login-' . adera_pruefwert('login', adera_ip_schluessel($ip)) . '.txt', 'c+');
    if ($handle === false) {
        return null;
    }
    if (!@flock($handle, LOCK_EX)) {
        fclose($handle);
        return null;
    }
    return $handle;
}

/**
 * Zeitpunkte der Fehlversuche im aktuellen Zeitfenster.
 *
 * @param resource $handle
 * @return int[]
 */
function login_guard_read($handle): array
{
    $times = [];
    rewind($handle);
    $limit = time() - LOGIN_WINDOW;
    foreach (explode("\n", (string) stream_get_contents($handle)) as $line) {
        if (preg_match('/^\d{1,12}$/D', $line) === 1 && (int) $line > $limit) {
            $times[] = (int) $line;
        }
    }
    return $times;
}

/**
 * Fehlversuche speichern und die Datei freigeben.
 *
 * @param resource $handle
 * @param int[] $times
 */
function login_guard_close($handle, array $times): void
{
    ftruncate($handle, 0);
    rewind($handle);
    fwrite($handle, implode("\n", $times));
    fflush($handle);
    flock($handle, LOCK_UN);
    fclose($handle);
}

// ===========================================================================
// Dateien
// ===========================================================================

/**
 * Ordner anlegen, falls nötig. $deny = true: zusätzlich Zugriff übers Web sperren
 * (.htaccess, falls sie fehlt). Gibt true zurück, wenn der Ordner beschreibbar ist.
 */
function ensure_dir(string $dir, bool $deny = false, int $mode = 0755): bool
{
    if (!is_dir($dir) && !@mkdir($dir, $mode, true) && !is_dir($dir)) {
        return false;
    }
    if ($deny && !is_file($dir . '/.htaccess')) {
        @file_put_contents($dir . '/.htaccess', DENY_HTACCESS);
    }
    return is_writable($dir);
}

/**
 * Daten in eine temporäre Datei im selben Ordner schreiben (Schritt 1 von atomic_write).
 * Gibt den Pfad der temporären Datei zurück, null bei einem Fehler.
 */
function write_temp(string $path, string $data, int $mode = 0644): ?string
{
    $tmp = dirname($path) . '/.' . basename($path) . '.' . bin2hex(random_bytes(4)) . '.tmp';
    if (@file_put_contents($tmp, $data, LOCK_EX) !== strlen($data)) {
        @unlink($tmp);
        return null;
    }
    @chmod($tmp, $mode);
    return $tmp;
}

/**
 * Datei sicher schreiben: zuerst in eine temporäre Datei, dann umbenennen. So ist die
 * Datei nie halb geschrieben, auch wenn gleichzeitig jemand die Seite lädt.
 */
function atomic_write(string $path, string $data, int $mode = 0644): bool
{
    $tmp = write_temp($path, $data, $mode);
    if ($tmp === null) {
        return false;
    }
    if (!@rename($tmp, $path)) {
        @unlink($tmp);
        return false;
    }
    return true;
}

/**
 * $fn exklusiv ausführen (Sperrdatei in api/daten/), damit zwei gleichzeitige Speichervorgänge
 * sich nicht in die Quere kommen. Ohne Schreibrecht in api/daten/ läuft $fn ohne Sperre.
 *
 * @return mixed Rückgabewert von $fn
 */
function with_lock(string $name, callable $fn)
{
    $handle = false;
    if (ensure_dir(DATA_DIR, true)) {
        $handle = @fopen(DATA_DIR . '/' . $name . '.lock', 'c');
        if ($handle !== false && !@flock($handle, LOCK_EX)) {
            fclose($handle);
            $handle = false;
        }
    }
    try {
        return $fn();
    } finally {
        if ($handle !== false) {
            flock($handle, LOCK_UN);
            fclose($handle);
        }
    }
}

// ===========================================================================
// Inhalte und Sicherungen
// ===========================================================================

/** JSON-Teil aus content.js holen (alles zwischen «window.ADERA_CONTENT =» und dem letzten «}»). */
function content_js_extract(string $js): ?string
{
    $pos = strpos($js, 'ADERA_CONTENT');
    $start = $pos === false ? false : strpos($js, '{', $pos);
    $end = strrpos($js, '}');
    if ($start === false || $end === false || $end < $start) {
        return null;
    }
    return substr($js, $start, $end - $start + 1);
}

/** Text als Inhalts-Objekt lesen, null wenn es kein JSON-Objekt ist. */
function content_decode(string $json): ?stdClass
{
    if (strncmp($json, "\xEF\xBB\xBF", 3) === 0) {
        $json = substr($json, 3);
    }
    $data = json_decode($json, false, 512);
    return $data instanceof stdClass ? $data : null;
}

/** Hat der Inhalt die Grundstruktur {"haustechnik":{…},"immobilien":{…}}? */
function content_valid($content): bool
{
    return $content instanceof stdClass
        && isset($content->haustechnik) && $content->haustechnik instanceof stdClass
        && isset($content->immobilien) && $content->immobilien instanceof stdClass;
}

/**
 * Mitgelieferte Inhalte (content/standard.js, gibt es nur im Livebetrieb) unter die im Admin
 * gespeicherten legen. So fehlt nach einem Update nichts, was neu dazugekommen ist (z.B. ein
 * neuer Bereich), auch wenn im Admin schon gespeichert wurde. Was gespeichert ist, gilt immer,
 * auch leere Felder, «aus» und gelöschte Bilder; Listen werden nie gemischt.
 */
function content_with_standard(stdClass $content): stdClass
{
    if (!is_file(CONTENT_STANDARD)) {
        return $content;
    }
    $raw = @file_get_contents(CONTENT_STANDARD);
    $json = is_string($raw) ? content_js_extract($raw) : null;
    $standard = $json !== null ? content_decode($json) : null;
    if ($standard === null) {
        error_log('Admin: content/standard.js ist beschädigt, die gespeicherten Inhalte gelten allein.');
        return $content;
    }
    return content_merge($standard, $content);
}

/** $saved über $base legen: Objekte Feld für Feld, alles andere (auch Listen) nimmt $saved. */
function content_merge(stdClass $base, stdClass $saved): stdClass
{
    $out = clone $saved;
    foreach (get_object_vars($base) as $key => $value) {
        $key = (string) $key;
        if (!property_exists($saved, $key)) {
            $out->{$key} = $value;
        } elseif ($value instanceof stdClass && $saved->{$key} instanceof stdClass) {
            $out->{$key} = content_merge($value, $saved->{$key});
        }
    }
    return $out;
}

/**
 * Aktuelle Inhalte lesen: content.json, sonst (fehlt oder beschädigt) content.js.
 * Im Livebetrieb liegen darunter die mitgelieferten Inhalte (content/standard.js, siehe
 * content_with_standard). Nie gespeichert: nur die mitgelieferten Inhalte.
 * $mtime erhält das Änderungsdatum der gelesenen Datei. null = keine Inhalte gefunden.
 * Bricht mit 500 ab, wenn eine Datei da ist, aber nicht gelesen werden kann.
 */
function content_load(int &$mtime = 0): ?stdClass
{
    $found = false;
    if (is_file(CONTENT_JSON)) {
        $found = true;
        $raw = @file_get_contents(CONTENT_JSON);
        $content = is_string($raw) ? content_decode($raw) : null;
        if ($content !== null) {
            $mtime = (int) filemtime(CONTENT_JSON);
            return content_with_standard($content);
        }
        error_log('Admin: content/content.json ist beschädigt, lese content/content.js.');
    }
    if (is_file(CONTENT_JS)) {
        $found = true;
        $raw = @file_get_contents(CONTENT_JS);
        $json = is_string($raw) ? content_js_extract($raw) : null;
        $content = $json !== null ? content_decode($json) : null;
        if ($content !== null) {
            $mtime = (int) filemtime(CONTENT_JS);
            return content_with_standard($content);
        }
    }
    // Livebetrieb: content.js ist nicht im Git, damit Updates die Inhalte aus dem Admin
    // nie überschreiben. Bis zum ersten Speichern gelten die mitgelieferten Inhalte.
    if (!$found && is_file(CONTENT_STANDARD)) {
        $found = true;
        $raw = @file_get_contents(CONTENT_STANDARD);
        $json = is_string($raw) ? content_js_extract($raw) : null;
        $content = $json !== null ? content_decode($json) : null;
        if ($content !== null) {
            $mtime = (int) filemtime(CONTENT_STANDARD);
            return $content;
        }
    }
    if ($found) {
        fail(500, 'Die Inhalte (content/content.json bzw. content.js) sind beschädigt. '
            . 'Bitte unter «Sicherungen» eine frühere Version wiederherstellen.');
    }
    return null;
}

/**
 * Inhalte speichern: content.json (formatiert) und content.js (window.ADERA_CONTENT = …;).
 * Beide Dateien werden zuerst vollständig temporär geschrieben und erst dann ersetzt.
 * Gibt das Änderungsdatum zurück; bricht bei einem Fehler mit 500 ab.
 */
function content_write(stdClass $content): int
{
    $json = json_encode($content, JSON_PRETTY_PRINT | JSON_FLAGS);
    if ($json === false) {
        fail(422, 'Die Inhalte konnten nicht als JSON gespeichert werden.');
    }
    $tmpJson = write_temp(CONTENT_JSON, $json . "\n");
    $tmpJs = $tmpJson !== null ? write_temp(CONTENT_JS, 'window.ADERA_CONTENT = ' . $json . ";\n") : null;
    if ($tmpJson === null || $tmpJs === null || !@rename($tmpJson, CONTENT_JSON) || !@rename($tmpJs, CONTENT_JS)) {
        foreach ([$tmpJson, $tmpJs] as $tmp) {
            if ($tmp !== null && is_file($tmp)) {
                @unlink($tmp);
            }
        }
        error_log('Admin: content.json/content.js konnten nicht geschrieben werden.');
        fail(500, 'Speichern fehlgeschlagen: Der Server darf im Ordner «content/» nicht schreiben. '
            . 'Bitte die Schreibrechte des Ordners «content/» (und der Dateien darin) prüfen.');
    }
    clearstatcache();
    return (int) filemtime(CONTENT_JSON);
}

/** Sicherungen, die neueste zuerst: [['name' => …, 'date' => 'TT.MM.JJJJ HH:MM', 'size' => Byte], …] */
function backup_list(): array
{
    $names = is_dir(BACKUP_DIR) ? @scandir(BACKUP_DIR) : false;
    if ($names === false) {
        return [];
    }
    $items = [];
    foreach ($names as $name) {
        if (preg_match(BACKUP_NAME_RE, $name) !== 1 || !is_file(BACKUP_DIR . '/' . $name)) {
            continue;
        }
        $items[] = [
            'name' => $name,
            // content-20261212-140501.json → 12.12.2026 14:05
            'date' => substr($name, 14, 2) . '.' . substr($name, 12, 2) . '.' . substr($name, 8, 4)
                . ' ' . substr($name, 17, 2) . ':' . substr($name, 19, 2),
            'size' => (int) filesize(BACKUP_DIR . '/' . $name),
        ];
    }
    usort($items, function (array $a, array $b): int {
        return strcmp($b['name'], $a['name']);
    });
    return $items;
}

/**
 * Den aktuellen Stand von content.json (bzw. content.js, falls es noch kein content.json gibt)
 * als content/backups/content-JJJJMMTT-HHMMSS.json sichern und nur die neuesten BACKUP_KEEP
 * Sicherungen behalten. Ist der Stand gleich wie die neueste Sicherung, wird nichts angelegt.
 * Gibt false zurück, wenn die Sicherung nicht geschrieben werden konnte.
 */
function content_backup(): bool
{
    $raw = null;
    if (is_file(CONTENT_JSON)) {
        $raw = @file_get_contents(CONTENT_JSON);
    } elseif (is_file(CONTENT_JS)) {
        $js = @file_get_contents(CONTENT_JS);
        $raw = is_string($js) ? (content_js_extract($js) ?? $js) . "\n" : false;
    }
    if ($raw === false) {
        return false;
    }
    if ($raw === null || trim($raw) === '') {
        return true; // noch nichts zu sichern
    }
    if (!ensure_dir(BACKUP_DIR, true)) {
        return false;
    }
    $existing = backup_list();
    // Gleicher Stand wie die neueste Sicherung: nicht doppelt sichern
    if (!$existing || @file_get_contents(BACKUP_DIR . '/' . $existing[0]['name']) !== $raw) {
        // Eindeutiger Name (zwei Speichervorgänge in derselben Sekunde: eine Sekunde weiter)
        $now = time();
        $name = '';
        for ($i = 0; $i < 60; $i++) {
            $name = 'content-' . date('Ymd-His', $now + $i) . '.json';
            if (!file_exists(BACKUP_DIR . '/' . $name)) {
                break;
            }
        }
        if (!atomic_write(BACKUP_DIR . '/' . $name, $raw, 0644)) {
            return false;
        }
    }
    // Älteste Sicherungen löschen, nur die neuesten BACKUP_KEEP behalten
    foreach (array_slice(backup_list(), max(1, BACKUP_KEEP)) as $old) {
        @unlink(BACKUP_DIR . '/' . $old['name']);
    }
    return true;
}
