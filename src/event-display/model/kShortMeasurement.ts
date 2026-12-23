/**
 * kShortMeasurement.ts
 *
 * Measures a K⁰_S → π⁺π⁻ decay from its two tracks, the way an analysis
 * would: fit each pion's circle, intersect them to find the decay vertex,
 * add the pions' transverse momenta at the vertex to get the kaon's pT.
 *
 * Two circles cross twice, and three checks pick the decay point:
 *  - the summed momentum must point away from the beam (it lies along the line
 *    joining the crossings, so this only rules out one behind the beam);
 *  - each track's first hit must be in the first layer outside the vertex, with
 *    no hits inside it and no silent layers in between;
 *  - if both crossings pass, the one nearer the beam is the likelier decay.
 *
 * The transverse flight distance L_T and pT give the proper decay time:
 *   L_T = (γβ)_T · c · t,  (γβ)_T = pT / (m c)  →  t = L_T · m / (pT · c).
 * Averaged over many decays, t estimates the lifetime τ ≈ 0.9 × 10⁻¹⁰ s.
 */

import { EVENT_GEN, K_SHORT } from "../../ColliderLabConstants.js";
import { type CircleFit, fitCircle, type Point } from "./circleFit.js";
import { ptFromRadius, TRACKER_LAYERS } from "./detector.js";
import { K_SHORT_MASS, SPEED_OF_LIGHT, type Track } from "./EventGenerator.js";

export type KShortMeasurement = {
  readonly vertex: Point;
  /** Transverse flight distance from the beam line, m. */
  readonly flightLength: number;
  /** Reconstructed kaon pT, GeV/c. */
  readonly pt: number;
  /** (γβ)_T = pT / m. */
  readonly gammaBeta: number;
  /** Proper decay time, s. */
  readonly properTime: number;
};

function circleIntersections(
  a: { cx: number; cy: number; radius: number },
  b: { cx: number; cy: number; radius: number },
): Point[] {
  const dx = b.cx - a.cx;
  const dy = b.cy - a.cy;
  const d = Math.hypot(dx, dy);
  if (d === 0 || d > a.radius + b.radius || d < Math.abs(a.radius - b.radius)) {
    return [];
  }
  const along = (d * d + a.radius * a.radius - b.radius * b.radius) / (2 * d);
  const across = Math.sqrt(Math.max(0, a.radius * a.radius - along * along));
  const mx = a.cx + (along * dx) / d;
  const my = a.cy + (along * dy) / d;
  return [
    { x: mx - (across * dy) / d, y: my + (across * dx) / d },
    { x: mx + (across * dy) / d, y: my - (across * dx) / d },
  ];
}

/**
 * How many tracker layers contradict `vertex` as the start of a track whose first
 * hit is `firstHit`: hit layers inside the vertex, or silent layers outside it.
 */
function contradictingLayers(vertex: Point, firstHit: Point): number {
  const start = Math.hypot(vertex.x, vertex.y);
  const first = Math.hypot(firstHit.x, firstHit.y);
  const { LAYER_SKIP_MARGIN } = EVENT_GEN;
  return TRACKER_LAYERS.filter((layer) => {
    const wasHit = layer > first - LAYER_SKIP_MARGIN;
    return wasHit ? layer < start - LAYER_SKIP_MARGIN : layer > start + K_SHORT.VERTEX_LAYER_TOLERANCE;
  }).length;
}

/** Returns null when the tracks cannot be fitted or do not intersect. */
export function measureKShort(tracks: readonly Track[], bField: number): KShortMeasurement | null {
  const [t1, t2] = tracks;
  if (!(t1 && t2)) {
    return null;
  }
  const f1 = fitCircle(t1.hits);
  const f2 = fitCircle(t2.hits);
  const h1 = t1.hits[0];
  const h2 = t2.hits[0];
  const next1 = t1.hits[1];
  const next2 = t2.hits[1];
  if (!(f1 && f2 && h1 && h2 && next1 && next2)) {
    return null;
  }
  // Momentum at a crossing: tangent to each circle, in the sense its hits run.
  const momentumAt = (point: Point, fit: CircleFit, first: Point, next: Point): Point => {
    const turn = (first.x - fit.cx) * (next.y - fit.cy) - (first.y - fit.cy) * (next.x - fit.cx);
    const scale = (Math.sign(turn) * ptFromRadius(fit.radius, bField)) / fit.radius;
    return { x: -scale * (point.y - fit.cy), y: scale * (point.x - fit.cx) };
  };
  const kaonMomentumAt = (point: Point): Point => {
    const p1 = momentumAt(point, f1, h1, next1);
    const p2 = momentumAt(point, f2, h2, next2);
    return { x: p1.x + p2.x, y: p1.y + p2.y };
  };
  const [vertex] = circleIntersections(f1, f2)
    .map((point) => {
      const momentum = kaonMomentumAt(point);
      return {
        point,
        momentum,
        pointsBack: momentum.x * point.x + momentum.y * point.y < 0 ? 1 : 0,
        contradictions: contradictingLayers(point, h1) + contradictingLayers(point, h2),
        distance: Math.hypot(point.x, point.y),
      };
    })
    .sort((a, b) => a.pointsBack - b.pointsBack || a.contradictions - b.contradictions || a.distance - b.distance);
  if (!vertex) {
    return null;
  }
  const pt = Math.hypot(vertex.momentum.x, vertex.momentum.y);
  const flightLength = vertex.distance;
  const gammaBeta = pt / K_SHORT_MASS;
  return {
    vertex: vertex.point,
    flightLength,
    pt,
    gammaBeta,
    properTime: flightLength / (gammaBeta * SPEED_OF_LIGHT),
  };
}
