# Adera Website – Hinweise für Claude

Zwei Firmen, nie vermischen:
- **Adera Partner GmbH**: Haustechnik (Heizung, Lüftung, Sanitär, Planung, Service), info@aderapartner.ch
- **Adera Immobilien AG**: Immobilien, info@aderaimmobilien.ch
- Beide: Industriestrasse 107, 8957 Spreitenbach, Telefon 056 402 10 00

## Wo was ist
- `website-neu/`: die neue Website. Alle Inhalte stehen in `content/content.js`, die Seiten baut `assets/js/site.js`, der Admin liegt in `admin/`.
- `UEBERGABE.md`: Stand für den Informatiker (Livegang, Kosten, was echt ist und was nicht).
- `werkzeuge/`: Skripte. KI-Bilder und KI-Filme: Skill `ki-medien` (fal.ai oder Higgsfield).
- `website-neu/assets/clips/`: kurze Filme (MP4) für den Startbereich und die Leistungskarten. Eingetragen in `hero.startfilm` und `leistungen.liste[i].film`.

## Regeln
- Texte auf Deutsch (Schweiz): ss statt ß, Anführungszeichen «», sachlich und kurz, ohne Floskeln und ohne Werbesprache. Kein Schweizerdeutsch.
- Keine fremden Marken und Logos in Bildern und Filmen (Hersteller, Lieferanten, andere Firmen). Eigene Adera-Logos sind erlaubt.
- Keine Gesichter und keine Autokennzeichen.
- Alles, was von der KI kommt, trägt den Hinweis «Visualisierung» (UWG).
- Zahlen bei Immobilien: Der Satz zur Familie bleibt darunter, weil die Zahlen auch private Immobilien der Familie umfassen.
- Fremde Firmen (z.B. die Ausstellung, in der wir montiert haben) erst nennen oder zeigen, wenn eine schriftliche Erlaubnis da ist.
- Das Repository ist öffentlich: keine Schlüssel, keine privaten Daten, keine Originalfotos von Kunden. Bei echten Fotos EXIF und GPS entfernen.
- Kosten von KI-Diensten nach jedem Lauf melden.
- Gearbeitet wird im Zweig `claude/jolly-einstein-koiwsa`. Pull Requests nur auf Auftrag. Live geht nur, was ausdrücklich freigegeben ist.

## Vorschauen (Claude-Artefakte, privat)
- «Adera Partner GmbH – Vorschau» (index.html = haustechnik.html) und «Adera Immobilien AG – Vorschau» (index.html = immobilien.html). Mit `list_artifacts` finden.
- Höchstens 512 Dateien pro Artefakt und 256 Pfade pro Aufruf. Nur geänderte Dateien hochladen, der Rest bleibt.
- Filme (MP4) und Filmbilder zählen zur Dateigrenze.
- Dateien mit mehreren Hardlinks werden abgelehnt: kopieren, nicht verlinken.

## Offen (Stand 13.12.2026)
- Entscheid 13.12.2026: nur eigene Fotos. KI nur, um eigene Fotos zu bewegen oder zu bereinigen, immer mit Hinweis «Visualisierung». Reine KI-Bilder, KI-Abläufe und KI-Filme bleiben ausgeschaltet.
- Erledigt 13.12.2026: Leistungskarten Haustechnik mit eigenen Fotos, Klingnau als zweite Bildfolge, Startfilme Immobilien (Würenlingen, nur die Wolken bewegen sich) und Haustechnik (Duschraum), Filme in fünf Leistungskarten, Stuhl im Sanitär-Foto mit KI entfernt, Bewegung auf beiden Seiten (Einblenden, Zahlen, Filme).
- Haustechnik: Die Karten «Lüftung» und «Planung» zeigen fast das gleiche Motiv (blaue Rohre auf der Bewehrung). Für «Planung» ein anderes eigenes Foto suchen.
- Service-Karte ohne Film: Die Geräte haben viele lesbare Beschriftungen, die KI würde sie verzerren.
- Klingnau: Gartenschlauch in 02 und 03, Schweizer und Aargauer Fahne zu sehen.
- Echte Fotos: Die Originale kommen in den OneDrive-Ordner «Website Fotos». Dann sichten, Logos, Personen und Flaschen entfernen und den Ablauf «So arbeiten wir» bauen, aber erst nach OK.
- Livegang bei hosttech (siehe `UEBERGABE.md`).
