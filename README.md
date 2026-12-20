# Light Bible

A free Bible app for Android and iPhone (Capacitor 9). The whole app is plain HTML, CSS and JavaScript in `www/`.

## What is inside
- `www/data/kjv.json`: the King James Version (1769, public domain), 66 books, 1,189 chapters, 31,102 verses.
  Built with `tools/build-kjv.mjs` from eBible.org's eng-kjv2006 via the Free Use Bible API.
- `www/data/catalog.json`: 707 Bibles that the Free Use Bible API marks as allowed for commercial use
  (public domain, free with credit, share-alike or no-changes licenses). The app downloads them from bible.helloao.org.
- `www/js/`: app code. `convert.js` turns the API's format into the app's format (used for the KJV build and in-app downloads).

## Checking the text
`node tools/verify-kjv.mjs www/data/kjv.json [reference files...]` checks verse counts, words-of-Jesus marks,
and the file's SHA-256 against `tools/kjv.sha256`. It fails the build if anything differs.

## Downloadable English voices (Android)
Three Piper voices trained on public-domain recordings (Kristin, Linda from LJ Speech, Norman), about 64 MB each,
downloaded in the app from Hugging Face and checked against their SHA-256. They are read on the phone by
sherpa-onnx 2.0.4 (Apache-2.0, no espeak-ng), which `tools/voice/get-engine.sh` fetches for the build.
- `android/app/src/main/assets/voice/en-lexicon.txt`: how each word is said. Made by `tools/voice/make-lexicon.py`
  (needs `pip install piper-tts`, run on a computer only) so every KJV word is in it.
- `.../voice/Phonemizer.java` turns text into the voices' sounds; `tools/voice/PhonemizerCheck.java` checks every KJV verse in the build.

## Building
Needs Node 24.
```
npm ci
npx cap sync
npx cap open android   # Android Studio: Build > Generate Signed App Bundle
npx cap open ios       # Xcode on a Mac: Product > Archive
```
Or push to GitHub: `.github/workflows/android.yml` builds a test APK and, with signing secrets, the Play Store AAB.
`.github/workflows/ios.yml` checks that the iPhone app compiles.

App id: `com.liwanagbible.app` (in `capacitor.config.json`). Change it before the first store upload; it can never change after.

## Not included
- MKJV (Modern King James Version): copyright Sovereign Grace Publishers; free only for non-commercial use with The SWORD Project.
- ISV (International Standard Version): copyright ISV Foundation.
Both need the owners' written permission before they can go in a store app.
