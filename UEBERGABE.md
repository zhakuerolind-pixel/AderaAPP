# Übergabe Website Adera

Stand: 12.12.2026. Für den Informatiker, der die zwei Websites online bringt und betreut.

## Was es ist

- Eine Website für zwei Firmen im Ordner `website-neu/`:
  - **www.aderapartner.ch**: Haustechnik, Adera Partner GmbH, info@aderapartner.ch
  - **www.aderaimmobilien.ch**: Immobilien, Adera Immobilien AG, info@aderaimmobilien.ch
- Technik: HTML, CSS und JavaScript. PHP (8.4 oder 8.5) braucht es nur für den Admin und das Kontaktformular. Keine Datenbank, keine Cookies, keine Tracker.
- Die Firma ändert Texte und Bilder selber im Admin unter `/admin/`.
- Code auf GitHub: `zhakuerolind-pixel/AderaAPP`.
  - Aktueller Stand im Zweig `claude/jolly-einstein-koiwsa`.
  - Online geht nur der Zweig `live`. Den baut `werkzeuge/live/veroeffentlichen.sh --push`.
- Die genaue Anleitung steht in `website-neu/README.md` im Abschnitt «Live schalten».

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
- KI-Bilder und KI-Filme laufen über fal.ai mit Guthaben im Voraus. Nur nötig für neue Visualisierungen. Ablauf und Kosten: `werkzeuge/ki-medien.js` (Kopf der Datei) und `werkzeuge/haustechnik-bad/README.md`. Zum Ausrichten der Fotos: `werkzeuge/foto-ausrichten.py` (Python 3 mit `pip install opencv-python-headless numpy`).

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

- `website-neu/assets/img/`: eigene Fotos von eigenen Baustellen.
- Visualisierungen, im Bild mit «Visualisierung» beschriftet:
  - Bauablauf Haustechnik (`assets/adera-haustechnik/`)
  - Bauablauf Immobilien (`assets/adera-bauablauf/`)
  - Startbild Immobilien und Kachel Immobilien auf der Startseite
- Mit eigenen Fotos ist es am echtesten. Bei der nächsten Baustelle das Handy auf ein Stativ stellen und immer vom gleichen Punkt aus bei jeder Phase ein Foto machen: Rohbau, Abwasser, Wasser, Heizung, Lüftung, Ausbau, fertig.
  - Querformat, mindestens 1600 Pixel breit.
  - Im Admin unter «Bauablauf» austauschen und das Feld «Hinweis im Bild» leeren.
- Kundenbäder nur mit schriftlichem Einverständnis der Kunden zeigen.
