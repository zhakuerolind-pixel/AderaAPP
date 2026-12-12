# Adera Website (neu)

Eine Website für zwei Firmen an derselben Adresse:

- **Adera Partner GmbH** – Haustechnik (Heizung, Lüftung, Sanitär, Planung, Service), info@aderapartner.ch
- **Adera Immobilien AG** – Immobilien, info@aderaimmobilien.ch

Beide: Industriestrasse 107, 8957 Spreitenbach, Telefon 056 402 10 00. Die zwei Firmen werden auf der Website, im Formular und im Impressum getrennt geführt.

## Aufbau

| Ordner / Datei | Inhalt |
|---|---|
| `index.html` | Startseite mit beiden Firmen |
| `haustechnik.html`, `immobilien.html` | Seite pro Firma, mit Scroll-Animation |
| `impressum.html`, `datenschutz.html` | Rechtliches für beide Firmen |
| `content/content.js` | **Alle Texte, Bilder und Einstellungen.** Wird im Admin bearbeitet. |
| `admin/` | Admin zum Bearbeiten, mit Live-Vorschau |
| `api/` | PHP für Admin (Anmelden, Speichern, Sicherungen, Uploads) und Kontaktformular |
| `assets/` | Design, Programmcode, eigene Fotos (je 600/900/1200 px, JPG und AVIF) |
| `uploads/` | Dateien, die im Admin hochgeladen werden |

Keine Cookies, keine Tracker, keine fremden Schriften oder Skripte.

## Live schalten

1. **Hosting mit PHP** (ab 7.4, besser 8.x) bei einem Schweizer Anbieter bestellen.
2. Den ganzen Inhalt dieses Ordners hochladen, auch die versteckten `.htaccess`-Dateien.
3. Schreibrechte für PHP geben: `content/`, `content/backups/`, `uploads/`, `api/daten/`.
4. `https://…/admin/` öffnen, ein Passwort festlegen und die angezeigte Zeile in `api/config.php` eintragen. Den Hash **nie ins Git** übernehmen.
5. **Mailversand prüfen.** Beide Domains nutzen Microsoft 365 mit SPF `-all` und DMARC `p=reject`. Mails vom Webserver werden sonst abgewiesen. Den Mailserver des Hosters im SPF beider Domains ergänzen oder den Versand auf SMTP über Microsoft 365 umbauen (Hinweise in `api/config.php`). Danach für beide Firmen je eine Testanfrage senden.
6. **DNS umstellen** (beim Registrar, z.B. hosttech): nur die A- bzw. AAAA-Einträge für `@` und `www` beider Domains auf den neuen Server. **MX, SPF (TXT), DMARC, autodiscover und alle anderen Microsoft-365-Einträge nicht ändern**, sonst geht die E-Mail nicht mehr. DNSSEC bleibt eingeschaltet.
7. SSL-Zertifikat für beide Domains aktivieren, dann in `.htaccess` die Umleitung auf HTTPS einschalten.
8. Zeigen beide Domains auf dieselbe Website: im Admin unter *Einstellungen* die Domain-Weiche einschalten. Dann landet aderaimmobilien.ch direkt bei den Immobilien und aderapartner.ch bei der Haustechnik.

## Admin

- Links die Bereiche, in der Mitte die Felder, rechts die Website live. *Computer* / *Handy* schaltet die Vorschau um.
- **Speichern** (oder Ctrl+S) schreibt `content/content.js`. Vorher sichert der Server automatisch den alten Stand (die letzten 30, unter *Sicherungen* wiederherstellbar).
- Nicht gespeicherte Änderungen bleiben im Browser, auch wenn das Fenster zugeht.
- **Hinweise** zeigt fehlende Pflichtangaben, z.B. im Impressum.
- **Bilder** werden beim Hochladen verkleinert, gedreht und ohne GPS- und Kameradaten gespeichert.
- **Bauablauf → Bildfolge:** Ein Baustellenvideo oder eine Fotoserie wird im Browser in Einzelbilder zerlegt und hochgeladen. Beim Scrollen läuft es dann vor und zurück, statt der gezeichneten Animation.

### Ohne PHP (z.B. GitHub Pages)

Der Admin läuft dann «ohne Server»: Änderungen bleiben im Browser. Unter *Verwaltung → Veröffentlichen* die Datei `content.js` herunterladen und in den Ordner `content/` hochladen. Uploads und Sicherungen gehen nur mit PHP.

### Achtung bei Updates aus dem Git

Der Admin schreibt `content/content.js` direkt auf dem Server. Wer später Dateien aus dem Git neu hochlädt, überschreibt damit die Inhalte aus dem Admin. Darum vorher im Admin unter *Sicherungen* «Alles herunterladen» und die Datei ins Git übernehmen, oder `content/` beim Hochladen auslassen.

## Videos für Social Media

Aus den beiden Abläufen gibt es je zwei kurze Videos (rund 22 Sekunden, ohne Ton):

- `haustechnik-quer.mp4`, `immobilien-quer.mp4`: 1920 × 1080, für Website, YouTube, LinkedIn, Facebook.
- `haustechnik-hoch.mp4`, `immobilien-hoch.mp4`: 1080 × 1920, für Instagram Reels, TikTok, WhatsApp-Status. Der Text bleibt dort, wo Instagram und TikTok nichts darüberlegen.

Die Videos zeigen die Texte, Farben und das Foto aus dem Admin, am Schluss Telefon und Webadresse. Musik direkt in Instagram oder TikTok dazunehmen, dort ist sie lizenziert. Nach Änderungen im Admin neu erzeugen (im Ordner `AderaAPP`):

```
node werkzeuge/videos-erzeugen.js website-neu videos
```

Braucht Node, Playwright mit Chromium und ffmpeg (Details im Kopf der Datei). Sind beim Ablauf eigene Fotos oder ein eigenes Video eingestellt, wird diese Firma übersprungen.

## Vor dem Livegang erledigen

- [ ] Impressum Adera Immobilien AG: Vertretung, Firmennummer, UID, MWST (Admin → Immobilien → Impressum-Angaben). Die Angaben stehen im Handelsregister (zefix.ch).
- [ ] Datenschutz: Hosting-Anbieter eintragen (Admin → Rechtliches → Datenschutz).
- [ ] Logo der Adera Immobilien AG hinterlegen. Bis dahin zeigt die Seite das Adera-Zeichen in der Immobilien-Farbe.
- [ ] Kontaktformular für beide Firmen testen (siehe oben, SPF).
- [ ] Bei den Badfotos: Einverständnis der Kunden vorhanden?

## Regeln für Inhalte

- Nur eigene Fotos von eigenen Baustellen. Keine Stockbilder.
- Bilder oder Videos, die mit KI erstellt wurden, als «Visualisierung» kennzeichnen (Feld *Hinweis im Bild*). Sonst kann es als irreführende Werbung gelten (UWG).
- Keine Fotos von Mitarbeitenden, keine Firmenzahlen (Umsatz, Anzahl Mitarbeitende).
- Wird etwas eingebaut, das Daten betrifft (Google Maps, Analyse, Newsletter), zuerst die Datenschutzerklärung anpassen.
