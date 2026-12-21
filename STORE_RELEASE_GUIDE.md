# NagaRide — App Store, Google Play & PWA Release Guide

## 1. Architecture Overview
- **Frontend & PWA**: React + TypeScript + Vite (`client/dist`), installable offline-first PWA (`manifest.webmanifest` + `sw.js`).
- **Native Mobile (iOS & Android)**: Capacitor (`ph.nagaride.app`) with `@capacitor/geolocation`, `@capacitor/network`, `@capacitor/haptics`, `@capacitor/status-bar`, `@capacitor/splash-screen`.
- **Backend & Real-Time**: Node.js + Express + SQLite (`node:sqlite`) + WebSocket (`ws`) in `server/`.

## 2. Google Play Store (Android `.aab`)
1. Build web bundle & sync native project:
   ```bash
   npm run cap:sync
   ```
2. Open in Android Studio or build release AAB via Gradle:
   ```bash
   cd client/android
   ./gradlew bundleRelease
   ```
3. Output `.aab` will be at `client/android/app/build/outputs/bundle/release/app-release.aab`.
4. Ensure `ACCESS_FINE_LOCATION` and `ACCESS_COARSE_LOCATION` are present in `android/app/src/main/AndroidManifest.xml`.

## 3. Apple App Store (iOS `.ipa`)
1. On macOS with Xcode installed:
   ```bash
   npm run cap:sync
   npx --prefix client cap open ios
   ```
2. In `ios/App/App/Info.plist`, ensure:
   - `NSLocationWhenInUseUsageDescription`: *"NagaRide uses your GPS location to track nearby jeepneys, tricycles, and traffic in Naga City."*
3. Select **Any iOS Device (arm64)** → **Product → Archive** → **Distribute App → App Store Connect**.

## 4. Environment Variables (Optional AI Upgrade)
- `PORT=4000`
- `OPENAI_API_KEY=...` (optional: upgrades the built-in NagaRide AI Copilot to GPT-4o-mini)
