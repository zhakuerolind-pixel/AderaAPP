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

## Programm zum Selber-Ändern (Claude-Artefakt, privat)
- «Adera Website bearbeiten», Slug `43124f28-0cb1-4d98-8cee-609d86e17add`. Das ist der Admin aus `website-neu/admin/` mit eigenem Speicher. Code in `werkzeuge/programm/`. Ohne `window.ADERA_BACKEND` läuft der normale Admin wie bisher.
- Speicher (db): `inhalte/aktuell` (`{json, savedAt}`, `json` = ganzer Inhalt wie `content.js`), `sicherungen/stand-…` (die letzten 30 Stände), `dateien/a-…` (Name zu jeder hochgeladenen Datei), `bildfolgen/…`. Hochgeladene Dateien liegen im Artefakt unter `/_blob/<id>`. Bei Fotos sind EXIF und GPS beim Hochladen schon entfernt.
- Gespeichert wird nur im Programm. Online kommt nichts, bis der Inhaber «übernehmen» sagt.
- Neu bauen: `python3 -I werkzeuge/programm/bauen.py website-neu <ziel>`. Es nimmt nur Dateien, die die Seiten brauchen, ohne `NICHT_LIVE`, und schreibt `programm-dateien.json` (Pfad, Grösse, sha256) neben `<ziel>`. Hochladen mit `publish_files`, höchstens 256 Pfade pro Aufruf, nur geänderte Dateien. Die Freigaben (db, assets, desktop, ui) bleiben dabei, mit `read_declaration` prüfen.
- «übernehmen»:
  1. `db_get` auf `inhalte/aktuell`, Feld `json` lesen.
  2. Jede `/_blob/…`-Datei darin mit `read_asset` holen. Bild ansehen: keine Gesichter, keine Kennzeichen, keine fremden Logos. Fotos als `-600/-900/-1200.jpg` nach `website-neu/assets/img/`, Filme mit `ffmpeg -map_metadata -1`.
  3. Pfade ersetzen, `content/content.js` schreiben (`window.ADERA_CONTENT = ` + JSON mit 2 Leerzeichen + `;`), testen, committen, pushen. Live erst mit OK.
  4. Den Stand mit den neuen Pfaden zurück nach `inhalte/aktuell` schreiben, das Programm neu bauen und die neuen Dateien hochladen.
- Nach dem Livegang gilt der Admin auf dem Server: Dort gespeicherte Inhalte gehen vor `content.js`. Dann ändert der Inhaber direkt unter `/admin/`.

## Offen (Stand 15.12.2026)
- Entscheid 13.12.2026: nur eigene Fotos. KI nur, um eigene Fotos zu bewegen oder zu bereinigen, immer mit Hinweis «Visualisierung». Reine KI-Bilder, KI-Abläufe und KI-Filme bleiben ausgeschaltet.
- Erledigt 13.12.2026: Leistungskarten Haustechnik mit eigenen Fotos, Startfilm Immobilien (Würenlingen, nur die Wolken bewegen sich), Stuhl im Sanitär-Foto mit KI entfernt, Bewegung auf beiden Seiten. Startfilm Haustechnik und Filme in den Leistungskarten sind später wieder entfernt worden.
- Erledigt 14.12.2026: Firmen auf den Seiten ganz getrennt (auch im Fuss kein Verweis auf die andere Firma), Handy-Korrekturen (Formular-Meldung, Tippflächen, Handy quer), Technik für den Livegang (`.htaccess`, 404, robots, sitemap, Icons pro Firma), echter Zeitraffer Klingnau statt KI-Film.
- Livegang: Ausgeschaltete KI-Dateien kommen nicht auf den Server (Liste `NICHT_LIVE` in `werkzeuge/live/veroeffentlichen.sh`). Wird ein Ablauf im Admin wieder eingeschaltet, seinen Ordner dort aus der Liste nehmen.
- Erledigt 14.12.2026: `content/content.js` kommt auf dem Server aus `api/inhalte.php`. Es legt `standard.js` unter die gespeicherten Inhalte, damit neue Bereiche nach einem Update nicht fehlen (gespeichert gilt immer, Listen werden nie gemischt).
- Erledigt 14.12.2026: Programm zum Selber-Ändern («Adera Website bearbeiten», siehe oben).
- Erledigt 14.12.2026: Die Karte «Planung» zeigt statt eines Fotos gezeichnete Planblätter im Stil der eigenen Pläne, als A1 quer (viewBox 840 × 594, 1 Einheit = 1 mm) mit Zonenraster, Plankopf und Haustechnik-Legende: A-01 Grundriss UG, S-01 Sanitärschema mit LU-Tabelle, H-01 Prinzipschema Heizung (Symbole, Komponentenliste, Detail Wohnungsverteiler), L-01 Prinzipschema Lüftung (Komfortlüftung, Zonenschema, Luftmengen, Gerätedaten). Seit 15.12.2026 auch E-01 Kanalisationsplan (Reiter «Entwässerung»): Situation und Schnitt A-A 1:100 mit Grundleitungen WAS-H, WAR-R und WAS-R, Schächten und Koten, Detail Retention 1:50 (Rigole mit Drossel), Berechnungen nach SN 592 000 und Legende. Es ist ein Beispielprojekt, das UG passt zu A-01. A-01 zeigt 18.3 und 21.6 DU (WC mit Spülkasten 6 l = 2.0 DU, Tropfwasser der Lüftung mitgezählt). Planliste, Grossansicht mit + und − (4 Stufen) und Verschieben mit Maus oder Finger. Code: `planBlaetter()` und `initPlanBlaetter()` in `site.js`. Keine IDs, Muster oder clipPaths im SVG, weil die Grossansicht das Markup kopiert. Die echten Pläne von Kunden (Ausführungspläne, Sanitärschemas) und Schemas von Herstellern kommen nie ins Repository und nie auf die Website, auch keine Namen, Adressen oder Marken daraus.
- Erledigt 15.12.2026: Neuauftritt beider Seiten (`assets/css/auftritt.css`, lädt nach `gestaltung.css`). Startbereich «Einblick» (`hero.effekt: "einblick"`, `hero.einblick`: worte, bild, bildGross, bildHandy, alt, hinweis, unterschrift): grosse Wörter, durch die man ein eigenes Foto sieht, beim Scrollen geht es durch einen Buchstaben ins Foto, danach Titel und Buttons. Code: `heroEinblick()` und `initEinblick()` in `site.js`. Haustechnik: Decke vor dem Betonieren (Handy: Leitungen von oben). Immobilien: Würenlingen am Abend mit festem Hinweis «Visualisierung auf Basis eigener Fotos», der Bau über die ganze Seite bleibt dahinter (`heroBuehne`). Abschnitt «Rohbau» (`haustechnik.rohbau`, `rohbau()` und `initRohbau()`): 7 eigene Fotos, am PC klebend und seitwärts, am Handy wischen. Fotos mit `werkzeuge/fotos/rohbau.py` (klassisch bearbeitet, ohne KI, ohne EXIF). Dazu grosse Zahlen mit Masslinie, Störungsdienst über die ganze Breite, «So arbeiten wir» als Leitung, grössere Titel. Im Admin: «Grosse Wörter am Anfang» (Startbereich) und «Rohbau-Fotos».
- Erledigt 15.12.2026 (zweiter Teil): Haustechnik startet mit dem «Bodenaufbau in 3D» (`hero.effekt: "schichten"`, `hero.schichten`: planname, hinweis, liste mit titel, text, bild, art; Code `heroSchichten()` und `initSchichten()`, Bilder in `assets/schichten/` aus eigenen Fotos). Abschnitt «Hinter der Wand» (`haustechnik.wand`, `wand()` und `initWand()`, Foto fest in `WAND_BILD`): Eine Lupe über einem fertigen Bad zeigt die gezeichneten Leitungen in den Farben der eigenen Pläne, «Wand öffnen» zeigt alles. Immobilien: «Zeitlinse Klingnau» (`immobilien.zeitlinse`, `zeitlinse()` und `initZeitlinse()`, Bilder `assets/zeitlinse/<monat>-960.webp` und `-1600.webp`): Die Linse zeigt denselben Ort in einem früheren Monat, mit Zeitleiste. Im Admin sind die Texte änderbar, die Bilder nicht (sie liegen genau übereinander).
- Erledigt 15.12.2026: Zeitraffer Klingnau (Kamera 2), Standbilder und Zeitlinse bereinigt: Schrift am Bagger, Logos auf Lieferwagen, Telefonnummer auf der Gerüsttafel (unscharf), Plakat, Druck auf Dämmpaketen und ein karierter Wagen. Die Skripte und die Master liegen nicht im Repository.
- Erledigt 15.12.2026: Steigzone gerade gerichtet (`rohbau.py`, Option Geraderichten) und PET-Flasche entfernt. Doppeltes Projektfoto (gleiches Bad wie «Hinter der Wand») ersetzt durch `wanne-armatur-schwarz`. Unruhiges Rohbau-Foto aus dem Bauablauf Würenlingen genommen, 6 Schritte stehen am PC 3 pro Reihe. Baustellenfoto mit dem Adera-Banner im Abschnitt «Unternehmen» (Haustechnik) auf Wunsch des Inhabers gelöscht, nicht wieder einsetzen.
- Erledigt 15.12.2026 (dritter Teil, «die letzten 20 %»): Immobilien «Angebot» als gezeichneter Grundriss einer 3½-Zimmer-Wohnung (`leistungen.darstellung: "grundriss"`, braucht genau 6 Leistungen, sonst die Liste; Code `grundriss()`, `grundrissSvg()`, `initGrundriss()`, Räume und Beschriftungen in `GR_RAUM`). Die Beschriftungen stehen frei von Möbeln, Wänden und Türen; nach jeder Änderung an Möbeln oder Beschriftungen von 390 bis 1920 px Breite prüfen. Haustechnik «Unternehmen» als Plankopf (`team.plankopf`: aktiv, inhalt, plannr, massstab, index, zeilen; Code `plankopf()`): erscheint nur ohne Personen, das Bild fällt dann weg, die Logos suissetec und Lehrbetrieb stehen unten im Plankopf. Menü am Handy (`mnav()`): grosse Schrift mit Nummern, unten Telefon, Störungsdienst (nur Haustechnik, aus `firma.hinweis`), E-Mail und Adresse der jeweiligen Firma. Erster Bildschirm am Handy: Hinweis beim Bodenaufbau unter der Grafik, Wörter bei Immobilien grösser und getrennt (`trennStelle()`, Klasse `eb--zwei`). Im Admin: «Darstellung» unter Angebot (Immobilien) und «Plankopf» unter Unternehmen (Haustechnik).
- Antwort Inhaber 15.12.2026: Alle Fotos hat Adera selber gemacht. Die Fotos der Bäder und das Innenfoto 06 Würenlingen sind vor der Schlüsselübergabe entstanden. Zeigen ist in Ordnung, solange keine Personen, persönlichen Sachen und keine Adresse darauf sind. Bei Umbauten in bewohnten Wohnungen vorher das Einverständnis der Kunden einholen.
- Antworten Inhaber 15.12.2026: «Störungsdienst rund um die Uhr» stimmt. 178 sind Wohnungen und Einfamilienhäuser, bei denen Adera Partner die Haustechnik gemacht hat, 550+ sind erledigte kleinere Serviceaufträge. WC-Anschlusswert auf den Plänen richtig gestellt: 1 LU nach W3, 2.0 DU bei Spülkasten 6 l nach SN 592 000 (wie EN 12056-2, System I; 9 l wären 2.5 DU). Summen nachgerechnet: WAS-H 46.4 DU, Qww 3.41 l/s, Total in die Kanalisation 7.63 l/s. LU-Tabelle S-01 geprüft: 135 LU, 1.17 l/s nach W3 Diagramm 1, Zuleitung DN 40. Repository «AderaAPP» auf privat stellen, sobald alles erledigt ist.
- «So arbeiten wir» mit den vorhandenen eigenen Fotos bauen (Auftrag 15.12.2026: «hast du ja genug»). Neue Originale kommen weiterhin in den OneDrive-Ordner «Website Fotos»: sichten, Logos, Personen und Flaschen entfernen.
- Livegang bei hosttech (siehe `UEBERGABE.md`).
