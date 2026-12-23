/**
 * zFit.ts
 *
 * Fits the Z boson peak in a dimuon mass histogram and turns the width into a
 * lifetime, τ = ħ/Γ.
 *
 * Line shape: a Breit–Wigner of width Γ (the Z's natural width) smeared by a
 * Gaussian of width σ (the detector's mass resolution), i.e. a Voigt profile,
 * on a linear background. The Voigt is evaluated with the Thompson–Cox–Hastings
 * pseudo-Voigt approximation (accurate to ~1 %, ample here).
 *
 * σ is not fitted. With ~6000 events Γ and σ trade off against each other,
 * so the student supplies the resolution (the "detector resolution" control)
 * and sees how much of the observed width is the Z and how much is the
 * detector. Setting σ = 0 reproduces the naive "observed width = Γ" fit.
 *
 * The fit maximises the binned Poisson likelihood with Nelder–Mead; errors
 * come from the curvature of −ln L.
 */

import { MASS, Z_FIT } from "../../ColliderLabConstants.js";
import { nelderMead, uncertaintiesFromNll } from "../../common/model/nelderMead.js";
import type { MassHistogram } from "./MassHistogram.js";

/**
 * ħ in GeV·s (CODATA 2018: 6.582119569 × 10⁻²⁵ GeV·s).
 * @internal Exported for unit tests; not part of the application API.
 */
export const HBAR_GEV_S = Z_FIT.HBAR_GEV_S;

/** PDG 2024 reference values, for comparison readouts. */
export const PDG_Z_MASS_GEV = MASS.Z;
export const PDG_Z_WIDTH_GEV = Z_FIT.PDG_WIDTH_GEV;

/** Default fit window, GeV. */
const Z_FIT_WINDOW: readonly [number, number] = [Z_FIT.WINDOW_MIN, Z_FIT.WINDOW_MAX];

/**
 * Pseudo-Voigt density in m (integrates to 1).
 * @internal Exported for unit tests; not part of the application API.
 */
export function voigtDensity(m: number, mass: number, width: number, sigma: number): number {
  const fg = Z_FIT.FWHM_SIGMA_FACTOR * sigma;
  const fl = width;
  if (fg === 0) {
    return width / (2 * Math.PI) / ((m - mass) ** 2 + (width / 2) ** 2);
  }
  // Thompson–Cox–Hastings pseudo-Voigt coefficients (keep together).
  const f =
    (fg ** 5 +
      2.69269 * fg ** 4 * fl +
      2.42843 * fg ** 3 * fl ** 2 +
      4.47163 * fg ** 2 * fl ** 3 +
      0.07842 * fg * fl ** 4 +
      fl ** 5) **
    0.2;
  const r = fl / f;
  const eta = 1.36603 * r - 0.47719 * r * r + 0.11116 * r ** 3;
  const lorentz = f / 2 / Math.PI / ((m - mass) ** 2 + (f / 2) ** 2);
  const s = f / Z_FIT.FWHM_SIGMA_FACTOR;
  const gauss = Math.exp(-((m - mass) ** 2) / (2 * s * s)) / (s * Math.sqrt(2 * Math.PI));
  return eta * lorentz + (1 - eta) * gauss;
}

export type ZFitResult = {
  readonly mass: number;
  readonly massError: number;
  readonly width: number;
  readonly widthError: number;
  /** Signal events under the peak. */
  readonly signal: number;
  /** Background per GeV at 91 GeV, and its slope per GeV². */
  readonly background: readonly [number, number];
  /** Lifetime τ = ħ/Γ, seconds. */
  readonly lifetime: number;
  readonly lifetimeError: number;
  /** The resolution σ the fit assumed, GeV. */
  readonly resolution: number;
  /** Expected counts in each histogram bin, for drawing the curve. */
  readonly model: (m: number) => number;
};

/**
 * What a fit attempt gave:
 *  - "ok":         a result with finite errors;
 *  - "tooFew":     too few events in the window for a meaningful fit;
 *  - "unresolved": the assumed resolution alone accounts for the peak's width,
 *                  so Γ runs into its lower limit and nothing can be quoted.
 */
export type ZFitOutcome =
  | { readonly status: "ok"; readonly result: ZFitResult }
  | { readonly status: "tooFew" }
  | { readonly status: "unresolved" };

/** Fits the Z peak. `histogram` must use linear bins. */
export function fitZ(histogram: MassHistogram, resolution: number, window = Z_FIT_WINDOW): ZFitOutcome {
  const bins: { center: number; width: number; count: number }[] = [];
  for (let i = 0; i < histogram.binCount; i++) {
    const center = histogram.center(i);
    if (center >= window[0] && center <= window[1]) {
      bins.push({ center, width: histogram.upperEdge(i) - histogram.lowerEdge(i), count: histogram.counts[i] ?? 0 });
    }
  }
  const total = bins.reduce((sum, b) => sum + b.count, 0);
  if (total < Z_FIT.MIN_EVENTS) {
    return { status: "tooFew" };
  }
  const sigma = Math.max(0, resolution);

  // parameters: [signal, mass, width, background, slope]
  const expected = (p: readonly number[], m: number, widthOfBin: number): number => {
    const [signal = 0, mass = 0, width = 0, background = 0, slope = 0] = p;
    return (
      signal * widthOfBin * voigtDensity(m, mass, width, sigma) +
      widthOfBin * (background + slope * (m - PDG_Z_MASS_GEV))
    );
  };
  const nll = (p: readonly number[]): number => {
    const [signal = 0, , width = 0] = p;
    if (signal <= 0 || width <= Z_FIT.MIN_WIDTH || width > Z_FIT.MAX_WIDTH) {
      return Number.POSITIVE_INFINITY;
    }
    let sum = 0;
    for (const bin of bins) {
      const mu = expected(p, bin.center, bin.width);
      if (!(mu > 0)) {
        return Number.POSITIVE_INFINITY;
      }
      sum += mu - bin.count * Math.log(mu);
    }
    return sum;
  };

  const start = [0.9 * total, PDG_Z_MASS_GEV, Z_FIT.START_WIDTH, (0.1 * total) / (window[1] - window[0]), 0];
  const steps = [0.1 * total, 1, 0.5, 0.05 * total * 0.01 + 1, 0.1];
  let { parameters } = nelderMead(nll, start, steps);
  // A restart from the first minimum polishes the result.
  parameters = nelderMead(
    nll,
    parameters,
    steps.map((s) => s / 4),
  ).parameters;

  const [signal = 0, mass = 0, width = 0, background = 0, slope = 0] = parameters;
  if (width <= Z_FIT.MIN_WIDTH + Z_FIT.ERROR_STEP_WIDTH) {
    return { status: "unresolved" };
  }
  const peakSteps = [
    Math.max(Z_FIT.ERROR_STEP_SIGNAL_MIN, Z_FIT.ERROR_STEP_SIGNAL_FRACTION * signal),
    Z_FIT.ERROR_STEP_MASS,
    Z_FIT.ERROR_STEP_WIDTH,
  ];
  let errors = uncertaintiesFromNll(nll, parameters, [
    ...peakSteps,
    Z_FIT.ERROR_STEP_BACKGROUND,
    Z_FIT.ERROR_STEP_SLOPE,
  ]);
  if (!errors.every(Number.isFinite)) {
    // In a small sample the background can sit at zero, where −ln L has no curvature; hold it fixed.
    errors = uncertaintiesFromNll((p) => nll([...p, background, slope]), [signal, mass, width], peakSteps);
  }
  const massError = errors[1] ?? Number.NaN;
  const widthError = errors[2] ?? Number.NaN;
  if (!(Number.isFinite(massError) && Number.isFinite(widthError))) {
    return { status: "tooFew" };
  }
  if (widthError >= width) {
    return { status: "unresolved" }; // Γ is consistent with zero
  }
  const binWidth = bins[0]?.width ?? 1;
  const result: ZFitResult = {
    mass,
    massError,
    width,
    widthError,
    signal,
    background: [background, slope],
    lifetime: HBAR_GEV_S / width,
    lifetimeError: (HBAR_GEV_S / width) * (widthError / width),
    resolution: sigma,
    model: (m: number) => expected(parameters, m, binWidth),
  };
  return { status: "ok", result };
}
