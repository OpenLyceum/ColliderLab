# Collider Lab — implementation notes

Architecture and decisions; the physics and data are in [model.md](model.md).

## Layout

```
src/
  main.ts                        wires preferences and the three screens
  ColliderLab{Colors,Constants,Namespace}.ts
  preferences/                   colliderLabQueryParameters (?showDetectorLabels=),
                                 ColliderLabPreferencesModel, ColliderLabPreferencesNode
  common/model/FourVector.ts     (E, px, py, pz), pT/η/φ, invariant mass (from RelativisticDynamics)
  common/model/nelderMead.ts     simplex minimiser + Hessian errors
  common/model/random.ts         seeded mulberry32 + distributions
  event-display/
    model/detector.ts, EventGenerator.ts, circleFit.ts, kShortMeasurement.ts, EventDisplayModel.ts
    view/DetectorNode.ts, MeasurementPanel.ts, GamePanel.ts, processLabel.ts
    view/detector/               DetectorChromeLayer, DetectorDepositsLayer, DetectorTracksLayer,
                                 DetectorOverlaysLayer, DetectorMissingPtLayer,
                                 DetectorTruthLabelsLayer, radialScale
  bump-hunt/
    model/data/{spectrum,dimuons}.json, DimuonDataset.ts, MassHistogram.ts, dimuonSpectrum.ts, zFit.ts, BumpHuntModel.ts
    view/MassSpectrumChartNode.ts, PairCalculatorPanel.ts, ZFitPanel.ts
  energy-frontier/
    model/EnergyFrontierModel.ts
    view/SqrtSChartNode.ts
scripts/cms/fetch_dimuons.py     offline data packing (writes the two JSON files)
```

## Decisions

- **Data split.** The pre-binned spectrum is a static import (2 KB) so the full spectrum and Z fit
  are instant; the per-event file is a dynamic `import()` triggered by the first pair/stream use.
  Both are JSON so single-file builds inline them. `dimuons.json` is excluded from Biome (size).
- **Seeding.** Each event gets its own seed, used for generation and detector smearing. Changing B
  re-runs only the detector simulation with that seed, so the same particles re-bend.
- **Layered detector & radial scale.** `DetectorNode` orchestrates six layer modules under
  `src/event-display/view/detector/` and shares `radialScale.ts` so the tracker is drawn at a
  uniform scale (circles stay circles, the fit overlay matches the hits) while the outer detector
  is compressed. The tracker zoom uses one uniform scale.
- **Track picking & accessibility.** Each track path in `DetectorTracksLayer` has a 12 px stroked
  mouse/touch area; **Next track** gives keyboard access to the same selection. `pdomOrder` is set
  on wrapper nodes rather than directly on `ScreenView`.
- **Preferences & read-only state.** `showDetectorLabelsProperty` (seeded by
  `?showDetectorLabels=true|false` in `src/preferences/colliderLabQueryParameters.ts`) is passed
  explicitly from `src/main.ts` into `EventDisplayScreen` → `EventDisplayScreenView` →
  `DetectorNode` → `DetectorChromeLayer`. Game score state (`EventDisplayModel`) and Z fit results
  (`BumpHuntModel`) are exposed read-only.
- **Game.** Truth labels are disabled in the game until the student answers.
- **Fit resolution control.** Γ and σ are degenerate with ~6000 Z events, so σ is a student input;
  the readout pairs the result with the PDG values.
- **Disposal.** `MassSpectrumChartNode`, `SqrtSChartNode`, `DetectorNode`, `PairCalculatorPanel`,
  the Energy Frontier reach grid, and all six `Detector*Layer` modules call `disposeSubtree()` on
  replaced children whenever they redraw, preventing retained string- and color-Property listeners.
  The chart and detector nodes also dispose their multilinks and subtrees in `dispose()`, covered
  by `tests/memory-leak.test.ts`.

## Testing

- Unit & leak tests (`npm test`, Vitest): `tests/common/FourVector.test.ts`,
  `tests/event-display/{EventDisplayModel,EventGenerator,circleFit}.test.ts`,
  `tests/bump-hunt/{realData,zFit}.test.ts`,
  `tests/energy-frontier/EnergyFrontierModel.test.ts`, and `tests/memory-leak.test.ts`
  (`MassSpectrumChartNode`, `DetectorNode`, `SqrtSChartNode`).
- Soak, fuzz & architecture suites: `tests/soak/headless.soak.ts` and
  `tests/soak/browser.spec.ts` (`npm run test:soak`), `tests/fuzz/fuzz.spec.ts`
  (`npm run test:fuzz`), and `tests/architecture.node-test.ts` /
  `tests/biome-plugins.node-test.ts` (`npm run test:architecture`).
