#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
DEST="$ROOT/models/nanodiffuser"
BASE="https://huggingface.co/utkucoban/NanoDiffuser/resolve/main"
mkdir -p "$DEST/tokenizer"
cd "$DEST"
for f in manifest.json text_encoder_q4.onnx text_encoder_q4.onnx.data \
  unet_mixed_q4q8.onnx unet_mixed_q4q8.onnx.data \
  vae_decoder_fp16.onnx vae_decoder_fp16.onnx.data; do
  echo "GET $f"
  curl -L --fail --retry 3 -o "$f" "$BASE/$f"
done
curl -L --fail -o tokenizer/tokenizer.json "$BASE/tokenizer/tokenizer.json"
curl -L --fail -o tokenizer/tokenizer_config.json "$BASE/tokenizer/tokenizer_config.json"
du -sh .
echo "Done. Serve prototypes/local-ai and select NanoDiffuser."
