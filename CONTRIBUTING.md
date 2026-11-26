# Contributing to EMBERFALL (Project Codename: Fire Fire)

Thank you for contributing to **Emberfall**.

## Development & Originality Rules

1. **Protect Game Originality**: All code, names, weapons, map landmarks, 3D geometry, audio, and UI copy must remain strictly original. Never import, trace, or copy assets, names, or branding from Free Fire or any third-party game.
2. **Non-Pay-to-Win Enforcement**: Any cosmetic outfit or weapon finish added to `src/game/rules.ts` MUST have `combatModifiers: null`.
3. **Pure Logic Separation**: Keep gameplay rules, safe-zone math, inventory weights, and rank/MMR calculations inside `src/game/rules.ts` and server validation inside `server/authoritativeMatch.ts` so they remain headless-testable.
4. **Never Commit Secrets**: Keystores (`.jks`, `.keystore`), `.env` secrets, and signing passwords must never be committed.
5. **Required Checks Before Pull Request**:
   ```bash
   npm run lint
   npm test
   npm run build
   npm run sync:android
   ```
   When touching `android/` Kotlin code, also run:
   ```bash
   cd android && ./gradlew testDebugUnitTest assembleDebug
   ```
6. **Asset Attribution**: Document any added open-source library or asset in `docs/ASSETS_AND_LICENSES.md`.
