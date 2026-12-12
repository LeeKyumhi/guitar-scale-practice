#!/usr/bin/env bash
# Fretline analyzer setup: clones the two model repos at pinned commits and installs the Python env.
set -euo pipefail
cd "$(dirname "$0")"
mkdir -p vendor
clone() { # url dir sha
  if [ ! -d "vendor/$2" ]; then git clone --quiet "$1" "vendor/$2"; fi
  git -C "vendor/$2" fetch --quiet --depth 1 origin "$3" 2>/dev/null || true
  git -C "vendor/$2" checkout --quiet "$3"
}
clone https://github.com/jayg996/BTC-ISMIR19.git BTC-ISMIR19 2682317be668032e6e4b269ded36adaa2ad57df0
clone https://github.com/CPJKU/beat_this.git beat_this b95c8ab0c58c2d9fcfd40508ae8dffbc05ac4f5c
uv python install 3.11
uv sync
uv pip install -e vendor/beat_this
echo "ready: npm run analyzer"
