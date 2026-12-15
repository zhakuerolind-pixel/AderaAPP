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

**Ziel:** www.aderapartner.ch zeigt die Haustechnik, www.aderaimmobilien.ch die Immobilien. Beide laufen aus derselben Website und demselben Admin. Die Seite der anderen Firma ist nie unter der falschen Domain zu sehen (`.htaccess` und `assets/js/site.js`).

**Ausgangslage (Dezember 2026):** Die Domains sind bei hosttech registriert. Die DNS-Zonen und die alte WordPress-Seite liegen aber bei Unity Systems (ns1-3.unity-systems.ch, Server 91.192.101.6). Die Firma ist in Liquidation. Fallen deren Server aus, gehen Website **und E-Mail** (Microsoft 365) nicht mehr. Darum zuerst die DNS zu hosttech holen.

### 1. DNS zu hosttech (schützt die E-Mail)

1. Im Kundencenter von hosttech im DNS-Editor unter «API» einen Token erstellen. Auf dem eigenen PC in der Konsole setzen (`export HOSTTECH_TOKEN='…'`), nie ins Git, in einen Chat oder in eine Mail.
2. Zonen anlegen: `python3 -I werkzeuge/live/dns-hosttech.py --anlegen` (im Ordner AderaAPP). Das Skript übernimmt alle Einträge von heute, auch die für Microsoft 365 (MX, SPF, DMARC, autodiscover, sip, lyncdiscover, enterpriseregistration, enterpriseenrollment, zwei SRV). Ohne Optionen zeigt es nur den Plan und vergleicht ihn mit dem DNS von heute.
3. Bei hosttech für beide Domains **zuerst DNSSEC ausschalten**. Beide Domains haben heute DNSSEC mit Schlüsseln von Unity Systems. Werden die Nameserver gewechselt, solange DNSSEC noch aktiv ist, sind die Domains nicht mehr erreichbar, auch für E-Mail. Danach mindestens 2 Stunden warten.
4. Nameserver beider Domains auf die von hosttech umstellen. Mit dem Skript prüfen, ob alles gleich geblieben ist.
5. Später DNSSEC bei hosttech wieder einschalten.

### 2. Hosting bei hosttech

1. Webhosting «Hosting L» bestellen (Plesk mit Git). Den Zusatz «SFTP/SSH Zugriff» (CHF 1.–) gleich mitbestellen, später kostet er zusätzlich CHF 9.90. Für Git in Plesk braucht es kein SSH. Hauptdomain: aderapartner.ch. aderaimmobilien.ch in Plesk als **Domain-Alias** dazunehmen (gleiche Website).
2. PHP 8.4 oder 8.5 einstellen. hosttech stellt PHP 8.2 und 8.3 Ende 2026 ab. Der Code ist für 8.4 und 8.5 geprüft.
3. In Plesk unter **Git** das Repository verbinden:
   - Remote-Repository: `https://github.com/zhakuerolind-pixel/AderaAPP.git`
   - Zweig: `live`
   - Bereitstellungsmodus: automatisch, Pfad: `httpdocs`
   - Die Webhook-Adresse, die Plesk anzeigt, im GitHub-Repository unter *Settings → Webhooks* eintragen. Dann geht jedes Update im Zweig `live` sofort online.
4. SSL: Let's Encrypt für aderapartner.ch, www und den Alias aderaimmobilien.ch (mit www) ausstellen. In den Hosting-Einstellungen «Permanente 301-Weiterleitung von HTTP zu HTTPS» einschalten und als bevorzugte Domain die mit www wählen.
5. Admin einrichten: `https://www.aderapartner.ch/admin/` öffnen, Passwort wählen, die Datei `passwort.php` herunterladen und im Dateimanager von Plesk in den Ordner `api/daten/` hochladen.
6. Website auf das neue Hosting zeigen lassen: `python3 -I werkzeuge/live/dns-hosttech.py --web-ip <IP des Hostings> --spf-hoster`. `--spf-hoster` erlaubt den Mailservern von hosttech, für die Domains zu senden (Kontaktformular). Vorher prüfen, ob der Mailserver des Hostings in `_spf.mail.hostserv.eu` enthalten ist, sonst seine IP eintragen.
7. Für beide Firmen eine Testanfrage über das Formular senden, auch im Spam schauen.

### Zweig «live» und Updates

- `werkzeuge/live/veroeffentlichen.sh --push` baut den Zweig `live` aus diesem Ordner. Was dort steht, ist online.
- Im Zweig `live` fehlt `content/content.js`, dafür gibt es `content/standard.js`. Auf dem Server kommt `content/content.js` immer aus `api/inhalte.php` (`.htaccess`): Nie gespeichert sind es die Inhalte aus `standard.js`. Nach dem Speichern sind es die Inhalte aus dem Admin, und darunter liegen die aus `standard.js`. Bereiche, die ein Update neu bringt, sind so sofort da. Was im Admin gespeichert ist, gilt immer, auch leere Felder und ausgeschaltete Bereiche; Listen werden nie gemischt.
- Nur auf dem Server und nie im Git: `content/content.js`, `content/content.json`, `content/backups/`, `uploads/`, `api/daten/` (Passwort, Sitzungen). Ein Update überschreibt deshalb nie, was im Admin gespeichert wurde.
- Ohne Plesk Git (z.B. FTP): den Inhalt des Zweigs `live` hochladen. Die Ordner oben nie überschreiben.

## Admin

- Links die Bereiche, in der Mitte die Felder, rechts die Website live. *Computer* / *Handy* schaltet die Vorschau um.
- **Speichern** (oder Ctrl+S) schreibt `content/content.js` auf dem Server. Vorher sichert der Server automatisch den alten Stand (die letzten 30, unter *Sicherungen* wiederherstellbar).
- Nicht gespeicherte Änderungen bleiben im Browser, auch wenn das Fenster zugeht.
- **Hinweise** zeigt fehlende Pflichtangaben, z.B. im Impressum.
- **Bilder** werden beim Hochladen verkleinert, gedreht und ohne GPS- und Kameradaten gespeichert.
- **Bauablauf → Abläufe:** Pro Seite mehrere Abläufe (z.B. Bad und Lüftung), je höchstens zehn Bilder vom gleichen Standort. Bei Renderings oder KI-Bildern muss der Hinweis «Visualisierung» stehen bleiben (UWG).
- **Startbereich → Start mit dem Bauablauf:** Die Seite beginnt mit einem Ablauf im Vollbild, Titel und Buttons stehen darauf. Beim Scrollen baut sich alles auf. Dieser Ablauf erscheint dann nicht noch einmal weiter unten.
- **Startbereich → Bauablauf über die ganze Seite:** Das Bild bleibt beim Scrollen hinter allen Abschnitten stehen. Zwischen den Abschnitten sieht man den Bau, dort kommt jeweils ein Schritt dazu, bis zum Schluss. Die Teile erscheinen wie bei einem Zeitraffer einzeln, den Kanten im Bild entlang. Ist der Schalter aus, läuft der Ablauf nur oben im Startbereich. Bei «weniger Bewegung» im Betriebssystem stehen die Bilder ruhig nebeneinander.
- **Grosse Bildfassung:** Zu einem Bild kann eine Fassung mit 2448 px Breite liegen (gleicher Name mit «-2448», Feld `gross` in den Inhalten). Grosse und scharfe Bildschirme laden dann diese, Handys immer die normale. Wird im Admin ein anderes Bild gewählt, gilt die grosse Fassung nicht mehr.
- **Bauschritte (Immobilien):** Bauablauf in Fotos nach den Referenzen, nummerierte Schritte mit Foto, Titel, Datum und einem Satz. Das Datum nur eintragen, wenn es bekannt ist. Am PC lädt die kleine Fassung (Feld `klein`, gleicher Name mit «-600»); wird im Admin ein anderes Bild gewählt, gilt sie nicht mehr.
- **Bauablauf → Bildfolge:** Ein Baustellenvideo oder eine Fotoserie wird im Browser in Einzelbilder zerlegt und hochgeladen. Beim Scrollen läuft es dann vor und zurück, statt der gezeichneten Animation.

### Ohne PHP (z.B. GitHub Pages)

Der Admin läuft dann «ohne Server»: Änderungen bleiben im Browser. Unter *Verwaltung → Veröffentlichen* die Datei `content.js` herunterladen und in den Ordner `content/` hochladen. Uploads und Sicherungen gehen nur mit PHP.

### Updates aus dem Git

Der Admin schreibt `content/content.js` auf dem Server. Diese Datei ist im Zweig `live` nicht enthalten, ein Update überschreibt sie also nicht (siehe «Zweig live und Updates»). Neue Bereiche aus einem Update erscheinen trotzdem (`api/inhalte.php`). Geänderte Texte in Bereichen, die im Admin schon gespeichert sind, erscheinen nicht von selbst: Dann im Admin anpassen.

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

- [x] Impressum Adera Immobilien AG: Vertretung, Firmennummer und UID aus dem Handelsregister (zefix.ch, SHAB vom 01.02.2022) eingetragen. Keine MWST-Nummer: Laut UID-Register (uid.admin.ch) ist die Immobilien AG seit 31.12.2023 nicht mehr im MWST-Register. Bitte kurz kontrollieren.
- [x] Datenschutz: Hosting-Anbieter «hosttech GmbH, Schweiz» eingetragen. Bei einem anderen Hoster im Admin unter Rechtliches ändern.
- [ ] Kontaktformular für beide Firmen testen (siehe oben, SPF).
- [x] Badfotos: vor der Schlüsselübergabe entstanden, ohne Personen und Adresse (Auskunft Inhaber 15.12.2026). Kein Einverständnis der Käufer nötig.
- [x] Alle Fotos selber aufgenommen (Auskunft Inhaber 15.12.2026). Neue Fotos von Dritten (Architekt, Fotograf) nur mit deren Erlaubnis.

## Regeln für Inhalte

- Nur eigene Fotos von eigenen Baustellen. Keine Stockbilder.
- Bilder oder Videos, die mit KI erstellt wurden, als «Visualisierung» kennzeichnen (Feld *Hinweis im Bild*). Sonst kann es als irreführende Werbung gelten (UWG).
- Keine Fotos von Mitarbeitenden, keine Firmenzahlen (Umsatz, Anzahl Mitarbeitende).
- Beide Firmen zeigen dasselbe Adera-Logo und dieselbe Farbe (Entscheid der Inhaber, Dezember 2026). Unter dem Logo steht immer der Firmenname («Partner GmbH» oder «Immobilien AG»), auch auf dem Handy. Inhalte, Kontakt und Formulare bleiben getrennt.
- Wird etwas eingebaut, das Daten betrifft (Google Maps, Analyse, Newsletter), zuerst die Datenschutzerklärung anpassen.
