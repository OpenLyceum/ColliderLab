# AGENTS.md — Collider Lab

Sim-specific context for AI assistants. General SceneryStack guidance: [OpenLyceum/.github/AGENTS.md](https://github.com/OpenLyceum/.github/blob/main/AGENTS.md).

## Project

"You are the detector": collider physics for introductory university and senior high school,
with **real CMS open data** on the Bump Hunt screen. Original work, forked from
`SceneryStackTemplate` on 10 Nov 2026 as the companion to `ParticleZoo` (hadrons and conservation
laws). Three screens:

| Screen | Folder | Content |
|---|---|---|
| Event Display | `src/event-display/` | End-on detector; Z→μμ, W→eν, π⁰→γγ, K⁰S→ππ events; circle fit and sagitta → pT; B slider re-bends the event; missing-pT arrow; K⁰S proper-time banking; "What was this?" game |
| Bump Hunt | `src/bump-hunt/` | 100k real CMS dimuon events: pair-by-pair invariant mass, streaming fill, log–log spectrum with resonance labels, Z fit → m, Γ, τ = ħ/Γ |
| Energy Frontier | `src/energy-frontier/` | √s vs beam energy, fixed target vs collider, thresholds, historic machines |

Physics and data: [`doc/model.md`](doc/model.md). Architecture and decisions:
[`doc/implementation-notes.md`](doc/implementation-notes.md).

### Things to know first

- **Real data are generated offline.** `scripts/cms/fetch_dimuons.py` downloads
  `Dimuon_DoubleMu.csv` into `cache/` (gitignored) and writes `src/bump-hunt/model/data/*.json`.
  Run it with `python3 -I scripts/cms/fetch_dimuons.py`. The encoding constants in its JSON header
  must match `DimuonDataset.ts`.
- **The real Z peak sits at ~90.8 GeV**, not 91.19: the 2011 open data are not momentum-calibrated.
  Do not "fix" this; it is a discussion point. `tests/bump-hunt/realData.test.ts` pins the window.
- **η and Υ(3S) are not resolved** in this sample (`clearPeak: false` in `dimuonSpectrum.ts`).
- **Events are seeded per event** (`EventDisplayModel.makeEvent`); changing B replays the same event.
- **Node >=26** is required. Run `source ~/.nvm/nvm.sh && nvm use 26` before npm or a git commit
  (the pre-commit hook runs npm).

## Key files

| File | Purpose |
|---|---|
| `src/event-display/model/EventGenerator.ts` | Processes, 3D decays + boosts, helix propagation, hits, deposits, missing pT |
| `src/event-display/model/circleFit.ts` | Kåsa circle fit and sagitta |
| `src/event-display/model/kShortMeasurement.ts` | Vertex from two circles (choice of crossing), kaon pT, proper time |
| `src/event-display/view/DetectorNode.ts` | Orchestrates detector layers; pickable `trackLayer` |
| `src/event-display/view/detector/*` | Chrome, deposits, tracks, fit overlays, missing-pT, truth labels |
| `src/bump-hunt/model/DimuonDataset.ts` | Decodes the packed CMS events (lazy `import()`) |
| `src/bump-hunt/model/zFit.ts` | Pseudo-Voigt + background, Poisson likelihood, τ = ħ/Γ; `ok` / `tooFew` / `unresolved` outcome |
| `src/bump-hunt/view/MassSpectrumChartNode.ts` | Log–log / linear histogram, fit curve, resonance labels |
| `src/energy-frontier/model/EnergyFrontierModel.ts` | √s formulas, thresholds per beam and configuration, machines |
| `src/common/model/{FourVector,nelderMead,random}.ts` | Shared kinematics, minimiser, seeded RNG |
| `src/preferences/ColliderLabPreferencesModel.ts` | `showDetectorLabels` preference |

## Common components

### ColliderLabPanel

Every control panel and info box in the sim should use `ColliderLabPanel` so that
default/projector color switching is automatic:

```typescript
import { ColliderLabPanel } from "../../common/ColliderLabPanel.js";
const panel = new ColliderLabPanel(content);              // uses ColliderLabColors defaults
const panel = new ColliderLabPanel(content, { xMargin: 20 }); // override any PanelOption
```

### ColliderLabButtonOptions

SceneryStack's push/round buttons default to a 3-D/beveled look; every button in the sim
should be flat instead. Spread these into the relevant options object:

```typescript
import { FLAT_RESET_ALL_BUTTON_OPTIONS, FLAT_RECTANGULAR_BUTTON_OPTIONS } from "../../common/ColliderLabButtonOptions.js";

const resetAllButton = new ResetAllButton({ ...FLAT_RESET_ALL_BUTTON_OPTIONS, listener: () => {...} });
const exampleButton = new RectangularPushButton({ ...FLAT_RECTANGULAR_BUTTON_OPTIONS, content, listener });
```

`FLAT_PLAY_PAUSE_STEP_BUTTON_OPTIONS` spreads into `TimeControlNode`'s `playPauseStepButtonOptions`;
`TIME_CONTROL_SPEED_RADIO_OPTIONS` fixes `TimeControlNode`'s speed-radio label color, which
otherwise defaults to black text on the sim's dark default-mode panels. `COLLIDER_LAB_COMBO_BOX_OPTIONS`
themes a `ComboBox`'s button/list chrome to the light control surface below; pair item labels
with `LIGHT_SURFACE_TEXT_FILL` (not `ColliderLabColors.textColorProperty`, which is for panel-fill text).

`ColliderLabColors.ts` backs this with a "light control surfaces" section —
`controlSurfaceColorProperty`, `controlSurfaceDisabledColorProperty`,
`controlSurfaceTextColorProperty` — identical white/dark-text values in both default and
projector profiles, so any component that must stay light regardless of theme (combo boxes,
flat buttons, editable fields) keeps readable contrast automatically.

## Accessibility

Each screen has a live `currentDetailsContent`, an explicit `pdomOrder` and its own keyboard-help
content. Tracks are selectable by pointer (stroked hit areas) and by keyboard (**Next track**). A11y
strings live under the `a11y` key in each locale JSON, exposed via `StringManager.get*A11yStrings()`. Full convention and checklist: [Baton/ACCESSIBILITY.md](https://github.com/OpenLyceum/Baton/blob/main/ACCESSIBILITY.md).

## Compliance carve-outs

- `biome.json`: excludes `src/bump-hunt/model/data/dimuons.json` (1.6 MB of base64 event data) from Biome.

## Testing

Fleet-standard Vitest layout (keep when forking):

| Path | Purpose |
|---|---|
| `vitest.config.ts` | `happy-dom` environment; `setupFiles: ["./tests/setup.ts"]`; `execArgv: ["--expose-gc"]` |
| `tests/setup.ts` | Canvas / AudioContext mocks + `init({ name: "…" })` before SceneryStack imports |
| `tests/{event-display,bump-hunt,energy-frontier,common}/` | Physics, data and model tests |
| `tests/memory-leak.test.ts` | Lists the sim's disposables for `describeDisposalLeaks()` (collected after dispose, repeated cycles; opt-in double dispose) |
| `tests/helpers/memoryLeak.ts` | Template-owned leak harness: `describeDisposalLeaks`, `forceGC`, `createAndDispose` |
| `tests/fuzz/fuzz.spec.ts` | Optional Playwright fuzz smoke: pointer `?fuzz` + keyboard `?fuzzBoard` (template-owned; add sim-specific specs as separate files) |
| `playwright.config.ts` | Chromium project + Vite webServer for `tests/**/*.spec.ts` (template-owned) |
| `tests/browser/*.spec.ts` | Optional sim-specific Playwright tests (`npx playwright test tests/browser`); `npm run test:fuzz` runs only `tests/fuzz/` |

- Put unit tests only under root `tests/`, mirroring `src/` (never co-locate or use `__tests__/`).
- Run `npm test`. CI runs the suite when a `test` script is present.
- Add every model/view object that adds/removes nodes or links Properties at runtime to the
  `describeDisposalLeaks([...])` list in `memory-leak.test.ts`; put sim-specific leak scenarios
  after it using `forceGC()` from `tests/helpers/memoryLeak.ts` (never a local copy).
- Optional: `npm run test:fuzz` / `test:fuzz:quick` / `test:fuzz:long` (not part of default CI).
  Duration is 30s by default; override with `npm run test:fuzz -- 90` or `FUZZ_DURATION=90`.

## Commands

```bash
npm run lint && npm run check && npm run build && npm test
```

| Command | Description |
|---|---|
| `npm start` / `npm run dev` | Vite dev server |
| `npm run build` | Type-check + production build |
| `npm run build:single` | Single-file build mode |
| `npm run check` | TypeScript (`tsc --noEmit` on app, scripts, and tests) |
| `npm run lint` / `npm run fix` | Biome check / auto-fix |
| `npm test` | Vitest unit tests |
| `npm run test:fuzz` | Playwright fuzz smoke (pointer + keyboard, `?ea`, 30s each; `npm run test:fuzz -- 90` to change) |
| `npm run test:fuzz:quick` | 10s fuzz |
| `npm run test:fuzz:long` | 300s fuzz |
| `npm run icons` | Regenerate PWA icons; seed missing screenshots, preserve existing ones |
| `npm run release` | `check && lint && check:architecture && build && test`, then version patch + push tags |

`src/init.ts` reads `version` from `package.json`, so the patch bump shows up in the About dialog
without a second edit.

## PWA

After `npm run build`, the sim is installable offline via Workbox (`dist/manifest.webmanifest`).
