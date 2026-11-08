# Setup guide

## Prerequisites

- Node.js 20 and npm (the SDK 53 checks were run with Node v20.20.2).
- For Android builds: JDK 17 or 21, Android Studio / Android SDK (the platform and build-tools versions Expo SDK 53 prebuild requests), and a device or emulator with USB debugging. Expo SDK 53 / React Native 0.79 generates a project that uses Gradle 8.13; keep the Android Gradle plugin the generated project selects. The first Android build needs network access to download the Gradle 8.13 distribution and the React Native 0.79 Maven artifacts; if you use a project-local Gradle home, point `GRADLE_USER_HOME` at it.
- iOS builds need macOS with full Xcode and CocoaPods. See "iOS setup" below.

## Install and check

```bash
npm ci
npm run typecheck     # tsc --noEmit
npm test              # jest --ci (add -- --no-watchman if Watchman is unavailable)
npm run lint          # eslint . --max-warnings=0
npm run doctor        # expo install --check
```

Use `npm ci` so the committed `package-lock.json` is honored. Do not change Expo/React Native versions casually; SDK 53 pins matching versions.

## Run in the browser (preview)

```bash
npm run web            # dev server
```

To view the exported demo or the unzipped `demo-web.zip`:

```bash
# From the source project:
npm run export:web                      # writes dist/
cd dist && python3 -m http.server 8080  # or: npx serve dist

# From the unzipped demo-web.zip (index.html is at the folder root):
cd <unzipped-folder> && python3 -m http.server 8080

# Then open http://localhost:8080/ (the folder must be the server root)
```

The exported `index.html` references `/_expo/...` and `/favicon.ico` with absolute paths, so serve the folder from the root of a web server. Opening `index.html` as a `file://` page or hosting it under a sub-path such as `/demo/` loads nothing, because those absolute URLs no longer resolve. The shipped `demo-web.zip` was exercised in Chrome from a server root (incomplete save blocked, save, reload, exact result retained).

Web storage is the browser's local storage for the origin; clearing site data clears results.

## Build an Android app with the JavaScript bundled (works offline)

```bash
npx expo prebuild --platform android      # generates android/ (git-ignored)
# REQUIRED on SDK 53: fix android/settings.gradle (see "SDK 53 autolinking fix" below)
cd android
./gradlew assembleRelease -PreactNativeArchitectures=arm64-v8a   # needs the signing properties below
apksigner verify --verbose --print-certs app/build/outputs/apk/release/app-release.apk   # confirm it is signed with YOUR key
adb install -r app/build/outputs/apk/release/app-release.apk
```

### SDK 53 autolinking fix (required after every Android prebuild)

`plugins/withAutolinkingSearchPaths.js` rewrites the generated line to `expoAutolinking.useExpoModules(searchPaths: [...])`. Expo SDK 53's Gradle autolinking takes no arguments (`searchPaths` is a property), so that line is not valid there. After `npx expo prebuild --platform android` (and again after any `--clean`), open `android/settings.gradle` and replace the single `expoAutolinking.useExpoModules(...)` line with exactly this stanza:

```groovy
expoAutolinking.searchPaths = [
  new File(rootDir.parentFile, 'node_modules').absolutePath,
  new File(rootDir.parentFile, 'node_modules/expo/node_modules').absolutePath
]
expoAutolinking.useExpoModules()
```

This is the form the maintainer's verified Android Release build used. Keep the edit to `android/` only; the generated folder is git-ignored and is not part of this source archive. Without both search paths the app crashes at launch ("Cannot find native module 'ExpoAsset'").

Notes:

- A release build embeds the JS bundle (`assets/index.android.bundle`), so no Metro server or network is needed.
- **Signing is yours to provide.** The config plugin `plugins/withReleaseSigning.js` removes the template's debug-signing fallback. Release builds fail with a clear message unless you set `OIL_RELEASE_STORE_FILE`, `OIL_RELEASE_STORE_PASSWORD`, `OIL_RELEASE_KEY_ALIAS` and `OIL_RELEASE_KEY_PASSWORD` as Gradle properties (for example in `~/.gradle/gradle.properties`, or the directory passed with `--gradle-user-home`) or `-P` arguments. Create your own keystore (`keytool -genkeypair -v -keystore my-release.keystore -alias my-key -keyalg RSA -keysize 2048 -validity 10000`), keep it and its passwords out of source control, and back it up. The maintainer's QA key is private and not included; you always sign with your own key.
- Before publishing set your own `android.package` / `ios.bundleIdentifier` in `app.json` (the template id is `com.prayasit.offlineinspectionlite`) and replace the original icon, adaptive icon and splash in `assets/` (`python3 scripts/generate-assets.py` regenerates the originals).
- The generated project targets the API level that Expo SDK 53 defaults to. Google Play currently requires a newer target for new apps and updates; raise it (for example with `expo-build-properties`' `android.targetSdkVersion`) and re-test before submitting. Run the offline checklist below on your own device before relying on a build.
- The app is light-only by design. `userInterfaceStyle` is set to `light`; `expo prebuild` may print a harmless note that Android needs `expo-system-ui` for that key.
- If a previous build with a different application id is installed, the template id installs alongside it and does not touch its data.
- The generated Android manifest keeps the `INTERNET` permission (React Native debug builds and Metro need it); the app itself makes no network calls. `app.json` blocks `SYSTEM_ALERT_WINDOW`, `READ/WRITE_EXTERNAL_STORAGE` and `VIBRATE`, and sets `allowBackup` to false so saved inspections are not eligible for Android cloud backup. Saved data is stored unencrypted in AsyncStorage; add encryption if you store sensitive information. If you want a strictly offline release build, also block `android.permission.INTERNET` and test a debug build separately.
- Expo autolinking scans parent `node_modules` folders by default, and `npm ci` nests `expo-asset`, `expo-constants`, `expo-file-system`, `expo-font` and `expo-keep-awake` under `node_modules/expo/node_modules`; hence the two search paths in the stanza above. Do not hand-edit anything else in the generated `android/` folder; re-run `npx expo prebuild --platform android --clean` and re-apply the stanza. The iOS equivalent is `plugins/withIosPodfileFixes.js`, which adds the same search paths to the generated Podfile and builds the `fmt` pod with C++17 (required by Xcode 26). If you move this project into a monorepo, add your workspace root `node_modules` to the search paths.

## iOS setup

iOS setup instructions are included. For iOS setup help, contact support.prayasit@gmail.com.

```bash
npx expo prebuild --platform ios          # generates ios/ (git-ignored); runs pod install
cd ios && xcodebuild -workspace OfflineInspectionLite.xcworkspace -scheme OfflineInspectionLite \
  -configuration Release -sdk iphonesimulator -destination 'generic/platform=iOS Simulator' \
  ARCHS=arm64 ONLY_ACTIVE_ARCH=YES CODE_SIGNING_ALLOWED=NO build
```

Install the built `.app` into a booted Simulator with `xcrun simctl install booted <path>.app` and launch it with `xcrun simctl launch booted <your bundle id>`. For a physical iPhone, open the workspace in Xcode, choose your own signing team, enable Developer Mode on the phone and run the Release configuration (JavaScript is embedded). Apple accounts, certificates and provisioning are yours; none are included. On the maintainer's Mac the Release build was run on the iPhone 17 Simulator, iOS 26.5 and walked through validation, save and reopen; no physical iPhone was tested.

## Offline test checklist (run on your device)

1. Install the release build and open it; two jobs show `Not started`.
2. Turn off Wi-Fi and mobile data (or enable airplane mode).
3. Open "Equipment Walkthrough", tap Save with nothing selected: the error "Answer all required items before saving." appears and nothing is stored.
4. Choose Pass/Fail for every item (include at least one Fail) and Save: the result shows `Status: Needs attention`.
5. Force-stop the app and reopen it (still offline): the job shows `Needs attention`; opening it shows the saved answers. The other job is still `Not started`.
6. Restore connectivity.
7. Try "Reset demo data": a confirmation appears; Cancel keeps data, Confirm clears it.

## Customizing the data

Edit `src/data/jobs.ts`. Each job has `id`, `title`, `location` and `questions` (`id`, `text`). Stored results are keyed by job id and answers by question id, so renaming ids orphans previously saved data.

## Troubleshooting

- Jest error "AsyncStorage is null": make sure `jest.setup.js` is listed in `jest.setupFiles` in `package.json` (it is by default).
- Stale Metro cache: `npx expo start --clear`.
- Jest fails with a Watchman error in a restricted environment: run `npm test -- --no-watchman`.

## Dependency audit

Results for the SDK 53 lockfile as shipped (`npm audit --json` and `npm audit --omit=dev --json`, both exit 1 because findings exist): `npm audit` reports 31 advisories (8 low, 23 moderate, 0 high, 0 critical); `npm audit --omit=dev` reports 16 (1 low, 15 moderate, 0 high, 0 critical). `expo install --check` reports dependencies up to date.

The earlier Expo SDK 52 baseline had one critical `tar` advisory (6.2.1, via `@expo/cli`) that no compatible fix cleared. With SDK 53 the lockfile resolves `tar` 7.5.22 through `@expo/cli` 0.24.24, and `tar` no longer appears in the audit.

Remaining findings are all low or moderate and sit in the developer toolchain: the Expo CLI/config-plugin chain, Metro config, `glob`/`minimatch` (denial-of-service advisories on untrusted patterns), `uuid` via `xcode`, `deepmerge`, and ESLint/Jest tooling. They are reached through build-time and test-time paths, not from app code, and the app makes no network calls. Buyer impact is limited to developer-machine build time; the `npm audit --omit=dev` count is higher than zero only because Expo's CLI and config packages are listed as regular dependencies. `package.json` keeps an `overrides` block (`postcss` 8.5.32, `@xmldom/xmldom` 0.8.15, `image-size` 2.1.0). Do not run `npm audit fix --force` (npm's suggested fix is a major Expo upgrade); review the remaining findings against your own policy and re-run the audit when you update dependencies.
