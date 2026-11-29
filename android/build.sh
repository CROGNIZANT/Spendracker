#!/usr/bin/env bash
set -euo pipefail

HERE="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(cd "$HERE/.." && pwd)"
cd "$HERE"

SDK="${ANDROID_HOME:-/usr/lib/android-sdk}"
JAR=$(find "$SDK/platforms" -name android.jar | sort -V | tail -1)
BT=$(dirname "$(find "$SDK/build-tools" -name aapt | sort -V | tail -1)")
AAPT="$BT/aapt"
AAPT2="$BT/aapt2"
D8="${D8_PATH:-$BT/d8}"
DX="$BT/dx"
ZIPALIGN="$BT/zipalign"
APKSIGNER="$BT/apksigner"

if [ ! -x "$D8" ] && [ ! -x "$DX" ]; then
  DEST="${TMPDIR:-/tmp}/spendtracker-build-tools"
  if [ ! -x "$DEST/android-14/d8" ]; then
    echo "Downloading official d8 (build-tools 34)..."
    mkdir -p "$DEST"
    curl -L --fail --silent --show-error \
      -o "$DEST/build-tools.zip" \
      https://dl.google.com/android/repository/build-tools_r34-linux.zip
    unzip -q -o "$DEST/build-tools.zip" -d "$DEST"
  fi
  D8="$DEST/android-14/d8"
fi

echo "SDK jar: $JAR"
echo "Build tools: $BT"

# Stage the web app into assets/www before packaging.
rm -rf assets gen classes dex
mkdir -p assets/www gen classes dex
cp "$ROOT/index.html" "$ROOT/styles.css" "$ROOT/app.js" assets/www/
cp -a "$ROOT/assets" assets/www/assets

if [ -x "$AAPT2" ]; then
  "$AAPT2" compile --dir res -o compiled.flata
  "$AAPT2" link -o unsigned-unaligned.apk \
    -I "$JAR" --manifest AndroidManifest.xml -R compiled.flata --auto-add-overlay \
    -A assets --java gen --min-sdk-version 23 --target-sdk-version 23
else
  "$AAPT" package -f -m -J gen -M AndroidManifest.xml -S res -A assets \
    -I "$JAR" -F unsigned-unaligned.apk
fi

javac -source 11 -target 11 -cp "$JAR" -d classes $(find gen src -name '*.java')

if [ -x "$D8" ]; then
  "$D8" --lib "$JAR" --min-api 23 --output dex $(find classes -name '*.class')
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
  --min-sdk-version 23 --out spendracker.apk aligned.apk
"$APKSIGNER" verify --min-sdk-version 23 spendracker.apk

cp spendracker.apk "$ROOT/spendracker.apk"
"$AAPT" dump badging "$ROOT/spendracker.apk" | head -12
ls -lh "$ROOT/spendracker.apk"
