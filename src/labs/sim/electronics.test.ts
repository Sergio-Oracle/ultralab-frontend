import { describe, expect, it } from "vitest";
import { bjtMetrics, bjtNetlist, rectifierMetrics, rectifierNetlist, type BjtOpts, type RectOpts } from "./electronics";
import { runSpice } from "./spice";

const base: RectOpts = { bridge: false, diode: 1, vpeak: 10, f: 50, cµF: 470, rLoad: 1000 };
const rect = async (o: Partial<RectOpts>) => {
  const full = { ...base, ...o };
  return rectifierMetrics(await runSpice(rectifierNetlist(full)), full);
};

describe("ngspice : redresseur", () => {
  it("demi-onde filtrée : sortie proche du pic moins la chute de la diode", async () => {
    const r = await rect({});
    expect(r.max).toBeGreaterThan(9);
    expect(r.max).toBeLessThan(9.8);
    expect(r.drop).toBeGreaterThan(0.2);
    expect(r.drop).toBeLessThan(1.0);
  }, 20000);
  it("ondulation ≈ I/(f·C) en demi-onde (10 V, 1 kΩ, 470 µF, 50 Hz : environ 0,4 V)", async () => {
    const r = await rect({});
    expect(r.ripple).toBeGreaterThan(0.25);
    expect(r.ripple).toBeLessThan(0.6);
  }, 20000);
  it("un condensateur plus gros lisse mieux", async () => {
    const small = await rect({ cµF: 100 });
    const big = await rect({ cµF: 2200 });
    expect(big.ripple).toBeLessThan(small.ripple / 4);
    expect(big.avg).toBeGreaterThan(small.avg);
  }, 20000);
  it("pont de Graetz : deux diodes en série, la chute double, l'ondulation est divisée par deux", async () => {
    const half = await rect({});
    const full = await rect({ bridge: true });
    expect(full.drop).toBeGreaterThan(half.drop * 1.5);
    expect(full.ripple).toBeLessThan(half.ripple * 0.7);
  }, 20000);
  it("Schottky : chute plus faible que la 1N4007", async () => {
    expect((await rect({ diode: 2 })).drop).toBeLessThan((await rect({ diode: 1 })).drop);
  }, 20000);
  it("sans condensateur, la sortie retombe à zéro : demi-onde, moyenne ≈ Vpic/π", async () => {
    const r = await rect({ cµF: 0 });
    expect(r.min).toBeLessThan(0.05);
    expect(r.avg).toBeGreaterThan(2.3);
    expect(r.avg).toBeLessThan(3.2);
  }, 20000);
});

const bj: BjtOpts = { vcc: 12, rbK: 1000, rcK: 2, vinMv: 10 };
const bjt = async (o: Partial<BjtOpts>) => {
  const full = { ...bj, ...o };
  return bjtMetrics(await runSpice(bjtNetlist(full)), full);
};

describe("ngspice : amplificateur à transistor", () => {
  it("polarisé en zone linéaire, il amplifie", async () => {
    const r = await bjt({});
    expect(r.region).toBe("linéaire");
    expect(r.gain).toBeGreaterThan(20);
    expect(r.vce).toBeGreaterThan(1);
    expect(r.vce).toBeLessThan(11);
  }, 20000);
  it("le courant de collecteur vaut à peu près β·(Vcc − 0,65)/Rb", async () => {
    const r = await bjt({});
    const expected = 200 * ((12 - 0.65) / 1e6) * 1000; // mA
    expect(r.ic).toBeGreaterThan(expected * 0.5);
    expect(r.ic).toBeLessThan(expected * 1.5);
  }, 20000);
  it("trop de courant de base : saturation", async () => {
    expect((await bjt({ rbK: 50 })).region).toBe("saturé");
  }, 20000);
  it("pas de courant de base : bloqué", async () => {
    expect((await bjt({ rbK: 2000, rcK: 0.1 })).vce).toBeGreaterThan(8);
  }, 20000);
  it("un signal d'entrée trop grand est écrêté", async () => {
    expect((await bjt({ vinMv: 300 })).region).not.toBe("linéaire");
  }, 20000);
});
