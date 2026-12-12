<?php
/*
 * Sicherungen der Inhalte (content/backups/)
 *
 *   GET  backups.php   angemeldet
 *                      → {"ok":true,"backups":[{"name":"content-20261212-140501.json",
 *                                               "date":"12.12.2026 14:05","size":12345}, …]}
 *                      (neueste zuerst)
 *   POST backups.php   angemeldet + Header X-CSRF-Token,
 *                      JSON {"action":"restore","name":"content-20261212-140501.json"}
 *                      → {"ok":true,"savedAt":"…"}
 *
 * Beim Wiederherstellen wird zuerst der aktuelle Stand gesichert, danach werden
 * content/content.json und content/content.js aus der Sicherung geschrieben.
 */

declare(strict_types=1);

require __DIR__ . '/lib.php';

$method = require_method('GET', 'POST');
require_admin($method === 'POST');

if ($method === 'GET') {
    ok(['backups' => backup_list()]);
}

// POST: wiederherstellen
$body = read_json_body(SMALL_BODY_BYTES);
if (($body['action'] ?? '') !== 'restore') {
    fail(400, 'Unbekannte Aktion.');
}
$name = $body['name'] ?? '';
if (!is_string($name) || preg_match(BACKUP_NAME_RE, $name) !== 1) {
    fail(400, 'Ungültiger Name der Sicherung.');
}
$path = BACKUP_DIR . '/' . $name;
if (!is_file($path)) {
    fail(404, 'Diese Sicherung gibt es nicht (mehr).');
}
$raw = @file_get_contents($path);
$content = is_string($raw) ? content_decode($raw) : null;
if (!content_valid($content)) {
    fail(422, 'Diese Sicherung ist beschädigt und kann nicht wiederhergestellt werden.');
}

$savedAt = with_lock('inhalte', function () use ($content): int {
    if (!content_backup()) {
        error_log('Admin: Sicherung in content/backups/ fehlgeschlagen.');
        fail(500, 'Der aktuelle Stand konnte nicht gesichert werden, darum wurde nichts wiederhergestellt. '
            . 'Bitte die Schreibrechte des Ordners «content/backups/» prüfen.');
    }
    return content_write($content);
});

ok(['savedAt' => date('c', $savedAt)]);
