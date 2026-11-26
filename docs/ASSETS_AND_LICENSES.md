# Assets, Procedural Media & License Attribution Log — EMBERFALL (Fire Fire)

> **Policy**: Zero copyrighted, scraped, or unlicensed placeholder assets are used anywhere in this repository. All 3D geometry, textures, UI icons, and sound effects are original or cleanly licensed open-source packages.

---

## 1. Original Assets Created for This Project

| Asset | File(s) | Format / Method | License |
| --- | --- | --- | --- |
| **Emberfall Emblem & App Icon** | `src/components/TitleScreen.tsx`, `android/app/src/main/res/drawable/ic_emberfall_logo.xml` | Original vector SVG & Android VectorDrawable | MIT (Original project work) |
| **Ashen Caldera 3D World** | `src/game/world.ts`, `src/game/engine.ts` | Procedural heightmap terrain, roads, Signal Relay Tower landmark, framed buildings, cover crates, supply drops, articulated 7-part characters | MIT (Original project work) |
| **Procedural PBR Textures** | `src/game/world.ts` | Runtime HTML5 Canvas diffuse/bump textures (no external image packs) | MIT (Original project work) |
| **Weapon Audio & SFX Synthesizer** | `src/game/audio.ts` | Procedural Web Audio API synthesizer (`GameAudioEngine`) | MIT (Original project work) |
| **Localization Dictionaries** | `src/game/localization.ts` | Original `en`, `es`, `hi` translations | MIT (Original project work) |

---

## 2. Third-Party Open-Source Dependencies

| Package / Dependency | Usage | License | Source / Notes |
| --- | --- | --- | --- |
| `three` (`^0.187.0`) | WebGL2 3D rendering engine | MIT | https://threejs.org |
| `react`, `react-dom` (`^19.0.1`) | Game shell UI & HUD overlays | MIT | https://react.dev |
| `lucide-react` (`^0.546.0`) | Minimal crisp tactical UI icons | ISC | https://lucide.dev |
| `motion` (`^12.23.24`) | HUD/modal transitions | MIT | https://motion.dev |
| `express` (`^4.21.2`), `ws` (`^8.23.0`) | Local authoritative dev server & WebSocket transport | MIT | Node ecosystem |
| `jszip` (`^3.10.2`) | In-app source bundle download | MIT OR GPL-3.0 | Dual-licensed; MIT elected |
| AndroidX (`core-ktx`, `appcompat`, `webkit`, `constraintlayout`, `junit`) | Native Android offline WebView host & unit tests | Apache-2.0 | Google Android Jetpack |
| Google Fonts (`Chakra Petch`, `Plus Jakarta Sans`, `JetBrains Mono`) | Web preview typography with offline system font fallbacks on Android | SIL OFL 1.1 | Loaded in `index.html`; Android offline bundle safely falls back to system sans/mono if offline |

---

## 3. Release Verification Command
Before cutting a release build, audit full transitive dependency licenses:
```bash
npm ls --all --json | node -e "const d=JSON.parse(require('fs').readFileSync(0,'utf8')); console.log(Object.keys(d.dependencies || {}));"
```
And for Android Gradle dependencies:
```bash
cd android && ./gradlew app:dependencies --configuration releaseRuntimeClasspath
```
