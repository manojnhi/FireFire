# Architecture & Product Decision Log

## DL-01: Brand & Trademark Conflict Review (`Fire Fire` -> `Emberfall`)
- **Context:** The project codename is *Fire Fire*. Launching commercially under a title phonetically or visually close to *Free Fire* creates trademark conflict risks.
- **Decision:** Keep *Fire Fire* strictly as the internal project codename and adopt **EMBERFALL** (set on *Ashen Caldera*) as the original public title, crest emblem, weapon set, and lore.
- **Status:** Adopted in UI, Android `strings.xml`, and docs; formal trademark clearance recommended before commercial store launch.

## DL-02: Game Engine Choice (Three.js WebGL2 + Native Kotlin Host)
- **Options Considered:** Unity URP Mobile, Godot 4, Native C++/OpenGL ES, or Three.js WebGL2 bundled inside a Kotlin `WebViewAssetLoader` Android shell.
- **Decision:** Use **Three.js + TypeScript** for the 3D simulation + **Kotlin `WebViewAssetLoader`** (`android/`) for the Android APK wrapper.
- **Rationale:** Enables immediate deterministic TypeScript unit testing (`node:test`) shared across client and authoritative Node.js server, zero-404 procedural PBR rendering, instant browser verification, and clean offline APK bundling via `scripts/sync-android-assets.mjs`.
- **Trade-off:** Higher-end native shaders or >60-player 4km×4km streaming worlds would later warrant migrating the renderer to Godot 4 or Unity URP while reusing the authoritative server and `rules.ts` design.

## DL-03: Authoritative Server vs Client-Trust Multiplayer
- **Decision:** All competitive state (movement velocity caps, shot cooldowns, range checks, damage calculation, loot claims, MMR/XP awards) must be validated by the server (`server/authoritativeMatch.ts`).
- **Rationale:** Prevents client memory editing from awarding currency, fake eliminations, or speed hacks.

## DL-04: Privacy, Telemetry & Monetization Defaults
- **Decision:** Disable real-money purchases, ads, and third-party analytics by default. Store offline progress strictly locally (`localStorage`) without syncing to online ranked ladders. Request `RECORD_AUDIO` only when the user explicitly opts into Voice Chat.

## DL-05: Initial Localization Languages
- **Decision:** Ship initial dictionaries for **English (`en`)**, **Spanish (`es`)**, and **Hindi (`hi`)** in `src/game/localization.ts` to cover wide Android player demographics without external translation API calls.
