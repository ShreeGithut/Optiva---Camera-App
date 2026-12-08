# OPTIVA Camera — Android APK starter

Flutter starter repository for **OPTIVA**, an Android-focused camera app.

## Included in this starter

- Premium dark UI shell and OPTIVA branding asset
- Live camera preview
- Photo capture saved in the app's private `OPTIVA/` folder
- Video recording saved in the app's private `OPTIVA/` folder
- Front/rear camera switching
- Timestamp Studio settings: date/time visibility, date format, 12/24-hour clock,
  text size, text color and background opacity
- Local persistence for timestamp preferences
- GitHub Actions workflow at `.github/workflows/main.yml` to build a release APK

## Build an APK with GitHub Actions

1. Create a GitHub repository and upload/push the contents of this folder.
2. Make sure the default branch is `main` (or `master`).
3. Open the repository's **Actions** tab.
4. Run **OPTIVA Android APK**, or push a commit to `main`.
5. Open the completed workflow run and download the artifact named
   `optiva-android-release-apk`.

The APK is produced at:

```text
build/app/outputs/flutter-apk/app-release.apk
```

The workflow generates the Android platform scaffold with `flutter create`,
adds camera and microphone permissions, then builds the release APK.

## Build locally

Install Flutter stable and the Android SDK, then run:

```bash
flutter create --platforms=android --project-name optiva_camera .
flutter pub get
flutter build apk --release
```

## Current implementation status

This is a starter codebase, not a finished production camera app. Timestamp
settings currently appear as a viewfinder overlay; they are **not yet permanently
burned into saved photos or videos**. Advanced manual controls, RAW capture,
device-specific lens discovery, a gallery, editing, permanent timestamp rendering,
release signing and physical-device testing remain follow-up work.

Camera capabilities vary by Android device. The app should expose only features
supported by the current hardware and Android version.
