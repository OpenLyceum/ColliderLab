import { toFixed } from "scenerystack/dot";
import { PAIR_CALCULATOR_PANEL_SETTINGS } from "../../ColliderLabConstants.js";
/**
 * PairCalculatorPanel.ts
 *
 * "One pair at a time" bench: the two muons' four-vectors, their sum, and
 * the invariant mass worked out from m² = (E₁+E₂)² − |p⃗₁+p⃗₂|². The student
 * adds the result to the histogram, then asks for the next event.
 */

import { DerivedProperty, Multilink, PatternStringProperty } from "scenerystack/axon";
import { StringUtils } from "scenerystack/phetcommon";
import { GridBox, HBox, type Node, Text, VBox } from "scenerystack/scenery";
import { RectangularPushButton } from "scenerystack/sun";
import { Utterance } from "scenerystack/utterance-queue";
import ColliderLabColors from "../../ColliderLabColors.js";
import { BUMP_HUNT_LAYOUT, FONTS } from "../../ColliderLabConstants.js";
import { FLAT_PANEL_PUSH_BUTTON_OPTIONS, LIGHT_SURFACE_TEXT_FILL } from "../../common/ColliderLabButtonOptions.js";
import { ColliderLabPanel } from "../../common/ColliderLabPanel.js";
import type { FourVector } from "../../common/model/FourVector.js";
import { StringManager } from "../../i18n/StringManager.js";
import type { BumpHuntModel } from "../model/BumpHuntModel.js";

const MONO = "13px monospace";

export class PairCalculatorPanel extends ColliderLabPanel {
  public readonly addButton: RectangularPushButton;
  public readonly nextButton: RectangularPushButton;
  /** Carries both four-vectors, their sum and the mass as an accessible paragraph. */
  public readonly detailsNode: Node;

  public constructor(model: BumpHuntModel, width: number) {
    const strings = StringManager.getInstance().getBumpHuntStrings();
    const a11y = StringManager.getInstance().getBumpHuntA11yStrings();

    const cell = (text: string | Text, bold = false): Node =>
      typeof text === "string"
        ? new Text(text, { font: bold ? FONTS.PANEL_BOLD : MONO, fill: ColliderLabColors.textColorProperty })
        : text;

    const grid = new GridBox({
      xSpacing: BUMP_HUNT_LAYOUT.PAIR_GRID_X_SPACING,
      ySpacing: BUMP_HUNT_LAYOUT.PAIR_GRID_Y_SPACING,
      xAlign: "right",
    });

    const sumProperty = new DerivedProperty([model.currentEventProperty], (event) => {
      if (!event) {
        return null;
      }
      return event.muons[0].fourVector.plus(event.muons[1].fourVector);
    });
    const fixed = (value: number, digits: number = PAIR_CALCULATOR_PANEL_SETTINGS.DEFAULT_DIGITS): string =>
      toFixed(value, digits);
    const massSquaredProperty = new DerivedProperty([sumProperty], (sum) =>
      sum ? fixed(sum.mass ** 2, PAIR_CALCULATOR_PANEL_SETTINGS.MASS_SQUARED_PROPERTY_DIGITS) : "—",
    );
    const massProperty = new DerivedProperty([sumProperty], (sum) =>
      sum ? fixed(sum.mass, PAIR_CALCULATOR_PANEL_SETTINGS.MASS_FIXED_DIGITS) : "—",
    );

    const rebuild = (): void => {
      const event = model.currentEventProperty.value;
      const sum = sumProperty.value;
      const header = ["", strings.energyStringProperty.value, "px", "py", "pz", strings.chargeStringProperty.value];
      const rows: Node[][] = [header.map((h) => cell(h, true))];
      const row = (label: string, v: FourVector | null, charge: string, fill = ColliderLabColors.textColorProperty) => {
        rows.push([
          new Text(label, { font: FONTS.PANEL_BOLD, fill }),
          ...(v ? [v.energy, v.px, v.py, v.pz].map((n) => cell(fixed(n))) : [cell("—"), cell(""), cell(""), cell("")]),
          new Text(charge, { font: MONO, fill }),
        ]);
      };
      if (event) {
        const [m1, m2] = event.muons;
        const chargeFill = (q: number) =>
          q > 0 ? ColliderLabColors.positiveChargeColorProperty : ColliderLabColors.negativeChargeColorProperty;
        row(strings.muon1StringProperty.value, m1.fourVector, m1.charge > 0 ? "+" : "−", chargeFill(m1.charge));
        row(strings.muon2StringProperty.value, m2.fourVector, m2.charge > 0 ? "+" : "−", chargeFill(m2.charge));
      } else {
        row(strings.muon1StringProperty.value, null, "");
        row(strings.muon2StringProperty.value, null, "");
      }
      row(strings.sumStringProperty.value, sum, sum ? "0" : "");
      for (const child of grid.children) {
        child.disposeSubtree();
      }
      grid.rows = rows;
    };
    // Every string shown in the grid is a dependency, or some cells would keep the old language.
    Multilink.multilinkAny(
      [
        model.currentEventProperty,
        strings.muon1StringProperty,
        strings.muon2StringProperty,
        strings.sumStringProperty,
        strings.energyStringProperty,
        strings.chargeStringProperty,
      ],
      rebuild,
    );
    grid.accessibleParagraph = new DerivedProperty(
      [
        model.currentEventProperty,
        sumProperty,
        massSquaredProperty,
        massProperty,
        a11y.pairDetailsPatternStringProperty,
        a11y.noPairStringProperty,
      ],
      (event, sum, massSquared, mass, pattern, noPair) => {
        if (!(event && sum)) {
          return noPair;
        }
        const [m1, m2] = event.muons;
        const [v1, v2] = [m1.fourVector, m2.fourVector];
        return StringUtils.fillIn(pattern, {
          charge1: m1.charge > 0 ? "+1" : "−1",
          e1: fixed(v1.energy),
          px1: fixed(v1.px),
          py1: fixed(v1.py),
          pz1: fixed(v1.pz),
          charge2: m2.charge > 0 ? "+1" : "−1",
          e2: fixed(v2.energy),
          px2: fixed(v2.px),
          py2: fixed(v2.py),
          pz2: fixed(v2.pz),
          e: fixed(sum.energy),
          px: fixed(sum.px),
          py: fixed(sum.py),
          pz: fixed(sum.pz),
          massSquared,
          mass,
        });
      },
    );

    const massSquaredText = new Text(
      new PatternStringProperty(strings.massSquaredPatternStringProperty, { value: massSquaredProperty }),
      { font: FONTS.PANEL, fill: ColliderLabColors.textColorProperty, maxWidth: width },
    );
    const massText = new Text(new PatternStringProperty(strings.massPatternStringProperty, { value: massProperty }), {
      font: FONTS.PAIR_MASS,
      fill: ColliderLabColors.accentColorProperty,
      maxWidth: width,
    });

    const button = (
      label: typeof strings.nextEventStringProperty,
      accessibleName: typeof a11y.controls.addStringProperty,
      listener: () => void,
    ) =>
      new RectangularPushButton({
        ...FLAT_PANEL_PUSH_BUTTON_OPTIONS,
        content: new Text(label, {
          font: FONTS.PANEL,
          fill: LIGHT_SURFACE_TEXT_FILL,
          maxWidth: width / 2 - BUMP_HUNT_LAYOUT.PAIR_BUTTON_INSET,
        }),
        listener,
        accessibleName,
      });
    const pairUtterance = new Utterance();
    const addButton = button(strings.addToHistogramStringProperty, a11y.controls.addStringProperty, () => {
      model.addCurrentEvent();
      pairUtterance.alert = StringUtils.fillIn(a11y.responses.pairAddedPatternStringProperty.value, {
        mass: massProperty.value,
        count: model.filledCountProperty.value,
      });
      addButton.addAccessibleContextResponse(pairUtterance);
    });
    const nextButton = button(strings.nextEventStringProperty, a11y.controls.nextStringProperty, () => {
      model.nextEvent();
      pairUtterance.alert = StringUtils.fillIn(a11y.responses.nextPairPatternStringProperty.value, {
        massSquared: massSquaredProperty.value,
        mass: massProperty.value,
      });
      nextButton.addAccessibleContextResponse(pairUtterance);
    });
    Multilink.multilink([model.currentEventProperty, model.currentEventAddedProperty], (event, added) => {
      addButton.enabled = event !== null && !added;
      nextButton.enabled = event !== null;
    });

    super(
      new VBox({
        spacing: BUMP_HUNT_LAYOUT.PAIR_PANEL_SPACING,
        align: "left",
        children: [
          grid,
          massSquaredText,
          massText,
          new HBox({
            spacing: BUMP_HUNT_LAYOUT.PAIR_GRID_X_SPACING,
            children: [addButton, nextButton],
          }),
        ],
      }),
      { minWidth: width, maxWidth: width },
    );
    this.addButton = addButton;
    this.nextButton = nextButton;
    this.detailsNode = grid;
  }
}
