# Changelog — EMBERFALL (Project Codename: Fire Fire)

All notable changes to this project will be documented in this file.

## [0.1.0] — Milestone 1 Offline Prototype + Milestone 2 Local Authoritative Server

### Added
- **Original Game Identity**: Established *Emberfall* (codename *Fire Fire*), *Ashen Caldera* island setting, SVG/VectorDrawable volcanic crest emblem, and zero-P2W cosmetic system (`docs/DECISION_LOG.md`).
- **Milestone 1 Offline Gameplay**:
  - 3-step interactive Tutorial & Practice Range with live range targets.
  - 3D *Ashen Caldera* island (`src/game/world.ts`, `src/game/engine.ts`) with Signal Relay Tower landmark, framed buildings, roads, basalt cover, loot crates, supply drops, and 4-phase shrinking thermal zone.
  - 5 original weapons (`Kestrel-9`, `Viper-X4`, `Basalt-47`, `Cinder-12`, `Obsidian-SR`), frag grenades, bandages, trauma kits, smoke canisters, armor vests/helmets.
  - 3 distinct `[BOT]` AI archetypes (`Strider`, `Watcher`, `Bastion`) plus Solo, Duo, and Squad modes with ally downed/revive mechanics.
  - Procedural Web Audio combat/UI sound effects (`src/game/audio.ts`).
- **Android Touch Controls, Accessibility & Localization**:
  - Customizable Android touch HUD overlay (movable & scalable slots + left-handed layout).
  - Full `en`, `es`, `hi` translations (`src/game/localization.ts`), subtitles, color-blind safe mode, high-contrast HUD, large HUD text, and simplified controls.
  - Graphics quality presets (`low`, `balanced`, `high`), resolution scale (`0.6x–1.2x`), 30/60 FPS cap, and Battery Saver mode.
- **Milestone 2 Local Authoritative Server Prototype**:
  - Expiring HMAC-SHA256 guest session tokens, speed/fire-rate/range validation, rate limiting, reconnect state, safety reporting, and audit logs (`server/authoritativeMatch.ts`, `/ws/match`).
- **Native Android Wrapper & GitHub CI**:
  - Kotlin `WebViewAssetLoader` offline wrapper (`android/`), `scripts/sync-android-assets.mjs`, and `.github/workflows/ci-and-release.yml` for automated testing, APK builds, and checksummed releases.

### Known Honest Limitations
- Container environment lacks JDK/Android SDK, so `.apk` compilation runs in GitHub Actions or a local Android Studio workstation rather than inside this Linux container.
- Online multiplayer server is currently a single-node local prototype; production clustering, persistence, and voice relays remain documented design plans (`docs/MULTIPLAYER_AND_COSTS.md`).
