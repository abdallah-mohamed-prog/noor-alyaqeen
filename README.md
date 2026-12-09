# نور اليقين (Noor Al-Yaqeen)

Arabic Islamic quiz, 4,959 sourced questions in 7 doors (Quran, Hadith, Worship, Prophets, Seerah, Caliphs, "what every Muslim must know"). Web assets version 1.10.0 (was 1.8).

## Layout
- `assets/`  Ready-to-ship web app (the APK's assets folder): index.html, app.js, app.css, sw.js, data/*.json (questions, one file per door), icons.
  - `sw.js` only clears old service-worker caches and unregisters itself. app.js does not register a service worker. This matters on phones that had APK 1.0 to 1.3 installed.
- `app/`  Source of the web app that builds `assets/app.js` and `app.css`. React + esbuild. Questions are loaded at runtime from `assets/data/*.json`, which are not in `app/src`.
  - Build: `cd app && npm install && npm run build` (esbuild bundles `src/main.tsx` to `../assets/app.js` and `app.css`). No post-build editing is needed any more: the source no longer registers a service worker, so nothing has to be patched by hand.
- `hosted-source/`  Source of the hosted online version (uses the Instinct Files framework, so it will not build standalone). Holds the question source (`data.ts`, `quran.ts`, `extra.ts`).

## Progress and backup
Progress is stored in localStorage keys `iq.p-<door>.v1` (one character per question: 0 unanswered, 1 right, 2 wrong, by position). Home screen has a backup code to export and restore it. Restore only works with the same question order.

New codes start with `NQ2.` (32-bit checksum, per-door length limits, bounded decoding). Codes a user saved earlier as `NQ1.…` are still accepted, so nobody loses a backup by upgrading.

## Fixes in 1.10.0

Code review fixes:
- `answer()` updates score, wrong list and progress from current state (a ref), so a fast answer can never overwrite saved progress.
- `App` has an `ErrorBoundary`, so a runtime exception shows a retry screen instead of a blank white page.
- `loadDoor` checks the HTTP status and validates rows; door loading has a request token, so a late response cannot apply to another door.
- `data/index.json` errors are reported as a data problem, not "check your connection"; missing or zero doors no longer divide by zero.
- Empty rounds are handled: finishing a wrong-answer round and pressing "new round" shows a message instead of "0 من 0".
- Backup parsing is bounded (`MAX_CODE_LEN`, `MAX_RUN`), a pasted hostile code is rejected instead of freezing the app, and decoded progress is capped at each door's question count.
- Door question lists are cached for at most 3 doors instead of all 7 forever.
- The service worker registration is gone from the source (no more manual patch of the built bundle); `sw.js` still clears old caches.
- `package.json` has a real `build` script, esbuild moved to devDependencies, project renamed.

Question data: 137 hadith answer notes said `رواه <narrator> رضي الله عنه` for female narrators (128 of them عائشة); they now read `روته <narrator> رضي الله عنها`.

## APK
Android WebView wrapper, package `com.noor.yaqeen`, loads `assets/` from `https://appassets.androidplatform.net/`. Exposes `Android.exitApp()` to the page.

**Signing key (important for updates):** the APK must be signed with the SAME keystore as versions 1.7, 1.8 and 1.9 (`com.noor.yaqeen`), otherwise Android refuses to install it over an existing copy and every user loses their progress. The keystore and its passwords are kept privately outside this repo and are never committed here. Also raise `versionCode`/`versionName` for each build.

**Building a new APK:** take the current `assets/` folder from this repo, drop it into the Android wrapper project, bump the version, build, and sign with the existing key. This repo ships the web assets only; the Android wrapper project itself is not published here yet.

## Sources
Each question has a source line (Quran text via api.alquran.cloud, sunnah.com, binbaz.org.sa, shamela.ws Al-Bidaya wa'l-Nihaya and Al-Raheeq, uploaded books). No Wikipedia. Questions were checked against the cited pages by script, not by a scholar.

## تحميل اللعبة (Download)

**لتحميل أحدث نسخة من اللعبة (APK) لأندرويد:** افتح صفحة [Releases](../../releases) وحمّل ملف `noor-alyaqeen-v1.8.apk`، ثم ثبّته على هاتفك (قد يطلب منك الهاتف السماح بالتثبيت من مصادر غير معروفة).

**To install the game on Android:** open the [Releases](../../releases) page, download `noor-alyaqeen-v1.8.apk`, and install it (your phone may ask you to allow installs from unknown sources).

## المؤلف (Author)

عبدالله غريب (Abdallah Ghareeb)
