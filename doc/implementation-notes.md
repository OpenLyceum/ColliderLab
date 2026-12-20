# Collider Lab — Implementation Notes

See [the model](model.md) for physics, data sources and the reconstruction limits.

## Architecture

`EventDisplayModel` owns truth particles, their detector response, the selected track, the
bank of kaon times and the guessing game. `DetectorNode` draws layers over the same event.
`BumpHuntModel` owns a separate CMS sample and two pairs of histograms. `EnergyFrontierModel`
derives both curves' readouts from a beam species and the logarithm of total beam energy.

## Key design decisions

- **Seeding.** Each event gets its own seed, used for generation and detector smearing. Changing B
  re-runs only the detector simulation with that seed, so the same particles re-bend.
- **Layered detector & radial scale.** `DetectorNode` orchestrates six layer modules under
  `src/event-display/view/detector/` and shares `radialScale.ts` so the tracker is drawn at a
  uniform scale (circles stay circles, the fit overlay matches the hits) while the outer detector
  is compressed. The tracker zoom uses one uniform scale.
- **Preferences & read-only state.** `showDetectorLabelsProperty` (seeded by
  `?showDetectorLabels=true|false` in `src/preferences/colliderLabQueryParameters.ts`) is passed
  explicitly from `src/main.ts` into `EventDisplayScreen` → `EventDisplayScreenView` →
  `DetectorNode` → `DetectorChromeLayer`. Game score state (`EventDisplayModel`) and Z fit results
  (`BumpHuntModel`) are exposed read-only.
- **Game.** Truth labels are disabled in the game until the student answers.
- **Fit the displayed sample.** Pair and stream modes share the growing histograms. Full mode
  uses separate pre-binned counts. Mode changes invalidate the fit. Changing resolution repeats
  an existing fit. Keep σ fixed during each minimization because it trades off against Γ.

## CMS data pipeline

Run `python3 -I scripts/cms/fetch_dimuons.py` from the repo. It reuses the CSV in
the cache directory beside the script if present. Move the cached copy aside for a fresh download.
Keep both outputs in `src/bump-hunt/model/data/` together.

- The script computes the bins in `spectrum.json` **after** quantizing the momenta.
  This keeps the static spectrum comparable to a student's complete stream.
- `DimuonDataset.ts` loads `dimuons.json` dynamically. Default pair mode requests it on model
  construction. Each event has two little-endian triples (unsigned 16-bit log pT, signed
  16-bit η and φ), plus the first charge in a separate bitset. Preserve the header scales
  and the packer's muon mass when changing the decoder. The rounded Event Display mass differs.

## Accessibility

The stroked track hit area is 12 px wide. Next track offers keyboard selection.
The screen announces a selection and whether a guess was right or wrong.

## Testing

- Event Display tests check signatures, the circle and sagitta estimates, the inverse dependence
  of radius on B for a replayed event, kaon banking and game scoring.
- `tests/bump-hunt/realData.test.ts` re-bins the decoded sample, checks the peaks marked
  `clearPeak`, fits the real Z region and guards against counting a pair twice.
  `tests/bump-hunt/zFit.test.ts` checks profile normalization, recovery of a synthetic peak
  and the empty-window case.
- Energy Frontier tests compare the Bevatron and LHC examples and the high-energy scaling.
  `tests/memory-leak.test.ts` exercises `DetectorNode`, `MassSpectrumChartNode` and `SqrtSChartNode`.
