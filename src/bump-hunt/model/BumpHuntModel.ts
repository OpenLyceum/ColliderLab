/**
 * BumpHuntModel.ts
 *
 * State for the Bump Hunt screen. Students histogram the invariant mass of
 * real CMS muon pairs and find the resonances: η, ρ/ω, φ, J/ψ, ψ′, Υ(1S–3S), Z.
 *
 * Three ways to fill the histogram:
 *  - "pair":     one event at a time; the student sees both muons' four-vectors,
 *                works through m² = (E₁+E₂)² − |p⃗₁+p⃗₂|², and adds the result.
 *  - "stream":   events pour in at a chosen rate.
 *  - "full":     the pre-binned spectrum of all 100 000 events, shown at once.
 *
 * The real events are lazy-loaded (≈1.6 MB) the first time "pair" or
 * "stream" needs them. "full" and the Z fit work from the 2 KB pre-binned
 * spectrum.
 */

import {
  BooleanProperty,
  DerivedProperty,
  Emitter,
  NumberProperty,
  Property,
  StringUnionProperty,
  type TReadOnlyProperty,
} from "scenerystack/axon";
import type { TModel } from "scenerystack/joist";
import { BUMP_HUNT } from "../../ColliderLabConstants.js";
import { SeededRandom } from "../../common/model/random.js";
import { type DimuonDataset, type DimuonEvent, loadDimuonDataset } from "./DimuonDataset.js";
import {
  emptyLogHistogram,
  emptyZHistogram,
  fullSpectrum,
  SPECTRUM_EVENTS,
  zRegionSpectrum,
} from "./dimuonSpectrum.js";
import type { MassHistogram } from "./MassHistogram.js";
import { fitZ, type ZFitOutcome, type ZFitResult } from "./zFit.js";

const FILL_MODES = ["pair", "stream", "full"] as const;
export type FillMode = (typeof FILL_MODES)[number];

const VIEW_RANGES = ["full", "z"] as const;
export type ViewRange = (typeof VIEW_RANGES)[number];

const LOAD_STATES = ["idle", "loading", "ready", "failed"] as const;
export type LoadState = (typeof LOAD_STATES)[number];

/** The state of the Z fit: not asked for, or what the last attempt gave. */
export type FitState = { readonly status: "idle" } | ZFitOutcome;
const NO_FIT: FitState = { status: "idle" };

/** Events per second in "stream" mode. */
export const STREAM_RATE_RANGE = BUMP_HUNT.STREAM_RATE_RANGE;
const DEFAULT_STREAM_RATE = BUMP_HUNT.DEFAULT_STREAM_RATE;

/** Assumed detector mass resolution at the Z, GeV. CMS 2011 muons: ~1.3 GeV. */
export const RESOLUTION_RANGE = BUMP_HUNT.RESOLUTION_RANGE;
const DEFAULT_RESOLUTION = BUMP_HUNT.DEFAULT_RESOLUTION;

/** Fixed seed so a classroom sees the same event sequence. */
const SHUFFLE_SEED = BUMP_HUNT.SHUFFLE_SEED;

export class BumpHuntModel implements TModel {
  public readonly fillModeProperty = new StringUnionProperty<FillMode>("pair", { validValues: FILL_MODES });
  public readonly viewRangeProperty = new StringUnionProperty<ViewRange>("full", { validValues: VIEW_RANGES });
  public readonly loadStateProperty = new StringUnionProperty<LoadState>("idle", { validValues: LOAD_STATES });
  public readonly isStreamingProperty = new BooleanProperty(false);
  public readonly streamRateProperty = new NumberProperty(DEFAULT_STREAM_RATE, { range: STREAM_RATE_RANGE });
  public readonly showResonanceLabelsProperty = new BooleanProperty(false);
  public readonly resolutionProperty = new NumberProperty(DEFAULT_RESOLUTION, { range: RESOLUTION_RANGE });

  /** The event currently on the bench in "pair" mode (null until loaded). */
  public readonly currentEventProperty = new Property<DimuonEvent | null>(null);
  /** True once the student has added the bench event to the histogram. */
  public readonly currentEventAddedProperty = new BooleanProperty(false);
  /** Events the student has histogrammed (pair + stream). */
  public readonly filledCountProperty = new NumberProperty(0);
  /** Events in the histogram on display, whichever mode filled it. */
  public readonly displayedCountProperty: TReadOnlyProperty<number> = new DerivedProperty(
    [this.fillModeProperty, this.filledCountProperty],
    (mode, filled) => (mode === "full" ? SPECTRUM_EVENTS : filled),
  );
  private readonly _fitStateProperty = new Property<FitState>(NO_FIT);
  /** The Z fit of the histogram as it stands; back to "idle" whenever its contents change. */
  public readonly fitStateProperty: TReadOnlyProperty<FitState> = this._fitStateProperty;
  /** The fitted values, or null when there are none to quote. */
  public readonly fitResultProperty: TReadOnlyProperty<ZFitResult | null> = new DerivedProperty(
    [this._fitStateProperty],
    (fit) => (fit.status === "ok" ? fit.result : null),
  );

  /** Fires whenever histogram contents change, so the view redraws. */
  public readonly histogramChangedEmitter = new Emitter();

  /** Student-filled histograms. */
  public readonly logHistogram: MassHistogram = emptyLogHistogram();
  public readonly zHistogram: MassHistogram = emptyZHistogram();
  /** All 100k events, pre-binned. */
  public readonly fullLogHistogram: MassHistogram = fullSpectrum();
  public readonly fullZHistogram: MassHistogram = zRegionSpectrum();

  private dataset: DimuonDataset | null = null;
  private readonly loadDataset: () => Promise<DimuonDataset>;
  private pendingLoad: Promise<void> | null = null;
  private order: Uint32Array | null = null;
  private cursor = 0;
  private streamCarry = 0;

  /** `loadDataset` can be replaced in tests to delay or fail the load. */
  public constructor(loadDataset: () => Promise<DimuonDataset> = loadDimuonDataset) {
    this.loadDataset = loadDataset;
    this.fillModeProperty.link((mode) => {
      if (mode !== "full") {
        // ensureLoaded() reports failure through loadStateProperty.
        this.ensureLoaded().catch(() => undefined);
      }
      if (mode !== "stream") {
        this.isStreamingProperty.value = false;
      }
      this._fitStateProperty.value = NO_FIT;
    });
    this.resolutionProperty.lazyLink(() => {
      if (this.fitStateProperty.value.status !== "idle") {
        this.fitZ();
      }
    });
  }

  /** The histogram pair the view shows for the current mode. */
  public get displayedLogHistogram(): MassHistogram {
    return this.fillModeProperty.value === "full" ? this.fullLogHistogram : this.logHistogram;
  }

  public get displayedZHistogram(): MassHistogram {
    return this.fillModeProperty.value === "full" ? this.fullZHistogram : this.zHistogram;
  }

  /** Starts the lazy load of the event file, or retries a failed one. Safe to call repeatedly. */
  public ensureLoaded(): Promise<void> {
    if (this.dataset) {
      return Promise.resolve();
    }
    if (!this.pendingLoad) {
      this.loadStateProperty.value = "loading";
      this.pendingLoad = this.loadDataset().then(
        (dataset) => {
          this.pendingLoad = null;
          this.setDataset(dataset);
        },
        () => {
          this.pendingLoad = null;
          this.loadStateProperty.value = "failed";
        },
      );
    }
    return this.pendingLoad;
  }

  /** Injects a dataset directly (tests, or a pre-loaded file). */
  public setDataset(dataset: DimuonDataset): void {
    if (dataset === this.dataset) {
      return; // restarting the sequence would repeat events already used
    }
    this.dataset = dataset;
    this.order = shuffledOrder(dataset.size, SHUFFLE_SEED);
    this.cursor = 0;
    this.loadStateProperty.value = "ready";
    if (!this.currentEventProperty.value) {
      this.nextEvent();
    }
  }

  private takeIndex(): number | null {
    if (!(this.dataset && this.order)) {
      return null;
    }
    if (this.cursor >= this.order.length) {
      return null;
    }
    const index = this.order[this.cursor];
    if (index === undefined) {
      throw new RangeError(`Missing event at shuffled position ${this.cursor}`);
    }
    this.cursor += 1;
    return index;
  }

  /** "pair" mode: put the next event on the bench. */
  public nextEvent(): void {
    const index = this.takeIndex();
    if (index === null || !this.dataset) {
      return;
    }
    this.currentEventProperty.value = this.dataset.event(index);
    this.currentEventAddedProperty.value = false;
  }

  /** "pair" mode: histogram the bench event's mass. */
  public addCurrentEvent(): void {
    const event = this.currentEventProperty.value;
    if (!event || this.currentEventAddedProperty.value) {
      return;
    }
    const [a, b] = event.muons;
    this.fill(a.fourVector.plus(b.fourVector).mass);
    this.currentEventAddedProperty.value = true;
    this.histogramChanged();
  }

  /** Adds `count` events at once; returns how many were added. */
  public addEvents(count: number): number {
    if (!this.dataset) {
      return 0;
    }
    let added = 0;
    for (let i = 0; i < count; i++) {
      const index = this.takeIndex();
      if (index === null) {
        this.isStreamingProperty.value = false;
        break;
      }
      this.fill(this.dataset.massOf(index));
      added++;
    }
    if (added > 0) {
      this.histogramChanged();
    }
    return added;
  }

  private fill(mass: number): void {
    this.logHistogram.add(mass);
    this.zHistogram.add(mass);
    this.filledCountProperty.value += 1;
  }

  /** A fit describes the sample it was made from, so new contents discard it. */
  private histogramChanged(): void {
    this._fitStateProperty.value = NO_FIT;
    this.histogramChangedEmitter.emit();
  }

  /** Events still unused in the shuffled sequence. */
  public get remainingEvents(): number {
    return this.order ? this.order.length - this.cursor : 0;
  }

  public clearHistogram(): void {
    this.logHistogram.clear();
    this.zHistogram.clear();
    this.filledCountProperty.reset();
    this.cursor = 0;
    this.streamCarry = 0;
    this.currentEventProperty.value = null;
    this.nextEvent();
    this.histogramChanged();
  }

  /** Fits the Z peak of the displayed histogram. Pauses the stream, which would make the fit stale at once. */
  public fitZ(): void {
    this.isStreamingProperty.value = false;
    this._fitStateProperty.value = fitZ(this.displayedZHistogram, this.resolutionProperty.value);
  }

  public reset(): void {
    this._fitStateProperty.value = NO_FIT;
    this.isStreamingProperty.reset();
    this.streamRateProperty.reset();
    this.showResonanceLabelsProperty.reset();
    this.resolutionProperty.reset();
    this.viewRangeProperty.reset();
    this.fillModeProperty.reset();
    this.clearHistogram();
  }

  public step(dt: number): void {
    if (this.isStreamingProperty.value && this.fillModeProperty.value === "stream") {
      this.streamCarry += this.streamRateProperty.value * dt;
      const whole = Math.floor(this.streamCarry);
      this.streamCarry -= whole;
      this.addEvents(whole);
    }
  }
}

/** Deterministic shuffle of the event order. */
function shuffledOrder(size: number, seed: number): Uint32Array {
  return new SeededRandom(seed).permutation(size);
}
