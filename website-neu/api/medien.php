<?php
/*
 * Bilder und Dateien für den Admin auflisten – nur angemeldet
 *
 *   GET medien.php
 *   → {"ok":true,"dateien":[{"url":"uploads/2026/12/bad-1a2b3c4d.jpg","typ":"image","groesse":123456,
 *                             "zeit":1797000000}, …]}
 *
 * Zuerst die hochgeladenen Dateien aus uploads/JJJJ/MM/ (neueste zuerst), danach die
 * mitgelieferten Fotos aus assets/img/ (je nur die Version «-900.jpg», mit "mitgeliefert":true).
 * Die Bildfolgen in uploads/frames/ werden nicht aufgelistet.
 */

declare(strict_types=1);

require __DIR__ . '/lib.php';

require_method('GET');
require_admin(false);

const MEDIEN_TYPEN = ['jpg' => 'image', 'jpeg' => 'image', 'png' => 'image', 'webp' => 'image',
    'pdf' => 'pdf', 'mp4' => 'video'];

$dateien = [];
$hochgeladen = glob(UPLOAD_DIR . '/[0-9][0-9][0-9][0-9]/[0-9][0-9]/*', GLOB_NOSORT);
foreach (is_array($hochgeladen) ? $hochgeladen : [] as $pfad) {
    $endung = strtolower(pathinfo($pfad, PATHINFO_EXTENSION));
    if (!isset(MEDIEN_TYPEN[$endung]) || !is_file($pfad)) {
        continue;
    }
    // Dateinamen, die nicht UTF-8 sind (z.B. per FTP von Windows), lassen sich nicht als JSON ausgeben
    if (!preg_match('//u', $pfad)) {
        continue;
    }
    $dateien[] = [
        'url'     => 'uploads/' . str_replace('\\', '/', substr($pfad, strlen(UPLOAD_DIR) + 1)),
        'typ'     => MEDIEN_TYPEN[$endung],
        'groesse' => (int) @filesize($pfad),
        'zeit'    => (int) @filemtime($pfad),
    ];
}
usort($dateien, function (array $a, array $b): int {
    return $b['zeit'] <=> $a['zeit'];
});

$mitgeliefert = glob(SITE_ROOT . '/assets/img/*-900.jpg');
foreach (is_array($mitgeliefert) ? $mitgeliefert : [] as $pfad) {
    if (!preg_match('//u', $pfad)) {
        continue;
    }
    $dateien[] = [
        'url'          => 'assets/img/' . basename($pfad),
        'typ'          => 'image',
        'groesse'      => (int) @filesize($pfad),
        'zeit'         => (int) @filemtime($pfad),
        'mitgeliefert' => true,
    ];
}

ok(['dateien' => $dateien]);
