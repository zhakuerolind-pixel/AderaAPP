<?php
/*
 * Seiten mit fertigem Text für Suchmaschinen und Dienste ohne JavaScript (R33 Unterseiten).
 *
 * Die .htaccess leitet hierher (Abschnitte 5 und 7):
 *   «/»               Firmenseite (haustechnik.html oder immobilien.html, je nach Domain)
 *   «/<adresse>/»     Unterseite aus content.<firma>.seiten (Leistung, Referenz, Gebiet)
 *   «/sitemap.xml»    Startseite, eingeschaltete Unterseiten, Impressum und Datenschutz
 *
 * Grundlage ist die HTML-Datei der Firma. Dazu kommen Titel, Beschreibung, canonical, Open Graph,
 * strukturierte Daten und im <div id="app"> der Text der Seite als einfaches HTML. site.js ersetzt
 * ihn beim Laden durch die gestaltete Seite mit demselben Text (unterseiten.js für die Unterseiten).
 * Die festen Titel («Überblick», «Häufige Fragen.» …) stehen gleich in assets/js/unterseiten.js.
 * Wer sie hier ändert, ändert sie dort auch.
 *
 * Die Inhalte kommen wie bei api/inhalte.php aus dem Admin (gespeichert) über den mitgelieferten
 * (content/standard.js). Geht etwas schief (Inhalte beschädigt, PHP-Fehler), kommt die HTML-Datei
 * ohne Text: Die Seite funktioniert dann wie bisher mit JavaScript.
 *
 * Läuft mit PHP 7.4 bis 8.4, ohne Bibliotheken.
 */

declare(strict_types=1);

// Keine Fehlermeldungen mit Serverpfaden an Besucher (auch wenn der Hoster display_errors eingeschaltet hat)
@ini_set('display_errors', '0');

const US_DOMAIN = ['haustechnik' => 'aderapartner.ch', 'immobilien' => 'aderaimmobilien.ch'];
const US_SLUG = '/^[a-z0-9]+(?:-[a-z0-9]+)*$/D';
const US_ZAHL = ['', 'einem', 'zwei', 'drei', 'vier', 'fünf', 'sechs', 'sieben', 'acht', 'neun', 'zehn', 'elf', 'zwölf'];
const US_TYP_KICKER = ['leistung' => 'Angebot', 'referenz' => 'Referenz', 'gebiet' => 'Gebiet'];
const US_HINWEIS_VIS = 'Bilder mit dem Hinweis «Visualisierung» sind auf Basis eigener Fotos bearbeitet.';
// Grössen des grossen Fotos (gleich in unterseiten.js), für den Preload
const US_GR_KOPF = '(max-width: 900px) 92vw, 46vw';
const US_GR_REF = '(max-width: 900px) 100vw, 1200px';

$US = [
    'firma' => is_string($_GET['firma'] ?? null) ? $_GET['firma'] : '',
    'slug' => is_string($_GET['seite'] ?? null) ? strtolower(substr($_GET['seite'], 0, 81)) : '',
    'sitemap' => isset($_GET['sitemap']),
    'root' => rtrim(str_replace('\\', '/', dirname((string) ($_SERVER['SCRIPT_NAME'] ?? '/seite.php'))), '/') . '/',
    'shell' => '',
    'fertig' => false,
];

$methode = strtoupper((string) ($_SERVER['REQUEST_METHOD'] ?? 'GET'));
if ($methode !== 'GET' && $methode !== 'HEAD') {
    http_response_code(405);
    header('Allow: GET, HEAD');
    exit;
}
if (!array_key_exists($US['firma'], US_DOMAIN) || ($US['slug'] !== '' && (strlen($US['slug']) > 80 || !preg_match(US_SLUG, $US['slug'])))) {
    http_response_code(404);
    header('Content-Type: text/plain; charset=utf-8');
    echo "Nicht gefunden.\n";
    exit;
}
$shell = @file_get_contents(__DIR__ . '/' . $US['firma'] . '.html');
if (!is_string($shell) || $shell === '') {
    http_response_code(500);
    header('Content-Type: text/plain; charset=utf-8');
    echo "Die Seite fehlt auf dem Server.\n";
    exit;
}
$US['shell'] = $shell;
us_zustand($US);

// Ab hier: Bricht etwas ab (fail() in lib.php, schwerer Fehler), kommt die HTML-Datei ohne Text.
ob_start();
register_shutdown_function('us_notfall');
require __DIR__ . '/api/lib.php';

/** Zustand für den Notausgang, auch wenn diese Datei nicht im globalen Bereich läuft (z.B. aus einem Router) */
function us_zustand(?array $neu = null): array
{
    static $z = [];
    if ($neu !== null) {
        $z = $neu + $z;
    }
    return $z;
}

/** Notausgang: HTML-Datei (bei Unterseiten mit <base> und Adresse für site.js) bzw. die feste sitemap.xml. */
function us_notfall(): void
{
    $US = us_zustand();
    if (!isset($US['firma']) || !empty($US['fertig'])) {
        return;
    }
    while (ob_get_level() > 0 && @ob_end_clean()) {
        // Teilausgabe und Fehlermeldungen verwerfen
    }
    if (headers_sent()) {
        return;
    }
    header_remove();
    header('Cache-Control: no-store');
    if ($US['sitemap']) {
        $datei = __DIR__ . '/domains/' . US_DOMAIN[$US['firma']] . '/sitemap.xml';
        $xml = is_file($datei) ? @file_get_contents($datei) : false;
        http_response_code(is_string($xml) ? 200 : 503);
        header('Content-Type: application/xml; charset=utf-8');
        echo is_string($xml) ? $xml : '';
        return;
    }
    http_response_code($US['slug'] !== '' ? 503 : 200);
    if ($US['slug'] !== '') {
        header('Retry-After: 300');
    }
    header('Content-Type: text/html; charset=utf-8');
    echo $US['slug'] !== '' ? us_grundgeruest((string) $US['shell'], $US['slug'], $US['root']) : (string) $US['shell'];
    flush();
}

// ===========================================================================
// Kleine Helfer (wie in site.js und unterseiten.js)
// ===========================================================================

function us_h(string $s): string
{
    return htmlspecialchars($s, ENT_QUOTES | ENT_SUBSTITUTE | ENT_HTML5, 'UTF-8');
}
/** Text eines Feldes, getrimmt; alles andere als Text oder Zahl ergibt ''. */
function us_t($v): string
{
    return is_string($v) || is_int($v) || is_float($v) ? trim((string) $v) : '';
}
/** «wahr» wie in JavaScript (aktiv, Schalter) */
function us_wahr($v): bool
{
    return !($v === null || $v === false || $v === 0 || $v === 0.0 || $v === '');
}
/** Liste von Objekten (Einträge ohne Objekt fallen weg) */
function us_objs($a): array
{
    $r = [];
    if (is_array($a)) {
        foreach ($a as $x) {
            if (is_array($x)) {
                $r[] = $x;
            }
        }
    }
    return $r;
}
/** Zeilen: Liste oder Text mit einer Zeile pro Eintrag */
function us_zeilen($a): array
{
    $teile = is_array($a) ? $a : preg_split('/\r?\n/', is_string($a) ? $a : '');
    $r = [];
    foreach ($teile ?: [] as $x) {
        $x = us_t($x);
        if ($x !== '') {
            $r[] = $x;
        }
    }
    return $r;
}
function us_pad(int $n): string
{
    return ($n < 10 ? '0' : '') . $n;
}
function us_tel_href(string $tel): string
{
    $d = preg_replace('/[^\d+]/', '', $tel) ?? '';
    if ($d !== '' && $d[0] === '0') {
        $d = '+41' . substr($d, 1);
    }
    return 'tel:' . $d;
}
/** Absätze wie absaetze() in unterseiten.js (ohne Link auf die Telefonnummer) */
function us_absaetze(string $text): string
{
    $h = '';
    foreach (preg_split('/\r?\n+/', $text) ?: [] as $p) {
        $p = trim($p);
        if ($p !== '') {
            $h .= '<p>' . us_h($p) . '</p>';
        }
    }
    return $h;
}
/** Adresse wie slugVon() in site.js: «Würenlingen» -> «wuerenlingen» */
function us_slug_von(string $t): string
{
    $s = str_replace(['Ä', 'Ö', 'Ü', 'ä', 'ö', 'ü', 'ß'], ['ae', 'oe', 'ue', 'ae', 'oe', 'ue', 'ss'], $t);
    $s = function_exists('mb_strtolower') ? mb_strtolower($s, 'UTF-8') : strtolower($s);
    if (class_exists('Normalizer')) {
        $n = Normalizer::normalize($s, Normalizer::FORM_D);
        if (is_string($n)) {
            $s = preg_replace('/\p{Mn}+/u', '', $n) ?? $s;
        }
    }
    return trim(preg_replace('/[^a-z0-9]+/', '-', $s) ?? '', '-');
}

// ===========================================================================
// Unterseiten (wie der Block «R33 Unterseiten» in site.js)
// ===========================================================================

function us_seiten(array $co): array
{
    $r = [];
    foreach (us_objs($co['seiten'] ?? null) as $s) {
        if (preg_match(US_SLUG, us_t($s['slug'] ?? ''))) {
            $r[] = $s;
        }
    }
    return $r;
}
function us_finden(array $co, string $slug): ?array
{
    foreach (us_seiten($co) as $s) {
        if (us_t($s['slug']) === $slug) {
            return $s;
        }
    }
    return null;
}
function us_an(?array $s): bool
{
    return $s !== null && us_wahr($s['aktiv'] ?? null);
}
function us_typ(array $s): string
{
    $t = $s['typ'] ?? '';
    return $t === 'referenz' || $t === 'gebiet' ? $t : 'leistung';
}
function us_passt_zu(array $s, string $titel): bool
{
    $titel = trim($titel);
    if ($titel === '') {
        return false;
    }
    if (us_t($s['titel'] ?? '') === $titel) {
        return true;
    }
    $w = explode('-', us_slug_von($titel));
    foreach (explode('-', us_t($s['slug'])) as $x) {
        if (!in_array($x, $w, true)) {
            return false;
        }
    }
    return true;
}
function us_zu_karte(array $co, ?array $x): ?array
{
    if ($x === null) {
        return null;
    }
    foreach (us_seiten($co) as $s) {
        if (us_typ($s) === 'leistung' && us_passt_zu($s, us_t($x['titel'] ?? ''))) {
            return $s;
        }
    }
    return null;
}
function us_zu_projekt(array $co, string $name): ?array
{
    $n = us_slug_von($name);
    if ($n === '') {
        return null;
    }
    foreach (us_seiten($co) as $s) {
        if (($s['typ'] ?? '') === 'referenz' && (us_t($s['slug']) === $n || us_passt_zu($s, $name))) {
            return $s;
        }
    }
    return null;
}
/** Karte im Angebot zur Unterseite: [Karte, Index, Anzahl] */
function us_karte_von(array $co, array $s): ?array
{
    $L = us_objs($co['leistungen']['liste'] ?? null);
    foreach ($L as $i => $x) {
        $z = us_zu_karte($co, $x);
        if ($z !== null && us_t($z['slug']) === us_t($s['slug'])) {
            return [$x, $i, count($L)];
        }
    }
    return null;
}
/** Projektgruppe zur Referenz: [Gruppe, Index, Anzahl] */
function us_gruppe_von(array $co, array $s): ?array
{
    $G = [];
    foreach (us_objs($co['projekte']['gruppen'] ?? null) as $g) {
        if (us_t($g['name'] ?? '') !== '') {
            $G[] = $g;
        }
    }
    foreach ($G as $i => $g) {
        $z = us_zu_projekt($co, us_t($g['name']));
        if ($z !== null && us_t($z['slug']) === us_t($s['slug'])) {
            return [$g, $i, count($G)];
        }
    }
    return null;
}
function us_fakten(array $s): array
{
    $r = [];
    foreach (us_objs($s['fakten'] ?? null) as $x) {
        if (us_t($x['name'] ?? '') !== '' && us_t($x['wert'] ?? '') !== '') {
            $r[] = ['name' => us_t($x['name']), 'wert' => us_t($x['wert'])];
        }
    }
    return $r;
}
function us_mit_bild($x): bool
{
    return is_array($x) && us_t($x['bild'] ?? '') !== '';
}
function us_galerie(array $s): array
{
    return array_values(array_filter(us_objs($s['galerie'] ?? null), 'us_mit_bild'));
}
function us_ablauf(array $s): array
{
    return array_values(array_filter(us_objs($s['ablauf'] ?? null), function ($x) {
        return us_t($x['titel'] ?? '') !== '' || us_t($x['text'] ?? '') !== '';
    }));
}
function us_fragen(array $s): array
{
    return array_values(array_filter(us_objs($s['fragen'] ?? null), function ($x) {
        return us_t($x['frage'] ?? '') !== '' && us_t($x['antwort'] ?? '') !== '';
    }));
}
function us_schritte_titel(int $n): string
{
    return $n === 1 ? 'In einem Schritt.' : 'In ' . ($n > 0 && $n < count(US_ZAHL) ? US_ZAHL[$n] : (string) $n) . ' Schritten.';
}
/** Grosse Fassung eines Fotos (bigSrc in site.js) als ganze Adresse */
function us_absolut(string $web, string $src): string
{
    $src = trim($src);
    if ($src === '' || $web === '') {
        return '';
    }
    if (preg_match('~^https?://~', $src)) {
        return $src;
    }
    if (strpos($src, 'assets/') !== 0) {
        return '';
    }
    return $web . (preg_replace('~^(assets/img/.+)-(600|900|1200)\.jpg$~', '$1-1200.jpg', $src) ?? $src);
}

/** Verwandte Seiten wie verwandtListe() in unterseiten.js (ohne Fotos) */
function us_verwandt(array $co, array $s, string $root): array
{
    $r = [];
    $gesehen = [];
    $projekte = us_wahr($co['projekte']['aktiv'] ?? null) && count(us_objs($co['projekte']['liste'] ?? null)) > 0;
    foreach (us_zeilen($s['verwandt'] ?? null) as $slug) {
        $slug = strtolower($slug);
        if (isset($gesehen[$slug]) || $slug === us_t($s['slug'])) {
            continue;
        }
        $gesehen[$slug] = true;
        $v = us_finden($co, $slug);
        if ($v === null) {
            continue;
        }
        $an = us_an($v);
        $typ = us_typ($v);
        $o = ['typ' => $typ, 'titel' => us_t($v['titel'] ?? '') ?: $slug, 'text' => us_t($v['kurz'] ?? '') ?: us_t($v['untertitel'] ?? '')];
        $g = $typ === 'referenz' ? us_gruppe_von($co, $v) : null;
        $k = $typ === 'referenz' ? null : us_karte_von($co, $v);
        if ($g !== null && $o['text'] === '') {
            $o['text'] = implode(', ', array_filter(array_map('trim', preg_split('/\s+·\s+/u', us_t($g[0]['fakten'] ?? '')) ?: [])));
        }
        if ($k !== null && $o['text'] === '') {
            $o['text'] = us_t($k[0]['text'] ?? '');
        }
        if ($an) {
            $o['href'] = $root . $slug . '/';
        } elseif ($typ === 'referenz' && $g !== null && $projekte) {
            $o['href'] = $root . '#projekte';
        } elseif ($typ !== 'referenz' && $k !== null) {
            $o['href'] = $root . '#angebot';
        } else {
            continue;
        }
        $r[] = $o;
    }
    return $r;
}

// ===========================================================================
// Text der Seiten (einfaches HTML im <div id="app">)
// ===========================================================================

function us_kopf_nav(array $co, string $key, string $root): string
{
    $m = [];
    $story = $co['story'] ?? [];
    $ablauf = is_array($story) && us_wahr($story['aktiv'] ?? null) ? (us_t($story['menu'] ?? '') ?: 'Ablauf') : '';
    $projekte = us_wahr($co['projekte']['aktiv'] ?? null) && count(us_objs($co['projekte']['liste'] ?? null)) > 0;
    if ($key === 'immobilien') {
        if ($projekte) {
            $m['#projekte'] = 'Referenzen';
        }
        if ($ablauf !== '') {
            $m['#ablauf'] = $ablauf;
        }
        $m['#angebot'] = 'Angebot';
    } else {
        $m['#angebot'] = 'Angebot';
        if ($ablauf !== '') {
            $m['#ablauf'] = $ablauf;
        }
        if ($projekte) {
            $m['#projekte'] = 'Projekte';
        }
    }
    if (us_wahr($co['team']['aktiv'] ?? null)) {
        $m['#unternehmen'] = 'Unternehmen';
    }
    if (us_wahr($co['jobs']['aktiv'] ?? null)) {
        $m['#jobs'] = 'Stellen';
    }
    $m['#kontakt'] = 'Kontakt';
    $h = '';
    foreach ($m as $ziel => $text) {
        $h .= '<li><a href="' . us_h($root . $ziel) . '">' . us_h($text) . '</a></li>';
    }
    return '<header><p><a href="' . us_h($root) . '">' . us_h(us_t($co['firma']['name'] ?? '')) . '</a></p>'
        . '<nav aria-label="Hauptmenü"><ul>' . $h . '</ul></nav></header>';
}

function us_kontakt(array $co): string
{
    $K = is_array($co['kontakt'] ?? null) ? $co['kontakt'] : [];
    $f = $co['firma'];
    $hw = us_t($f['hinweis'] ?? '');
    return '<section id="kontakt"><p>' . us_h(us_t($K['kicker'] ?? '')) . '</p><h2>' . us_h(us_t($K['titel'] ?? '')) . '</h2>'
        . (us_t($K['text'] ?? '') !== '' ? '<p>' . us_h(us_t($K['text'])) . '</p>' : '')
        . '<ul><li><a href="' . us_h(us_tel_href(us_t($f['telefon'] ?? ''))) . '">' . us_h(us_t($f['telefon'] ?? '')) . '</a>' . ($hw !== '' ? ' (' . us_h($hw) . ')' : '') . '</li>'
        . '<li><a href="mailto:' . us_h(us_t($f['email'] ?? '')) . '">' . us_h(us_t($f['email'] ?? '')) . '</a></li>'
        . '<li>' . us_h(us_t($f['strasse'] ?? '') . ', ' . us_t($f['plz'] ?? '') . ' ' . us_t($f['ort'] ?? '')) . '</li></ul></section>';
}

function us_fuss(array $co, string $key, string $root): string
{
    $f = $co['firma'];
    $spalten = '';
    $an = array_values(array_filter(us_seiten($co), 'us_an'));
    foreach (['leistung' => 'Angebot', 'referenz' => 'Referenzen', 'gebiet' => 'Gebiete'] as $typ => $titel) {
        $l = '';
        foreach ($an as $s) {
            if (us_typ($s) === $typ) {
                $l .= '<li><a href="' . us_h($root . us_t($s['slug']) . '/') . '">' . us_h(us_t($s['titel'] ?? '') ?: us_t($s['slug'])) . '</a></li>';
            }
        }
        if ($l !== '') {
            $spalten .= '<h2>' . $titel . '</h2><ul>' . $l . '</ul>';
        }
    }
    return '<footer><p>' . us_h(us_t($f['name'] ?? '')) . ', ' . us_h(us_t($f['strasse'] ?? '')) . ', ' . us_h(us_t($f['plz'] ?? '') . ' ' . us_t($f['ort'] ?? '')) . '</p>'
        . $spalten . '<p>© ' . date('Y') . ' ' . us_h(us_t($f['name'] ?? '')) . ' · <a href="' . us_h($root) . 'impressum.html">Impressum</a> · '
        . '<a href="' . us_h($root) . 'datenschutz.html">Datenschutz</a></p></footer>';
}

/** Kopf, Kicker, Titel und Text eines Abschnitts der Firmenseite */
function us_abschnitt_kopf(array $o, string $titelTag = 'h2'): string
{
    $k = us_t($o['kicker'] ?? '');
    $t = us_t($o['titel'] ?? '');
    $x = us_t($o['text'] ?? '');
    return ($k !== '' ? '<p>' . us_h($k) . '</p>' : '') . ($t !== '' ? '<' . $titelTag . '>' . us_h($t) . '</' . $titelTag . '>' : '') . us_absaetze($x);
}
/** Einträge mit Titel und Text */
function us_eintraege(array $L, string $tag = 'ul'): string
{
    $h = '';
    foreach ($L as $x) {
        $t = us_t($x['titel'] ?? '');
        $x2 = us_t($x['text'] ?? '');
        if ($t === '' && $x2 === '') {
            continue;
        }
        $h .= '<li>' . ($t !== '' ? '<h3>' . us_h($t) . '</h3>' : '') . us_absaetze($x2) . '</li>';
    }
    return $h !== '' ? '<' . $tag . '>' . $h . '</' . $tag . '>' : '';
}

/** Firmenseite: die Abschnitte in der Reihenfolge von companyPage() in site.js */
function us_text_firma(array $co, string $key, string $root): string
{
    $f = $co['firma'];
    $h = $co['hero'] ?? [];
    $teile = [];
    // Start
    $pkt = us_zeilen($h['punkte'] ?? null);
    $teile['start'] = '<section id="start">' . (us_t($h['kicker'] ?? '') !== '' ? '<p>' . us_h(us_t($h['kicker'])) . '</p>' : '')
        . '<h1>' . us_h(us_t($h['titel'] ?? '') ?: us_t($f['name'] ?? '')) . '</h1>' . us_absaetze(us_t($h['text'] ?? ''))
        . '<p><a href="#kontakt">' . us_h(us_t($h['button'] ?? '') ?: 'Kontakt') . '</a> · <a href="' . us_h(us_tel_href(us_t($f['telefon'] ?? ''))) . '">' . us_h(us_t($f['telefon'] ?? '')) . '</a></p>'
        . ($pkt ? '<ul><li>' . implode('</li><li>', array_map('us_h', $pkt)) . '</li></ul>' : '') . '</section>';
    // Haus in 3D (Haustechnik)
    $Db = $co['durchblick'] ?? null;
    if (is_array($Db) && ($Db['aktiv'] ?? true) !== false) {
        $teile['haus3d'] = '<section id="haus3d">' . us_abschnitt_kopf($Db) . us_eintraege(array_slice(us_objs($Db['stufen'] ?? null), 0, 6), 'ol') . '</section>';
    }
    // Ablauf (Zeitraffer)
    $St = $co['story'] ?? null;
    if (is_array($St) && us_wahr($St['aktiv'] ?? null)) {
        $teile['ablauf'] = '<section id="ablauf">' . us_abschnitt_kopf($St) . '</section>';
    }
    // Rohbau (Haustechnik)
    $R = $co['rohbau'] ?? null;
    if (is_array($R) && us_wahr($R['aktiv'] ?? null)) {
        $L = array_values(array_filter(us_objs($R['liste'] ?? null), 'us_mit_bild'));
        if ($L) {
            $teile['rohbau'] = '<section id="rohbau">' . us_abschnitt_kopf($R) . us_eintraege($L, 'ol') . '</section>';
        }
    }
    // Zahlen: bei Immobilien steht der Satz zur Familie direkt darunter (hinweis)
    $Z = $co['zahlen'] ?? null;
    if (is_array($Z) && us_wahr($Z['aktiv'] ?? null)) {
        $li = '';
        foreach (us_objs($Z['liste'] ?? null) as $x) {
            if (us_t($x['wert'] ?? '') === '') {
                continue;
            }
            $li .= '<li><strong>' . us_h(us_t($x['wert'])) . '</strong> ' . us_h(us_t($x['titel'] ?? '')) . (us_t($x['text'] ?? '') !== '' ? ': ' . us_h(us_t($x['text'])) : '') . '</li>';
        }
        if ($li !== '') {
            $teile['zahlen'] = '<section id="zahlen">' . us_abschnitt_kopf(['kicker' => $Z['kicker'] ?? '', 'titel' => $Z['titel'] ?? '']) . '<ul>' . $li . '</ul>'
                . us_absaetze(us_t($Z['hinweis'] ?? '')) . '</section>';
        }
    }
    // Vom Plan zum Haus (Immobilien)
    $P = $co['planhaus'] ?? null;
    if (is_array($P) && us_wahr($P['aktiv'] ?? null)) {
        $S = array_values(array_filter(us_objs($P['stufen'] ?? null), function ($x) {
            return us_t($x['titel'] ?? '') !== '';
        }));
        if (count($S) === 6) {
            $teile['vom-plan-zum-haus'] = '<section id="vom-plan-zum-haus">' . us_abschnitt_kopf($P) . us_eintraege($S, 'ol') . '</section>';
        }
    }
    // Zeitlinse (Immobilien)
    $ZL = $co['zeitlinse'] ?? null;
    if (is_array($ZL) && us_wahr($ZL['aktiv'] ?? null) && us_t($ZL['bild'] ?? '') !== '' && array_filter(us_objs($ZL['liste'] ?? null), 'us_mit_bild')) {
        $teile['zeitlinse'] = '<section id="zeitlinse">' . us_abschnitt_kopf($ZL) . '</section>';
    }
    // Bauablauf (Immobilien)
    $B = $co['bauablauf'] ?? null;
    if (is_array($B) && us_wahr($B['aktiv'] ?? null)) {
        $L = array_values(array_filter(us_objs($B['liste'] ?? null), 'us_mit_bild'));
        if ($L) {
            $teile['bauablauf'] = '<section id="bauablauf">' . us_abschnitt_kopf($B) . us_eintraege($L, 'ol') . '</section>';
        }
    }
    // Angebot, mit «Mehr zu …» auf eingeschaltete Unterseiten
    $Lt = is_array($co['leistungen'] ?? null) ? $co['leistungen'] : [];
    $li = '';
    foreach (us_objs($Lt['liste'] ?? null) as $x) {
        $s = us_zu_karte($co, $x);
        $li .= '<li><h3>' . us_h(us_t($x['titel'] ?? '')) . '</h3>' . us_absaetze(us_t($x['text'] ?? ''))
            . (us_an($s) ? '<p><a href="' . us_h($root . us_t($s['slug']) . '/') . '">Mehr zu ' . us_h(us_t($x['titel'] ?? '') ?: us_t($s['titel'] ?? '')) . '</a></p>' : '') . '</li>';
    }
    $teile['angebot'] = '<section id="angebot">' . us_abschnitt_kopf($Lt) . ($li !== '' ? '<ul>' . $li . '</ul>' : '') . '</section>';
    // Objekte (Immobilien), nur mit Einträgen
    $O = $co['objekte'] ?? null;
    if ($key === 'immobilien' && is_array($O) && us_wahr($O['aktiv'] ?? null)) {
        $L = array_values(array_filter(us_objs($O['liste'] ?? null), function ($x) {
            return us_t($x['titel'] ?? '') !== '';
        }));
        if ($L) {
            $teile['objekte'] = '<section id="objekte">' . us_abschnitt_kopf($O) . us_eintraege($L) . '</section>';
        }
    }
    // Arbeitsweise
    $V = $co['werte'] ?? null;
    if (is_array($V) && us_wahr($V['aktiv'] ?? null)) {
        $teile['werte'] = '<section id="werte">' . us_abschnitt_kopf(['kicker' => $V['kicker'] ?? '', 'titel' => $V['titel'] ?? '']) . us_eintraege(us_objs($V['liste'] ?? null)) . '</section>';
    }
    // Band
    $Bd = $co['band'] ?? null;
    if (is_array($Bd) && us_wahr($Bd['aktiv'] ?? null)) {
        $teile['band'] = '<section id="band">' . us_abschnitt_kopf($Bd) . '</section>';
    }
    // Hinter der Wand (Haustechnik)
    $Wd = $co['wand'] ?? null;
    if (is_array($Wd) && ($Wd['aktiv'] ?? true) !== false) {
        $teile['wand'] = '<section id="wand">' . us_abschnitt_kopf($Wd) . '</section>';
    }
    // Projekte und Referenzen
    $Pr = $co['projekte'] ?? null;
    if (is_array($Pr) && us_wahr($Pr['aktiv'] ?? null) && array_filter(us_objs($Pr['liste'] ?? null), 'us_mit_bild')) {
        $zeilen = us_zeilen($Pr['text'] ?? null);
        $text = count($zeilen) > 1 ? '<ul><li>' . implode('</li><li>', array_map('us_h', $zeilen)) . '</li></ul>' : us_absaetze(us_t($Pr['text'] ?? ''));
        $gr = '';
        foreach (us_objs($Pr['gruppen'] ?? null) as $g) {
            $n = us_t($g['name'] ?? '');
            if ($n === '') {
                continue;
            }
            $fakten = array_filter(array_map('trim', preg_split('/\s+·\s+/u', us_t($g['fakten'] ?? '')) ?: []));
            $s = us_zu_projekt($co, $n);
            $gr .= '<li><h3>' . us_h($n) . '</h3>' . ($fakten ? '<p>' . us_h(implode(', ', $fakten)) . '</p>' : '')
                . (us_an($s) ? '<p><a href="' . us_h($root . us_t($s['slug']) . '/') . '">Mehr zu ' . us_h($n) . '</a></p>' : '') . '</li>';
        }
        $teile['projekte'] = '<section id="projekte">' . us_abschnitt_kopf(['kicker' => $Pr['kicker'] ?? '', 'titel' => $Pr['titel'] ?? '']) . $text
            . us_absaetze(us_t($Pr['hinweis'] ?? '')) . ($gr !== '' ? '<ul>' . $gr . '</ul>' : '') . '</section>';
    }
    // Unternehmen und Stellen
    $T = $co['team'] ?? null;
    if (is_array($T) && us_wahr($T['aktiv'] ?? null)) {
        $teile['unternehmen'] = '<section id="unternehmen">' . us_abschnitt_kopf($T) . '</section>';
    }
    $J = $co['jobs'] ?? null;
    if (is_array($J) && us_wahr($J['aktiv'] ?? null)) {
        $teile['jobs'] = '<section id="jobs">' . us_abschnitt_kopf($J) . us_eintraege(us_objs($J['liste'] ?? null)) . '</section>';
    }
    $reihe = $key === 'immobilien'
        ? ['start', 'projekte', 'zahlen', 'vom-plan-zum-haus', 'ablauf', 'zeitlinse', 'bauablauf', 'angebot', 'objekte', 'werte', 'band', 'unternehmen', 'jobs']
        : ['start', 'haus3d', 'ablauf', 'rohbau', 'zahlen', 'angebot', 'band', 'wand', 'projekte', 'werte', 'unternehmen', 'jobs'];
    $h2 = '';
    foreach ($reihe as $id) {
        $h2 .= $teile[$id] ?? '';
    }
    return $h2 . us_kontakt($co);
}

/** Unterseite: dieselben Teile und Titel wie seite() in unterseiten.js */
function us_text_seite(array $co, string $key, array $s, string $root): string
{
    $typ = us_typ($s);
    $url = $root . us_t($s['slug']) . '/';
    $f = $co['firma'];
    $knopf = is_array($s['knopf'] ?? null) ? $s['knopf'] : [];
    $h = '<nav aria-label="Brotkrumen"><ol><li><a href="' . us_h($root) . '">' . us_h(us_t($f['name'] ?? '')) . '</a></li><li aria-current="page">'
        . us_h(us_t($s['titel'] ?? '') ?: us_t($s['slug'])) . '</li></ol></nav>';
    $h .= '<section id="start"><p>' . US_TYP_KICKER[$typ] . '</p>'
        . '<h1>' . us_h(us_t($s['titel'] ?? '')) . '</h1>'
        . (us_t($s['untertitel'] ?? '') !== '' ? '<p>' . us_h(us_t($s['untertitel'])) . '</p>' : '')
        . (us_t($s['kurz'] ?? '') !== '' ? '<p>' . us_h(us_t($s['kurz'])) . '</p>' : '')
        . '<p><a href="' . us_h($url) . '#kontakt">' . us_h(us_t($knopf['text'] ?? '') ?: 'Anfrage stellen') . '</a> · <a href="' . us_h(us_tel_href(us_t($f['telefon'] ?? ''))) . '">'
        . us_h(us_t($f['telefon'] ?? '')) . '</a></p>'
        . ($key === 'haustechnik' && $typ !== 'referenz' && us_t($f['hinweis'] ?? '') !== '' ? '<p>' . us_h(us_t($f['hinweis'])) . '</p>' : '');
    $F = us_fakten($s);
    if ($F) {
        $h .= '<dl>';
        foreach ($F as $x) {
            $h .= '<dt>' . us_h($x['name']) . '</dt><dd>' . us_h($x['wert']) . '</dd>';
        }
        $h .= '</dl>';
    }
    $h .= '</section>';
    // Überblick
    $ueber = '';
    $A = array_values(array_filter(us_objs($s['abschnitte'] ?? null), function ($a) {
        return us_t($a['titel'] ?? '') !== '' || us_t($a['text'] ?? '') !== '' || us_zeilen($a['liste'] ?? null);
    }));
    if ($A) {
        $ueber = '<section id="ueberblick"><p>Überblick</p>';
        foreach ($A as $a) {
            $L = us_zeilen($a['liste'] ?? null);
            $ueber .= (us_t($a['titel'] ?? '') !== '' ? '<h2>' . us_h(us_t($a['titel'])) . '</h2>' : '') . us_absaetze(us_t($a['text'] ?? ''))
                . ($L ? '<ul><li>' . implode('</li><li>', array_map('us_h', $L)) . '</li></ul>' : '');
        }
        $ueber .= '</section>';
    }
    // Ablauf
    $schritte = '';
    $S = us_ablauf($s);
    if ($S) {
        $schritte = '<section id="schritte"><p>' . ($typ === 'referenz' ? 'Bauablauf' : 'Ablauf') . '</p><h2>' . us_schritte_titel(count($S)) . '</h2><ol>';
        foreach ($S as $x) {
            $schritte .= '<li><h3>' . us_h(us_t($x['titel'] ?? '')) . '</h3>' . us_absaetze(us_t($x['text'] ?? '')) . '</li>';
        }
        $schritte .= '</ol></section>';
    }
    // Fotos
    $fotos = '';
    $Ga = us_galerie($s);
    if ($Ga) {
        $vis = false;
        $titel = [];
        foreach ($Ga as $x) {
            $vis = $vis || stripos(us_t($x['hinweis'] ?? ''), 'visualisierung') !== false;
            if (us_t($x['titel'] ?? '') !== '') {
                $titel[] = us_t($x['titel']);
            }
        }
        $fotos = '<section id="fotos"><p>Fotos</p><h2>Eigene Fotos.</h2>' . ($vis ? '<p>' . us_h(US_HINWEIS_VIS) . '</p>' : '')
            . ($titel ? '<ul><li>' . implode('</li><li>', array_map('us_h', $titel)) . '</li></ul>' : '') . '</section>';
    }
    $h .= $typ === 'referenz' ? $ueber . $fotos . $schritte : $ueber . $schritte . $fotos;
    // Fragen
    $Q = us_fragen($s);
    if ($Q) {
        $h .= '<section id="fragen"><p>Fragen</p><h2>Häufige Fragen.</h2>';
        foreach ($Q as $x) {
            $h .= '<h3>' . us_h(us_t($x['frage'])) . '</h3>' . us_absaetze(us_t($x['antwort']));
        }
        $h .= '</section>';
    }
    // Mehr dazu
    $V = us_verwandt($co, $s, $root);
    if ($V) {
        $arten = array_unique(array_map(function ($o) {
            return $o['typ'] === 'referenz' ? 'r' : 'l';
        }, $V));
        $t = count($arten) > 1 ? 'Weitere Seiten.' : (reset($arten) === 'r' ? 'Weitere Referenzen.' : 'Weitere Leistungen.');
        $h .= '<section id="mehr"><p>Mehr dazu</p><h2>' . $t . '</h2><ul>';
        foreach ($V as $o) {
            $h .= '<li><h3><a href="' . us_h($o['href']) . '">' . us_h($o['titel']) . '</a></h3>' . ($o['text'] !== '' ? '<p>' . us_h($o['text']) . '</p>' : '') . '</li>';
        }
        $h .= '</ul></section>';
    }
    return $h . us_kontakt($co);
}

/** Seite nicht gefunden (wie fehlt() in unterseiten.js) */
function us_text_404(array $co, string $root): string
{
    $l = '';
    foreach (us_seiten($co) as $s) {
        if (us_an($s)) {
            $l .= '<li><a href="' . us_h($root . us_t($s['slug']) . '/') . '">' . us_h(us_t($s['titel'] ?? '') ?: us_t($s['slug'])) . '</a></li>';
        }
    }
    return '<section id="start"><p>Fehler 404</p><h1>Diese Seite gibt es nicht.</h1><p>Die Adresse hat sich vielleicht geändert. Auf der Startseite finden Sie alles.</p>'
        . '<p><a href="' . us_h($root) . '">Zur Startseite</a></p>' . ($l !== '' ? '<p>Mehr dazu</p><ul>' . $l . '</ul>' : '') . '</section>';
}

// ===========================================================================
// Strukturierte Daten (wie strukturDaten() in unterseiten.js)
// ===========================================================================

function us_ld(array $co, string $key, array $s, string $web, string $url): array
{
    $f = $co['firma'];
    $typ = us_typ($s);
    $F = us_fakten($s);
    $wert = function (string $n) use ($F): string {
        foreach ($F as $x) {
            if ((function_exists('mb_strtolower') ? mb_strtolower($x['name'], 'UTF-8') : strtolower($x['name'])) === $n) {
                return $x['wert'];
            }
        }
        return '';
    };
    $firma = ['@id' => $web . '#firma', 'name' => us_t($f['name'] ?? '')];
    $img = us_absolut($web, us_t($s['bild'] ?? ''));
    $titel = us_t($s['titel'] ?? '');
    $g = [];
    if ($typ === 'leistung') {
        $L = ['@type' => 'Service', 'name' => $titel, 'serviceType' => $titel, 'provider' => $firma,
            'areaServed' => $wert('gebiet') ?: ($key === 'haustechnik' ? 'Limmattal' : 'Kanton Aargau')];
        if (us_t($s['kurz'] ?? '') !== '') {
            $L['description'] = us_t($s['kurz']);
        }
        $L['url'] = $url;
        if ($img !== '') {
            $L['image'] = $img;
        }
        $g[] = $L;
    } else {
        $P = ['@type' => 'WebPage', 'name' => $titel, 'publisher' => $firma];
        if (us_t($s['kurz'] ?? '') !== '') {
            $P['description'] = us_t($s['kurz']);
        }
        $P['url'] = $url;
        if ($img !== '') {
            $P['primaryImageOfPage'] = ['@type' => 'ImageObject', 'url' => $img];
        }
        if ($typ === 'referenz') {
            $ort = $wert('ort');
            $about = ['@type' => preg_match('/mehrfamilienhaus/iu', $wert('art')) ? 'ApartmentComplex' : 'Residence', 'name' => $titel];
            if ($ort !== '') {
                // «Würenlingen AG»: Ort und Kanton getrennt
                $kt = preg_match('/^(.*\S)\s+([A-Z]{2})$/u', $ort, $m) ? $m : null;
                $about['address'] = ['@type' => 'PostalAddress', 'addressLocality' => $kt ? $kt[1] : $ort, 'addressCountry' => 'CH'];
                if ($kt) {
                    $about['address']['addressRegion'] = $kt[2];
                }
            }
            $bilder = [];
            foreach (array_merge([us_t($s['bild'] ?? '')], array_map(function ($x) {
                return us_t($x['bild'] ?? '');
            }, us_galerie($s))) as $b) {
                $a = us_absolut($web, $b);
                if ($a !== '' && !in_array($a, $bilder, true)) {
                    $bilder[] = $a;
                }
            }
            if ($bilder) {
                $about['image'] = $bilder;
            }
            $P['about'] = $about;
        } elseif ($titel !== '') {
            $P['about'] = ['@type' => 'Place', 'name' => $titel];
        }
        $g[] = $P;
    }
    $g[] = ['@type' => 'BreadcrumbList', 'itemListElement' => [
        ['@type' => 'ListItem', 'position' => 1, 'name' => us_t($f['name'] ?? ''), 'item' => $web],
        ['@type' => 'ListItem', 'position' => 2, 'name' => $titel, 'item' => $url],
    ]];
    $Q = us_fragen($s);
    if ($Q) {
        $g[] = ['@type' => 'FAQPage', 'mainEntity' => array_map(function ($x) {
            return ['@type' => 'Question', 'name' => us_t($x['frage']), 'acceptedAnswer' => ['@type' => 'Answer', 'text' => us_t($x['antwort'])]];
        }, $Q)];
    }
    return ['@context' => 'https://schema.org', '@graph' => $g];
}

// ===========================================================================
// HTML-Datei anpassen
// ===========================================================================

/** Ohne Inhalte nötig: <base> (Adresse /<slug>/), Adresse für site.js und unterseiten.js vor site.js */
function us_grundgeruest(string $html, string $slug, string $root): string
{
    if ($slug === '') {
        return $html;
    }
    $html = us_setzen($html, '~<meta charset="utf-8">~i', "\n" . '<base href="' . us_h($root) . '">', 'nach');
    $html = us_setzen($html, '~<body(?=[\s>])~', ' data-seite="' . us_h($slug) . '"', 'nach');
    $js = __DIR__ . '/assets/js/unterseiten.js';
    $v = is_file($js) ? '?v=' . substr((string) sha1_file($js), 0, 10) : '';
    // direkt vor site.js; hat site.js «defer», bekommt unterseiten.js es auch (sonst liefe es zu früh oder zu spät)
    $r = preg_replace_callback('~<script src="assets/js/site\.js[^"]*"([^>]*)></script>~', function ($m) use ($v) {
        $defer = preg_match('~\sdefer\b~', $m[1]) ? ' defer' : '';
        return '<script src="assets/js/unterseiten.js' . $v . '"' . $defer . '></script>' . "\n" . $m[0];
    }, $html, 1);
    return is_string($r) ? $r : $html;
}
/** Erste Fundstelle ersetzen ($wie: 'statt', 'vor' oder 'nach'), ohne dass $ oder \ im Text etwas bedeuten */
/* Vorher – nachher im Kopf (wie unterseiten.js, Runde 34): Leistung oder Gebiet mit «vergleich», ohne Stufe bei einem
   Schritt (sonst steht der Vergleich neben dem Ablauf). Gibt die Stufen mit Bild zurück (2 oder 3), sonst [].
   «aktiv» gilt nur für den Abschnitt auf der Firmenseite (Runde 35, wie vergleich() in site.js). */
function us_vg_kopf(array $co, array $s): array
{
    if (($s['vergleich'] ?? null) !== true || us_typ($s) === 'referenz') {
        return [];
    }
    $V = $co['vergleich'] ?? null;
    if (!is_array($V)) {
        return [];
    }
    foreach (is_array($s['ablauf'] ?? null) ? $s['ablauf'] : [] as $x) {
        if (is_array($x) && (us_t($x['titel'] ?? '') !== '' || us_t($x['text'] ?? '') !== '')
            && isset($x['stufe']) && !is_bool($x['stufe']) && preg_match('~^\s*\+?\d~', (string) $x['stufe'])) {
            return [];
        }
    }
    $st = array_values(array_filter(is_array($V['stufen'] ?? null) ? $V['stufen'] : [], function ($x) {
        return is_array($x) && us_t($x['bild'] ?? '') !== '';
    }));
    return count($st) < 2 ? [] : array_slice($st, 0, 3);
}
/* srcset eines Vergleichsbilds wie vgQuelle() in site.js; '' = nur eine Datei */
function us_vg_set(string $b, string $art): string
{
    if (preg_match('~^(assets/img/.+)-(600|900|1200)\.jpg$~', $b, $m)) {
        return $m[1] . '-600.jpg 600w, ' . $m[1] . '-900.jpg 900w, ' . $m[1] . '-1200.jpg 1200w';
    }
    if (preg_match('~^(assets/vergleich/.+)-\d{3,4}\.webp$~', $b, $m)) {
        $b = $m[1];
    } elseif (preg_match('~\.[a-z0-9]{3,4}$~i', $b) || strpos($b, '/_blob/') === 0) {
        return '';
    }
    $g = $art === 'hoch' ? [800, 1200] : [1200, 2000];
    return $b . '-' . $g[0] . '.webp ' . $g[0] . 'w, ' . $b . '-' . $g[1] . '.webp ' . $g[1] . 'w';
}
/* Preload der Vergleichsbilder im Kopf: quer ab 721 px, hoch (4:5) am Handy, wenn alle Stufen ein Bild hoch haben */
function us_vg_vorladen(array $st): string
{
    $hoch = count(array_filter($st, function ($x) { return us_t($x['bildHoch'] ?? '') !== ''; })) === count($st);
    $pre = '';
    foreach ($st as $x) {
        $teile = [[us_t($x['bild']), 'quer', '(max-width: 900px) 92vw, 50vw', $hoch ? '(min-width: 721px)' : '']];
        if ($hoch) {
            $teile[] = [us_t($x['bildHoch']), 'hoch', '100vw', '(max-width: 720px)'];
        }
        foreach ($teile as [$b, $art, $gr, $media]) {
            $set = us_vg_set($b, $art);
            $pre .= '<link rel="preload" as="image" ' . ($set !== '' ? 'imagesrcset="' . us_h($set) . '" imagesizes="' . us_h($gr) . '"' : 'href="' . us_h($b) . '"') .
                ($media !== '' ? ' media="' . $media . '"' : '') . ' fetchpriority="high">' . "\n";
        }
    }
    return $pre;
}
function us_setzen(string $html, string $muster, string $neu, string $wie = 'statt'): string
{
    $r = preg_replace_callback($muster, function ($m) use ($neu, $wie) {
        return $wie === 'vor' ? $neu . $m[0] : ($wie === 'nach' ? $m[0] . $neu : $neu);
    }, $html, 1);
    return is_string($r) ? $r : $html;
}
function us_meta(string $html, string $attr, string $name, ?string $wert): string
{
    $re = '~[ \t]*<meta ' . $attr . '="' . preg_quote($name, '~') . '" content="[^"]*">\R?~';
    if ($wert === null) {
        return preg_replace($re, '', $html) ?? $html;
    }
    $tag = '<meta ' . $attr . '="' . $name . '" content="' . us_h($wert) . '">';
    return preg_match($re, $html) ? us_setzen($html, $re, $tag . "\n") : us_setzen($html, '~</head>~', $tag . "\n", 'vor');
}

// ===========================================================================
// Ablauf
// ===========================================================================

$mtime = 0;
$inhalt = content_load($mtime);
if ($inhalt === null) {
    exit;   // -> us_notfall
}
$C = json_decode((string) json_encode($inhalt, JSON_FLAGS), true);
$key = $US['firma'];
if (!is_array($C) || !is_array($C[$key] ?? null) || !is_array($C[$key]['firma'] ?? null)) {
    exit;   // -> us_notfall
}
$co = $C[$key];
$f = $co['firma'];
$root = $US['root'];
$slug = $US['slug'];

// Adresse der Website (wie webVon() in unterseiten.js)
$E = is_array($C['einstellungen'] ?? null) ? $C['einstellungen'] : [];
$dom = us_t($E[$key === 'haustechnik' ? 'domainHaustechnik' : 'domainImmobilien'] ?? '') ?: US_DOMAIN[$key];
$dom = strtolower((string) preg_replace(['~^\s+|\s+$~', '~^https?://~i', '~^www\.~i', '~[/:?#].*$~', '~\.$~'], '', $dom));
// Nur ein gültiger Domainname (aus dem Admin), sonst die feste Domain der Firma
if (preg_match('/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,}$/D', $dom) !== 1) {
    $dom = US_DOMAIN[$key];
}
$web = 'https://www.' . $dom . '/';

// Stand: Inhalte, HTML-Datei, dieses Skript und die Darstellung der Unterseiten
$stand = 0;
foreach ([CONTENT_JSON, CONTENT_JS, CONTENT_STANDARD, __DIR__ . '/' . $key . '.html', __FILE__, __DIR__ . '/assets/js/unterseiten.js'] as $datei) {
    if (is_file($datei)) {
        $stand = max($stand, (int) filemtime($datei));
    }
}

// --- sitemap.xml ---
if ($US['sitemap']) {
    $tag = $stand > 0 ? date('Y-m-d', $stand) : '';
    $urls = [[$web, $tag]];
    foreach (us_seiten($co) as $s) {
        if (us_an($s)) {
            $urls[] = [$web . us_t($s['slug']) . '/', $tag];
        }
    }
    foreach (['impressum.html', 'datenschutz.html'] as $d) {
        $p = __DIR__ . '/domains/' . US_DOMAIN[$key] . '/' . $d;
        $urls[] = [$web . $d, is_file($p) ? date('Y-m-d', (int) filemtime($p)) : ''];
    }
    $xml = '<?xml version="1.0" encoding="UTF-8"?>' . "\n"
        . '<!-- sitemap.xml, erzeugt von seite.php aus den Inhalten im Admin -->' . "\n"
        . '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' . "\n";
    foreach ($urls as $u) {
        $xml .= '  <url><loc>' . us_h($u[0]) . '</loc>' . ($u[1] !== '' ? '<lastmod>' . $u[1] . '</lastmod>' : '') . '</url>' . "\n";
    }
    $xml .= '</urlset>' . "\n";
    us_zustand(['fertig' => true]);
    while (ob_get_level() > 0 && @ob_end_clean()) {
    }
    header('Content-Type: application/xml; charset=utf-8');
    header('Cache-Control: no-cache');
    header('X-Robots-Tag: noindex');
    if ($methode !== 'HEAD') {
        echo $xml;
    }
    exit;
}

// --- Seite ---
$s = $slug !== '' ? us_finden($co, $slug) : null;
$zeigen = $s !== null && us_an($s);
$status = $slug !== '' && !$zeigen ? 404 : 200;
$html = us_grundgeruest($US['shell'], $slug, $root);
$firmaName = us_t($f['name'] ?? '');

if ($slug === '') {
    // Firmenseite: Titel und Beschreibung aus dem Admin (wie meta() in site.js)
    $seo = is_array($co['seo'] ?? null) ? $co['seo'] : [];
    $titel = us_t($seo['titel'] ?? '');
    $beschreibung = us_t($seo['beschreibung'] ?? '');
    if ($titel !== '') {
        $html = us_setzen($html, '~<title>.*?</title>~s', '<title>' . us_h($titel) . '</title>');
        $html = us_meta($html, 'property', 'og:title', $titel);
    }
    if ($beschreibung !== '') {
        $html = us_meta($html, 'name', 'description', $beschreibung);
        $html = us_meta($html, 'property', 'og:description', $beschreibung);
    }
    $text = us_kopf_nav($co, $key, $root) . '<main id="inhalt">' . us_text_firma($co, $key, $root) . '</main>' . us_fuss($co, $key, $root);
} elseif (!$zeigen) {
    // Unbekannte oder ausgeschaltete Adresse
    $html = us_setzen($html, '~<title>.*?</title>~s', '<title>' . us_h('Seite nicht gefunden – ' . $firmaName) . '</title>');
    $html = preg_replace('~[ \t]*<link rel="canonical" href="[^"]*">\R?~', '', $html, 1) ?? $html;
    $html = us_meta($html, 'property', 'og:url', null);
    $html = us_meta($html, 'name', 'robots', 'noindex');
    $text = us_kopf_nav($co, $key, $root) . '<main id="inhalt">' . us_text_404($co, $root) . '</main>' . us_fuss($co, $key, $root);
} else {
    $url = $web . us_t($s['slug']) . '/';
    $titel = us_t($s['titel'] ?? '') . ' – ' . $firmaName;
    $beschreibung = us_t($s['kurz'] ?? '') ?: (us_t($s['untertitel'] ?? '') ?: us_t($co['seo']['beschreibung'] ?? ''));
    $html = us_setzen($html, '~<title>.*?</title>~s', '<title>' . us_h($titel) . '</title>');
    $html = us_meta($html, 'name', 'description', $beschreibung);
    $html = us_setzen($html, '~<link rel="canonical" href="[^"]*">~', '<link rel="canonical" href="' . us_h($url) . '">');
    $html = us_meta($html, 'property', 'og:title', $titel);
    $html = us_meta($html, 'property', 'og:description', $beschreibung);
    $html = us_meta($html, 'property', 'og:url', $url);
    $bild = us_t($s['bild'] ?? '');
    $og = us_absolut($web, $bild);
    if ($og !== '') {
        $html = us_meta($html, 'property', 'og:image', $og);
        $html = us_meta($html, 'property', 'og:image:alt', us_t($s['alt'] ?? '') !== '' ? us_t($s['alt']) : null);
        $datei = __DIR__ . '/' . substr($og, strlen($web));
        $gr = is_file($datei) ? @getimagesize($datei) : false;
        $html = us_meta($html, 'property', 'og:image:width', $gr ? (string) $gr[0] : null);
        $html = us_meta($html, 'property', 'og:image:height', $gr ? (string) $gr[1] : null);
    }
    // Preload: statt des Startbilds der Firmenseite das grosse Foto der Unterseite
    $html = preg_replace('~(?:[ \t]*<!--[^\n]*?vorladen[^\n]*?-->\R)?[ \t]*<link rel="preload" as="image"[^>]*>\R?~', '', $html) ?? $html;
    $vgKopf = us_vg_kopf($co, $s);
    if ($vgKopf) {
        // Im Kopf steht der Vergleich statt des grossen Fotos: dessen Bilder vorladen
        $html = us_setzen($html, '~<link rel="preload" href="assets/fonts/~', us_vg_vorladen($vgKopf), 'vor');
    } elseif ($bild !== '') {
        $groesse = us_typ($s) === 'referenz' ? US_GR_REF : US_GR_KOPF;
        if (preg_match('~^(assets/img/.+)-(600|900|1200)\.jpg$~', $bild, $m) && is_file(__DIR__ . '/' . $m[1] . '-1200.avif')) {
            $set = $m[1] . '-600.avif 600w, ' . $m[1] . '-900.avif 900w, ' . $m[1] . '-1200.avif 1200w';
            $pre = '<link rel="preload" as="image" type="image/avif" imagesrcset="' . us_h($set) . '" imagesizes="' . us_h($groesse) . '" fetchpriority="high">';
        } elseif (preg_match('~^(assets/.+)\.(webp|jpe?g)$~', $bild, $m) && is_file(__DIR__ . '/' . $m[1] . '-600.' . $m[2])) {
            $set = $m[1] . '-600.' . $m[2] . ' 600w, ' . $bild . ' 1200w';
            $pre = '<link rel="preload" as="image" imagesrcset="' . us_h($set) . '" imagesizes="' . us_h($groesse) . '" fetchpriority="high">';
        } else {
            $pre = '<link rel="preload" as="image" href="' . us_h($bild) . '" fetchpriority="high">';
        }
        $html = us_setzen($html, '~<link rel="preload" href="assets/fonts/~', $pre . "\n", 'vor');
    }
    $ld = json_encode(us_ld($co, $key, $s, $web, $url), JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_HEX_TAG | JSON_HEX_AMP);
    if (is_string($ld)) {
        $html = us_setzen($html, '~</head>~', '<script type="application/ld+json" id="ld-seite">' . $ld . '</script>' . "\n", 'vor');
    }
    $text = us_kopf_nav($co, $key, $root) . '<main id="inhalt">' . us_text_seite($co, $key, $s, $root) . '</main>' . us_fuss($co, $key, $root);
}

// Ohne JavaScript ist der Text sofort zu sehen, mit JavaScript ersetzt ihn site.js (unterseiten.css «Text vorab»)
$html = us_setzen($html, '~<meta charset="utf-8">~i', "\n" . '<noscript><style>.vortext{opacity:1;animation:none}</style></noscript>', 'nach');
// Übergang zwischen den Seiten (View Transitions): erst zeigen, wenn site.js die Seite gebaut hat. site.js lässt den
// Übergang nur zu Seiten von hier zu (live «/» und «/<adresse>/»).
$adresse = preg_replace('~^[a-z][a-z0-9+.-]*://[^/]*~i', '', (string) ($_SERVER['REQUEST_URI'] ?? '')) ?: $root . ($slug !== '' ? $slug . '/' : '');
$html = us_setzen($html, '~</head>~', '<link rel="expect" href="' . us_h($adresse) . '#us-ende" blocking="render">' . "\n", 'vor');
$html = us_setzen($html, '~</body>~', '<div id="us-ende" hidden></div>' . "\n", 'vor');
// Skripte mit defer laufen erst, wenn die Seite gelesen ist, und der Browser zeigt sie vorher leer (dann bricht er auch den
// Übergang ab). Darum kommen sie hier in derselben Reihenfolge in den Kopf, das letzte mit blocking="render": Die Seite
// zeigt sich erst, wenn alle gelaufen sind. content.js (ohne defer) bleibt, wo es ist, und läuft wie bisher vorher.
if (preg_match_all('~[ \t]*<script src="assets/js/[^"]+"[^>]*\sdefer\b[^>]*></script>\R?~', $html, $m) && $m[0]) {
    $kopf = '';
    foreach ($m[0] as $i => $tag) {
        $html = (string) preg_replace('~' . preg_quote($tag, '~') . '~', '', $html, 1);
        $t = trim($tag);
        $kopf .= ($i === count($m[0]) - 1 ? substr($t, 0, -strlen('></script>')) . ' blocking="render"></script>' : $t) . "\n";
    }
    $html = us_setzen($html, '~</head>~', $kopf, 'vor');
}
$html = us_setzen($html, '~<div id="app">~', '<div class="vortext"><div class="wrap">' . $text . '</div></div>', 'nach');

// --- Ausgabe ---
us_zustand(['fertig' => true]);
while (ob_get_level() > 0 && @ob_end_clean()) {
    // Warnungen o. ä. verwerfen
}
header('Content-Type: text/html; charset=utf-8');
header('Cache-Control: no-cache');
if ($status !== 200) {
    http_response_code($status);
    header('X-Robots-Tag: noindex');
} elseif ($stand > 0) {
    header('Last-Modified: ' . gmdate('D, d M Y H:i:s', $stand) . ' GMT');
    $seit = strtotime((string) ($_SERVER['HTTP_IF_MODIFIED_SINCE'] ?? ''));
    if ($seit !== false && $seit >= $stand) {
        http_response_code(304);
        exit;
    }
}
if ($methode !== 'HEAD') {
    echo $html;
}
