# Android Performance Targets & Release Checklists — EMBERFALL (Fire Fire)

> **Honest Build Environment Note**: The container used during implementation builds and tests the TypeScript/WebGL game bundle (`npm run build`) and syncs it into `android/app/src/main/assets/www`, while **actual APK compilation (`gradle assembleDebug assembleRelease`) requires JDK 17 + Android SDK 35** locally or via `.github/workflows/ci-and-release.yml`.

---

## 1. Android Compatibility & Performance Targets

| Tier / Spec | Low-End Baseline (Target) | Mid-Range Recommended (Target) | Notes & Implementation Hooks |
| --- | --- | --- | --- |
| **Android OS** | Android 7.0 (`minSdk 24`) | Android 11–15 (`targetSdk 35`) | Verified in `android/app/build.gradle.kts`. |
| **RAM** | 3 GB | 6 GB+ | Pooled particles (`InstancedMesh`), procedural textures without giant external PNG atlases. |
| **Frame Rate Target** | **28–30 FPS stable** (`low` preset, `0.75x` render scale, 30 FPS cap) | **55–60 FPS stable** (`balanced`/`high` preset, `1.0x`, 60 FPS cap) | Adjustable live in Settings (`EmberfallEngine.applySettings`). |
| **Cold Load Time** | < 4.5s to interactive Title | < 2.0s to interactive Title | Offline `WebViewAssetLoader` serves bundled assets locally with zero network wait. |
| **Thermal / Battery** | < 12% battery per 20-min match (Battery Saver option) | < 9% battery per 20-min match | Battery Saver caps FPS at 30, disables dynamic shadows, lowers render scale. |
| **Crash-Free Target** | >= 99.5% sessions | >= 99.8% sessions | Safe fallback if WebGL context is lost + `onPause`/`onResume` audio/loop suspension. |

---

## 2. Device Test Matrix (What Is Tested vs. Requires Physical Hardware)

| Scenario | Verified in Automated Container | Requires Physical Android Hardware / Studio |
| --- | --- | --- |
| Pure gameplay rules, safe-zone, armor, zero-P2W (`rules.test.ts`) | YES (`node:test`) | — |
| Authoritative WS match tokens, speed/fire-rate checks (`authoritativeMatch.test.ts`) | YES (`node:test`) | — |
| Live 3D rendering, HUD states, touch overlay, i18n, settings persistence | YES (Headless Chromium Playwright) | Re-verify touch multi-finger drag + gyroscope/IMU feel on hardware |
| `DeviceCompatibilityTest.kt` (low storage, minSdk, lifecycle safety) | Code written; runs in GitHub CI | Run `./gradlew testDebugUnitTest` locally or in CI |
| GPU thermal throttling, WebView hardware acceleration on Mali/Adreno, call interruption, notched cutouts | **NOT RUN IN CONTAINER** | Must test on physical low-end (3GB Mali/Adreno) + mid-range Android devices |

---

## 3. Release Readiness Checklists

### A. Pre-Release Engineering & Functional QA
- [ ] `npm run lint` passes with zero TypeScript errors.
- [ ] `npm test` passes (`rules.test.ts` + `authoritativeMatch.test.ts`).
- [ ] `npm run build && npm run sync:android` succeeds with fresh `android/app/src/main/assets/www/`.
- [ ] `cd android && ./gradlew testDebugUnitTest assembleDebug assembleRelease` succeeds cleanly.
- [ ] Tested incoming phone call interruption, home-button backgrounding, screen rotation lock (`landscape`), and low-storage alert (< 80 MB free).
- [ ] Verified airplane-mode (100% offline) launch of Tutorial, Solo, Duo, and Squad matches.
- [ ] Verified voice chat microphone prompt only appears if user enables Voice Chat Opt-In.

### B. Android Release Signing & Security Checklist
- [ ] Release keystore generated offline (`keytool -genkey -v ...`) and **never committed** to Git.
- [ ] GitHub Secrets configured (`ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`).
- [ ] `SHA256SUMS.txt` generated for every published `.apk` / `.aab` release artifact.
- [ ] Release tag signed & `CHANGELOG.md` updated.

### C. Google Play Store, Data Safety & Legal Readiness Checklist
- [ ] Complete Play App Signing enrollment and upload `.aab` (`bundleRelease`) for Play Store distribution (`.apk` for direct GitHub side-load releases).
- [ ] Complete **Google Play Data Safety Form** accurately reflecting: zero third-party ad SDKs, optional microphone audio only when voice opted in, minimal account/report telemetry if Milestone 2+ online servers are enabled.
- [ ] Complete **IARC Content / Age Rating Questionnaire** (teen/12+ or 16+ depending on mild stylized combat violence + optional chat).
- [ ] Have qualified legal counsel review and host finalized `PRIVACY_POLICY_TEMPLATE.md` and Terms of Service URL.
- [ ] Conduct trademark clearance search for final public game name (**Emberfall** / subtitle) in target markets.
- [ ] Staged rollout plan: Internal Testing -> Closed Beta (50+ real Android devices) -> 5% Production -> 25% -> 100% with crash-rate gate (< 0.5%).

---

## 4. Developer Handoff Guide (Next Team Steps)
1. **Generate a Release Keystore (Once)**:
   ```bash
   keytool -genkey -v -keystore emberfall-release.jks -keyalg RSA -keysize 2048 -validity 10000 -alias emberfall
   base64 -w 0 emberfall-release.jks
   ```
   Store the base64 output and passwords in GitHub Actions Repository Secrets.
2. **Switch Android App from Direct APK to AAB for Play Store**:
   Run `./gradlew bundleRelease` in `android/` to produce `android/app/build/outputs/bundle/release/app-release.aab`.
3. **Wire Hosted Multiplayer Endpoint**:
   Point `VITE_MATCH_WS_URL` / client config to your TLS (`wss://`) authoritative server cluster described in `docs/MULTIPLAYER_AND_COSTS.md`.
