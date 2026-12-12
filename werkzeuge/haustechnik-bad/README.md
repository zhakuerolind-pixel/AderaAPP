# Haustechnik-Bad in 7 Bauphasen (Blender/Cycles)
`bad.py` baut ein Bad im Neubau (2.4 × 3.0 m) und rendert eine Phase für die Scroll-Sequenz «Ablauf» – immer mit derselben Kamera.
Phasen: 1 Rohbau, 2 Abwasser, 3 Wasser, 4 Heizung, 5 Lüftung, 6 Ausbau, 7 Fertigmontage. Texturen/HDRI (Poly Haven, CC0) lädt das Skript selbst in den Cache.
Eine Phase rendern (Endung .webp = WebP Qualität 80, sonst PNG; `--preview` = halbe Grösse, wenige Samples):
    blender -b -t 3 -P bad.py -- --phase 3 --out 03.png [--preview] [--cache ~/.cache/adera-bad]
Alle 7 Bilder für die Website:
    for p in 1:rohbau 2:abwasser 3:wasser 4:heizung 5:lueftung 6:ausbau 7:fertigmontage; do n=${p%%:*}; blender -b -t 3 -P bad.py -- --phase $n --out ../../website-neu/assets/adera-haustechnik/0$n-${p#*:}.webp; done
