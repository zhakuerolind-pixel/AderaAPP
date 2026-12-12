<?php
/*
 * Inhalte der Website lesen und speichern
 *
 *   GET  content.php   öffentlich (dieselben Daten stehen ohnehin in content/content.js)
 *                      → {"ok":true,"content":{…},"savedAt":"2026-12-12T14:05:01+01:00"}
 *   POST content.php   angemeldet + Header X-CSRF-Token, JSON {"content":{…}} (höchstens 6 MB)
 *                      → {"ok":true,"savedAt":"…"}
 *
 * Gelesen wird content/content.json (fehlt die Datei: content/content.js).
 * Beim Speichern wird zuerst der bisherige Stand nach content/backups/ gesichert, dann werden
 * content/content.json und content/content.js («window.ADERA_CONTENT = {…};») geschrieben.
 */

declare(strict_types=1);

require __DIR__ . '/lib.php';

$method = require_method('GET', 'POST');

if ($method === 'GET') {
    $mtime = 0;
    $content = content_load($mtime);
    if ($content === null) {
        fail(404, 'Keine Inhalte gefunden (content/content.json und content/content.js fehlen).');
    }
    ok(['content' => $content, 'savedAt' => date('c', $mtime)]);
}

// POST: speichern
require_admin(true);
$body = read_json_body(CONTENT_MAX_BYTES, false);
$content = $body->content ?? null;
if (!content_valid($content)) {
    fail(422, 'Ungültige Inhalte: Erwartet wird ein Objekt mit den Bereichen «haustechnik» und «immobilien».');
}

$savedAt = with_lock('inhalte', function () use ($content): int {
    if (!content_backup()) {
        error_log('Admin: Sicherung in content/backups/ fehlgeschlagen.');
        fail(500, 'Die Sicherungskopie konnte nicht angelegt werden, darum wurde nicht gespeichert. '
            . 'Bitte die Schreibrechte des Ordners «content/backups/» prüfen.');
    }
    return content_write($content);
});

ok(['savedAt' => date('c', $savedAt)]);
