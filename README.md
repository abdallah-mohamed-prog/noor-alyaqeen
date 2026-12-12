# نور اليقين (Noor Al-Yaqeen)

Arabic Islamic quiz, 4,959 sourced questions in 7 doors (Quran, Hadith, Worship, Prophets, Seerah, Caliphs, "what every Muslim must know"). Web assets version 1.11.2.

**Website:** https://abdallah-mohamed-prog.github.io/noor-alyaqeen/ — the app's landing page (install links, chapter list, FAQ, structured data for search engines).
**APKPure:** https://apkpure.com/p/com.noor.yaqeen

## Layout
- `assets/`  Ready-to-ship web app (the APK's assets folder): index.html, init.js, app.js, app.css, sw.js, manifest.webmanifest, data/*.json (questions, one file per door, plus `index.json` and `ids.json`), fonts/, icons.
  - `sw.js` is a cache-first service worker (`nq-v1.11.2-web1`) so the web version works offline. `init.js` registers it for the web and *unregisters* it inside the Android WebView (`window.Android`, `file:`, `; wv)` user agent), so an APK never fights an old cached worker.
  - `index.html` carries a Content-Security-Policy meta tag, a manifest link and an apple-touch-icon; all script is external (`init.js`), no inline script.
- `app/`  Source of the web app that builds `assets/app.js` and `app.css`. React + esbuild. Questions are loaded at runtime from `assets/data/*.json`, which are not in `app/src`.
  - Build: `cd app && npm install && npm run build`. `npm run check` validates the question bank before a build (it runs inside `build`).
  - `app/scripts/gen-ids.mjs` regenerates `assets/data/ids.json`; it is idempotent and keeps ids that already exist.
- `hosted-source/`  Source of the hosted online version (uses the Instinct Files framework, so it will not build standalone). Holds the question source (`data.ts`, `quran.ts`, `extra.ts`).

## Progress and backup (1.11.0 model)
Every question has a stable id (`assets/data/ids.json`: `q000…`, `h000…`, `m000…`, `p000…`, `s000…`, `c000…`, `w000…`). Progress is stored per door in `iq.p2.<door>` as a map from question id to `1` (right) or `2` (wrong), so reordering or editing a door never moves a user's answers to another question.

- **Migration:** on first launch 1.11.0 reads the old positional key `iq.p-<door>.v1`, maps each position to the current id, writes `iq.p2.<door>`, and keeps the old key untouched. If anything about the mapping is wrong the old key is still there, so no user loses progress by upgrading.
- **Shields** are append-only records `{m,d}` in `iq.sh.<door>`; a milestone shield is never taken back once earned.
- **Backup codes** are now `NQ3.<version>.<door:base64;…>.<checksum>`, packing two bits per question (1737 characters for a full Quran door instead of several thousand). Codes saved earlier as `NQ1.…` or `NQ2.…` are still accepted. Restore asks for confirmation, applies through one function, and reports how many questions and doors were restored.
- Corrupt stored data never crashes the app: the bad value is moved to `<key>.bak` and the door starts empty. A failed write shows a message instead of silently dropping progress.

## Fixes in 1.11.0

From the code review:
- Stable question ids plus the migration above (progress survives data edits and reordering).
- Shorter, checksummed backup format with legacy NQ1/NQ2 support and a confirmation step.
- `lsGet/lsSet` helpers validate every stored JSON read; a corrupt or hostile value cannot break the app.
- Back button handling through `pushState`/`popstate`, so leaving a door or a round behaves like a real screen.
- Door rows are validated on load (`isItem`); a broken row is reported as a data problem instead of half-rendering.
- Busy/error state is cleared when leaving a screen, so a failed load no longer blocks the next door.
- Answer option keys are unique per question and option (`k-oi-o`), fixing a stale highlight when the same text repeats.
- Quranic text in questions is rendered in the Amiri Quran font (embedded, OFL) inside a `.qz-ayah` span, in the Uthmani script.
- CSS uses `inset-inline-*`/`margin-inline`/`padding-inline-start` with `left`/`right` fallbacks, so old WebViews still lay out correctly.
- `index.html` has a CSP, a web manifest, an apple-touch-icon and no inline script; `sw.js` makes the web version work offline.

Question data (from the same review, each item checked against the cited source before changing it):
- Two distractors in "ما الغاية من الخلق؟" carried invented Quranic clauses ("وما خلقت الجن والإنس إلا للأكل والنوم"، "… إلا للراحة"، "… إلا ليعمر الأرض"); removed. The authentic verse stays in the answer (الذاريات: 56).
- "بماذا يكون جهاد الشيطان؟": «بالاستعاذة به» → «بالاستعاذة بالله» (the pronoun had no referent).
- "متى يجب قضاء رمضان؟": removed «دون إثم» from a distractor that stated a ruling the book does not make.
- A question that referred to «هذه الصفحة» became «ما علاقة توحيد الربوبية بتوحيد الألوهية؟»; «ما الآية الأخرى…» became «أي الآيات التالية…».
- "ماذا قال موسى لقومه؟": three distractors were all cited as (يونس: 84); corrected to (غافر: 38), (هود: 50) and (المائدة: 24), and one distractor that could also be read as correct was replaced.
- Removed reader-facing references to the book/lesson from 30 question texts («بحسب المصدر»، «كما ذكر المصدر»، «في ختام الدرس»، «في أول الدرس»…). The source line under each question stays.
- Removed the repeated «هذا ما يقرره الكتاب المقرر في العقيدة» opener from explanations, keeping an explanation for every question.

Still open: a few «بحسب الآية» questions need their distractors' verse citations checked one by one; that pass is not finished.

Fixes carried over from 1.10.0:
- `answer()` updates score, wrong list and progress from current state (a ref), so a fast answer can never overwrite saved progress.
- `App` has an `ErrorBoundary`; a runtime exception shows a retry screen instead of a blank white page.
- `loadDoor` checks the HTTP status and validates rows; a request token stops a late response applying to another door.
- `data/index.json` errors are reported as a data problem, not "check your connection".
- Empty rounds are handled; backup parsing is bounded (`MAX_CODE_LEN`, `MAX_RUN`).
- Door question lists are cached for at most 3 doors.
- 137 hadith answer notes said `رواه <narrator> رضي الله عنه` for female narrators (128 of them عائشة); they now read `روته <narrator> رضي الله عنها`.

## APK
Android WebView wrapper, package `com.noor.yaqeen`, loads `assets/` from `https://appassets.androidplatform.net/`. Exposes `Android.exitApp()` to the page.

**Signing key (important for updates):** the APK must be signed with the SAME keystore as versions 1.7, 1.8, 1.9 and 1.10 (`com.noor.yaqeen`), otherwise Android refuses to install it over an existing copy and every user loses their progress. The keystore and its passwords are kept privately outside this repo and are never committed here. Also raise `versionCode`/`versionName` for each build (this release is `versionName 1.11.2`).

**Download:** the signed APK for each version is attached to its GitHub release under **Assets** (for example `noor-alyaqeen-v1.11.2.apk`, `versionCode 14`). The signing key and keystore are never published here.

**Building a new APK:** take the current `assets/` folder from this repo, drop it into the Android wrapper project, bump the version, build, and sign with the existing key. The Android wrapper project itself is not published here yet.

## Sources
Each question has a source line (Quran text via api.alquran.cloud, sunnah.com, binbaz.org.sa, shamela.ws Al-Bidaya wa'l-Nihaya and Al-Raheeq, uploaded books). No Wikipedia. Questions were checked against the cited pages by script, not by a scholar.

What was checked in 1.11.0, and what was not:
- A script compared every option that carries Quranic diacritics (1,718 options) with the Uthmani mushaf text, and every option with a `(سورة: آية)` citation (457 options) with that verse. The comparison caught one invented-verse question only after review, because its invented clauses were written without diacritics; that question and three citations pointing at the wrong verse were fixed (see the 1.11.0 list above).
- The structural validator (`npm run check`) passes on all 4,959 questions: no empty fields, no duplicate distractors, no distractor that repeats the answer, no banned reader-facing phrasing, no duplicate questions.
- Not done: a human or scholar pass over the whole bank, and a per-question reading of the verse citations in the «بحسب الآية» questions. The script comparison is not a substitute for either, and the author makes no claim that the bank has been verified end to end.

## License and privacy
- Code: MIT, see [LICENSE](LICENSE). The question bank and explanations are the author's work and are not relicensed by MIT; Quran and hadith quotations are not owned by anyone, and the Amiri Quran font is under the SIL Open Font License (see `assets/fonts/OFL.txt`).
- Privacy: [PRIVACY.md](PRIVACY.md) (Arabic and English). No account, no ads, no analytics, no tracking; progress stays on the device.

## تحميل اللعبة (Download)

**الكود المصدري:** أحدث إصدار في صفحة [Releases](../../releases).

**تحميل الـ APK:** الملف الموقّع موجود في قسم **Assets** داخل صفحة الإصدار (مثلًا `noor-alyaqeen-v1.11.2.apk`). المستودع لا يحتوي على مفتاح التوقيع ولا على الـ keystore.

**لتثبيت اللعبة على أندرويد:** يُبنى الـ APK من مجلد `assets/` في هذا المستودع ويُوقّع بالمفتاح الأصلي نفسه (`com.noor.yaqeen`)، ثم يُثبَّت على الهاتف (قد يطلب الهاتف السماح بالتثبيت من مصادر غير معروفة).

**Source:** the latest release is on the [Releases](../../releases) page.

**APK:** the signed APK is attached to the release under **Assets**. The repository never contains the signing key or the keystore.

## المؤلف (Author)

عبدالله غريب (Abdallah Ghareeb)
