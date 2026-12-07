#!/bin/bash
# MSF Projektboard – Start für macOS (Doppelklick im Finder)
# 1. wechselt in diesen Ordner
# 2. öffnet nach kurzer Pause das Projektboard im Standardbrowser
# 3. startet den Demo-Server (Fenster offen lassen, beenden mit Ctrl+C)

cd "$(dirname "$0")" || exit 1

if ! command -v python3 >/dev/null 2>&1; then
  echo "python3 wurde nicht gefunden. Python von https://www.python.org installieren."
  read -r -p "Enter zum Schliessen …"
  exit 1
fi

( sleep 1.5; open "http://localhost:8080" ) &
python3 server.py
