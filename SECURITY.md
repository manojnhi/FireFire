# Security Policy — EMBERFALL (Fire Fire)

## Security & Fair-Play Guarantees

- **Zero Secrets in Repository**: Signing keystores (`.jks`, `.keystore`), passwords, and production HMAC secrets are excluded via `.gitignore` and injected only at build/runtime via encrypted secrets.
- **No Pay-to-Win or Predatory Stores**: Cosmetic items carry `combatModifiers: null`, verified by unit tests (`src/game/rules.test.ts`).
- **Expiring Matchmaking Tokens**: Authoritative server sessions (`server/authoritativeMatch.ts`) issue short-lived HMAC-SHA256 tokens verified with constant-time comparison (`crypto.timingSafeEqual`).
- **Gated Hardware Permissions**: Microphone (`RECORD_AUDIO`) is requested on Android only if the player explicitly opts into voice chat in Settings.
- **Offline Asset Isolation**: Android loads bundled local game files through `androidx.webkit.WebViewAssetLoader` from `https://appassets.androidplatform.net/` with file/content URL access disabled.

See `docs/SECURITY_AND_FAIRPLAY.md` for full threat models, RBAC roles, audit logs, and key rotation procedures.

## Reporting a Vulnerability

Please report security vulnerabilities or fair-play exploits privately via a GitHub Security Advisory rather than filing a public issue with exploit steps.
