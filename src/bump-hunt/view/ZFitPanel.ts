import { toFixed } from "scenerystack/dot";
import { Z_FIT_PANEL_SETTINGS } from "../../ColliderLabConstants.js";
/**
 * ZFitPanel.ts
 *
 * Fits the Z peak and reports m_Z, Γ and τ = ħ/Γ, beside the PDG values.
 * The detector-resolution control shows how much of the observed width is
 * the detector rather than the Z: at σ = 0 the fit attributes everything to Γ.
 */

import { PatternStringProperty } from "scenerystack/axon";
import { type Node, RichText, Text, VBox } from "scenerystack/scenery";
import { NumberControl } from "scenerystack/scenery-phet";
import { RectangularPushButton } from "scenerystack/sun";
import { Utterance } from "scenerystack/utterance-queue";
import ColliderLabColors from "../../ColliderLabColors.js";
import { BUMP_HUNT, BUMP_HUNT_LAYOUT, FONTS } from "../../ColliderLabConstants.js";
import { FLAT_PANEL_PUSH_BUTTON_OPTIONS, LIGHT_SURFACE_TEXT_FILL } from "../../common/ColliderLabButtonOptions.js";
import { COLLIDER_LAB_NUMBER_CONTROL_OPTIONS } from "../../common/ColliderLabControlOptions.js";
import { ColliderLabPanel } from "../../common/ColliderLabPanel.js";
import { StringManager } from "../../i18n/StringManager.js";
import { type BumpHuntModel, RESOLUTION_RANGE } from "../model/BumpHuntModel.js";
import { PDG_Z_MASS_GEV, PDG_Z_WIDTH_GEV } from "../model/zFit.js";
import { createFitText } from "./fitText.js";

export class ZFitPanel extends ColliderLabPanel {
  public readonly resolutionControl: NumberControl;
  public readonly fitButton: RectangularPushButton;
  /** Carries the outcome of the fit as an accessible paragraph. */
  public readonly outcomeNode: Node;

  public constructor(model: BumpHuntModel, width: number) {
    const strings = StringManager.getInstance().getBumpHuntStrings();
    const a11y = StringManager.getInstance().getBumpHuntA11yStrings();
    const textOptions = {
      font: FONTS.PANEL,
      fill: ColliderLabColors.textColorProperty,
      maxWidth: width - BUMP_HUNT_LAYOUT.FIT_CONTENT_INSET,
    };

    const title = new Text(strings.fitTitleStringProperty, { ...textOptions, font: FONTS.PANEL_BOLD });

    const resolutionControl = new NumberControl(
      strings.resolutionStringProperty,
      model.resolutionProperty,
      RESOLUTION_RANGE,
      {
        ...COLLIDER_LAB_NUMBER_CONTROL_OPTIONS,
        delta: BUMP_HUNT.RESOLUTION_DELTA,
        titleNodeOptions: { ...textOptions, maxWidth: width - BUMP_HUNT_LAYOUT.FIT_LABEL_INSET },
        numberDisplayOptions: {
          decimalPlaces: 1,
          valuePattern: `{{value}} ${strings.gevUnitStringProperty.value}`,
        },
        accessibleName: a11y.controls.resolutionStringProperty,
        accessibleHelpText: a11y.controls.resolutionHelpTextStringProperty,
      },
    );

    const fitText = createFitText(model);
    const fitUtterance = new Utterance();
    const fitButton = new RectangularPushButton({
      ...FLAT_PANEL_PUSH_BUTTON_OPTIONS,
      content: new Text(strings.fitZStringProperty, { font: FONTS.PANEL, fill: LIGHT_SURFACE_TEXT_FILL }),
      listener: () => {
        model.viewRangeProperty.value = "z";
        model.fitZ();
        fitUtterance.alert = fitText.descriptionStringProperty.value;
        fitButton.addAccessibleContextResponse(fitUtterance);
      },
      accessibleName: a11y.controls.fitStringProperty,
      accessibleHelpText: a11y.controls.fitHelpTextStringProperty,
    });

    const massText = new Text(fitText.massStringProperty, textOptions);
    const widthText = new Text(fitText.widthStringProperty, textOptions);
    const lifetimeText = new Text(fitText.lifetimeStringProperty, {
      ...textOptions,
      font: FONTS.PANEL_BOLD,
      fill: ColliderLabColors.fitCurveColorProperty,
    });
    const pdgText = new Text(
      new PatternStringProperty(strings.fitPdgPatternStringProperty, {
        mass: toFixed(PDG_Z_MASS_GEV, Z_FIT_PANEL_SETTINGS.PDG_TEXT_DECIMAL_PLACES),
        width: toFixed(PDG_Z_WIDTH_GEV, Z_FIT_PANEL_SETTINGS.PDG_TEXT_DECIMAL_PLACES),
      }),
      { ...textOptions, font: FONTS.CREDIT, opacity: BUMP_HUNT_LAYOUT.PDG_OPACITY },
    );
    const problemText = new RichText(fitText.problemStringProperty, {
      font: FONTS.PANEL,
      fill: ColliderLabColors.textColorProperty,
      lineWrap: width - BUMP_HUNT_LAYOUT.FIT_LABEL_INSET - BUMP_HUNT_LAYOUT.FIT_CONTENT_INSET,
    });

    const results = new VBox({
      spacing: Z_FIT_PANEL_SETTINGS.RESULTS_SPACING,
      align: "left",
      children: [massText, widthText, lifetimeText, pdgText],
    });
    model.fitStateProperty.link(({ status }) => {
      results.visible = status === "ok";
      problemText.visible = status === "tooFew" || status === "unresolved";
    });
    title.accessibleParagraph = fitText.descriptionStringProperty;

    super(
      new VBox({
        spacing: Z_FIT_PANEL_SETTINGS.PANEL_SPACING,
        align: "left",
        children: [title, resolutionControl, fitButton, problemText, results],
      }),
      { minWidth: width, maxWidth: width },
    );
    this.resolutionControl = resolutionControl;
    this.fitButton = fitButton;
    this.outcomeNode = title;
  }
}
