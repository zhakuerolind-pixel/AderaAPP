<?php
/*
 * content/content.js für die Seiten und den Admin (die .htaccess leitet hierher um).
 *
 * Ausgabe: «window.ADERA_CONTENT = {…};»
 *   - Noch nie im Admin gespeichert: die mitgelieferten Inhalte (content/standard.js).
 *   - Gespeichert: die Inhalte aus dem Admin, darunter die mitgelieferten. Was nach einem
 *     Update neu dazukommt, ist so sofort da. Was im Admin gespeichert ist, gilt immer.
 *
 * Ohne .htaccess (z.B. lokal mit «python3 -m http.server») kommt content/content.js direkt.
 */

declare(strict_types=1);

require __DIR__ . '/lib.php';

require_method('GET');

$mtime = 0;
$content = content_load($mtime);
if ($content === null) {
    fail(404, 'Keine Inhalte gefunden (content/standard.js fehlt).');
}

// Geändert, wenn im Admin gespeichert oder ein Update eingespielt wurde
$stand = 0;
foreach ([CONTENT_JSON, CONTENT_JS, CONTENT_STANDARD] as $datei) {
    if (is_file($datei)) {
        $stand = max($stand, (int) filemtime($datei));
    }
}

$js = json_encode($content, JSON_FLAGS);
if ($js === false) {
    fail(500, 'Die Inhalte konnten nicht ausgegeben werden.');
}

while (ob_get_level() > OB_BASE_LEVEL && @ob_end_clean()) {
    // Warnungen o. ä. verwerfen
}
header('Content-Type: text/javascript; charset=utf-8');
header('Cache-Control: no-cache');
header('X-Content-Type-Options: nosniff');
if ($stand > 0) {
    header('Last-Modified: ' . gmdate('D, d M Y H:i:s', $stand) . ' GMT');
    $seit = strtotime((string) ($_SERVER['HTTP_IF_MODIFIED_SINCE'] ?? ''));
    if ($seit !== false && $seit >= $stand) {
        http_response_code(304);
        exit;
    }
}
echo 'window.ADERA_CONTENT = ', $js, ";\n";
