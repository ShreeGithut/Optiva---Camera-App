# OPTIVA Camera

Flutter starter repository for the OPTIVA luxury camera app on iOS and Android.

## Included
- Premium dark UI shell and OPTIVA branding asset slot
- Live camera preview via Flutter `camera`
- Photo capture saved in app documents under `OPTIVA/`
- Video recording saved in app documents under `OPTIVA/`
- Front/rear camera switching
- Timestamp Studio with date/time toggles, date formats, 12/24-hour time, font size, text color and background opacity
- Local persistence for timestamp preferences

## Run
Install Flutter stable, Xcode (for iOS builds on macOS) and Android Studio/SDK.

```bash
flutter doctor
flutter pub get
flutter run
```

## iOS permissions
Add to `ios/Runner/Info.plist`:

```xml
<key>NSCameraUsageDescription</key>
<string>OPTIVA uses the camera to capture photos and videos.</string>
<key>NSMicrophoneUsageDescription</key>
<string>OPTIVA uses the microphone to record video audio.</string>
```

## Android permissions
Verify the merged Android manifest includes:

```xml
<uses-permission android:name="android.permission.CAMERA" />
<uses-permission android:name="android.permission.RECORD_AUDIO" />
```

## Important status
This is a runnable starter codebase, not a finished production camera app. Timestamp settings currently affect the viewfinder overlay; they are not yet permanently composited into exported photos or videos. Advanced manual controls, RAW, device-specific lens discovery, permanent watermark rendering, gallery, editing, interruption recovery, signing and physical-device testing remain follow-up work.

Camera capabilities vary by device. The app must expose only features supported by the current hardware and operating system.
