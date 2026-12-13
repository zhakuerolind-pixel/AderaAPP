---
name: ki-medien
description: Fotorealistische KI-Bilder und KI-Videos für die Adera-Website über fal.ai oder Higgsfield erzeugen (Bauablauf Immobilien vom Grundstück bis zum fertigen Haus, Haustechnik vom Rohbau bis zur Fertigmontage) und als Scroll-Bildfolge einbauen. Verwenden, wenn Bilder oder Videos für website-neu echt wirken sollen.
---

# KI-Bilder und KI-Videos für die Website

Werkzeug: `node werkzeuge/ki-medien.js` (Beschreibung oben in der Datei).
Schlüssel: fal.ai. Er steht nie im Code, nie im Repository und nie im Chat.
In der Claude-Cloud-Umgebung ist er hinterlegt und wird vom Proxy eingesetzt.
Vor dem ersten Auftrag `node werkzeuge/ki-medien.js pruefen` laufen lassen.

## Ablauf

1. **Schlüsselbilder** (gleiche Kamera, gleiches Licht, gleiche Umgebung). Zuerst das fertige Bild
   machen, dann die früheren Bauphasen als Bearbeitung davon (`bild --bild fertig.png --prompt ...`).
   So bleiben Kamera, Nachbarhäuser und Hügel gleich.
2. **Video** mit Kling 4.0: Startbild, bis zu 8 Zwischenbilder, Endbild. Ein Video pro Format:
   quer (16:9) für Computer, hoch (9:16) für Handys.
3. **Prüfen**: Einzelbilder ansehen (Kontaktbogen mit ffmpeg). Nichts darf verzerrt sein:
   keine schwebenden Teile, keine Schrift, keine Logos, keine Gesichter.
4. **Bildfolge**: `bildfolge --video x.mp4 --aus website-neu/assets/film/<firma>/<quer|hoch>`.
   Die Ausgabe in `content/content.js` bei `story.bilderfolge` (quer) und `story.bilderfolgeHoch`
   (hoch) eintragen, `story.medium` auf `bilder` setzen.
5. **Hinweis**: `story.hinweis` auf «Visualisierung» setzen. Pflicht bei allem, was von der KI kommt (UWG).

## Modellwahl (Test Dezember 2026, Drohnenflug Tiefbau → Rohbau)

- **Kling 4.0** (`kling/v4/image-to-video`): hält Start- und Endbild genau (mittlere Abweichung 2–5).
  Mehrere Filme lassen sich ohne Sprung aneinanderhängen. Ca. USD 1.20 pro 5 s in 1080p.
  Erste Wahl für die Website.
- **Seedance 2.5** (`bytedance/seedance-2.5/image-to-video`): ruhige Kamerafahrt, aber Anfang und Ende
  weichen vom Start- und Endbild ab (Kamera steht anders, Abweichung über 20). Ca. USD 5.80 pro 5 s
  in 1080p. Nur für einzelne Filme ohne Anschluss, z.B. Social Media.
- Beide liefern Ton mit (Baustellengeräusche). Auf der Website laufen die Filme ohne Ton.
- Drohnen-Look: im Prompt «Real drone footage, not a render», «natural overcast daylight, muted
  true-to-life colours, no HDR» und die Kamerabewegung genau beschreiben. Für eine neue Kamerasicht
  zuerst das Endbild aus dieser Sicht machen (`bild --bild <stufe> --prompt-datei ...`), dann den Film.
- Prüfen mit Kontaktbogen und Abweichung erstes/letztes Bild zu Start-/Endbild.

## Higgsfield (Connector in claude.ai)

Es gibt zwei Higgsfield-Connectors:
- **«Higgsfield AI»** aus dem Verzeichnis von claude.ai: nur lesen (Credits, Modelle, bestehende
  Ergebnisse). Damit lässt sich nichts erzeugen.
- **«Higgsfield»** als eigener Connector mit der Adresse `https://mcp.higgsfield.ai/mcp`: erzeugt Bilder
  und Filme. Hinzufügen über «Add Higgsfield to Claude» auf higgsfield.ai/mcp (Reiter Claude), danach
  eine neue Sitzung starten.

Laut higgsfield.ai/mcp gibt es über 35 Modelle, z.B. Seedance 2.5, Kling 3.0, Nano Banana Pro, und eine
Hochskalierung bis 4K.
- Bezahlt wird mit den Credits im Higgsfield-Konto. Vor und nach jedem Lauf den Stand abfragen
  (`balance`) und den Verbrauch melden. Vor einer Serie einen kurzen Test machen.
- Seedance 2.5: zuerst als Entwurf in 480p (`draft`). Gute Entwürfe innert 7 Tagen mit `draft_job_id`
  in 1080p fertig rechnen, abgerechnet wird die ganze Länge des Entwurfs.
- Das Angebot «365 Tage unbegrenzt» gilt nur für Seedance 2.5 in 480p (Draft). Für Tests gut, für die
  Website reicht 480p nicht (Filmbilder am Computer 1120 px breit).
- Nichts kaufen ohne Auftrag (Upgrade, Angebote, Credits aufladen).
- Echte Fotos damit bereinigen (Logos, Personen, Flaschen entfernen) ist erlaubt. Nichts dazuerfinden,
  was es auf der Baustelle nicht gab.
- Fertige Filme herunterladen und wie bei fal.ai mit `filmteile` in Einzelbilder zerlegen.
- Es gelten dieselben Regeln: Start- und Endbild halten, keine Marken, keine Gesichter,
  Hinweis «Visualisierung».

## Bildsprache

- Schweiz, Kanton Aargau, Agglomeration (z.B. Limmattal): sanfte Hügel, Wald am Horizont,
  Einfamilien- und Mehrfamilienhäuser mit Flachdach oder Satteldach, Verputz hell, Holz-Metall-Fenster.
- Leeres Grundstück mit Baugespann (Profilstangen), Wiese, Strasse mit Trottoir.
- Baustelle realistisch: Baugrube mit Baugrubensicherung, Turmdrehkran, Gerüst mit Netz,
  Bauzaun ohne fremde Firmenlogos (die eigene Adera-Blache ist erwünscht).
- Fertig: Umgebung gestaltet, warmes Licht in den Fenstern, Dämmerung.
- Bad: Vorwandinstallation mit Montageelementen, Leitungen, Unterputzkörper; dann beplankt
  und abgedichtet; dann Platten; dann Fertigmontage. Nie eine Marke oder ein Logo zeigen.
- Fotostil: Architekturfotografie, 24 mm, Stativ, natürliches Licht, keine Personen im Vordergrund.

## Recht

- KI-Bilder nie als eigene Referenz oder als Objekt zum Verkauf ausgeben. Immer «Visualisierung».
- Eigene Fotos von Kunden nur mit deren Einverständnis als Grundlage verwenden.
- Keine echten Marken, Logos, Firmenschriften oder erkennbaren Personen erzeugen.
