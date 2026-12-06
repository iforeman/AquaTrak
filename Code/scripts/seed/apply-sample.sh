#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")"
DIR="$HOME/Library/Application Support/com.ian.aquatrak"
DB="$DIR/app_aquatic.db"
[ -f "$DB" ] || { echo "No DB at $DB (run the app once first)"; exit 1; }
if lsof "$DB" >/dev/null 2>&1; then echo "The app has the DB open. Quit it (and tauri dev) first."; exit 1; fi
mkdir -p "$DIR/backups"
BAK="$DIR/backups/app_aquatic-$(date +%Y%m%d-%H%M%S).db"
sqlite3 "$DB" ".backup '$BAK'"
echo "backup: $BAK"
sqlite3 "$DB" < sample.sql
sqlite3 "$DB" "select 'tanks', count(*) from tanks; select 'readings', count(*) from water_readings; select 'stock', count(*) from stock;"
