---
name: ki-medien
description: Fotorealistische KI-Bilder und KI-Videos für die Adera-Website über fal.ai erzeugen (Bauablauf Immobilien vom Grundstück bis zum fertigen Haus, Haustechnik vom Rohbau bis zur Fertigmontage) und als Scroll-Bildfolge einbauen. Verwenden, wenn Bilder oder Videos für website-neu echt wirken sollen.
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

## Bildsprache

- Schweiz, Kanton Aargau, Agglomeration (z.B. Limmattal): sanfte Hügel, Wald am Horizont,
  Einfamilien- und Mehrfamilienhäuser mit Flachdach oder Satteldach, Verputz hell, Holz-Metall-Fenster.
- Leeres Grundstück mit Baugespann (Profilstangen), Wiese, Strasse mit Trottoir.
- Baustelle realistisch: Baugrube mit Baugrubensicherung, Turmdrehkran, Gerüst mit Netz,
  Bauzaun ohne Firmenlogos.
- Fertig: Umgebung gestaltet, warmes Licht in den Fenstern, Dämmerung.
- Bad: Vorwandinstallation mit Montageelementen, Leitungen, Unterputzkörper; dann beplankt
  und abgedichtet; dann Platten; dann Fertigmontage. Nie eine Marke oder ein Logo zeigen.
- Fotostil: Architekturfotografie, 24 mm, Stativ, natürliches Licht, keine Personen im Vordergrund.

## Recht

- KI-Bilder nie als eigene Referenz oder als Objekt zum Verkauf ausgeben. Immer «Visualisierung».
- Eigene Fotos von Kunden nur mit deren Einverständnis als Grundlage verwenden.
- Keine echten Marken, Logos, Firmenschriften oder erkennbaren Personen erzeugen.
