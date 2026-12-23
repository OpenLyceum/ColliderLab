/**
 * BumpHuntScreenSummaryContent.ts
 *
 * Accessible screen summary for Bump Hunt. The current-details paragraph
 * tracks how many events the displayed histogram holds, the mass range on
 * view and the Z fit.
 */
import { DerivedProperty, PatternStringProperty } from "scenerystack/axon";
import { ScreenSummaryContent } from "scenerystack/sim";
import { StringManager } from "../../i18n/StringManager.js";
import type { BumpHuntModel } from "../model/BumpHuntModel.js";
import { createFitText } from "./fitText.js";

export class BumpHuntScreenSummaryContent extends ScreenSummaryContent {
  public constructor(model: BumpHuntModel) {
    const strings = StringManager.getInstance().getBumpHuntStrings();
    const a11y = StringManager.getInstance().getBumpHuntA11yStrings();
    super({
      playAreaContent: a11y.screenSummary.playAreaStringProperty,
      controlAreaContent: a11y.screenSummary.controlAreaStringProperty,
      currentDetailsContent: new PatternStringProperty(a11y.currentDetailsPatternStringProperty, {
        count: new DerivedProperty([model.displayedCountProperty], (count) => count.toLocaleString()),
        range: new DerivedProperty(
          [model.viewRangeProperty, strings.viewFullStringProperty, strings.viewZStringProperty],
          (range, full, z) => (range === "full" ? full : z),
        ),
        fit: createFitText(model).descriptionStringProperty,
      }),
      interactionHintContent: a11y.screenSummary.interactionHintStringProperty,
    });
  }
}
