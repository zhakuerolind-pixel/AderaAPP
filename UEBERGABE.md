# Übergabe Website Adera

Stand: 14.12.2026. Für den Informatiker, der die zwei Websites online bringt und betreut.

## Was es ist

- Eine Website für zwei Firmen im Ordner `website-neu/`:
  - **www.aderapartner.ch**: Haustechnik, Adera Partner GmbH, info@aderapartner.ch
  - **www.aderaimmobilien.ch**: Immobilien, Adera Immobilien AG, info@aderaimmobilien.ch
- Technik: HTML, CSS und JavaScript. PHP (8.4 oder 8.5) braucht es nur für den Admin und das Kontaktformular. Keine Datenbank, keine Cookies, keine Tracker.
- Die Firma ändert Texte und Bilder selber im Admin unter `/admin/`.
- Code auf GitHub: `zhakuerolind-pixel/AderaAPP`.
  - Aktueller Stand im Zweig `claude/jolly-einstein-koiwsa`.
  - Online geht nur der Zweig `live`. Den baut `werkzeuge/live/veroeffentlichen.sh --push`.
  - Ausgeschaltete KI-Bilder und KI-Filme kommen nicht in den Zweig `live` (Liste `NICHT_LIVE` im Skript). Das spart rund 90 MB auf dem Server. Wird ein solcher Ablauf im Admin wieder eingeschaltet, muss sein Ordner aus der Liste.
- Die genaue Anleitung steht in `website-neu/README.md` im Abschnitt «Live schalten».

## Ändern vor dem Livegang

- Bis der Server läuft, ändert die Firma Texte und Bilder im privaten Claude-Programm «Adera Website bearbeiten». Es ist der gleiche Admin wie unter `/admin/`, speichert aber nur für sich, mit den letzten 30 Ständen als Sicherung. Online kommt davon nichts.
- Sagt die Firma Claude «übernehmen», kommen die Änderungen in `website-neu/content/content.js` (Zweig `claude/jolly-einstein-koiwsa`). Hochgeladene Bilder werden dabei normale Dateien in `website-neu/assets/img/`, ohne EXIF und GPS.
- Nach dem Livegang wird nur noch im Admin auf dem Server geändert. Dort gespeicherte Inhalte gehen vor `content.js`.
- Code des Programms: `werkzeuge/programm/`. Der normale Admin bleibt gleich: Ohne `window.ADERA_BACKEND` läuft er wie bisher.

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
| 9 | Beide Domains in der Google Search Console eintragen und das Google-Unternehmensprofil kontrollieren. | Informatiker |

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
  - Nicht mehr gezeigt werden die alten KI-Dateien `leistung-heizung`, `leistung-lueftung`, `leistung-sanitaer`, `leistung-planung`, `leistung-service`, `neubau-fertig` und `neubau-rohbau`.
  - `startbild-duschanlage-*`: Duschanlage, nur gerade gerichtet.
  - `assets/referenzen/`: Würenlingen (fertig 2024) und Klingnau (fertig 2026).
  - `assets/wuerenlingen-bau/`: Bauablauf Würenlingen in sieben Schritten (Seite Immobilien, im Admin «Bauschritte»). Fremde Schriftzüge und Logos (z.B. des Gerüstbauers), Flaschen und ein Sack sind klassisch wegretuschiert, je höchstens 1 % der Bildfläche.
  - `assets/klingnau-zeitraffer/` und der Film `assets/filme/klingnau-zeitraffer`: Zeitraffer Klingnau von Dezember 2024 bis März 2026, aus den Bildern der Baustellenkamera (Hinweis «Zeitraffer»). Ein Lieferwagen mit Firmenschrift am rechten Bildrand ist klassisch wegretuschiert (0,03 % der Bildfläche). Der frühere KI-Film Klingnau ist gelöscht.
- Eigene Fotos mit KI bearbeitet (Hinweis «Visualisierung»):
  - Würenlingen: Hecke statt Kunststoff-Sichtschutz in `assets/wuerenlingen/` und `assets/referenzen/wuerenlingen-*`.
  - Abendbilder mit Licht und der Film `assets/filme/wuerenlingen`: Kamerafahrt und Abend aus den eigenen Fotos.
  - Startfilm Immobilien `assets/clips/immobilien-start-pc.mp4` und `-handy.mp4`: das eigene Foto von Würenlingen, nur die Wolken bewegen sich.
  - Sanitär: `foto-sanitaer-vorwand-retusche`, der Stuhl im Bild ist mit KI entfernt.
- Ausgeschaltet, reine KI: Bauabläufe `assets/adera-haustechnik/`, `assets/adera-bauablauf/`, `assets/rohinstallation/` (Stufen 01–03), Filme `neubau`, `bad`, `rohinstallation`, Flug `assets/flug/`.
- Logo suissetec und Vignette «Lehrbetrieb» (Seite Haustechnik, Teil Unternehmen): offizielle Dateien. Nur zeigen, solange Mitgliedschaft und Bildungsbewilligung bestehen.
- Kundenbäder nur mit schriftlichem Einverständnis der Kunden zeigen.

## Filme und Bewegung

- Kurze Filme liegen in `website-neu/assets/clips/` als MP4 (H.264, ohne Ton). Eingetragen werden sie im Admin: «Startfilm» im Startbereich und «Film (MP4)» bei jeder Leistung. Grenze im Admin: 30 MB pro Film.
- Bis ein Film läuft, steht das Foto. Bei «Bewegung reduzieren» im Betriebssystem und bei «Datensparen» laufen keine Filme, und es wird nichts eingeblendet.
- Nach dem Livegang einmal kontrollieren, dass der Server `.mp4` als `video/mp4` ausliefert.
