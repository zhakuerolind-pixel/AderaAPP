<?php
/*
 * Einstellungen für das Backend der Website (Admin-Editor, Uploads, Kontaktformular)
 *
 * Nur Einstellungen, keine Logik. Nach einer Änderung die Datei per FTP bzw. über
 * den Dateimanager des Hosters hochladen. Wirkt eine Änderung nicht sofort, ein bis
 * zwei Minuten warten (PHP-Cache des Hosters).
 */

declare(strict_types=1);

// ===========================================================================
// Admin-Passwort
// ===========================================================================

// Der Hash des Admin-Passworts (nie das Passwort selbst) steht in der Datei
// api/daten/passwort.php. Sie liegt nur auf dem Server und ist nicht im Git, damit
// ein Update der Website sie nie überschreibt. Einrichtung:
//   1. Im Browser admin/ öffnen und ein Passwort wählen (mindestens 10 Zeichen).
//   2. Der Admin bietet die Datei passwort.php zum Herunterladen an.
//   3. Die Datei beim Hoster in den Ordner api/daten/ hochladen (Dateimanager in
//      Plesk oder SFTP).
//   4. admin/ neu laden und mit dem Passwort anmelden.
// Passwort vergessen oder ändern: api/daten/passwort.php löschen und von vorne
// beginnen. Nach einer Änderung sind alle bestehenden Anmeldungen ungültig.
if (is_file(__DIR__ . '/daten/passwort.php')) {
    require __DIR__ . '/daten/passwort.php';
}
if (!defined('ADMIN_PASSWORD_HASH')) {
    define('ADMIN_PASSWORD_HASH', '');
}

// ===========================================================================
// Sicherungen und Uploads
// ===========================================================================

// So viele Sicherungen von content.json bleiben in content/backups/ (die ältesten
// werden automatisch gelöscht). Vor jedem Speichern wird eine Sicherung angelegt.
const BACKUP_KEEP = 30;

// Grösste erlaubte Dateien in MB. Zusätzlich gelten die Grenzen von PHP beim Hoster
// (upload_max_filesize und post_max_size, im Admin unter «Server» sichtbar). Ist dort
// weniger eingestellt, gilt der kleinere Wert – beim Hoster erhöhen lassen.
const MAX_IMAGE_MB = 15;
const MAX_PDF_MB = 20;
const MAX_VIDEO_MB = 120;

// Bilder werden beim Hochladen auf diese Grösse (längere Seite, in Pixeln) verkleinert.
// Dabei werden auch Metadaten wie GPS-Position und Kameradaten entfernt.
// (Braucht die PHP-Erweiterung GD; ohne GD wird das Bild unverändert gespeichert.)
const IMAGE_MAX_PX = 2400;

// ===========================================================================
// Kontaktformular (api/kontakt.php)
// ===========================================================================

// Die zwei Firmen sind getrennt und werden nie vermischt. Das Formular sendet nur den
// Schlüssel (haustechnik oder immobilien); Empfänger und Absender stehen fest hier und
// werden nie aus dem Formular übernommen.
//   to    Empfänger der Anfragen
//   from  Absender der E-Mails. Muss zur Domain der Firma gehören und beim Hoster als
//         Absender erlaubt sein. Antworten gehen trotzdem an die Person, die das
//         Formular ausgefüllt hat («Antwort an» = ihre E-Mail-Adresse).
//   name  Anzeigename des Absenders
//   firma Name der Firma, steht in der E-Mail (woher die Anfrage kommt)
//
// WICHTIG – Zustellung: Beide Domains (aderapartner.ch und aderaimmobilien.ch) nutzen
// Microsoft 365 mit SPF «-all» und DMARC «p=reject». E-Mails, die PHP mit mail() vom
// Webserver verschickt, werden deshalb sehr wahrscheinlich abgewiesen. Lösung:
//   - den Mailserver des Hosters im SPF beider Domains ergänzen (zusätzliches
//     «include:» gemäss Angaben des Hosters), oder
//   - den Versand auf authentifiziertes SMTP über Microsoft 365 umbauen (z. B. mit
//     PHPMailer und je einem Postfach website@…).
// Nach dem Livegang für beide Firmen je eine Testanfrage senden (auch Spam prüfen).
const FIRMEN = [
    'haustechnik' => [
        'to'    => 'info@aderapartner.ch',
        'from'  => 'website@aderapartner.ch',
        'name'  => 'Website Adera Partner',
        'firma' => 'Adera Partner GmbH',
    ],
    'immobilien' => [
        'to'    => 'info@aderaimmobilien.ch',
        'from'  => 'website@aderaimmobilien.ch',
        'name'  => 'Website Adera Immobilien',
        'firma' => 'Adera Immobilien AG',
    ],
];

// Absender auch als Envelope-Sender (Return-Path) setzen, sendmail-Option -f.
// Verbessert die Zustellung. Falls der Versand beim Hoster damit nicht klappt: false.
const MAIL_SET_ENVELOPE_FROM = true;

// Schutz vor Missbrauch: höchstens RATE_LIMIT_MAX Anfragen pro IP-Adresse innerhalb
// von RATE_LIMIT_WINDOW Sekunden (3600 = 1 Stunde).
const RATE_LIMIT_MAX = 5;
const RATE_LIMIT_WINDOW = 3600;
// Höchstens so viele Anfragen von allen zusammen im gleichen Zeitfenster (gegen viele Adressen auf einmal)
const RATE_LIMIT_ALLE = 60;
