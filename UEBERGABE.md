# Übergabe Website Adera

Stand: 27.12.2026. Für den Informatiker, der die zwei Websites online bringt und betreut.

## Was es ist

- Eine Website für zwei Firmen im Ordner `website-neu/`:
  - **www.aderapartner.ch**: Haustechnik, Adera Partner GmbH, info@aderapartner.ch
  - **www.aderaimmobilien.ch**: Immobilien, Adera Immobilien AG, info@aderaimmobilien.ch
- Technik: HTML, CSS und JavaScript. PHP (8.4 oder 8.5) braucht es nur für den Admin und das Kontaktformular. Keine Datenbank, keine Cookies, keine Tracker.
- Die Firma ändert Texte und Bilder selber im Admin unter `/admin/`.
- Beide Startseiten sind Fotoseiten mit grossen eigenen Fotos (seit 27.12.2026). Ein- und ausschalten im Admin: Haustechnik «Fotoseite», Immobilien «Grosse Fotos (Vollbild)». Ausgeschaltet gilt die frühere Gestaltung. Bei Haustechnik dann das Vorladen des Startbilds in `haustechnik.html` zurückstellen (Kommentar dort).
- Code auf GitHub: `zhakuerolind-pixel/AderaAPP`.
  - Aktueller Stand im Zweig `claude/jolly-einstein-koiwsa`.
  - Online geht nur der Zweig `live`. Den baut `werkzeuge/live/veroeffentlichen.sh --push`.
  - Ausgeschaltete KI-Bilder und KI-Filme kommen nicht in den Zweig `live` (Liste `NICHT_LIVE` im Skript). Das spart rund 90 MB auf dem Server. Wird ein solcher Ablauf im Admin wieder eingeschaltet, muss sein Ordner aus der Liste.
- Die genaue Anleitung steht in `website-neu/README.md` im Abschnitt «Live schalten».
- Impressum und Datenschutz zeigen auf jeder Domain nur die eigene Firma. Die Dateien dafür liegen in `website-neu/domains/<domain>/` (`.htaccess`, Abschnitt 4). Auf anderen Adressen, z.B. der Vorschau-Adresse von Plesk, stehen beide Firmen.

## Ändern vor dem Livegang

- Bis der Server läuft, ändert die Firma Texte und Bilder im privaten Claude-Programm «Adera Website bearbeiten». Es ist der gleiche Admin wie unter `/admin/`, speichert aber nur für sich, mit den letzten 30 Ständen als Sicherung. Online kommt davon nichts.
- Sagt die Firma Claude «übernehmen», kommen die Änderungen in `website-neu/content/content.js` (Zweig `claude/jolly-einstein-koiwsa`). Hochgeladene Bilder werden dabei normale Dateien in `website-neu/assets/img/`, ohne EXIF und GPS.
- Nach dem Livegang wird nur noch im Admin auf dem Server geändert. Dort gespeicherte Inhalte gehen vor `content.js`.
- Code des Programms: `werkzeuge/programm/`. Der normale Admin bleibt gleich: Ohne `window.ADERA_BACKEND` läuft er wie bisher.
- Oben im Inhaltsverzeichnis des Admins steht «Was brauchst du?»: ein Suchfeld über alle Felder, mit einem Klick springt man zum Feld (auch auf dem Server). Nur im Claude-Programm gibt es dazu «Erledigen» (Claude schlägt Änderungen an den Inhalten vor, die Firma prüft und übernimmt) und «An Claude» (grössere Aufträge an Claude im Chat). Auf dem Server gibt es diese zwei Knöpfe nicht, dort braucht es keinen Schlüssel und keine KI.

## Was noch zu tun ist (der Reihe nach)

| # | Was | Wer |
|---|---|---|
| 1 | Im hosttech-Kundencenter prüfen, ob beide Domains im eigenen Konto sind. Wenn nicht: beim bisherigen Betreuer (Unity Systems / Cliq Soft AG in Liquidation) den AuthCode verlangen und beim hosttech-Support fragen, wie die Domains ins eigene Konto kommen. | Firma |
| 2 | Bei hosttech «Hosting L» bestellen, **vor dem 31.12.2026** (Aktionspreis). Den Zusatz «SFTP/SSH Zugriff» gleich mitbestellen. | Firma |
| 3 | **Dringend:** Die DNS zu hosttech holen. Die Zonen liegen heute bei Unity Systems, und die Firma ist in Liquidation. Fallen deren Server aus, geht auch die E-Mail (Microsoft 365) nicht mehr. Ablauf: Zonen mit `werkzeuge/live/dns-hosttech.py` anlegen, DNSSEC aus, 2 Stunden warten, Nameserver umstellen. | Informatiker |
| 4 | In Plesk einrichten: aderaimmobilien.ch als Domain-Alias, PHP 8.4 oder 8.5 (8.2 und 8.3 stellt hosttech Ende 2026 ab), Git (Zweig `live`, Ziel `httpdocs`), Webhook in GitHub, Let's Encrypt, Weiterleitung auf HTTPS mit www. | Informatiker |
| 5 | Zweig `live` auf GitHub hochladen: `werkzeuge/live/veroeffentlichen.sh --push` | Informatiker |
| 6 | Admin-Passwort setzen. Die Datei `passwort.php` herunterladen und in Plesk nach `httpdocs/api/daten/` hochladen. | Informatiker und Firma |
| 7 | Website auf das neue Hosting zeigen lassen: `dns-hosttech.py --web-ip <IP> --spf-hoster` | Informatiker |
| 8 | Für beide Firmen eine Testanfrage über das Formular senden, auch im Spam-Ordner nachsehen. | Informatiker |
| 9 | Beide Domains in der Google Search Console eintragen, je die Sitemap (`/sitemap.xml`) einreichen und das Google-Unternehmensprofil kontrollieren. | Informatiker |
| 10 | Datenschutz nachführen: (a) Im Microsoft 365 Admin Center nachsehen, wo die Daten gespeichert sind (Einstellungen, Organisationsprofil, Datenspeicherort). Bleiben sie in der Schweiz und der EU, im Abschnitt «Daten im Ausland» «und in den USA» und den letzten Satz streichen. (b) Bei hosttech fragen, wie lange die Logfiles bleiben, und die Zahl statt «nach einer kurzen Frist» einsetzen. Beides im Admin unter «Rechtliches». | Informatiker und Firma |
| 11 | `api/daten/` muss für PHP beschreibbar sein. Dort legt der Server beim ersten Gebrauch den Schlüssel für die Prüfwerte der IP-Adressen an (`geheim.php`, nicht im Git). Ohne den Ordner läuft alles, aber die Prüfwerte sind schwächer. | Informatiker |
| 12 | Fotos in den Formularen (Störung, Grundstück): in Plesk die PHP-Grenzen prüfen und je eine Meldung mit 3 Fotos senden, siehe «Formulare mit Fotos». | Informatiker |
| 13 | Unterseiten prüfen: `/lueftung/` und `/klingnau/` öffnen (200), `/services/heizung/` muss auf `/heizung-waermepumpen/` führen (301), eine unbekannte Adresse gibt 404. Siehe «Unterseiten und Suchmaschinen». | Informatiker |
| 14 | Sicherheit auf dem Server prüfen, siehe «Sicherheit (Prüfung 26.12.2026)». | Informatiker |

## Programme

- Es muss nichts gekauft werden.
- Browser, Git (oder GitHub Desktop), Python 3 für das DNS-Skript, ein Texteditor (z.B. VS Code).
- Plesk ist im Hosting dabei.
- Blender (gratis, blender.org) nur, wenn die Bad-Bilder neu gerechnet werden sollen, siehe `werkzeuge/haustechnik-bad/`.
- Die Filme aus eigenen Fotos (Startfilm Immobilien, Kamerafahrt Würenlingen) sind mit Higgsfield gemacht (eigenes Abo). Der Zeitraffer Klingnau besteht aus echten Bildern der Baustellenkamera, ohne KI. Ältere Visualisierungen liefen über fal.ai mit Guthaben im Voraus. Beides braucht es nur für neue Filme. Ablauf fal.ai: `werkzeuge/ki-medien.js` (Kopf der Datei) und `werkzeuge/haustechnik-bad/README.md`. Zum Ausrichten der Fotos: `werkzeuge/foto-ausrichten.py` (Python 3 mit `pip install opencv-python-headless numpy`).

## Kosten

Preise von hosttech.ch, Stand 12.12.2026, inkl. MWST.

| Posten | Betrag |
|---|---|
| Hosting L, 1. Jahr | CHF 118.80 (Aktion CHF 9.90 pro Monat, nur bei Bestellung bis 31.12.2026) |
| Einrichtung Hosting | einmalig CHF 9.90 |
| Hosting L ab dem 2. Jahr | CHF 154.80 pro Jahr (CHF 12.90 pro Monat, bei hosttech bestätigen lassen) |
| Zusatz SFTP/SSH | CHF 1.– (laut Bestellseite, vermutlich pro Monat) |
| Domains .ch | CHF 13.50 pro Jahr und Domain, also CHF 27.– für beide |
| Microsoft 365 (E-Mail) | bleibt wie heute |
| Arbeit Informatiker | einmalig etwa 3 bis 5 Stunden |
| Stativ für eigene Baustellenfotos | etwa CHF 30 bis 60 |

Laufend etwa CHF 170 im ersten Jahr und etwa CHF 195 pro Jahr danach (Hosting, SSH, Domains). Der Vertrag läuft jeweils 12 Monate und verlängert sich automatisch. Kündigen geht bis 3 Monate vor Ablauf.

## Bilder: was echt ist und was nicht

Seit 13.12.2026 zeigen beide Seiten nur noch eigene Fotos. KI wird nur noch gebraucht, um eigene Fotos zu bewegen oder zu bereinigen, und dann steht im Bild «Visualisierung». Die alten KI-Bilder liegen noch im Ordner, sind aber ausgeschaltet.

- Echt (Hinweis «Foto»):
  - `website-neu/assets/img/`: Fotos von eigenen Baustellen und Bädern. Fremde Logos, Etiketten und Markennamen sind wegretuschiert, die Fotos sind gerade gerichtet.
  - Leistungskarten Haustechnik: `foto-heizung-waermepumpen`, `foto-lueftung-decke`, `foto-planung-neubau`, `service-technik` und `leistung-bad` (links leicht beschnitten).
  - Gelöscht (14.12.2026): die alten KI-Bilder `leistung-*`, `neubau-*` und `foto-bad-modern`, die Kabelfotos aus der Decke (`decke-lueftungsrohre-buendel-oben`, `karte-planung-decke-oben`), `bad-beton-v2`, `gaeste-wc-holz-v2` und bei Immobilien zwei Klingnau-Fotos mit Erde und Sichtschutz. Die Karte «Planung» zeigt jetzt vier gezeichnete Planblätter im Stil der eigenen Pläne: Grundriss Untergeschoss, Sanitärschema mit Belastungswerten (LU), Heizungsschema und Lüftungsschema. Mit Plankopf und Logo, Legende «Bezeichnung Medium» und Symbolen nach SIA 410. Am PC steht darunter eine Planliste, «Vergrössern» zeigt den Plan über der ganzen Seite. Alles sind Beispiele ohne Kunden, ohne Namen und ohne fremde Marken (Code: `planBlaetter()` und `initPlanBlaetter()` in `assets/js/site.js`).
  - Fotos klassisch bearbeitet (14.12.2026, ohne KI): Weissabgleich, Belichtung, Kontrast, Farbe, Schärfe. Beim Foto der Wärmepumpen ist ein Kabel an der Fassade wegretuschiert, beim Technikraum lose Kabel am Boden. Werkzeug: `werkzeuge/fotos/bearbeiten.py`.
  - `startbild-duschanlage-*`: Duschanlage, nur gerade gerichtet.
  - Referenzen Immobilien (Galerie «Unsere Projekte», 14.12.2026): je sechs Fotos von Würenlingen und Klingnau in `assets/img/wuerenlingen-*` und `assets/img/klingnau-*`, im Querformat 3:2. Klassisch wegretuschiert: lose Kabel an der Decke (vier Räume Klingnau, Wohnzimmer Würenlingen), ein Gartenschlauch, Klebeband, eine Palette, ein Topf bei der Glasfront sowie Kennzeichen und Autoembleme im Badfenster Klingnau. Der Ordner `assets/referenzen/` mit den alten Bildern ist gelöscht.
  - `assets/wuerenlingen-bau/`: Bauablauf Würenlingen in sieben Schritten (Seite Immobilien, im Admin «Bauschritte»). Fremde Schriftzüge und Logos (z.B. des Gerüstbauers), Flaschen und ein Sack sind klassisch wegretuschiert, je höchstens 1 % der Bildfläche.
  - `assets/klingnau-zeitraffer/` und der Film `assets/filme/klingnau-zeitraffer`: Zeitraffer Klingnau von Dezember 2024 bis März 2026, aus den Bildern der Baustellenkamera (Hinweis «Zeitraffer»). Ein Lieferwagen mit Firmenschrift am rechten Bildrand ist klassisch wegretuschiert (0,03 % der Bildfläche). Der frühere KI-Film Klingnau ist gelöscht.
- Eigene Fotos mit KI bearbeitet (Hinweis «Visualisierung»):
  - Würenlingen: Hecke statt Kunststoff-Sichtschutz in `assets/wuerenlingen/` sowie in `assets/img/wuerenlingen-strasse-*` und `assets/img/wuerenlingen-gartenseite-*`. Bei den zwei Galeriefotos ist nur die Hecke aus dem KI-Bild ins eigene Foto eingesetzt (etwa 3 % der Bildfläche), der Rest ist das Originalfoto.
  - Abendbilder mit Licht und der Film `assets/filme/wuerenlingen`: Kamerafahrt und Abend aus den eigenen Fotos.
  - Startfilm Immobilien `assets/clips/immobilien-start-pc.mp4` und `-handy.mp4`: das eigene Foto von Würenlingen, nur die Wolken bewegen sich.
  - Sanitär: `foto-sanitaer-vorwand-retusche`, der Stuhl im Bild ist mit KI entfernt.
  - Würenlingen von oben (Runde 39, 27.12.2026): `assets/img/wuerenlingen-drohne-*` ist die eigene Drohnenaufnahme, mit KI bereinigt (Personen, Planschbecken, Bagger mit Herstellerschrift, Gerümpel, Lieferwagen mit Kennzeichen weg, Hecke statt Kunststoff-Sichtschutz). Daraus die Drohnenfahrt `assets/clips/wuerenlingen-drohne-pc.mp4` und `-handy.mp4` bei den Referenzen.
  - Startfilm Haustechnik `assets/clips/haustechnik-verteiler-pc.mp4` und `-handy.mp4` (Runde 39): Fahrt über die Decke vor dem Betonieren, gerechnet aus dem eigenen Foto `rohbau-decke-verteiler`.
  - Rundgang Klingnau `assets/rundgang/klingnau.mp4` und `klingnau-handy-hoch.mp4`: Kamerafahrt aus eigenen Fotos. Die Haustüre, die aufgeht, ist gerechnet (Runde 39), der Übergang auf die Dachterrasse ist eine Überblendung ohne KI.
- Ausgeschaltet, reine KI: Bauabläufe `assets/adera-haustechnik/`, `assets/adera-bauablauf/`, `assets/rohinstallation/` (Stufen 01–03), Filme `neubau`, `bad`, `rohinstallation`, Flug `assets/flug/`.
- Logo suissetec und Vignette «Lehrbetrieb» (Seite Haustechnik, Teil Unternehmen): offizielle Dateien. Nur zeigen, solange Mitgliedschaft und Bildungsbewilligung bestehen.
- Bäder und Innenausbau (auch Foto 06 im Bauablauf Würenlingen): Laut Inhaber (15.12.2026) sind die Fotos vor der Schlüsselübergabe entstanden. Alle Fotos hat Adera selber gemacht. Ohne Personen, persönliche Sachen und Adresse braucht es dafür kein Einverständnis der Käufer. Neue Fotos von Dritten (Architekt, Fotograf) nur mit deren Erlaubnis. Bei Umbauten in bewohnten Wohnungen vorher das Einverständnis der Kunden einholen.

## Filme und Bewegung

- Kurze Filme liegen in `website-neu/assets/clips/` als MP4 (H.264, ohne Ton). Eingetragen werden sie im Admin: «Startfilm» im Startbereich und «Film (MP4)» bei jeder Leistung. Grenze im Admin: 30 MB pro Film.
- Bis ein Film läuft, steht das Foto. Bei «Bewegung reduzieren» im Betriebssystem und bei «Datensparen» laufen keine Filme, und es wird nichts eingeblendet.
- Nach dem Livegang einmal kontrollieren, dass der Server `.mp4` als `video/mp4` ausliefert.

## Formulare mit Fotos

- Alle Formulare senden an `api/kontakt.php`. Das Feld `art` sagt, welches Formular es ist (Anfrage, Störung, Wartung, Schnupperlehre, Check, Grundstück, Interessentenliste). Betreff der E-Mail: «[Website] Störung – 8957 Spreitenbach».
- Fotos gibt es nur bei Störung und Grundstück: höchstens 3, je höchstens 8 MB, JPG, PNG, WebP oder HEIC. Der Server prüft den Typ am Inhalt, hängt die Fotos an die E-Mail und speichert nichts.
- Die Formulare der Website verkleinern Fotos im Browser und schicken sie ohne EXIF und GPS. Kommt trotzdem ein Foto mit Metadaten an (z.B. direkt an `api/kontakt.php` gesendet), speichert der Server JPG, PNG und WebP vor dem Versand neu, ohne Metadaten. Dafür braucht PHP die Erweiterung GD. HEIC kann GD nicht lesen, es geht so weiter, wie es gesendet wurde.
- Pro Anschluss gehen höchstens 5 Anfragen pro Stunde durch (IPv6 pro /64-Netz), von allen zusammen höchstens 60 pro Stunde (`RATE_LIMIT_MAX`, `RATE_LIMIT_ALLE` in `api/config.php`). Danach meldet das Formular, man solle später schreiben oder anrufen. Die Zähler liegen in `api/daten/kontakt-limit/`, ohne IP-Adressen (nur Prüfwerte und Zeitpunkte). Ist der Ordner nicht beschreibbar, läuft das Formular ohne Grenze weiter, mit Eintrag im PHP-Fehlerlog.
- PHP-Einstellungen in Plesk (PHP-Einstellungen der Domain): `upload_max_filesize` mindestens `8M`, `post_max_size` mindestens `25M`, `max_file_uploads` mindestens `3`. Ist weniger eingestellt, sagt das Formular, wie gross ein Foto sein darf.
- Mit 3 Fotos zu je 8 MB wird die E-Mail etwa 33 MB gross. Bei hosttech fragen, wie gross eine E-Mail sein darf, die PHP verschickt. Microsoft 365 nimmt standardmässig E-Mails bis 35 MB an. Meist sind die Fotos viel kleiner, weil der Browser sie vor dem Senden verkleinert. Nimmt der Mailserver die E-Mail nicht an, meldet das Formular einen Fehler mit der Telefonnummer.
- Lokal testen ohne Versand: Die Datei `website-neu/api/daten/mail-test.php` mit dem Inhalt `<?php return '/pfad/zu/einem/ordner';` anlegen und die Website mit `php -S 127.0.0.1:8080 -t website-neu` starten. Dann schreibt das Formular jede E-Mail als `.eml`-Datei in diesen Ordner. Das geht nur mit `php -S`, und die Datei kommt nie ins Git (`api/daten/.gitignore`).

## Sicherheit (Prüfung 26.12.2026)

Geprüft wurden der Admin, die Formulare, das Hochladen, die Unterseiten und die `.htaccess`, auf einem Apache mit PHP 8.3 wie bei hosttech. Kein schwerer Befund. Behoben:

- Formulare: Zähler für die Grenze in `api/daten/` statt im Temp-Ordner, IPv6 pro /64, Grenze für alle zusammen, strengere Prüfung der E-Mail-Adresse (kein `"`, `<`, `>`, `,`, `;` usw. im Reply-To), Fotos mit Metadaten werden neu gespeichert.
- Admin: Sperre nach 8 falschen Passwörtern zählt IPv6 pro /64. PHP-Version, GD und die Grenzen für Dateien zeigt der Server erst nach der Anmeldung. Einzelbilder von Bildfolgen mit EXIF werden neu gespeichert.
- `.htaccess`: `AcceptPathInfo Off`, `seite.php`, `api/lib.php` und `api/config.php` von aussen 404 (auch mit `/…` dahinter), alle Weiterleitungen mit `https://` und fester Domain, HSTS mit 1 Tag (`max-age=86400`).
- `seite.php` und `site.js`: Fehler werden nicht angezeigt, Parameter nur als Text, Domain aus dem Admin wird geprüft, Symbole nur aus der eigenen Liste. Impressum und Datenschutz der Domains erkennen die Firma über `data-firma` am `<body>` (das frühere Inline-Skript hat die CSP blockiert).

Auf dem Server nach dem Aufschalten prüfen:

1. In Plesk «Statische Dateien direkt durch nginx» aus lassen, sonst gelten die Regeln der `.htaccess` für Bilder und Dateien nicht.
2. `REMOTE_ADDR` muss die Adresse der Besucher sein, nicht die von nginx (sonst zählen alle als ein Anschluss und die Grenzen greifen sofort). Test: Formular zweimal von zwei Geräten senden.
3. PHP: `display_errors` aus, GD vorhanden (Admin › Einstellungen › Server zeigt beides nach der Anmeldung).
4. `curl -sI https://www.aderapartner.ch/haustechnik.html` zeigt `Location: https://www.aderapartner.ch/`, und `Strict-Transport-Security: max-age=86400` steht im Kopf. Nach 2 bis 4 Wochen ohne Probleme auf `max-age=31536000` erhöhen. `includeSubDomains` erst, wenn alle Subdomains (auch `autodiscover`, `statistik`) HTTPS haben.
5. `https://www.aderapartner.ch/seite.php/x` und `/api/config.php` geben 404.
6. `api/daten/passwort.php` mit Rechten 0600, `api/daten/` nicht von aussen lesbar (403 oder 404).
7. Für die Absender `website@aderapartner.ch` und `website@aderaimmobilien.ch` SPF und DKIM einrichten, sonst landen Anfragen im Spam.
8. Wenn hosttech es anbietet: `ServerTokens Prod` und `TraceEnable Off`.
9. Freiwillig, zusätzlicher Schutz: In Plesk für den Ordner `/admin/` einen Verzeichnisschutz mit zweitem Passwort setzen. Nicht für `/api/`, sonst gehen die Formulare nicht mehr.
10. Wird die Statistik eingeschaltet, die Adresse von Matomo in die CSP aufnehmen (siehe «Statistik»).

## Unterseiten und Suchmaschinen

- Jede Leistung und Referenz hat eine eigene Seite, z.B. `https://www.aderapartner.ch/lueftung/` oder `https://www.aderaimmobilien.ch/klingnau/`. Haustechnik hat 7 Unterseiten, Immobilien 8. Die Seite «Einsatzgebiet» ist vorbereitet und bleibt aus, bis die Gemeinden feststehen. Texte, Bilder und Ein/Aus im Admin unter «Unterseiten».
- Auf dem Server baut `website-neu/seite.php` die Startseite und jede Unterseite. Titel, Beschreibung, Text, canonical und die Firmendaten (JSON-LD) stehen schon im HTML, damit Google und KI-Suchen die Seiten auch ohne JavaScript lesen. Die `.htaccess` leitet `/` und `/<name>/` dorthin. Unbekannte und ausgeschaltete Seiten geben 404. Geht in `seite.php` etwas schief, kommt die normale HTML-Datei, und die Seite läuft wie bisher mit JavaScript.
- `/sitemap.xml` kommt ebenfalls aus `seite.php`, nur mit den eingeschalteten Seiten der jeweiligen Domain. Als Ersatz liegt eine feste Datei in `domains/<domain>/sitemap.xml` (neu erzeugen mit `werkzeuge/sitemap-erzeugen.py`).
- Alte Adressen der bisherigen Website führen mit 301 auf die neuen Seiten, z.B. `/services/heizung/` auf `/heizung-waermepumpen/` (Regel 6 in der `.htaccess`). Wird eine dieser Unterseiten im Admin ausgeschaltet, die Zeile dort anpassen, sonst endet die alte Adresse mit 404.
- Die Formulare auf den Unterseiten wählen das Thema schon vor (z.B. «Lüftung» oder bei Immobilien «Verkaufen»). Es bleibt bei `api/kontakt.php`, siehe «Formulare mit Fotos».
- In der Vorschau ohne PHP heissen die Unterseiten `haustechnik.html?seite=<name>` bzw. `immobilien.html?seite=<name>`.

## Statistik (Matomo, ausgeschaltet)

Die Websites haben eine Statistik vorbereitet. Sie ist aus und lädt nichts, bis sie im Admin eingeschaltet ist. Solange sie aus ist, gilt oben «keine Tracker».

- So läuft sie: Matomo ohne Cookies (`disableCookies`) und ohne Abfrage der Browser-Funktionen (`disableBrowserFeatureDetection`). Nur auf den zwei Domains, nur über HTTPS, nicht in der Vorschau und nicht bei «Do Not Track» oder «Global Privacy Control». Das Skript lädt erst, wenn die Seite fertig geladen ist. Code: `r33StatistikLaden()` in `assets/js/site.js`.
- Einrichten:
  1. In Plesk eine Subdomain anlegen, z.B. `statistik.aderapartner.ch`, mit eigenem Ordner ausserhalb von `httpdocs` (sonst gelten dort die Regeln und die CSP der Website), mit Let's Encrypt. Matomo installieren (Plesk-Anwendungen oder matomo.org), Datenbank aus dem Hosting.
  2. In Matomo zwei Websites anlegen: `https://www.aderapartner.ch` und `https://www.aderaimmobilien.ch`. Ihre IDs stehen unter Verwaltung › Websites › Verwalten.
  3. In Matomo unter Verwaltung › Datenschutz: IP-Adressen anonymisieren mit 2 Bytes, die anonymisierte IP auch für Ort und Anbieter verwenden, alte Rohdaten nach 180 Tagen löschen, «Do Not Track» beachten. So steht es in der Datenschutzerklärung. Wer etwas davon ändert, muss auch den Text ändern.
  4. Die CSP in `website-neu/.htaccess` (Zeile `Content-Security-Policy`) um die Adresse von Matomo erweitern, sonst blockiert der Browser Matomo (die Seite läuft trotzdem):
     `script-src 'self' https://statistik.aderapartner.ch; connect-src 'self' https://statistik.aderapartner.ch; img-src 'self' data: blob: https://statistik.aderapartner.ch`
     Dann committen und den Zweig `live` neu bauen.
  5. Im Admin unter Einstellungen › Statistik: Adresse (`https://statistik.aderapartner.ch/`) und die zwei Website-IDs eintragen, «Statistik einschalten», speichern. Dann zeigt die Datenschutzerklärung den Abschnitt «Statistik» und unter «Das Wichtigste in Kürze» den Satz zu Matomo (Teile mit `{nur:statistik}` bzw. `{ohne:statistik}`).
  6. Prüfen: Seite aufrufen und in Matomo unter Besucher › Echtzeit nachsehen. Im Browser darf kein Cookie von Matomo stehen. Mit «Global Privacy Control» (z.B. Firefox, Brave) darf nichts ankommen.
- Beide Firmen laufen in derselben Matomo-Installation, aber als getrennte Websites. Zugänge in Matomo pro Website vergeben, wenn nötig.
