#!/bin/bash
# Avvia il prototipo Gestione CV in locale e lo apre nel browser.
cd "$(dirname "$0")" || exit 1
PORT=8787
if ! command -v python3 >/dev/null 2>&1; then
  osascript -e 'display alert "Python 3 non trovato" message "Installa gli strumenti da riga di comando di Apple (xcode-select --install) e riprova."'
  exit 1
fi
if lsof -nP -iTCP:$PORT -sTCP:LISTEN >/dev/null 2>&1; then
  open "http://127.0.0.1:$PORT/"
  exit 0
fi
( sleep 1.2; open "http://127.0.0.1:$PORT/" ) &
echo "Gestione CV avviata. Per fermarla chiudi questa finestra."
exec python3 server.py --port $PORT
