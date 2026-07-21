#!/usr/bin/env bash
set -e
mkdir -p data
echo "Downloading Karnataka paymatrix PDF..."
URL="https://finance.karnataka.gov.in/storage/pdf-files/FD21SRP2024ENG.pdf"
OUT="data/FD21SRP2024ENG.pdf"
if command -v curl >/dev/null 2>&1; then
  curl -L -o "$OUT" "$URL"
  echo "Downloaded to $OUT"
else
  echo "curl not found. Please download manually: $URL"
  exit 1
fi
