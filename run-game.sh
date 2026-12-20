#!/usr/bin/env bash
set -e
cd "$(dirname "$0")"
python3 -m http.server 4173 --bind 127.0.0.1 &
SERVER_PID=$!
trap 'kill "$SERVER_PID" 2>/dev/null || true' EXIT
sleep 0.5
xdg-open "http://127.0.0.1:4173" >/dev/null 2>&1 || true
wait "$SERVER_PID"
