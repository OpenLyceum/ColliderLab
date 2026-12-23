# Collider Lab — Model

For the event generator, data packing and tests, see [implementation notes](implementation-notes.md).

## Overview

Event Display starts with a simulated Z → μ⁺μ⁻ event. Measure tracks, identify a hidden process
or bank kaon decay times. Bump Hunt uses recorded CMS pairs to build a spectrum and estimate
the Z lifetime. Energy Frontier compares the energy available to produce particles in two beam
configurations. Energies, momenta and masses use GeV, GeV/c and GeV/c² respectively, with c = 1
in the kinematic equations.

## Event Display

### Detector

A CMS-like barrel seen end-on: 15 silicon layers from 0.04 to 1.08 m in a 1.1 m tracker (hit resolution 50 µm in r-φ),
ECAL 1.25–1.6 m, HCAL 1.7–2.6 m, solenoid 2.7–2.9 m, four muon stations 3.1–3.85 m. The field B
(0.5–4 T, default 3.8 T) fills the tracker. Outside it tracks are drawn straight. (In CMS the
return-yoke field bends muons back; that is left out.)

### Tracks

A charged particle of transverse momentum pT moves on a circle of radius r = pT / (0.3 B). For
B along +z a positive charge bends clockwise. Hits are the track's first crossings of each layer,
smeared along the layer. A track that cannot reach the tracker edge (2r < 1.1 m for an origin on the axis)
curls up and leaves no calorimeter signal.

Signatures: electron = track + ECAL; photon = ECAL only; muon = track through everything + muon
hits; charged hadron = track + HCAL; neutral hadron = HCAL only; neutrino = nothing.

Missing pT is the negative vector sum of all generated non-neutrino momenta in the transverse
plane, with independent Gaussian noise of standard deviation 0.8 GeV/c per component.
The generator adds a balancing neutral hadron only above 1 GeV/c of parent pT. Below that
cut even a fully visible decay can have a small imbalance before smearing.

### Processes

Decays are generated in 3D, isotropic in the parent's rest frame, then boosted. Rapidities are
uniform over ±1.2 for Z and W and ±1 for π⁰ and kaons. Z and W transverse momenta are the
absolute value of a zero-mean Gaussian draw with standard deviation 4 GeV/c.

| Process | Parent | Products |
|---|---|---|
| Z → μ⁺μ⁻ | Breit–Wigner 91.188 / 2.5 GeV, restricted to 80–100 | two muons |
| W → eν | Breit–Wigner 80.369 / 2.1 GeV, restricted to 65–95 | e± + neutrino |
| π⁰ → γγ | pT uniform 1.5–5 GeV/c | two photons |
| K⁰<sub>S</sub> → π⁺π⁻ | pT uniform 1–5 GeV/c | two pions from a displaced vertex |

K⁰<sub>S</sub> transverse flight distance L<sub>T</sub> = (pT/m) · cτ · Exp(1), cτ = 2.684 cm, kept
between 3 cm and 60 cm (closer is unresolvable; farther leaves too few hits).

### Measurements

- **Circle fit** uses Kåsa algebraic least squares, minimising
  Σ(x² + y² + Dx + Ey + F)², linear in D, E, F.
- **Sagitta** uses the first and last hits for a chord of length L. The distance s from the
  middle hit by index to that line gives r ≈ L²/(8s) + s/2. This would be exact for a point
  halfway along the arc. The detector layers have uneven spacing.
- **Kaon lifetime** takes the vertex from the two fitted circles, which cross twice. The kaon's summed momentum must
  point away from the beam, and each track's first hit must be in the first layer outside the vertex. If both
  crossings pass, the one nearer the beam is used. At 3.8 T about 2 % of vertices are still more than 2 cm off, and in
  about 3 % of decays the circles miss each other, so the panel says there is no vertex.
  Add the pions' momenta tangent to their circles at the vertex for the kaon pT. Then t = L<sub>T</sub> m / (pT c). The banked mean can differ from
  τ = 0.8954 × 10⁻¹⁰ s because the flight window rejects both short and long decays.

## Bump Hunt

Start with one pair, stream 10–20 000 pairs/s (initially 500) or select the full sample of
100 000 opposite-sign pairs. The wide spectrum uses 320 logarithmic bins from 0.25 to 300 GeV.
The Z region uses linear 0.5 GeV bins from 60 to 120 GeV.

η is not visible in this sample and Υ(3S) merges into Υ(2S) at this binning; their labels are dimmed.

### Invariant mass

m² = (E₁ + E₂)² − |p⃗₁ + p⃗₂|², with E from the muon mass 0.1056583755 GeV/c².

### Z fit

The fit needs at least 30 events in 70–110 GeV. It maximizes the binned Poisson likelihood
using Nelder–Mead and estimates errors from the Hessian of −ln L.
Line shape: a Voigt (Breit–Wigner Γ ⊗ Gaussian σ, Thompson–Cox–Hastings pseudo-Voigt) on a linear
background. σ is the student's choice (0–3 GeV, default 1.3 GeV) because Γ and σ are degenerate with this many
events. With σ = 1.3 GeV the full snapshot gives
m<sub>Z</sub> ≈ 90.77 ± 0.04 GeV and Γ ≈ 2.60 ± 0.10 GeV, so τ = ħ/Γ ≈ 2.53 × 10⁻²⁵ s.
The errors reflect fit curvature alone. The fit applies no momentum-scale correction.
At σ = 0 the whole observed width is attributed to Γ (≈ 3.8 GeV). From about σ = 2.6 GeV the smearing alone accounts
for the peak, Γ is consistent with zero, and the panel says it cannot be measured instead of quoting numbers.
A fit describes the sample it was made from: adding events discards it, and fitting pauses the stream.

## Energy Frontier

The slider sets total energy per beam particle from 1 to 10¹² GeV, initially 100 GeV for
protons. An electron beam is also available.

Fixed target: s = m<sub>b</sub>² + m<sub>t</sub>² + 2E m<sub>t</sub> (protons as the target).
Collider: √s = 2E. A collider is worth a fixed-target beam of E = (s − m<sub>b</sub>² − m<sub>t</sub>²)/(2m<sub>t</sub>):
the LHC's 13.6 TeV is about 10⁸ GeV on a fixed target. Thresholds are the summed rest masses of the
minimal final state, which depends on what collides:

| Beam | Fixed target | Collider |
|---|---|---|
| Protons | p p → p p X | p p → p p X |
| Electrons | e p → e p X | e⁺e⁻ → X, except e⁺e⁻ → Z H for the Higgs |

X is p p̄, J/ψ, Υ, Z, W⁺W⁻, H or t t̄. An e⁺e⁻ pair annihilates, so it makes the J/ψ at √s = 3.10 GeV, while two
protons need 4.97 GeV. The Higgs couples too weakly to electrons for e⁺e⁻ → H to be useful. The Bevatron (6.2 GeV kinetic, 1955) gives
√s = 3.8 GeV, just over the 3.75 GeV antiproton threshold.

## Simplifications and assumptions

The barrel omits material losses and detailed shower development. Its synthetic events and
acceptance cuts do not describe CMS production rates. The Z width depends on the assumed
resolution and background. Energy Frontier compares kinematic thresholds alone, without
parton distributions or reaction probabilities.

## References

- [CMS, CERN Open Data record 545](https://opendata.cern.ch/record/545), Run2011A DoubleMu,
  CC0. The bundled snapshot of `Dimuon_DoubleMu.csv` was committed on 2026-11-10.
  The [packing script](../scripts/cms/fetch_dimuons.py) regenerates both data files.
- [Particle Data Group, 2024 Review of Particle Physics](https://pdg.lbl.gov/2024/).
  The [constants table](../src/ColliderLabConstants.ts) freezes rounded masses, kaon decay
  data and the reference Z width. It uses CODATA 2018 for ħ. Update these values by hand.
  The historical machine examples are a separate [preset list](../src/energy-frontier/model/EnergyFrontierModel.ts).
