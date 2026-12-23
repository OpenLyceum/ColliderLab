/**
 * GamePanel.ts
 *
 * "What was this?": four answer buttons, feedback, score, next event.
 */

import { DerivedProperty, PatternStringProperty, type TReadOnlyProperty } from "scenerystack/axon";
import { StringUtils } from "scenerystack/phetcommon";
import { GridBox, type Node, RichText, Text, VBox } from "scenerystack/scenery";
import { RectangularPushButton } from "scenerystack/sun";
import ColliderLabColors from "../../ColliderLabColors.js";
import { EVENT_DISPLAY_LAYOUT, FONTS } from "../../ColliderLabConstants.js";
import { FLAT_PANEL_PUSH_BUTTON_OPTIONS, LIGHT_SURFACE_TEXT_FILL } from "../../common/ColliderLabButtonOptions.js";
import { ColliderLabPanel } from "../../common/ColliderLabPanel.js";
import { StringManager } from "../../i18n/StringManager.js";
import type { EventDisplayModel } from "../model/EventDisplayModel.js";
import { PROCESSES } from "../model/EventGenerator.js";
import { processLabelProperty } from "./processLabel.js";

export class GamePanel extends ColliderLabPanel {
  /** Answers, outcome and Next, in reading order. */
  public readonly accessibleNodes: Node[];
  /** Whether the last guess was right, the answer if not, and the score. */
  public readonly outcomeStringProperty: TReadOnlyProperty<string>;

  /** `onNextRound` runs after Next has made a new event. */
  public constructor(model: EventDisplayModel, width: number, onNextRound: () => void) {
    const strings = StringManager.getInstance().getEventDisplayStrings();
    const a11y = StringManager.getInstance().getEventDisplayA11yStrings();
    const prompt = new Text(strings.gamePromptStringProperty, {
      font: FONTS.GAME_PROMPT,
      fill: ColliderLabColors.textColorProperty,
      maxWidth: width - EVENT_DISPLAY_LAYOUT.PANEL_CONTENT_INSET,
    });

    const answers = PROCESSES.map(
      (process) =>
        new RectangularPushButton({
          ...FLAT_PANEL_PUSH_BUTTON_OPTIONS,
          minWidth: (width - EVENT_DISPLAY_LAYOUT.BUTTON_WIDTH_INSET) / 2,
          content: new RichText(processLabelProperty(process), {
            font: FONTS.GAME_ANSWER,
            fill: LIGHT_SURFACE_TEXT_FILL,
          }),
          listener: () => model.guess(process),
          accessibleName: new PatternStringProperty(a11y.controls.guessPatternStringProperty, {
            process: processLabelProperty(process),
          }),
        }),
    );
    const feedbackStringProperty = DerivedProperty.deriveAny(
      [
        model.gameStateProperty,
        model.eventProperty,
        strings.rightStringProperty,
        strings.wrongPatternStringProperty,
        ...PROCESSES.map(processLabelProperty),
      ],
      () => {
        const state = model.gameStateProperty.value;
        return state === "guessing"
          ? ""
          : state === "right"
            ? strings.rightStringProperty.value
            : StringUtils.fillIn(strings.wrongPatternStringProperty.value, {
                answer: processLabelProperty(model.eventProperty.value.process).value,
              });
      },
    );
    const feedback = new RichText(feedbackStringProperty, {
      font: FONTS.SANS_14_BOLD,
      lineWrap: width - EVENT_DISPLAY_LAYOUT.PANEL_CONTENT_INSET,
    });
    const scoreStringProperty = new PatternStringProperty(strings.scorePatternStringProperty, {
      score: model.scoreProperty,
      rounds: model.roundsProperty,
    });
    // Feedback and score share one paragraph: the PDOM rejects an empty one, and there is no feedback while guessing.
    const outcomeStringProperty = new DerivedProperty(
      [feedbackStringProperty, scoreStringProperty],
      (feedbackString, scoreString) => `${feedbackString} ${scoreString}`.trim(),
    );
    const score = new Text(scoreStringProperty, {
      font: FONTS.SANS_14,
      fill: ColliderLabColors.textColorProperty,
      accessibleParagraph: outcomeStringProperty,
    });
    const nextButton = new RectangularPushButton({
      ...FLAT_PANEL_PUSH_BUTTON_OPTIONS,
      content: new Text(strings.nextRoundStringProperty, { font: FONTS.SANS_14, fill: LIGHT_SURFACE_TEXT_FILL }),
      listener: () => {
        model.newRound();
        onNextRound();
      },
      accessibleName: a11y.controls.nextRoundStringProperty,
    });

    model.gameStateProperty.link((state) => {
      for (const b of answers) {
        b.enabled = state === "guessing";
      }
      feedback.fill = state === "right" ? ColliderLabColors.goodColorProperty : ColliderLabColors.badColorProperty;
    });

    super(
      new VBox({
        spacing: EVENT_DISPLAY_LAYOUT.GAME_PANEL_SPACING,
        align: "left",
        children: [
          prompt,
          new GridBox({
            rows: [answers.slice(0, 2), answers.slice(2)],
            xSpacing: EVENT_DISPLAY_LAYOUT.GAME_GRID_SPACING,
            ySpacing: EVENT_DISPLAY_LAYOUT.GAME_GRID_SPACING,
          }),
          feedback,
          score,
          nextButton,
        ],
      }),
      { minWidth: width, maxWidth: width },
    );
    this.accessibleNodes = [...answers, score, nextButton];
    this.outcomeStringProperty = outcomeStringProperty;
  }
}
