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
- **Game.** Truth labels are disabled in the game until the student answers, and `vertexRevealedProperty` hides the
  displaced-vertex marker, which only K⁰_S events have. The lifetime section is shown in Explore only.
- **Fit the displayed sample.** Pair and stream modes share the growing histograms. Full mode
  uses separate pre-binned counts. `fitStateProperty` is `idle`, `ok`, `tooFew` or `unresolved`. Mode changes and new
  histogram contents return it to `idle`, and `fitZ()` pauses the stream. Changing resolution repeats
  an existing fit. Keep σ fixed during each minimization because it trades off against Γ.

## CMS data pipeline

Run `python3 -I scripts/cms/fetch_dimuons.py` from the repo. It reuses the CSV in
the cache directory beside the script if present. Move the cached copy aside for a fresh download.
Keep both outputs in `src/bump-hunt/model/data/` together.

- The script computes the bins in `spectrum.json` **after** quantizing the momenta.
  This keeps the static spectrum comparable to a student's complete stream.
- `DimuonDataset.ts` loads `dimuons.json` dynamically. Default pair mode requests it on model
  construction. Mode changes share one pending load; a failed one is forgotten so Try again can repeat it. Each event has two little-endian triples (unsigned 16-bit log pT, signed
  16-bit η and φ), plus the first charge in a separate bitset. Preserve the header scales
  and the packer's muon mass when changing the decoder. The rounded Event Display mass differs.

## Accessibility

The stroked track hit area is 12 px wide. Next track offers keyboard selection.
Each readout group has an accessible paragraph bound to the same strings it draws (`trackDetailsNode`,
`kShortDetailsNode`, `detailsNode`, `outcomeNode`), and announcements reuse those strings. An accessible paragraph
must never be empty: SceneryStack asserts on it. The Event Display summary lists tracks, ECAL and HCAL deposits and
muon-chamber signals, so the game can be played from it.

Nodes that lay out text by hand must depend on every string they draw, or they keep the old language.

## Testing

- Event Display tests check signatures, the circle and sagitta estimates, the inverse dependence
  of radius on B for a replayed event, kaon banking and game scoring.
- `tests/bump-hunt/realData.test.ts` re-bins the decoded sample, checks the peaks marked
  `clearPeak`, fits the real Z region and guards against counting a pair twice.
  `tests/bump-hunt/zFit.test.ts` checks profile normalization, recovery of a synthetic peak
  and the empty-window case. `tests/bump-hunt/BumpHuntModel.test.ts` covers the fit states, shared and failed loads.
- `tests/browser/readouts.spec.ts` checks announcements, slider keys, the retry and language changes in Chromium.
- Energy Frontier tests compare the Bevatron and LHC examples and the high-energy scaling.
  `tests/memory-leak.test.ts` exercises `DetectorNode`, `MassSpectrumChartNode` and `SqrtSChartNode`.
