---
name: ki-medien
description: Bilder und Filme für Adera Partner GmbH und Adera Immobilien AG mit KI erzeugen oder eigene Fotos bearbeiten (Website, App, Immobilienvisualisierungen, Werbung, Social Media), über Higgsfield oder fal.ai, mit maximalem Fotorealismus nach den Regeln des Inhabers. Verwenden für jedes KI-Bild und jeden KI-Film, auch für Bauabläufe und Scroll-Bildfolgen.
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

## Fotorealismus (Auftrag Inhaber 26.12.2026, gilt immer)

Gilt für alle Bilder und Filme beider Firmen: App, Websites, Immobilienvisualisierungen, Werbung und
Social Media. Ziel: Es wirkt, als hätte ein professioneller Fotograf oder Videograf vor Ort in der
Schweiz aufgenommen.

Anforderungen:
- Natürliches Tageslicht, physikalisch glaubwürdige Schatten und Spiegelungen.
- Echte Haut mit Poren und kleinen Unregelmässigkeiten, natürliche Gesichtsausdrücke (nur wenn Personen
  mit Gesicht erlaubt sind, siehe unten).
- Kleidung mit Stoffstruktur, Nähten, Falten und Gebrauchsspuren. Natürliche Haltung und Bewegung.
- Schweizer Architektur, echte Baumaterialien, richtige Proportionen (Türen 2.10 m, Brüstungen,
  Plattenformate, Steckdosen T13).
- Sanitär, Heizung und Lüftung fachlich korrekt montiert (Befestigung, Dämmung, Gefälle, Anschlüsse),
  in Fotos keine Planfarben.
- Natürliche Kamerabewegung, echte Tiefenschärfe und Bewegungsunschärfe.
- Keine Plastikoptik, keine glatten Flächen, keine übertriebenen Farben, kein Beautyfilter, kein KI- oder
  3D-Rendering-Look.

Ablauf:
1. Grundlage: wenn möglich ein eigenes Originalfoto. Logos, Gebäude und Produkte bleiben originalgetreu:
   diese Stellen mit einer Maske schützen. Das eigene Logo nie von der KI zeichnen lassen, sondern
   danach aus der Originaldatei einsetzen.
2. Modell: vor jeder Erstellung mit `models_explore` (list, type image oder video) prüfen, welches
   Modell für diese Aufgabe am besten passt. Stand 26.12.2026:
   - Eigenes Foto bearbeiten (Schrift, Logos, Kabel weg, Licht): `nano_banana_3` mit Maske, 2k.
     Zweite Wahl `flux_3_1_image` (mode quality, Maske, aspect `match_first_image`).
   - Neues Foto von Raum oder Gebäude: `auto` mit use_case `places` oder `product`, gegen
     `flux_3_1_image` (quality) vergleichen.
   - Neue Person: `soul_2` (nur wenn Personen erlaubt sind).
   - Film aus einem geprüften Einzelbild: `veo3_1` (start_image, höchste Stufe) für natürliche
     Kamerafahrten; `kling4_0`, wenn Start- und Endbild genau stimmen müssen (vorher → nachher);
     `auto` (Seedance 2.6) als Vergleich. Immer ohne Ton.
   - Bestehenden Film bearbeiten: Editing Room (`videoshop_camera_move`, `videoshop_relight`).
3. Prompt auf Englisch, für jede Szene neu: Ort, Tageszeit, Licht, Kamera, Objektiv, Blende,
   Materialien, was sich bewegt und was gleich bleibt. Dazu der Grundsatz-Block unten.
4. Kosten: zuerst `estimate_image_cost` oder `estimate_video_cost` und dem Inhaber den Creditverbrauch
   zeigen. Erst nach seinem OK erzeugen. Nach dem Lauf den Stand (`balance`) melden.
5. Zuerst ein überzeugendes Einzelbild. Erst wenn es die Prüfung besteht, ist es das Startbild
   (`start_image`) für den Film.
6. Prüfen bei 100 % (Filme mit Kontaktbogen und Abweichung zum Startbild): Hände, Finger, Augen, Zähne,
   Haut, Stoff, Schrift, Logos, Leitungsführung, Befestigung, Dämmung, Proportionen, Schatten und
   Spiegelungen zur Lichtquelle, Farben. Bei Bearbeitungen: ausserhalb der Maske keine Abweichung.
   Wer zweifelt, verwirft. Nicht schönreden.
7. Hinweis «Visualisierung» bleibt Pflicht (UWG), auch wenn es echt aussieht. KI-Personen nie als
   Mitarbeitende, Kunden oder Familie ausgeben und keine echten Personen nachbauen.

Personen: Bis der Inhaber entscheidet, gilt weiter «keine Gesichter» (Hände, Rücken, von hinten).

Erfahrungen Runde 34:
- `nano_banana_3` mit Maske hält die Geometrie am besten (Kantenkorrelation über 0.92).
- `gpt_image_2_6` und `seedream_5_5` haben Möbel und Apparate dazugestellt oder verschoben.
- `kling4_0` rechnet Oberflächen neu (Marmoradern, Farben, Teile wachsen). Für ruhige Fahrten über
  eigene Fotos ist eine klassische Kamerafahrt ohne KI oft besser.
- Hochrechnen erfindet Details: lieber in der richtigen Grösse erzeugen.

Grundsatz-Block (am Ende jedes Prompts, passend kürzen):

```text
Photographed on location in Switzerland by a professional architectural photographer.
Natural daylight, physically accurate shadows and reflections, true-to-life muted colours,
neutral white balance. Real materials with texture and slight signs of use. Correct proportions
and Swiss building details. Full-frame camera, 24-35 mm lens, f/5.6-f/8, realistic depth of
field, fine natural grain. No CGI, no 3D render look, no plastic or overly smooth surfaces,
no HDR, no oversaturated colours, no beauty filter, no text, no logos, no watermark.
```

Für Filme dazu:

```text
Filmed by a professional videographer: slow, steady gimbal move, 24 fps with natural motion blur.
Everything keeps its exact shape, size, colour and position. Nothing appears, disappears or morphs.
No sound.
```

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
