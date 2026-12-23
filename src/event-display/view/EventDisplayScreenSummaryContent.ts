/**
 * EventDisplayScreenSummaryContent.ts
 *
 * Screen summary; current details list what each detector layer recorded and
 * give the missing transverse momentum.
 */

import { ScreenSummaryContent } from "scenerystack/sim";
import { StringManager } from "../../i18n/StringManager.js";
import type { EventDisplayModel } from "../model/EventDisplayModel.js";
import { createEventDetailsProperty } from "./eventDetails.js";

export class EventDisplayScreenSummaryContent extends ScreenSummaryContent {
  public constructor(model: EventDisplayModel) {
    const a11y = StringManager.getInstance().getEventDisplayA11yStrings();
    super({
      playAreaContent: a11y.screenSummary.playAreaStringProperty,
      controlAreaContent: a11y.screenSummary.controlAreaStringProperty,
      currentDetailsContent: createEventDetailsProperty(model),
      interactionHintContent: a11y.screenSummary.interactionHintStringProperty,
    });
  }
}
