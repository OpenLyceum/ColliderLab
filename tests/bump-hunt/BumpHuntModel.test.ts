/**
 * Fit state, loading and counts in the Bump Hunt model.
 */
import { describe, expect, it } from "vitest";
import { BumpHuntModel } from "../../src/bump-hunt/model/BumpHuntModel.js";
import { DimuonDataset, type PackedDimuons } from "../../src/bump-hunt/model/DimuonDataset.js";
import packed from "../../src/bump-hunt/model/data/dimuons.json" with { type: "json" };

const dataset = new DimuonDataset(packed as PackedDimuons);
const load = () => Promise.resolve(dataset);

async function loadedModel(): Promise<BumpHuntModel> {
  const model = new BumpHuntModel(load);
  await model.ensureLoaded();
  return model;
}

describe("Z fit state", () => {
  it("is discarded when events are added after the fit", async () => {
    const model = await loadedModel();
    model.addEvents(20000);
    model.fitZ();
    expect(model.fitStateProperty.value.status).toBe("ok");
    expect(model.fitResultProperty.value).not.toBeNull();
    model.addEvents(1);
    expect(model.fitStateProperty.value.status).toBe("idle");
    expect(model.fitResultProperty.value).toBeNull();

    model.fitZ();
    model.addCurrentEvent();
    expect(model.fitStateProperty.value.status).toBe("idle");
  });

  it("pauses the stream, so the result stays on display", async () => {
    const model = await loadedModel();
    model.fillModeProperty.value = "stream";
    model.addEvents(20000);
    model.isStreamingProperty.value = true;
    model.fitZ();
    model.step(1);
    expect(model.isStreamingProperty.value).toBe(false);
    expect(model.fitStateProperty.value.status).toBe("ok");
  });

  it("reports too few events on every attempt, and forgets it on Clear and Reset All", async () => {
    const model = await loadedModel();
    expect(model.fitStateProperty.value.status).toBe("idle");
    for (const forget of [() => model.clearHistogram(), () => model.reset()]) {
      model.fitZ();
      expect(model.fitStateProperty.value.status).toBe("tooFew");
      model.fitZ();
      expect(model.fitStateProperty.value.status).toBe("tooFew");
      forget();
      expect(model.fitStateProperty.value.status).toBe("idle");
    }
    model.addEvents(20000);
    model.fitZ();
    model.reset();
    expect(model.fitStateProperty.value.status).toBe("idle");
  });

  it("follows σ, including out of the range where Γ can be measured", () => {
    const model = new BumpHuntModel(load);
    model.fillModeProperty.value = "full";
    model.fitZ();
    model.resolutionProperty.value = 3;
    expect(model.fitStateProperty.value.status).toBe("unresolved");
    model.resolutionProperty.value = 1.3;
    expect(model.fitStateProperty.value.status).toBe("ok");
  });
});

describe("loading the events", () => {
  it("shares one load between mode changes and never repeats an event", async () => {
    let loads = 0;
    let finish: (value: DimuonDataset) => void = () => undefined;
    const model = new BumpHuntModel(() => {
      loads++;
      return new Promise((resolve) => {
        finish = resolve;
      });
    });
    model.fillModeProperty.value = "stream";
    model.fillModeProperty.value = "pair";
    const pending = model.ensureLoaded();
    expect(loads).toBe(1);
    finish(dataset);
    await pending;

    const seen = [model.currentEventProperty.value?.index];
    model.setDataset(dataset); // a second delivery changes nothing
    for (let i = 0; i < 5; i++) {
      model.nextEvent();
      seen.push(model.currentEventProperty.value?.index);
    }
    expect(new Set(seen).size).toBe(seen.length);
  });

  it("can be retried after a failure", async () => {
    let online = false;
    const model = new BumpHuntModel(() => (online ? load() : Promise.reject(new Error("offline"))));
    await model.ensureLoaded();
    expect(model.loadStateProperty.value).toBe("failed");
    expect(model.currentEventProperty.value).toBeNull();
    online = true;
    await model.ensureLoaded();
    expect(model.loadStateProperty.value).toBe("ready");
    expect(model.currentEventProperty.value).not.toBeNull();
  });
});

describe("displayed event count", () => {
  it("counts the histogram on display", async () => {
    const model = await loadedModel();
    model.addEvents(12);
    expect(model.displayedCountProperty.value).toBe(12);
    model.fillModeProperty.value = "full";
    expect(model.displayedCountProperty.value).toBe(100000);
  });
});

describe("reset", () => {
  it("restores every setting", async () => {
    const model = await loadedModel();
    model.fillModeProperty.value = "stream";
    model.isStreamingProperty.value = true;
    model.streamRateProperty.value = 10000;
    model.viewRangeProperty.value = "z";
    model.showResonanceLabelsProperty.value = true;
    model.resolutionProperty.value = 2;
    model.addEvents(100);
    model.reset();
    expect(model.fillModeProperty.value).toBe("pair");
    expect(model.isStreamingProperty.value).toBe(false);
    expect(model.streamRateProperty.value).toBe(500);
    expect(model.viewRangeProperty.value).toBe("full");
    expect(model.showResonanceLabelsProperty.value).toBe(false);
    expect(model.resolutionProperty.value).toBe(1.3);
    expect(model.filledCountProperty.value).toBe(0);
  });
});
