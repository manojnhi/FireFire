# Player Safety, Accessibility & Privacy Design — EMBERFALL (Fire Fire)

---

## 1. Non-Predatory & Non-Pay-to-Win Guarantee
- **Zero Pay-to-Win**: Every outfit (`Caldera Ranger`, `Ashfall Vanguard`, `Obsidian Recon`) and weapon finish in `src/game/rules.ts` sets `combatModifiers: null`. Unit tests in `src/game/rules.test.ts` fail CI if any cosmetic introduces stat modifiers.
- **No Real-Money Store or Ads Enabled by Default**: There is no checkout flow, gacha/loot-box RNG store, or third-party ad SDK in the application.
- **No Third-Party Analytics by Default**: `analyticsOptOut` defaults to `true` in `src/game/settings.ts`. Offline matches store settings and local practice progress strictly in on-device storage.

---

## 2. Social Safety, Voice Permissions & Moderation Design
- **Optional Microphone Permission**:
  - `MainActivity.kt` requests `android.permission.RECORD_AUDIO` **only** when the player explicitly toggles *Voice Chat Opt-In* inside Settings and grants permission cleanly on WebView `onPermissionRequest`.
  - Voice chat defaults to **OFF (`voiceChatOptIn: false`)**.
- **Mute, Block, Pings & Quick Chat**:
  - Players can coordinate purely through tactile pings and pre-localized quick-chat wheel callouts (`Regroup`, `Danger`, `Supply`) without exposing voice or free-text chat.
  - The HUD & Lobby Drawer support instant **Mute Squad** and **Block / Report Player** flows wired to `POST /api/reports`.
- **Moderation Workflow (Production Operations Plan)**:
  - **Tier 1 Automated Triage**: Rate-limit spam, name impersonation blocking, and report threshold auto-mute (3 independent reports in 10 minutes mutes player voice/text pending review).
  - **Tier 2 Human Review SLA**: Target **< 4 hours** for severe safety/harassment reports and **< 24 hours** for cheating/griefing reports. Every moderator action is audit-logged and appealable via an in-app ticket ID.
- **Parental / Younger-Player Safeguards**:
  - Account creation in production requires age-gate verification before enabling open voice or unmoderated friend requests.
  - Recommended default for minors: **Voice Disabled + Quick Chat Only + Daily Session Reminder**.

---

## 3. Accessibility & Localization Implemented
- **Multilingual UI (`src/game/localization.ts`)**: Full parity across **English (`en`)**, **Spanish (`es`)**, and **Hindi (`hi`)** with instant switching in Settings.
- **Subtitles / Visual Audio Cues**: `subtitlesEnabled` surfaces combat events (footsteps, supply drop horn, safe zone closing, weapon reload) as readable screen cues (`[SFX: ...]`).
- **Color-Blind Safe Mode**: `colorBlindMode` swaps red/green danger/safe indicators to high-contrast **amber vs cyan/cobalt**.
- **High-Contrast & Large HUD Text**: Increases HUD border contrast and scales HUD font sizing cleanly.
- **Simplified Touch Controls**: Collapses secondary actions for players preferring fewer simultaneous buttons.
- **Customizable Android Touch Layout**: Left-handed mirror toggle + per-control X/Y offsets and scale multipliers (`0.75x–1.40x`).

---

## 4. Data Minimization, Retention & Deletion
- **Offline Prototype Data Stored Locally**:
  - Key: `emberfall_settings_v1` in browser/WebView `localStorage`.
  - Contains: graphics/audio/accessibility/touch preferences, cosmetic selections, local practice rank (`mmr`), matches played, wins, and eliminations.
  - Zero device identifiers (IMEI, MAC, advertising ID), contacts, location, or background files are collected.
- **Deletion**: Players can clear all local game data from Settings (*Reset Local Data*) or via Android **App Info → Clear Storage**.
- **Online Prototype Retention (`server/authoritativeMatch.ts`)**: Holds active match actors & safety reports in volatile server memory during the dev session; production retention schedule is documented in `PRIVACY_POLICY_TEMPLATE.md` (max 30 days for match telemetry, 90 days for safety audit records unless legal hold applies).
