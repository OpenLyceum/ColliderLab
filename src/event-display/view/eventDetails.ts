/**
 * eventDetails.ts
 *
 * What the detector recorded, in words: tracks, ECAL and HCAL deposits, muon
 * chamber signals and missing pT. These are the clues a sighted student reads
 * off the display, so the identification game can be played from them.
 */
import { DerivedProperty, PatternStringProperty, type TReadOnlyProperty } from "scenerystack/axon";
import { toFixed } from "scenerystack/dot";
import { StringManager } from "../../i18n/StringManager.js";
import type { EventDisplayModel } from "../model/EventDisplayModel.js";
import type { DetectorEvent } from "../model/EventGenerator.js";

export function createEventDetailsProperty(model: EventDisplayModel): TReadOnlyProperty<string> {
  const a11y = StringManager.getInstance().getEventDisplayA11yStrings();
  const from = (read: (event: DetectorEvent) => number | string) => new DerivedProperty([model.eventProperty], read);
  return new PatternStringProperty(a11y.currentDetailsPatternStringProperty, {
    tracks: from((e) => e.tracks.length),
    ecal: from((e) => e.deposits.filter((d) => d.layer === "ecal").length),
    hcal: from((e) => e.deposits.filter((d) => d.layer === "hcal").length),
    muons: from((e) => e.muonHits.length),
    missing: from((e) => toFixed(Math.hypot(e.missingPt.x, e.missingPt.y), 0)),
  });
}
