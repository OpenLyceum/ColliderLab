import { describe, expect, it } from "vitest";
import { SeededRandom } from "../../src/common/model/random.js";
import { generateEvent } from "../../src/event-display/model/EventGenerator.js";
import { measureKShort } from "../../src/event-display/model/kShortMeasurement.js";

describe("K⁰_S vertex", () => {
  it("is the true decay point, not the circles' other crossing", () => {
    const random = new SeededRandom(42);
    const events = 3000;
    let measured = 0;
    let wrong = 0;
    for (let i = 0; i < events; i++) {
      const event = generateEvent(random, "kShortToPiPi", 3.8);
      const measurement = measureKShort(event.tracks, 3.8);
      if (!(measurement && event.displacedVertex)) {
        continue;
      }
      measured++;
      const { x, y } = event.displacedVertex;
      if (Math.hypot(measurement.vertex.x - x, measurement.vertex.y - y) > 0.02) {
        wrong++;
      }
    }
    // Some circles miss each other by a hit's width, and give no vertex.
    expect(measured / events).toBeGreaterThan(0.95);
    // Picking the crossing nearer the hits gets more than 6 % wrong.
    expect(wrong / measured).toBeLessThan(0.03);
  });
});
