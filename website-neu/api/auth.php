<?php
/*
 * Anmeldung für den Admin-Editor
 *
 *   GET  auth.php?action=status   {"ok":true,"loggedIn":…,"setupNeeded":…,"csrf":"…","php":"…","gd":…,
 *                                  "uploadMax":"…","postMax":"…","limits":{…}}
 *   POST auth.php?action=login    JSON {"password":"…"} → {"ok":true,"csrf":"…"}
 *                                 401 Passwort falsch, 429 zu viele Fehlversuche,
 *                                 409 noch kein Passwort eingerichtet ("setupNeeded":true)
 *   POST auth.php?action=logout   → {"ok":true}
 *   POST auth.php?action=hash     JSON {"password":"…"} → {"ok":true,"line":"const ADMIN_PASSWORD_HASH = '…';"}
 *                                 Nur solange kein Passwort eingerichtet ist. Speichert nichts:
 *                                 und "file" (Inhalt von api/daten/passwort.php). Die Datei
 *                                 wird von Hand beim Hoster in api/daten/ hochgeladen.
 *
 * Das CSRF-Token muss bei allen Änderungen (content, backups, upload) im Header
 * «X-CSRF-Token» mitgeschickt werden.
 */

declare(strict_types=1);

require __DIR__ . '/lib.php';

$action = query_param('action');

if ($action === 'status') {
    require_method('GET');
    $setup = setup_needed();
    $loggedIn = !$setup && is_logged_in();
    $csrf = $loggedIn ? csrf_token() : '';
    if (session_status() === PHP_SESSION_ACTIVE) {
        session_write_close();
    }
    ok([
        'loggedIn'    => $loggedIn,
        'setupNeeded' => $setup,
        'csrf'        => $csrf,
        // Technik (PHP-Version, GD, Limits) nur für den Admin und bei der Einrichtung
        'php'         => ($loggedIn || $setup) ? PHP_VERSION : null,
        'gd'          => ($loggedIn || $setup) ? (extension_loaded('gd') && function_exists('imagecreatetruecolor')) : null,
        'uploadMax'   => ($loggedIn || $setup) ? (string) ini_get('upload_max_filesize') : null,
        'postMax'     => ($loggedIn || $setup) ? (string) ini_get('post_max_size') : null,
        'limits'      => [
            'imageMb'    => MAX_IMAGE_MB,
            'pdfMb'      => MAX_PDF_MB,
            'videoMb'    => MAX_VIDEO_MB,
            'imageMaxPx' => IMAGE_MAX_PX,
        ],
    ]);
}

if ($action === 'login') {
    require_method('POST');
    if (setup_needed()) {
        fail(409, 'Es ist noch kein Admin-Passwort eingerichtet. Bitte zuerst ein Passwort festlegen '
            . 'und die Datei passwort.php in den Ordner api/daten/ hochladen.', ['setupNeeded' => true]);
    }
    $body = read_json_body(SMALL_BODY_BYTES);
    $password = $body['password'] ?? '';
    if (!is_string($password)) {
        $password = '';
    }

    // Sperre nach zu vielen Fehlversuchen (pro IP-Adresse)
    $guard = login_guard_open();
    $fails = $guard !== null ? login_guard_read($guard) : [];
    if (count($fails) >= LOGIN_MAX_FAILS) {
        $wait = max(1, min($fails) + LOGIN_WINDOW - time());
        login_guard_close($guard, $fails);
        fail(429, 'Zu viele Fehlversuche. Bitte in ' . (int) ceil($wait / 60) . ' Minuten nochmals versuchen.',
            [], ['Retry-After: ' . $wait]);
    }

    // password_verify vergleicht in konstanter Zeit
    try {
        $valid = strlen($password) <= 4096 && password_verify($password, ADMIN_PASSWORD_HASH);
    } catch (Throwable $e) {
        $valid = false;
    }

    if (!$valid) {
        if ($guard !== null) {
            $fails[] = time();
            login_guard_close($guard, $fails);
        }
        usleep(random_int(200000, 400000)); // bremst automatisches Durchprobieren zusätzlich
        fail(401, 'Passwort falsch.');
    }
    if ($guard !== null) {
        login_guard_close($guard, []); // Fehlversuche zurücksetzen
    }

    // Neue Sitzungs-ID nach der Anmeldung (Schutz vor untergeschobenen Sitzungen)
    session_begin();
    session_regenerate_id(true);
    $now = time();
    $_SESSION = [
        'admin' => true,
        'pw'    => password_fingerprint(),
        'since' => $now,
        'last'  => $now,
    ];
    $csrf = csrf_token();
    session_write_close();
    ok(['csrf' => $csrf]);
}

if ($action === 'logout') {
    require_method('POST');
    if (session_resume()) {
        $_SESSION = [];
        $params = session_get_cookie_params();
        setcookie(session_name(), '', [
            'expires'  => time() - 3600,
            'path'     => $params['path'],
            'domain'   => $params['domain'],
            'secure'   => $params['secure'],
            'httponly' => true,
            'samesite' => 'Strict',
        ]);
        session_destroy();
    }
    ok();
}

if ($action === 'hash') {
    require_method('POST');
    if (!setup_needed()) {
        fail(403, 'Es ist bereits ein Passwort eingerichtet. Zum Ändern beim Hoster die Datei '
            . 'api/daten/passwort.php löschen und die Einrichtung wiederholen.');
    }
    $body = read_json_body(SMALL_BODY_BYTES);
    $password = $body['password'] ?? null;
    if (!is_string($password) || preg_match('//u', $password) !== 1) {
        fail(422, 'Bitte ein Passwort eingeben.');
    }
    if (preg_match('/[\x00-\x1F\x7F]/', $password) === 1) {
        fail(422, 'Das Passwort darf keine Steuerzeichen (z. B. Tabulator) enthalten.');
    }
    if (text_length($password) < 10) {
        fail(422, 'Das Passwort muss mindestens 10 Zeichen lang sein.');
    }
    if (strlen($password) > 72) {
        fail(422, 'Das Passwort ist zu lang (höchstens 72 Byte; Umlaute zählen doppelt).');
    }
    $hash = password_hash($password, PASSWORD_BCRYPT, ['cost' => 12]);
    if (!is_string($hash) || strncmp($hash, '$2y$', 4) !== 0) {
        fail(500, 'Der Hash konnte nicht erzeugt werden.');
    }
    $line = "const ADMIN_PASSWORD_HASH = '" . $hash . "';";
    ok([
        'line' => $line,
        'file' => "<?php\n// Admin-Passwort der Adera-Website, nur der Hash (nie das Passwort).\n"
            . '// Erstellt am ' . date('d.m.Y H:i') . ". Gehört in den Ordner api/daten/.\n"
            . $line . "\n",
    ]);
}

fail(400, 'Unbekannte Aktion.');
