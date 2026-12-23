import { describe, expect, it } from "vitest";
import {
  type Beam,
  type Configuration,
  EnergyFrontierModel,
  equivalentFixedTargetEnergy,
  MACHINES,
  machineSqrtS,
  PROTON_MASS,
  sqrtSCollider,
  sqrtSFixedTarget,
  thresholdsFor,
} from "../../src/energy-frontier/model/EnergyFrontierModel.js";

const machine = (id: string) => MACHINES.find((m) => m.id === id) ?? MACHINES[0];

const threshold = (beam: Beam, configuration: Configuration, id: string) =>
  thresholdsFor(beam, configuration).find((t) => t.id === id)?.sqrtS ?? Number.NaN;

describe("Energy Frontier", () => {
  it("the Bevatron just clears the antiproton threshold (1955)", () => {
    const antiproton = threshold("proton", "fixed", "antiproton");
    const bevatron = machine("bevatron");
    expect(bevatron ? machineSqrtS(bevatron) : 0).toBeGreaterThan(antiproton);
    // 5 GeV kinetic energy would not have been enough.
    expect(sqrtSFixedTarget(PROTON_MASS, 5 + PROTON_MASS, PROTON_MASS)).toBeLessThan(antiproton);
  });

  it("the LHC as a fixed-target machine would need a ~10⁸ GeV beam", () => {
    const lhc = machine("lhc");
    const equivalent = equivalentFixedTargetEnergy(lhc ? machineSqrtS(lhc) : 0, PROTON_MASS, PROTON_MASS);
    expect(equivalent).toBeGreaterThan(9e7);
    expect(equivalent).toBeLessThan(1.1e8);
  });

  it("collider √s = 2E; fixed-target √s ≈ √(2mE)", () => {
    const model = new EnergyFrontierModel();
    model.logEnergyProperty.value = 3;
    expect(model.colliderProperty.value).toBeCloseTo(2000, 6);
    expect(model.fixedTargetProperty.value).toBeCloseTo(Math.sqrt(2 * PROTON_MASS * 1000), 0);
  });

  it("an e⁺e⁻ collider makes the J/ψ and Υ at their own masses", () => {
    expect(sqrtSCollider(1.6)).toBeGreaterThan(threshold("electron", "collider", "jpsi")); // √s = 3.2 GeV
    expect(sqrtSCollider(1.5)).toBeLessThan(threshold("electron", "collider", "jpsi"));
    expect(sqrtSCollider(4.8)).toBeGreaterThan(threshold("electron", "collider", "upsilon"));
    // The protons of a p p collision survive and take their share.
    expect(sqrtSCollider(1.6)).toBeLessThan(threshold("proton", "collider", "jpsi"));
  });

  it("uses the reaction of each beam and configuration", () => {
    expect(threshold("electron", "collider", "antiproton")).toBeCloseTo(1.88, 2);
    expect(threshold("electron", "fixed", "antiproton")).toBeCloseTo(2.82, 2);
    expect(threshold("proton", "collider", "antiproton")).toBeCloseTo(3.75, 2);
    expect(threshold("electron", "collider", "higgs")).toBeCloseTo(216.4, 1);
    expect(threshold("proton", "collider", "higgs")).toBeCloseTo(127.1, 1);
    const ids = thresholdsFor("proton", "fixed").map((t) => t.id);
    expect(thresholdsFor("electron", "fixed").map((t) => t.id)).toEqual(ids);
    expect(thresholdsFor("electron", "collider").map((t) => t.id)).toEqual(ids);
  });

  it("reset restores the beam and its energy", () => {
    const model = new EnergyFrontierModel();
    model.beamProperty.value = "electron";
    model.logEnergyProperty.value = 7;
    model.reset();
    expect(model.beamProperty.value).toBe("proton");
    expect(model.beamEnergyProperty.value).toBeCloseTo(100, 9);
  });
});
