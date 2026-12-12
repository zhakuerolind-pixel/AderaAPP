# Übergabe Website Adera

Stand: 12.12.2026. Für den Informatiker, der die zwei Websites online bringt und betreut.

## Was es ist

- Eine Website für zwei Firmen im Ordner `website-neu/`:
  - **www.aderapartner.ch**: Haustechnik, Adera Partner GmbH, info@aderapartner.ch
  - **www.aderaimmobilien.ch**: Immobilien, Adera Immobilien AG, info@aderaimmobilien.ch
- Technik: HTML, CSS und JavaScript. PHP 8.3 braucht es nur für den Admin und das Kontaktformular. Keine Datenbank, keine Cookies, keine Tracker.
- Die Firma ändert Texte und Bilder selber im Admin unter `/admin/`.
- Code auf GitHub: `zhakuerolind-pixel/AderaAPP`.
  - Aktueller Stand im Zweig `claude/jolly-einstein-koiwsa`.
  - Online geht nur der Zweig `live`. Den baut `werkzeuge/live/veroeffentlichen.sh --push`.
- Die genaue Anleitung steht in `website-neu/README.md` im Abschnitt «Live schalten».

## Was noch zu tun ist (der Reihe nach)

| # | Was | Wer |
|---|---|---|
| 1 | Im hosttech-Kundencenter prüfen, ob beide Domains im eigenen Konto sind. Wenn nicht: beim bisherigen Betreuer (Unity Systems / Cliq Soft AG in Liquidation) den Transfercode verlangen. | Firma |
| 2 | Bei hosttech «Hosting L» bestellen. | Firma |
| 3 | **Dringend:** Die DNS zu hosttech holen. Die Zonen liegen heute bei Unity Systems, und die Firma ist in Liquidation. Fallen deren Server aus, geht auch die E-Mail (Microsoft 365) nicht mehr. Ablauf: Zonen mit `werkzeuge/live/dns-hosttech.py` anlegen, DNSSEC aus, 2 Stunden warten, Nameserver umstellen. | Informatiker |
| 4 | In Plesk einrichten: aderaimmobilien.ch als Domain-Alias, PHP 8.3, Git (Zweig `live`, Ziel `httpdocs`), Webhook in GitHub, Let's Encrypt, Weiterleitung auf HTTPS mit www. | Informatiker |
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

## Kosten

| Posten | Betrag |
|---|---|
| Hosting L bei hosttech | CHF 9.90 pro Monat bei Bestellung bis 31.12.2026, danach CHF 12.90 |
| Domains .ch (2 Stück) | laufen heute schon, Verlängerung pro Jahr bei hosttech |
| Microsoft 365 (E-Mail) | bleibt wie heute |
| Arbeit Informatiker | einmalig etwa 3 bis 5 Stunden |
| Stativ für eigene Baustellenfotos | etwa CHF 30 bis 60 |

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
