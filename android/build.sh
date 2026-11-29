#!/usr/bin/env bash
set -euo pipefail

HERE="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(cd "$HERE/.." && pwd)"
cd "$HERE"

SDK="${ANDROID_HOME:-/usr/lib/android-sdk}"
BT=$(dirname "$(find "$SDK/build-tools" -name aapt | sort -V | tail -1)")

# Prefer an explicit JAR, then a downloaded API 35 platform, then the newest SDK platform.
JAR="${ANDROID_JAR:-}"
if [ -z "$JAR" ]; then
  JAR=$(find "$SDK/platforms" -name android.jar | sort -V | tail -1)
fi
if [ ! -f "$JAR" ]; then
  DEST="${TMPDIR:-/tmp}/spendtracker-platform"
  echo "Downloading Android 35 platform..."
  mkdir -p "$DEST"
  curl -L --fail --silent --show-error \
    -o "$DEST/platform.zip" \
    https://dl.google.com/android/repository/platform-35_r02.zip
  unzip -q -o "$DEST/platform.zip" -d "$DEST"
  JAR="$DEST/android-35/android.jar"
fi

AAPT="$BT/aapt"
AAPT2="$BT/aapt2"
ZIPALIGN="$BT/zipalign"
APKSIGNER="$BT/apksigner"
D8="${D8_PATH:-$BT/d8}"
DX="$BT/dx"
if [ ! -x "$D8" ] && [ -x "/tmp/opencode/google-sdk/android-14/d8" ]; then
  D8="/tmp/opencode/google-sdk/android-14/d8"
fi

BTDEST="${TMPDIR:-/tmp}/spendtracker-build-tools"
if [ ! -x "$D8" ] && [ ! -x "$DX" ]; then
  if [ ! -x "$BTDEST/android-14/d8" ]; then
    echo "Downloading official d8 (build-tools 34)..."
    mkdir -p "$BTDEST"
    curl -L --fail --silent --show-error \
      -o "$BTDEST/build-tools.zip" \
      https://dl.google.com/android/repository/build-tools_r34-linux.zip
    unzip -q -o "$BTDEST/build-tools.zip" -d "$BTDEST"
  fi
  D8="$BTDEST/android-14/d8"
fi

echo "SDK jar: $JAR"
echo "Build tools: $BT"

# Stage the web app into assets/www before packaging.
rm -rf assets gen classes dex
mkdir -p assets/www gen classes dex
cp "$ROOT/index.html" "$ROOT/styles.css" "$ROOT/app.js" assets/www/
cp -a "$ROOT/assets" assets/www/assets

"$AAPT2" compile --dir res -o compiled.flata
"$AAPT2" link -o unsigned-unaligned.apk \
  -I "$JAR" --manifest AndroidManifest.xml -R compiled.flata --auto-add-overlay \
  -A assets --java gen --min-sdk-version 24 --target-sdk-version 35

javac -source 17 -target 17 -cp "$JAR" -d classes $(find gen src -name '*.java')

if [ -x "$D8" ]; then
  "$D8" --lib "$JAR" --min-api 24 --output dex $(find classes -name '*.class')
elif [ -x "$DX" ]; then
  "$DX" --dex --output=dex/classes.dex classes
else
  echo "No d8 or dx found" >&2
  exit 1
fi

(cd dex && zip -q ../unsigned-unaligned.apk classes.dex)

if [ ! -f spendtracker.keystore ]; then
  keytool -genkeypair -keystore spendtracker.keystore \
    -storepass android -keypass android -alias spendtracker \
    -keyalg RSA -keysize 2048 -validity 10000 \
    -dname "CN=Spend Tracker, OU=CROGNIZANT, O=CROGNIZANT, C=US" >/dev/null 2>&1
fi

"$ZIPALIGN" -f -p 4 unsigned-unaligned.apk aligned.apk
"$APKSIGNER" sign --ks spendtracker.keystore \
  --ks-key-alias spendtracker --ks-pass pass:android --key-pass pass:android \
  --min-sdk-version 24 --out spendracker.apk aligned.apk
"$APKSIGNER" verify --min-sdk-version 24 spendracker.apk

cp spendracker.apk "$ROOT/spendracker.apk"
"$AAPT" dump badging "$ROOT/spendracker.apk" | head -12
ls -lh "$ROOT/spendracker.apk"
