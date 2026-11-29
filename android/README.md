# Android APK

`spendracker.apk` in the project root is a signed, installable WebView shell for the Spend Tracker app. It bundles `index.html`, `styles.css`, `app.js`, and the self-hosted fonts, so it works fully offline.

## Build

Requirements: JDK 17, Android SDK platform 23 (or newer), build-tools with `aapt`/`aapt2`, `zipalign`, and `apksigner`. If `d8` is not present in the SDK build-tools, the script downloads Google's official build-tools 34 and uses its `d8`.

```bash
bash android/build.sh
```

The output is written to `spendracker.apk` in the project root. The keystore is generated once in `android/spendtracker.keystore` and reused on subsequent builds so updates keep the same signing identity.

## Runtime notes

- Content is served from `https://spendtracker.local/` via `shouldInterceptRequest`, giving WebView a stable origin for `localStorage` instead of `file://`.
- CSV/blob downloads are handed to a small JavaScript bridge that saves the file into the app's external `Downloads` directory.
- Minimum SDK: 24. Target SDK: 35. `versionCode` is 1 and `versionName` is `1.0.0`.
- Launcher icon is a custom receipt/check logo in `res/mipmap-*`, with vector source in `res/drawable/ic_launcher.xml` and a full-size PNG/SVG in `assets/`.
