#!/usr/bin/env bash
# =============================================================================
# Baut den Zweig «live» aus website-neu/. Den holt sich das Hosting (Plesk Git
# bei hosttech) und stellt ihn online. Was im Zweig «live» steht, ist online.
#
# Im Zweig «live» liegt die Website direkt im Hauptordner, ohne Werkzeuge und
# ohne die alte Seite. content/content.js ist dort NICHT drin, sondern heisst
# content/standard.js. So überschreibt ein Update nie die Inhalte, die im Admin
# auf dem Server gespeichert wurden (content/content.js, content.json, Sicherungen,
# Uploads und api/daten/passwort.php sind nur auf dem Server).
#
# Aufruf im Repo:
#   werkzeuge/live/veroeffentlichen.sh                 baut den Zweig nur lokal
#   werkzeuge/live/veroeffentlichen.sh --push          baut und lädt ihn hoch
#   werkzeuge/live/veroeffentlichen.sh --push -m "…"   mit Zusatz im Commit-Text
# =============================================================================
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"

QUELLE=website-neu
ZWEIG=live
PUSH=0
ZUSATZ=""
while [ $# -gt 0 ]; do
  case "$1" in
    --push) PUSH=1 ;;
    -m) shift; ZUSATZ="${1:-}" ;;
    *) echo "Unbekannte Option: $1" >&2; exit 2 ;;
  esac
  shift
done

if [ -n "$(git status --porcelain -- "$QUELLE")" ]; then
  echo "In $QUELLE/ gibt es Änderungen, die nicht committet sind. Zuerst committen." >&2
  exit 1
fi

STAND=$(git rev-parse --short HEAD)
git fetch -q origin "$ZWEIG" 2>/dev/null || true
ELTERN=$(git rev-parse -q --verify "refs/remotes/origin/$ZWEIG" 2>/dev/null || git rev-parse -q --verify "refs/heads/$ZWEIG" 2>/dev/null || true)

# Baum von website-neu/ nehmen und content/content.js in content/standard.js umbenennen
INDEX=$(mktemp)
trap 'rm -f "$INDEX"' EXIT
export GIT_INDEX_FILE="$INDEX"
git read-tree "HEAD:$QUELLE"
BLOB=$(git rev-parse "HEAD:$QUELLE/content/content.js")
git update-index --force-remove content/content.js
git update-index --add --cacheinfo "100644,$BLOB,content/standard.js"
# Ausgeschaltete KI-Dateien nicht auf den Server (Entscheid 13.12.2026: reine KI-Bilder, KI-Abläufe und
# KI-Filme bleiben aus). Sie bleiben im Repository. Wird so ein Ablauf im Admin wieder eingeschaltet,
# den Ordner hier aus der Liste nehmen, sonst fehlen die Bilder online.
NICHT_LIVE=(assets/flug assets/filme/neubau assets/filme/rohinstallation assets/filme/bad
  assets/adera-bauablauf assets/adera-haustechnik assets/rohinstallation
  'assets/img/leistung-*' 'assets/img/neubau-fertig*' 'assets/img/neubau-rohbau*')
git ls-files -z -- "${NICHT_LIVE[@]}" | xargs -0 -r git update-index --force-remove
BAUM=$(git write-tree)
unset GIT_INDEX_FILE

if [ -n "$ELTERN" ] && [ "$(git rev-parse "$ELTERN^{tree}")" = "$BAUM" ]; then
  echo "Der Zweig $ZWEIG ist schon auf dem Stand von $STAND."
else
  TEXT="Live: website-neu, Stand $STAND"
  [ -n "$ZUSATZ" ] && TEXT="$TEXT

$ZUSATZ"
  if [ -n "$ELTERN" ]; then
    NEU=$(git commit-tree "$BAUM" -p "$ELTERN" -m "$TEXT")
  else
    NEU=$(git commit-tree "$BAUM" -m "$TEXT")
  fi
  git update-ref "refs/heads/$ZWEIG" "$NEU"
  echo "Zweig $ZWEIG gebaut: $(git rev-parse --short "$NEU") (aus $STAND)"
fi

if [ "$PUSH" = 1 ]; then
  for i in 1 2 3 4; do
    if git push -q origin "refs/heads/$ZWEIG:refs/heads/$ZWEIG"; then echo "Hochgeladen: origin/$ZWEIG"; exit 0; fi
    sleep $((2 ** i))
  done
  echo "Hochladen fehlgeschlagen." >&2
  exit 1
fi
