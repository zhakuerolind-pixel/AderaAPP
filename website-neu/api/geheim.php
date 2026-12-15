<?php
/*
 * Geheimer Schlüssel für die Prüfwerte von IP-Adressen (Kontaktformular, Sperre nach
 * Fehlversuchen beim Anmelden).
 *
 * Ein Prüfwert ohne Geheimnis lässt sich bei IPv4 in wenigen Minuten zurückrechnen.
 * Darum erzeugt der Server beim ersten Gebrauch einen zufälligen Schlüssel und legt ihn
 * in api/daten/geheim.php ab. Die Datei liegt nur auf dem Server und ist nicht im Git.
 * Wird sie gelöscht, entsteht ein neuer Schlüssel. Dabei gehen nur laufende Sperren verloren.
 */

declare(strict_types=1);

// direkt im Browser aufgerufen: nichts tun
if (realpath((string) ($_SERVER['SCRIPT_FILENAME'] ?? '')) === __FILE__) {
    http_response_code(404);
    exit;
}

function adera_geheim(): string
{
    static $geheim = null;
    if ($geheim !== null) {
        return $geheim;
    }
    $datei = __DIR__ . '/daten/geheim.php';
    $wert = is_file($datei) ? @include $datei : null;
    if (is_string($wert) && strlen($wert) >= 32) {
        return $geheim = $wert;
    }
    $ordner = dirname($datei);
    if (is_dir($ordner) && is_writable($ordner)) {
        $tmp = $ordner . '/.geheim.' . bin2hex(random_bytes(4)) . '.tmp';
        $inhalt = "<?php\nreturn '" . bin2hex(random_bytes(32)) . "';\n";
        // Zuerst in eine eigene Datei, dann umbenennen: so liest nie jemand eine halbe Datei.
        // Legen zwei Aufrufe gleichzeitig einen Schlüssel an, gilt der zuletzt umbenannte für beide.
        if (@file_put_contents($tmp, $inhalt, LOCK_EX) === strlen($inhalt)) {
            @chmod($tmp, 0600);
            if (@rename($tmp, $datei)) {
                $wert = @include $datei;
                if (is_string($wert) && strlen($wert) >= 32) {
                    return $geheim = $wert;
                }
            }
        }
        @unlink($tmp);
    }
    error_log('Adera: api/daten/ ist nicht beschreibbar, Prüfwerte ohne eigenen Schlüssel.');
    return $geheim = hash('sha256', __DIR__ . '|' . php_uname());
}

/** Prüfwert einer IP-Adresse für einen Zweck ('kontakt', 'login'), nicht zurückrechenbar ohne den Schlüssel. */
function adera_pruefwert(string $zweck, string $ip): string
{
    return hash_hmac('sha256', $zweck . '|' . $ip, adera_geheim());
}
