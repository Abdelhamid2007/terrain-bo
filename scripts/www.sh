#!/usr/bin/env bash
# Copie les fichiers de l'application web dans www/ pour l'APK (sans le relais, les tests ni le service worker)
set -euo pipefail
cd "$(dirname "$0")/.."
rm -rf www && mkdir -p www/lib
cp index.html manifest.webmanifest icon.svg prompts.json www/
for f in app.js dossier.js ai.js i18n-ar.js esquisse.js guide.js outils.js mobile.js carte.js terrain.js sync.js planpdf.js dossiers.js ux.js; do cp "$f" www/; done
cp lib/* www/lib/
echo "www/ prêt : $(ls www | wc -l) éléments"
