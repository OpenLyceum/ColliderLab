/**
 * fitText.ts
 *
 * The Z fit in words: the lines the fit panel shows, and one description of
 * the whole outcome for the panel's accessible paragraph, the announcement
 * after a fit and the screen summary.
 */
import { DerivedProperty, PatternStringProperty, type TReadOnlyProperty } from "scenerystack/axon";
import { toFixed } from "scenerystack/dot";
import { StringUtils } from "scenerystack/phetcommon";
import { Z_FIT, Z_FIT_PANEL_SETTINGS } from "../../ColliderLabConstants.js";
import { StringManager } from "../../i18n/StringManager.js";
import type { BumpHuntModel } from "../model/BumpHuntModel.js";
import type { ZFitResult } from "../model/zFit.js";

export type FitText = {
  readonly massStringProperty: TReadOnlyProperty<string>;
  readonly widthStringProperty: TReadOnlyProperty<string>;
  readonly lifetimeStringProperty: TReadOnlyProperty<string>;
  /** Why there is no result, or "" when there is one or no fit was asked for. */
  readonly problemStringProperty: TReadOnlyProperty<string>;
  readonly descriptionStringProperty: TReadOnlyProperty<string>;
};

export function createFitText(model: BumpHuntModel): FitText {
  const strings = StringManager.getInstance().getBumpHuntStrings();
  const a11y = StringManager.getInstance().getBumpHuntA11yStrings();
  const pick = (read: (result: ZFitResult) => string) =>
    new DerivedProperty([model.fitResultProperty], (result) => (result ? read(result) : "—"));

  const massStringProperty = new PatternStringProperty(strings.fitMassPatternStringProperty, {
    value: pick((r) => toFixed(r.mass, Z_FIT_PANEL_SETTINGS.MASS_VALUE_DECIMAL_PLACES)),
    error: pick((r) => toFixed(r.massError, Z_FIT_PANEL_SETTINGS.MASS_ERROR_DECIMAL_PLACES)),
  });
  const widthStringProperty = new PatternStringProperty(strings.fitWidthPatternStringProperty, {
    value: pick((r) => toFixed(r.width, Z_FIT_PANEL_SETTINGS.WIDTH_VALUE_DECIMAL_PLACES)),
    error: pick((r) => toFixed(r.widthError, Z_FIT_PANEL_SETTINGS.WIDTH_ERROR_DECIMAL_PLACES)),
  });
  const lifetimeStringProperty = new PatternStringProperty(strings.fitLifetimePatternStringProperty, {
    value: pick((r) => toFixed(r.lifetime / Z_FIT.DISPLAY_LIFETIME_SCALE, 1)),
  });
  const problemStringProperty = new DerivedProperty(
    [model.fitStateProperty, strings.fitTooFewStringProperty, strings.fitUnresolvedStringProperty],
    ({ status }, tooFew, unresolved) => (status === "tooFew" ? tooFew : status === "unresolved" ? unresolved : ""),
  );
  // From the state itself, not problemStringProperty, which can lag it for a moment and leave an empty paragraph.
  const descriptionStringProperty = new DerivedProperty(
    [
      model.fitStateProperty,
      massStringProperty,
      widthStringProperty,
      lifetimeStringProperty,
      strings.fitTooFewStringProperty,
      strings.fitUnresolvedStringProperty,
      a11y.fitDetailsPatternStringProperty,
      a11y.noFitStringProperty,
    ],
    ({ status }, mass, width, lifetime, tooFew, unresolved, pattern, noFit) =>
      ({
        idle: noFit,
        ok: StringUtils.fillIn(pattern, { results: [mass, width, lifetime].join("; ") }),
        tooFew,
        unresolved,
      })[status],
  );
  return {
    massStringProperty,
    widthStringProperty,
    lifetimeStringProperty,
    problemStringProperty,
    descriptionStringProperty,
  };
}
