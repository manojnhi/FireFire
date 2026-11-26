# EMBERFALL (Project Codename: Fire Fire)

An original 3D third-person tactical battle royale game prototype for **Android** and **Web**, built with **Three.js + TypeScript + React** and packaged for Android via a **Kotlin + hardware-accelerated `WebViewAssetLoader`** offline shell.

> **Honest Milestone Status**
> - **Milestone 1 (Playable Offline Prototype):** Implemented and playable offline with Tutorial/Practice Range, *Ashen Caldera* map, 5 original weapons, 3 distinct `[BOT]` AI archetypes, Solo/Duo/Squad bot modes, shrinking safe zone, supply drops, customizable Android touch HUD, multilingual localization (`en`, `es`, `hi`), and accessibility modes.
> - **Milestone 2 (Online Multiplayer & Backend):** Implemented as a **local authoritative development server** (`server/authoritativeMatch.ts` + `/ws/match`) with HMAC expiring session tokens, speed/fire-rate validation, and safety report queueing. It is **not** a hosted production multiplayer cluster.
> - **APK Binary Compilation:** The Linux development container used to create this project lacks JDK/Android SDK/Gradle, so `.apk` artifacts must be built locally with Android Studio/Gradle or via the included GitHub Actions workflow (`.github/workflows/ci-and-release.yml`).

---

## Sensible Defaults & Assumptions Recorded

| Setting / Parameter | Default | Notes |
| --- | --- | --- |
| Public Brand / Codename | **Emberfall** (*Fire Fire*) | Distinct original identity avoiding trademark overlap (`docs/DECISION_LOG.md`) |
| Minimum Android API | **API 24 (Android 7.0)** | Target SDK 35; tested targets documented in `docs/ANDROID_PERFORMANCE_AND_RELEASE.md` |
| Map Size & Match Length | **180m × 180m** (~3–6 min) | Fast-paced mobile-friendly 4-phase safe zone |
| Solo / Duo / Squad Counts | **17 / 18 / 20 combatants** | Player + optional `[BOT]` allies vs 16 `[BOT]` opponents |
| Default Initial Languages | **English (`en`), Spanish (`es`), Hindi (`hi`)** | All UI/HUD strings stored in `src/game/localization.ts` |
| Monetization & Ads | **Disabled by default** | Zero real-money store, zero ads, zero pay-to-win stats |
| Telemetry / Analytics | **Opted out by default** | No background uploads in offline play |

---

## Folder Structure

```text
.
├── android/                  # Native Kotlin Android Gradle project (minSdk 24, targetSdk 35)
├── docs/                     # GDD, Decision Log, Security, Multiplayer & Costs, Release Checklists
├── scripts/                  # Asset sync helper (copies dist/ into Android assets/www/)
├── server/                   # Authoritative local multiplayer dev server & node:test suite
├── src/
│   ├── components/           # Game Shell: TitleScreen, GameHud, TouchControls, Minimap, Modals
│   └── game/                 # Pure rules, i18n, settings persistence, procedural audio & Three.js 3D engine
├── .github/workflows/        # Automated lint, unit tests, Vite build, Android APK & checksum releases
├── server.ts                 # Express + Vite + WebSocket /ws/match dev server
├── PRIVACY_POLICY_TEMPLATE.md
├── SECURITY.md
├── CONTRIBUTING.md
└── CHANGELOG.md
```

---

## Setup, Build & Test Instructions

### 1. Web Prototype & Local Authoritative Server
```bash
npm install
npm run lint
npm test
npm run build
npm run dev          # Starts http://localhost:3000 (supports ?autostart=1)
```

### 2. Android APK Build (Requires JDK 17 + Android SDK 35)
```bash
npm run build
npm run sync:android
cd android
./gradlew testDebugUnitTest assembleDebug assembleRelease
```

### 3. Dependency License Review
```bash
npm ls --all --json | head -n 60
cd android && ./gradlew app:dependencies --configuration releaseRuntimeClasspath
```

---

## Features Requiring External Services, Assets, Legal Review, or Moderation
- **Hosted Multiplayer Matchmaking & Ranked Persistence:** Requires hosted Node/Go game servers, PostgreSQL, Redis, and WebSocket load balancing (`docs/MULTIPLAYER_AND_COSTS.md`).
- **Voice Chat (Optional):** Uses runtime `RECORD_AUDIO` permission only when enabled; multi-user global voice relays require a TURN/SFU service (e.g., LiveKit/WebRTC) and moderation.
- **Legal & Store Compliance:** Privacy policy (`PRIVACY_POLICY_TEMPLATE.md`), age/content ratings (IARC/ESRB/PEGI), and final trademark clearance require legal counsel before public commercial distribution.
