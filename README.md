# Offline Inspection Lite

A small, offline-first React Native (Expo SDK 53) inspection checklist app you can run, restyle and build on. All data stays on the device; the app makes no network calls.

> Status: v1.0.0 source. Sample jobs, questions and locations are **synthetic** (fictitious). Replace them with your own.

## What it does

Three screens:

1. **Jobs** – list of inspection jobs with a status badge (`Not started`, `Passed`, `Needs attention`) and a "Reset demo data" action with an in-app confirmation.
2. **Checklist** – one Pass/Fail choice per question and an optional note. Saving is blocked until every question is answered (missing items are highlighted).
3. **Result** – saved status, per-question Pass/Fail, note, timestamp, and an Edit button.

Behavior worth knowing:

- Any **Fail** is a valid, saved result with status `Needs attention`; all **Pass** gives `Passed`.
- One record per job, stored locally with AsyncStorage (`oil:v1:result:<jobId>`). Jobs are independent.
- A failed write shows a retryable error and keeps the previous result.
- Corrupt or partial stored records are treated as "Not started" instead of crashing.
- Reset only deletes this app's keys, and only after you confirm.

## Quick start

Requires Node 20 and npm.

```bash
npm ci
npm run typecheck
npm test
npm run lint
npm run web        # browser preview
```

Serve the static web demo from a server root:

```bash
# source project:        npm run export:web && cd dist && python3 -m http.server 8080
# unzipped demo-web.zip: cd <unzipped-folder> && python3 -m http.server 8080
# then open http://localhost:8080/
```

Opening `index.html` from disk or hosting it under a sub-path shows a blank page (absolute `/_expo/...` paths). Details: [docs/SETUP.md](docs/SETUP.md).

`npm audit` reports no critical or high advisories for this lockfile; remaining low/moderate findings are build/test tooling (see the audit section of [docs/SETUP.md](docs/SETUP.md)). That guide also covers Android builds and signing, bundling JavaScript for offline use, and customization.

## Customize

- Jobs and questions: `src/data/jobs.ts`. Keep job and question ids stable once data exists on devices.
- UI: `src/screens/`. State and navigation: `src/App.tsx`. Persistence: `src/storage.ts`. Rules: `src/validation.ts`.
- App name, version and application ids: `app.json`. The template id is `com.prayasit.offlineinspectionlite` (Android application ID and iOS bundle identifier). **Change it to your own id before publishing your own app.**
- Original icon, Android adaptive icon and splash artwork are in `assets/` (regenerate with `python3 scripts/generate-assets.py`; no dependencies). Replace them with your own branding.

## Project layout

```
src/            app code (a11y.tsx = live-region/announce helper) (App.tsx, screens/, storage.ts, validation.ts, data/jobs.ts)
__tests__/      Jest + Testing Library tests (validation, storage, UI flow)
docs/SETUP.md   setup and build guide
```

## Verification status (what was and was not checked)

Verified for this SDK 53 source on the maintainer's Mac: a clean `npm ci` followed by TypeScript (`tsc --noEmit`), Jest (37 tests), ESLint and `expo install --check`, plus a fresh Expo web export (`expo export --platform web`) served from a server root. An automated Chrome run (fresh profile) covered the web demo: incomplete save blocked, save and reload with the exact result retained, and the second job unaffected.

**iOS:** the Release configuration (JavaScript embedded) was built for and run on the **iPhone 17 Simulator, iOS 26.5**; the walkthrough covered validation, save and reopen. No physical iPhone was tested, the iOS network-off state was not measured and VoiceOver speech was not heard. Autolinking of nested Expo modules and an Xcode 26 `fmt` build fix on iOS are handled by the config plugins `plugins/withAutolinkingSearchPaths.js` and `plugins/withIosPodfileFixes.js`.

**Android (physical device):** a signed, non-debuggable Release APK of this SDK 53 project (JavaScript embedded) was update-installed on one physical Android 15 phone. With the phone in an offline state (Wi-Fi off, no SIM, no active default network) it launched to the jobs list, blocked an incomplete save, saved a synthetic Fail result, and after force-stop and reopen the exact saved result and per-job state were still present. The APK was signed with a private QA key that is **not** included. Only that one device was tested. **Required manual step:** after `expo prebuild --platform android`, the generated `android/settings.gradle` must have its `expoAutolinking.useExpoModules(...)` line replaced with the SDK 53 stanza in `docs/SETUP.md`; the bundled `plugins/withAutolinkingSearchPaths.js` still emits an SDK 52 style call that SDK 53 does not accept. TalkBack and VoiceOver speech were not listened to; labels, roles and live regions are covered by unit tests only.

**Accessibility and layout:** checklist choices have labels, roles and selected state inside a labelled radio group; validation errors and the "Inspection saved." confirmation are in a polite live region (Android) and announced with `AccessibilityInfo.announceForAccessibility` (iOS); headers and bottom actions use `react-native-safe-area-context` insets.

**Job loading:** the job list reads one stored record per job and renders in a `ScrollView`. With the two sample jobs loading was not measured. If you add many jobs, switch to `AsyncStorage.multiGet` and `FlatList` and measure.

Media shipped alongside this ZIP in the listing's `media/` folder: `android-jobs.png`, `android-checklist.png` and `android-saved-result.png` are screenshots from the Android device run above (`android-demo.mp4` shows the app-only Release walkthrough on the tested Android device); `ios-jobs.png`, `ios-checklist.png`, `ios-saved-result.png` and `ios-simulator-demo.mp4` come from the iPhone 17 Simulator, iOS 26.5 Release walkthrough; `web-preview.png` is a capture of the web demo.

## Support

support.prayasit@gmail.com

## License

See `LICENSE.txt` and `THIRD_PARTY_NOTICES.md`. Copyright holder: Prayas IT Consulting Services.
