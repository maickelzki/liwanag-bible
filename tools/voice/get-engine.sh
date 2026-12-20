#!/bin/sh
# Fetches the voice engine library (sherpa-onnx 2.0.4 for Android, Apache-2.0) into android/app/libs
# and checks it against the SHA-256 published on its release page. Used by the GitHub build.
set -e
cd "$(dirname "$0")/../.."
mkdir -p android/app/libs
f=android/app/libs/sherpa-onnx-2.0.4.aar
[ -f "$f" ] || curl -fsSL -o "$f" https://github.com/k2-fsa/sherpa-onnx/releases/download/v2.0.4/sherpa-onnx-2.0.4.aar
echo "1a0408dd0b315e20c2f7a340476c56e5581e923f44e0dc38e9f7750640905efc  $f" | sha256sum -c -
