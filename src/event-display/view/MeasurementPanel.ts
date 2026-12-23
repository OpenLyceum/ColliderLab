import { toFixed } from "scenerystack/dot";
import { MEASUREMENT_PANEL_SETTINGS } from "../../ColliderLabConstants.js";
/**
 * MeasurementPanel.ts
 *
 * Readouts for the selected track (circle fit and sagitta → pT) and, for a
 * K⁰_S event, the decay-length measurement and running lifetime estimate.
 */

import { DerivedProperty, Multilink, type TReadOnlyProperty } from "scenerystack/axon";
import { StringUtils } from "scenerystack/phetcommon";
import { HBox, type Node, RichText, Text, VBox } from "scenerystack/scenery";
import { RectangularPushButton } from "scenerystack/sun";
import { Utterance } from "scenerystack/utterance-queue";
import ColliderLabColors from "../../ColliderLabColors.js";
import { DISPLAY_UNITS, EVENT_DISPLAY_LAYOUT, FONTS, K_SHORT } from "../../ColliderLabConstants.js";
import { FLAT_PANEL_PUSH_BUTTON_OPTIONS, LIGHT_SURFACE_TEXT_FILL } from "../../common/ColliderLabButtonOptions.js";
import { ColliderLabPanel } from "../../common/ColliderLabPanel.js";
import { StringManager } from "../../i18n/StringManager.js";
import type { EventDisplayModel } from "../model/EventDisplayModel.js";

export class MeasurementPanel extends ColliderLabPanel {
  public readonly nextTrackButton: RectangularPushButton;
  public readonly bankButton: RectangularPushButton;
  /** Carry the readouts as accessible paragraphs. */
  public readonly trackDetailsNode: Node;
  public readonly kShortDetailsNode: Node;
  /** The selected track's measurements in words. */
  public readonly trackDetailsStringProperty: TReadOnlyProperty<string>;

  public constructor(model: EventDisplayModel, width: number) {
    const strings = StringManager.getInstance().getEventDisplayStrings();
    const a11y = StringManager.getInstance().getEventDisplayA11yStrings();
    /** A line of the panel; it takes no space while its string is empty. */
    const rich = (stringProperty: TReadOnlyProperty<string>, bold = false) => {
      const line = new RichText(stringProperty, {
        font: bold ? FONTS.PANEL_BOLD : FONTS.PANEL,
        fill: ColliderLabColors.textColorProperty,
        lineWrap: width - EVENT_DISPLAY_LAYOUT.PANEL_CONTENT_INSET,
      });
      stringProperty.link((string) => {
        line.visible = string !== "";
      });
      return line;
    };
    const inWords = (parts: readonly string[]) => parts.filter((part) => part !== "").join("; ");
    const button = (
      label: typeof strings.nextTrackStringProperty,
      name: typeof a11y.controls.nextTrackStringProperty,
      helpText: typeof a11y.controls.nextTrackHelpTextStringProperty,
      listener: () => void,
    ) =>
      new RectangularPushButton({
        ...FLAT_PANEL_PUSH_BUTTON_OPTIONS,
        content: new RichText(label, {
          font: FONTS.PANEL,
          fill: LIGHT_SURFACE_TEXT_FILL,
          maxWidth: width - EVENT_DISPLAY_LAYOUT.BUTTON_WIDTH_INSET,
        }),
        listener,
        accessibleName: name,
        accessibleHelpText: helpText,
      });

    // ── track ──
    const trackTitle = new Text(strings.trackTitleStringProperty, {
      font: FONTS.PANEL_BOLD,
      fill: ColliderLabColors.textColorProperty,
    });
    const nextTrackButton = button(
      strings.nextTrackStringProperty,
      a11y.controls.nextTrackStringProperty,
      a11y.controls.nextTrackHelpTextStringProperty,
      () => {
        const count = model.eventProperty.value.tracks.length;
        if (count > 0) {
          const current = model.selectedTrackProperty.value;
          model.selectTrack(current === null ? 0 : (current + 1) % count);
        }
      },
    );
    const formula = new Text(strings.formulaStringProperty, {
      font: FONTS.FORMULA,
      fill: ColliderLabColors.textColorProperty,
      opacity: EVENT_DISPLAY_LAYOUT.FORMULA_OPACITY,
    });
    const { FIT_RADIUS_PRECISION, PT_SIGNIFICANT_FIGURES } = MEASUREMENT_PANEL_SETTINGS;
    const hitsStringProperty = new DerivedProperty(
      [
        model.eventProperty,
        model.selectedTrackProperty,
        strings.hitsPatternStringProperty,
        strings.noTrackStringProperty,
      ],
      (event, selected, pattern, noTrack) => {
        const track = selected === null ? undefined : event.tracks[selected];
        return track ? StringUtils.fillIn(pattern, { count: `${track.hits.length}` }) : noTrack;
      },
    );
    const fitStringProperty = new DerivedProperty(
      [model.measurementProperty, strings.fitPatternStringProperty],
      (measurement, pattern) =>
        measurement?.fit
          ? StringUtils.fillIn(pattern, {
              radius: measurement.fit.radius.toPrecision(FIT_RADIUS_PRECISION),
              pt: (measurement.fitPt ?? 0).toPrecision(PT_SIGNIFICANT_FIGURES),
            })
          : "",
    );
    const sagittaStringProperty = new DerivedProperty(
      [model.measurementProperty, strings.sagittaPatternStringProperty],
      (measurement, pattern) =>
        measurement?.sagitta
          ? StringUtils.fillIn(pattern, {
              chord: toFixed(measurement.sagitta.chord, MEASUREMENT_PANEL_SETTINGS.SAGITTA_DECIMAL_PLACES),
              sagitta: (measurement.sagitta.sagitta * DISPLAY_UNITS.M_TO_MM).toPrecision(PT_SIGNIFICANT_FIGURES),
              pt: measurement.sagittaPt === null ? "∞" : measurement.sagittaPt.toPrecision(PT_SIGNIFICANT_FIGURES),
            })
          : "",
    );
    const truthStringProperty = new DerivedProperty(
      [model.measurementProperty, model.showTruthProperty, strings.truePatternStringProperty],
      (measurement, showTruth, pattern) =>
        measurement && showTruth
          ? StringUtils.fillIn(pattern, { pt: measurement.truePt.toPrecision(PT_SIGNIFICANT_FIGURES) })
          : "",
    );
    const hits = rich(hitsStringProperty);
    const fit = rich(fitStringProperty);
    const sagitta = rich(sagittaStringProperty);
    const truth = rich(truthStringProperty);
    truth.fill = ColliderLabColors.resonanceLabelColorProperty;
    const trackDetailsStringProperty = new DerivedProperty(
      [
        model.eventProperty,
        model.selectedTrackProperty,
        hitsStringProperty,
        fitStringProperty,
        sagittaStringProperty,
        truthStringProperty,
        a11y.trackDetailsPatternStringProperty,
      ],
      (event, selected, hitsString, fitString, sagittaString, truthString, pattern) =>
        selected === null
          ? hitsString
          : StringUtils.fillIn(pattern, {
              number: `${selected + 1}`,
              count: `${event.tracks.length}`,
              measurement: inWords([hitsString, fitString, sagittaString, truthString]),
            }),
    );
    hits.accessibleParagraph = trackDetailsStringProperty;

    // ── K⁰_S ──
    const kTitle = new RichText(strings.kShortTitleStringProperty, {
      font: FONTS.PANEL_BOLD,
      fill: ColliderLabColors.textColorProperty,
    });
    const flightStringProperty = new DerivedProperty(
      [model.kShortProperty, strings.flightPatternStringProperty],
      (kShort, pattern) =>
        kShort ? StringUtils.fillIn(pattern, { value: toFixed(kShort.flightLength * DISPLAY_UNITS.M_TO_CM, 1) }) : "",
    );
    const kaonPtStringProperty = new DerivedProperty(
      [model.kShortProperty, strings.kaonPtPatternStringProperty],
      (kShort, pattern) =>
        kShort
          ? StringUtils.fillIn(pattern, {
              value: toFixed(kShort.pt, MEASUREMENT_PANEL_SETTINGS.KAON_PT_DECIMAL_PLACES),
              gb: toFixed(kShort.gammaBeta, MEASUREMENT_PANEL_SETTINGS.KAON_PT_DECIMAL_PLACES),
            })
          : "",
    );
    const properTimeStringProperty = new DerivedProperty(
      [model.kShortProperty, strings.properTimePatternStringProperty],
      (kShort, pattern) =>
        kShort
          ? StringUtils.fillIn(pattern, {
              value: toFixed(
                kShort.properTime / K_SHORT.DISPLAY_TIME_SCALE,
                MEASUREMENT_PANEL_SETTINGS.PROPER_TIME_DECIMAL_PLACES,
              ),
            })
          : "",
    );
    const noVertexStringProperty = new DerivedProperty(
      [model.kShortProperty, strings.noVertexStringProperty],
      (kShort, noVertex) => (kShort ? "" : noVertex),
    );
    const estimateStringProperty = new DerivedProperty(
      [model.kShortTimesProperty, strings.lifetimePatternStringProperty],
      (times, pattern) => {
        const mean = model.meanKShortTime;
        return mean === null
          ? ""
          : StringUtils.fillIn(pattern, {
              count: `${times.length}`,
              value: toFixed(mean / K_SHORT.DISPLAY_TIME_SCALE, MEASUREMENT_PANEL_SETTINGS.ESTIMATE_DECIMAL_PLACES),
            });
      },
    );
    const bankUtterance = new Utterance();
    const bankButton = button(
      strings.bankStringProperty,
      a11y.controls.bankStringProperty,
      a11y.controls.bankHelpTextStringProperty,
      () => {
        model.bankKShort();
        bankUtterance.alert = estimateStringProperty.value;
        bankButton.addAccessibleContextResponse(bankUtterance);
      },
    );
    const estimate = rich(estimateStringProperty, true);
    estimate.fill = ColliderLabColors.fitCurveColorProperty;
    // The title keeps this from being empty while the other lines are updated one by one.
    kTitle.accessibleParagraph = new DerivedProperty(
      [
        strings.kShortTitleStringProperty,
        flightStringProperty,
        kaonPtStringProperty,
        properTimeStringProperty,
        noVertexStringProperty,
        estimateStringProperty,
      ],
      (...parts) => inWords(parts),
    );
    const note = new RichText(strings.kShortNoteStringProperty, {
      font: FONTS.SMALL_ITALIC,
      fill: ColliderLabColors.textColorProperty,
      opacity: EVENT_DISPLAY_LAYOUT.NOTE_OPACITY,
      lineWrap: width - EVENT_DISPLAY_LAYOUT.PANEL_CONTENT_INSET,
    });
    const kBox = new VBox({
      spacing: MEASUREMENT_PANEL_SETTINGS.K_BOX_SPACING,
      align: "left",
      children: [
        kTitle,
        rich(noVertexStringProperty),
        rich(flightStringProperty),
        rich(kaonPtStringProperty),
        rich(properTimeStringProperty, true),
        bankButton,
        estimate,
        note,
      ],
    });
    // The game is about identifying the event, and its panel leaves no room for the lifetime section.
    Multilink.multilink([model.eventProperty, model.modeProperty], (event, mode) => {
      kBox.visible = mode === "explore" && event.displacedVertex !== null;
    });
    Multilink.multilink([model.kShortProperty, model.kShortBankedProperty], (kShort, banked) => {
      bankButton.enabled = kShort !== null && !banked;
    });

    super(
      new VBox({
        spacing: EVENT_DISPLAY_LAYOUT.MEASUREMENT_SPACING,
        align: "left",
        children: [
          new HBox({
            spacing: EVENT_DISPLAY_LAYOUT.MEASUREMENT_ROW_SPACING,
            children: [trackTitle, nextTrackButton],
          }),
          formula,
          hits,
          fit,
          sagitta,
          truth,
          kBox,
        ],
      }),
      { minWidth: width, maxWidth: width },
    );
    this.nextTrackButton = nextTrackButton;
    this.bankButton = bankButton;
    this.trackDetailsNode = hits;
    this.kShortDetailsNode = kTitle;
    this.trackDetailsStringProperty = trackDetailsStringProperty;
  }
}
