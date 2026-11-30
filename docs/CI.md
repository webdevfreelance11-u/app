# CI builds with GitHub Actions

The workflow at `.github/workflows/build.yml` builds both mobile clients on GitHub and uploads the
results as workflow artifacts. Nothing is built locally.

## Triggers

- **Manual:** GitHub repo → **Actions** → **Build Android and iOS apps** → **Run workflow**.
  Choose `both`, `android`, `ios`, or `ios-signed` in the **Platform to build** selector.
- **Automatic:** pushes to `main` that touch `android/`, `ios_app/`, or the workflow itself
- **Pull requests:** same paths, so PRs get build artifacts too

There are two jobs:

| Job | Runner | Result artifact |
| --- | --- | --- |
| `android` | `ubuntu-latest` | `android-app` — debug APK, unsigned release APK and unsigned AAB |
| `ios` | `macos-latest` | `ios-app-unsigned` — simulator build packaged as an unsigned IPA |
| `ios-signed` | `macos-latest` | `ios-app-signed` — signed Ad Hoc IPA that installs on your iPhone |

Artifacts are retained for 14 days. Download them from the workflow run page.

## Repository configuration

Go to **Settings → Secrets and variables → Actions**.

### Variables (optional)

| Name | Example | Purpose |
| --- | --- | --- |
| `API_BASE_URL` | `https://api.example.com/v1` | Injected into the Android `BuildConfig` and the Flutter `--dart-define`. Defaults to `https://api.example.com/v1` if unset. |
| `IOS_BUNDLE_ID` | `com.socialmediaseo.app` | Bundle identifier for the signed IPA. Must exactly match the App ID used by your provisioning profile. |

### Secrets (optional)

| Name | Format | Purpose |
| --- | --- | --- |
| `GOOGLE_SERVICES_JSON` | Base64 of `android/app/google-services.json`, or the raw JSON | Real Firebase config for Android. If unset, the checked-in example file is copied so the build still succeeds, but Firebase sign-in will not work. |
| `GOOGLE_SERVICE_INFO_PLIST` | Base64 of `GoogleService-Info.plist` | Real Firebase config for iOS. If unset, the IPA builds without Firebase configuration. |
| `IOS_CERTIFICATE_BASE64` | Base64 of an Apple Distribution `.p12` | **Required for `ios-signed`.** Certificate used to sign the IPA. |
| `IOS_CERTIFICATE_PASSWORD` | Password of the `.p12` | **Required for `ios-signed`.** |
| `IOS_PROVISIONING_PROFILE_BASE64` | Base64 of an Ad Hoc `.mobileprovision` | **Required for `ios-signed`.** Must include your iPhone's UDID and match `IOS_BUNDLE_ID`. |
| `IOS_SIGNING_TEAM_ID` | `ABCDE12345` | **Required for `ios-signed`.** Your Apple Developer Team ID. |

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

### Installable iOS IPA (Ad Hoc)

The `ios-signed` manual build produces a **single signed `.ipa`** that can be installed on your
iPhone through the Apple Devices app / Finder, or via TestFlight-style distribution. It requires
a paid Apple Developer Program membership.

One-time setup:

1. Find your iPhone's **Device ID (UDID)** in Settings → Privacy & Security → Analytics & Improvements →
   Analytics Data, or by connecting the phone to Xcode / Apple Devices.
2. In Apple Developer → **Certificates, Identifiers & Profiles**:
   - Create an **App ID** matching `IOS_BUNDLE_ID` (default `com.socialmediaseo.app`).
   - Create an **Apple Distribution** certificate and export it as a `.p12` with a password.
   - Create an **Ad Hoc** provisioning profile for that App ID, including your iPhone UDID, and
     download the `.mobileprovision` file.
3. Note your **Team ID** from Apple Developer → Membership.
4. Base64-encode the `.p12` and `.mobileprovision` and add these repository secrets:
   - `IOS_CERTIFICATE_BASE64`
   - `IOS_CERTIFICATE_PASSWORD`
   - `IOS_PROVISIONING_PROFILE_BASE64`
   - `IOS_SIGNING_TEAM_ID`
5. Add `IOS_BUNDLE_ID` as a repository variable if you used something other than
   `com.socialmediaseo.app`.
6. Run the workflow manually, choose **ios-signed**, and download the `ios-app-signed` artifact.

Base64 encoding:

```powershell
# Windows PowerShell
[Convert]::ToBase64String([IO.File]::ReadAllBytes('certificate.p12'))
[Convert]::ToBase64String([IO.File]::ReadAllBytes('profile.mobileprovision'))
```

```bash
# macOS / Linux
base64 -i certificate.p12
base64 -i profile.mobileprovision
```

The `.ipa` must be installed on a device whose UDID is in the provisioning profile. To add another
iPhone later, regenerate the profile with its UDID and replace the secret.

### Unsigned builds

- The Android debug APK installs on a device/emulator with debugging enabled. The release APK is unsigned.
- The `ios` artifact is built for the iOS Simulator and is not installable on a real iPhone; it exists to verify compilation and provide a downloadable build.
- For Android store distribution, add a `signingConfigs` block to `android/app/build.gradle.kts` and
  use `bundleRelease` to produce an upload AAB.

The unsigned artifacts are still useful for verifying that both codebases compile in CI.

## Cost note

Public repositories get free GitHub-hosted macOS minutes; private repositories require a paid
GitHub plan for macOS runners. The iOS job is the only one that needs macOS.
