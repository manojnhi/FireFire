# Security & Fair Play Architecture — EMBERFALL (Fire Fire)

> **Scope Note**: The repository includes a working local authoritative server prototype (`server/authoritativeMatch.ts`) plus security tests (`server/authoritativeMatch.test.ts`). Production deployment of ranked competitive multiplayer requires additional hardened perimeter controls, key-management KMS, and continuous cheat telemetry.

---

## 1. Threat Model & Protections Implemented in Prototype

| Threat | Mitigation in `server/authoritativeMatch.ts` | Production Addition Required |
| --- | --- | --- |
| **Client-side telemetry / speed hacks** | Server tracks last movement timestamp & enforces `MAX_SPEED_MPS = 12.5` m/s (`validateAndApplyMove`), sending `correction` snaps to invalid deltas. | Server-side tick simulation with physics heightmap bounds + lag-compensation rewind window (150ms cap). |
| **Impossible fire-rate / range exploits** | `validateAndApplyShot` computes distance against weapon effective range (`WEAPON_RANGE_M`) + `WEAPON_COOLDOWN_MS`, rejecting rapid-fire or cross-map hits. | Full server-side line-of-sight raycast against static collision BVH before damage application. |
| **Forged matchmaking / session tokens** | Expiring HMAC-SHA256 tokens (`createGuestSession` + `verifyToken` with `crypto.timingSafeEqual`). Tokens expire after 10 minutes. | Ephemeral secrets stored in GCP Secret Manager / AWS KMS with 24h automated key rotation (`KEY_ID` header). |
| **Name impersonation & griefing** | Rejects names matching `DEV`, `ADMIN`, `MOD`, `STAFF`, or `[BOT]` prefixes; enforces 3–18 printable chars. | Unicode homoglyph normalization + server-side profanity filter + account ID disambiguation `#0000`. |
| **WebSocket flood / DoS** | Fixed-window `checkRateLimit(playerId, maxPerSec = 30)` drops/warns burst clients. | Edge WAF / Cloud Armor DDoS protection, per-IP SYN/WS connection quotas, automatic circuit breaker. |
| **APK / client tampering** | ProGuard/R8 release shrinking (`android/app/proguard-rules.pro`), local-asset origin isolation via `WebViewAssetLoader`. | Google Play Integrity API attestation before granting ranked queue tokens. |

---

## 2. Honest Anti-Cheat Limitations
- In **Milestone 1 (Offline Mode)**, combat against `[BOT]` opponents runs locally inside the client WebView/browser memory; no anti-cheat prevents a rooted user from modifying local offline memory. Offline matches never grant ranked online MMR or public leaderboard standing.
- In **Milestone 2 (Local Authoritative Prototype)**, hit validation checks range and weapon cooldowns but does not yet execute full 3D terrain occlusion raycasts on the Node.js server.
- No kernel-level anti-cheat is bundled on Android; fair play relies on **server-authoritative state**, statistical anomaly detection (headshot %, wallbang rate, impossible turn velocity), and manual review.

---

## 3. Role-Based Access Control (RBAC), Audit Logs & Key Rotation
1. **Roles**:
   - `player`: Can join unranked/ranked queues, submit safety reports, mute/block peers.
   - `moderator`: Read-only access to redacted match replays & safety report queues (`auditLog` records every lookup).
   - `release_engineer`: CI/CD deployment permissions only; zero access to player PII or moderation queues.
   - `security_admin`: KMS signing key rotation and emergency kill-switch authority.
2. **Audit Logging**:
   - `server/authoritativeMatch.ts` appends structured immutable entries (`timestamp`, `action`, `actorId`, `details`) to `auditLogs`. In production, ship these logs to append-only WORM storage (e.g., Cloud Audit Logs / S3 Object Lock).
3. **Key Rotation & Signing Hygiene**:
   - **JWT / Matchmaking HMAC Secret**: Dual-key (`current` + `previous`) grace window of 15 minutes during rotation so active matches do not drop.
   - **Android APK Signing Key**: Never stored in Git (`*.jks`, `*.keystore` are in `.gitignore`). CI reads `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD` strictly from encrypted GitHub Actions Secrets and deletes temporary files immediately after Gradle finishes.

---

## 4. Spectator / Replay Privacy & Rollback Plan
- **Anti-Ghosting Spectator Delay**: Live spectating (planned for Milestone 3) must enforce a **minimum 45-second delay** and hide enemy outlines for non-eliminated squads so spectating friends cannot leak positions over external voice apps.
- **Incident Rollback Plan**:
  1. Toggle `MATCHMAKING_PAUSED=true` via feature flag to drain active matches gracefully within 6 minutes without dropping in-progress rounds.
  2. Roll back faulty server container digest (`kubectl rollout undo` / Cloud Run traffic split 100% to prior verified revision).
  3. If a bad Android APK ships, halt staged rollout in Play Console (<5% exposure) and bump `versionCode` with hotfix tag.
