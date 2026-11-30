# CI builds with GitHub Actions

The workflow at `.github/workflows/build.yml` builds both mobile clients on GitHub and uploads the
results as workflow artifacts. Nothing is built locally.

## Triggers

- **Manual:** GitHub repo → **Actions** → **Build Android and iOS apps** → **Run workflow**.
  Choose `both`, `android`, or `ios` in the **Platform to build** selector.
- **Automatic:** pushes to `main` that touch `android/`, `ios_app/`, or the workflow itself
- **Pull requests:** same paths, so PRs get build artifacts too

There are two jobs:

| Job | Runner | Result artifact |
| --- | --- | --- |
| `android` | `ubuntu-latest` | `android-app` — debug APK, unsigned release APK and unsigned AAB |
| `ios` | `macos-latest` | `ios-app-unsigned` — simulator build packaged as an unsigned IPA |

Artifacts are retained for 14 days. Download them from the workflow run page.

## Repository configuration

Go to **Settings → Secrets and variables → Actions**.

### Variables (optional)

| Name | Example | Purpose |
| --- | --- | --- |
| `API_BASE_URL` | `https://api.example.com/v1` | Injected into the Android `BuildConfig` and the Flutter `--dart-define`. Defaults to `https://api.example.com/v1` if unset. |

### Secrets (optional)

| Name | Format | Purpose |
| --- | --- | --- |
| `GOOGLE_SERVICES_JSON` | Base64 of `android/app/google-services.json`, or the raw JSON | Real Firebase config for Android. If unset, the checked-in example file is copied so the build still succeeds, but Firebase sign-in will not work. |
| `GOOGLE_SERVICE_INFO_PLIST` | Base64 of `GoogleService-Info.plist` | Real Firebase config for iOS. If unset, the IPA builds without Firebase configuration. |

To base64-encode a file locally:

```powershell
# Windows PowerShell
[Convert]::ToBase64String([IO.File]::ReadAllBytes('path\to\google-services.json'))
```

```bash
# macOS / Linux
base64 -i path/to/GoogleService-Info.plist
```

Never commit the decoded files. They are covered by `.gitignore`.

## What the workflow does

Because this repository intentionally ships source only:

- **Android:** installs JDK 17, Android SDK Platform 35 and Build Tools 35.0.0, downloads Gradle
  8.11.1, generates `gradlew` + `gradle-wrapper.jar`, then runs `assembleDebug assembleRelease bundleRelease`.
- **iOS:** installs Flutter, runs `flutter create --platforms=ios .` once to generate the missing
  Xcode project/storyboards, runs `pod install`, builds the simulator target with
  `--debug --simulator --no-codesign` (Flutter simulators support only debug builds), then zips
  `Runner.app` into an unsigned IPA.

## Signing and distribution

These builds are **unsigned**:

- The Android debug APK installs on a device/emulator with debugging enabled. The release APK is unsigned.
- The iOS artifact is built for the iOS Simulator and is not installable on a real iPhone; it exists to verify compilation and provide a downloadable build.

For store distribution, add signing:

- **Android:** create a keystore, add `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`,
  `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD` secrets, and add a `signingConfigs` block to
  `android/app/build.gradle.kts`. Then use `bundleRelease` to produce an upload AAB.
- **iOS:** add `APPLE_CERTIFICATE_BASE64`, `APPLE_CERTIFICATE_PASSWORD`,
  `APPLE_PROVISIONING_PROFILE_BASE64` secrets, import them in the macOS job with
  `fastlane match` or `security import`, and replace `--no-codesign` with a signed
  `flutter build ipa --export-options-plist ...`.

The unsigned artifacts are still useful for verifying that both codebases compile in CI.

## Cost note

Public repositories get free GitHub-hosted macOS minutes; private repositories require a paid
GitHub plan for macOS runners. The iOS job is the only one that needs macOS.
