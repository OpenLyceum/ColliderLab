import { roundSymmetric, toFixed } from "scenerystack/dot";
import { ENERGY_FRONTIER_SCREEN_VIEW_SETTINGS } from "../../ColliderLabConstants.js";
/**
 * EnergyFrontierScreenView.ts
 *
 * √s chart on the left; beam choice, energy slider, readouts and the
 * "what can each make" list on the right.
 */

import { DerivedProperty, Multilink, PatternStringProperty } from "scenerystack/axon";
import { type EmptySelfOptions, optionize } from "scenerystack/phet-core";
import { StringUtils } from "scenerystack/phetcommon";
import { GridBox, Node, RichText, Text, VBox } from "scenerystack/scenery";
import { ResetAllButton } from "scenerystack/scenery-phet";
import { ScreenView, type ScreenViewOptions } from "scenerystack/sim";
import { AquaRadioButtonGroup, HSlider } from "scenerystack/sun";
import { Utterance } from "scenerystack/utterance-queue";
import ColliderLabColors from "../../ColliderLabColors.js";
import {
  CONTROLS,
  ENERGY_FRONTIER,
  ENERGY_FRONTIER_LAYOUT,
  FONTS,
  SCREEN_VIEW_MARGIN,
} from "../../ColliderLabConstants.js";
import { FLAT_RESET_ALL_BUTTON_OPTIONS } from "../../common/ColliderLabButtonOptions.js";
import { COLLIDER_LAB_SLIDER_OPTIONS } from "../../common/ColliderLabControlOptions.js";
import { ColliderLabPanel } from "../../common/ColliderLabPanel.js";
import { StringManager } from "../../i18n/StringManager.js";
import { type EnergyFrontierModel, LOG_ENERGY_RANGE, thresholdsFor } from "../model/EnergyFrontierModel.js";
import { EnergyFrontierScreenSummaryContent } from "./EnergyFrontierScreenSummaryContent.js";
import { SqrtSChartNode } from "./SqrtSChartNode.js";

const { RIGHT_WIDTH } = ENERGY_FRONTIER_LAYOUT;

/** 12345 → "1.2 × 10⁴"-style RichText for big energies, plain below ENERGY_FRONTIER.SCIENTIFIC_THRESHOLD. */
function formatEnergy(value: number): string {
  if (value < ENERGY_FRONTIER.SCIENTIFIC_THRESHOLD) {
    return value < ENERGY_FRONTIER.SMALL_VALUE_THRESHOLD
      ? toFixed(value, ENERGY_FRONTIER_SCREEN_VIEW_SETTINGS.FORMAT_ENERGY_DECIMAL_PLACES)
      : toFixed(value, 0);
  }
  const exponent = Math.floor(Math.log10(value));
  return `${toFixed(value / 10 ** exponent, 1)} × 10<sup>${exponent}</sup>`;
}

export type EnergyFrontierScreenViewOptions = ScreenViewOptions;

export class EnergyFrontierScreenView extends ScreenView {
  public constructor(model: EnergyFrontierModel, providedOptions?: EnergyFrontierScreenViewOptions) {
    const options = optionize<EnergyFrontierScreenViewOptions, EmptySelfOptions, ScreenViewOptions>()(
      { screenSummaryContent: new EnergyFrontierScreenSummaryContent(model) },
      providedOptions,
    );
    super(options);
    const strings = StringManager.getInstance().getEnergyFrontierStrings();
    const a11y = StringManager.getInstance().getEnergyFrontierA11yStrings();
    const text = (s: typeof strings.beamTitleStringProperty, bold = false) =>
      new Text(s, {
        font: bold ? FONTS.PANEL_BOLD : FONTS.PANEL,
        fill: ColliderLabColors.textColorProperty,
        maxWidth: RIGHT_WIDTH - ENERGY_FRONTIER_LAYOUT.TEXT_MAX_WIDTH_INSET,
      });
    const rich = (bold = false) =>
      new RichText("", {
        font: bold ? FONTS.PANEL_BOLD : FONTS.PANEL,
        fill: ColliderLabColors.textColorProperty,
        lineWrap: RIGHT_WIDTH - ENERGY_FRONTIER_LAYOUT.RICH_LINE_WRAP_INSET,
      });

    const chartWidth =
      this.layoutBounds.width - RIGHT_WIDTH - 3 * SCREEN_VIEW_MARGIN - ENERGY_FRONTIER_LAYOUT.CHART_WIDTH_EXTRA;
    const chart = new SqrtSChartNode(
      model,
      chartWidth,
      this.layoutBounds.height - ENERGY_FRONTIER_LAYOUT.CHART_HEIGHT_INSET,
    );
    chart.x = this.layoutBounds.minX + SCREEN_VIEW_MARGIN + ENERGY_FRONTIER_LAYOUT.CHART_X_OFFSET;
    chart.y = this.layoutBounds.minY + SCREEN_VIEW_MARGIN;

    const beamGroup = new AquaRadioButtonGroup(
      model.beamProperty,
      [
        {
          value: "proton",
          createNode: () => text(strings.protonStringProperty),
          options: { accessibleName: strings.protonStringProperty },
        },
        {
          value: "electron",
          createNode: () => text(strings.electronStringProperty),
          options: { accessibleName: strings.electronStringProperty },
        },
      ] as const,
      {
        orientation: "horizontal",
        spacing: ENERGY_FRONTIER_LAYOUT.BEAM_RADIO_SPACING,
        radioButtonOptions: { radius: CONTROLS.RADIO_RADIUS },
        accessibleName: a11y.controls.beamStringProperty,
        accessibleHelpText: a11y.controls.beamHelpTextStringProperty,
      },
    );
    const beamChangedUtterance = new Utterance({ alert: a11y.responses.beamChangedStringProperty });
    model.beamProperty.lazyLink(() => {
      this.addAccessibleContextResponse(beamChangedUtterance);
    });
    const spokenEnergyProperty = new PatternStringProperty(a11y.controls.energyValuePatternStringProperty, {
      value: new DerivedProperty([model.beamEnergyProperty], (energy) =>
        energy.toLocaleString(undefined, {
          maximumSignificantDigits: ENERGY_FRONTIER.SPOKEN_ENERGY_SIGNIFICANT_FIGURES,
        }),
      ),
    });
    const slider = new HSlider(model.logEnergyProperty, LOG_ENERGY_RANGE, {
      ...COLLIDER_LAB_SLIDER_OPTIONS,
      constrainValue: (v: number) =>
        roundSymmetric(v / ENERGY_FRONTIER.LOG_SLIDER_KEYBOARD_STEP) * ENERGY_FRONTIER.LOG_SLIDER_KEYBOARD_STEP,
      keyboardStep: ENERGY_FRONTIER.LOG_SLIDER_KEYBOARD_STEP,
      shiftKeyboardStep: ENERGY_FRONTIER.LOG_SLIDER_SHIFT_STEP,
      pageKeyboardStep: ENERGY_FRONTIER.LOG_SLIDER_PAGE_STEP,
      pdomCreateAriaValueText: () => spokenEnergyProperty.value,
      pdomDependencies: [spokenEnergyProperty],
      accessibleName: a11y.controls.energyStringProperty,
      accessibleHelpText: a11y.controls.energyHelpTextStringProperty,
    });
    const energyText = rich(true);
    const fixedText = rich();
    fixedText.fill = ColliderLabColors.histogramFillColorProperty;
    const colliderText = rich();
    colliderText.fill = ColliderLabColors.fitCurveColorProperty;
    const equivalentText = rich();

    const reachGrid = new GridBox({
      xSpacing: ENERGY_FRONTIER_SCREEN_VIEW_SETTINGS.REACH_GRID_X_SPACING,
      ySpacing: ENERGY_FRONTIER_SCREEN_VIEW_SETTINGS.REACH_GRID_Y_SPACING,
      xAlign: "left",
    });
    const mark = (ok: boolean) =>
      new Text(ok ? "✓" : "✗", {
        font: FONTS.PANEL_BOLD,
        fill: ok ? ColliderLabColors.goodColorProperty : ColliderLabColors.badColorProperty,
      });

    Multilink.multilinkAny(
      [
        model.beamProperty,
        model.beamEnergyProperty,
        model.fixedTargetProperty,
        model.colliderProperty,
        model.equivalentProperty,
        // Every pattern used below, or some lines would keep the old language.
        strings.beamEnergyPatternStringProperty,
        strings.fixedPatternStringProperty,
        strings.colliderPatternStringProperty,
        strings.equivalentPatternStringProperty,
      ],
      () => {
        const beam = model.beamProperty.value;
        const energy = model.beamEnergyProperty.value;
        const fixed = model.fixedTargetProperty.value;
        const collider = model.colliderProperty.value;
        const equivalent = model.equivalentProperty.value;
        energyText.string = StringUtils.fillIn(strings.beamEnergyPatternStringProperty.value, {
          value: formatEnergy(energy),
        });
        fixedText.string = StringUtils.fillIn(strings.fixedPatternStringProperty.value, { value: formatEnergy(fixed) });
        colliderText.string = StringUtils.fillIn(strings.colliderPatternStringProperty.value, {
          value: formatEnergy(collider),
        });
        equivalentText.string = StringUtils.fillIn(strings.equivalentPatternStringProperty.value, {
          value: formatEnergy(equivalent),
        });
        for (const child of reachGrid.children) {
          child.disposeSubtree();
        }
        reachGrid.rows = [
          [
            new Text("", { font: FONTS.PANEL }),
            text(strings.fixedCurveStringProperty),
            text(strings.colliderCurveStringProperty),
          ],
          ...thresholdsFor(beam, "fixed").map((fixedThreshold, i) => {
            const colliderThreshold = thresholdsFor(beam, "collider")[i] ?? fixedThreshold;
            return [
              text(strings[`${fixedThreshold.id}StringProperty`]),
              mark(fixed >= fixedThreshold.sqrtS),
              mark(collider >= colliderThreshold.sqrtS),
            ];
          }),
        ];
      },
    );
    const note = new RichText(strings.partonNoteStringProperty, {
      font: FONTS.SMALL_ITALIC,
      fill: ColliderLabColors.textColorProperty,
      opacity: ENERGY_FRONTIER_LAYOUT.PARTON_NOTE_OPACITY,
      lineWrap: RIGHT_WIDTH - ENERGY_FRONTIER_LAYOUT.RICH_LINE_WRAP_INSET,
    });

    const panel = new ColliderLabPanel(
      new VBox({
        spacing: ENERGY_FRONTIER_LAYOUT.PANEL_SPACING,
        align: "left",
        children: [
          text(strings.beamTitleStringProperty, true),
          beamGroup,
          text(strings.beamEnergyStringProperty),
          slider,
          energyText,
          fixedText,
          colliderText,
          equivalentText,
          text(strings.reachTitleStringProperty, true),
          reachGrid,
          note,
        ],
      }),
      { minWidth: RIGHT_WIDTH, maxWidth: RIGHT_WIDTH },
    );
    panel.boundsProperty.link(() => {
      panel.right = this.layoutBounds.maxX - SCREEN_VIEW_MARGIN;
      panel.top = this.layoutBounds.minY + ENERGY_FRONTIER_LAYOUT.RIGHT_COLUMN_TOP_INSET;
    });

    const resetAllButton = new ResetAllButton({
      ...FLAT_RESET_ALL_BUTTON_OPTIONS,
      listener: () => model.reset(),
      right: this.layoutBounds.maxX - SCREEN_VIEW_MARGIN,
      bottom: this.layoutBounds.maxY - SCREEN_VIEW_MARGIN,
    });
    this.children = [chart, panel, resetAllButton];
    this.addChild(new Node({ pdomOrder: [beamGroup, slider, resetAllButton] }));
  }
}
