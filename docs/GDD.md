# Game Design Document — EMBERFALL (Project Codename: Fire Fire)

## 1. High Concept & World Identity
- **Genre:** Third-person 3D tactical battle royale designed for Android touchscreens and cross-testable on desktop.
- **World:** *Ashen Caldera* — a sunlit volcanic archipelago research basin (`180m × 180m` playable terrain ringed by coastal cliffs and volcanic sea).
- **Five Original Landmarks:**
  1. **Signal Relay Tower** (`0, -26`) — Elevated central communications spire visible immediately from the spawn vista.
  2. **Basalt Docks** (`-58, 54`) — Coastal loading depot with container cover.
  3. **Quarry Outpost** (`56, -48`) — Excavation bunker & mid-tier arms caches.
  4. **Sunken Bazaar** (`-48, -38`) — Sheltered courtyard structures and medical crates.
  5. **Caldera Ridge** (`52, 48`) — High-ground overlook suited to marksman combat.

## 2. Match Flow & Modes
1. **Title Tour (`title`):** Smooth orbital camera flyover around Signal Relay Tower; players select mode, loadout, or settings.
2. **Tutorial & Practice Range (`tutorial`):** Guided 3-step training (Move to Relay -> Loot Crate & eliminate 2 Range Targets -> Use Medkit or Arc Frag).
3. **Solo (`solo`):** Player vs 16 `[BOT]` combatants (`17` total).
4. **Duo (`duo`) & Squad (`squad`):** Player + `1` or `3` `[BOT]` allies with **downed/revive (`[F]`)** state vs enemy teams.
5. **Local Authoritative Dev Match (`online_dev`):** Connects to local `/ws/match` server for latency ping, token auth, and server validation testing.
6. **Match Length Target:** 3–6 minutes on mobile (`4` shrinking thermal containment phases: Wait `25s/20s/18s/14s` + Shrink `22s/20s/18s/16s`, zone damage `2 -> 4 -> 7 -> 12 HP/s`).
7. **Win Condition:** Last surviving team wins (*Caldera Champion*), or Tutorial Step 3 completion.

## 3. Movement & Combat Controls
- **Locomotion:** Walk (`6.1 m/s`), Sprint (`8.6 m/s`), Crouch (`3.5 m/s`, lowers silhouette), Jump, and **Vaulting** over waist-high crates (`Space`).
- **Camera:** Third-person over-the-shoulder with exponential damping, ADS zoom FOV, and wall-collision pull-in raycast.
- **Original Arsenal:**
  - `Kestrel-9` (Sidearm Pistol — `21` dmg, `1.75x` HS, `15` mag, `9mm`)
  - `Viper-X4` (Tactical SMG — `16` dmg, `0.095s` ROF, `30` mag, `9mm`)
  - `Basalt-47` (Assault Carbine — `27` dmg, `85m` range, `30` mag, `762`)
  - `Cinder-12` (Trench Shotgun — `6×13` pellets, `24m` range, `6` shell, `12g`)
  - `Obsidian-SR` (Marksman Rifle — `64` dmg, `2.0x` HS, `150m` range, `5` mag, `308`)
  - **Gadgets:** `Arc Frag` (1.5s fuse, visible ground warning ring) and `Ash Smoke`.

## 4. Loot, Armor & Progression
- **Armor & Helmets (Tier 1–3):** Mitigate incoming damage (`25% / 38% / 50%`) before depleting HP.
- **Backpacks (Tier 1–3):** Expand consumable carry capacity (`6 / 10 / 14` slot weight).
- **Supply Drops:** Periodic air-dropped red/gold crates with `Obsidian-SR` and Tier 3 armor.
- **Zero Pay-to-Win Guarantee:** Outfits (`Ember Scout`, `Cobalt Ridge`, `Sage Warden`) and weapon finishes carry `combatModifiers: null`.

## 5. Bot AI Archetypes (`[BOT]` Clearly Labeled)
- **Strider:** Fast SMG rusher/flanker weaving laterally into close range.
- **Watcher:** Marksman kiter maintaining `18–42m` spacing with a `0.45s` visible crimson telegraph ring before firing.
- **Bastion:** Armored heavy shotgunner advancing steadily with a `0.45s` pre-shot telegraph ring.

## 6. Milestone & Work Assumptions
- **Milestone 1 (Complete):** Offline gameplay loop, 3D island, touch HUD, audio, i18n, unit tests.
- **Milestone 2 (Prototype Server):** Local WebSocket server + validation tests; production scaling estimated in `docs/MULTIPLAYER_AND_COSTS.md`.
- **Milestone 3 (Release Readiness — External Dependency):** Real-device profiling, external art/audio pass if desired, legal/privacy counsel review, and staged closed Google Play testing.
